import { type Accessor, createEffect, createMemo } from 'solid-js';

import { useMasterData } from '@/data/use-master-data';
import { type SeasonResolver } from '@/lib/course-facts';
import { languageLocales } from '@/lib/i18n';
import { useLanguage } from '@/lib/LanguageProvider';
import { type ListingFilters } from '@/lib/listing-url-state';
import { buildCurriculum } from '@/lib/master-curriculum';
import {
  buildProgramIndex,
  DEFAULT_MASTER_ACCREDITATION,
  type DegreeProgram,
  formatProgramSummary,
  getMasterCreditOptions,
  getMasterCredits,
  getMasterPrograms,
  getMasterSeason,
  getProgramAccreditation,
  getProgramEntries,
  getProgramTitle,
  isMasterCourse,
  matchesMasterCriteria,
  type ProgramCourse,
  summarizePrograms,
} from '@/lib/master-programs';
import {
  CATALOG_ACCREDITATIONS,
  type CatalogAccreditation,
  type CourseRaw,
  getCourseName,
} from '@/types/course';

// The accreditation the master's view shows: the chosen one, else the newest.
export const getMasterAccreditation = (
  filters: ListingFilters,
): CatalogAccreditation =>
  filters.accreditation ?? DEFAULT_MASTER_ACCREDITATION;

// Filters that need the programs to decide.
export const hasProgramFilters = (filters: ListingFilters): boolean =>
  filters.program !== null ||
  filters.programState !== null ||
  filters.season !== null ||
  filters.credits !== null;

// The courses of each cycle, and for master's courses the programs of the
// chosen accreditation that list them, loaded the first time the master's
// view is shown.
export const useMasterListing = (
  courses: Accessor<readonly CourseRaw[]>,
  isMaster: Accessor<boolean>,
  accreditation: Accessor<CatalogAccreditation>,
) => {
  const { language, t } = useLanguage();
  const masterData = useMasterData();

  createEffect(
    () => isMaster(),
    (masterView) => {
      if (masterView) masterData.request();
    },
  );

  // Reading an errored load returns no data: only use it once it is ready.
  const loadedData = () => masterData.data();
  const loaded = () => loadedData() !== undefined;

  const masterCourses = createMemo(() => courses().filter(isMasterCourse));
  const undergraduateCourses = createMemo(() =>
    courses().filter((course) => !isMasterCourse(course)),
  );

  const masterPrograms = createMemo(() =>
    getMasterPrograms(loadedData()?.programs ?? [], accreditation()),
  );
  // Only the rows of the accreditation's programs: a course none of them
  // lists is not in its master's view.
  const index = createMemo(() => {
    const codes = new Set(masterPrograms().map(({ code }) => code));
    return buildProgramIndex(
      (loadedData()?.programCourses ?? []).filter((row) =>
        codes.has(row.program),
      ),
    );
  });
  // Every program's rows, for the course panel's history across
  // accreditations.
  const fullIndex = createMemo(() =>
    buildProgramIndex(loadedData()?.programCourses ?? []),
  );
  const programs = createMemo(
    () =>
      new Map<string, DegreeProgram>(
        (loadedData()?.programs ?? []).map((program) => [
          program.code,
          program,
        ]),
      ),
  );
  // The course a program's row names: in the row's cycle, else by name.
  const coursesByName = createMemo(() => {
    const byName = new Map<string, CourseRaw>();
    for (const course of courses()) {
      byName.set(`${course.cycle ?? ''}\u{0}${course.name}`, course);
      if (!byName.has(course.name)) byName.set(course.name, course);
    }
    return byName;
  });
  const findCourse = (entry: ProgramCourse): CourseRaw | undefined =>
    coursesByName().get(`${entry.cycle ?? ''}\u{0}${entry.course}`) ??
    coursesByName().get(entry.course);

  const entries = (course: CourseRaw): readonly ProgramCourse[] =>
    getProgramEntries(index(), course);
  const accreditationOf = (code: string): CatalogAccreditation | undefined => {
    const program = programs().get(code);
    return program === undefined ? undefined : getProgramAccreditation(program);
  };
  // The programs that list the course in each accreditation, newest first.
  const entriesByAccreditation = (course: CourseRaw) => {
    const all = getProgramEntries(fullIndex(), course);
    return CATALOG_ACCREDITATIONS.map((value) => ({
      accreditation: value,
      entries: all.filter((entry) => accreditationOf(entry.program) === value),
    })).filter((group) => group.entries.length > 0);
  };
  const getSeason: SeasonResolver = (course) =>
    getMasterSeason(entries(course));
  // A selected program's own credits, else the credits most programs give.
  const getCredits = (
    course: CourseRaw,
    program: null | string = null,
  ): number | undefined => getMasterCredits(entries(course), program);
  const programTitle = (code: string): string =>
    getProgramTitle(programs().get(code), code, language());

  // Program-based filters need the programs: until they load (or when they
  // failed), they match nothing and the results show why.
  const matches = (course: CourseRaw, filters: ListingFilters): boolean =>
    loaded()
      ? entries(course).length > 0 &&
        matchesMasterCriteria(entries(course), {
          credits: filters.credits,
          kind: filters.programState,
          program: filters.program,
          season: filters.season,
        })
      : !hasProgramFilters(filters);

  return {
    accreditation,
    // The accreditations with master's programs; all of them until loaded.
    accreditations: createMemo(() => {
      const data = loadedData();
      if (data === undefined) return CATALOG_ACCREDITATIONS;
      const present = new Set(
        getMasterPrograms(data.programs).map((program) =>
          getProgramAccreditation(program),
        ),
      );
      return CATALOG_ACCREDITATIONS.filter((value) => present.has(value));
    }),
    creditOptions: createMemo(() =>
      getMasterCreditOptions(masterCourses(), index()),
    ),
    curriculum: (code: string) =>
      buildCurriculum(loadedData()?.programCourses ?? [], code, {
        // Every other language shows the English names.
        locale: languageLocales[language() === 'mk' ? 'mk' : 'en'],
        nameOf: (row) => {
          const course = findCourse(row);
          return course === undefined
            ? row.course
            : getCourseName(course, null, language());
        },
      }),
    entries,
    entriesByAccreditation,
    error: masterData.error,
    findCourse,
    getCredits,
    getSeason,
    loaded,
    loading: masterData.loading,
    masterCourses,
    matches,
    // The accreditation a master's program belongs to, if the data has it.
    programAccreditation: accreditationOf,
    programCodes: createMemo(() => masterPrograms().map(({ code }) => code)),
    programEcts: (code: string): null | number =>
      programs().get(code)?.ects ?? null,
    programOptions: createMemo(() =>
      masterPrograms().map((program) => ({
        label: `${program.code}: ${programTitle(program.code)}`,
        value: program.code,
      })),
    ),
    programTitle,
    request: masterData.request,
    summary: (course: CourseRaw): string =>
      loaded()
        ? formatProgramSummary(
            summarizePrograms(entries(course)),
            t(),
            language(),
          )
        : '',
    undergraduateCourses,
  };
};

export type MasterListing = ReturnType<typeof useMasterListing>;
