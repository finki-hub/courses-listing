import {
  ArrowLeftRight,
  Library,
  ListChecks,
  type LucideIcon,
  Network,
} from '@lucide/solid';
import { dynamic } from '@solidjs/web';
import { siGithub } from 'simple-icons';
import {
  createEffect,
  createMemo,
  createSignal,
  Errored,
  For,
  lazy,
  Loading,
  Match,
  Show,
  Switch,
} from 'solid-js';

import { CourseTable } from '@/components/course-table';
import { HubFooter } from '@/components/hub-footer';
import { LanguageSelect } from '@/components/language-select';
import { ThemeToggle } from '@/components/theme-toggle';
import { IconLink } from '@/components/ui/icon-controls';
import { PageHeader } from '@/components/ui/page-header';
import { PageSkeleton } from '@/components/ui/skeleton';
import { useCourses } from '@/data/use-courses';
import { ALERT_STYLES } from '@/lib/alert-styles';
import { type AppNavigation, AppNavigationContext } from '@/lib/app-navigation';
import { CourseNamesProvider } from '@/lib/CourseNamesProvider';
import { type Translations } from '@/lib/i18n';
import { useLanguage } from '@/lib/LanguageProvider';
import {
  COURSE_QUERY_PARAM,
  getCourseLinkValue,
  LISTING_FILTER_PARAMS,
  replaceUrlParams,
} from '@/lib/listing-url-state';
import { isMasterCourse } from '@/lib/master-programs';
import { PREREQUISITE_FOCUS_PARAM } from '@/lib/prerequisite-graph';
import { useRevealFocus } from '@/lib/reveal-focus';
import { useSearchShortcut } from '@/lib/search-shortcut';
import { PAGE_QUERY_PARAM, SIMULATOR_SHARE_PARAM } from '@/lib/simulator-share';
import { SIMULATOR_VIEW_PARAMS } from '@/lib/simulator-url-state';
import { createHeightTracker } from '@/lib/track-height';
import { type CourseRaw } from '@/types/course';

// The listing ships with the page; the other tabs load when first opened (or
// when their tab is hovered or focused), keeping the first download small.
const EnrollmentSimulator = lazy(
  () => import('@/components/enrollment-simulator'),
  { export: 'EnrollmentSimulator' },
);
const PrerequisiteExplorer = lazy(
  () => import('@/components/prerequisite-explorer'),
  { export: 'PrerequisiteExplorer' },
);
const CourseEquivalencies = lazy(
  () => import('@/components/course-equivalencies'),
  { export: 'CourseEquivalencies' },
);

type Page = 'equivalencies' | 'listing' | 'prerequisites' | 'simulator';

const PAGE_VALUES: ReadonlySet<string> = new Set([
  'equivalencies',
  'listing',
  'prerequisites',
  'simulator',
]);

const isPage = (value: string): value is Page => PAGE_VALUES.has(value);

const PAGE_PRELOADS: Partial<Record<Page, () => Promise<unknown>>> = {
  equivalencies: CourseEquivalencies.preload,
  prerequisites: PrerequisiteExplorer.preload,
  simulator: EnrollmentSimulator.preload,
};

// Starts loading a lazy tab before it is opened. A failed load is ignored
// here: `lazy` forgets it, so opening the tab tries again and shows the
// error boundary if it still fails.
const preloadPage = async (page: Page): Promise<void> => {
  try {
    await PAGE_PRELOADS[page]?.();
  } catch {
    // Retried when the tab is opened.
  }
};

const PAGE_ICONS: Record<Page, LucideIcon> = {
  equivalencies: ArrowLeftRight,
  listing: Library,
  prerequisites: Network,
  simulator: ListChecks,
};

// Tabs whose course detail dialog is linked through `?course=`.
const COURSE_LINK_PAGES: ReadonlySet<Page> = new Set([
  'equivalencies',
  'listing',
  'prerequisites',
]);

const githubPath = siGithub.path;

