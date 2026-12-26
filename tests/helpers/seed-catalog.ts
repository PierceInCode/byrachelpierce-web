import type { Client } from '@libsql/client';

/**
 * Shape of tests/fixtures/catalog.json and scripts/art-data.json, as written
 * by scripts/import-catalogue.ts. The year and inch fields are optional so
 * older fixtures still load.
 */
export interface CatalogFixture {
  paintings: {
    sourceId: number;
    title: string;
    slug: string;
    medium: string | null;
    formatType: string | null;
    location: string | null;
    physicalSize: string | null;
    availability: string | null;
    series: string | null;
    notes: string | null;
    widthPx: number | null;
    heightPx: number | null;
    orientation: string | null;
    webImagePath: string;
    thumbPath: string;
    createdAt: string | null;
    updatedAt: string | null;
    yearCreated?: string | null;
    widthIn?: number | null;
    heightIn?: number | null;
    depthIn?: number | null;
  }[];
  tagCategories: { id: number; name: string; sort_order: number }[];
  tags: { id: number; category_id: number; name: string; sort_order: number }[];
  paintingTags: {
    paintingId: number;
    tagId: number;
    source: string | null;
    confidence: number | null;
  }[];
}

/**
 * The fixture several times over, for what twenty paintings cannot show: a
 * category longer than one page, every availability value, and one of the
 * gallery's internal "Products Available" tags on every painting. Copies reuse the original's image files.
 */
export function enlargeCatalog(data: CatalogFixture, copies: number): CatalogFixture {
  const availabilities = [
    'Available - original for sale',
    'Sold - prints available',
    'Sold - no prints',
    null,
  ];
  const productCategory = data.tagCategories.find((c) => c.name === 'Products Available');
  if (!productCategory) throw new Error('The fixture has no "Products Available" tag category');
  const productTag = {
    id: 9001,
    category_id: productCategory.id,
    name: 'Tote bags',
    sort_order: 99,
  };
  const numbers = Array.from({ length: copies }, (_, i) => i + 1);
  const copyId = (id: number, n: number) => id + n * 100_000;

  const paintings = numbers.flatMap((n) =>
    data.paintings.map((p, i) => ({
      ...p,
      sourceId: copyId(p.sourceId, n),
      title: `${p.title} ${n}`,
      slug: `${p.slug}-copy-${n}`,
      availability: availabilities[(i + n) % availabilities.length],
    })),
  );

  return {
    paintings,
    tagCategories: data.tagCategories,
    tags: [...data.tags, productTag],
    paintingTags: [
      ...numbers.flatMap((n) =>
        data.paintingTags.map((pt) => ({ ...pt, paintingId: copyId(pt.paintingId, n) })),
      ),
      ...paintings.map((p) => ({
        paintingId: p.sourceId,
        tagId: productTag.id,
        source: null,
        confidence: null,
      })),
    ],
  };
}

/**
 * Loads a CatalogFixture into an already-migrated libSQL client.
 * Shared by tests (per-test-file file DBs) and scripts/seed-ci.ts
 * (ci.db) so both build the same rows from the same fixture the same way.
 */
export async function seedCatalog(client: Client, data: CatalogFixture): Promise<void> {
  for (const tc of data.tagCategories) {
    await client.execute({
      sql: 'INSERT OR REPLACE INTO tag_categories (id, name, sort_order) VALUES (?, ?, ?)',
      args: [tc.id, tc.name, tc.sort_order],
    });
  }

  for (const t of data.tags) {
    await client.execute({
      sql: 'INSERT OR REPLACE INTO tags (id, category_id, name, sort_order) VALUES (?, ?, ?, ?)',
      args: [t.id, t.category_id, t.name, t.sort_order],
    });
  }

  const sourceIdToNewId = new Map<number, number>();

  for (const p of data.paintings) {
    const result = await client.execute({
      sql: `INSERT INTO paintings (title, slug, medium, format_type, location, physical_size,
            availability, series, notes, width_px, height_px, orientation,
            web_image_path, thumb_path, created_at, updated_at,
            year_created, width_in, height_in, depth_in)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        p.title,
        p.slug,
        p.medium,
        p.formatType,
        p.location,
        p.physicalSize,
        p.availability,
        p.series,
        p.notes,
        p.widthPx,
        p.heightPx,
        p.orientation,
        p.webImagePath,
        p.thumbPath,
        p.createdAt,
        p.updatedAt,
        p.yearCreated ?? null,
        p.widthIn ?? null,
        p.heightIn ?? null,
        p.depthIn ?? null,
      ],
    });
    sourceIdToNewId.set(p.sourceId, Number(result.lastInsertRowid));
  }

  for (const pt of data.paintingTags) {
    const newPaintingId = sourceIdToNewId.get(pt.paintingId);
    if (!newPaintingId) continue;
    await client.execute({
      sql: 'INSERT OR IGNORE INTO painting_tags (painting_id, tag_id, source, confidence) VALUES (?, ?, ?, ?)',
      args: [newPaintingId, pt.tagId, pt.source, pt.confidence],
    });
  }
}
