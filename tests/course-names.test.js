import assert from 'node:assert/strict';
import { test } from 'node:test';

import './alias-hooks.js';

const {
  buildEnglishNameIndex,
  createCourseNameTranslator,
  localizePrerequisiteText,
} = await import('../src/lib/course-names.ts');
const { getCourseName } = await import('../src/types/course.ts');
const { en } = await import('../src/lib/locales/en.ts');
const { sq } = await import('../src/lib/locales/sq.ts');
const { tr } = await import('../src/lib/locales/tr.ts');

const COURSES = [
  {
    '2018-name': 'Мрежна безбедност',
    '2023-name': 'Сајбер безбедност',
    cycle: 'first',
    name: 'Сајбер безбедност',
    'name-en': 'Cybersecurity',
  },
  {
    cycle: 'first',
    name: 'Компјутерски мрежи',
    'name-en': 'Computer networks',
  },
  {
    cycle: 'first',
    name: 'Компјутерски мрежи и безбедност',
    'name-en': 'Computer networks and security',
  },
  // A master's course with an undergraduate name keeps the undergraduate one.
  { cycle: 'second', name: 'Компјутерски мрежи', 'name-en': 'Networks (MSc)' },
  // One course had the name that another has now.
  {
    '2018-name': 'Роботика',
    cycle: 'first',
    name: 'Вештачка интелигенција за игри',
    'name-en': 'AI for Games',
  },
  { cycle: 'first', name: 'Роботика', 'name-en': 'Robotics' },
  { cycle: 'first', name: 'Без превод' },
];

const index = buildEnglishNameIndex(COURSES);
const translate = createCourseNameTranslator(index);
const knownNames = index.keys().toArray();
const words = en.prerequisiteText;

test('every name a course goes by translates to its English name', () => {
  assert.equal(translate('Мрежна безбедност'), 'Cybersecurity');
  assert.equal(translate('Сајбер безбедност'), 'Cybersecurity');
  assert.equal(translate('  сајбер БЕЗБЕДНОСТ '), 'Cybersecurity');
  assert.equal(translate('Компјутерски мрежи'), 'Computer networks');
  assert.equal(translate('Без превод'), 'Без превод');
  assert.equal(translate('Роботика'), 'Robotics');
  assert.equal(translate('Непознат'), 'Непознат');
});

test('every language but Macedonian shows the English name', () => {
  const renamed = COURSES[0];
  const untranslated = COURSES.at(-1);
  assert.equal(getCourseName(renamed, null, 'mk'), 'Сајбер безбедност');
  for (const language of ['en', 'sq', 'tr']) {
    assert.equal(getCourseName(renamed, null, language), 'Cybersecurity');
    assert.equal(getCourseName(untranslated, null, language), 'Без превод');
  }
});

const localize = (text) =>
  localizePrerequisiteText(text, { knownNames, translate, words });

test('a prerequisite translates its courses and the words between them', () => {
  assert.equal(
    localize('Компјутерски мрежи или компјутерски мрежи и безбедност'),
    'Computer networks or Computer networks and security',
  );
  assert.equal(
    localize('Сајбер безбедност и (Компјутерски мрежи или Без превод)'),
    'Cybersecurity and (Computer networks or Без превод)',
  );
  assert.equal(localize('150 кредити'), '150 credits');
  // Words inside course names are left alone.
  assert.equal(
    localize('Компјутерски мрежи и безбедност'),
    'Computer networks and security',
  );
});

test('words inside unknown and repeated course names are left alone', () => {
  assert.equal(
    localize('Алгоритми и структури, Компјутерски мрежи'),
    'Алгоритми и структури, Computer networks',
  );
  assert.equal(
    localize('Компјутерски мрежи и 150 кредити и (Без превод)'),
    'Computer networks and 150 credits and (Без превод)',
  );
});

test('Albanian and Turkish show English course names between their own words', () => {
  const text = 'Компјутерски мрежи и безбедност или 150 кредити';
  const localizeWords = (language) =>
    localizePrerequisiteText(text, {
      knownNames,
      translate,
      words: language.prerequisiteText,
    });
  assert.equal(
    localizeWords(sq),
    'Computer networks and security ose 150 kredite',
  );
  assert.equal(
    localizeWords(tr),
    'Computer networks and security veya 150 kredi',
  );
});
