import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createClient } from '@libsql/client';
import { setupTestDb } from '../helpers/db';
import { seedCatalog } from '../helpers/seed-catalog';
import catalogFixture from '../fixtures/catalog.json';
import { getBreadcrumbCategory } from '@/lib/category-rules';
import { CATEGORY_COVERS, COLLECTION_CATEGORIES } from '@/lib/constants';

let artService: typeof import('@/lib/art-service');

beforeAll(async () => {
  await setupTestDb();

  const client = createClient({ url: process.env.TURSO_DATABASE_URL! });
  await seedCatalog(client, catalogFixture);
  client.close();

  artService = await import('@/lib/art-service');
});

describe('getPaintingsByCategory', () => {
  it('filters by medium (watercolors)', async () => {
    const { paintings, total } = await artService.getPaintingsByCategory('watercolors');

    expect(total).toBe(6);
    expect(paintings).toHaveLength(6);
    expect(paintings.every((p) => p.medium === 'Watercolor')).toBe(true);
  });

  it('filters by formatType (abstracts)', async () => {
    const { paintings, total } = await artService.getPaintingsByCategory('abstracts');

    expect(total).toBe(2);
    expect(paintings.every((p) => p.formatType === 'Abstract')).toBe(true);
  });

  it('filters by tag membership (sea-life)', async () => {
    const { paintings, total } = await artService.getPaintingsByCategory('sea-life');

    expect(total).toBe(8);
    expect(paintings).toHaveLength(8);
  });

  it('paginates results', async () => {
    const page1 = await artService.getPaintingsByCategory('watercolors', { page: 1, limit: 2 });
    const page2 = await artService.getPaintingsByCategory('watercolors', { page: 2, limit: 2 });

    expect(page1.total).toBe(6);
    expect(page1.paintings).toHaveLength(2);
    expect(page2.paintings).toHaveLength(2);
    expect(page1.paintings[0].slug).not.toBe(page2.paintings[0].slug);
  });

  it('returns an empty result for a category whose tags have no matches', async () => {
    const { paintings, total } = await artService.getPaintingsByCategory('mermaids-whimsy');

    expect(total).toBe(0);
    expect(paintings).toEqual([]);
  });

  it('returns an empty result for an unknown category slug', async () => {
    const { paintings, total } = await artService.getPaintingsByCategory('not-a-real-category');

    expect(total).toBe(0);
    expect(paintings).toEqual([]);
  });
});

describe('searchPaintings', () => {
  it('matches a substring of the title, case-insensitively', async () => {
    const { paintings, total } = await artService.searchPaintings('turtle');

    expect(total).toBe(3);
    expect(paintings.map((p) => p.slug).sort()).toEqual(
      ['deep-water-sea-turtle', 'matthews-turtle', 'soaring-sea-turtle'].sort(),
    );
  });

  it('combines a text query with a medium filter', async () => {
    const { paintings, total } = await artService.searchPaintings(
      'turtle',
      { medium: 'Acrylic on canvas' },
      {},
    );

    expect(total).toBe(1);
    expect(paintings[0].slug).toBe('matthews-turtle');
  });

  it('returns everything when the query is empty and no filters are set', async () => {
    const { total } = await artService.searchPaintings('');

    expect(total).toBe(20);
  });

  it('returns an empty result for a query with no matches', async () => {
    const { paintings, total } = await artService.searchPaintings('zzz-no-such-painting');

    expect(total).toBe(0);
    expect(paintings).toEqual([]);
  });
});

