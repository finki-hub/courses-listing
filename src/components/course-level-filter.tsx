import { SegmentedControl } from '@/components/ui/segmented-control';
import { useLanguage } from '@/lib/LanguageProvider';
import { cn } from '@/lib/utils';
import {
  COURSE_LEVELS,
  type CourseLevelFilter as CourseLevelFilterValue,
} from '@/types/course';

const LEVEL_ITEMS = COURSE_LEVELS.map((level) => ({
  label: `L${String(level)}`,
  value: level,
}));

type CourseLevelFilterProps = {
  readonly class?: string;
  readonly columns?: number;
  readonly onSelect: (level: CourseLevelFilterValue) => void;
  readonly size?: 'md' | 'sm';
  readonly value: CourseLevelFilterValue;
};

// Labelled by the surrounding FilterGroup.
export const CourseLevelFilter = (props: CourseLevelFilterProps) => {
  const { t } = useLanguage();
  return (
    <SegmentedControl
      allLabel={t().common.all}
      class={cn('w-full sm:w-auto', props.class)}
      columns={props.columns}
      items={LEVEL_ITEMS}
      onClear={() => {
        props.onSelect(null);
      }}
      onSelect={props.onSelect}
      size={props.size}
      value={props.value}
    />
  );
};
