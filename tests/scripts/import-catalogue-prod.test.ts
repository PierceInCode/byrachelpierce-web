import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  buildCatalogue,
  compareWithCommittedCatalogue,
  countProduction,
  loadCatalogue,
  parseProdArgs,
  runProd,
  verifyLoaded,
  type SourceData,
  type SourcePainting,
} from '../../scripts/import-catalogue';
import type { CatalogFixture } from '../helpers/seed-catalog';

/**
 * The `--prod` flow, run against temporary local databases standing in for the
 * live one: the client and the backup step are injected, so no credentials are
 * read and nothing leaves this machine.
 */

const painting = (id: number, title: string, slug: string): SourcePainting => ({
  id,
  title,
  year_created: '2024',
  medium: 'Acrylic on canvas',
  format_type: null,
  location: null,
  physical_size: null,
  availability: null,
  series: null,
  notes: null,
  width_px: 3000,
  height_px: 2000,
  orientation: 'Landscape',
  web_image_path: `web/${slug}-aaaaaaaa.jpg`,
  thumb_path: `thumbs/${slug}-aaaaaaaa.jpg`,
  created_at: null,
  updated_at: null,
  width_in: 24,
  height_in: 36,
  depth_in: null,
});

const SOURCE: SourceData = {
  paintings: [
    painting(1, 'Heron at Dawn', 'heron-at-dawn'),
    painting(2, 'Shine On Sanibel', 'shine-on-sanibel'),
    painting(3, 'Low Tide', 'low-tide'),
  ],
  tagCategories: [
    { id: 1, name: 'Birds', sort_order: 0 },
    { id: 2, name: 'Color Palette', sort_order: 1 },
  ],
  tags: [
    { id: 10, category_id: 1, name: 'Herons', sort_order: 0 },
    { id: 20, category_id: 2, name: 'Cool tones', sort_order: 0 },
  ],
  paintingTags: [
    { painting_id: 1, tag_id: 10, source: 'ai', confidence: 1 },
    { painting_id: 1, tag_id: 20, source: 'human', confidence: 1 },
    { painting_id: 2, tag_id: 20, source: 'human', confidence: 1 },
  ],
};

const build = (): CatalogFixture => buildCatalogue(SOURCE, new Map()).catalogue;

/** What the stand-in live database holds first: one shared painting, one that will go. */
const oldCatalogue = (): CatalogFixture => {
  const c = build();
  return {
    paintings: [c.paintings[0], { ...c.paintings[1], slug: 'old-address' }],
    tagCategories: [c.tagCategories[0]],
    tags: [c.tags[0]],
    paintingTags: [c.paintingTags[0]],
  };
};

const OLD_COUNTS = { paintings: 2, tags: 1, tagCategories: 1, paintingTags: 1 };

let client: Client;
let output: string[];

beforeEach(async () => {
  const dir = mkdtempSync(join(tmpdir(), 'brp-import-prod-'));
  client = createClient({ url: `file:${join(dir, 'site.db')}` });
  await migrate(drizzle({ client }), { migrationsFolder: './drizzle' });
  await loadCatalogue(client, oldCatalogue());
  output = [];
  vi.spyOn(console, 'log').mockImplementation((line) => void output.push(String(line)));
});

afterEach(() => {
  client.close();
  vi.restoreAllMocks();
});

const prod = (
  overrides: Partial<Parameters<typeof runProd>[0]> = {},
): Parameters<typeof runProd>[0] => ({
  client,
  hostname: 'live.example.test',
  catalogue: build(),
  committed: build(),
  apply: false,
  writeBackup: vi.fn(async () => '2026-01-02'),
  ...overrides,
});

describe('parseProdArgs', () => {
  it.each([
    [['--prod', '--db', 'file:x']],
    [['--db', 'file:x', '--prod', '--apply']],
    [['--prod', '--db=file:x']],
    [['--prod', '--db']],
  ])('refuses --prod together with --db: %j', (argv) => {
    expect(parseProdArgs(argv)).toEqual({
      error: expect.stringContaining('--prod and --db cannot be used together'),
    });
  });

  it('reads --apply and --source, and is a dry run without --apply', () => {
    expect(parseProdArgs(['--prod'])).toMatchObject({ apply: false });
    expect(parseProdArgs(['--prod', '--apply', '--source', 'a.db'])).toEqual({
      apply: true,
      source: 'a.db',
    });
  });

  it('refuses a --source with no path and arguments it does not know', () => {
    expect(parseProdArgs(['--prod', '--source', '--apply'])).toHaveProperty('error');
    expect(parseProdArgs(['--prod', '--aply'])).toHaveProperty('error');
  });
});

describe('compareWithCommittedCatalogue', () => {
  it('finds no differences in an identical catalogue, whatever the row order', () => {
    const committed = build();
    committed.paintings.reverse();
    committed.tags.reverse();
    expect(compareWithCommittedCatalogue(build(), committed)).toEqual([]);
  });

  it.each<[string, (c: CatalogFixture) => void, string]>([
    ['a changed slug', (c) => (c.paintings[0].slug = 'other'), 'address'],
    ['a changed web image', (c) => (c.paintings[0].webImagePath = 'web/other.jpg'), 'image'],
    ['a changed small image', (c) => (c.paintings[0].thumbPath = 'thumbs/other.jpg'), 'image'],
    ['a changed title', (c) => (c.paintings[0].title = 'Other'), 'title'],
    ['a painting only in the source', (c) => void c.paintings.pop(), 'painting 3'],
    ['a renamed tag', (c) => (c.tags[0].name = 'Egrets'), 'tags'],
    ['a missing tag', (c) => void c.tags.pop(), 'tags'],
    ['a missing category', (c) => void c.tagCategories.pop(), 'tag categories'],
  ])('reports %s', (_name, change, expected) => {
    const committed = build();
    change(committed);
    const differences = compareWithCommittedCatalogue(build(), committed);
    expect(differences).toHaveLength(1);
    expect(differences[0]).toContain(expected);
  });

  it('reports a painting that is only in the committed file', () => {
    const built = build();
    built.paintings.pop();
    expect(compareWithCommittedCatalogue(built, build())).toEqual([
      expect.stringContaining('painting 3'),
    ]);
  });
});

