import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createChoiceReporter } from '../src/lib/prerequisite-choice.ts';

const report = (openedByLink, names) => {
  const reported = [];
  const choose = createChoiceReporter((event, properties) => {
    assert.equal(event, 'prerequisite_explorer_used');
    reported.push(properties.result_id);
  }, openedByLink);
  for (const name of names) choose(name);
  return reported;
};

test('a chosen course is reported once', () => {
  assert.deepEqual(report(false, [undefined, 'a', 'b', 'a', 'b']), ['a', 'b']);
});

test('a course chosen in the app before the map opened is reported', () => {
  assert.deepEqual(report(false, ['a']), ['a']);
});

test('a course opened by a link counts only when chosen again', () => {
  assert.deepEqual(report(true, ['a', 'a']), []);
  assert.deepEqual(report(true, ['a', 'b', 'a', 'a']), ['b', 'a']);
  assert.deepEqual(report(true, ['a', undefined, 'a']), ['a']);
});
