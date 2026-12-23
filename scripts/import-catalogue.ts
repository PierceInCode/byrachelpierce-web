/**
 * import-catalogue — bring the owner's catalogue database into the site
 * (PLAN.md Phase 1, Jira BRP-14).
 *
 * The source of truth for paintings is `ArtDatabase/art_collection.db`, the
 * SQLite file the gallery edits with `art_admin.py`. This script reads it and
 * writes two things:
 *
 *   1. `scripts/art-data.json`, the committed catalogue file that the mosaic
 *      build, the fixtures and the tests work from.
 *   2. The local file database (`file:./dev.db` or whatever `--db` names),
 *      where the catalogue tables are replaced wholesale, keeping the
 *      database id equal to the source id.
 *
 * Rules:
 *   - A row whose title starts with `*DUPE*` is the gallery's way of marking a
 *     record as a duplicate. It is left out and listed in the report.
 *   - A row with no web image is left out (it cannot be shown).
 *   - Page addresses (slugs) are kept from the current catalogue file, keyed
 *     on the source id, so an import never changes an address by itself.
 *     A painting that has no address yet gets one from its image filename.
 *     Renaming addresses is a separate, deliberate step (BRP-15).
 *   - Tags, tag categories and tag links are copied verbatim with their ids.
 *   - Nothing is guessed: an empty field stays empty, and odd values (a size
 *     with no width, two paintings with one title) are reported, not fixed.
 *
 * Safety:
 *   - Dry run by default: prints the report and writes nothing.
 *   - `--apply` writes the catalogue file and loads the database.
 *   - The database target must be a local `file:` URL; anything else is
 *     refused. Production is loaded by the operator in a separate step with a
 *     backup first (BRP-48).
 *
 * Run: npm run import:catalogue [-- --apply] [--source <path>] [--db file:./dev.db]
 */

import { config } from 'dotenv';
config({ path: '.env.local' });

import { createClient, type Client } from '@libsql/client';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { isLocalFileUrl } from './db-push-dev';
import { isMain } from './lib/entrypoint';
import type { CatalogFixture } from '../tests/helpers/seed-catalog';

export const DEFAULT_SOURCE = path.resolve('..', 'ArtDatabase', 'art_collection.db');
export const CATALOGUE_FILE = 'scripts/art-data.json';
/** The gallery marks a duplicate record by putting this at the front of its title. */
export const DUPLICATE_MARKER = '*DUPE*';

export interface SourcePainting {
  id: number;
  title: string;
  year_created: string | null;
  medium: string | null;
  format_type: string | null;
  location: string | null;
  physical_size: string | null;
  availability: string | null;
  series: string | null;
  notes: string | null;
  width_px: number | null;
  height_px: number | null;
  orientation: string | null;
  web_image_path: string | null;
  thumb_path: string | null;
  created_at: string | null;
  updated_at: string | null;
  width_in: number | null;
  height_in: number | null;
  depth_in: number | null;
}

export interface SourceData {
  paintings: SourcePainting[];
  tagCategories: { id: number; name: string; sort_order: number }[];
  tags: { id: number; category_id: number; name: string; sort_order: number }[];
  paintingTags: {
    painting_id: number;
    tag_id: number;
    source: string | null;
    confidence: number | null;
  }[];
}

export interface ImportReport {
  kept: number;
  duplicates: { id: number; title: string }[];
  noImage: { id: number; title: string }[];
  newSlugs: { id: number; slug: string }[];
  warnings: string[];
}

/** Empty strings in the source mean "not entered"; the site stores null for that. */
export function blankToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function isDuplicateMarked(title: string): boolean {
  return title.trim().toUpperCase().startsWith(DUPLICATE_MARKER);
}

/** The address derived from a web filename: `web/some-title-a1b2c3d4.jpg` -> `some-title`. */
export function slugFromImagePath(webImagePath: string): string {
  const name = path.basename(webImagePath).replace(/\.[^.]+$/, '');
  return name.replace(/-[a-f0-9]{8}$/, '');
}

/** Read everything the import needs from the catalogue database. */
export async function readSource(client: Client): Promise<SourceData> {
  const rows = async <T>(sql: string): Promise<T[]> =>
    (await client.execute(sql)).rows as unknown as T[];
  return {
    paintings: await rows<SourcePainting>(
      `SELECT id, title, year_created, medium, format_type, location, physical_size, availability,
              series, notes, width_px, height_px, orientation, web_image_path, thumb_path,
              created_at, updated_at, width_in, height_in, depth_in
       FROM paintings ORDER BY id`,
    ),
    tagCategories: await rows(
      'SELECT id, name, sort_order FROM tag_categories ORDER BY sort_order, id',
    ),
    tags: await rows(
      'SELECT id, category_id, name, sort_order FROM tags ORDER BY category_id, sort_order, id',
    ),
    paintingTags: await rows(
      'SELECT painting_id, tag_id, source, confidence FROM painting_tags ORDER BY painting_id, tag_id',
    ),
  };
}

