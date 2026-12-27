import { CalendarRange } from '@lucide/solid';
import { type JSX } from '@solidjs/web';
import { createMemo, For, Show } from 'solid-js';

import { EmptyState } from '@/components/ui/empty-state';
import { SectionHeader } from '@/components/ui/page-header';
import { Select, type SelectOption } from '@/components/ui/select';
import { useCourseNames } from '@/lib/course-names-context';
import { interpolate, languageLocales } from '@/lib/i18n';
import { useLanguage } from '@/lib/LanguageProvider';
import { type SimulatorCourse } from '@/lib/simulator';
import {
  getPlanOptions,
  type PlanEvaluation,
  STANDARD_SEMESTER_CREDITS,
  type StudyPlan,
} from '@/lib/study-plan';

import { FillRequired } from './fill-required';
import { Meter } from './meter';
import { PlanCourseRow } from './plan-course-row';

type PlanViewProps = {
  /** Every course not taken or planned yet, for the semesters' pickers. */
  addable: SimulatorCourse[];
  /** Courses not taken or planned yet that match the simulator filters. */
  candidates: SimulatorCourse[];
  evaluation: PlanEvaluation;
  /** Plans the remaining required courses; returns how to undo it. */
  onFillRequired: () => { added: number; undo: () => void };
  onSetSemester: (name: string, semester: number | undefined) => void;
  plan: StudyPlan;
  start: number;
};

const PlanCard = (props: { children: JSX.Element; header: JSX.Element }) => (
  <section class="bg-card overflow-hidden rounded-xl border">
    <div class="space-y-2 border-b px-3 py-3 sm:px-4">{props.header}</div>
    {props.children}
  </section>
);

