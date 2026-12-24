import { test as base, type BrowserContext, type Page } from '@playwright/test';
import { join } from 'node:path';

import descriptions from './fixtures/course_descriptions.json' with { type: 'json' };

const DATA_HOST = 'https://data.finki-hub.com/';

// Snapshots of the published data, trimmed to three master's programs, so the
// tests never depend on the network or on the data changing.
const FIXTURE_FILES: ReadonlySet<string> = new Set([
  'courses.json',
  'degree_program_courses.json',
  'degree_programs.json',
]);

// Serves the data from the fixtures and starts the app in the given language.
// The language is only set on the first page load, so tests can switch it.
export const prepareContext = async (
  context: BrowserContext,
  language: string,
): Promise<void> => {
  await context.route(`${DATA_HOST}**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/items/courses') {
      const course = url.searchParams.get('filter[name][_eq]');
      await route.fulfill({
        headers: { 'access-control-allow-origin': '*' },
        json: {
          data: descriptions.filter(({ name }) => name === course),
        },
      });
      return;
    }
    const name = url.pathname.split('/').pop();
    const file = name?.endsWith('.json') ? name : `${name ?? ''}.json`;
    await (FIXTURE_FILES.has(file)
      ? route.fulfill({
          contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*' },
          path: join(import.meta.dirname, 'fixtures', file),
        })
      : route.fulfill({ status: 404 }));
  });
  await context.addInitScript((lang) => {
    if (sessionStorage.getItem('e2e-init')) return;
    sessionStorage.setItem('e2e-init', '1');
    localStorage.setItem('finki-hub-lang', lang);
  }, language);
};

export const test = base.extend<{ language: string }>({
  context: async ({ context, language }, use) => {
    await prepareContext(context, language);
    await use(context);
  },
  language: ['en', { option: true }],
});

// Opens where a filter lives: the Filters sheet on phones, else the
// filter's own button in the bar above the results.
export const openFilter = async (page: Page, name: RegExp): Promise<void> => {
  const sheet = page.getByRole('button', { name: 'Filters' });
  if (await sheet.isVisible()) {
    await sheet.click();
    return;
  }
  await page
    .getByRole('group', { exact: true, name: 'Filters' })
    .getByRole('button', { name })
    .click();
};
