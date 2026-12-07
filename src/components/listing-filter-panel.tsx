import { type JSX } from '@solidjs/web';
import { createSignal, createUniqueId, For, Show, untrack } from 'solid-js';

import { AccreditationSwitch } from '@/components/accreditation-switch';
import { CourseLevelFilter } from '@/components/course-level-filter';
import { ShareSavedButton } from '@/components/saved-courses-ui';
import { TagChips } from '@/components/tag-chips';
import { FIELD_CLASS } from '@/components/ui/field';
import { ChevronDown, TriangleAlert } from '@/components/ui/icons';
import { InfoTip } from '@/components/ui/info-tip';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Select } from '@/components/ui/select';
import { ALERT_STYLES } from '@/lib/alert-styles';
import { getListingPrograms } from '@/lib/course-facts';
import { type ProgramStateFilter } from '@/lib/course-filters';
import { getStudyProgramName, interpolate } from '@/lib/i18n';
import { useLanguage } from '@/lib/LanguageProvider';
import {
  type FilterSection as FilterSectionKey,
  getActiveFilterSections,
} from '@/lib/listing-filter-chips';
import { type ListingFilters } from '@/lib/listing-url-state';
import { DEFAULT_MASTER_ACCREDITATION } from '@/lib/master-programs';
import { LEVEL_CREDIT_LIMITS } from '@/lib/simulator';
import {
  type CatalogAccreditation,
  COURSE_LEVELS,
  isInactiveAccreditation,
  STUDY_PROGRAM_LABELS,
} from '@/types/course';

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

const SECTIONS_STORAGE_KEY = 'listing-filter-sections';

const TRAILING_COLON = /:\s*$/u;

// The panel is narrow: long option lists wrap into even rows of this many.
const MAX_COLUMNS = 5;

// The columns for `count` options and an "All" one.
const columnsFor = (count: number) => Math.min(count + 1, MAX_COLUMNS);

// Rarely used groups start collapsed; a group holding an active filter opens.
const DEFAULT_OPEN: Record<FilterSectionKey, boolean> = {
  curriculum: true,
  people: false,
  program: true,
  status: false,
  topics: false,
};

// The shared labels end in a colon for inline rows; stacked labels don't.
export const stackedLabel = (label: string) =>
  label.replace(TRAILING_COLON, '');

const numberItems = (values: readonly number[]) =>
  values.map((value) => ({ label: String(value), value }));

