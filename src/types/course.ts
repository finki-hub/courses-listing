import { z } from 'zod/v4';

import type { Language } from '@/lib/i18n';

const optionalString = z.string().optional();

const courseSchema = z.object({
  '2008/2009': optionalString,
  '2009/2010': optionalString,
  '2010/2011': optionalString,
  // The 2011 and 2013 accreditations: deactivated, without levels.
  '2011-available': optionalString,
  '2011-available-from': optionalString,
  '2011-available-until': optionalString,
  '2011-channel': optionalString,
  '2011-code': optionalString,
  '2011-credits': optionalString,
  '2011-level': optionalString,
  '2011-name': optionalString,
  '2011-prerequisite': optionalString,
  '2011-semester': optionalString,
  '2011-state-asi': optionalString,
  '2011-state-iki': optionalString,
  '2011-state-info': optionalString,
  '2011-state-ke': optionalString,
  '2011-state-kni': optionalString,
  '2011-state-mt': optionalString,
  '2011-state-pet': optionalString,
  '2011-state-pit': optionalString,
  '2011/2012': optionalString,
  '2012/2013': optionalString,
  '2013-available': optionalString,
  '2013-available-from': optionalString,
  '2013-available-until': optionalString,
  '2013-channel': optionalString,
  '2013-code': optionalString,
  '2013-credits': optionalString,
  '2013-level': optionalString,
  '2013-name': optionalString,
  '2013-prerequisite': optionalString,
  '2013-semester': optionalString,
  '2013-state-asi': optionalString,
  '2013-state-iki': optionalString,
  '2013-state-info': optionalString,
  '2013-state-ke': optionalString,
  '2013-state-kni': optionalString,
  '2013-state-mt': optionalString,
  '2013-state-pet': optionalString,
  '2013-state-pit': optionalString,
  '2013/2014': optionalString,
  '2014/2015': optionalString,
  '2015/2016': optionalString,
  '2016/2017': optionalString,
  '2017/2018': optionalString,
  '2018-available': z.string(),
  '2018-available-from': optionalString,
  '2018-available-until': optionalString,
  '2018-channel': optionalString,
  '2018-code': optionalString,
  '2018-credits': optionalString,
  '2018-level': optionalString,
  '2018-name': optionalString,
  '2018-prerequisite': optionalString,
  '2018-semester': optionalString,
  '2018-state-imb': optionalString,
  '2018-state-ke': optionalString,
  '2018-state-ki': optionalString,
  '2018-state-kn': optionalString,
  '2018-state-pit': optionalString,
  '2018-state-seis': optionalString,
  '2018-state-siis': optionalString,
  '2018/2019': optionalString,
  '2019/2020': optionalString,
  '2020/2021': optionalString,
  '2021/2022': optionalString,
  '2022/2023': optionalString,
  '2023-available': z.string(),
  '2023-available-from': optionalString,
  '2023-available-until': optionalString,
  '2023-channel': optionalString,
  '2023-code': optionalString,
  '2023-credits': optionalString,
  '2023-level': optionalString,
  '2023-name': optionalString,
  '2023-prerequisite': optionalString,
  '2023-semester': optionalString,
  '2023-state-ie': optionalString,
  '2023-state-imb': optionalString,
  '2023-state-ki': optionalString,
  '2023-state-kn': optionalString,
  '2023-state-pit': optionalString,
  '2023-state-seis': optionalString,
  '2023-state-siis': optionalString,
  '2023-state-ssp': optionalString,
  '2023/2024': optionalString,
  '2024/2025': optionalString,
  '2025/2026': optionalString,
  '2026/2027': optionalString,
  abbreviation: optionalString,
  assistants: optionalString,
  channel: optionalString,
  // first or second (master's); missing on older files.
  cycle: optionalString,
  name: z.string(),
  'name-en': optionalString,
  // Left out for a master's course without known professors.
  professors: z.string().default(''),
  tags: optionalString,
});

export const coursesSchema = z.array(courseSchema);

export type CourseRaw = z.infer<typeof courseSchema>;

export const FEATURED_TAG = 'delemangi';

export const ALL_TAGS = [
  FEATURED_TAG,
  'ai',
  'coding',
  'databases',
  'devops',
  'filler',
  'hardware',
  'math',
  'mobile',
  'networking',
  'security',
  'software',
  'web',
];

export const getCourseTags = (course: CourseRaw): string[] =>
  course.tags?.split(',').filter(Boolean) ?? [];

export const ACADEMIC_YEARS = [
  '2026/2027',
  '2025/2026',
  '2024/2025',
  '2023/2024',
  '2022/2023',
  '2021/2022',
  '2020/2021',
  '2019/2020',
  '2018/2019',
  '2017/2018',
  '2016/2017',
  '2015/2016',
  '2014/2015',
  '2013/2014',
  '2012/2013',
  '2011/2012',
  '2010/2011',
  '2009/2010',
  '2008/2009',
] as const;

