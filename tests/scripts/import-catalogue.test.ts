import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  blankToNull,
  buildCatalogue,
  countCatalogue,
  formatReport,
  starredMarker,
  loadCatalogue,
  readSource,
  type SourceData,
} from '../../scripts/import-catalogue';

/**
 * The import reads the gallery's catalogue database (art_admin.py's schema)
 * and writes the site's catalogue. These tests build a tiny source database
 * with that schema, run the pure steps on it, and load the result into a
 * fresh, migrated site database.
 */

const SOURCE_SCHEMA = `
CREATE TABLE paintings (
  id INTEGER PRIMARY KEY, title TEXT DEFAULT '', year_created TEXT DEFAULT '', medium TEXT DEFAULT '',
  format_type TEXT DEFAULT '', location TEXT DEFAULT '', physical_size TEXT DEFAULT '',
  availability TEXT DEFAULT '', series TEXT DEFAULT '', notes TEXT DEFAULT '', width_px INTEGER,
  height_px INTEGER, orientation TEXT DEFAULT '', web_image_path TEXT DEFAULT '', thumb_path TEXT DEFAULT '',
  created_at TEXT, updated_at TEXT, width_in REAL, height_in REAL, depth_in REAL);
CREATE TABLE tag_categories (id INTEGER PRIMARY KEY, name TEXT, sort_order INTEGER DEFAULT 0);
CREATE TABLE tags (id INTEGER PRIMARY KEY, category_id INTEGER, name TEXT, sort_order INTEGER DEFAULT 0);
CREATE TABLE painting_tags (painting_id INTEGER, tag_id INTEGER, source TEXT, confidence REAL, PRIMARY KEY (painting_id, tag_id));
INSERT INTO tag_categories VALUES (1, 'Birds', 0), (2, 'Color Palette', 1);
INSERT INTO tags VALUES (10, 1, 'Herons', 0), (11, 1, 'Blue Heron', 1), (20, 2, 'Cool tones', 0);
INSERT INTO paintings (id, title, year_created, medium, availability, width_px, height_px, orientation, web_image_path, thumb_path, width_in, height_in, depth_in) VALUES
  (1, 'Heron At Dawn', '2024', 'Watercolor', 'Sold - prints available', 3000, 2000, 'Landscape', 'web/heron-at-dawn-aaaaaaaa.jpg', 'thumbs/heron-at-dawn-aaaaaaaa.jpg', 24, 36, NULL),
  (2, '*DUPE*Heron At Dawn Watercolor', '', 'Watercolor', '', 3000, 2000, 'Landscape', 'web/heron-at-dawn-bbbbbbbb.jpg', 'thumbs/heron-at-dawn-bbbbbbbb.jpg', NULL, NULL, NULL),
  (3, 'Source Only', '', '', '', 100, 100, 'Square', '', '', NULL, NULL, NULL),
  (4, 'Odd Size', '2023', 'Acrylic on canvas', '', 3000, 3000, 'Square', 'web/odd-size-cccccccc.jpg', 'thumbs/odd-size-cccccccc.jpg', NULL, 30, 48),
  (5, 'Heron At Dawn', '', 'Oil on canvas', '', 2000, 3000, 'Portrait', 'web/heron-at-dawn-2-dddddddd.jpg', 'thumbs/heron-at-dawn-2-dddddddd.jpg', NULL, NULL, NULL);
INSERT INTO painting_tags VALUES (1, 10, 'ai', 1.0), (1, 11, 'human', 1.0), (2, 10, 'ai', 0.8), (4, 20, 'human', 1.0), (5, 11, 'human', 1.0);
`;

let source: SourceData;
let siteClient: Client;

beforeAll(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brp-import-'));
  const sourceClient = createClient({ url: `file:${join(dir, 'source.db')}` });
  for (const statement of SOURCE_SCHEMA.split(';')) {
    if (statement.trim()) await sourceClient.execute(statement);
  }
  source = await readSource(sourceClient);
  sourceClient.close();

  siteClient = createClient({ url: `file:${join(dir, 'site.db')}` });
  await migrate(drizzle({ client: siteClient }), { migrationsFolder: './drizzle' });
});

afterAll(() => {
  siteClient.close();
});

