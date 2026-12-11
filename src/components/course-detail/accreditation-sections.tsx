import { type JSX } from '@solidjs/web';
import { createMemo, For, Show } from 'solid-js';

import { PrerequisiteText } from '@/components/course-detail/prerequisite-text';
import { ProgramStates } from '@/components/course-detail/program-states';
import { ExternalLink } from '@/components/ui/icons';
import { SectionHeader } from '@/components/ui/page-header';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { capture } from '@/lib/analytics-client';
import {
  type AccreditationDetails,
  type DetailValue,
  getAccreditationDetails,
  groupDetailValues,
  indexCoursesByName,
} from '@/lib/course-detail';
import {
  getStudyProgramName,
  getTagLabel,
  interpolate,
  type Language,
} from '@/lib/i18n';
import { useLanguage } from '@/lib/LanguageProvider';
import {
  CATALOG_ACCREDITATIONS,
  type CatalogAccreditation,
  type CourseRaw,
  getAccreditationAvailability,
  getCourseTags,
  isInactiveAccreditation,
} from '@/types/course';

const ACCREDITATIONS = CATALOG_ACCREDITATIONS;

// The faculty's page for a course code, in English where it has one; the
// Macedonian pages have no language prefix.
const getSubjectUrl = (code: string, language: Language): string =>
  `https://www.finki.ukim.mk/${language === 'en' ? 'en/' : ''}subject/${code}`;
// The full names behind the program abbreviations, folded away: hovering
// an abbreviation shows its name too, but touch screens cannot hover. An
// abbreviation the 2013 accreditation used for another program is listed
// with each name.
const ProgramLegend = (props: { details: AccreditationDetails[] }) => {
  const { t } = useLanguage();
  const programs = createMemo(() => {
    const seen = new Map<string, [string, string]>();
    for (const entry of props.details) {
      for (const group of entry.programGroups) {
        for (const program of group.programs) {
          const name = getStudyProgramName(
            program.program,
            t(),
            entry.accreditation,
          );
          if (name !== undefined)
            seen.set(
              `${program.label}
${name}`,
              [program.label, name],
            );
        }
      }
    }
    return seen.values().toArray();
  });
  return (
    <Show when={programs().length > 0}>
      <details class="text-xs">
        <summary class="text-muted-foreground hover:text-foreground w-fit cursor-pointer">
          {t().detail.programsLegend}
        </summary>
        <dl class="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
          <For each={programs()}>
            {([label, name]) => (
              <>
                <dt class="font-medium">{label}</dt>
                <dd>{name}</dd>
              </>
            )}
          </For>
        </dl>
      </details>
    </Show>
  );
};

// The FINKI Hub server; the course data says whether a course has a channel
// there, not the channel itself.
export const FINKI_HUB_DISCORD_URL =
  'https://discord.gg/finki-studenti-810997107376914444';

export const EXTERNAL_LINK_CLASS =
  'text-primary hover:text-primary/80 inline-flex min-h-6 w-fit items-center gap-1 underline-offset-2 hover:underline';

// A titled block of the course panel.
export const DetailSection = (props: {
  children: JSX.Element;
  title: string;
}) => (
  <section class="space-y-3 border-t pt-5 first:border-t-0 first:pt-0">
    <SectionHeader title={props.title} />
    {props.children}
  </section>
);

// One fact of the overview grid.
export const Fact = (props: { children: JSX.Element; label: string }) => (
  <div class="min-w-0 space-y-0.5">
    <dt class="text-muted-foreground text-xs">{props.label}</dt>
    <dd class="text-sm font-medium">{props.children}</dd>
  </div>
);

// A value both accreditations agree on, or each value with its year.
const GroupedValue = (props: { many: boolean; value: DetailValue }) => (
  <span class="block">
    {props.value.value}
    <Show when={props.many}>
      <span class="text-muted-foreground font-normal">
        {' '}
        ({props.value.accreditations.join(', ')})
      </span>
    </Show>
  </span>
);

