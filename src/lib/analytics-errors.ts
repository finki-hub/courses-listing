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
// Vite emits every script there; nothing else on the origin is a frame.
const SCRIPT_PATH = /^\/assets\/[\w./@-]{1,200}\.js$/u;
const BUILD_HASH = /-[\w-]{8}(?=\.[a-z]+$)/u;
// Both match the whole line, so a URL inside another one is not a frame.
// `at fn (url:1:2)` or `at url:1:2`.
const V8_LINE =
  /^at (?:async )?(?:(?<call>[^(]*) \()?(?<url>https?:\/\/[^\s()]+):(?<line>\d+):(?<column>\d+)\)?$/u;
// Firefox and Safari: `fn@url:1:2` or `url:1:2`.
const GECKO_LINE =
  /^(?:(?<call>[^:@]*)@)?(?<url>https?:\/\/[^\s()]+):(?<line>\d+):(?<column>\d+)$/u;
const CALL_PREFIX = /^(?:async\*|new )/u;
const V8_FRAME = /^\s+at /u;
const HEADER_NAME = /^[^:]+: $/u;

const isRecord = (value: unknown): value is Properties =>
  typeof value === 'object' && value !== null;
const isPosition = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

// The origin and path of one of this site's own scripts, or undefined.
const ownScript = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  try {
    const { origin, pathname, protocol } = new URL(value);
    return (protocol === 'https:' || protocol === 'http:') &&
      origin === location.origin &&
      SCRIPT_PATH.test(pathname)
      ? origin + pathname
      : undefined;
  } catch {
    return undefined;
  }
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

const parseLine = (rawLine: string): Frame | undefined => {
  if (rawLine.length > MAX_LINE_LENGTH) return undefined;
  const line = rawLine.trim();
  const pattern = line.startsWith('at ') ? V8_LINE : GECKO_LINE;
  const { groups } = pattern.exec(line) ?? {};
  if (!groups) return undefined;
  const call = groups['call'] ?? '';
  // Then the matched URL is part of another one, not the frame's own.
  if (call.includes('://')) return undefined;
  return toFrame({
    colno: Number(groups['column']),
    filename: groups['url'],
    function: call.replace(CALL_PREFIX, ''),
    lineno: Number(groups['line']),
  });
};

// The frame lines of a stack. V8 starts one with `Name: message`, which must
// never be read as frames, so a V8 stack is only used below a header that holds
// exactly this message. Firefox and Safari write no header.
const frameLines = (stack: string, message: unknown): string[] => {
  const lines = stack.split('\n');
  const [first = ''] = lines;
  if (!first.includes(': ') && lines.every((line) => !V8_FRAME.test(line)))
    return lines;
  if (typeof message !== 'string') return [];
  const height = message.split('\n').length;
  const header = lines.slice(0, height).join('\n');
  const name = header.slice(0, header.length - message.length);
  const isExact =
    message === ''
      ? !header.includes(': ') && !V8_FRAME.test(header)
      : header.endsWith(message) && (name === '' || HEADER_NAME.test(name));
  return isExact
    ? lines.slice(height).filter((line) => V8_FRAME.test(line))
    : [];
};

// Oldest call first, the order the SDK's own parser sends.
const parseStack = (stack: string, message: unknown): Frame[] => {
  const frames: Frame[] = [];
  const lines = frameLines(stack, message).slice(0, MAX_LINES);
  for (const line of lines) {
    const frame = parseLine(line);
    if (frame) frames.unshift(frame);
    if (frames.length === MAX_FRAMES) break;
  }
  return frames;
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

const typeOf = (name: unknown): string =>
  typeof name === 'string' && ERROR_TYPE.test(name) ? name : 'Error';

const fromError = (service: string, error: Error) => {
  // Any script can set these to a value of another type.
  const {
    message,
    name,
    stack,
  }: Partial<Record<'message' | 'name' | 'stack', unknown>> = error;
  const type = typeOf(name);
  if (typeof stack !== 'string' || stack === '')
    return exceptionProperties(service, type);
  const frames = parseStack(stack, message);
  // Without a frame of this site, it comes from an extension or another origin.
  return frames.length > 0 ? exceptionProperties(service, type, frames) : null;
};

const fromErrorEvent = (service: string, event: ErrorEvent) => {
  if (event.message.includes('ResizeObserver loop')) return null;
  const error: unknown = event.error;
  const described = error instanceof Error ? fromError(service, error) : null;
  if (described?.$exception_list[0]?.stacktrace) return described;
  // Without a usable stack, the browser still says where it was thrown, except
  // for a cross-origin "Script error.".
  const { colno, filename, lineno } = event;
  const frame = toFrame({ colno, filename, function: '?', lineno });
  if (!frame) return filename === '' ? described : null;
  const type = error instanceof Error ? typeOf(error.name) : 'Error';
  return exceptionProperties(service, type, [frame]);
};

// The same error thrown at the same place, within one page load.
const reportKey = (
  properties: ReturnType<typeof exceptionProperties>,
): string => {
  const [exception] = properties.$exception_list;
  const newest = exception?.stacktrace?.frames.at(-1);
  return JSON.stringify([
    exception?.type,
    newest?.filename,
    newest?.lineno,
    newest?.colno,
  ]);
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
      const key = reportKey(properties);
      if (seen.has(key)) return;
      seen.add(key);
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
