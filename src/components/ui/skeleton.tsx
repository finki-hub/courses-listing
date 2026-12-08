import { For, Show } from 'solid-js';

import { cn } from '@/lib/utils';

type SkeletonProps = { class?: string };

// A placeholder block while content loads; still under reduced motion.
export const Skeleton = (props: SkeletonProps) => (
  <div
    aria-hidden="true"
    class={cn('bg-muted rounded-md motion-safe:animate-pulse', props.class)}
  />
);

type PageSkeletonProps = {
  /** Read aloud once while loading. */
  label: string;
  /** The listing's outline, or a neutral one for the other tabs. */
  variant?: 'listing' | 'page';
};

const ROW_INDEXES = Array.from({ length: 8 }, (_, index) => index);
const BAR_INDEXES = Array.from({ length: 7 }, (_, index) => index);

// The outline of the result rows.
const ResultRows = () => (
  <div class="bg-card space-y-px overflow-hidden rounded-lg border">
    <For each={ROW_INDEXES}>
      {(index) => (
        <div class="flex items-center gap-4 px-4 py-3.5">
          <div class="flex-1 space-y-1.5">
            <Skeleton class={cn('h-4', index % 3 === 0 ? 'w-1/2' : 'w-1/3')} />
            <Skeleton class="h-3 w-24" />
          </div>
          <Skeleton class="hidden h-4 w-10 sm:block" />
          <Skeleton class="hidden h-4 w-14 sm:block" />
        </div>
      )}
    </For>
  </div>
);

// Placeholder results while the rest of the page is already shown, such as
// the master's courses waiting for their programs.
export const ResultsSkeleton = (props: { label: string }) => (
  <div
    aria-busy="true"
    role="status"
  >
    <ResultRows />
    <span class="sr-only">{props.label}</span>
  </div>
);

// The outline of the course listing: the toolbar, the filter bar (desktop)
// and the result rows.
const ListingRows = () => (
  <>
    <div class="flex flex-col gap-3 sm:flex-row">
      <Skeleton class="h-10 w-full sm:w-64" />
      <Skeleton class="h-10 w-full sm:flex-1" />
    </div>
    <div class="space-y-4">
      <div class="hidden gap-2 lg:flex">
        <For each={BAR_INDEXES}>
          {() => <Skeleton class="h-9 w-28 rounded-full" />}
        </For>
      </div>
      <ResultRows />
    </div>
  </>
);

// Placeholder rows while the courses load. The status is announced once,
// through its visually hidden text.
export const PageSkeleton = (props: PageSkeletonProps) => (
  <div
    aria-busy="true"
    class="space-y-4"
    role="status"
  >
    <Show
      fallback={
        <>
          <div class="flex flex-wrap gap-2">
            <Skeleton class="h-9 w-48" />
            <Skeleton class="h-9 w-32" />
          </div>
          <div class="bg-card space-y-3 rounded-lg border p-4">
            <For each={ROW_INDEXES.slice(0, 5)}>
              {(index) => (
                <Skeleton
                  class={cn('h-4', index % 2 === 0 ? 'w-2/3' : 'w-1/2')}
                />
              )}
            </For>
          </div>
        </>
      }
      when={props.variant === 'listing'}
    >
      <ListingRows />
    </Show>
    <span class="sr-only">{props.label}</span>
  </div>
);