const GroupedFact = (props: {
  details: readonly AccreditationDetails[];
  label: string;
  pick: (entry: AccreditationDetails) => number | string | undefined;
}) => {
  const values = () => groupDetailValues(props.details, props.pick);
  return (
    <Show when={values().length > 0}>
      <Fact label={props.label}>
        <For each={values()}>
          {(value) => (
            <GroupedValue
              many={values().length > 1}
              value={value}
            />
          )}
        </For>
      </Fact>
    </Show>
  );
};

export const DiscordLink = () => {
  const { t } = useLanguage();
  return (
    <a
      class={EXTERNAL_LINK_CLASS}
      href={FINKI_HUB_DISCORD_URL}
      rel="noopener noreferrer"
      target="_blank"
    >
      {t().detail.discordChannel}
      <ExternalLink
        aria-hidden="true"
        class="h-3 w-3"
      />
    </a>
  );
};

export const TagList = (props: { course: CourseRaw }) => {
  const { t } = useLanguage();
  return (
    <Show when={getCourseTags(props.course).length > 0}>
      <Fact label={t().common.tags}>
        <span class="flex flex-wrap gap-1">
          <For each={getCourseTags(props.course)}>
            {(tag) => (
              <span class="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-normal">
                {getTagLabel(tag, t())}
              </span>
            )}
          </For>
        </span>
      </Fact>
    </Show>
  );
};

// courses.json's dates are YYYY-MM-DD; the panel shows them as DD.MM.YYYY.
const formatDate = (date: string): string =>
  date.split('-').toReversed().join('.');

// Whether the course can still be taken in the accreditation: until when,
// since when it is closed, or when it opens. Without dates, a deactivated
// accreditation is marked as before.
const AvailabilityBadge = (props: { entry: AccreditationDetails }) => {
  const { t } = useLanguage();
  const availability = () =>
    getAccreditationAvailability({
      availableFrom: props.entry.availableFrom,
      availableUntil: props.entry.availableUntil,
    });
  const badge = (): undefined | { text: string; tone: StatusTone } => {
    const current = availability();
    if (current.kind === 'unknown')
      return isInactiveAccreditation(props.entry.accreditation)
        ? { text: t().detail.inactiveAccreditation, tone: 'warning' }
        : undefined;
    const date = formatDate(current.date);
    if (current.kind === 'open')
      return {
        text: interpolate(t().detail.availableUntil, { date }),
        tone: 'info',
      };
    if (current.kind === 'closed')
      return {
        text: interpolate(t().detail.closedSince, { date }),
        tone: 'warning',
      };
    return {
      text: interpolate(t().detail.activatesOn, { date }),
      tone: 'neutral',
    };
  };
  return (
    <Show when={badge()}>
      {(current) => (
        <StatusBadge
          size="sm"
          tone={current().tone}
        >
          {current().text}
        </StatusBadge>
      )}
    </Show>
  );
};

type AccreditationSectionsProps = {
  course: CourseRaw;
  courses?: CourseRaw[];
  onOpenCourse?: (course: CourseRaw) => void;
};

