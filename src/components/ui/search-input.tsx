import type { JSX } from '@solidjs/web';

import { FIELD_CLASS } from '@/components/ui/field';
import { Search } from '@/components/ui/icons';
import {
  SEARCH_SHORTCUT_ATTRIBUTE,
  SEARCH_SHORTCUT_KEY,
} from '@/lib/search-shortcut';
import { cn } from '@/lib/utils';

type SearchInputProps = Omit<
  JSX.InputHTMLAttributes<HTMLInputElement>,
  'class' | 'type'
>;

// A search field that `/` focuses from anywhere outside a field. The key
// shows as a hint while the field is empty and not focused, on screens wide
// enough to have a keyboard.
export const SearchInput = (props: SearchInputProps) => (
  <div class="relative w-full">
    <Search
      aria-hidden="true"
      class="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
    />
    <input
      aria-keyshortcuts={SEARCH_SHORTCUT_KEY}
      class={cn(FIELD_CLASS, 'peer h-10 pl-9 md:pr-9')}
      type="text"
      {...{ [SEARCH_SHORTCUT_ATTRIBUTE]: '' }}
      {...props}
    />
    <kbd
      aria-hidden="true"
      class="text-muted-foreground pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded border px-1.5 font-mono text-xs leading-5 md:block md:peer-focus:hidden md:peer-[:not(:placeholder-shown)]:hidden"
    >
      {SEARCH_SHORTCUT_KEY}
    </kbd>
  </div>
);
