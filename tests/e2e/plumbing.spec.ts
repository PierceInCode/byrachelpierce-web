import { test, expect } from '@playwright/test';

/**
 * Site plumbing (BRP-10): the 404 page, the share image, the web manifest and
 * the response headers, as the built site really serves them.
 */

test.describe('404 page', () => {
  // An address with no route, and two routes that call notFound().
  for (const path of [
    '/no-such-page',
    '/collection/no-such-category',
    '/collection/painting/no-such-painting',
  ]) {
    test(`${path} is a 404 with one title, no index and a way on`, async ({ page }) => {
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);

      await expect(page.locator('title')).toHaveCount(1);
      await expect(page).toHaveTitle('Page not found | by Rachel Pierce');
      const robots = await page
        .locator('meta[name="robots"]')
        .evaluateAll((tags) => tags.map((tag) => tag.getAttribute('content')));
      expect(robots.length).toBeGreaterThan(0);
      for (const content of robots) expect(content).toMatch(/^noindex/);

      // Next once left the chrome's stylesheet out of this page (see notice.css).
      await expect(page.locator('.site-header')).toHaveCSS('position', 'sticky');

      const main = page.getByRole('main');
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(main.getByRole('link', { name: 'Browse the collection' })).toHaveAttribute(
        'href',
        '/collection',
      );
      await expect(main.locator('a[href^="/collection/"]')).toHaveCount(8);
    });

    // No browser here: this is what a visitor without JavaScript, or a crawler, gets.
    test(`${path} is a whole page in the HTML the server sends`, async ({ request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(404);

      const html = await response.text();
      expect(html.match(/<html[^>]*>/)?.[0]).not.toContain('__next_error__');
      expect(html).toMatch(/<link[^>]*rel="stylesheet"/);

      const markup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
      expect(markup).toContain('<header');
      expect(markup).toContain('Browse the collection');
    });
  }
});

test.describe('share image', () => {
  test('/opengraph-image is a PNG', async ({ request }) => {
    const res = await request.get('/opengraph-image');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toBe('image/png');
  });

  test('is the default on a page without a picture of its own', async ({ page }) => {
    await page.goto('/collection');
    for (const tag of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
      await expect(page.locator(tag)).toHaveAttribute('content', /\/opengraph-image/);
    }
  });

  test('does not replace the painting on a painting page', async ({ page }) => {
    await page.goto('/collection/painting/matthews-turtle');
    for (const tag of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
      await expect(page.locator(tag)).toHaveAttribute('content', /\/web\//);
    }
  });
});

test('/manifest.webmanifest names the site', async ({ request }) => {
  const res = await request.get('/manifest.webmanifest');
  expect(res.status()).toBe(200);
  expect((await res.json()).name).toBe('Rachel Pierce Art Gallery');
});

test.describe('response headers', () => {
  test('a page carries nosniff', async ({ request }) => {
    const res = await request.get('/collection');
    expect(res.headers()['x-content-type-options']).toBe('nosniff');
  });

  test('a font is cached for good', async ({ request }) => {
    const res = await request.get('/fonts/boska-300.woff2');
    expect(res.status()).toBe(200);
    expect(res.headers()['cache-control']).toBe('public, max-age=31536000, immutable');
  });
});
