import { Show } from 'solid-js';

import { Lock } from '@/components/ui/icons';
import { InfoTip } from '@/components/ui/info-tip';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { StatusBadge } from '@/components/ui/status-badge';
import { useCourseNames } from '@/lib/course-names-context';
import { interpolate, type Translations } from '@/lib/i18n';
import { useLanguage } from '@/lib/LanguageProvider';
import { getProgramStateKind, type SimulatorCourse } from '@/lib/simulator';
import {
  COURSE_STATUS_VALUES,
  type CourseStatusValue,
} from '@/lib/simulator-view';
import { cn } from '@/lib/utils';

import { CourseNameButton } from './course-detail';
import { getStatusClass, PROGRAM_STATE_TONES } from './course-styles';

const SHORT_STATUS_LABELS: Record<
  CourseStatusValue,
  (t: Translations) => string
> = {
  listened: (t) => t.simulator.attendedShort,
  none: () => '–',
  passed: (t) => t.simulator.passedShort,
};

export type CourseStatusRowProps = {
  atLimit: boolean;
  course: SimulatorCourse;
  enabled: boolean;
  exclusiveBlocker?: string;
  onSetStatus: (status: CourseStatusValue) => void;
  overLimit: boolean;
  /** Every reason behind the course's state, one per line. */
  reason: string;
  status: CourseStatusValue;
};

// One course: its name and how the program offers it, and either its status
// as a three-way choice or, when it can't be taken yet, the short reason.
export const CourseStatusRow = (props: CourseStatusRowProps) => {
  const { t } = useLanguage();
  const names = useCourseNames();
  const name = () => names().courseName(props.course.name);
  const kind = () => getProgramStateKind(props.course.programState);
  const locked = () => !props.enabled || props.exclusiveBlocker !== undefined;

  const lockedReason = () =>
    props.exclusiveBlocker === undefined
      ? t().simulator.locked.prerequisites
      : interpolate(t().simulator.locked.project, {
          course: names().courseName(props.exclusiveBlocker),
        });

  const statusLabel = () =>
    interpolate(t().simulator.status.label, { course: name() });
  // Phones get one-letter options on the course's own line; the full label
  // is the option's accessible name and tooltip.
  const shortStatusItems = () =>
    COURSE_STATUS_VALUES.map((value) => ({
      description: t().simulator.status[value],
      label: SHORT_STATUS_LABELS[value](t()),
      value,
    }));
  const statusItems = () =>
    COURSE_STATUS_VALUES.map((value) => ({
      label: t().simulator.status[value],
      value,
    }));

  return (
    <li
      class={cn(
        'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-l-[3px] px-3 py-2 sm:gap-x-4 sm:px-4 sm:py-2.5',
        getStatusClass({
          atLimit: props.atLimit,
          listened: props.status !== 'none',
          overLimit: props.overLimit,
          passed: props.status === 'passed',
        }),
      )}
    >
      <div class="min-w-0 space-y-1">
        {/* The info button sits by the name: among the facts it wrapped
            onto a line of its own on phones. */}
        <div class="flex items-start gap-1.5">
          <CourseNameButton
            class={cn(locked() && 'text-muted-foreground')}
            course={props.course}
          />
          <InfoTip text={props.reason} />
        </div>
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Show when={kind()}>
            {(k) => (
              <StatusBadge tone={PROGRAM_STATE_TONES[k()]}>
                {t().programState[k()]}
              </StatusBadge>
            )}
          </Show>
          {/* The same facts the plan view lists, so a course reads alike in
              every view. */}
          <span class="text-muted-foreground text-xs whitespace-nowrap">
            {interpolate(t().nextCourses.credits, {
              credits: props.course.credits,
            })}
            <Show when={props.course.level > 0}>
              {' · '}L{props.course.level}
            </Show>
          </span>
          <Show when={props.atLimit && !locked()}>
            <span class="text-warning text-xs">
              {interpolate(t().simulator.locked.limit, {
                level: props.course.level,
              })}
            </span>
          </Show>
          <Show when={props.course.prerequisite}>
            {(prerequisite) => (
              <span class="text-muted-foreground hidden min-w-0 truncate text-xs md:inline md:max-w-md">
                {t().common.prerequisite}:{' '}
                {names().prerequisiteText(prerequisite())}
              </span>
            )}
          </Show>
        </div>
      </div>

      <Show
        fallback={
          <p class="text-locked flex max-w-36 items-center justify-end gap-1.5 text-right text-xs font-medium sm:max-w-none">
            <Lock
              aria-hidden="true"
              class="h-3.5 w-3.5 shrink-0"
            />
            {lockedReason()}
          </p>
        }
        when={!locked()}
      >
        <SegmentedControl
          aria-label={statusLabel()}
          class="sm:hidden"
          items={shortStatusItems()}
          onSelect={props.onSetStatus}
          size="sm"
          value={props.status}
        />
        <SegmentedControl
          aria-label={statusLabel()}
          class="hidden sm:inline-flex"
          items={statusItems()}
          onSelect={props.onSetStatus}
          size="sm"
          value={props.status}
        />
      </Show>
    </li>
  );
};
