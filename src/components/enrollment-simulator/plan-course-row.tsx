import { For, Show } from 'solid-js';

import { TriangleAlert } from '@/components/ui/icons';
import { Select } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { ALERT_STYLES } from '@/lib/alert-styles';
import { useCourseNames } from '@/lib/course-names-context';
import { interpolate } from '@/lib/i18n';
import { useLanguage } from '@/lib/LanguageProvider';
import { getProgramStateKind, type SimulatorCourse } from '@/lib/simulator';
import { type PlanIssue } from '@/lib/study-plan';
import { cn } from '@/lib/utils';

import { CourseNameButton } from './course-detail';
import { PROGRAM_STATE_TONES } from './course-styles';

type PlanCourseRowProps = {
  /** Stacks the select under the course, for a narrow column. */
  compact?: boolean;
  course: SimulatorCourse;
  issues: PlanIssue[];
  onSetSemester: (semester: number | undefined) => void;
  options: number[];
  semester: number | undefined;
};

// A course with the semester it is planned for and what the plan still
// lacks for it.
export const PlanCourseRow = (props: PlanCourseRowProps) => {
  const { t } = useLanguage();
  const names = useCourseNames();
  const name = () => names().courseName(props.course.name);
  const kind = () => getProgramStateKind(props.course.programState);
  const semesterLabel = (semester: number) =>
    interpolate(t().simulator.semesterTitle, { semester });

  // A stored semester outside the course's options still shows, so the
  // select never claims a different value than the plan holds.
  const options = () => {
    const semesters =
      props.semester === undefined || props.options.includes(props.semester)
        ? props.options
        : [props.semester, ...props.options];
    return semesters.map((semester) => ({
      label: semesterLabel(semester),
      value: String(semester),
    }));
  };

  return (
    <li
      class={cn(
        'grid gap-x-4 gap-y-2 px-3 py-2.5 sm:px-4',
        !props.compact && 'sm:grid-cols-[minmax(0,1fr)_12rem] sm:items-center',
      )}
    >
      <div class="min-w-0 space-y-1">
        <CourseNameButton course={props.course} />
        <div class="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <Show when={kind()}>
            {(k) => (
              <StatusBadge tone={PROGRAM_STATE_TONES[k()]}>
                {t().programState[k()]}
              </StatusBadge>
            )}
          </Show>
          <span>
            {interpolate(t().planner.recommended, {
              semester: props.course.semester,
            })}
          </span>
          <span>
            {interpolate(t().nextCourses.credits, {
              credits: props.course.credits,
            })}
          </span>
        </div>
        <For each={props.issues}>
          {(issue) => (
            <p class={ALERT_STYLES.warningLine}>
              <TriangleAlert
                aria-hidden="true"
                class="h-3.5 w-3.5 shrink-0"
              />
              {t().planner.issues[issue]}
            </p>
          )}
        </For>
      </div>
      <Select
        aria-label={`${t().planner.planFor}: ${name()}`}
        emptyLabel={t().planner.notPlanned}
        onChange={(value) => {
          const semester = Number.parseInt(value, 10);
          props.onSetSemester(Number.isNaN(semester) ? undefined : semester);
        }}
        options={options()}
        value={props.semester === undefined ? null : String(props.semester)}
      />
    </li>
  );
};
