import { test, expect } from '@playwright/test';

/**
 * Basic accessibility checks using only what Playwright provides. This is not a full
 * audit: a real axe-core scan (contrast, ARIA validity, labels) needs a new
 * dependency, which the dependency freeze does not allow without a DECISIONS entry.
 */

const PAGES = [
  '/collection',
  '/collection/sea-life',
  '/collection/painting/matthews-turtle',
  '/story',
  '/murals',
  '/murals/trail',
  '/contact',
  '/custom',
  '/press',
  '/visit',
];

// An accessible name that is empty or only whitespace.
const BLANK = /^\s*$/;

test.describe('accessibility basics', () => {
  for (const path of PAGES) {
    test(`${path}: one h1, a main landmark, named controls, alt on images`, async ({ page }) => {
      // networkidle: the "none of these" checks below would pass vacuously on a
      // page whose client components have not rendered yet.
      await page.goto(path, { waitUntil: 'networkidle' });

      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.getByRole('main')).toHaveCount(1);
      await expect(page.getByRole('link', { name: BLANK })).toHaveCount(0);
      await expect(page.getByRole('button', { name: BLANK })).toHaveCount(0);
      await expect(page.locator('img:not([alt])')).toHaveCount(0);
    });
  }
});