describe('helpers', () => {
  it('turns blank and whitespace-only text into null', () => {
    expect(blankToNull('')).toBeNull();
    expect(blankToNull('   ')).toBeNull();
    expect(blankToNull(null)).toBeNull();
    expect(blankToNull(' 2024 ')).toBe('2024');
  });

  it('reads a starred note at the front of a title, whatever its case or leading spaces', () => {
    expect(starredMarker('*DUPE*Something')).toBe('*DUPE*');
    expect(starredMarker('  *dupe* something')).toBe('*DUPE*');
    expect(starredMarker('*NEEDS ROTATED*Low Tide')).toBe('*NEEDS ROTATED*');
    expect(starredMarker('Something *DUPE*')).toBeNull();
    expect(starredMarker('Sea *Star*')).toBeNull();
    expect(starredMarker('** Untitled')).toBeNull();
  });
});

describe('buildCatalogue', () => {
  it('keeps real paintings, leaves out flagged and image-less rows, and reports them', () => {
    const { catalogue, report } = buildCatalogue(source, new Map());
    expect(catalogue.paintings.map((p) => p.sourceId)).toEqual([1, 4, 5]);
    expect(report.kept).toBe(3);
    expect(report.flagged).toEqual([
      { id: 2, title: '*DUPE*Heron At Dawn Watercolor', marker: '*DUPE*' },
    ]);
    expect(report.noImage).toEqual([{ id: 3, title: 'Source Only' }]);
  });

  it('leaves out every starred title, lists them by marker, and keeps an asterisk elsewhere', () => {
    const titled = (id: number, title: string) => ({ ...source.paintings[0], id, title });
    const starred: SourceData = {
      ...source,
      paintings: [
        titled(1, '*DUPE*Low Tide'),
        titled(2, '*NEEDS ROTATED*Egret'),
        titled(3, '*DELETE* Old Scan'),
        titled(4, 'Plain Heron'),
        titled(5, 'Sea *Star*'),
        titled(6, '*needs rotated* Pelican'),
      ],
    };
    const { catalogue, report } = buildCatalogue(starred, new Map());
    expect(catalogue.paintings.map((p) => p.title)).toEqual(['Plain Heron', 'Sea *Star*']);
    expect(formatReport(report, starred)).toContain(
      [
        'left out, flagged *DUPE*: 1',
        '  1  *DUPE*Low Tide',
        'left out, flagged *NEEDS ROTATED*: 2',
        '  2  *NEEDS ROTATED*Egret',
        '  6  *needs rotated* Pelican',
        'left out, flagged *DELETE*: 1',
        '  3  *DELETE* Old Scan',
      ].join('\n'),
    );
  });

  const names = (slug: string, hash: string) => ({
    slug,
    webImagePath: `web/${slug}-${hash}.jpg`,
    thumbPath: `thumbs/${slug}-${hash}.jpg`,
  });

  it('takes addresses and image names from the titles, keeping each image hash', () => {
    const previous = new Map([
      [1, names('heron_at_dawn', 'aaaaaaaa')],
      [4, names('odd-size', 'cccccccc')],
    ]);
    const { catalogue, report } = buildCatalogue(source, previous);
    expect(catalogue.paintings.map((p) => [p.slug, p.webImagePath, p.thumbPath])).toEqual([
      [
        'heron-at-dawn-watercolor',
        'web/heron-at-dawn-watercolor-aaaaaaaa.jpg',
        'thumbs/heron-at-dawn-watercolor-aaaaaaaa.jpg',
      ],
      ['odd-size', 'web/odd-size-cccccccc.jpg', 'thumbs/odd-size-cccccccc.jpg'],
      [
        'heron-at-dawn-oil-on-canvas',
        'web/heron-at-dawn-oil-on-canvas-dddddddd.jpg',
        'thumbs/heron-at-dawn-oil-on-canvas-dddddddd.jpg',
      ],
    ]);
    expect(report.changedSlugs).toEqual([
      { id: 1, from: 'heron_at_dawn', to: 'heron-at-dawn-watercolor' },
    ]);
    expect(report.newSlugs.map((s) => s.id)).toEqual([5]);
    expect(report.imagesToRename).toBe(4);
    const text = formatReport(report, source);
    expect(text).toContain('addresses that change: 1');
    expect(text).toContain('image files to rename: 4');
  });

  it('plans each image rename from its last name, then its original name at the source', () => {
    const previous = new Map([[1, names('heron_at_dawn', 'aaaaaaaa')]]);
    const { imageRenames } = buildCatalogue(source, previous);
    expect(imageRenames[0]).toEqual({
      from: ['web/heron_at_dawn-aaaaaaaa.jpg', 'web/heron-at-dawn-aaaaaaaa.jpg'],
      to: 'web/heron-at-dawn-watercolor-aaaaaaaa.jpg',
    });
    // Painting 4 already has the right name everywhere, so it is not in the plan.
    expect(imageRenames.some((r) => r.to.includes('odd-size'))).toBe(false);
  });

  it('gives the same result when run again on its own output', () => {
    const first = buildCatalogue(source, new Map()).catalogue;
    const again = buildCatalogue(source, new Map(first.paintings.map((p) => [p.sourceId, p])));
    expect(again.catalogue).toEqual(first);
    expect(again.report.changedSlugs).toEqual([]);
    expect(again.report.imagesToRename).toBe(0);
  });

  it('carries the year and inch fields, turning blanks into null', () => {
    const { catalogue } = buildCatalogue(source, new Map());
    const first = catalogue.paintings[0];
    expect(first.yearCreated).toBe('2024');
    expect(first.widthIn).toBe(24);
    expect(first.heightIn).toBe(36);
    expect(first.depthIn).toBeNull();
    expect(first.availability).toBe('Sold - prints available');
    expect(catalogue.paintings[2].availability).toBeNull();
  });

  it('warns about a size with no width and about a title shared by two paintings, without changing them', () => {
    const { catalogue, report } = buildCatalogue(source, new Map());
    expect(report.warnings).toEqual([
      'painting 4 "Odd Size": size has no width (width blank, height 30, depth 48)',
      'title "Heron At Dawn" is used by paintings 1, 5',
    ]);
    expect(catalogue.paintings[1].widthIn).toBeNull();
    expect(catalogue.paintings[1].heightIn).toBe(30);
  });

  it('copies tags verbatim and keeps only the tag links of kept paintings', () => {
    const { catalogue } = buildCatalogue(source, new Map());
    expect(catalogue.tags.map((t) => t.name)).toEqual(['Herons', 'Blue Heron', 'Cool tones']);
    expect(catalogue.paintingTags).toEqual([
      { paintingId: 1, tagId: 10, source: 'ai', confidence: 1 },
      { paintingId: 1, tagId: 11, source: 'human', confidence: 1 },
      { paintingId: 4, tagId: 20, source: 'human', confidence: 1 },
      { paintingId: 5, tagId: 11, source: 'human', confidence: 1 },
    ]);
  });
});