// The study plan: projected graduation, one card per remaining semester with
// its load against the standard 30 credits, and the courses still to place.
// On wide screens the courses to place stay beside the semesters, and each
// semester can take a course from its own picker, so planning needs no
// scrolling back and forth.
export const PlanView = (props: PlanViewProps) => {
  const { language, t } = useLanguage();
  const names = useCourseNames();

  const row = (course: SimulatorCourse, compact = false) => (
    <PlanCourseRow
      compact={compact}
      course={course}
      issues={props.evaluation.issues[course.name] ?? []}
      onSetSemester={(semester) => {
        props.onSetSemester(course.name, semester);
      }}
      options={getPlanOptions(course, props.start)}
      semester={props.plan[course.name]}
    />
  );

  const graduationText = (degree: 'fourYear' | 'threeYear') => {
    const semester = props.evaluation.graduation[degree];
    return semester === undefined
      ? t().planner.notReached
      : interpolate(t().simulator.semesterTitle, { semester });
  };

  // For each semester, the courses still to place that can go in it (by its
  // season), regardless of the filters that narrow the list beside the
  // semesters. Built once per change, for every semester at once.
  const addableBySemester = createMemo(() => {
    const collator = new Intl.Collator(
      language() === 'mk' ? undefined : languageLocales.en,
    );
    const options = props.addable
      .map((course) => ({
        label: names().courseName(course.name),
        semesters: getPlanOptions(course, props.start),
        value: course.name,
      }))
      .toSorted((a, b) => collator.compare(a.label, b.label));
    const bySemester = new Map<number, SelectOption[]>();
    for (const { label, semesters, value } of options) {
      for (const semester of semesters) {
        let list = bySemester.get(semester);
        // eslint-disable-next-line e18e/prefer-get-or-insert -- Map.prototype.getOrInsert is Baseline newly-available (Feb 2026), unsupported on Safari < 26.2, and this build ships no runtime polyfill.
        if (!list) {
          list = [];
          bySemester.set(semester, list);
        }
        list.push({ label, value });
      }
    }
    return bySemester;
  });
  const addable = (semester: number): SelectOption[] =>
    addableBySemester().get(semester) ?? [];

  const nothingPlanned = () =>
    props.evaluation.semesters.every((entry) => entry.courses.length === 0);

  return (
    <div class="space-y-4">
      <FillRequired
        onFill={props.onFillRequired}
        remaining={props.evaluation.unplannedRequired.length}
      />
      <section class="bg-card grid gap-3 rounded-xl border p-3 text-sm sm:grid-cols-2 sm:p-4">
        <Show
          fallback={
            <>
              <p>
                <span class="text-muted-foreground">
                  {t().planner.graduation3yr}
                </span>{' '}
                <span class="font-semibold">{graduationText('threeYear')}</span>
              </p>
              <p>
                <span class="text-muted-foreground">
                  {t().planner.graduation4yr}
                </span>{' '}
                <span class="font-semibold">{graduationText('fourYear')}</span>
              </p>
            </>
          }
          when={nothingPlanned()}
        >
          <p class="text-muted-foreground sm:col-span-2">
            {t().planner.emptySummary}
          </p>
        </Show>
        <Show when={props.evaluation.unplannedRequired.length > 0}>
          <details class="text-warning sm:col-span-2">
            <summary class="cursor-pointer font-medium">
              {interpolate(t().planner.unplannedRequired, {
                count: props.evaluation.unplannedRequired.length,
              })}
            </summary>
            <p class="text-foreground mt-1">
              {props.evaluation.unplannedRequired
                .map((course) => names().courseName(course.name))
                .join(', ')}
            </p>
          </details>
        </Show>
      </section>

      <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div class="space-y-4">
          <For each={props.evaluation.semesters}>
            {(entry) => {
              const load = () =>
                interpolate(t().planner.semesterCredits, {
                  credits: entry.credits,
                  standard: STANDARD_SEMESTER_CREDITS,
                  total: entry.cumulativeCredits,
                });
              const title = () =>
                interpolate(t().simulator.semesterTitle, {
                  semester: entry.semester,
                });
              return (
                <PlanCard
                  header={
                    <>
                      <SectionHeader
                        meta={load()}
                        title={title()}
                      />
                      <Meter
                        label={load()}
                        max={STANDARD_SEMESTER_CREDITS}
                        overflow
                        size="sm"
                        value={entry.credits}
                      />
                    </>
                  }
                >
                  <Show
                    fallback={
                      <p class="text-muted-foreground px-3 pt-3 text-sm sm:px-4">
                        {t().planner.emptySemester}
                      </p>
                    }
                    when={entry.courses.length > 0}
                  >
                    <ul class="divide-y border-b">
                      <For each={entry.courses}>{(course) => row(course)}</For>
                    </ul>
                  </Show>
                  <Show when={addable(entry.semester).length > 0}>
                    <div class="px-3 py-3 sm:px-4">
                      <Select
                        aria-label={interpolate(t().planner.addTo, {
                          semester: title(),
                        })}
                        class="sm:max-w-80"
                        emptyLabel={t().planner.addCourse}
                        onChange={(name) => {
                          if (name) props.onSetSemester(name, entry.semester);
                        }}
                        options={addable(entry.semester)}
                        value={null}
                      />
                    </div>
                  </Show>
                </PlanCard>
              );
            }}
          </For>
        </div>

        <div class="lg:sticky lg:top-[calc(var(--tabbar-h,0px)+var(--sticky-progress-h,0px)+1rem)]">
          <PlanCard
            header={
              <SectionHeader
                meta={String(props.candidates.length)}
                title={t().planner.toPlan}
              />
            }
          >
            <Show
              fallback={
                <EmptyState
                  class="m-3 border-0"
                  icon={<CalendarRange />}
                  title={t().common.noResults}
                />
              }
              when={props.candidates.length > 0}
            >
              <ul class="divide-y lg:max-h-[calc(100dvh-var(--tabbar-h,0px)-var(--sticky-progress-h,0px)-8rem)] lg:overflow-y-auto">
                <For each={props.candidates}>
                  {(course) => row(course, true)}
                </For>
              </ul>
            </Show>
          </PlanCard>
        </div>
      </div>
    </div>
  );
};
