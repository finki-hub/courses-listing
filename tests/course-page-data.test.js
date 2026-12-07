import assert from 'node:assert/strict';
import { test } from 'node:test';

import './alias-hooks.js';

const { coursePageKey, getCoursePages } =
  await import('../src/lib/course-page-data.ts');

const COURSE = {
  '2018-code': 'F18L3W024',
  '2018-credits': '6',
  '2018-prerequisite': 'Алгоритми и податочни структури',
  '2018-semester': '5',
  '2023-code': 'F23L3W024',
  '2023-credits': '6',
  '2023-prerequisite': 'Алгоритми и податочни структури',
  '2023-semester': '5',
  name: 'Веб програмирање',
  'name-en': 'Web programming',
};

const DESCRIPTION_START = /^Веб програмирање · F23L3W024 · /u;

const OLD_DESCRIPTION = /Семестар 5/u;

const MASTERS_COURSE = { cycle: 'second', name: 'Data <Engineering>' };

test('course pages carry the metadata and Course data the server injects', () => {
  const pages = getCoursePages([COURSE, MASTERS_COURSE]);
  const page = pages[coursePageKey('F23L3W024')];
  assert.ok(page);
  assert.equal(page.title, 'Веб програмирање · ФИНКИ Хаб / Предмети');
  assert.equal(page.url, 'https://courses.finki-hub.com/?course=F23L3W024');
  assert.match(page.description, DESCRIPTION_START);

  const course = JSON.parse(page.jsonLd);
  assert.equal(course['@type'], 'Course');
  assert.equal(course.courseCode, 'F23L3W024');
  assert.equal(course.alternateName, 'Web programming');
  assert.equal(course.numberOfCredits, 6);
  assert.equal(course.coursePrerequisites, 'Алгоритми и податочни структури');
  assert.equal(course.url, page.url);
});

test('a course without a code is found by its name, and its data stays inside the script element', () => {
  const page = getCoursePages([MASTERS_COURSE])[
    coursePageKey(' data <engineering> ')
  ];
  assert.ok(page);
  assert.ok(!page.jsonLd.includes('<'));
  const course = JSON.parse(page.jsonLd);
  assert.equal(course.name, 'Data <Engineering>');
  assert.equal(course.courseCode, undefined);
  assert.equal(course.numberOfCredits, undefined);
});

test('a course only in the deactivated 2013 accreditation keeps its facts', () => {
  const old = {
    '2013-credits': '6',
    '2013-prerequisite': 'Структурно програмирање',
    '2013-semester': '5',
    name: 'Интернет програмирање',
  };
  const page = getCoursePages([old])[coursePageKey('Интернет програмирање')];
  assert.ok(page);
  const course = JSON.parse(page.jsonLd);
  assert.equal(course.numberOfCredits, 6);
  assert.equal(course.coursePrerequisites, 'Структурно програмирање');
  assert.match(page.description, OLD_DESCRIPTION);
});

test('doctoral courses get no pages', () => {
  const pages = getCoursePages([{ cycle: 'third', name: 'Докторски' }]);
  assert.deepEqual(Object.keys(pages), []);
});
