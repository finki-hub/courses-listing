import { expect, type Locator } from '@playwright/test';

import { openFilter, test } from './fixtures';

const COURSE_COUNT = /^\d+ courses?$/u;
const QUERY_PARAM = /[?&]q=advanced/u;
const COURSE_PARAM = /[?&]course=F23L3W140/u;
const ANY_COURSE_PARAM = /course=/u;
const COURSE_TITLE = /^Advanced programming · /u;
const MASTER_PARAM = /[?&]cycle=master/u;
// The table names the button after the course; phone cards add details.
const ADVANCED_PROGRAMMING = /^Advanced programming(?: |$)/u;
const HIDE_INACTIVE_INFO = /Hides courses that can no longer be taken/u;
const LANGUAGE_BUTTON = /^Language/u;
const STUDENTS_YEAR_HEADER = /^Students \d{4}\/\d{4}$/u;
const YEAR_ONLY = /^\d{4}\/\d{4}$/u;
const SEMESTER_MENU = /^Semester/u;
const SEMESTER_SUMMER = /^Semester\W+Summer$/u;
const STATUS_MENU = /^Status/u;

const leftEdge = async (locator: Locator) =>
  locator.evaluate((element) => element.getBoundingClientRect().x);

test.describe('course listing', () => {
  test('search narrows the list and survives a reload', async ({ page }) => {
    await page.goto('/');
    const count = page.getByText(COURSE_COUNT);
    await expect(count).toHaveText('178 courses');

    await page
      .getByRole('textbox', { name: 'Search courses' })
      .fill('advanced programming');
    await expect(count).toHaveText('1 course');
    await expect(page).toHaveURL(QUERY_PARAM);

    await page.reload();
    await expect(
      page.getByRole('textbox', { name: 'Search courses' }),
    ).toHaveValue('advanced programming');
    await expect(
      page.getByRole('link', { name: ADVANCED_PROGRAMMING }),
    ).toBeVisible();
  });

  test('a course opens in a linked dialog', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: ADVANCED_PROGRAMMING }).click();

    const dialog = page.getByRole('dialog', { name: 'Advanced programming' });
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(COURSE_PARAM);
    await expect(page).toHaveTitle(COURSE_TITLE);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      COURSE_PARAM,
    );
    await expect(
      dialog.getByRole('heading', { name: 'Prerequisites' }),
    ).toBeVisible();
    await expect(
      dialog.getByRole('button', { name: 'Object-oriented programming' }),
    ).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page).not.toHaveURL(ANY_COURSE_PARAM);
    await expect(page).not.toHaveTitle(COURSE_TITLE);

    await page.goto('/?course=F23L3W140');
    await expect(
      page.getByRole('dialog', { name: 'Advanced programming' }),
    ).toBeVisible();
  });

  test("the master's switch lists master's programs", async ({ page }) => {
    await page.goto('/');
    await page.getByRole('radio', { name: "Master's" }).check();
    await expect(page).toHaveURL(MASTER_PARAM);

    const count = page.getByText(COURSE_COUNT);
    await expect(count).toHaveText('192 courses');

    // A program's required courses narrow the list.
    await page.goto('/?cycle=master&prog=DS23_1&pstate=required');
    await expect(count).not.toHaveText('192 courses');
    await expect(page.getByText(COURSE_COUNT)).not.toHaveText('0 courses');
  });

  test('the language switch translates the page', async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { level: 2, name: 'Courses' }),
    ).toBeVisible();
    await page.getByRole('button', { name: LANGUAGE_BUTTON }).click();
    await page.getByRole('option', { name: 'Македонски' }).click();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Предмети' }),
    ).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'mk');
  });

  test('the responsive layout keeps tracking after a tab switch', async ({
    page,
  }) => {
    await page.setViewportSize({ height: 800, width: 1_280 });
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Filters' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Simulator' }).click();
    await page.getByRole('button', { name: 'Courses' }).click();
    await page.setViewportSize({ height: 800, width: 500 });
    await expect(page.getByRole('button', { name: 'Filters' })).toBeVisible();
  });

  test('enabling a filter does not move the table', async ({ page }) => {
    await page.setViewportSize({ height: 900, width: 1_280 });
    await page.goto('/');
    const table = page.getByRole('table');
    await expect(table).toBeVisible();
    const top = () =>
      table.evaluate(
        (element) => element.getBoundingClientRect().top + window.scrollY,
      );
    const before = await top();
    await openFilter(page, SEMESTER_MENU);
    await page
      .getByRole('dialog')
      .getByRole('group', { exact: true, name: 'Semester' })
      .getByRole('radio', { name: 'Summer' })
      .click();
    await expect(
      page.getByRole('button', { name: SEMESTER_SUMMER }),
    ).toBeVisible();
    const after = await top();
    expect(Math.abs(after - before)).toBeLessThan(1);
  });

  test('the table has no credits column or credits sort', async ({ page }) => {
    await page.setViewportSize({ height: 900, width: 1_280 });
    await page.goto('/');
    await expect(page.getByRole('table')).toBeVisible();
    await expect(
      page.getByRole('columnheader', { name: 'Credits' }),
    ).toHaveCount(0);
    await expect(
      page.locator('#listing-sort option').filter({ hasText: 'Credits' }),
    ).toHaveCount(0);
  });

  test("the status filter's info button does not toggle it", async ({
    page,
  }) => {
    await page.setViewportSize({ height: 900, width: 1_280 });
    await page.goto('/');
    await openFilter(page, STATUS_MENU);
    const row = page
      .getByRole('dialog')
      .locator('li')
      .filter({ hasText: 'Hide inactive courses' });
    const checkbox = row.locator('input[type=checkbox]');
    await expect(checkbox).not.toBeChecked();
    await row.getByRole('button', { name: 'More information' }).click();
    await expect(page.getByText(HIDE_INACTIVE_INFO)).toBeVisible();
    await expect(checkbox).not.toBeChecked();
    await page.keyboard.press('Escape');
    await expect(page.getByText(HIDE_INACTIVE_INFO)).toBeHidden();
  });

  test('the study chooser, the filters and the table line up', async ({
    page,
  }) => {
    await page.setViewportSize({ height: 900, width: 1_280 });
    await page.goto('/');
    const lefts = await Promise.all(
      [
        page.locator('main').getByRole('radiogroup').first(),
        page.getByRole('group', { exact: true, name: 'Filters' }),
        page.getByRole('table'),
      ].map(leftEdge),
    );
    expect(Math.max(...lefts) - Math.min(...lefts)).toBeLessThan(2);
  });

  test('the students column shows only the year', async ({ page }) => {
    await page.setViewportSize({ height: 900, width: 1_280 });
    await page.goto('/');
    const header = page.getByRole('columnheader', {
      name: STUDENTS_YEAR_HEADER,
    });
    await expect(header).toHaveText(YEAR_ONLY);
  });

  test('every status filter has an info button', async ({ page }) => {
    await page.setViewportSize({ height: 900, width: 1_280 });
    await page.goto('/');
    await openFilter(page, STATUS_MENU);
    const rows = page
      .getByRole('dialog')
      .locator('li')
      .filter({ has: page.locator('input[type=checkbox]') });
    await expect(rows).toHaveCount(4);
    await expect(
      rows.getByRole('button', { name: 'More information' }),
    ).toHaveCount(4);
  });

  test('opening a course does not move the page', async ({ page }) => {
    await page.setViewportSize({ height: 900, width: 1_280 });
    await page.goto('/');
    const headerBox = () =>
      page.locator('header').evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return { left: rect.left, width: rect.width };
      });
    const before = await headerBox();
    await page.locator('tbody td:first-child a').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const after = await headerBox();
    expect(after.width).toBeCloseTo(before.width, 5);
    expect(after.left).toBeCloseTo(before.left, 5);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

