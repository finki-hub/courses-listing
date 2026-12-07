import type { CourseRaw } from '../types/course.ts';

import { getCoursePageDetail } from './course-metadata.ts';
import { getCourseLinkValue } from './listing-url-state.ts';

// What the server puts in a course page's HTML before the app runs, so link
// previews and crawlers that do not run JavaScript see the course itself.
export type CoursePageData = {
  description: string;
  jsonLd: string;
  title: string;
  url: string;
};

const FINKI = {
  '@type': 'CollegeOrUniversity',
  name: 'Факултет за информатички науки и компјутерско инженерство',
  sameAs: 'https://finki.ukim.mk',
};

const LESS_THAN_ESCAPE = String.raw`\u003C`;

const firstValue = (...values: Array<string | undefined>) =>
  values.find((value) => value !== undefined && value.trim() !== '');

// The lookup key the server uses for a `?course=` value.
export const coursePageKey = (value: string): string =>
  value.trim().toLocaleLowerCase();

export const getCoursePageData = (course: CourseRaw): CoursePageData => {
  const detail = getCoursePageDetail(course)('mk');
  const credits = Number(
    firstValue(
      course['2023-credits'],
      course['2018-credits'],
      course['2013-credits'],
      course['2011-credits'],
    ),
  );
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    alternateName: firstValue(course['name-en']),
    courseCode: firstValue(
      course['2023-code'],
      course['2018-code'],
      course['2013-code'],
      course['2011-code'],
    ),
    coursePrerequisites: firstValue(
      course['2023-prerequisite'],
      course['2018-prerequisite'],
      course['2013-prerequisite'],
      course['2011-prerequisite'],
    ),
    description: detail.description,
    inLanguage: 'mk',
    name: course.name,
    numberOfCredits: credits > 0 ? credits : undefined,
    provider: FINKI,
    url: detail.url,
  };
  return {
    ...detail,
    // `<` becomes its JSON escape, so the data cannot end the surrounding
    // script element early.
    jsonLd: JSON.stringify(jsonLd).replaceAll('<', () => LESS_THAN_ESCAPE),
  };
};

export const getCoursePages = (
  courses: readonly CourseRaw[],
): Record<string, CoursePageData> =>
  Object.fromEntries(
    // The app shows no doctoral courses, so they get no pages either.
    courses
      .filter((course) => course.cycle !== 'third')
      .map((course) => [
        coursePageKey(getCourseLinkValue(course)),
        getCoursePageData(course),
      ]),
  );
