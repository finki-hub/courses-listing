import { type Accessor, createEffect, createSignal } from 'solid-js';

import {
  type CourseDescription,
  courseDescriptionsSchema,
} from '@/lib/course-description';
import { type CourseRaw } from '@/types/course';

const COURSES_ITEMS_URL = 'https://data.finki-hub.com/items/courses';
const UNDERGRADUATE_CYCLE = 'first';

// A name can be both a bachelor's and a master's course's.
const queryOf = (course: CourseRaw): string =>
  String(
    new URLSearchParams({
      fields: 'objectives,objectives_en,content,content_en',
      'filter[degree_cycle][_eq]': course.cycle ?? UNDERGRADUATE_CYCLE,
      'filter[name][_eq]': course.name,
      limit: '1',
    }),
  );

const fetchDescription = async (
  query: string,
): Promise<CourseDescription | undefined> => {
  const response = await fetch(`${COURSES_ITEMS_URL}?${query}`);
  if (!response.ok)
    throw new Error(`Failed to fetch a description: ${response.statusText}`);
  return courseDescriptionsSchema.parse(await response.json()).data[0];
};

// The descriptions read so far, so reopening a course does not load it again.
const loaded = new Map<string, CourseDescription | undefined>();

// What the shown course is about, loaded when the course is shown. Undefined
// until then, and when it has no description or it did not load: the panel
// is complete without it.
export const useCourseDescription = (course: Accessor<CourseRaw>) => {
  const [result, setResult] = createSignal<{
    description: CourseDescription | undefined;
    query: string;
  }>();

  createEffect(
    () => queryOf(course()),
    (query) => {
      const request = { current: true };
      void (async () => {
        try {
          if (!loaded.has(query))
            loaded.set(query, await fetchDescription(query));
          if (request.current)
            setResult({ description: loaded.get(query), query });
        } catch {
          // Tried again the next time the course is opened.
        }
      })();
      return () => {
        request.current = false;
      };
    },
  );

  return () => {
    const value = result();
    return value?.query === queryOf(course()) ? value.description : undefined;
  };
};