// An undergraduate course across its accreditations: one overview that
// shows a shared value once, its programs and its prerequisites.
export const AccreditationSections = (props: AccreditationSectionsProps) => {
  const { language, t } = useLanguage();
  const details = createMemo(() =>
    ACCREDITATIONS.flatMap((accreditation) => {
      const entry = getAccreditationDetails(props.course, accreditation);
      return entry ? [entry] : [];
    }),
  );
  const many = () => details().length > 1;

  const indexes = createMemo(
    () =>
      new Map(
        ACCREDITATIONS.map((accreditation) => [
          accreditation,
          indexCoursesByName(props.courses ?? [], accreditation),
        ]),
      ),
  );
  const courseNames = (accreditation: CatalogAccreditation) => [
    ...(indexes().get(accreditation)?.keys() ?? []),
  ];
  const openCourse = (accreditation: CatalogAccreditation, name: string) => {
    const course = indexes().get(accreditation)?.get(name);
    if (!course) return;
    capture('related_course_opened', {
      // eslint-disable-next-line camelcase -- PostHog event props are snake_case
      result_id: name,
      source: 'prerequisite',
    });
    props.onOpenCourse?.(course);
  };

  const prerequisites = () =>
    groupDetailValues(details(), (entry) => entry.prerequisite);

  return (
    <>
      <DetailSection title={t().detail.overview}>
        <dl class="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          <Show when={details().some((entry) => entry.code)}>
            <Fact label={t().common.code}>
              <span class="flex flex-col gap-0.5">
                <For each={details().filter((entry) => entry.code)}>
                  {(entry) => (
                    <a
                      class={`${EXTERNAL_LINK_CLASS} font-mono text-xs`}
                      href={getSubjectUrl(entry.code ?? '', language())}
                      rel="noopener noreferrer"
                      target="_blank"
                      title={t().detail.subjectPage}
                    >
                      {entry.code}
                      <span class="sr-only">, {t().detail.subjectPage}</span>
                      <ExternalLink
                        aria-hidden="true"
                        class="h-3 w-3"
                      />
                    </a>
                  )}
                </For>
              </span>
            </Fact>
          </Show>
          <GroupedFact
            details={details()}
            label={t().detail.credits}
            pick={(entry) => entry.credits}
          />
          <GroupedFact
            details={details()}
            label={t().common.semester}
            pick={(entry) => entry.semester}
          />
          <GroupedFact
            details={details()}
            label={t().common.level}
            pick={(entry) => entry.level}
          />
          {/* One year a line, like the codes, so a deactivated badge belongs
              to its year alone. */}
          <Fact label={t().detail.accreditations}>
            <span class="flex flex-col gap-0.5">
              <For each={details()}>
                {(entry) => (
                  <span class="flex flex-wrap items-center gap-1.5">
                    {entry.accreditation}
                    <AvailabilityBadge entry={entry} />
                  </span>
                )}
              </For>
            </span>
          </Fact>
          <Show when={details().some((entry) => entry.channel)}>
            <Fact label={t().common.channel}>
              <DiscordLink />
            </Fact>
          </Show>
        </dl>
        <dl>
          <TagList course={props.course} />
        </dl>
      </DetailSection>

      <Show when={details().some((entry) => entry.programGroups.length > 0)}>
        <DetailSection title={t().detail.programs}>
          <div class="space-y-3">
            <For each={details().filter((entry) => entry.programGroups.length)}>
              {(entry) => (
                <div class="space-y-1.5">
                  <Show
                    when={
                      many() || isInactiveAccreditation(entry.accreditation)
                    }
                  >
                    <p class="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs font-medium">
                      {interpolate(t().detail.accreditationYear, {
                        year: entry.accreditation,
                      })}
                      <Show when={isInactiveAccreditation(entry.accreditation)}>
                        <StatusBadge
                          size="sm"
                          tone="warning"
                        >
                          {t().detail.inactiveAccreditation}
                        </StatusBadge>
                      </Show>
                    </p>
                  </Show>
                  <ProgramStates
                    accreditation={entry.accreditation}
                    groups={entry.programGroups}
                  />
                </div>
              )}
            </For>
            <ProgramLegend details={details()} />
          </div>
        </DetailSection>
      </Show>

      <DetailSection title={t().detail.prerequisites}>
        <Show
          fallback={
            <p class="text-muted-foreground text-sm">
              {t().detail.noPrerequisites}
            </p>
          }
          when={prerequisites().length > 0}
        >
          <ul class="space-y-2 text-sm">
            <For each={prerequisites()}>
              {(prerequisite) => {
                const accreditation = () =>
                  prerequisite.accreditations[0] ?? '2023';
                return (
                  <li class="leading-relaxed">
                    <Show when={prerequisites().length > 1}>
                      <span class="text-muted-foreground mr-1.5 text-xs">
                        {prerequisite.accreditations.join(', ')}
                      </span>
                    </Show>
                    <PrerequisiteText
                      courseNames={courseNames(accreditation())}
                      onOpenCourse={
                        props.onOpenCourse
                          ? (name) => {
                              openCourse(accreditation(), name);
                            }
                          : undefined
                      }
                      text={prerequisite.value}
                    />
                  </li>
                );
              }}
            </For>
          </ul>
        </Show>
      </DetailSection>
    </>
  );
};
