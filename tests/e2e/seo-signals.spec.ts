import { test, expect } from '@playwright/test';

/**
 * BRP-39, as the built site serves it: each page names its official address,
 * and a host that is not the official one (here localhost) is kept out of
 * search results.
 */

const OFFICIAL = 'https://www.byrachelpierce.com';

// The larger catalogue (playwright.config.ts), where the lists do have a page 2.
const LARGE = 'http://localhost:3101';

const PAGES = [
  // Next writes the bare site address without its trailing slash.
  { visit: '/', official: '' },
  {
    visit: `${LARGE}/collection?view=all&page=2&tags=1`,
    official: '/collection?view=all&page=2',
  },
  { visit: `${LARGE}/collection/sea-life?page=2&q=a`, official: '/collection/sea-life?page=2' },
  {
    visit: '/collection/painting/matthews-turtle',
    official: '/collection/painting/matthews-turtle',
  },
  { visit: '/story', official: '/story' },
];

for (const { visit, official } of PAGES) {
  test(`${visit} names its official address`, async ({ page }) => {
    const response = await page.goto(visit);
    expect(response?.status()).toBe(200);
    expect(response?.headers()['x-robots-tag']).toContain('noindex');

    const content = (property: string) => page.locator(`meta[property="${property}"]`);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `${OFFICIAL}${official}`,
    );
    await expect(content('og:url')).toHaveAttribute('content', `${OFFICIAL}${official}`);
    await expect(content('og:site_name')).toHaveAttribute('content', 'by Rachel Pierce');
    await expect(content('og:locale')).toHaveAttribute('content', 'en_US');
    await expect(content('og:image')).toHaveAttribute(
      'content',
      visit.includes('/painting/') ? /\/web\// : /\/opengraph-image/,
    );
  });
}
