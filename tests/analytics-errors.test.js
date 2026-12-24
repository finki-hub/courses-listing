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
      filename: `${ORIGIN}/f${index}.js`,
      lineno: 1,
      message: '',
    });
  assert.deepEqual(sent.length, 10);
});

test('sanitizing drops exceptions it did not build', (t) => {
  startObserver(t);
  const frame = {
    colno: 1,
    filename: `${ORIGIN}/a.js`,
    function: 'a',
    lineno: 1,
  };
  for (const exception of [
    undefined,
    { type: 'Error', value: PRIVATE },
    { type: PRIVATE.concat(' '), value: 'Redacted' },
    { stacktrace: { frames: [] }, type: 'Error', value: 'Redacted' },
    {
      stacktrace: {
        frames: [{ ...frame, filename: `https://cdn.example/${PRIVATE}` }],
      },
      type: 'Error',
      value: 'Redacted',
    },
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