// BRP-12: filtering inside a category used to search the whole site.
describe('searchPaintings within a category', () => {
  const slugs = (result: { paintings: { slug: string }[] }) => result.paintings.map((p) => p.slug);

  it('leaves out a painting that matches the filter but not the category', async () => {
    // "Birds of Paradise" is a watercolor with no sea-life tag.
    const slug = 'birds-of-paradise';
    expect(slugs(await artService.getPaintingsByCategory('watercolors'))).toContain(slug);
    expect(slugs(await artService.getPaintingsByCategory('sea-life'))).not.toContain(slug);

    // Without the category (what the category page used to ask for) it comes back.
    const siteWide = await artService.searchPaintings('', { medium: 'Watercolor' });
    expect(siteWide.total).toBe(6);
    expect(slugs(siteWide)).toContain(slug);

    // No sea-life painting in the fixture is a watercolor.
    const inCategory = await artService.searchPaintings('', {
      medium: 'Watercolor',
      category: 'sea-life',
    });
    expect(inCategory).toEqual({ paintings: [], total: 0 });
  });

  it('keeps the paintings that match both the filter and the category', async () => {
    const siteWide = await artService.searchPaintings('', { medium: 'Acrylic on canvas' });
    const inCategory = await artService.searchPaintings('', {
      medium: 'Acrylic on canvas',
      category: 'sea-life',
    });

    expect(siteWide.total).toBe(7);
    expect(inCategory.total).toBe(4);
    expect(slugs(inCategory).sort()).toEqual([
      'a-colorful-crowd',
      'a-window-to-the-reef-1-triptych',
      'a-window-to-the-reef-2-triptych',
      'matthews-turtle',
    ]);
  });

  it('combines the category with a text query and a tag filter', async () => {
    const turtles = await artService.searchPaintings('turtle', { category: 'abstracts' });
    expect(slugs(turtles)).toEqual(['matthews-turtle']);

    const { tagsByCategory } = await artService.getFilterOptions();
    const beach = Object.values(tagsByCategory)
      .flat()
      .find((t) => t.name === 'Beach / shore')!;
    const beachPlants = await artService.searchPaintings('', {
      tagIds: [beach.id],
      category: 'flora',
    });
    expect(slugs(beachPlants)).toEqual(['beach-palms-2']);
  });

  it('matches getPaintingsByCategory when only the category is given', async () => {
    for (const { slug } of COLLECTION_CATEGORIES) {
      expect(await artService.searchPaintings('', { category: slug })).toEqual(
        await artService.getPaintingsByCategory(slug),
      );
    }
  });

  it('returns an empty result for an unknown category slug', async () => {
    expect(await artService.searchPaintings('', { category: 'not-a-real-category' })).toEqual({
      paintings: [],
      total: 0,
    });
  });
});

describe('getAllPaintings', () => {
  it('returns the full catalog with pagination', async () => {
    const { paintings, total } = await artService.getAllPaintings({ page: 1, limit: 5 });

    expect(total).toBe(20);
    expect(paintings).toHaveLength(5);
  });
});

describe('getPaintingBySlug', () => {
  it('returns the painting with its tags, grouped by category', async () => {
    const painting = await artService.getPaintingBySlug('matthews-turtle');

    expect(painting).not.toBeNull();
    expect(painting?.title).toBe("Matthew's Turtle");
    expect(painting?.tags.length).toBeGreaterThan(0);
    expect(painting?.tags[0]).toEqual({
      tagId: 2,
      tagName: 'Ocean / open water',
      categoryName: 'Scene / Setting',
    });
  });

  it('returns the measured size and year, null where the catalogue has none', async () => {
    expect(await artService.getPaintingBySlug('matthews-turtle')).toMatchObject({
      widthIn: 24,
      heightIn: 36,
      depthIn: null,
      yearCreated: '2024',
    });
    expect(await artService.getPaintingBySlug('a-birders-dream')).toMatchObject({
      widthIn: null,
      heightIn: null,
      yearCreated: null,
    });
  });

  it('gets a breadcrumb category whose page lists it, or none if no page does', async () => {
    const members = new Map<string, Set<string>>();
    for (const { slug } of COLLECTION_CATEGORIES) {
      const { paintings } = await artService.getPaintingsByCategory(slug, { limit: 100 });
      members.set(slug, new Set(paintings.map((p) => p.slug)));
    }

    const { paintings } = await artService.getAllPaintings({ limit: 100 });
    for (const { slug } of paintings) {
      const painting = await artService.getPaintingBySlug(slug);
      const category = getBreadcrumbCategory(painting!);
      if (category) expect(members.get(category.slug), slug).toContain(slug);
      else
        expect(
          [...members.values()].some((m) => m.has(slug)),
          slug,
        ).toBe(false);
    }
  });

  it('returns null for a slug that does not exist', async () => {
    const painting = await artService.getPaintingBySlug('no-such-slug');

    expect(painting).toBeNull();
  });
});