const readOpenSections = (): Partial<Record<FilterSectionKey, boolean>> => {
  try {
    const parsed: unknown = JSON.parse(
      sessionStorage.getItem(SECTIONS_STORAGE_KEY) ?? '{}',
    );
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
};

const writeOpenSection = (section: FilterSectionKey, open: boolean) => {
  try {
    sessionStorage.setItem(
      SECTIONS_STORAGE_KEY,
      JSON.stringify({ ...readOpenSections(), [section]: open }),
    );
  } catch {
    // Without storage the panel just forgets which groups were open.
  }
};

type FilterSectionProps = {
  /** Holds an active filter: open whatever was saved. */
  active: boolean;
  children: JSX.Element;
  section: FilterSectionKey;
  title: string;
};

// A collapsible group of filters, remembered for the browser session; a
// group holding an active filter always starts open.
const FilterSection = (props: FilterSectionProps) => {
  const bodyId = createUniqueId();
  const [open, setOpen] = createSignal(
    untrack(
      () =>
        props.active ||
        (readOpenSections()[props.section] ?? DEFAULT_OPEN[props.section]),
    ),
  );
  return (
    <section class="border-b py-4 last:border-b-0">
      <h3>
        <button
          aria-controls={bodyId}
          aria-expanded={open() ? 'true' : 'false'}
          class="focus-visible:ring-ring flex w-full items-center justify-between gap-2 rounded-md py-1 text-left text-sm font-semibold focus-visible:ring-2 focus-visible:outline-none"
          onClick={() => {
            const next = !open();
            setOpen(next);
            writeOpenSection(props.section, next);
          }}
          type="button"
        >
          {props.title}
          <ChevronDown
            aria-hidden="true"
            class={`text-muted-foreground h-4 w-4 transition-transform motion-reduce:transition-none ${open() ? 'rotate-180' : ''}`}
          />
        </button>
      </h3>
      <Show when={open()}>
        <div
          class="space-y-5 pt-4"
          id={bodyId}
        >
          {props.children}
        </div>
      </Show>
    </section>
  );
};

type FilterFieldProps = {
  children: JSX.Element;
  info?: string;
  label: string;
};

// One labelled filter, the label above its control.
const FilterField = (props: FilterFieldProps) => {
  const labelId = createUniqueId();
  return (
    <div
      aria-labelledby={labelId}
      class="space-y-1.5"
      role="group"
    >
      <div class="flex items-center gap-1">
        <span
          class="text-muted-foreground text-xs font-medium"
          id={labelId}
        >
          {stackedLabel(props.label)}
        </span>
        <Show when={props.info}>{(info) => <InfoTip text={info()} />}</Show>
      </div>
      {props.children}
    </div>
  );
};

export type ListingFilterPanelProps = {
  /** The accreditations the shown cycle has data for, newest first. */
  readonly accreditations: readonly CatalogAccreditation[];
  readonly credits: readonly number[];
  readonly filters: ListingFilters;
  /** Master's programs; without them, the accreditation's study programs. */
  readonly masterPrograms?: ReadonlyArray<{ label: string; value: string }>;
  readonly onShareSaved: () => Promise<boolean>;
  readonly onSwitchAccreditation: (accreditation: CatalogAccreditation) => void;
  readonly onToggleTag: (tag: string) => void;
  readonly onUpdate: (patch: Partial<ListingFilters>) => void;
  /** How many courses the student has saved. */
  readonly savedCount: number;
  readonly staff: readonly string[];
};

type SectionProps = ListingFilterPanelProps & { readonly active: boolean };

export const isMasterPanel = (panel: ListingFilterPanelProps) =>
  panel.masterPrograms !== undefined;

// A deactivated accreditation is selected: it had no course levels.
export const isInactiveSelection = (filters: ListingFilters) =>
  filters.accreditation !== null &&
  isInactiveAccreditation(filters.accreditation);

// The master's view always shows one accreditation's programs.
export const AccreditationField = (props: ListingFilterPanelProps) => {
  const { t } = useLanguage();
  const master = () => isMasterPanel(props);
  return (
    <>
      <FilterField label={t().filters.accreditation}>
        <AccreditationSwitch
          accreditation={
            master()
              ? (props.filters.accreditation ?? DEFAULT_MASTER_ACCREDITATION)
              : props.filters.accreditation
          }
          columns
          onClear={
            master()
              ? undefined
              : () => {
                  const current = props.filters.accreditation;
                  if (current !== null) props.onSwitchAccreditation(current);
                }
          }
          onSelect={props.onSwitchAccreditation}
          size="sm"
          years={props.accreditations}
        />
      </FilterField>
      <Show when={!master() && props.filters.accreditation === null}>
        <p class="text-muted-foreground flex items-center gap-1 text-xs">
          {t().filters.currentOnlyNote}
          <InfoTip
            class="-my-1"
            text={t().filters.currentOnlyHint}
          />
        </p>
      </Show>
      <Show when={isInactiveSelection(props.filters)}>
        <p
          class={ALERT_STYLES.warningLine}
          role="note"
        >
          <TriangleAlert
            aria-hidden="true"
            class="h-3.5 w-3.5 shrink-0"
          />
          {t().filters.inactiveAccreditationNote}
          <InfoTip
            class="-my-1"
            text={t().filters.inactiveAccreditationInfo}
          />
        </p>
      </Show>
    </>
  );
};

// Season and semester number are one choice: picking either clears the
// other, and a semester number shows its season (odd ones are winter).
export const SemesterField = (props: ListingFilterPanelProps) => {
  const { t } = useLanguage();
  const shownSeason = () => {
    const semester = props.filters.semester;
    if (semester === null) return props.filters.season;
    return semester % 2 === 1 ? 'winter' : 'summer';
  };
  return (
    <FilterField label={t().filters.season}>
      <SegmentedControl
        allLabel={t().common.all}
        columns={columnsFor(2)}
        items={[
          { label: t().common.winter, value: 'winter' as const },
          { label: t().common.summer, value: 'summer' as const },
        ]}
        onClear={() => {
          props.onUpdate({ season: null, semester: null });
        }}
        onSelect={(season) => {
          props.onUpdate({ season, semester: null });
        }}
        reselectable
        size="sm"
        value={shownSeason()}
      />
      <Show when={!isMasterPanel(props)}>
        <SegmentedControl
          aria-label={stackedLabel(t().filters.semesterNumber)}
          columns={SEMESTERS.length}
          deselectable
          items={numberItems(SEMESTERS)}
          onClear={() => {
            props.onUpdate({ semester: null });
          }}
          onSelect={(semester) => {
            props.onUpdate({ season: null, semester });
          }}
          size="sm"
          value={props.filters.semester}
        />
      </Show>
    </FilterField>
  );
};

// Only undergraduate courses of an active accreditation have levels.
export const hasLevelField = (panel: ListingFilterPanelProps) =>
  !isMasterPanel(panel) && !isInactiveSelection(panel.filters);

export const LevelField = (props: ListingFilterPanelProps) => {
  const { t } = useLanguage();
  const levelInfo = () =>
    interpolate(t().filters.levelInfo, {
      l1: LEVEL_CREDIT_LIMITS[1] ?? 0,
      l2: LEVEL_CREDIT_LIMITS[2] ?? 0,
    });
  return (
    <Show when={hasLevelField(props)}>
      <FilterField
        info={levelInfo()}
        label={t().filters.level}
      >
        <CourseLevelFilter
          columns={columnsFor(COURSE_LEVELS.length)}
          onSelect={(level) => {
            props.onUpdate({ level });
          }}
          size="sm"
          value={props.filters.level}
        />
      </FilterField>
    </Show>
  );
};

export const CreditsField = (props: ListingFilterPanelProps) => {
  const { t } = useLanguage();
  return (
    <Show when={props.credits.length > 0}>
      <FilterField label={t().filters.credits}>
        <SegmentedControl
          allLabel={t().common.all}
          columns={columnsFor(props.credits.length)}
          items={numberItems(props.credits)}
          onClear={() => {
            props.onUpdate({ credits: null });
          }}
          onSelect={(credits) => {
            props.onUpdate({ credits });
          }}
          size="sm"
          value={props.filters.credits}
        />
      </FilterField>
    </Show>
  );
};

const CurriculumSection = (props: SectionProps) => {
  const { t } = useLanguage();
  return (
    <FilterSection
      active={props.active}
      section="curriculum"
      title={t().filters.sections.curriculum}
    >
      <AccreditationField {...props} />
      <SemesterField {...props} />
      <LevelField {...props} />
      <CreditsField {...props} />
    </FilterSection>
  );
};

export const ProgramFields = (props: ListingFilterPanelProps) => {
  const { t } = useLanguage();
  const label = () => stackedLabel(t().filters.program);
  const studyProgramLabel = (code: string) => {
    const short = STUDY_PROGRAM_LABELS[code] ?? code;
    const name = getStudyProgramName(code, t(), props.filters.accreditation);
    return name === undefined ? short : `${short}: ${name}`;
  };
  const options = () =>
    props.masterPrograms ??
    getListingPrograms(props.filters.accreditation).map((code) => ({
      label: studyProgramLabel(code),
      value: code,
    }));

  return (
    <>
      <Select
        aria-label={label()}
        emptyLabel={t().filters.programAll}
        onChange={(value) => {
          const selected = value || null;
          props.onUpdate({
            program: selected,
            programState: selected === null ? null : props.filters.programState,
          });
        }}
        options={options()}
        value={props.filters.program}
      />
      <Show when={props.filters.program !== null}>
        <SegmentedControl
          allLabel={t().common.all}
          aria-label={label()}
          columns={columnsFor(2)}
          items={[
            { label: t().filters.required, value: 'required' as const },
            { label: t().filters.elective, value: 'elective' as const },
          ]}
          onClear={() => {
            props.onUpdate({ programState: null });
          }}
          onSelect={(value: NonNullable<ProgramStateFilter>) => {
            props.onUpdate({ programState: value });
          }}
          size="sm"
          value={props.filters.programState}
        />
      </Show>
    </>
  );
};

export const TopicsFields = (props: ListingFilterPanelProps) => {
  const { t } = useLanguage();
  const tagModes = () => [
    { label: t().filters.tagModeAny, value: 'any' as const },
    { label: t().filters.tagModeAll, value: 'all' as const },
  ];
  return (
    <>
      <TagChips
        class="m-0 flex-wrap overflow-visible p-0"
        isSelected={(tag) => props.filters.tags.includes(tag)}
        onToggle={props.onToggleTag}
        size="sm"
      />
      <Show
        when={props.filters.tags.length > 1 || props.filters.tagMode === 'all'}
      >
        <FilterField label={t().filters.tagMode}>
          <SegmentedControl
            columns={tagModes().length}
            items={tagModes()}
            onSelect={(tagMode) => {
              props.onUpdate({ tagMode });
            }}
            size="sm"
            value={props.filters.tagMode}
          />
        </FilterField>
      </Show>
    </>
  );
};

const StatusFlagRow = (props: {
  checked: boolean;
  info?: string;
  label: string;
  onChange: () => void;
}) => {
  const id = createUniqueId();
  return (
    <li class="flex items-start gap-2 text-sm">
      <input
        checked={props.checked}
        class="accent-primary mt-0.5 h-4 w-4 dark:[color-scheme:dark]"
        id={id}
        onChange={() => {
          props.onChange();
        }}
        type="checkbox"
      />
      <span class="flex min-w-0 items-start gap-1.5">
        {/* Before the label, so a wrapped label never leaves the icon
            stranded at the far right of the row. */}
        <Show when={props.info}>
          {(info) => (
            <InfoTip
              class="-mt-0.5 shrink-0"
              text={info()}
            />
          )}
        </Show>
        <label
          class="cursor-pointer pt-0.5"
          for={id}
        >
          {props.label}
        </label>
      </span>
    </li>
  );
};

export const StatusFields = (props: ListingFilterPanelProps) => {
  type FlagKey = 'channelOnly' | 'hideInactive' | 'offeredOnly' | 'savedOnly';
  const { t } = useLanguage();
  const flags = (): ReadonlyArray<{
    info?: string;
    key: FlagKey;
    label: string;
  }> => [
    {
      info: t().filters.hideInactiveInfo,
      key: 'hideInactive',
      label: t().filters.hideInactive,
    },
    {
      info: t().filters.offeredInfo,
      key: 'offeredOnly',
      label: t().filters.offeredOnly,
    },
    {
      info: t().filters.channelInfo,
      key: 'channelOnly',
      label: t().filters.channelOnly,
    },
    {
      info: t().filters.savedInfo,
      key: 'savedOnly',
      label: interpolate(t().filters.savedOnly, { count: props.savedCount }),
    },
  ];

  return (
    <>
      <ul class="space-y-2">
        <For
          each={flags()}
          keyed={(flag) => flag.key}
        >
          {(flag) => (
            <StatusFlagRow
              checked={props.filters[flag().key]}
              info={flag().info}
              label={flag().label}
              onChange={() => {
                props.onUpdate({ [flag().key]: !props.filters[flag().key] });
              }}
            />
          )}
        </For>
      </ul>
      <Show when={props.savedCount > 0}>
        <div class="mt-2">
          <ShareSavedButton onShare={props.onShareSaved} />
        </div>
      </Show>
    </>
  );
};

export const PeopleFields = (props: ListingFilterPanelProps) => {
  const { t } = useLanguage();
  const staffListId = createUniqueId();
  return (
    <>
      <input
        aria-label={stackedLabel(t().filters.staff)}
        class={FIELD_CLASS}
        list={staffListId}
        onInput={(event) => {
          props.onUpdate({ staff: event.currentTarget.value });
        }}
        placeholder={t().filters.staffPlaceholder}
        type="search"
        value={props.filters.staff}
      />
      <datalist id={staffListId}>
        <For each={props.staff}>{(name) => <option value={name} />}</For>
      </datalist>
    </>
  );
};

const ProgramSection = (props: SectionProps) => {
  const { t } = useLanguage();
  return (
    <FilterSection
      active={props.active}
      section="program"
      title={t().filters.sections.program}
    >
      <ProgramFields {...props} />
    </FilterSection>
  );
};

const TopicsSection = (props: SectionProps) => {
  const { t } = useLanguage();
  return (
    <FilterSection
      active={props.active}
      section="topics"
      title={t().filters.sections.topics}
    >
      <TopicsFields {...props} />
    </FilterSection>
  );
};

const StatusSection = (props: SectionProps) => {
  const { t } = useLanguage();
  return (
    <FilterSection
      active={props.active}
      section="status"
      title={t().filters.sections.status}
    >
      <StatusFields {...props} />
    </FilterSection>
  );
};

const PeopleSection = (props: SectionProps) => {
  const { t } = useLanguage();
  return (
    <FilterSection
      active={props.active}
      section="people"
      title={t().filters.sections.people}
    >
      <PeopleFields {...props} />
    </FilterSection>
  );
};

// Every listing filter, grouped: the desktop sidebar and the mobile sheet
// both show this panel. The master's view leads with its programs.
export const ListingFilterPanel = (props: ListingFilterPanelProps) => {
  const active = untrack(() => getActiveFilterSections(props.filters));
  const master = () => props.masterPrograms !== undefined;

  return (
    <div>
      <Show
        fallback={
          <>
            <CurriculumSection
              {...props}
              active={active.has('curriculum')}
            />
            <ProgramSection
              {...props}
              active={active.has('program')}
            />
            <TopicsSection
              {...props}
              active={active.has('topics')}
            />
          </>
        }
        when={master()}
      >
        <ProgramSection
          {...props}
          active={active.has('program')}
        />
        <CurriculumSection
          {...props}
          active={active.has('curriculum')}
        />
      </Show>
      <StatusSection
        {...props}
        active={active.has('status')}
      />
      <PeopleSection
        {...props}
        active={active.has('people')}
      />
    </div>
  );
};
