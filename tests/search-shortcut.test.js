import assert from 'node:assert/strict';
import { test } from 'node:test';

import './alias-hooks.js';

const { isSearchShortcut } = await import('../src/lib/search-shortcut.ts');

// A target whose `closest` finds a field when `inField` is set.
const target = (inField) => ({
  closest: (selector) => (inField && selector.includes('input') ? {} : null),
});

const press = (overrides = {}) => ({
  altKey: false,
  ctrlKey: false,
  defaultPrevented: false,
  isComposing: false,
  key: '/',
  metaKey: false,
  target: target(false),
  ...overrides,
});

test('a plain slash outside a field focuses the search', () => {
  assert.equal(isSearchShortcut(press()), true);
  assert.equal(isSearchShortcut(press({ target: null })), true);
});

test('a slash typed into a field stays in the field', () => {
  assert.equal(isSearchShortcut(press({ target: target(true) })), false);
});

test('other keys, modifiers and handled presses are ignored', () => {
  assert.equal(isSearchShortcut(press({ key: 'a' })), false);
  assert.equal(isSearchShortcut(press({ ctrlKey: true })), false);
  assert.equal(isSearchShortcut(press({ metaKey: true })), false);
  assert.equal(isSearchShortcut(press({ altKey: true })), false);
  assert.equal(isSearchShortcut(press({ defaultPrevented: true })), false);
  assert.equal(isSearchShortcut(press({ isComposing: true })), false);
});
