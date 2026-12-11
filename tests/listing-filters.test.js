import assert from 'node:assert/strict';
import { test } from 'node:test';

import './alias-hooks.js';

const {
  getAllStaff,
  getCourseCode,
  getCurrentEnrollment,
  getDistinctCredits,
  getLatestEnrollmentYears,
  getListingCredits,
  getListingPrograms,
  isInactiveCourse,
} = await import('../src/lib/course-facts.ts');
const { filterCourses, sortCourses } =
  await import('../src/lib/course-filters.ts');
const {
  clearFilters,
  countActiveFilters,
  getActiveFilterSections,
  getFilterChips,
  removeFilterChip,
} = await import('../src/lib/listing-filter-chips.ts');
const { DEFAULT_LISTING_FILTERS } =
  await import('../src/lib/listing-url-state.ts');

// A 2023 course; `enrollment` maps academic years to student counts.
const makeCourse = ({ enrollment = {}, ...overrides }) => ({
  '2018-available': 'FALSE',
  '2023-available': 'TRUE',
  '2023-credits': '6',
  '2023-level': '2',
  '2023-semester': '3',
  '2023-state-kn': 'изборен',
  '2023-state-siis': 'нема',
  name: 'Course',
  professors: '',
  ...enrollment,
  ...overrides,
});

const WINTER = makeCourse({
  '2023-channel': '1',
  '2023-state-kn': 'задолжителен (сем. 3)',
  enrollment: { '2025/2026': '120', '2026/2027': '100' },
  name: 'Winter',
  professors: 'Костадин Мишев',
  tags: 'ai,web',
});
const SUMMER = makeCourse({
  '2023-credits': '4',
  '2023-semester': '4',
  assistants: 'Ана Тодоровска',
  enrollment: { '2025/2026': '300', '2026/2027': '0' },
  name: 'Summer',
  tags: 'web',
});
const RETIRED = makeCourse({
  '2023-available': 'FALSE',
  '2023-available-from': '2023-10-01',
  '2023-available-until': '2026-09-30',
  '2023-name': 'Retired',
  enrollment: { '2020/2021': '50' },
  name: 'Retired',
});
const NEVER = makeCourse({ '2023-semester': '5', name: 'Never' });
const COURSES = [WINTER, SUMMER, RETIRED, NEVER];

const names = (courses) => courses.map((course) => course.name);
const YEARS = getLatestEnrollmentYears(COURSES);
const filter = (criteria) =>
  names(
    filterCourses(COURSES, {
      ...DEFAULT_LISTING_FILTERS,
      enrollmentYears: YEARS,
      searchTerm: '',
      tags: new Set(),
      ...criteria,
    }),
  );

test('the latest enrollment year is tracked per season', () => {
  assert.deepEqual(YEARS, {
    all: '2026/2027',
    summer: '2025/2026',
    winter: '2026/2027',
  });
  assert.equal(getCurrentEnrollment(WINTER, YEARS), 100);
  assert.equal(getCurrentEnrollment(SUMMER, YEARS), 300);
});

test('a course is inactive when no accreditation it is in is open, enrolled or not', () => {
  assert.deepEqual(
    names(COURSES.filter((course) => isInactiveCourse(course, '2026-12-11'))),
    ['Retired'],
  );
  // Before its last exam it is still open.
  assert.equal(isInactiveCourse(RETIRED, '2026-09-30'), false);
  // Nor is one that has not opened yet.
  assert.equal(
    isInactiveCourse(
      {
        '2018-available': 'FALSE',
        '2023-available': 'FALSE',
        '2023-available-from': '2028-10-01',
        '2023-available-until': '2037-01-31',
        '2023-name': 'Upcoming',
        name: 'Upcoming',
        professors: '',
      },
      '2026-12-11',
    ),
    false,
  );
  // A course in no accreditation (a master's one) is not inactive.
  assert.equal(isInactiveCourse({ name: 'Master', professors: '' }), false);
});

test('staff and credits options come from the data', () => {
  assert.deepEqual(getAllStaff(COURSES), ['Ана Тодоровска', 'Костадин Мишев']);
  assert.deepEqual(getDistinctCredits(COURSES), [4, 6]);
});

test('curriculum filters match within the course accreditation', () => {
  assert.deepEqual(filter({ semester: 4 }), ['Summer']);
  assert.deepEqual(filter({ credits: 6, semester: 3 }), ['Winter', 'Retired']);
  assert.deepEqual(filter({ program: 'kn', programState: 'required' }), [
    'Winter',
  ]);
  assert.deepEqual(filter({ program: 'kn', programState: 'elective' }), [
    'Summer',
    'Retired',
    'Never',
  ]);
  assert.deepEqual(filter({ program: 'siis' }), []);
  assert.deepEqual(filter({ accreditation: '2018' }), []);
});

test('status filters hide inactive, unoffered and channel-less courses', () => {
  assert.deepEqual(filter({ hideInactive: true }), [
    'Winter',
    'Summer',
    'Never',
  ]);
  assert.deepEqual(filter({ offeredOnly: true }), ['Winter', 'Summer']);
  assert.deepEqual(filter({ channelOnly: true }), ['Winter']);
  assert.deepEqual(filter({ staff: 'Ана Тодоровска' }), ['Summer']);
  assert.deepEqual(filter({ staff: 'todorov' }), ['Summer']);
});

test('tags match any or all of the selected ones', () => {
  const tags = new Set(['ai', 'web']);
  assert.deepEqual(filter({ tags }), ['Winter', 'Summer']);
  assert.deepEqual(filter({ tagMode: 'all', tags }), ['Winter']);
});

