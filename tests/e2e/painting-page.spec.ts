import { test, expect } from '@playwright/test';

/**
 * Painting detail page render (Spec §4.4, Architecture §5.3). Both
 * paintings are real rows in the seeded fixture (tests/fixtures/catalog.json):
 *
 * - `matthews-turtle` ("Matthew's Turtle") has `availability: "Sold - prints
 *   available"`, which `getAvailabilityDisplay` (src/lib/availability.ts)
 *   shows as "Sold · prints available", with the commission link.
 * - `a-birders-dream` ("A Birder's Dream") has `availability: null` —
 *   `getAvailabilityDisplay` returns `null`, so the whole "Availability" `dt`
 *   is omitted entirely (Architecture §5.3: unknown availability shows no
 *   claim at all, not a fabricated default).
 */

test.describe('painting detail page render', () => {
  test('renders title and the availability for a known seeded painting', async ({ page }) => {
    await page.goto('/collection/painting/matthews-turtle');
    await expect(page.getByRole('heading', { name: "Matthew's Turtle" })).toBeVisible();
    await expect(page.getByText('Sold · prints available', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Commission a similar piece' })).toBeVisible();
    // Also confirms medium/tags render without crashing.
    await expect(page.getByText('Acrylic on canvas').first()).toBeVisible();
  });

  test('a painting with no availability data shows no availability claim', async ({ page }) => {
    await page.goto('/collection/painting/a-birders-dream');
    await expect(page.getByRole('heading', { name: "A Birder's Dream" })).toBeVisible();
    await expect(page.getByText('Availability')).not.toBeVisible();
  });
});
