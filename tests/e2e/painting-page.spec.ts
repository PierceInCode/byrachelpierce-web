import { test, expect, type Page } from '@playwright/test';
import { SHOP_URL } from '../../src/lib/constants';

/**
 * The painting page (Architecture §5.3, Jira BRP-30). The paintings are rows in
 * the seeded fixture (tests/fixtures/catalog.json):
 *
 * - `matthews-turtle` has inches, a year, product tags and `availability: "Sold -
 *   prints available"`.
 * - `a-colorful-crowd` has `availability: "Available - original for sale"`.
 * - `deep-water-sea-turtle` has `availability: "Sold - no prints"` and a size range
 *   but no inches.
 * - `a-birders-dream` has none of them, so the page must say nothing about size,
 *   year or availability and offer no button.
 */

const row = (page: Page, name: string) =>
  page.locator('.painting-facts > div').filter({ has: page.getByText(name, { exact: true }) });

/** The one button, which leads to the online shop in a new tab. */
async function expectShopLink(page: Page, name: RegExp) {
  const shop = page.locator('.painting-action');
  await expect(shop).toHaveCount(1);
  await expect(shop).toHaveAccessibleName(name);
  await expect(shop).toHaveAttribute('href', SHOP_URL);
  await expect(shop).toHaveAttribute('target', '_blank');
  await expect(shop).toHaveAttribute('rel', /\bnoopener\b/);
}

test.describe('a painting the catalogue knows well', () => {
  test.beforeEach(({ page }) => page.goto('/collection/painting/matthews-turtle'));

  test('shows its facts, its next step and what it is available as', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1, name: "Matthew's Turtle" })).toBeVisible();
    await expect(row(page, 'Medium').getByRole('definition')).toHaveText('Acrylic on canvas');
    // Exact inches only: the fixture row also has a size range.
    await expect(row(page, 'Size').getByRole('definition')).toHaveText('24 × 36 in');
    await expect(row(page, 'Year').getByRole('definition')).toHaveText('2024');
    await expect(row(page, 'Availability').getByRole('definition')).toHaveText(
      'Sold · prints available',
    );
    await expectShopLink(page, /^Shop prints/);
    await expect(page.getByText('Available as paper print and canvas print.')).toBeVisible();
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      'content',
      `"Matthew's Turtle" — Acrylic on canvas, 24 × 36 in, 2024. By Rachel Pierce. Sold · prints available.`,
    );
  });

  test('groups its tags, and a tag opens the collection filtered by it', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Sea Life - Animals' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Products Available' })).toHaveCount(0);

    const tag = page.getByRole('link', { name: 'Sea turtles', exact: true });
    await expect(tag).toHaveAttribute('href', '/collection?tags=21');
    await tag.click();
    await expect(page).toHaveURL(/\/collection\?tags=21$/);
    // Only the paintings with that tag, and a pill that says so.
    await expect(page.getByTestId('artwork-card')).toHaveCount(5);
    await expect(page.getByRole('link', { name: "Matthew's Turtle" })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove filter: Sea turtles' })).toBeVisible();
  });

  test('has a breadcrumb through its category, and related paintings', async ({ page }) => {
    const breadcrumb = page.getByRole('navigation', { name: 'Breadcrumb' });
    // One beach tag and one sea-life tag: in a tie the subject beats the setting.
    await expect(breadcrumb.getByRole('link', { name: 'Sea Life' })).toHaveAttribute(
      'href',
      '/collection/sea-life',
    );
    await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText("Matthew's Turtle");

    await expect(page.getByRole('heading', { level: 2, name: 'More like this' })).toBeVisible();
    await expect(page.getByTestId('artwork-card')).toHaveCount(6);
    await expect(page.getByTestId('artwork-title').first()).toHaveText('A Colorful Crowd');
  });

  test('describes itself to search engines', async ({ page }) => {
    const script = page.locator('script[type="application/ld+json"]');
    await expect(script).toHaveCount(1);
    const graph: Record<string, unknown>[] = JSON.parse((await script.textContent())!)['@graph'];
    const artwork = graph.find((node) => node['@type'] === 'VisualArtwork');
    expect(artwork).toMatchObject({
      name: "Matthew's Turtle",
      url: 'https://www.byrachelpierce.com/collection/painting/matthews-turtle',
      width: { value: 24 },
      height: { value: 36 },
    });
    expect(artwork).not.toHaveProperty('offers');
    expect(graph.map((node) => node['@type'])).toContain('BreadcrumbList');
  });

  test('is shown whole, above the details on a phone and beside them at 1280px', async ({
    page,
  }) => {
    const image = page.getByRole('img', { name: "Matthew's Turtle", exact: true });
    const boxes = async () => ({
      image: (await image.boundingBox())!,
      details: (await page.locator('.painting-details').boundingBox())!,
    });

    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const { image: img, details } = await boxes();
      expect(img.width / img.height, `shape at ${width}px`).toBeCloseTo(5323 / 2639, 1);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `sideways scroll at ${width}px`).toBeLessThanOrEqual(0);

      if (width < 1024) {
        expect(details.y).toBeGreaterThanOrEqual(img.y + img.height);
      } else {
        expect(details.x).toBeGreaterThanOrEqual(img.x + img.width);
        expect(details.y).toBeLessThan(img.y + img.height);
        expect(img.width / width).toBeGreaterThan(0.5);
      }
    }
  });
});

