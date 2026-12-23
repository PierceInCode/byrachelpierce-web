import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient, type Client } from '@libsql/client';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  applyMigration,
  parseAddColumn,
  precheck,
  run,
  splitStatements,
} from '../../scripts/apply-migration';

const DIMENSIONS = 'drizzle/0003_add_painting_dimensions.sql';
const YEAR = 'drizzle/0004_add_painting_year.sql';
const read = (path: string): string => readFileSync(path, 'utf8');

let url: string;
let client: Client;
let output: string[];

beforeEach(async () => {
  url = `file:${join(mkdtempSync(join(tmpdir(), 'brp-migrate-')), 'site.db')}`;
  client = createClient({ url });
  await client.execute('CREATE TABLE paintings (id integer PRIMARY KEY, title text)');
  output = [];
  vi.spyOn(console, 'log').mockImplementation((line) => void output.push(String(line)));
});

afterEach(() => {
  client.close();
  vi.restoreAllMocks();
});

describe('splitStatements', () => {
  it('splits on the drizzle breakpoint marker', () => {
    expect(splitStatements(read(DIMENSIONS))).toHaveLength(3);
    expect(splitStatements(read(YEAR))).toHaveLength(1);
  });

  it('drops empty and comment-only pieces', () => {
    expect(splitStatements('-- note\n--> statement-breakpoint\n\n')).toEqual([]);
  });
});

describe('parseAddColumn', () => {
  it.each([
    'ALTER TABLE `paintings` ADD `year_created` text;',
    'ALTER TABLE paintings ADD year_created text',
    '-- why\nalter table "paintings" add column "year_created" text;',
  ])('extracts table and column from %s', (statement) => {
    expect(parseAddColumn(statement)).toEqual({ table: 'paintings', column: 'year_created' });
  });

  it('returns null for anything else', () => {
    expect(parseAddColumn('DELETE FROM `trail_progress` WHERE `mural_id` = 0;')).toBeNull();
    expect(parseAddColumn('ALTER TABLE paintings DROP COLUMN title')).toBeNull();
  });
});

describe('precheck and applyMigration', () => {
  it('reports the column missing on a fresh table', async () => {
    const [check] = await precheck(client, splitStatements(read(YEAR)));
    expect(check.state).toBe('missing');
  });

  it('adds the column, then is a no-op the second time', async () => {
    const statements = splitStatements(read(YEAR));
    const first = await applyMigration(client, statements);
    expect(first.outcome).toBe('applied');
    expect(first.after.map((c) => c.state)).toEqual(['present']);

    const beforeWrite = vi.fn();
    const second = await applyMigration(client, statements, beforeWrite);
    expect(second.outcome).toBe('already-applied');
    expect(beforeWrite).not.toHaveBeenCalled();
  });

  it('refuses a partial state without writing', async () => {
    await client.execute('ALTER TABLE paintings ADD width_in real');
    const statements = splitStatements(read(DIMENSIONS)).slice(0, 2);
    const result = await applyMigration(client, statements);
    expect(result.outcome).toBe('refused');
    expect((await precheck(client, statements)).map((c) => c.state)).toEqual([
      'present',
      'missing',
    ]);
  });

  it('refuses two statements in one piece, which the driver would half-run', async () => {
    const result = await applyMigration(client, [
      'ALTER TABLE paintings ADD a text; ALTER TABLE paintings ADD b text;',
    ]);
    expect(result.outcome).toBe('refused');
  });

  it('runs the pre-write step before the first statement', async () => {
    const statements = splitStatements(read(YEAR));
    let stateAtBackup = '';
    await applyMigration(client, statements, async () => {
      stateAtBackup = (await precheck(client, statements))[0].state;
    });
    expect(stateAtBackup).toBe('missing');
  });
});

describe('run (command line)', () => {
  const text = (): string => output.join('\n');
  const yearState = async (): Promise<string> =>
    (await precheck(client, splitStatements(read(YEAR))))[0].state;

  it('is a dry run unless --apply is given', async () => {
    expect(await run([YEAR, '--db', url])).toBe(0);
    expect(text()).toContain('add --apply to run');
    expect(await yearState()).toBe('missing');
  });

  it('applies with --apply and then says there is nothing to do', async () => {
    expect(await run([YEAR, '--apply', '--db', url])).toBe(0);
    expect(await yearState()).toBe('present');
    expect(await run([YEAR, '--apply', '--db', url])).toBe(0);
    expect(text()).toContain('already applied, nothing to do');
  });

  it('exits 1 on a partial state', async () => {
    await client.execute('ALTER TABLE paintings ADD width_in real');
    expect(await run([DIMENSIONS, '--apply', '--db', url])).toBe(1);
  });

  it('exits 1 when the table is not there', async () => {
    await client.execute('DROP TABLE paintings');
    expect(await run([YEAR, '--db', url])).toBe(1);
    expect(text()).toContain('no table named paintings');
  });

  it.each([
    [['drizzle/nope.sql', '--db', 'file:unused.db']],
    [[]],
    [[YEAR, '--db']],
    [[YEAR, '--aply', '--db', 'file:unused.db']],
    [[YEAR, '--db', 'not a url']],
  ])('exits 1 with a plain message for bad arguments %j', async (argv) => {
    expect(await run(argv)).toBe(1);
    expect(output.length).toBeGreaterThan(0);
  });
});