const sort = (column, direction) =>
  names(
    sortCourses([...COURSES, makeCourse({ '2023-semester': '', name: 'Z' })], {
      accreditation: null,
      column,
      direction,
      enrollmentYears: YEARS,
      language: 'mk',
    }),
  );

test('popularity and semester sorts put missing values last', () => {
  assert.deepEqual(sort('popularity', 'desc').slice(0, 2), [
    'Summer',
    'Winter',
  ]);
  assert.deepEqual(sort('semester', 'asc'), [
    'Retired',
    'Winter',
    'Summer',
    'Never',
    'Z',
  ]);
  assert.equal(sort('semester', 'desc').at(-1), 'Z');
});

test('chips list active filters and remove them one by one', () => {
  const filters = {
    ...DEFAULT_LISTING_FILTERS,
    hideInactive: true,
    program: 'kn',
    programState: 'required',
    query: ' web ',
    tags: ['ai'],
  };
  const chips = getFilterChips(filters);
  assert.deepEqual(chips, [
    { kind: 'query', value: 'web' },
    { kind: 'program', value: 'kn' },
    { kind: 'inactive', value: '' },
    { kind: 'tag', value: 'ai' },
  ]);
  const withoutProgram = removeFilterChip(filters, chips[1]);
  assert.equal(withoutProgram.program, null);
  assert.equal(withoutProgram.programState, null);
  assert.deepEqual(removeFilterChip(filters, chips[3]).tags, []);
  assert.equal(countActiveFilters(filters), 3);
  assert.equal(countActiveFilters(DEFAULT_LISTING_FILTERS), 0);
  const sections = getActiveFilterSections(filters);
  assert.equal(sections.size, 3);
  for (const section of ['program', 'status', 'topics']) {
    assert.ok(sections.has(section), section);
  }
  assert.equal(getActiveFilterSections(DEFAULT_LISTING_FILTERS).size, 0);
  assert.deepEqual(clearFilters({ ...filters, tagMode: 'all' }), {
    ...DEFAULT_LISTING_FILTERS,
    tagMode: 'all',
  });
});

test("the master's view never shows undergraduate-only chips", () => {
  // Its accreditation is its own: a chosen one shows, as in the listing.
  const filters = {
    ...DEFAULT_LISTING_FILTERS,
    accreditation: '2018',
    cycle: 'master',
    level: 2,
    semester: 3,
    staff: 'Ана',
    tags: ['ai'],
  };
  assert.deepEqual(
    getFilterChips(filters).map((chip) => chip.kind),
    ['accreditation', 'staff'],
  );
});

test('a course code follows the accreditation it is shown by', () => {
  const both = makeCourse({
    '2018-available': 'TRUE',
    '2018-code': 'F18L2W001',
    '2023-code': 'F23L2W001',
  });
  assert.equal(getCourseCode(both, null), 'F23L2W001');
  assert.equal(getCourseCode(both, '2018'), 'F18L2W001');
  assert.equal(getCourseCode(RETIRED, null), undefined);
});

test('the deactivated 2013 accreditation keeps its program codes apart', () => {
  // A 2013-only course on the 2013 program that shares the 2018 code "ke".
  const old = {
    '2013-available': 'TRUE',
    '2013-credits': '6',
    '2013-semester': '2',
    '2013-state-ke': 'задолжителен',
    '2018-available': 'FALSE',
    '2023-available': 'FALSE',
    name: 'Old',
    professors: '',
  };
  const courses = [...COURSES, old];
  const match = (criteria) =>
    names(
      filterCourses(courses, {
        ...DEFAULT_LISTING_FILTERS,
        searchTerm: '',
        tags: new Set(),
        ...criteria,
      }),
    );

  assert.deepEqual(match({ semester: 2 }), ['Old']);
  // Browsing every accreditation lists only the current courses.
  assert.deepEqual(match({ currentOnly: true, semester: 2 }), []);
  assert.equal(match({ currentOnly: true }).includes('Old'), false);
  assert.deepEqual(match({ accreditation: '2013' }), ['Old']);
  assert.deepEqual(match({ accreditation: '2013', program: 'ke' }), ['Old']);
  // Without an accreditation, "ke" is the active program of that code.
  assert.deepEqual(match({ program: 'ke' }), []);
  assert.equal(getListingPrograms(null).includes('asi'), false);
  assert.equal(getListingPrograms('2013').includes('asi'), true);
  assert.equal(getListingPrograms('2011').includes('asi'), true);
});

test('2011 credits can be decimal', () => {
  const old = {
    '2011-available': 'TRUE',
    '2011-credits': '7.5',
    '2011-state-iki': 'изборен (сем. 6)',
    '2018-available': 'FALSE',
    '2023-available': 'FALSE',
    name: 'Old',
    professors: '',
  };
  assert.deepEqual(getDistinctCredits([old]), [7.5]);
  // Browsing every accreditation offers only the current courses' credits.
  assert.deepEqual(getListingCredits([old], null), []);
  assert.deepEqual(getListingCredits([old], '2011'), [7.5]);
  const match = (criteria) =>
    names(
      filterCourses([old], {
        ...DEFAULT_LISTING_FILTERS,
        searchTerm: '',
        tags: new Set(),
        ...criteria,
      }),
    );
  assert.deepEqual(match({ accreditation: '2011', credits: 7.5 }), ['Old']);
  // Its name and code find it.
  const named = { ...old, '2011-code': 'ETF001', '2011-name': 'Стар' };
  const found = (searchTerm) =>
    names(
      filterCourses([named], {
        ...DEFAULT_LISTING_FILTERS,
        searchTerm,
        tags: new Set(),
      }),
    );
  assert.deepEqual(found('стар'), ['Old']);
  assert.deepEqual(found('etf001'), ['Old']);
});