/**
 * Turn the source rows into the catalogue file shape, keeping existing
 * addresses. Pure: no I/O.
 */
export function buildCatalogue(
  source: SourceData,
  previousSlugs: Map<number, string>,
): { catalogue: CatalogFixture; report: ImportReport } {
  const report: ImportReport = { kept: 0, duplicates: [], noImage: [], newSlugs: [], warnings: [] };
  const usedSlugs = new Set<string>();
  const paintings: CatalogFixture['paintings'] = [];

  for (const p of source.paintings) {
    const title = p.title.trim();
    if (isDuplicateMarked(title)) {
      report.duplicates.push({ id: p.id, title });
      continue;
    }
    const webImagePath = blankToNull(p.web_image_path);
    const thumbPath = blankToNull(p.thumb_path);
    if (!webImagePath || !thumbPath) {
      report.noImage.push({ id: p.id, title });
      continue;
    }

    let slug = previousSlugs.get(p.id);
    if (!slug) {
      const base = slugFromImagePath(webImagePath);
      slug = base;
      let n = 2;
      while (usedSlugs.has(slug) || [...previousSlugs.values()].includes(slug))
        slug = `${base}-${n++}`;
      report.newSlugs.push({ id: p.id, slug });
    }
    if (usedSlugs.has(slug)) {
      report.warnings.push(
        `painting ${p.id}: address "${slug}" is already used by another painting`,
      );
    }
    usedSlugs.add(slug);

    const widthIn = p.width_in ?? null;
    const heightIn = p.height_in ?? null;
    const depthIn = p.depth_in ?? null;
    if ((widthIn === null) !== (heightIn === null)) {
      report.warnings.push(
        `painting ${p.id} "${title}": size has ${widthIn === null ? 'no width' : 'no height'} (width ${widthIn ?? 'blank'}, height ${heightIn ?? 'blank'}, depth ${depthIn ?? 'blank'})`,
      );
    }

    paintings.push({
      sourceId: p.id,
      title,
      slug,
      medium: blankToNull(p.medium),
      formatType: blankToNull(p.format_type),
      location: blankToNull(p.location),
      physicalSize: blankToNull(p.physical_size),
      availability: blankToNull(p.availability),
      series: blankToNull(p.series),
      notes: blankToNull(p.notes),
      widthPx: p.width_px ?? null,
      heightPx: p.height_px ?? null,
      orientation: blankToNull(p.orientation),
      webImagePath,
      thumbPath,
      createdAt: blankToNull(p.created_at),
      updatedAt: blankToNull(p.updated_at),
      yearCreated: blankToNull(p.year_created),
      widthIn,
      heightIn,
      depthIn,
    });
  }
  report.kept = paintings.length;

  const titles = new Map<string, number[]>();
  for (const p of paintings) titles.set(p.title, [...(titles.get(p.title) ?? []), p.sourceId]);
  for (const [title, ids] of titles) {
    if (ids.length > 1)
      report.warnings.push(`title "${title}" is used by paintings ${ids.join(', ')}`);
  }

  const keptIds = new Set(paintings.map((p) => p.sourceId));
  const catalogue: CatalogFixture = {
    paintings,
    tagCategories: source.tagCategories.map((c) => ({
      id: c.id,
      name: c.name,
      sort_order: c.sort_order,
    })),
    tags: source.tags.map((t) => ({
      id: t.id,
      category_id: t.category_id,
      name: t.name,
      sort_order: t.sort_order,
    })),
    paintingTags: source.paintingTags
      .filter((pt) => keptIds.has(pt.painting_id))
      .map((pt) => ({
        paintingId: pt.painting_id,
        tagId: pt.tag_id,
        source: pt.source,
        confidence: pt.confidence,
      })),
  };
  return { catalogue, report };
}

/**
 * Replace the catalogue tables in a site database with the catalogue, in one
 * transaction, keeping database id = source id. Everything else in the
 * database (users, trail progress) is untouched.
 */
