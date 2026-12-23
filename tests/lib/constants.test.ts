import { beforeAll, describe, expect, it } from 'vitest';
import { createClient } from '@libsql/client';
import { setupTestDb } from '../helpers/db';
import { CATEGORY_TAG_MAP } from '@/lib/constants';

/**
 * Frozen, deliberately-reviewed lists of every tag name and tag category name
 * CATEGORY_TAG_MAP is allowed to reference. They are NOT derived from
 * CATEGORY_TAG_MAP itself: they are an independent snapshot of names
 * confirmed against the gallery's catalogue database (the reviewed copy of
 * 2026-10-20, after the tag spelling fixes of 2026-12-23). Deriving the seed
 * set from the map would make this test circular. Growing these lists is a
 * deliberate edit that follows the same verify-against-the-catalogue
 * discipline that caught the original fused `'LillyOther plants'` tag.
 */
const KNOWN_GOOD_TAG_NAMES = [
  // beach-coastal
  'Beach / shore',
  'Ocean / open water',
  'Sunset / sunrise',
  'Dock / harbor',
  'Boats',
  'Sailboat',
  'Fish houses / docks',
  'Sanibel Causeway',
  // birds-wildlife exclusions (whimsy and coastal objects that live under "Wildlife / Other")
  'Mermaids',
  'Lighthouses',
  'Beach umbrellas / chairs',
  'Dragon',
  'Chapel by the Sea',
  'Church',
  'Truck',
  'Bikes',
  // florals exclusion
  'Palm trees',
  // a few members of the category-driven rules, so the gathering test has rows
  'Sea turtles',
  'Lionfish',
  'Shells',
  'Flamingos',
  'Blue Heron',
  'Dogs',
  'Lily',
  'Other plants',
  'Tropical flowers',
];

const KNOWN_GOOD_TAG_CATEGORIES = [
  'Scene / Setting',
  'Birds',
  'Sea Life - Animals',
  'Sea Life - Fish',
  'Sea Life - Elements',
  'Flora',
  'Wildlife / Other',
  'Color Palette',
  'Products Available',
];

/** Which known-good tag sits in which tag category, as in the catalogue. */
const TAG_CATEGORY_OF: Record<string, string> = {
  'Beach / shore': 'Scene / Setting',
  'Ocean / open water': 'Scene / Setting',
  'Sunset / sunrise': 'Scene / Setting',
  'Dock / harbor': 'Scene / Setting',
  'Sea turtles': 'Sea Life - Animals',
  Lionfish: 'Sea Life - Fish',
  Shells: 'Sea Life - Elements',
  Flamingos: 'Birds',
  'Blue Heron': 'Birds',
  Lily: 'Flora',
  'Other plants': 'Flora',
  'Tropical flowers': 'Flora',
  'Palm trees': 'Flora',
};

describe('CATEGORY_TAG_MAP integrity', () => {
  beforeAll(async () => {
    await setupTestDb();

    const client = createClient({ url: process.env.TURSO_DATABASE_URL! });
    const categoryIds = new Map<string, number>();
    for (const [i, name] of KNOWN_GOOD_TAG_CATEGORIES.entries()) {
      await client.execute({
        sql: 'INSERT INTO tag_categories (id, name, sort_order) VALUES (?, ?, ?)',
        args: [i + 1, name, i],
      });
      categoryIds.set(name, i + 1);
    }

    let id = 1;
    for (const name of KNOWN_GOOD_TAG_NAMES) {
      const category = TAG_CATEGORY_OF[name] ?? 'Wildlife / Other';
      await client.execute({
        sql: 'INSERT INTO tags (id, category_id, name, sort_order) VALUES (?, ?, ?, ?)',
        args: [id++, categoryIds.get(category)!, name, 0],
      });
    }
    client.close();
  });

  it('every tag name CATEGORY_TAG_MAP references exists in the known-good tags table', async () => {
    const client = createClient({ url: process.env.TURSO_DATABASE_URL! });
    const rows = await client.execute('SELECT name FROM tags');
    client.close();
    const existingNames = new Set(rows.rows.map((r) => r.name as string));

    for (const [slug, mapping] of Object.entries(CATEGORY_TAG_MAP)) {
      for (const tagName of [...(mapping.tags ?? []), ...(mapping.excludeTags ?? [])]) {
        expect(
          existingNames.has(tagName),
          `category "${slug}" references tag "${tagName}", which is not in the reviewed known-good list -- verify it against the catalogue database before adding it here`,
        ).toBe(true);
      }
    }
  });

  it('every tag category CATEGORY_TAG_MAP references is a real tag category', () => {
    for (const [slug, mapping] of Object.entries(CATEGORY_TAG_MAP)) {
      for (const name of mapping.tagCategories ?? []) {
        expect(
          KNOWN_GOOD_TAG_CATEGORIES.includes(name),
          `category "${slug}" references tag category "${name}", which does not exist in the catalogue`,
        ).toBe(true);
      }
    }
  });

  it('sea life, birds and wildlife, and florals follow whole tag categories, so new tags count automatically', () => {
    expect(CATEGORY_TAG_MAP['sea-life'].tagCategories).toEqual([
      'Sea Life - Animals',
      'Sea Life - Fish',
      'Sea Life - Elements',
    ]);
    expect(CATEGORY_TAG_MAP['birds-wildlife'].tagCategories).toEqual(['Birds', 'Wildlife / Other']);
    expect(CATEGORY_TAG_MAP.florals.tagCategories).toEqual(['Flora']);
    expect(CATEGORY_TAG_MAP.florals.excludeTags).toEqual(['Palm trees']);
    expect(CATEGORY_TAG_MAP.florals.tags).toBeUndefined();
  });

  it('a rule gathers its named tags plus whole categories and drops its exclusions', async () => {
    const { getTagIdsForRule } = await import('@/lib/art-service');
    const client = createClient({ url: process.env.TURSO_DATABASE_URL! });
    const byName = new Map(
      (await client.execute('SELECT id, name FROM tags')).rows.map((r) => [
        r.name as string,
        Number(r.id),
      ]),
    );
    client.close();

    const florals = (await getTagIdsForRule(CATEGORY_TAG_MAP.florals)).sort((a, b) => a - b);
    expect(florals).toEqual(
      [byName.get('Lily')!, byName.get('Other plants')!, byName.get('Tropical flowers')!].sort(
        (a, b) => a - b,
      ),
    );
    expect(florals).not.toContain(byName.get('Palm trees'));

    const birds = await getTagIdsForRule(CATEGORY_TAG_MAP['birds-wildlife']);
    expect(birds).toContain(byName.get('Blue Heron'));
    expect(birds).toContain(byName.get('Dogs'));
    expect(birds).not.toContain(byName.get('Mermaids'));
    expect(birds).not.toContain(byName.get('Boats'));

    const whimsy = await getTagIdsForRule(CATEGORY_TAG_MAP['mermaids-whimsy']);
    expect(whimsy.sort((a, b) => a - b)).toEqual(
      [
        byName.get('Mermaids')!,
        byName.get('Beach umbrellas / chairs')!,
        byName.get('Lighthouses')!,
        byName.get('Dragon')!,
      ].sort((a, b) => a - b),
    );
  });
});
