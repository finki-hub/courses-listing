import { type CourseRaw, getCourseName } from '../types/course.ts';
import { interpolate, translations } from './i18n.ts';
import { COURSE_QUERY_PARAM, getCourseLinkValue } from './listing-url-state.ts';
import { type PageDetail, SITE_URL } from './page-metadata.ts';

// The shareable, indexable address of a course: the listing with it open.
export const getCourseHref = (course: CourseRaw): string =>
  `/?${COURSE_QUERY_PARAM}=${encodeURIComponent(getCourseLinkValue(course))}`;

export const getCoursePageDetail =
  (course: CourseRaw): PageDetail =>
  (language) => {
    const t = translations[language];
    const name = getCourseName(course, null, language);
    const credits = [
      course['2023-credits'],
      course['2018-credits'],
      course['2013-credits'],
      course['2011-credits'],
    ].find(Boolean);
    const semester = [
      course['2023-semester'],
      course['2018-semester'],
      course['2013-semester'],
      course['2011-semester'],
    ].find(Boolean);
    const facts = [
      getCourseLinkValue(course) === course.name
        ? undefined
        : getCourseLinkValue(course),
      semester ? interpolate(t.listing.semesterValue, { value: semester }) : '',
      credits ? interpolate(t.listing.creditsValue, { value: credits }) : '',
    ].filter(Boolean);
    return {
      description: `${[name, ...facts].join(' · ')}. ${t.metadataDescription}`,
      title: `${name} · ${t.appTitle}`,
      url: `${SITE_URL}${getCourseHref(course)}`,
    };
  };

// Opens a link in the app on a plain click; any modifier keeps the browser's
// own behaviour, such as opening it in a new tab.
export const isPlainClick = (event: MouseEvent): boolean =>
  event.button === 0 &&
  !event.altKey &&
  !event.ctrlKey &&
  !event.metaKey &&
  !event.shiftKey;