export async function loadCatalogue(client: Client, catalogue: CatalogFixture): Promise<void> {
  const tx = await client.transaction('write');
  try {
    await tx.execute('DELETE FROM painting_tags');
    await tx.execute('DELETE FROM paintings');
    await tx.execute('DELETE FROM tags');
    await tx.execute('DELETE FROM tag_categories');
    for (const c of catalogue.tagCategories) {
      await tx.execute({
        sql: 'INSERT INTO tag_categories (id, name, sort_order) VALUES (?, ?, ?)',
        args: [c.id, c.name, c.sort_order],
      });
    }
    for (const t of catalogue.tags) {
      await tx.execute({
        sql: 'INSERT INTO tags (id, category_id, name, sort_order) VALUES (?, ?, ?, ?)',
        args: [t.id, t.category_id, t.name, t.sort_order],
      });
    }
    for (const p of catalogue.paintings) {
      await tx.execute({
        sql: `INSERT INTO paintings (id, title, slug, medium, format_type, location, physical_size,
                availability, series, notes, width_px, height_px, orientation, web_image_path,
                thumb_path, created_at, updated_at, year_created, width_in, height_in, depth_in)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          p.sourceId,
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
    }
    for (const pt of catalogue.paintingTags) {
      await tx.execute({
        sql: 'INSERT INTO painting_tags (painting_id, tag_id, source, confidence) VALUES (?, ?, ?, ?)',
        args: [pt.paintingId, pt.tagId, pt.source, pt.confidence],
      });
    }
    await tx.commit();
  } catch (error) {
    await tx.rollback();
    throw error;
  }
}

/** Counts after a load, for the verification line. */
export async function countCatalogue(
  client: Client,
): Promise<{ paintings: number; tags: number; paintingTags: number }> {
  const n = async (table: string): Promise<number> =>
    Number((await client.execute(`SELECT COUNT(*) AS n FROM ${table}`)).rows[0].n);
  return {
    paintings: await n('paintings'),
    tags: await n('tags'),
    paintingTags: await n('painting_tags'),
  };
}

export function formatReport(report: ImportReport, source: SourceData): string {
  const lines = [
    `source rows: ${source.paintings.length} paintings, ${source.tags.length} tags, ${source.paintingTags.length} tag links`,
    `kept: ${report.kept} paintings`,
    `left out as duplicates (${DUPLICATE_MARKER}): ${report.duplicates.length}`,
    ...report.duplicates.map((d) => `  ${d.id}  ${d.title}`),
    `left out with no web image: ${report.noImage.length}`,
    ...report.noImage.map((d) => `  ${d.id}  ${d.title}`),
    `new addresses: ${report.newSlugs.length}`,
    ...report.newSlugs.map((s) => `  ${s.id}  /collection/painting/${s.slug}`),
    `warnings: ${report.warnings.length}`,
    ...report.warnings.map((w) => `  ${w}`),
  ];
  return lines.join('\n');
}

function argValue(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main(): Promise<void> {
  const apply = process.argv.includes('--apply');
  const sourcePath = argValue('--source') ?? DEFAULT_SOURCE;
  const dbUrl = argValue('--db') ?? process.env.TURSO_DATABASE_URL;

  if (!existsSync(sourcePath)) {
    console.error(`import-catalogue: source database not found: ${sourcePath}`);
    process.exit(1);
  }
  if (dbUrl === undefined || !isLocalFileUrl(dbUrl)) {
    console.error(
      'import-catalogue: REFUSED. The database target must be a local file: URL (set TURSO_DATABASE_URL or pass --db). ' +
        'Production is loaded by the operator in a separate step with a backup first.',
    );
    process.exit(1);
  }

  const previous = existsSync(CATALOGUE_FILE)
    ? (JSON.parse(readFileSync(CATALOGUE_FILE, 'utf8')) as CatalogFixture)
    : { paintings: [], tagCategories: [], tags: [], paintingTags: [] };
  const previousSlugs = new Map(previous.paintings.map((p) => [p.sourceId, p.slug]));

  const sourceClient = createClient({ url: `file:${sourcePath}` });
  const source = await readSource(sourceClient);
  sourceClient.close();

  const { catalogue, report } = buildCatalogue(source, previousSlugs);
  console.log(
    `import-catalogue: ${apply ? 'APPLY' : 'DRY RUN'}\nsource: ${sourcePath}\ndatabase: ${dbUrl}\n`,
  );
  console.log(formatReport(report, source));

  if (!apply) {
    console.log(
      '\nDry run: nothing written. Re-run with --apply to write the catalogue file and load the database.',
    );
    return;
  }

  writeFileSync(CATALOGUE_FILE, JSON.stringify(catalogue) + '\n');
  console.log(`\nwrote ${CATALOGUE_FILE}`);

  const client = createClient({ url: dbUrl });
  await loadCatalogue(client, catalogue);
  const counts = await countCatalogue(client);
  client.close();
  const expected = {
    paintings: catalogue.paintings.length,
    tags: catalogue.tags.length,
    paintingTags: catalogue.paintingTags.length,
  };
  console.log(`loaded ${dbUrl}: ${JSON.stringify(counts)}`);
  if (JSON.stringify(counts) !== JSON.stringify(expected)) {
    console.error(
      `import-catalogue: counts after load do not match the catalogue: expected ${JSON.stringify(expected)}`,
    );
    process.exit(1);
  }

  // The home-page mosaic is built from the catalogue file, so rebuild it now.
  console.log('\nrebuilding the mosaic layout and atlas...');
  // One fixed command string (no user input), so a shell is fine on every platform.
  const mosaic = spawnSync('npx tsx scripts/mosaic/build-mosaic.ts', {
    stdio: 'inherit',
    shell: true,
  });
  if (mosaic.status !== 0) {
    console.error(
      'import-catalogue: the mosaic rebuild failed; the catalogue and database were still updated.',
    );
    process.exit(mosaic.status ?? 1);
  }
}

if (isMain(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error('import-catalogue failed:', error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
