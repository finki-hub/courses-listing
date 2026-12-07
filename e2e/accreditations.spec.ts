import { expect, type Page } from '@playwright/test';

import { test } from './fixtures';

const COURSE_COUNT = /^\d+ courses?$/u;
const INACTIVE_NOTE = /^Deactivated accreditation$/u;
const INTERNET_PROGRAMMING = /^Internet programming(?: |$)/u;
const MASTER_2013_PARAM = /[?&]acc=2013/u;
const CURRENT_ONLY_NOTE = /^Current courses only$/u;
const CURRENT_ONLY_HINT = /^Courses of deactivated accreditations appear/u;
const WAN = /^WAN мрежи(?: |$)/u;
const DATA_ENGINEERING = /^Data Engineering(?: |$)/u;

// The filters sit in a sheet on phones and beside the results on desktops.
const openFilters = async (page: Page) => {
  const button = page.getByRole('button', { name: 'Filters' });
  if (await button.isVisible()) await button.click();
};

const accreditation = (page: Page, year: string) =>
  page
    .getByRole('group', { exact: true, name: 'Accreditation' })
    .getByRole('radio', { name: year });

test.describe('accreditations', () => {
  test('the deactivated 2013 accreditation is marked as such', async ({
    page,
  }) => {
    await page.goto('/');
    await openFilters(page);
    await accreditation(page, '2013').check();
    await expect(page.getByText(INACTIVE_NOTE)).toBeVisible();
    // Its courses had no levels.
    await expect(
      page.getByRole('group', { exact: true, name: 'Level' }),
    ).toHaveCount(0);

    // The 2011 accreditation is offered too, with its own courses.
    await accreditation(page, '2011').check();
    await expect(page.getByText(INACTIVE_NOTE)).toBeVisible();
    await expect(page.getByText(COURSE_COUNT)).toHaveText('1 course');

    await page.goto('/?acc=2011');
    await expect(page.getByRole('link', { name: WAN })).toBeVisible();

    await page.goto('/?acc=2013');
    await expect(page.getByText(COURSE_COUNT)).toHaveText('1 course');
    await page.getByRole('link', { name: INTERNET_PROGRAMMING }).click();
    const dialog = page.getByRole('dialog', { name: 'Internet programming' });
    await expect(dialog.getByText('2013 (deactivated)')).toBeVisible();
    await expect(
      dialog.getByText('Deactivated', { exact: true }),
    ).toBeVisible();
    await expect(
      dialog.getByTitle('Computer Science and Engineering', { exact: false }),
    ).toBeVisible();
  });

  test("the master's view shows one accreditation at a time", async ({
    page,
  }) => {
    await page.goto('/?cycle=master');
    const count = page.getByText(COURSE_COUNT);
    await expect(count).toHaveText('192 courses');

    await openFilters(page);
    await expect(accreditation(page, '2023')).toBeChecked();
    await accreditation(page, '2013').check();
    await expect(page).toHaveURL(MASTER_2013_PARAM);
    await expect(page.getByText(INACTIVE_NOTE)).toBeVisible();
    await expect(count).toHaveText('1 course');
  });

  test('browsing every accreditation lists the current courses', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(
      page.getByRole('link', { name: INTERNET_PROGRAMMING }),
    ).toHaveCount(0);
    await openFilters(page);
    const note = page.getByRole('paragraph').filter({
      hasText: CURRENT_ONLY_NOTE,
    });
    await expect(note).toBeVisible();
    // Its info tip tells how to see the deactivated ones.
    await note.getByRole('button', { name: 'More information' }).click();
    await expect(page.getByText(CURRENT_ONLY_HINT)).toBeVisible();
  });

  test('a 2013-only course is marked in the list', async ({ page }) => {
    // Only it is in no active accreditation.
    await page.goto('/?q=internet programming');
    await expect(
      page.getByRole('link', { name: INTERNET_PROGRAMMING }),
    ).toBeVisible();
    await expect(page.getByText('Deactivated', { exact: true })).toHaveCount(1);
  });

  test("the master's course panel lists every accreditation's programs", async ({
    page,
  }) => {
    // The default accreditation is no filter.
    await page.goto('/?cycle=master&acc=2023&q=data engineering');
    await expect(page).not.toHaveURL(MASTER_2013_PARAM);
    await expect(
      page.getByRole('button', { name: 'Remove filter: Accreditation 2023' }),
    ).toHaveCount(0);

    await page.getByRole('link', { name: DATA_ENGINEERING }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Data Engineering' });
    await expect(dialog.getByText('DS23_1').first()).toBeVisible();
    // Other accreditations are folded away below the one shown.
    const older = dialog.locator('details', { hasText: 'Accreditation 2013' });
    await expect(older.getByText('KN13_1')).toBeHidden();
    await older.getByText('Accreditation 2013').click();
    await expect(older.getByText('KN13_1')).toBeVisible();
  });

  test('links keep their meaning across accreditations', async ({ page }) => {
    // 2013 courses have no levels: a linked level is dropped.
    await page.goto('/?acc=2013&level=2');
    await expect(page.getByText(COURSE_COUNT)).toHaveText('1 course');

    // A master's program from before the picker opens its accreditation.
    await page.goto('/?cycle=master&prog=KN13_1');
    await expect(page).toHaveURL(MASTER_2013_PARAM);
    await expect(page.getByText(COURSE_COUNT)).toHaveText('1 course');
  });
});
