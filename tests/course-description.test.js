/* eslint-disable camelcase -- the fields are Directus's */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import './alias-hooks.js';

const { estimateLines, getDescriptionTexts, joinWrappedLines } =
  await import('../src/lib/course-description.ts');

test('a line broken in the middle of a sentence is joined', () => {
  assert.equal(
    joinWrappedLines(
      'Развој на мрежни\nсервиси. Механизми за\n\nконкурентност.\n Семантички веб.',
    ),
    'Развој на мрежни сервиси. Механизми за конкурентност.\nСемантички веб.',
  );
});

test('list items stay on their own lines', () => {
  const list = 'Предавања:\n1. Вовед\n\t2. Стек\nСо:\nпристап;\nрутирање';
  assert.equal(
    joinWrappedLines(list),
    'Предавања:\n1. Вовед\n2. Стек\nСо:\nпристап;\nрутирање',
  );
});

test('English shows the English text only where it is English', () => {
  const description = {
    content: 'Вовед во бази',
    content_en: '1. Вовед во SQL',
    objectives: 'Цел на предметот',
    objectives_en: 'The goal of the course',
  };
  assert.deepEqual(getDescriptionTexts(description, 'en'), {
    content: { lang: 'mk', text: 'Вовед во бази' },
    objectives: { lang: 'en', text: 'The goal of the course' },
  });
  assert.equal(
    getDescriptionTexts(description, 'sq').objectives?.text,
    'Цел на предметот',
  );
});

test('an empty text is left out', () => {
  assert.deepEqual(
    getDescriptionTexts({ content: null, objectives: ' ' }, 'mk'),
    {
      content: undefined,
      objectives: undefined,
    },
  );
});

test('the lines of a text are its own and the wrapped ones', () => {
  assert.equal(estimateLines(`a\n${'b'.repeat(76)}`), 3);
});