const getInitialPage = (): Page => {
  const url = new URL(location.href);
  const queryPage = url.searchParams.get(PAGE_QUERY_PARAM);
  if (queryPage && isPage(queryPage)) return queryPage;
  if (url.searchParams.has(SIMULATOR_SHARE_PARAM)) return 'simulator';
  const linksListing = [COURSE_QUERY_PARAM, ...LISTING_FILTER_PARAMS].some(
    (param) => url.searchParams.has(param),
  );
  if (linksListing) return 'listing';
  const storedPage = localStorage.getItem('active-page') ?? '';
  return isPage(storedPage) ? storedPage : 'listing';
};

const getPageHeader = (
  page: Page,
  strings: Translations,
): { description?: string; title: string } => {
  // The simulator describes each of its views itself, under its view switch.
  const headers: Record<Page, { description?: string; title: string }> = {
    equivalencies: {
      description: strings.equivalencies.description,
      title: strings.equivalencies.heading,
    },
    listing: {
      description: strings.pageIntro.listing,
      title: strings.nav.listing,
    },
    prerequisites: {
      description: strings.prerequisites.description,
      title: strings.nav.prerequisites,
    },
    simulator: {
      title: strings.nav.simulator,
    },
  };
  return headers[page];
};

const linkPrerequisites = (course: CourseRaw): void => {
  replaceUrlParams((params) => {
    params.set(PREREQUISITE_FOCUS_PARAM, getCourseLinkValue(course));
    // The panel it came from closes; the map's tab must not reopen it.
    params.delete(COURSE_QUERY_PARAM);
  });
};

