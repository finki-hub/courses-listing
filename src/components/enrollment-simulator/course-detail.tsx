import { type JSX } from '@solidjs/web';
import { createContext, createSignal, Show, useContext } from 'solid-js';

import { CourseDetailDialog } from '@/components/course-detail-dialog';
import { useAppNavigation } from '@/lib/app-navigation';
import { useCourseNames } from '@/lib/course-names-context';
import { interpolate } from '@/lib/i18n';
import { useLanguage } from '@/lib/LanguageProvider';
import { type SimulatorCourse } from '@/lib/simulator';
import { cn } from '@/lib/utils';
import { type Accreditation, type CourseRaw } from '@/types/course';

type OpenCourse = (course: SimulatorCourse) => void;

/** Opens a course's detail panel from inside the simulator. */
// Null outside a simulator, where names stay plain text.
const OpenSimulatorCourseContext = createContext<null | OpenCourse>(null);

// Gives the simulator's views a course panel. The open course is not kept in
// the URL: the simulator's links carry progress, not an open panel.
export const SimulatorCourseDetail = (props: {
  accreditation: Accreditation;
  children: JSX.Element;
  courses: CourseRaw[];
}) => {
  const navigation = useAppNavigation();
  const [course, setCourse] = createSignal<CourseRaw | null>(null);
  const [open, setOpen] = createSignal(false);
  const openCourse = (value: CourseRaw) => {
    setCourse(value);
    setOpen(true);
  };
  return (
    <OpenSimulatorCourseContext
      value={(value) => {
        openCourse(value.raw);
      }}
    >
      {props.children}
      <CourseDetailDialog
        accreditation={props.accreditation}
        course={course()}
        courses={props.courses}
        onOpenChange={setOpen}
        onOpenCourse={openCourse}
        onShowPrerequisites={navigation.showPrerequisites}
        open={open()}
      />
    </OpenSimulatorCourseContext>
  );
};

// A simulator course's name: a button that opens the course's panel, so its
// prerequisites, staff and history are one click away, or plain text outside
// a simulator that provides the panel.
export const CourseNameButton = (props: {
  class?: string;
  course: SimulatorCourse;
}) => {
  const { t } = useLanguage();
  const names = useCourseNames();
  const open = useContext(OpenSimulatorCourseContext);
  const name = () => names().courseName(props.course.name);
  const classes = () =>
    cn('text-sm font-medium leading-snug text-pretty', props.class);

  return (
    <Show
      fallback={<div class={classes()}>{name()}</div>}
      when={open}
    >
      {(openCourse) => (
        <button
          aria-haspopup="dialog"
          class={cn(
            classes(),
            'hover:text-primary focus-visible:ring-ring w-fit cursor-pointer rounded-sm text-left underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none',
          )}
          onClick={() => {
            openCourse()(props.course);
          }}
          title={interpolate(t().listing.openDetails, { course: name() })}
          type="button"
        >
          {name()}
        </button>
      )}
    </Show>
  );
};
