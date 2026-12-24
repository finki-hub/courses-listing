/* eslint-disable camelcase -- PostHog wire fields use snake_case. */

// Uncaught browser errors, reported by type and code location only. The message
// is never sent, and only frames of this site's own scripts are kept.

type Frame = {
  colno: number;
  filename: string;
  function: string;
  in_app: true;
  lineno: number;
  platform: 'web:javascript';
};
type FrameSource = Record<
  'colno' | 'filename' | 'function' | 'lineno',
  unknown
>;
type Properties = Record<string, unknown>;

const REDACTED = 'Redacted';
const MAX_EVENTS = 10;
const MAX_FRAMES = 30;
const MAX_LINES = 100;
const MAX_LINE_LENGTH = 1_024;
const ERROR_TYPE = /^[$A-Z_a-z][\w$]{0,63}$/u;
const FUNCTION_NAME = /^[\w$.]{1,64}$/u;
const SCRIPT_PATH = /^\/[\w./@-]{0,200}$/u;
const BUILD_HASH = /-[\w-]{8}(?=\.[a-z]+$)/u;
// Both `at fn (url:1:2)` (V8) and `fn@url:1:2` (Firefox, Safari) end like this.
const LOCATION = /https?:\/\/[^\s()]+:\d+:\d+(?=\)?$)/u;
const POSITION = /:(?<line>\d+):(?<column>\d+)$/u;
const CALL_PREFIX = /^async(?:\*|\s|$)|^at(?:\s|$)|^new\s/u;
const CALL_SUFFIX = /[(@]$/u;

const isRecord = (value: unknown): value is Properties =>
  typeof value === 'object' && value !== null;
const isPosition = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

// The origin and path of one of this site's own scripts, or undefined.
const ownScript = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || !URL.canParse(value)) return undefined;
  const { origin, pathname } = new URL(value);
  return origin === location.origin && SCRIPT_PATH.test(pathname)
    ? origin + pathname
    : undefined;
};

const toFrame = (source: FrameSource): Frame | undefined => {
  const filename = ownScript(source.filename);
  if (
    filename === undefined ||
    !isPosition(source.lineno) ||
    !isPosition(source.colno)
  )
    return undefined;
  return {
    colno: source.colno,
    filename,
    function:
      typeof source.function === 'string' && FUNCTION_NAME.test(source.function)
        ? source.function
        : '?',
    in_app: true,
    lineno: source.lineno,
    platform: 'web:javascript',
  };
};

const functionName = (call: string): string => {
  let name = call.trim();
  // `at async new Foo (`: at most three prefixes.
  for (let index = 0; index < 3; index += 1)
    name = name.replace(CALL_PREFIX, '').trim();
  return name.replace(CALL_SUFFIX, '').trim();
};

const parseLine = (rawLine: string): Frame | undefined => {
  if (rawLine.length > MAX_LINE_LENGTH) return undefined;
  const line = rawLine.trim();
  const match = LOCATION.exec(line);
  const position = match && POSITION.exec(match[0]);
  if (!position) return undefined;
  return toFrame({
    colno: Number(position.groups?.['column']),
    filename: match[0].slice(0, position.index),
    function: functionName(line.slice(0, match.index)),
    lineno: Number(position.groups?.['line']),
  });
};

// Oldest call first, the order the SDK's own parser sends.
const parseStack = (stack: string, message: string): Frame[] => {
  // V8 starts the stack with the message, which must not be read as frames.
  const start = message === '' ? -1 : stack.indexOf(message);
  return (start === -1 ? stack : stack.slice(start + message.length))
    .split('\n')
    .slice(0, MAX_LINES)
    .map((line) => parseLine(line))
    .filter((frame) => frame !== undefined)
    .slice(0, MAX_FRAMES)
    .toReversed();
};

// Groups by where the error happened. The build hash is left out, so an issue
// survives a deploy.
const fingerprintOf = (
  service: string,
  type: string,
  frames: readonly Frame[],
): string => {
  const newest = frames.at(-1);
  if (!newest) return `${service}:${type}`;
  const file = newest.filename
    .slice(newest.filename.lastIndexOf('/') + 1)
    .replace(BUILD_HASH, '');
  return `${service}:${type}:${file}:${newest.function}`;
};

// `frames` is undefined for an error that has no stack at all.
const exceptionProperties = (
  service: string,
  type: string,
  frames?: Frame[],
) => ({
  $exception_fingerprint: fingerprintOf(service, type, frames ?? []),
  $exception_list: [
    {
      mechanism: { handled: false, synthetic: false },
      ...(frames && { stacktrace: { frames, type: 'raw' } }),
      type,
      value: REDACTED,
    },
  ],
});

// Rebuilds the properties of an `$exception`, or null for anything that
// observeErrors did not send.
export const sanitizeException = (
  input: Properties,
  service: string,
): null | Properties => {
  const list = input['$exception_list'];
  const exception: unknown = Array.isArray(list) ? list[0] : undefined;
  if (!isRecord(exception) || exception['value'] !== REDACTED) return null;
  const { stacktrace, type } = exception;
  if (typeof type !== 'string' || !ERROR_TYPE.test(type)) return null;
  if (stacktrace === undefined) return exceptionProperties(service, type);
  if (!isRecord(stacktrace) || !Array.isArray(stacktrace['frames']))
    return null;
  const frames = stacktrace['frames']
    .slice(-MAX_FRAMES)
    .map((frame: unknown) =>
      isRecord(frame) ? toFrame(frame as FrameSource) : undefined,
    )
    .filter((frame) => frame !== undefined);
  return frames.length > 0 ? exceptionProperties(service, type, frames) : null;
};

const fromError = (service: string, error: Error) => {
  const type = ERROR_TYPE.test(error.name) ? error.name : 'Error';
  if (typeof error.stack !== 'string' || error.stack === '')
    return exceptionProperties(service, type);
  const frames = parseStack(error.stack, error.message);
  // Without a frame of this site, it comes from an extension or another origin.
  return frames.length > 0 ? exceptionProperties(service, type, frames) : null;
};

const fromErrorEvent = (service: string, event: ErrorEvent) => {
  if (event.message.includes('ResizeObserver loop')) return null;
  const error: unknown = event.error;
  if (error instanceof Error) return fromError(service, error);
  // A thrown non-Error has no stack, only where it was thrown. A cross-origin
  // "Script error." has neither.
  const { colno, filename, lineno } = event;
  const frame = toFrame({ colno, filename, function: '?', lineno });
  return frame ? exceptionProperties(service, 'Error', [frame]) : null;
};

// Reports each distinct uncaught error once, at most MAX_EVENTS per page load.
export const observeErrors = (
  service: string,
  capture: (event: '$exception', properties: Properties) => void,
): void => {
  const seen = new Set<string>();
  const report = (
    read: () => null | ReturnType<typeof exceptionProperties>,
  ): void => {
    try {
      const properties = read();
      if (!properties || seen.size >= MAX_EVENTS) return;
      const { $exception_fingerprint: fingerprint } = properties;
      if (seen.has(fingerprint)) return;
      seen.add(fingerprint);
      capture('$exception', properties);
    } catch {
      // Reporting an error must never raise another one.
    }
  };

  try {
    addEventListener('error', (event) => {
      report(() => fromErrorEvent(service, event));
    });
    addEventListener('unhandledrejection', ({ reason }) => {
      report(() =>
        reason instanceof Error
          ? fromError(service, reason)
          : exceptionProperties(service, 'UnhandledRejection'),
      );
    });
  } catch {
    // Error reporting is optional.
  }
};