describe('loadCatalogue', () => {
  it('replaces the catalogue tables with database id equal to source id, and a second load is the same', async () => {
    const { catalogue } = buildCatalogue(source, new Map());
    await loadCatalogue(siteClient, catalogue);
    await loadCatalogue(siteClient, catalogue);
    expect(await countCatalogue(siteClient)).toEqual({ paintings: 3, tags: 3, paintingTags: 4 });
    const row = (
      await siteClient.execute(
        "SELECT id, slug, year_created, width_in, height_in FROM paintings WHERE title = 'Heron At Dawn' AND medium = 'Watercolor'",
      )
    ).rows[0];
    expect(row).toMatchObject({
      id: 1,
      slug: 'heron-at-dawn-watercolor',
      year_created: '2024',
      width_in: 24,
      height_in: 36,
    });
  });

  it('rolls back and leaves the previous load in place when a row cannot be inserted', async () => {
    const { catalogue } = buildCatalogue(source, new Map());
    const broken = {
      ...catalogue,
      paintings: [...catalogue.paintings, { ...catalogue.paintings[0] }],
    };
    await expect(loadCatalogue(siteClient, broken)).rejects.toThrow();
    expect(await countCatalogue(siteClient)).toEqual({ paintings: 3, tags: 3, paintingTags: 4 });
  });
});