export type AcademicYear = (typeof ACADEMIC_YEARS)[number];

export type AccreditationInfo = {
  // The first and the last day the course can be enrolled and passed in
  // the accreditation (YYYY-MM-DD), when the catalog gives them.
  availableFrom?: string;
  availableUntil?: string;
  channel?: string;
  code?: string;
  level?: string;
  name?: string;
  prerequisite?: string;
  semester?: string;
};

export const COURSE_LEVELS = [1, 2, 3] as const;

export type CourseLevel = (typeof COURSE_LEVELS)[number];

export type CourseLevelFilter = CourseLevel | null;

export type SeasonFilter = 'summer' | 'winter' | null;

// Whether the course is in the accreditation, whether or not it can still
// be enrolled: the catalog gives its entry there. `-available` says whether
// it is open today; older files used it for membership alone.
const isInAccreditation = (
  course: CourseRaw,
  accreditation: CatalogAccreditation,
): boolean =>
  course[`${accreditation}-available`] === 'TRUE' ||
  course[`${accreditation}-name`] !== undefined ||
  course[`${accreditation}-code`] !== undefined;

export const getAccreditationInfo = (
  course: CourseRaw,
  accreditation: CatalogAccreditation,
): AccreditationInfo | undefined => {
  if (!isInAccreditation(course, accreditation)) return undefined;

  return {
    availableFrom: course[`${accreditation}-available-from`],
    availableUntil: course[`${accreditation}-available-until`],
    channel: course[`${accreditation}-channel`],
    code: course[`${accreditation}-code`],
    level: course[`${accreditation}-level`],
    name: course[`${accreditation}-name`],
    prerequisite: course[`${accreditation}-prerequisite`],
    semester: course[`${accreditation}-semester`],
  };
};

const SKOPJE_DATE = new Intl.DateTimeFormat('en-CA', {
  day: '2-digit',
  month: '2-digit',
  timeZone: 'Europe/Skopje',
  year: 'numeric',
});

// Today in Skopje, YYYY-MM-DD, as the catalog's dates are written.
export const getSkopjeToday = (now: number = Date.now()): string =>
  SKOPJE_DATE.format(now);

export type AccreditationAvailability =
  { date: string; kind: 'closed' | 'open' | 'upcoming' } | { kind: 'unknown' };

// Whether the course can be enrolled and passed in the accreditation on the
// day: before, within or after its dates. Without dates it is unknown.
export const getAccreditationAvailability = (
  info: AccreditationInfo,
  today: string = getSkopjeToday(),
): AccreditationAvailability => {
  const { availableFrom: from, availableUntil: until } = info;
  if (from === undefined || until === undefined) return { kind: 'unknown' };
  if (today < from) return { date: from, kind: 'upcoming' };
  if (today > until) return { date: until, kind: 'closed' };
  return { date: until, kind: 'open' };
};

// Whether the course is in the accreditation but can no longer be taken
// in it: past its last exam, else by the catalog's flag. An entry that has
// not opened yet is not closed.
export const isClosedInAccreditation = (
  course: CourseRaw,
  accreditation: CatalogAccreditation,
  today: string = getSkopjeToday(),
): boolean => {
  const info = getAccreditationInfo(course, accreditation);
  if (!info) return false;
  const availability = getAccreditationAvailability(info, today);
  return availability.kind === 'unknown'
    ? course[`${accreditation}-available`] !== 'TRUE'
    : availability.kind === 'closed';
};

export const getEnrollmentForYear = (
  course: CourseRaw,
  year: AcademicYear,
): number => {
  const value = course[year];
  return value ? Number.parseInt(value, 10) : 0;
};

const DEFAULT_CREDITS = 6;

export const getCourseCredits = (
  course: CourseRaw,
  accreditation: CatalogAccreditation,
): number => {
  const raw = course[`${accreditation}-credits`];
  if (raw) {
    // 2011 credits can be decimal (7.5).
    const parsed = Number.parseFloat(raw);
    return Number.isNaN(parsed) ? DEFAULT_CREDITS : parsed;
  }
  return DEFAULT_CREDITS;
};

// ---------------------------------------------------------------------------
// Accreditation
// ---------------------------------------------------------------------------

/**
 * The accreditations students still study by: the simulator, the
 * prerequisite map and the equivalencies use these.
 */
export type Accreditation = '2018' | '2023';

export const isAccreditation = (v: string): v is Accreditation =>
  v === '2018' || v === '2023';

