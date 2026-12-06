import assert from 'node:assert/strict';
import { test } from 'node:test';

import './alias-hooks.js';
import {
  ELECTIVE,
  makeCourse,
  passedAll,
} from './support/simulator-fixtures.js';

const { getReferenceYear, getUpcomingSeason, rankNextCourses } =
  await import('../src/lib/next-courses.ts');

const POPULAR = 'Голема изборна';

const popular = (previous) => ({
  enrollment: { '2025/2026': String(previous), '2026/2027': String(0) },
});

const COURSES = [
  makeCourse({ name: 'Калкулус', semester: 1 }),
  makeCourse({ name: 'Бази на податоци', semester: 3 }),
  makeCourse({
    level: 3,
    name: 'Мала изборна',
    semester: 3,
    state: ELECTIVE,
    ...popular(40),
  }),
  makeCourse({
    level: 3,
    name: POPULAR,
    semester: 3,
    state: ELECTIVE,
    ...popular(400),
  }),
  makeCourse({ level: 2, name: 'Изборна L2', semester: 1, state: ELECTIVE }),
  makeCourse({ name: 'Заклучен', semester: 5 }),
  makeCourse({ name: 'Летен', semester: 2 }),
];
const CONTEXT = {
  enabledMap: { Заклучен: false },
  fullLevels: new Set(),
  level: null,
  season: 'winter',
  statuses: passedAll(['Калкулус']),
};
const ranked = (context) =>
  rankNextCourses(COURSES, { ...CONTEXT, ...context }).items.map(
    (item) => item.course.name,
  );

test('the upcoming season is summer from October to February', () => {
  assert.deepEqual(
    [1, 2, 3, 9, 10, 12].map((month) => getUpcomingSeason(month)),
    ['summer', 'summer', 'winter', 'winter', 'summer', 'summer'],
  );
});

test('next courses rank required first, then electives by semester and popularity', () => {
  assert.deepEqual(ranked({}), [
    'Бази на податоци',
    'Изборна L2',
    POPULAR,
    'Мала изборна',
  ]);
  assert.deepEqual(ranked({ fullLevels: new Set([2]) }), [
    'Бази на податоци',
    POPULAR,
    'Мала изборна',
  ]);
  assert.deepEqual(ranked({ season: 'summer' }), ['Летен']);
  assert.deepEqual(ranked({ level: 2 }), ['Изборна L2']);
});

test('popularity uses the latest year with data among the candidates', () => {
  const { items, year } = rankNextCourses(COURSES, CONTEXT);
  assert.equal(year, '2025/2026');
  assert.equal(
    items.find((item) => item.course.name === POPULAR).enrollment,
    400,
  );
  assert.equal(getReferenceYear([COURSES[0]]), undefined);
});

test('within a semester, courses that open up more come before popular ones', () => {
  const opener = makeCourse({
    level: 3,
    name: 'Отворач',
    semester: 3,
    state: ELECTIVE,
    ...popular(10),
  });
  const follower = {
    ...makeCourse({ name: 'Следбеник', semester: 5 }),
    prerequisite: 'Отворач',
  };
  const { items } = rankNextCourses([...COURSES, opener, follower], CONTEXT);
  const electives = items
    .filter((item) => !item.required && item.course.semester === 3)
    .map((item) => [item.course.name, item.unlocks]);
  assert.deepEqual(electives, [
    ['Отворач', 1],
    [POPULAR, 0],
    ['Мала изборна', 0],
  ]);
});