test('the breadcrumb names the best-fitting category', async ({ page }) => {
  // One beach tag, four sea-life tags.
  await page.goto('/collection/painting/a-colorful-crowd');
  await expect(
    page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Sea Life' }),
  ).toHaveAttribute('href', '/collection/sea-life');
});

test('an available original links to the shop, in a new tab', async ({ page }) => {
  await page.goto('/collection/painting/a-colorful-crowd');
  await expect(row(page, 'Availability').getByRole('definition')).toHaveText('Original available');
  await expectShopLink(page, /^Shop online/);
});

test('a sold painting with no prints has no button, and its size range is not shown', async ({
  page,
}) => {
  await page.goto('/collection/painting/deep-water-sea-turtle');
  await expect(row(page, 'Availability').getByRole('definition')).toHaveText('Sold');
  await expect(page.locator('.painting-action')).toHaveCount(0);
  await expect(row(page, 'Size')).toHaveCount(0);
  await expect(page.locator('.painting-details')).not.toContainText('Large');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    '"Deep Water Sea Turtle" — Mixed media. By Rachel Pierce. Sold.',
  );
});

test('a tall painting fits a desktop window whole, and fills the width of a phone', async ({
  page,
}) => {
  const image = page.getByRole('img', { name: 'A Window To The Reef 1 (Triptych)', exact: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/collection/painting/a-window-to-the-reef-1-triptych');
  const desktop = (await image.boundingBox())!;
  expect(desktop.y + desktop.height).toBeLessThanOrEqual(800);
  await expect(image).toHaveCSS('object-fit', 'contain'); // smaller, not cropped

  await page.setViewportSize({ width: 390, height: 844 });
  const phone = (await image.boundingBox())!;
  expect(phone.width).toBe(358);
  expect(phone.width / phone.height).toBeCloseTo(3697 / 7481, 2);
});

test('a painting the catalogue is silent about makes no claims', async ({ page }) => {
  await page.goto('/collection/painting/a-birders-dream');
  await expect(page.getByRole('heading', { level: 1, name: "A Birder's Dream" })).toBeVisible();
  await expect(row(page, 'Medium')).toBeVisible();
  for (const name of ['Size', 'Year', 'Availability']) {
    await expect(row(page, name), name).toHaveCount(0);
  }
  await expect(page.locator('.painting-details [data-availability]')).toHaveCount(0);
  await expect(page.locator('.painting-action')).toHaveCount(0);
  await expect(page.getByText(/^Available as/)).toHaveCount(0);
});
