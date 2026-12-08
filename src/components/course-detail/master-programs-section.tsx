import { For, Show } from 'solid-js';

import {
  DetailSection,
  DiscordLink,
  Fact,
} from '@/components/course-detail/accreditation-sections';
import { StatusBadge } from '@/components/ui/status-badge';
import { type MasterListing } from '@/components/use-master-listing';
import { interpolate } from '@/lib/i18n';
import { useLanguage } from '@/lib/LanguageProvider';
import {
  type ElectiveGroup,
  groupProgramEntries,
  type ProgramCourse,
} from '@/lib/master-programs';
import {
  type CatalogAccreditation,
  type CourseRaw,
  hasChannel,
  isInactiveAccreditation,
} from '@/types/course';

type MasterProgramsSectionProps = {
  entries: readonly ProgramCourse[];
  error: boolean;
  loading: boolean;
  programTitle: (code: string) => string;
};

const SUBHEADING_CLASS = 'text-foreground text-sm font-medium';

// Which master's programs list the course: mandatory placements first, then
// the elective lists that offer it.
export const MasterProgramsSection = (props: MasterProgramsSectionProps) => {
  const { t } = useLanguage();
  const grouped = () => groupProgramEntries(props.entries);

  const groupLabel = (group: ElectiveGroup): string =>
    group.kind === 'named'
      ? (group.name ?? t().masters.electiveGroups.other)
      : t().masters.electiveGroups[group.kind];

  const placement = (entry: ProgramCourse): string =>
    [
      entry.semester === null
        ? ''
        : interpolate(t().listing.semesterValue, { value: entry.semester }),
      entry.code ?? '',
    ]
      .filter((part) => part !== '')
      .join(' · ');

  return (
    <div class="space-y-3">
      <Show when={props.loading}>
        <p class="text-muted-foreground text-sm">{t().masters.loading}</p>
      </Show>
      <Show when={props.error}>
        <p
          class="text-destructive text-sm"
          role="alert"
        >
          {t().masters.loadError}
        </p>
      </Show>
      <Show when={!props.loading && !props.error && props.entries.length === 0}>
        <p class="text-muted-foreground text-sm">{t().masters.noPrograms}</p>
      </Show>

      <Show when={grouped().mandatory.length > 0}>
        <div class="space-y-1">
          <h4 class={SUBHEADING_CLASS}>{t().masters.mandatory}</h4>
          <ul class="space-y-1 text-sm">
            <For each={grouped().mandatory}>
              {(entry) => (
                <li>
                  {props.programTitle(entry.program)}{' '}
                  <span class="text-muted-foreground">
                    ({entry.program}
                    {placement(entry) === '' ? '' : ` · ${placement(entry)}`})
                  </span>
                </li>
              )}
            </For>
          </ul>
        </div>
      </Show>

      <For each={grouped().electives}>
        {(group) => (
          <div class="space-y-1">
            <h4 class={SUBHEADING_CLASS}>{groupLabel(group)}</h4>
            <ul class="flex flex-wrap gap-x-2 gap-y-1 text-xs">
              <For each={group.entries}>
                {(entry) => (
                  <li title={props.programTitle(entry.program)}>
                    {entry.program}
                    <span class="sr-only">
                      : {props.programTitle(entry.program)}
                    </span>
                  </li>
                )}
              </For>
            </ul>
          </div>
        )}
      </For>
    </div>
  );
};

type AccreditationPrograms = {
  readonly accreditation: CatalogAccreditation;
  readonly entries: readonly ProgramCourse[];
};

const AccreditationHeading = (props: {
  accreditation: CatalogAccreditation;
}) => {
  const { t } = useLanguage();
  return (
    <span class="inline-flex flex-wrap items-center gap-1.5 text-xs font-medium">
      {interpolate(t().detail.accreditationYear, {
        year: props.accreditation,
      })}
      <Show when={isInactiveAccreditation(props.accreditation)}>
        <StatusBadge
          size="sm"
          tone="warning"
        >
          {t().detail.inactiveAccreditation}
        </StatusBadge>
      </Show>
    </span>
  );
};

// The programs that list the course in each accreditation: the one the
// listing shows first and open, the others folded away below it.
export const MasterAccreditationPrograms = (props: {
  error: boolean;
  groups: readonly AccreditationPrograms[];
  loading: boolean;
  programTitle: (code: string) => string;
  selected: CatalogAccreditation;
}) => {
  const ordered = () => [
    ...props.groups.filter((group) => group.accreditation === props.selected),
    ...props.groups.filter((group) => group.accreditation !== props.selected),
  ];
  const single = () =>
    props.groups.length === 1 &&
    props.groups[0]?.accreditation === props.selected;
  return (
    <Show
      fallback={
        <MasterProgramsSection
          entries={[]}
          error={props.error}
          loading={props.loading}
          programTitle={props.programTitle}
        />
      }
      when={props.groups.length > 0}
    >
      <div class="space-y-4">
        <For each={ordered()}>
          {(group) => (
            <Show
              fallback={
                <details class="group space-y-2">
                  <summary class="text-muted-foreground hover:text-foreground w-fit cursor-pointer">
                    <AccreditationHeading accreditation={group.accreditation} />
                  </summary>
                  <div class="mt-2">
                    <MasterProgramsSection
                      entries={group.entries}
                      error={false}
                      loading={false}
                      programTitle={props.programTitle}
                    />
                  </div>
                </details>
              }
              when={group.accreditation === props.selected}
            >
              <div class="space-y-2">
                <Show when={!single()}>
                  <p class="text-muted-foreground">
                    <AccreditationHeading accreditation={group.accreditation} />
                  </p>
                </Show>
                <MasterProgramsSection
                  entries={group.entries}
                  error={false}
                  loading={false}
                  programTitle={props.programTitle}
                />
              </div>
            </Show>
          )}
        </For>
      </div>
    </Show>
  );
};

// A value every program that sets it agrees on, else none.
const sharedValue = <T,>(values: ReadonlyArray<null | T>): T | undefined => {
  const set = new Set(values.filter((value) => value !== null));
  return set.size === 1 ? set.values().next().value : undefined;
};

// A master's course at a glance, like an undergraduate one: the code and
// semester when its programs agree on them, the credits and the channel.
export const MasterOverview = (props: {
  course: CourseRaw;
  masters: MasterListing;
}) => {
  const { t } = useLanguage();
  const entries = () =>
    props.masters
      .entriesByAccreditation(props.course)
      .flatMap((group) => group.entries);
  const code = () => sharedValue(entries().map((entry) => entry.code));
  const semester = () => sharedValue(entries().map((entry) => entry.semester));
  const credits = () => props.masters.getCredits(props.course);
  const hasFacts = () =>
    code() !== undefined ||
    semester() !== undefined ||
    credits() !== undefined ||
    hasChannel(props.course);
  return (
    <Show when={hasFacts()}>
      <DetailSection title={t().detail.overview}>
        <dl class="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          <Show when={code()}>
            {(value) => (
              <Fact label={t().common.code}>
                <span class="font-mono text-xs">{value()}</span>
              </Fact>
            )}
          </Show>
          <Show when={credits()}>
            {(value) => <Fact label={t().detail.credits}>{value()}</Fact>}
          </Show>
          <Show when={semester()}>
            {(value) => <Fact label={t().common.semester}>{value()}</Fact>}
          </Show>
          <Show when={hasChannel(props.course)}>
            <Fact label={t().common.channel}>
              <DiscordLink />
            </Fact>
          </Show>
        </dl>
      </DetailSection>
    </Show>
  );
};