/**
 * Every accreditation the listing and the course panel know, including the
 * deactivated ones. The undergraduate picker offers those the catalog has
 * curricula for; the master's one those with programs.
 */
export type CatalogAccreditation = '2011' | '2013' | Accreditation;

/** Newest first. */
export const CATALOG_ACCREDITATIONS: readonly CatalogAccreditation[] = [
  '2023',
  '2018',
  '2013',
  '2011',
];

export const ACTIVE_ACCREDITATIONS: readonly Accreditation[] = ['2023', '2018'];

const ACTIVE_SET: ReadonlySet<string> = new Set(ACTIVE_ACCREDITATIONS);

export const isCatalogAccreditation = (v: string): v is CatalogAccreditation =>
  (CATALOG_ACCREDITATIONS as readonly string[]).includes(v);

// Fully deactivated: no student studies by it any more.
export const isInactiveAccreditation = (
  accreditation: CatalogAccreditation,
): boolean => !ACTIVE_SET.has(accreditation);

// ---------------------------------------------------------------------------
// Study programs
// ---------------------------------------------------------------------------

// The programs before the 2018 accreditation: 2011 and 2013 share them.
const STUDY_PROGRAMS_LEGACY = [
  'asi',
  'iki',
  'info',
  'ke',
  'kni',
  'mt',
  'pet',
  'pit',
] as const;

const STUDY_PROGRAMS_2018 = [
  'imb',
  'ke',
  'ki',
  'kn',
  'pit',
  'seis',
  'siis',
] as const;

const STUDY_PROGRAMS_2023 = [
  'ie',
  'imb',
  'ki',
  'kn',
  'pit',
  'seis',
  'siis',
  'ssp',
] as const;

export const STUDY_PROGRAM_LABELS: Record<string, string> = {
  asi: 'АСИ',
  ie: 'ИЕ',
  iki: 'ИКИ',
  imb: 'ИМБ',
  info: 'ИНФО',
  ke: 'КЕ',
  ki: 'КИ',
  kn: 'КН',
  kni: 'КНИ',
  mt: 'МТ',
  pet: 'ПЕТ',
  pit: 'ПИТ',
  seis: 'СЕИС',
  siis: 'СИИС',
  ssp: 'ССП',
};

export const getCourseStateForProgram = (
  course: CourseRaw,
  accreditation: CatalogAccreditation,
  program: string,
): string | undefined => {
  const key = `${accreditation}-state-${program}`;
  return Object.hasOwn(course, key)
    ? course[key as keyof CourseRaw]
    : undefined;
};

const STUDY_PROGRAMS: Record<CatalogAccreditation, readonly string[]> = {
  '2011': STUDY_PROGRAMS_LEGACY,
  '2013': STUDY_PROGRAMS_LEGACY,
  '2018': STUDY_PROGRAMS_2018,
  '2023': STUDY_PROGRAMS_2023,
};

export const getStudyPrograms = (
  accreditation: CatalogAccreditation,
): readonly string[] => STUDY_PROGRAMS[accreditation];

// ---------------------------------------------------------------------------
// Course accessors
// ---------------------------------------------------------------------------

// In an accreditation students still study by.
export const isInActiveAccreditation = (course: CourseRaw): boolean =>
  ACTIVE_ACCREDITATIONS.some((accreditation) =>
    getAccreditationInfo(course, accreditation),
  );

// In no accreditation students still study by.
export const isInDeactivatedOnly = (course: CourseRaw): boolean =>
  CATALOG_ACCREDITATIONS.some((accreditation) =>
    getAccreditationInfo(course, accreditation),
  ) &&
  CATALOG_ACCREDITATIONS.every(
    (accreditation) =>
      isInactiveAccreditation(accreditation) ||
      !getAccreditationInfo(course, accreditation),
  );

export const getAccLabel = (course: CourseRaw): string =>
  CATALOG_ACCREDITATIONS.filter((accreditation) =>
    getAccreditationInfo(course, accreditation),
  ).join(', ');

// The catalog name in Macedonian, the accreditation's own when one is
// selected. The other languages show the official English name, if any.
export const getCourseName = (
  course: CourseRaw,
  accreditation: CatalogAccreditation | null,
  language: Language = 'mk',
): string => {
  const english = course['name-en'];
  if (language !== 'mk' && english) return english;
  return accreditation === null
    ? course.name
    : (getAccreditationInfo(course, accreditation)?.name ?? course.name);
};

export const hasChannel = (course: CourseRaw): boolean =>
  CATALOG_ACCREDITATIONS.some(
    (accreditation) => course[`${accreditation}-channel`] === '1',
  ) || course.channel === 'TRUE';

export const HIGH_ENROLLMENT_THRESHOLD = 200;
