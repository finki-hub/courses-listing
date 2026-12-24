/* eslint-disable camelcase -- PostHog wire fields use snake_case. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  observeErrors,
  sanitizeException,
} from '../src/lib/analytics-errors.ts';
import {
  pageviewReferrerKind,
  referrerKind,
} from '../src/lib/analytics-referrer.ts';

const ORIGIN = 'https://site.example';
const PRIVATE = 'PRIVATE_TEST_INPUT';

const makeError = (message, stack) => {
  const error = new TypeError(message);
  // eslint-disable-next-line unicorn/no-error-property-assignment -- Reproduce a browser's stack.
  error.stack = stack;
  return error;
};

const startObserver = (t) => {
  const listeners = new Map();
  const globals = {
    addEventListener: (type, listener) => {
      listeners.set(type, listener);
    },
    location: new URL(`${ORIGIN}/?q=${PRIVATE}`),
  };
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => Reflect.deleteProperty(globalThis, key));
  }
  const sent = [];
  observeErrors('test-service', (event, properties) => {
    sent.push([event, properties]);
  });
  return {
    reject: (reason) => {
      listeners.get('unhandledrejection')?.({ reason });
    },
    sent,
    throwError: (event) => {
      listeners.get('error')?.(event);
    },
  };
};

test('reports the type and own-script frames, never the message', (t) => {
  const { sent, throwError } = startObserver(t);
  throwError({
    error: makeError(
      `${PRIVATE} at fake (${ORIGIN}/fake.js:1:1)`,
      [
        `TypeError: ${PRIVATE} at fake (${ORIGIN}/fake.js:1:1)`,
        `    at async new Inner (${ORIGIN}/assets/index-AbC-12_x.js?v=${PRIVATE}:10:20)`,
        '    at other (https://cdn.example/lib.js:3:4)',
        '    at chrome-extension://abc/content.js:5:6',
        `    at ${ORIGIN}/assets/index-AbC-12_x.js:30:40`,
      ].join('\n'),
    ),
    message: '',
  });
  assert.deepEqual(sent, [
    [
      '$exception',
      {
        $exception_fingerprint: 'test-service:TypeError:index.js:Inner',
        $exception_list: [
          {
            mechanism: { handled: false, synthetic: false },
            stacktrace: {
              frames: [
                {
                  colno: 40,
                  filename: `${ORIGIN}/assets/index-AbC-12_x.js`,
                  function: '?',
                  in_app: true,
                  lineno: 30,
                  platform: 'web:javascript',
                },
                {
                  colno: 20,
                  filename: `${ORIGIN}/assets/index-AbC-12_x.js`,
                  function: 'Inner',
                  in_app: true,
                  lineno: 10,
                  platform: 'web:javascript',
                },
              ],
              type: 'raw',
            },
            type: 'TypeError',
            value: 'Redacted',
          },
        ],
      },
    ],
  ]);
  assert.deepEqual(
    sanitizeException(sent[0]?.[1] ?? {}, 'test-service'),
    sent[0]?.[1],
  );
});

test('reads Firefox and Safari stacks', (t) => {
  const { reject, sent } = startObserver(t);
  reject(
    makeError(
      PRIVATE,
      `async*load@${ORIGIN}/assets/app.js:1:2\n@${ORIGIN}/assets/app.js:3:4\n`,
    ),
  );
  assert.deepEqual(
    sent[0]?.[1].$exception_fingerprint,
    'test-service:TypeError:app.js:load',
  );
});

test('ignores foreign, cross-origin and ResizeObserver errors', (t) => {
  const { reject, sent, throwError } = startObserver(t);
  throwError({
    colno: 0,
    error: null,
    filename: '',
    lineno: 0,
    message: 'Script error.',
  });
  throwError({
    colno: 1,
    filename: `${ORIGIN}/`,
    lineno: 1,
    message: 'ResizeObserver loop completed with undelivered notifications.',
  });
  throwError({
    error: makeError(
      'x',
      'TypeError: x\n    at chrome-extension://abc/content.js:5:6',
    ),
    message: '',
  });
  reject(makeError('x', 'TypeError: x\n    at https://cdn.example/lib.js:3:4'));
  assert.deepEqual(sent, []);
});

test('sends each distinct error once, ten at most, and never throws', (t) => {
  const { reject, sent, throwError } = startObserver(t);
  reject(PRIVATE);
  reject({ message: PRIVATE });
  assert.deepEqual(sent, [
    [
      '$exception',
      {
        $exception_fingerprint: 'test-service:UnhandledRejection',
        $exception_list: [
          {
            mechanism: { handled: false, synthetic: false },
            type: 'UnhandledRejection',
            value: 'Redacted',
          },
        ],
      },
    ],
  ]);
  throwError({
    get error() {
      throw new Error(PRIVATE);
    },
    message: '',
  });
  for (let index = 0; index < 20; index += 1)
    throwError({
      colno: 1,
      filename: `${ORIGIN}/assets/f${index}.js`,
      lineno: 1,
      message: '',
    });
  assert.deepEqual(sent.length, 10);
});

test('reads each engine stack line and nothing inside another URL', (t) => {
  const own = `${ORIGIN}/assets/app.js`;
  for (const [line, name] of [
    [`    at httpRequest (${own}:1:2)`, 'httpRequest'],
    [`    at Object.onClick [as http] (${own}:1:2)`, '?'],
    [`    at async (${own}:1:2)`, 'async'],
    [`    at async ${own}:1:2`, '?'],
    [`    at async load (${own}:1:2)`, 'load'],
    [`    at new Http (${own}:1:2)`, 'Http'],
    [`httpGet@${own}:1:2`, 'httpGet'],
    [`load/<@${own}:1:2`, '?'],
    [`${own}:1:2`, '?'],
    [`    at f (https://cdn.example/x.js?u=${own}:1:2)`, undefined],
    [`    at f (https://cdn.example/x.js?(${own}:1:2)`, undefined],
    [`    at https://cdn.example/x.js?u (${own}:1:2)`, undefined],
    [`f@https://cdn.example/x.js?@${own}:1:2`, undefined],
    [`https://cdn.example/x.js?@${own}:1:2`, undefined],
    [`f@${ORIGIN}/other.js:1:2`, undefined],
    [`f@${ORIGIN}/assets/page:1:2`, undefined],
  ]) {
    const { reject, sent } = startObserver(t);
    // V8 always writes a header.
    const header = line.startsWith(' ') ? 'TypeError\n' : '';
    reject(makeError('', header + line));
    const fingerprint = sent[0]?.[1].$exception_fingerprint;
    assert.equal(
      fingerprint,
      name === undefined ? undefined : `test-service:TypeError:app.js:${name}`,
      line,
    );
  }
});

test('removes only a message that heads the stack', (t) => {
  const { reject, sent } = startObserver(t);
  // Firefox has no header, and the message is part of a frame's URL.
  reject(makeError('assets', `load@${ORIGIN}/assets/app.js:1:2`));
  reject(makeError('load', `load@${ORIGIN}/assets/app.js:3:4`));
  // The name was set after V8 wrote the header.
  const fake = `x\n    at fake (${ORIGIN}/assets/fake.js:1:1)`;
  reject(
    makeError(
      fake,
      `Error: ${fake}\n    at real (${ORIGIN}/assets/app.js:5:6)`,
    ),
  );
  assert.deepEqual(
    sent.map(([, properties]) => properties.$exception_fingerprint),
    [
      'test-service:TypeError:app.js:load',
      'test-service:TypeError:app.js:load',
      'test-service:TypeError:app.js:real',
    ],
  );
});

test('accepts a message and a name that are not strings', (t) => {
  const { reject, sent } = startObserver(t);
  const error = makeError('x', `load@${ORIGIN}/assets/app.js:1:2`);
  Object.defineProperties(error, {
    message: { value: { private: PRIVATE } },
    name: { value: 7 },
  });
  reject(error);
  assert.equal(
    sent[0]?.[1].$exception_fingerprint,
    'test-service:Error:app.js:load',
  );
});

test('counts throw sites, not functions, and repeats once', (t) => {
  const { reject, sent } = startObserver(t);
  const throwAt = (column) => {
    reject(makeError('x', `a@${ORIGIN}/assets/app.js:1:${column}`));
  };
  throwAt(1);
  throwAt(1);
  assert.equal(sent.length, 1);
  for (let column = 1; column <= 20; column += 1) throwAt(column);
  assert.equal(sent.length, 10);
});

test('sanitizing drops exceptions it did not build', (t) => {
  startObserver(t);
  const frame = {
    colno: 1,
    filename: `${ORIGIN}/assets/a.js`,
    function: 'a',
    lineno: 1,
  };
  for (const exception of [
    undefined,
    { type: 'Error', value: PRIVATE },
    { type: PRIVATE.concat(' '), value: 'Redacted' },
    { stacktrace: { frames: [] }, type: 'Error', value: 'Redacted' },
    ...[
      `https://cdn.example/assets/${PRIVATE}.js`,
      `https://cdn.example/x.js?u=${ORIGIN}/assets/a.js`,
      `${ORIGIN}/${PRIVATE}`,
      `${ORIGIN}/${PRIVATE}.js`,
      'file:///assets/a.js',
    ].map((filename) => ({
      stacktrace: { frames: [{ ...frame, filename }] },
      type: 'Error',
      value: 'Redacted',
    })),
  ])
    assert.deepEqual(
      sanitizeException({ $exception_list: [exception] }, 's'),
      null,
    );
  const result = sanitizeException(
    {
      $exception_fingerprint: PRIVATE,
      $exception_list: [
        {
          extra: PRIVATE,
          stacktrace: {
            frames: [
              { ...frame, context_line: PRIVATE, function: `a ${PRIVATE}` },
            ],
          },
          type: 'Error',
          value: 'Redacted',
        },
      ],
    },
    's',
  );
  assert.equal(JSON.stringify(result).includes(PRIVATE), false);
  assert.deepEqual(result?.$exception_fingerprint, 's:Error:a.js:?');
});

test('reduces a referrer to a fixed category', () => {
  for (const [referrer, kind] of [
    ['', 'direct'],
    ['https://finki-hub.com/', 'internal'],
    ['https://theses.finki-hub.com/?q=x', 'internal'],
    ['https://notfinki-hub.com/', 'other'],
    ['https://courses.finki.ukim.mk/', 'finki'],
    ['https://discord.com/channels/1', 'discord'],
    ['https://www.google.com/', 'search'],
    ['https://gemini.google.com/', 'ai'],
    ['https://chatgpt.com/', 'ai'],
    ['https://l.facebook.com/', 'social'],
    ['https://finki-hub.com.evil.example/', 'other'],
    ['not a url', 'other'],
  ])
    assert.deepEqual(referrerKind(referrer), kind);
  assert.deepEqual(pageviewReferrerKind('pushState'), 'internal');
  assert.deepEqual(pageviewReferrerKind(PRIVATE), 'direct');
});

test('never reads a native V8 message as a frame', (t) => {
  const { sent, throwError } = startObserver(t);
  const frame = `at ${PRIVATE} (${ORIGIN}/assets/app.js:1:1)`;
  const CustomError = class extends Error {};
  Object.defineProperty(CustomError.prototype, 'name', {
    value: 'Custom Error',
  });
  const named = new CustomError(`x\n    ${frame}`);
  const changed = new Error(`x\n    ${frame}`);
  // V8 writes the header when the error is made.
  assert.ok(changed.stack?.includes(PRIVATE));
  changed.message = 'changed';
  const misplaced = makeError('x', `yx\n    ${frame}`);
  for (const error of [named, changed, misplaced])
    throwError({ error, filename: '', message: '' });
  assert.deepEqual(sent, []);
});

test('uses the event location for an error without a usable stack', (t) => {
  const { sent, throwError } = startObserver(t);
  const error = makeError('x', '');
  const filename = `${ORIGIN}/assets/app.js`;
  for (const lineno of [1, 2])
    throwError({ colno: 3, error, filename, lineno, message: '' });
  throwError({
    colno: 3,
    error,
    filename: 'https://cdn.example/assets/app.js',
    lineno: 9,
    message: '',
  });
  assert.equal(sent.length, 2);
});
