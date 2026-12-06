import assert from 'node:assert/strict';
import { test } from 'node:test';

import './alias-hooks.js';
import { ELECTIVE, makeCourse } from './support/simulator-fixtures.js';

const { computeEnabledMap, computeReasonMap } =
  await import('../src/lib/simulator.ts');
const { en } = await import('../src/lib/locales/en.ts');

const COURSES = [
  makeCourse({ name: 'Изборна', semester: 3, state: ELECTIVE }),
  makeCourse({
    name: 'Следна',
    prereqNode: { name: 'Изборна', type: 'course' },
    semester: 5,
  }),
];
const courseInfoMap = new Map(COURSES.map((course) => [course.name, course]));

const enabledFor = (statuses) =>
  computeEnabledMap({
    courseInfoMap,
    courses: COURSES,
    statuses,
    totalCredits: 0,
  });

test('an elective listed as a prerequisite must be met', () => {
  assert.equal(enabledFor({})['Следна'], false);
  assert.equal(
    enabledFor({ Изборна: { listened: true, passed: false } })['Следна'],
    false,
  );
  assert.equal(
    enabledFor({ Изборна: { listened: true, passed: true } })['Следна'],
    true,
  );

  const reasons = computeReasonMap(
    {
      courseInfoMap,
      courses: COURSES,
      enabledMap: enabledFor({}),
      fullLevels: new Set(),
      overLimitSet: new Set(),
      statuses: {},
      totalCredits: 0,
    },
    en,
  );
  assert.ok(reasons['Следна'].includes(en.reasons.prerequisite));
  assert.ok(!reasons['Следна'].includes(en.reasons.noPrerequisite));
  assert.ok(reasons['Следна'].includes('❌ Изборна'));
});