describe('countProduction', () => {
  it('counts the rows and the addresses that would go and come', async () => {
    expect(await countProduction(client, build())).toEqual({
      ...OLD_COUNTS,
      slugsLeaving: 1, // old-address
      slugsArriving: 2, // shine-on-sanibel, low-tide
    });
  });
});

describe('verifyLoaded', () => {
  it('passes all three checks after a load', async () => {
    await loadCatalogue(client, build());
    const checks = await verifyLoaded(client, build());
    expect(checks.map((c) => c.ok)).toEqual([true, true, true]);
  });

  it('fails all three on a database holding something else', async () => {
    const checks = await verifyLoaded(client, build());
    expect(checks.map((c) => c.ok)).toEqual([false, false, false]);
  });

  it('fails when the row is there under another title', async () => {
    const other = build();
    other.paintings[1].title = 'Something Else';
    await loadCatalogue(client, other);
    expect((await verifyLoaded(client, other)).map((c) => c.ok)).toEqual([false, true, true]);
  });
});

describe('runProd', () => {
  it('dry run: prints the target and the counts, writes nothing and takes no backup', async () => {
    const options = prod();
    expect(await runProd(options)).toBe(0);
    expect(output).toMatchInlineSnapshot(`
      [
        "Target: PRODUCTION, database at live.example.test",
        "Before: 2 paintings, 1 tags, 1 tag categories, 1 tag links",
        "  addresses there now that will go away: 1",
        "  new addresses that will be added: 2",
        "The catalogue would load: 3 paintings, 2 tags, 2 tag categories, 3 tag links",
        "Dry run: nothing written. Add --apply to load the catalogue into the live database.",
      ]
    `);
    expect(options.writeBackup).not.toHaveBeenCalled();
    expect(await countProduction(client, build())).toMatchObject(OLD_COUNTS);
  });

  it('refuses before touching the database when the committed file differs', async () => {
    const committed = build();
    committed.paintings[0].slug = 'other';
    const execute = vi.spyOn(client, 'execute');
    const options = prod({ committed, apply: true });
    expect(await runProd(options)).toBe(1);
    expect(output.join('\n')).toContain('npm run import:catalogue -- --apply');
    expect(execute).not.toHaveBeenCalled();
    expect(options.writeBackup).not.toHaveBeenCalled();
  });

  it('refuses in the dry run when the database lacks a column the load needs', async () => {
    await client.execute('ALTER TABLE paintings DROP COLUMN year_created');
    expect(await runProd(prod())).toBe(1);
    expect(output.join('\n')).toContain('year_created');
  });

  it('apply: backs up the old rows first, loads, and passes the three checks', async () => {
    let paintingsAtBackup = 0;
    const writeBackup = async (): Promise<string> => {
      const { rows } = await client.execute('SELECT COUNT(*) AS n FROM paintings');
      paintingsAtBackup = Number(rows[0].n);
      return '2026-01-02';
    };
    expect(await runProd(prod({ apply: true, writeBackup }))).toBe(0);
    expect(paintingsAtBackup).toBe(2);
    expect(await countProduction(client, build())).toEqual({
      paintings: 3,
      tags: 2,
      tagCategories: 2,
      paintingTags: 3,
      slugsLeaving: 0,
      slugsArriving: 0,
    });
    expect(output.join('\n')).toContain('dated 2026-01-02');
    expect(output.at(-1)).toBe(
      "The live site's painting pages are prebuilt. Redeploy (push to the branch or Redeploy in Vercel) so the new pages exist.",
    );
  });

  it('writes nothing when the backup fails', async () => {
    const writeBackup = vi.fn().mockRejectedValue(new Error('disk full'));
    expect(await runProd(prod({ apply: true, writeBackup }))).toBe(1);
    expect(output.join('\n')).toContain('disk full');
    expect(await countProduction(client, build())).toMatchObject(OLD_COUNTS);
  });

  it('keeps the old catalogue when a row cannot be loaded', async () => {
    const broken = build();
    broken.paintingTags.push({ ...broken.paintingTags[0] });
    expect(await runProd(prod({ catalogue: broken, apply: true }))).toBe(1);
    expect(output.join('\n')).toContain('The load failed');
    expect(await countProduction(client, build())).toMatchObject(OLD_COUNTS);
  });

  it('names the failed check and exits 1 when the known painting is not there', async () => {
    const without = buildCatalogue(
      { ...SOURCE, paintings: SOURCE.paintings.filter((p) => p.id !== 2) },
      new Map(),
    ).catalogue;
    expect(await runProd(prod({ catalogue: without, committed: without, apply: true }))).toBe(1);
    const text = output.join('\n');
    expect(text).toMatch(/FAILED: .*shine-on-sanibel/);
    expect(text.match(/FAILED: /g)).toHaveLength(1);
  });
});