test.describe('course listing shortcuts', () => {
  test('slash focuses the search from anywhere on the page', async ({
    page,
  }) => {
    await page.goto('/');
    const search = page.getByRole('textbox', { name: 'Search courses' });
    await expect(search).toBeVisible();
    await page.locator('main').click({ position: { x: 1, y: 1 } });
    await page.keyboard.press('/');
    await expect(search).toBeFocused();
    // Inside the field, a slash is just typed.
    await page.keyboard.press('/');
    await expect(search).toHaveValue('/');
  });

  test('the course panel explains program abbreviations', async ({ page }) => {
    await page.goto('/?course=F23L3W140');
    const dialog = page.getByRole('dialog');
    await dialog.getByText('What the abbreviations mean').click();
    await expect(dialog.getByRole('definition').first()).toBeVisible();
    await expect(
      dialog.getByRole('definition').filter({ hasText: 'Computer Science' }),
    ).toHaveCount(1);
  });
});

test.describe('semester filter', () => {
  test('a semester number and its season are one choice', async ({ page }) => {
    await page.goto('/');
    await openFilter(page, SEMESTER_MENU);
    const field = page
      .getByRole('dialog')
      .getByRole('group', { exact: true, name: 'Semester' });
    const numbers = field.getByRole('radiogroup', { name: 'Semester no.' });
    const winter = field.getByRole('radio', { name: 'Winter' });

    await numbers.getByRole('radio', { exact: true, name: '7' }).click();
    await expect(winter).toBeChecked();
    // The arrow keys landing on the selected number keep it.
    await page.keyboard.press('End');
    await page.keyboard.press('End');
    const eight = numbers.getByRole('radio', { exact: true, name: '8' });
    await expect(eight).toBeChecked();
    await expect(eight).toBeFocused();
    // The implied season widens the choice to the whole season.
    await numbers.getByRole('radio', { exact: true, name: '7' }).click();
    await winter.click();
    await expect(winter).toBeChecked();
    await expect(numbers.getByRole('radio', { checked: true })).toHaveCount(0);
  });
});
