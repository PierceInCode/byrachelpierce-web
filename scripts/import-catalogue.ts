/**
 * import-catalogue — bring the owner's catalogue database into the site
 * (PLAN.md Phase 1, Jira BRP-14).
 *
 * The source of truth for paintings is `ArtDatabase/art_collection.db`, the
 * SQLite file the gallery edits with `art_admin.py`. This script reads it and
 * writes four things:
 *
 *   1. `scripts/art-data.json`, the committed catalogue file that the mosaic
 *      build, the fixtures and the tests work from.
 *   2. `src/lib/redirects/painting-redirects.json`, the committed table that
 *      sends every address a painting used to have to the one it has now.
 *   3. The names of the local images in `public/art/{web,thumbs}`, which follow
 *      the addresses. The database files at the source are never changed.
 *   4. The local file database (`file:./dev.db` or whatever `--db` names),
 *      where the catalogue tables are replaced wholesale, keeping the
 *      database id equal to the source id.
 *
 * Rules:
 *   - A title that begins with a starred note (`*DUPE*`, `*NEEDS ROTATED*`,
 *     `*DELETE*`, or any other `*SOMETHING*`) is the gallery's way of flagging a
 *     record that is not ready to be shown. It is left out and listed in the
 *     report under its note, and comes back once the note is removed at the
 *     source.
 *   - A row with no web image is left out (it cannot be shown).
 *   - Page addresses (slugs) come from the titles (BRP-15), so correcting a
 *     title moves the page. The old address is added to the redirect table,
 *     which only grows. Paintings that share a title are told apart by medium,
 *     else by number (scripts/lib/slug.ts).
 *   - Tags, tag categories and tag links are copied verbatim with their ids.
 *   - Nothing is guessed: an empty field stays empty, and odd values (a size
 *     with no width, two paintings with one title) are reported, not fixed.
 *
 * Safety:
 *   - Dry run by default: prints the report and writes nothing.
 *   - `--apply` renames the local images, writes the catalogue file and the
 *     redirect table, and loads the database.
 *   - The database target must be a local `file:` URL; anything else is
 *     refused, except through `--prod` below.
 *
 * Run: npm run import:catalogue [-- --apply] [--source <path>] [--db file:./dev.db]
 *      [--older-catalogue <file>]
 *
 * `--older-catalogue` (repeatable, oldest first) names an earlier version of the
 * catalogue file whose addresses should also redirect. The import only sees the
 * version it replaces, so this is how addresses that left before the redirect
 * table existed get into it.
 *
 * Loading the live database (BRP-48), run by the operator only:
 *
 *   npx tsx scripts/import-catalogue.ts --prod [--apply] [--source <path>]
 *
 *   - Uses the commented production lines of `.env.local` (see backup-prod.ts).
 *   - Refuses unless the source still matches the committed catalogue file,
 *     because the committed mosaic links to those addresses. It never writes
 *     the catalogue file, the redirect table, the images or the mosaic itself.
 *   - Dry run by default. `--apply` backs up every table to `backups/`, loads
 *     the catalogue in one all-or-nothing step, and reads the result back.
 */

import { config } from 'dotenv';
config({ path: '.env.local' });

import { createClient, type Client, type InStatement, type InValue } from '@libsql/client';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { backupTables, readProdCreds, resolveBackupDate } from './backup-prod';
import { isLocalFileUrl } from './db-push-dev';
import { isMain } from './lib/entrypoint';
import {
  formatRedirectReport,
  updateRedirects,
  type RedirectTable,
} from './lib/painting-redirects';
import { renamedImagePath, renameImages, type ImageRename } from './lib/rename-images';
import { disambiguate } from './lib/slug';
import type { CatalogFixture } from '../tests/helpers/seed-catalog';

export const DEFAULT_SOURCE = path.resolve('..', 'ArtDatabase', 'art_collection.db');
export const CATALOGUE_FILE = 'scripts/art-data.json';
export const REDIRECTS_FILE = 'src/lib/redirects/painting-redirects.json';
const ART_DIR = 'public/art';
/** A working note the gallery puts at the front of a title, such as `*DUPE*`. */
const STARRED_MARKER = /^\*[^*]+\*/;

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
  flagged: { id: number; title: string; marker: string }[];
  noImage: { id: number; title: string }[];
  newSlugs: { id: number; slug: string }[];
  /** Paintings whose address differs from the one in the previous catalogue. */
  changedSlugs: { id: number; from: string; to: string }[];
  /** Image files whose current name differs from the one the catalogue now uses. */
  imagesToRename: number;
  warnings: string[];
}