describe('getFilterOptions', () => {
  it('returns the distinct mediums and tags grouped by category', async () => {
    const { mediums, tagsByCategory } = await artService.getFilterOptions();

    expect(mediums).toEqual(
      expect.arrayContaining(['Acrylic on canvas', 'Mixed media', 'Oil on canvas', 'Watercolor']),
    );
    expect(Object.keys(tagsByCategory).length).toBeGreaterThan(0);
  });

  it('offers only options that have a painting in the given category', async () => {
    const { mediums, tagsByCategory } = await artService.getFilterOptions('sea-life');

    expect(mediums).toEqual(['Acrylic on canvas', 'Mixed media']);

    const offered = Object.values(tagsByCategory).flat();
    expect(offered.map((t) => t.name)).toContain('Sea turtles');
    expect(offered.map((t) => t.name)).not.toContain('Palm trees');
    for (const tag of offered) {
      const { total } = await artService.searchPaintings('', {
        tagIds: [tag.id],
        category: 'sea-life',
      });
      expect(total, tag.name).toBeGreaterThan(0);
    }
  });

  it('never offers the internal "Products Available" tags, but still filters by one', async () => {
    const client = createClient({ url: process.env.TURSO_DATABASE_URL! });
    try {
      await client.batch(
        [
          "INSERT INTO tag_categories (id, name, sort_order) VALUES (9001, 'Products Available', 99)",
          "INSERT INTO tags (id, category_id, name, sort_order) VALUES (9001, 9001, 'Tote bags', 0)",
          `INSERT INTO painting_tags (painting_id, tag_id)
           SELECT id, 9001 FROM paintings WHERE slug = 'matthews-turtle'`,
        ],
        'write',
      );

      for (const category of [undefined, 'sea-life']) {
        const { tagsByCategory } = await artService.getFilterOptions(category);
        expect(Object.keys(tagsByCategory)).toContain('Sea Life - Animals');
        expect(Object.keys(tagsByCategory)).not.toContain('Products Available');
      }

      const { paintings } = await artService.searchPaintings('', { tagIds: [9001] });
      expect(paintings.map((p) => p.slug)).toEqual(['matthews-turtle']);
    } finally {
      await client.batch(
        [
          'DELETE FROM painting_tags WHERE tag_id = 9001',
          'DELETE FROM tags WHERE id = 9001',
          'DELETE FROM tag_categories WHERE id = 9001',
        ],
        'write',
      );
      client.close();
    }
  });

  it('offers nothing for a category with no paintings', async () => {
    expect(await artService.getFilterOptions('mermaids-whimsy')).toEqual({
      mediums: [],
      tagsByCategory: {},
    });
  });
});

