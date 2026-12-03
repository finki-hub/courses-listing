/* eslint-disable camelcase -- Assert the SDK's configuration fields. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createAnalyticsConfig } from '../src/lib/analytics-privacy.ts';

const TOKEN = 'test-public-key';
const HOST = 'https://ingest.example';
// Browser callbacks the fixture accepts and ignores.
const ignore = () => false;
const isPersisted = (key) => key.startsWith('ph_');

test('real SDK keeps identifiers in memory: no cookies or storage, and honours DNT', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  // The SDK reads browser globals once at import, so install recorders first.
  const cookies = [];
  const stored = [];
  const storage = {
    clear: ignore,
    getItem: () => null,
    key: () => null,
    length: 0,
    removeItem: ignore,
    setItem: (key) => {
      stored.push(key);
    },
  };
  const location = new URL('https://courses.finki-hub.com/');
  const navigator = { language: 'en' };
  const document = {
    addEventListener: ignore,
    get cookie() {
      return cookies.join('; ');
    },
    set cookie(value) {
      cookies.push(value);
    },
    createElement: () => new URL(location.href),
    location,
    readyState: 'complete',
    referrer: '',
    removeEventListener: ignore,
    visibilityState: 'visible',
  };
  const screen = { height: 1, width: 1 };
  const window = {
    addEventListener: ignore,
    document,
    innerHeight: 1,
    innerWidth: 1,
    localStorage: storage,
    location,
    navigator,
    removeEventListener: ignore,
    screen,
    sessionStorage: storage,
  };
  const globals = {
    document,
    localStorage: storage,
    location,
    navigator,
    screen,
    sessionStorage: storage,
    window,
  };
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => Reflect.deleteProperty(globalThis, key));
  }
  t.mock.method(globalThis, 'fetch', () =>
    Promise.resolve(new Response('{}', { status: 200 })),
  );
  const { posthog } = await import('posthog-js');

  const app = posthog.init(TOKEN, createAnalyticsConfig(TOKEN, HOST), 'app');
  t.after(async () => {
    await app.shutdown();
  });
  assert.equal(app.config.persistence, 'memory');
  assert.equal(app.config.respect_dnt, true);
  app.capture('catalog_query_intent', { result_count: 1 });
  assert.equal(app.is_capturing(), true);
  assert.deepEqual(cookies.filter(isPersisted), []);
  assert.deepEqual(stored.filter(isPersisted), []);

  // Control: the SDK default would set a ph_ cookie in this fixture.
  const control = posthog.init(
    TOKEN,
    {
      ...createAnalyticsConfig(TOKEN, HOST),
      persistence: 'localStorage+cookie',
    },
    'control',
  );
  t.after(async () => {
    await control.shutdown();
  });
  control.capture('catalog_query_intent', { result_count: 1 });
  assert.equal(cookies.some(isPersisted), true);

  navigator.doNotTrack = '1';
  const dnt = posthog.init(TOKEN, createAnalyticsConfig(TOKEN, HOST), 'dnt');
  t.after(async () => {
    await dnt.shutdown();
  });
  assert.equal(dnt.is_capturing(), false);
});
