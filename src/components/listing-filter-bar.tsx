import { type JSX } from '@solidjs/web';
import { Show } from 'solid-js';

import {
  AccreditationField,
  CreditsField,
  hasLevelField,
  isMasterPanel,
  LevelField,
  type ListingFilterPanelProps,
  PeopleFields,
  ProgramFields,
  SemesterField,
  stackedLabel,
  StatusFields,
  TopicsFields,
} from '@/components/listing-filter-panel';
import { ChevronDown } from '@/components/ui/icons';
import {
  Popover,
  PopoverContent,
  PopoverPortal,
  PopoverTrigger,
} from '@/components/ui/popover';
import { formatNumber, getTagLabel } from '@/lib/i18n';
import { useLanguage } from '@/lib/LanguageProvider';
import { type ListingFilters } from '@/lib/listing-url-state';
import { DEFAULT_MASTER_ACCREDITATION } from '@/lib/master-programs';
import { cn } from '@/lib/utils';
import { STUDY_PROGRAM_LABELS } from '@/types/course';

const TRIGGER_CLASS =
  'group focus-visible:ring-ring focus-visible:ring-offset-background inline-flex h-9 max-w-full items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none';

const IDLE_CLASS =
  'bg-card text-muted-foreground hover:border-input hover:text-foreground data-[expanded]:border-input data-[expanded]:text-foreground';

const ACTIVE_CLASS =
  'border-primary/70 bg-primary/10 text-foreground hover:bg-primary/15';

type FilterMenuProps = {
  /** A filter narrows the list: the button stands out. */
  readonly active: boolean;
  readonly children: JSX.Element;
  /** Shown but not usable yet, such as while its options load. */
  readonly disabled?: boolean;
  readonly label: string;
  /** What the filter is set to, shown on the button. */
  readonly value?: string;
};

// One filter as a button showing its value, its controls in a popover.
const FilterMenu = (props: FilterMenuProps) => (
  <Popover
    gutter={6}
    placement="bottom-start"
  >
    <PopoverTrigger
      as="button"
      class={cn(
        TRIGGER_CLASS,
        props.active ? ACTIVE_CLASS : IDLE_CLASS,
        'disabled:pointer-events-none disabled:opacity-50',
      )}
      disabled={props.disabled}
      type="button"
    >
      {props.label}
      <Show when={props.value}>
        {(value) => (
          <>
            <span class="sr-only">: </span>
            <span class="text-foreground max-w-44 truncate font-semibold">
              {value()}
            </span>
          </>
        )}
      </Show>
      <ChevronDown
        aria-hidden="true"
        class="h-3.5 w-3.5 shrink-0 opacity-60 transition-transform group-data-[expanded]:rotate-180 motion-reduce:transition-none"
      />
    </PopoverTrigger>
    <PopoverPortal>
      <PopoverContent class="w-80 max-w-[calc(100vw-1rem)] space-y-4 p-4">
        {props.children}
      </PopoverContent>
    </PopoverPortal>
  </Popover>
);

const STATUS_FLAGS = [
  'hideInactive',
  'offeredOnly',
  'channelOnly',
  'savedOnly',
] as const;

const countStatusFlags = (filters: ListingFilters) =>
  STATUS_FLAGS.filter((flag) => filters[flag]).length;

// The filters above the results from the desktop width: each one a button
// that shows its value and opens its controls. The master's view leads with
// its programs and has no levels or topics.
export const ListingFilterBar = (props: ListingFilterPanelProps) => {
  const { language, t } = useLanguage();
  const master = () => isMasterPanel(props);
  const filters = () => props.filters;
  const count = (value: number) =>
    value > 0 ? formatNumber(value, language()) : undefined;

  const seasonLabel = (season: 'summer' | 'winter') =>
    season === 'winter' ? t().common.winter : t().common.summer;
  const semesterValue = (): string | undefined => {
    const { season, semester } = filters();
    if (semester !== null) return String(semester);
    return season === null ? undefined : seasonLabel(season);
  };
  const tagsValue = () => {
    const { tags } = filters();
    const [first] = tags;
    return first !== undefined && tags.length === 1
      ? getTagLabel(first, t())
      : count(tags.length);
  };
  const programValue = (): string | undefined => {
    const code = filters().program;
    if (code === null) return undefined;
    return master() ? code : (STUDY_PROGRAM_LABELS[code] ?? code);
  };

  const program = () => (
    <FilterMenu
      active={filters().program !== null}
      label={t().filters.sections.program}
      value={programValue()}
    >
      <ProgramFields {...props} />
    </FilterMenu>
  );

  return (
    <div
      aria-label={t().filters.panelTitle}
      class="flex flex-wrap items-center gap-2"
      role="group"
    >
      <Show when={master()}>{program()}</Show>
      <FilterMenu
        active={!master() && filters().accreditation !== null}
        label={stackedLabel(t().filters.accreditation)}
        value={
          master()
            ? (filters().accreditation ?? DEFAULT_MASTER_ACCREDITATION)
            : (filters().accreditation ?? t().filters.currentAccreditations)
        }
      >
        <AccreditationField {...props} />
      </FilterMenu>
      <FilterMenu
        active={semesterValue() !== undefined}
        label={stackedLabel(t().filters.season)}
        value={semesterValue()}
      >
        <SemesterField {...props} />
      </FilterMenu>
      <Show when={hasLevelField(props)}>
        <FilterMenu
          active={filters().level !== null}
          label={stackedLabel(t().filters.level)}
          value={
            filters().level === null ? undefined : `L${filters().level ?? ''}`
          }
        >
          <LevelField {...props} />
        </FilterMenu>
      </Show>
      {/* The master's credits come with its programs: the button waits for
          them in place, so the bar doesn't shift when they arrive. */}
      <Show when={master() || props.credits.length > 0}>
        <FilterMenu
          active={filters().credits !== null}
          disabled={props.credits.length === 0}
          label={stackedLabel(t().filters.credits)}
          value={filters().credits?.toString()}
        >
          <CreditsField {...props} />
        </FilterMenu>
      </Show>
      <Show when={!master()}>
        {program()}
        <FilterMenu
          active={filters().tags.length > 0}
          label={t().filters.sections.topics}
          value={tagsValue()}
        >
          <TopicsFields {...props} />
        </FilterMenu>
      </Show>
      <FilterMenu
        active={countStatusFlags(filters()) > 0}
        label={t().filters.sections.status}
        value={count(countStatusFlags(filters()))}
      >
        <StatusFields {...props} />
      </FilterMenu>
      <FilterMenu
        active={filters().staff.trim() !== ''}
        label={t().filters.sections.people}
        value={filters().staff.trim() || undefined}
      >
        <PeopleFields {...props} />
      </FilterMenu>
    </div>
  );
};