describe('getCategoryCards', () => {
  it('returns one card per collection category with a painting count', async () => {
    const cards = await artService.getCategoryCards();

    const watercolors = cards.find((c) => c.slug === 'watercolors');
    expect(watercolors?.count).toBe(6);
  });

  it('agrees with getPaintingsByCategory on every count, and on the cover when none is chosen', async () => {
    const expected = [];
    for (const { label, slug } of COLLECTION_CATEGORIES) {
      const { total, paintings } = await artService.getPaintingsByCategory(slug, { limit: 1 });
      const chosen = await artService.getPaintingBySlug(CATEGORY_COVERS[slug]!);
      const thumbPath = (chosen ?? paintings[0])?.thumbPath ?? null;
      expected.push({ label, slug, count: total, thumbPath });
    }

    expect(await artService.getCategoryCards()).toEqual(expected);
  });

  // The fixture holds only one of the chosen paintings (sea life's, which is also
  // first by title), so these tests give and take away a cover slug by renaming.
  async function withSlug(from: string, to: string, check: () => Promise<void>) {
    const client = createClient({ url: process.env.TURSO_DATABASE_URL! });
    const rename = (a: string, b: string) =>
      client.execute({ sql: 'UPDATE paintings SET slug = ? WHERE slug = ?', args: [b, a] });
    try {
      await rename(from, to);
      await check();
    } finally {
      await rename(to, from);
      client.close();
    }
  }

  const coverOf = async (slug: string) =>
    (await artService.getCategoryCards()).find((c) => c.slug === slug)?.thumbPath;

  it('uses the chosen cover painting when it is in the database', async () => {
    const { paintings } = await artService.getPaintingsByCategory('watercolors');
    const [first, second] = paintings;
    expect(second.thumbPath).not.toBe(first.thumbPath);
    expect(await coverOf('watercolors')).toBe(first.thumbPath);

    await withSlug(second.slug, CATEGORY_COVERS.watercolors!, async () => {
      expect(await coverOf('watercolors')).toBe(second.thumbPath);
    });
  });

  it('falls back to the first painting by title when the chosen one is missing', async () => {
    const { paintings } = await artService.getPaintingsByCategory('sea-life', { limit: 1 });

    await withSlug(CATEGORY_COVERS['sea-life']!, 'renamed-for-test', async () => {
      expect(await coverOf('sea-life')).toBe(paintings[0].thumbPath);
    });
  });

  it('takes a handful of queries, not several per category', async () => {
    const { db } = await import('@/db');
    const execute = vi.spyOn(db.$client, 'execute');
    try {
      await artService.getCategoryCards();
      expect(execute.mock.calls.length).toBeGreaterThan(0);
      expect(execute.mock.calls.length).toBeLessThanOrEqual(4);
    } finally {
      execute.mockRestore();
    }
  });
});

describe('getRelatedPaintings', () => {
  it('returns paintings sharing tags, excluding the source painting', async () => {
    const source = await artService.getPaintingBySlug('matthews-turtle');
    expect(source).not.toBeNull();

    const related = await artService.getRelatedPaintings(source!.id);

    expect(related.every((p) => p.id !== source!.id)).toBe(true);
  });

  it('ranks by shared subject tags, best first, ties by title', async () => {
    const source = await artService.getPaintingBySlug('matthews-turtle');
    const related = await artService.getRelatedPaintings(source!.id);

    // Its counted tags: Underwater, Ocean / open water, Sea turtles.
    expect(related.map((p) => p.slug)).toEqual([
      'a-colorful-crowd', // 3 shared
      'a-window-to-the-reef-2-triptych', // 3
      'deep-water-sea-turtle', // 3
      'a-window-to-the-reef-1-triptych', // 2
      'sccf-sea-water-abstract-2', // 2
      'soaring-sea-turtle', // 2
    ]);
    expect((await artService.getRelatedPaintings(source!.id, 2)).map((p) => p.slug)).toEqual([
      'a-colorful-crowd',
      'a-window-to-the-reef-2-triptych',
    ]);
  });

  it('does not count product or colour tags', async () => {
    const client = createClient({ url: process.env.TURSO_DATABASE_URL! });
    try {
      // Paper print and Canvas print: with Matthew's Turtle's two colour tags that
      // makes four in common, more than any painting shares by subject.
      await client.execute(`INSERT INTO painting_tags (painting_id, tag_id)
        SELECT p.id, t.id FROM paintings p, tags t
        WHERE p.slug = 'a-vision-of-paradise' AND t.name IN ('Paper print', 'Canvas print')`);
      const source = await artService.getPaintingBySlug('matthews-turtle');
      const related = await artService.getRelatedPaintings(source!.id, 20);
      expect(related.map((p) => p.slug)).not.toContain('a-vision-of-paradise');
      expect(related[0].slug).toBe('a-colorful-crowd');
    } finally {
      await client.execute(`DELETE FROM painting_tags
        WHERE painting_id = (SELECT id FROM paintings WHERE slug = 'a-vision-of-paradise')
        AND tag_id IN (SELECT id FROM tags WHERE name IN ('Paper print', 'Canvas print'))`);
      client.close();
    }
  });

  it('returns an empty array for a painting with no tags', async () => {
    const related = await artService.getRelatedPaintings(-1);

    expect(related).toEqual([]);
  });
});
