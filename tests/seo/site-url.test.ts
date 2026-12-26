import { beforeAll, describe, expect, it } from 'vitest';
import { setupTestDb } from '../helpers/db';
import robots from '@/app/robots';
import { SITE_URL } from '@/lib/constants';

/**
 * BRP-38: https://www.byrachelpierce.com is the site's one official address.
 * Search engines already know the www form, so a change here would make the
 * site look like a different one.
 */

let sitemap: typeof import('@/app/sitemap').default;

beforeAll(async () => {
  await setupTestDb();
  sitemap = (await import('@/app/sitemap')).default;
});

describe('the official site address', () => {
  it('is the www form, with no trailing slash', () => {
    expect(SITE_URL).toBe('https://www.byrachelpierce.com');
  });

  it('is what robots.txt advertises', () => {
    expect(String(robots().sitemap).startsWith(`${SITE_URL}/`)).toBe(true);
  });

  it('is where the sitemap starts', async () => {
    const [first] = await sitemap();
    expect(first?.url.startsWith(SITE_URL)).toBe(true);
  });

  it('is the base for page metadata', async () => {
    const { metadata } = await import('@/app/layout');
    expect(String(metadata.metadataBase).startsWith(SITE_URL)).toBe(true);
  });
});
