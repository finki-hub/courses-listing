import {
  ACADEMIC_YEARS,
  type AcademicYear,
  ACTIVE_ACCREDITATIONS,
  CATALOG_ACCREDITATIONS,
  type CatalogAccreditation,
  type CourseRaw,
  getAccreditationInfo,
  getCourseCredits,
  getEnrollmentForYear,
  getSkopjeToday,
  getStudyPrograms,
  isClosedInAccreditation,
} from '@/types/course';

// Facts derived from the catalog that the listing filters and sorts by.

const STAFF_COLLATOR = new Intl.Collator('mk');

// How a course's season is known: by default from its accreditation
// semester; master's courses take it from their programs.
export type SeasonResolver = (course: CourseRaw) => Season | undefined;

type Season = 'summer' | 'winter';

// The accreditation a course is shown by: the selected one, else the newest
// that has the course.
export const getPrimaryAccreditation = (
  course: CourseRaw,
  preferred: CatalogAccreditation | null,
): CatalogAccreditation | undefined =>
  (preferred === null
    ? CATALOG_ACCREDITATIONS
    : [preferred, ...CATALOG_ACCREDITATIONS]
  ).find((accreditation) => getAccreditationInfo(course, accreditation));

export const getCourseSemester = (
  course: CourseRaw,
  preferred: CatalogAccreditation | null,
): number | undefined => {
  const accreditation = getPrimaryAccreditation(course, preferred);
  if (accreditation === undefined) return undefined;
  const semester = Number.parseInt(
    getAccreditationInfo(course, accreditation)?.semester ?? '',
    10,
  );
  return Number.isNaN(semester) ? undefined : semester;
};

// The code of the accreditation a course is shown by.
export const getCourseCode = (
  course: CourseRaw,
  preferred: CatalogAccreditation | null,
): string | undefined => {
  const accreditation = getPrimaryAccreditation(course, preferred);
  return accreditation === undefined
    ? undefined
    : getAccreditationInfo(course, accreditation)?.code;
};

export const getPrimaryCredits = (
  course: CourseRaw,
  preferred: CatalogAccreditation | null,
): number | undefined => {
  const accreditation = getPrimaryAccreditation(course, preferred);
  return accreditation === undefined
    ? undefined
    : getCourseCredits(course, accreditation);
};

// The newest academic year with any enrollment, overall and per season. A
// year in progress has winter figures before summer ones, so summer courses
// are measured against the newest year that has summer figures.
export type EnrollmentYears = {
  readonly all?: AcademicYear;
  readonly summer?: AcademicYear;
  readonly winter?: AcademicYear;
};

const getCourseSeason = (course: CourseRaw): Season | undefined => {
  const semester = getCourseSemester(course, null);
  if (semester === undefined) return undefined;
  return semester % 2 === 1 ? 'winter' : 'summer';
};

const findLatestYear = (
  courses: readonly CourseRaw[],
): AcademicYear | undefined =>
  ACADEMIC_YEARS.find((year) =>
    courses.some((course) => getEnrollmentForYear(course, year) > 0),
  );

export const getLatestEnrollmentYears = (
  courses: readonly CourseRaw[],
  getSeason: SeasonResolver = getCourseSeason,
): EnrollmentYears => ({
  all: findLatestYear(courses),
  summer: findLatestYear(
    courses.filter((course) => getSeason(course) === 'summer'),
  ),
  winter: findLatestYear(
    courses.filter((course) => getSeason(course) === 'winter'),
  ),
});

// Enrollment in the newest year with figures for the course's season.
export const getCurrentEnrollment = (
  course: CourseRaw,
  years: EnrollmentYears,
  getSeason: SeasonResolver = getCourseSeason,
): number => {
  const season = getSeason(course);
  const year = (season === undefined ? undefined : years[season]) ?? years.all;
  return year === undefined ? 0 : getEnrollmentForYear(course, year);
};

// Inactive: in an accreditation, and closed in every one it is in (each
// accreditation closes its courses by semester), so no student can take it
// again. A course not yet open somewhere is not inactive.
export const isInactiveCourse = (
  course: CourseRaw,
  today: string = getSkopjeToday(),
): boolean => {
  const entries = CATALOG_ACCREDITATIONS.filter((accreditation) =>
    getAccreditationInfo(course, accreditation),
  );
  return (
    entries.length > 0 &&
    entries.every((accreditation) =>
      isClosedInAccreditation(course, accreditation, today),
    )
  );
};

export const getCourseStaff = (course: CourseRaw): string[] =>
  [course.professors, course.assistants]
    .flatMap((value = '') => value.split('\n'))
    .map((name) => name.trim())
    .filter((name) => name !== '');

export const getAllStaff = (courses: readonly CourseRaw[]): string[] =>
  [...new Set(courses.flatMap((course) => getCourseStaff(course)))].sort(
    (a, b) => STAFF_COLLATOR.compare(a, b),
  );

// The credits courses give in the given accreditations.
export const getDistinctCredits = (
  courses: readonly CourseRaw[],
  accreditations: readonly CatalogAccreditation[] = CATALOG_ACCREDITATIONS,
): number[] =>
  [
    ...new Set(
      courses.flatMap((course) =>
        accreditations
          .filter((accreditation) =>
            getAccreditationInfo(course, accreditation),
          )
          .map((accreditation) => getCourseCredits(course, accreditation)),
      ),
    ),
  ].sort((a, b) => a - b);

// The credit options of the listing: browsing every accreditation lists only
// the current courses.
export const getListingCredits = (
  courses: readonly CourseRaw[],
  accreditation: CatalogAccreditation | null,
): number[] =>
  getDistinctCredits(
    courses,
    accreditation === null ? ACTIVE_ACCREDITATIONS : [accreditation],
  );

// Study programs of the selected accreditation, or of the active ones: the
// deactivated accreditation reuses some program codes for other programs.
export const getListingPrograms = (
  accreditation: CatalogAccreditation | null,
): string[] => [
  ...new Set(
    (accreditation === null ? ACTIVE_ACCREDITATIONS : [accreditation]).flatMap(
      (value) => getStudyPrograms(value),
    ),
  ),
];

// Every study program a listing link can name, in any accreditation.
export const ALL_LISTING_PROGRAMS: readonly string[] = [
  ...new Set(
    CATALOG_ACCREDITATIONS.flatMap((value) => getStudyPrograms(value)),
  ),
];
