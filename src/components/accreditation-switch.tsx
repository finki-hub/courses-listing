import { useLanguage } from '@/lib/LanguageProvider';
import {
  ACTIVE_ACCREDITATIONS,
  type CatalogAccreditation,
  isInactiveAccreditation,
} from '@/types/course';

import { SegmentedControl } from './ui/segmented-control';

type AccreditationSwitchProps<T extends CatalogAccreditation> = {
  accreditation: null | T;
  /** One equal column per option, for narrow panels. */
  columns?: boolean;
  /** Shows an explicit "All" option that clears the accreditation. */
  onClear?: () => void;
  onSelect: (accreditation: T) => void;
  size?: 'md' | 'sm';
  /** The accreditations offered, newest first; by default the active ones. */
  years?: readonly T[];
};

// Deactivated accreditations say so in their tooltip and accessible name.
export const AccreditationSwitch = <T extends CatalogAccreditation>(
  props: AccreditationSwitchProps<T>,
) => {
  const { t } = useLanguage();
  const items = () =>
    (props.years ?? (ACTIVE_ACCREDITATIONS as readonly T[])).map((year) => ({
      description: isInactiveAccreditation(year)
        ? t().filters.inactiveAccreditation
        : undefined,
      label: year,
      value: year,
    }));
  const columnCount = () =>
    items().length + (props.onClear === undefined ? 0 : 1);
  return (
    <SegmentedControl
      allLabel={props.onClear ? t().common.all : undefined}
      columns={props.columns ? columnCount() : undefined}
      items={items()}
      onClear={props.onClear}
      onSelect={props.onSelect}
      size={props.size}
      value={props.accreditation}
    />
  );
};
