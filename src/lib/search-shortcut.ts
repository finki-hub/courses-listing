import { onCleanup } from 'solid-js';

/** Marks the search fields that `/` focuses. */
export const SEARCH_SHORTCUT_ATTRIBUTE = 'data-search-shortcut';
export const SEARCH_SHORTCUT_KEY = '/';

const TYPING_SELECTOR =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

/**
 * Whether a key press should move focus to the search: a plain `/` typed
 * outside any field, so typing a slash into a field still works.
 *
 * @param event - The key press
 * @returns Whether to focus the search
 */
export const isSearchShortcut = (
  event: Pick<
    KeyboardEvent,
    | 'altKey'
    | 'ctrlKey'
    | 'defaultPrevented'
    | 'isComposing'
    | 'key'
    | 'metaKey'
    | 'target'
  >,
): boolean => {
  if (
    event.key !== SEARCH_SHORTCUT_KEY ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.defaultPrevented ||
    event.isComposing
  )
    return false;
  // Read through `closest` rather than `instanceof Element`, so a target from
  // another realm (or a test without a DOM) is still recognised.
  const target = event.target as null | Partial<Pick<Element, 'closest'>>;
  return !target?.closest?.(TYPING_SELECTOR);
};

// The first search field the student can see: hidden layouts (the phone
// and desktop variants of a view) have no client rects.
const findVisibleSearch = (): HTMLInputElement | undefined =>
  [
    ...document.querySelectorAll<HTMLInputElement>(
      `input[${CSS.escape(SEARCH_SHORTCUT_ATTRIBUTE)}]`,
    ),
  ].find((input) => !input.disabled && input.getClientRects().length > 0);

// Only a shown dialog counts, in case one stays mounted while closed.
const hasVisibleDialog = (): boolean =>
  [...document.querySelectorAll('[role="dialog"]')].some(
    (dialog) => dialog.getClientRects().length > 0,
  );

const onKeyDown = (event: KeyboardEvent) => {
  // An open dialog owns the keyboard; the page's search sits behind it.
  if (!isSearchShortcut(event) || hasVisibleDialog()) return;
  const input = findVisibleSearch();
  if (!input) return;
  event.preventDefault();
  input.focus();
  input.select();
};

// `/` focuses the current tab's search while the app is mounted.
export const useSearchShortcut = (): void => {
  document.addEventListener('keydown', onKeyDown);
  onCleanup(() => {
    document.removeEventListener('keydown', onKeyDown);
  });
};
