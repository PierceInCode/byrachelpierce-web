import { test, expect } from '@playwright/test';

/**
 * The collection with more paintings than fit on one page (Jira BRP-29).
 *
 * Runs against the second server in playwright.config.ts: the fixture four
 * times over (enlargeCatalog in tests/helpers/seed-catalog.ts), so sea-life has
 * 4 x 8 = 32 paintings on two pages, 16 of them acrylic. Painting pages are
 * prebuilt from the small fixture, so these tests stay on the lists.
 */
const LARGE = 'http://localhost:3101';
test.use({ baseURL: LARGE });

test.describe('a category longer than one page', () => {
  test('page 2 is a link, and following it shows other paintings', async ({ page }) => {
    await page.goto('/collection/sea-life');
    const titles = page.getByTestId('artwork-title');
    await expect(titles).toHaveCount(24);
    const firstPage = await titles.allTextContents();

    const pagination = page.getByRole('navigation', { name: 'Pagination' });
    const pageTwo = pagination.getByRole('link', { name: '2', exact: true });
    expect(await pageTwo.evaluate((el) => el.tagName)).toBe('A');
    await expect(pageTwo).toHaveAttribute('href', '/collection/sea-life?page=2');
    await expect(pagination.locator('a[rel="next"]')).toHaveAttribute('href', /page=2/);
    await expect(pagination.locator('[aria-current="page"]')).toHaveText('1');

    await pageTwo.click();
    await expect(page).toHaveURL(/\?page=2$/);
    await expect(titles).toHaveCount(8);
    for (const title of await titles.allTextContents()) expect(firstPage).not.toContain(title);
    await expect(pagination.locator('[aria-current="page"]')).toHaveText('2');
    await expect(pagination.locator('a[rel="prev"]')).toHaveAttribute(
      'href',
      '/collection/sea-life',
    );
  });

  test('page links keep the search', async ({ page }) => {
    await page.goto('/collection?q=a');
    await expect(
      page.getByRole('navigation', { name: 'Pagination' }).getByRole('link', { name: 'Next' }),
    ).toHaveAttribute('href', '/collection?q=a&page=2');
  });

  test('the internal "Products Available" tags are not offered, but a link by one still works', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/collection/sea-life');
    if (isMobile) await page.getByRole('button', { name: 'Filters' }).click();
    const filters = page.locator('aside.filter-sidebar');
    await expect(filters.getByText('Sea Life - Animals')).toBeVisible();
    await expect(filters.getByText('Products Available')).toHaveCount(0);
    await expect(filters.getByText('Tote bags')).toHaveCount(0);

    const response = await page.goto('/collection/sea-life?tags=9001');
    expect(response?.status()).toBe(200);
    await expect(page.getByText(/^32 paintings$/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove filter: Other filter' })).toBeVisible();
  });

  test('cards say what the catalogue says about availability, and nothing when it is silent', async ({
    page,
  }) => {
    await page.goto('/collection/sea-life');
    const labels = page.locator('[data-availability]');
    expect(new Set(await labels.allTextContents())).toEqual(
      new Set(['Original available', 'Sold · prints available', 'Sold']),
    );
    expect(await labels.count()).toBeLessThan(24);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('search and paging still work', async ({ page }) => {
    await page.goto('/collection/sea-life?medium=Acrylic+on+canvas');
    await page.getByRole('searchbox', { name: 'Search paintings' }).fill('turtle');
    await page.getByRole('searchbox', { name: 'Search paintings' }).press('Enter');
    await expect(page).toHaveURL(/q=turtle/);
    await expect(page).toHaveURL(/medium=Acrylic/);
    await expect(page.getByTestId('artwork-title').first()).toBeVisible();
    const titles = await page.getByTestId('artwork-title').allTextContents();
    expect(titles.length).toBeGreaterThan(0);
    for (const title of titles) expect(title).toMatch(/turtle/i);

    await page.goto('/collection/sea-life');
    await page.getByRole('link', { name: '2', exact: true }).click();
    await expect(page.getByTestId('artwork-card')).toHaveCount(8);
  });
});
