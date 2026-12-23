import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import nextConfig, { unknownCategoryRewrite } from '../../next.config';
import manifest from '@/app/manifest';
import { metadata as notFoundMetadata } from '@/app/not-found';
import { COLLECTION_CATEGORIES, GULF_HEX, PAPER_HEX } from '@/lib/constants';

/** Site plumbing (BRP-10): the 404 page, the web manifest and the response headers. */

afterEach(() => {
  vi.unstubAllEnvs();
});

async function headersFor(source: string): Promise<Record<string, string>> {
  const rules = await nextConfig.headers!();
  const rule = rules.find((r) => r.source === source);
  expect(rule, `no header rule for ${source}`).toBeDefined();
  return Object.fromEntries(rule!.headers.map((h) => [h.key, h.value]));
}

describe('404 page metadata', () => {
  it('has a title and stays out of search results', () => {
    expect(notFoundMetadata.title).toBe('Page not found');
    expect(notFoundMetadata.robots).toEqual({ index: false });
  });
});

describe('unknown category rewrite', () => {
  const pattern = unknownCategoryRewrite.source.replace('/collection/:category', '');
  const isRewritten = (segment: string) => new RegExp(`^${pattern}$`).test(segment);

  it('leaves every real category alone, with or without the .rsc suffix', () => {
    for (const { slug } of COLLECTION_CATEGORIES) {
      expect(isRewritten(slug), slug).toBe(false);
      expect(isRewritten(`${slug}.rsc`), `${slug}.rsc`).toBe(false);
    }
  });

  it('catches anything else, including a longer name that starts like a category', () => {
    for (const segment of ['no-such-category', 'sea-life-x', 'painting']) {
      expect(isRewritten(segment), segment).toBe(true);
    }
  });
});

describe('web manifest', () => {
  it('names the site and points at the existing icons', () => {
    vi.stubEnv('NEXT_PUBLIC_ART_BASE_URL', 'https://blob.example.invalid/art');
    expect(manifest()).toEqual({
      name: 'Rachel Pierce Art Gallery',
      short_name: 'Rachel Pierce',
      start_url: '/',
      display: 'standalone',
      background_color: GULF_HEX,
      theme_color: GULF_HEX,
      icons: [
        {
          src: 'https://blob.example.invalid/art/site/icon-192.png',
          sizes: '192x192',
          type: 'image/png',
        },
        {
          src: 'https://blob.example.invalid/art/site/apple-icon-180.png',
          sizes: '180x180',
          type: 'image/png',
        },
      ],
    });
  });

  it('uses the same colours as the CSS tokens', () => {
    const css = readFileSync('src/app/globals.css', 'utf8');
    expect(css).toContain(`--color-gulf: ${GULF_HEX};`);
    expect(css).toContain(`--color-paper: ${PAPER_HEX};`);
  });
});

describe('response headers', () => {
  it('sends the security headers on every route', async () => {
    expect(await headersFor('/:path*')).toMatchObject({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Frame-Options': 'DENY',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
  });

  it('lets browsers keep the fonts for a year', async () => {
    expect(await headersFor('/fonts/:path*')).toEqual({
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
  });

  it('reports on the content policy without enforcing it', async () => {
    vi.stubEnv('NEXT_PUBLIC_ART_BASE_URL', 'https://blob.example.invalid/art');
    const headers = await headersFor('/:path*');
    expect(headers).not.toHaveProperty('Content-Security-Policy');
    const policy = headers['Content-Security-Policy-Report-Only'];
    expect(policy).toContain(
      "img-src 'self' data: https://blob.example.invalid https://*.basemaps.cartocdn.com",
    );
    expect(policy).not.toContain('unsafe-eval');
  });
});