/** Empty strings in the source mean "not entered"; the site stores null for that. */
export function blankToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/** The starred note at the front of a title, in capitals, or null when there is none. */
export function starredMarker(title: string): string | null {
  return STARRED_MARKER.exec(title.trim())?.[0].toUpperCase() ?? null;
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

/** What a painting's address and images were called in the catalogue being replaced. */
export type PreviousNames = Pick<
  CatalogFixture['paintings'][number],
  'slug' | 'webImagePath' | 'thumbPath'
>;

/**
 * Turn the source rows into the catalogue file shape, with addresses and image
 * names from the titles, plus the renames that make the local image files
 * match. Pure: no I/O.
 */
export function buildCatalogue(
  source: SourceData,
  previous: Map<number, PreviousNames>,
): { catalogue: CatalogFixture; report: ImportReport; imageRenames: ImageRename[] } {
  const report: ImportReport = {
    kept: 0,
    flagged: [],
    noImage: [],
    newSlugs: [],
    changedSlugs: [],
    imagesToRename: 0,
    warnings: [],
  };
  const imageRenames: ImageRename[] = [];
  const kept: { row: SourcePainting; title: string; web: string; thumb: string }[] = [];

  for (const p of source.paintings) {
    const title = p.title.trim();
    const marker = starredMarker(title);
    if (marker) {
      report.flagged.push({ id: p.id, title, marker });
      continue;
    }
    const webImagePath = blankToNull(p.web_image_path);
    const thumbPath = blankToNull(p.thumb_path);
    if (!webImagePath || !thumbPath) {
      report.noImage.push({ id: p.id, title });
      continue;
    }

    kept.push({ row: p, title, web: webImagePath, thumb: thumbPath });
  }

  const slugs = disambiguate(
    kept.map(({ row, title }) => ({ id: row.id, title, medium: blankToNull(row.medium) })),
  );
  const paintings: CatalogFixture['paintings'] = [];
  for (const { row: p, title, web, thumb } of kept) {
    const slug = slugs.get(p.id)!;
    const before = previous.get(p.id);
    if (!before) report.newSlugs.push({ id: p.id, slug });
    else if (before.slug !== slug)
      report.changedSlugs.push({ id: p.id, from: before.slug, to: slug });

    // The source keeps the original image names; the files are named as in the last import.
    const webImagePath = renamedImagePath(web, slug);
    const thumbPath = renamedImagePath(thumb, slug);
    for (const [to, last, original] of [
      [webImagePath, before?.webImagePath, web],
      [thumbPath, before?.thumbPath, thumb],
    ] as const) {
      if ((last ?? original) !== to) report.imagesToRename++;
      const from = [...new Set([last ?? original, original])].filter((name) => name !== to);
      if (from.length > 0) imageRenames.push({ from, to });
    }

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
  return { catalogue, report, imageRenames };
}

const PAINTING_COLUMNS = [
  'id',
  'title',
  'slug',
  'medium',
  'format_type',
  'location',
  'physical_size',
  'availability',
  'series',
  'notes',
  'width_px',
  'height_px',
  'orientation',
  'web_image_path',
  'thumb_path',
  'created_at',
  'updated_at',
  'year_created',
  'width_in',
  'height_in',
  'depth_in',
];

/** INSERT statements of up to 100 rows each. */
function insertRows(table: string, columns: string[], rows: InValue[][]): InStatement[] {
  const statements: InStatement[] = [];
  const placeholders = `(${columns.map(() => '?').join(', ')})`;
  for (let i = 0; i < rows.length; i += 100) {
    const chunk = rows.slice(i, i + 100);
    statements.push({
      sql: `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${chunk.map(() => placeholders).join(', ')}`,
      args: chunk.flat(),
    });
  }
  return statements;
}

/**
 * Replace the catalogue tables in a site database with the catalogue, in one
 * transaction, keeping database id = source id. Everything else in the
 * database (users, trail progress) is untouched.
 *
 * Sent as one batch, which commits whole or not at all. A statement-by-statement
 * transaction would need thousands of round trips to the live database, and
 * Turso ends an interactive transaction after 5 seconds.
 */
export async function loadCatalogue(client: Client, catalogue: CatalogFixture): Promise<void> {
  await client.batch(
    [
      'DELETE FROM painting_tags',
      'DELETE FROM paintings',
      'DELETE FROM tags',
      'DELETE FROM tag_categories',
      ...insertRows(
        'tag_categories',
        ['id', 'name', 'sort_order'],
        catalogue.tagCategories.map((c) => [c.id, c.name, c.sort_order]),
      ),
      ...insertRows(
        'tags',
        ['id', 'category_id', 'name', 'sort_order'],
        catalogue.tags.map((t) => [t.id, t.category_id, t.name, t.sort_order]),
      ),
      ...insertRows(
        'paintings',
        PAINTING_COLUMNS,
        catalogue.paintings.map((p) => [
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
        ]),
      ),
      ...insertRows(
        'painting_tags',
        ['painting_id', 'tag_id', 'source', 'confidence'],
        catalogue.paintingTags.map((pt) => [pt.paintingId, pt.tagId, pt.source, pt.confidence]),
      ),
    ],
    'write',
  );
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

/** The flagged paintings, one block per note, in the order the notes first appear. */
function flaggedLines(flagged: ImportReport['flagged']): string[] {
  if (flagged.length === 0) return ['left out, flagged with a starred note: 0'];
  const groups = new Map<string, ImportReport['flagged']>();
  for (const f of flagged) groups.set(f.marker, [...(groups.get(f.marker) ?? []), f]);
  return [...groups].flatMap(([marker, rows]) => [
    `left out, flagged ${marker}: ${rows.length}`,
    ...rows.map((r) => `  ${r.id}  ${r.title}`),
  ]);
}

export function formatReport(report: ImportReport, source: SourceData): string {
  const lines = [
    `source rows: ${source.paintings.length} paintings, ${source.tags.length} tags, ${source.paintingTags.length} tag links`,
    `kept: ${report.kept} paintings`,
    ...flaggedLines(report.flagged),
    `left out with no web image: ${report.noImage.length}`,
    ...report.noImage.map((d) => `  ${d.id}  ${d.title}`),
    `new addresses: ${report.newSlugs.length}`,
    ...report.newSlugs.map((s) => `  ${s.id}  /collection/painting/${s.slug}`),
    `addresses that change: ${report.changedSlugs.length}`,
    ...report.changedSlugs.map((s) => `  ${s.id}  ${s.from} -> ${s.to}`),
    `image files to rename: ${report.imagesToRename}`,
    `warnings: ${report.warnings.length}`,
    ...report.warnings.map((w) => `  ${w}`),
  ];
  return lines.join('\n');
}

/**
 * How the catalogue just built differs from the committed one, in what the
 * committed mosaic and the painting pages depend on: painting ids, addresses,
 * images and titles, and the tags and tag categories. Empty when they agree.
 */
export function compareWithCommittedCatalogue(
  built: CatalogFixture,
  committed: CatalogFixture,
): string[] {
  const differences: string[] = [];
  const committedById = new Map(committed.paintings.map((p) => [p.sourceId, p]));
  for (const p of built.paintings) {
    const other = committedById.get(p.sourceId);
    committedById.delete(p.sourceId);
    if (!other) {
      differences.push(`painting ${p.sourceId} "${p.title}" is not in ${CATALOGUE_FILE}`);
      continue;
    }
    const fields = [
      ['address', p.slug, other.slug],
      ['image', p.webImagePath, other.webImagePath],
      ['small image', p.thumbPath, other.thumbPath],
      ['title', p.title, other.title],
    ];
    for (const [name, now, before] of fields) {
      if (now !== before)
        differences.push(`painting ${p.sourceId}: ${name} is "${now}", committed "${before}"`);
    }
  }
  for (const p of committedById.values()) {
    differences.push(`painting ${p.sourceId} "${p.title}" is only in ${CATALOGUE_FILE}`);
  }

  const setOf = (rows: unknown[][]): string => JSON.stringify(rows.map((r) => r.join('|')).sort());
  const tagSet = (c: CatalogFixture): string =>
    setOf(c.tags.map((t) => [t.id, t.category_id, t.name]));
  const categorySet = (c: CatalogFixture): string =>
    setOf(c.tagCategories.map((t) => [t.id, t.name]));
  if (tagSet(built) !== tagSet(committed)) differences.push('the tags are not the same');
  if (categorySet(built) !== categorySet(committed))
    differences.push('the tag categories are not the same');
  return differences;
}

export interface ProductionCounts {
  paintings: number;
  tags: number;
  tagCategories: number;
  paintingTags: number;
  /** Addresses in the database now that the catalogue does not have. */
  slugsLeaving: number;
  /** Addresses in the catalogue that the database does not have yet. */
  slugsArriving: number;
}

/** Read-only: what the database holds, and how its addresses compare to the catalogue. */
export async function countProduction(
  client: Client,
  catalogue: CatalogFixture,
): Promise<ProductionCounts> {
  const counts = await countCatalogue(client);
  const categories = await client.execute('SELECT COUNT(*) AS n FROM tag_categories');
  const { rows } = await client.execute('SELECT slug FROM paintings');
  const current = new Set(rows.map((r) => String(r.slug)));
  const next = new Set(catalogue.paintings.map((p) => p.slug));
  return {
    ...counts,
    tagCategories: Number(categories.rows[0].n),
    slugsLeaving: [...current].filter((slug) => !next.has(slug)).length,
    slugsArriving: [...next].filter((slug) => !current.has(slug)).length,
  };
}

export interface LoadCheck {
  ok: boolean;
  message: string;
}

/** A painting known to be in the catalogue, read back by address after a load. */
const KNOWN_PAINTING = { slug: 'shine-on-sanibel', title: 'Shine on Sanibel' };

/** Read-only: three spot checks that the load landed. */
export async function verifyLoaded(
  client: Client,
  catalogue: CatalogFixture,
): Promise<LoadCheck[]> {
  const { rows } = await client.execute({
    sql: 'SELECT title FROM paintings WHERE slug = ?',
    args: [KNOWN_PAINTING.slug],
  });
  const title = rows.length > 0 ? String(rows[0].title) : null;
  const counts = await countCatalogue(client);
  const wanted = { paintings: catalogue.paintings.length, links: catalogue.paintingTags.length };
  return [
    {
      // The gallery's own capitals vary ("Shine On Sanibel"), so case is ignored.
      ok: title?.toLowerCase() === KNOWN_PAINTING.title.toLowerCase(),
      message: `the painting at "${KNOWN_PAINTING.slug}" should be "${KNOWN_PAINTING.title}": found ${title === null ? 'no painting' : `"${title}"`}`,
    },
    {
      ok: counts.paintings === wanted.paintings,
      message: `paintings should be ${wanted.paintings}: found ${counts.paintings}`,
    },
    {
      ok: counts.paintingTags === wanted.links,
      message: `tag links should be ${wanted.links}: found ${counts.paintingTags}`,
    },
  ];
}

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

function printCounts(
  title: string,
  counts: Pick<ProductionCounts, 'paintings' | 'tags' | 'tagCategories' | 'paintingTags'>,
): void {
  console.log(
    `${title} ${counts.paintings} paintings, ${counts.tags} tags, ${counts.tagCategories} tag categories, ${counts.paintingTags} tag links`,
  );
}

export interface ProdOptions {
  client: Client;
  /** Printed as the target. Never pass the full address or the token. */
  hostname: string;
  /** The catalogue just built from the gallery's database. */
  catalogue: CatalogFixture;
  /** The catalogue file as committed in the repo. */
  committed: CatalogFixture;
  apply: boolean;
  /** Back up the whole database and return the date on the backup. */
  writeBackup: () => Promise<string>;
}

/** Load the catalogue into the live database. Returns the exit code. */
export async function runProd(options: ProdOptions): Promise<number> {
  const { client, catalogue } = options;
  const fail = (...lines: string[]): number => {
    lines.forEach((line) => console.log(line));
    return 1;
  };

  const differences = compareWithCommittedCatalogue(catalogue, options.committed);
  if (differences.length > 0) {
    return fail(
      `REFUSED: the gallery's catalogue does not match ${CATALOGUE_FILE}. Differences: ${differences.length}`,
      ...differences.slice(0, 10).map((d) => `  ${d}`),
      ...(differences.length > 10 ? [`  ... and ${differences.length - 10} more`] : []),
      "The repo's catalogue file and mosaic were built from a different source.",
      'Run "npm run import:catalogue -- --apply" and commit the result first. Nothing was written.',
    );
  }

  console.log(`Target: PRODUCTION, database at ${options.hostname}`);
  let before: ProductionCounts;
  let missing: string[];
  try {
    before = await countProduction(client, catalogue);
    const { rows } = await client.execute("SELECT name FROM pragma_table_info('paintings')");
    const present = new Set(rows.map((r) => String(r.name)));
    missing = PAINTING_COLUMNS.filter((column) => !present.has(column));
  } catch (err) {
    return fail(`Cannot read the live database: ${errorText(err)}`, 'Nothing was written.');
  }
  printCounts('Before:', before);
  console.log(`  addresses there now that will go away: ${before.slugsLeaving}`);
  console.log(`  new addresses that will be added: ${before.slugsArriving}`);
  printCounts('The catalogue would load:', {
    paintings: catalogue.paintings.length,
    tags: catalogue.tags.length,
    tagCategories: catalogue.tagCategories.length,
    paintingTags: catalogue.paintingTags.length,
  });
  if (missing.length > 0) {
    return fail(
      `REFUSED: the paintings table in the live database has no column named ${missing.join(', ')}.`,
      'A database change (scripts/apply-migration.ts) has to be applied first. Nothing was written.',
    );
  }

  if (!options.apply) {
    console.log(
      'Dry run: nothing written. Add --apply to load the catalogue into the live database.',
    );
    return 0;
  }

  try {
    const date = await options.writeBackup();
    console.log(`Backup written to backups/, dated ${date}.`);
  } catch (err) {
    return fail(`The backup failed: ${errorText(err)}`, 'Nothing was written to the database.');
  }

  try {
    await loadCatalogue(client, catalogue);
  } catch (err) {
    return fail(
      `The load failed: ${errorText(err)}`,
      'The load is all or nothing. Run this again without --apply to see what the live database holds now.',
      'The backup is in backups/.',
    );
  }

  let checks: LoadCheck[];
  try {
    printCounts('After:', await countProduction(client, catalogue));
    checks = await verifyLoaded(client, catalogue);
  } catch (err) {
    return fail(
      `The catalogue was loaded, but reading it back failed: ${errorText(err)}`,
      'Run this again without --apply to see what the live database holds now.',
      'The backup is in backups/.',
    );
  }
  console.log('Checks:');
  checks.forEach((c) => console.log(`  ${c.ok ? 'ok' : 'FAILED'}: ${c.message}`));
  if (checks.some((c) => !c.ok)) {
    return fail(
      'The catalogue was loaded, but the checks marked FAILED did not pass. The backup is in backups/.',
    );
  }
  console.log('Done. All three checks passed.');
  console.log(
    "The live site's painting pages are prebuilt. Redeploy (push to the branch or Redeploy in Vercel) so the new pages exist.",
  );
  return 0;
}

/** The `--prod` command line. Strict, so a mistyped flag never reaches production. */
export function parseProdArgs(
  argv: string[],
): { apply: boolean; source: string } | { error: string } {
  if (argv.some((arg) => arg === '--db' || arg.startsWith('--db='))) {
    return {
      error:
        'REFUSED: --prod and --db cannot be used together. Use --prod for the live database, or --db for a local file.',
    };
  }
  let apply = false;
  let source = DEFAULT_SOURCE;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--prod') continue;
    if (argv[i] === '--apply') apply = true;
    else if (argv[i] === '--source') {
      const value = argv[++i];
      if (!value || value.startsWith('--'))
        return { error: '--source needs a file path after it.' };
      source = value;
    } else {
      return {
        error: `Unknown argument: ${argv[i]}\nUsage: import-catalogue --prod [--apply] [--source <path>]`,
      };
    }
  }
  return { apply, source };
}

const readJson = <T>(file: string): T => JSON.parse(readFileSync(file, 'utf8')) as T;

/** Read the source and build the catalogue, comparing it with the committed file. */
async function buildFromSource(sourcePath: string): Promise<{
  committed: CatalogFixture;
  catalogue: CatalogFixture;
  imageRenames: ImageRename[];
  /** Every title at the source by id, including the paintings left out. */
  sourceTitles: Map<number, string>;
  reportText: string;
}> {
  const committed = existsSync(CATALOGUE_FILE)
    ? readJson<CatalogFixture>(CATALOGUE_FILE)
    : { paintings: [], tagCategories: [], tags: [], paintingTags: [] };
  const previous = new Map(committed.paintings.map((p) => [p.sourceId, p]));

  const sourceClient = createClient({ url: `file:${sourcePath}` });
  const source = await readSource(sourceClient);
  sourceClient.close();

  const { catalogue, report, imageRenames } = buildCatalogue(source, previous);
  return {
    committed,
    catalogue,
    imageRenames,
    sourceTitles: new Map(source.paintings.map((p) => [p.id, p.title])),
    reportText: formatReport(report, source),
  };
}

async function prodMain(argv: string[]): Promise<number> {
  const args = parseProdArgs(argv);
  if ('error' in args) {
    console.log(args.error);
    return 1;
  }
  if (!existsSync(args.source)) {
    console.log(`The gallery's catalogue database was not found: ${args.source}`);
    return 1;
  }
  const { committed, catalogue, reportText } = await buildFromSource(args.source);
  console.log(`import-catalogue: ${args.apply ? 'APPLY' : 'DRY RUN'}\nsource: ${args.source}\n`);
  console.log(`${reportText}\n`);

  let creds: { url: string; token: string };
  try {
    creds = readProdCreds();
  } catch {
    console.log('Cannot read .env.local, which holds the production database address.');
    return 1;
  }
  let hostname: string;
  let client: Client;
  try {
    hostname = new URL(creds.url).hostname;
    client = createClient({ url: creds.url, authToken: creds.token });
  } catch {
    console.log('The production database address in .env.local is not valid.');
    return 1;
  }
  try {
    return await runProd({
      client,
      hostname,
      catalogue,
      committed,
      apply: args.apply,
      writeBackup: async () => {
        const date = resolveBackupDate();
        await backupTables(client, fileURLToPath(new URL('../backups', import.meta.url)), date);
        return date;
      },
    });
  } finally {
    client.close();
  }
}

function argValue(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function argValues(flag: string): string[] {
  return process.argv.flatMap((arg, i) =>
    arg === flag && process.argv[i + 1] ? [process.argv[i + 1]] : [],
  );
}

async function main(): Promise<void> {
  if (process.argv.includes('--prod')) {
    process.exitCode = await prodMain(process.argv.slice(2));
    return;
  }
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
        'The live database is loaded by the operator with --prod.',
    );
    process.exit(1);
  }

  const { committed, catalogue, imageRenames, sourceTitles, reportText } =
    await buildFromSource(sourcePath);
  const redirects = updateRedirects({
    table: existsSync(REDIRECTS_FILE) ? readJson<RedirectTable>(REDIRECTS_FILE) : {},
    older: argValues('--older-catalogue').map((file) => readJson<CatalogFixture>(file).paintings),
    previous: committed.paintings,
    next: catalogue.paintings,
    sourceTitles,
  });
  console.log(
    `import-catalogue: ${apply ? 'APPLY' : 'DRY RUN'}\nsource: ${sourcePath}\ndatabase: ${dbUrl}\n`,
  );
  console.log(reportText);
  console.log(formatRedirectReport(redirects.table, redirects.report));

  if (!apply) {
    console.log(
      '\nDry run: nothing written. Re-run with --apply to rename the images, write the catalogue file and the redirect table, and load the database.',
    );
    return;
  }

  const images = renameImages(imageRenames, ART_DIR);
  console.log(
    `\nimages: ${images.renamed} renamed, ${images.already} already had the new name, ${images.missing.length} not found`,
  );
  images.missing.forEach((name) => console.log(`  not found: ${name}`));

  // Written together: the next run works out what moved by comparing with these two.
  mkdirSync(path.dirname(REDIRECTS_FILE), { recursive: true });
  writeFileSync(REDIRECTS_FILE, JSON.stringify(redirects.table, null, 2) + '\n');
  writeFileSync(CATALOGUE_FILE, JSON.stringify(catalogue) + '\n');
  console.log(`wrote ${REDIRECTS_FILE} and ${CATALOGUE_FILE}`);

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
