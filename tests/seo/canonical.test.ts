import { beforeAll, describe, expect, it } from 'vitest';
import type { Metadata } from 'next';
import { createClient } from '@libsql/client';
import { setupTestDb } from '../helpers/db';
import { seedCatalog } from '../helpers/seed-catalog';
import catalogFixture from '../fixtures/catalog.json';

/** BRP-39: every public page names its one official address. */

beforeAll(async () => {
  await setupTestDb();
  const client = createClient({ url: process.env.TURSO_DATABASE_URL! });
  await seedCatalog(client, catalogFixture);
  client.close();
});

function expectOfficialAddress(metadata: Metadata, path: string) {
  expect(metadata.alternates?.canonical).toBe(path);
  expect(metadata.openGraph?.url).toBe(path);
  expect(metadata.openGraph?.siteName).toBe('by Rachel Pierce');
}

describe('official page addresses', () => {
  it.each([
    ['/', () => import('@/app/page')],
    ['/contact', () => import('@/app/(site)/contact/page')],
    ['/custom', () => import('@/app/(site)/custom/page')],
    ['/murals', () => import('@/app/(site)/murals/page')],
    ['/murals/trail', () => import('@/app/(site)/murals/trail/page')],
    ['/press', () => import('@/app/(site)/press/page')],
    ['/story', () => import('@/app/(site)/story/page')],
    ['/visit', () => import('@/app/(site)/visit/page')],
  ] as [string, () => Promise<{ metadata: Metadata }>][])('%s', async (path, load) => {
    expectOfficialAddress((await load()).metadata, path);
  });

  it('/collection keeps the view and page, not the filters', async () => {
    const { generateMetadata } = await import('@/app/(site)/collection/page');
    const at = (sp: Record<string, string>) =>
      generateMetadata({ searchParams: Promise.resolve(sp) });

    expectOfficialAddress(await at({}), '/collection');
    expectOfficialAddress(await at({ tags: '7' }), '/collection');
    expectOfficialAddress(
      await at({ view: 'all', page: '2', tags: '7' }),
      '/collection?view=all&page=2',
    );
  });

  it('a category keeps the page, not the search', async () => {
    const { generateMetadata } = await import('@/app/(site)/collection/[category]/page');
    const metadata = await generateMetadata({
      params: Promise.resolve({ category: 'sea-life' }),
      searchParams: Promise.resolve({ page: '2', q: 'x' }),
    });
    expectOfficialAddress(metadata, '/collection/sea-life?page=2');
  });

  it('an unknown category is still a 404', async () => {
    const { generateMetadata } = await import('@/app/(site)/collection/[category]/page');
    await expect(
      generateMetadata({
        params: Promise.resolve({ category: 'no-such-category' }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toMatchObject({ digest: expect.stringContaining('404') });
  });

  it('a painting', async () => {
    const { generateMetadata } = await import('@/app/(site)/collection/painting/[slug]/page');
    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: 'matthews-turtle' }),
    });
    expectOfficialAddress(metadata, '/collection/painting/matthews-turtle');
    expect(metadata.openGraph?.images).toEqual([
      { url: expect.stringContaining('/web/'), alt: metadata.title },
    ]);
  });
});