const App = () => {
  useRevealFocus();
  useSearchShortcut();
  // Publishes the sticky tab bar's height as --tabbar-h, so content that
  // sticks below it (such as the simulator's progress header) sits under it.
  const trackTabBarHeight = createHeightTracker('--tabbar-h');
  const { language, setLanguage, t } = useLanguage();
  const tabs = (): Array<{ label: string; value: Page }> => [
    { label: t().nav.listing, value: 'listing' },
    { label: t().nav.simulator, value: 'simulator' },
    { label: t().nav.prerequisites, value: 'prerequisites' },
    { label: t().nav.equivalencies, value: 'equivalencies' },
  ];
  const courses = useCourses();
  const [page, setPage] = createSignal<Page>(getInitialPage());
  let previousPage: Page | undefined;
  // Whether the map's course was chosen in the app, not by a shared link.
  const [focusedInApp, setFocusedInApp] = createSignal(false);

  const pageHeader = () => getPageHeader(page(), t());

  const undergraduate = createMemo(() =>
    courses().filter((course) => !isMasterCourse(course)),
  );

  createEffect(
    () => ({ language: language(), page: page() }),
    ({ page: staticActivePage }) => {
      localStorage.setItem('active-page', staticActivePage);

      const pageChanged =
        previousPage !== undefined && previousPage !== staticActivePage;
      previousPage = staticActivePage;
      replaceUrlParams((params) => {
        params.set(PAGE_QUERY_PARAM, staticActivePage);
        if (staticActivePage !== 'simulator') {
          params.delete(SIMULATOR_SHARE_PARAM);
          for (const param of SIMULATOR_VIEW_PARAMS) params.delete(param);
        }
        if (staticActivePage !== 'listing') {
          for (const param of LISTING_FILTER_PARAMS) params.delete(param);
        }
        if (staticActivePage !== 'prerequisites') {
          params.delete(PREREQUISITE_FOCUS_PARAM);
        }
        // A course link belongs to the tab it was opened on, if that tab has one.
        if (pageChanged || !COURSE_LINK_PAGES.has(staticActivePage)) {
          params.delete(COURSE_QUERY_PARAM);
        }
      });
    },
  );

  const navigation: AppNavigation = {
    showPrerequisites: (course) => {
      linkPrerequisites(course);
      setFocusedInApp(true);
      setPage('prerequisites');
    },
  };

  return (
    <AppNavigationContext value={navigation}>
      <header class="bg-card border-b">
        <div class="container mx-auto flex min-h-16 items-center gap-3 py-2">
          <a
            class="shrink-0"
            href="https://finki-hub.com"
          >
            <img
              alt={t().brand}
              class="block h-10 w-10 object-contain sm:h-11 sm:w-11"
              height="129"
              src="/logo-small.png"
              width="144"
            />
          </a>
          <h1 class="min-w-0 flex-1 text-[15px] leading-tight font-bold tracking-tight wrap-break-word sm:text-lg">
            {t().appTitle}
          </h1>
          <div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <IconLink
              class="max-[359px]:hidden"
              href="https://github.com/finki-hub/courses-listing"
              rel="noopener noreferrer"
              target="_blank"
              title="GitHub"
            >
              <svg
                aria-hidden="true"
                class="h-5 w-5"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d={githubPath} />
              </svg>
            </IconLink>
            <LanguageSelect
              label={t().language}
              language={language()}
              setLanguage={setLanguage}
            />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <nav
        aria-label={t().nav.label}
        class="bg-background/90 supports-[backdrop-filter]:bg-background/75 sticky top-0 z-40 border-b backdrop-blur"
        data-app-tabbar
        ref={trackTabBarHeight}
      >
        <div class="container mx-auto grid grid-cols-[repeat(4,auto)] sm:flex sm:gap-1">
          <For each={tabs()}>
            {(tab) => {
              const active = () => page() === tab.value;
              const PageIcon = dynamic(() => PAGE_ICONS[tab.value]);
              return (
                <button
                  aria-current={active() ? 'page' : undefined}
                  class={`focus-visible:ring-ring relative flex min-w-0 flex-col items-center gap-1 px-1 pt-2.5 pb-2 text-[11px] leading-tight font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset sm:flex-row sm:gap-2 sm:px-4 sm:py-3 sm:text-sm ${
                    active()
                      ? 'text-foreground after:bg-primary after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full sm:after:inset-x-3'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                  data-page={tab.value}
                  onClick={() => {
                    setPage(tab.value);
                  }}
                  onFocus={() => {
                    void preloadPage(tab.value);
                  }}
                  onPointerEnter={() => {
                    void preloadPage(tab.value);
                  }}
                  type="button"
                >
                  <PageIcon
                    aria-hidden="true"
                    class={`h-5 w-5 shrink-0 sm:h-4 sm:w-4 ${active() ? 'text-primary' : ''}`}
                  />
                  <span class="max-w-full truncate">{tab.label}</span>
                </button>
              );
            }}
          </For>
        </div>
      </nav>

      <main class="container mx-auto space-y-5 py-5 sm:space-y-6 sm:py-8">
        <PageHeader
          description={pageHeader().description}
          // The listing explains itself; on phones its results come first.
          descriptionDesktopOnly={page() === 'listing'}
          title={pageHeader().title}
        />

        <Errored
          fallback={
            <div class={ALERT_STYLES.error}>{t().common.loadError}</div>
          }
        >
          <Loading
            fallback={
              <PageSkeleton
                label={t().common.loading}
                variant={page() === 'listing' ? 'listing' : 'page'}
              />
            }
          >
            <Show when={courses()}>
              <CourseNamesProvider courses={courses()}>
                <Switch>
                  <Match when={page() === 'listing'}>
                    <CourseTable courses={courses()} />
                  </Match>
                  <Match when={page() === 'simulator'}>
                    <EnrollmentSimulator courses={undergraduate()} />
                  </Match>
                  <Match when={page() === 'prerequisites'}>
                    <PrerequisiteExplorer
                      courses={undergraduate()}
                      focusedInApp={focusedInApp()}
                    />
                  </Match>
                  <Match when={page() === 'equivalencies'}>
                    <CourseEquivalencies courses={undergraduate()} />
                  </Match>
                </Switch>
              </CourseNamesProvider>
            </Show>
          </Loading>
        </Errored>
      </main>

      <HubFooter />
    </AppNavigationContext>
  );
};

export default App;
