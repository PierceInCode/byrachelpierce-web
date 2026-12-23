/**
 * apply-migration: the operator applies ONE reviewed migration file to the live
 * database from their own terminal, with a before and after check. Only the
 * operator runs this against production (CLAUDE.md iron rule 1).
 *
 *   npx tsx scripts/apply-migration.ts drizzle/<file>.sql             dry run
 *   npx tsx scripts/apply-migration.ts drizzle/<file>.sql --apply     write
 *   ... --db file:<path>     use another database instead of production
 *
 * Without --db the target is production, read from the commented lines of
 * .env.local (see backup-prod.ts). A non-file target is backed up to backups/
 * before the first statement. Through npm, put `--` before the arguments.
 */

import { createClient, type Client } from '@libsql/client';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { backupTables, readProdCreds, resolveBackupDate } from './backup-prod';
import { isMain } from './lib/entrypoint';

const USAGE = 'Usage: apply-migration <migration.sql> [--apply] [--db <url>]';

export interface AddColumn {
  table: string;
  column: string;
}

export interface Check {
  statement: string;
  target: AddColumn | null;
  state: 'present' | 'missing' | 'no-table' | 'cannot pre-check';
}

export interface MigrationResult {
  outcome: 'applied' | 'already-applied' | 'refused' | 'failed';
  message: string;
  before: Check[];
  after: Check[];
}

const stripComments = (sql: string): string => sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, '');

/** Split a drizzle migration file into its statements. */
export function splitStatements(sql: string): string[] {
  return sql
    .split('--> statement-breakpoint')
    .map((piece) => piece.trim())
    .filter((piece) => stripComments(piece).trim() !== '');
}

/** The table and column of a simple `ALTER TABLE t ADD c ...`, otherwise null. */
export function parseAddColumn(statement: string): AddColumn | null {
  const match = stripComments(statement)
    .trim()
    .match(/^ALTER\s+TABLE\s+[`"]?(\w+)[`"]?\s+ADD\s+(?:COLUMN\s+)?[`"]?(\w+)[`"]?[^;]*;?$/i);
  return match ? { table: match[1], column: match[2] } : null;
}

/** The driver runs only the first statement of a string and drops the rest. */
function holdsSeveralStatements(statement: string): boolean {
  const bare = stripComments(statement.replace(/'(?:[^']|'')*'/g, "''"));
  return /;\s*\S/.test(bare);
}

/** Read-only: which of the columns these statements add already exist. */
export async function precheck(client: Client, statements: string[]): Promise<Check[]> {
  const checks: Check[] = [];
  for (const statement of statements) {
    const target = parseAddColumn(statement);
    let state: Check['state'] = 'cannot pre-check';
    if (target) {
      const { rows } = await client.execute({
        sql: 'SELECT name FROM pragma_table_info(?)',
        args: [target.table],
      });
      const wanted = target.column.toLowerCase();
      if (rows.length === 0) state = 'no-table';
      else if (rows.some((row) => String(row.name).toLowerCase() === wanted)) state = 'present';
      else state = 'missing';
    }
    checks.push({ statement, target, state });
  }
  return checks;
}

/** Why these pre-check results mean nothing should be written, or null to go on. */
function stopReason(
  checks: Check[],
): { outcome: 'already-applied' | 'refused'; message: string } | null {
  const refused = (message: string) => ({ outcome: 'refused' as const, message });
  if (checks.length === 0) return refused('The file holds no statements.');
  if (checks.some((c) => holdsSeveralStatements(c.statement))) {
    return refused(
      'One piece of the file holds more than one statement. Separate them with "--> statement-breakpoint".',
    );
  }
  const present = checks.filter((c) => c.state === 'present').length;
  if (present === checks.length) {
    return { outcome: 'already-applied', message: 'already applied, nothing to do' };
  }
  if (present > 0) {
    return refused(
      'Partly applied: some columns already exist and the rest of the file has not been confirmed. A person needs to look at this; nothing was written.',
    );
  }
  const noTable = checks.find((c) => c.state === 'no-table');
  // A file that also has other statements may be the one creating the table.
  if (noTable?.target && checks.every((c) => c.target)) {
    return refused(
      `The database has no table named ${noTable.target.table}. Check that this is the right database.`,
    );
  }
  return null;
}

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/**
 * Pre-check, then run the statements one by one and check again. `beforeWrite`
 * (the backup) runs only when something is about to be written.
 */
export async function applyMigration(
  client: Client,
  statements: string[],
  beforeWrite?: () => Promise<void>,
): Promise<MigrationResult> {
  const before = await precheck(client, statements);
  const stop = stopReason(before);
  if (stop) return { ...stop, before, after: before };

  await beforeWrite?.();
  let failure = '';
  for (const [index, statement] of statements.entries()) {
    try {
      await client.execute(statement);
    } catch (err) {
      failure = `Statement ${index + 1} failed: ${errorText(err)}. ${index} ran before it.`;
      break;
    }
  }

  const after = await precheck(client, statements);
  if (!failure && after.some((c) => c.target && c.state !== 'present')) {
    failure = 'The statements ran, but a column is still missing.';
  }
  return failure
    ? { outcome: 'failed', message: failure, before, after }
    : { outcome: 'applied', message: 'Done.', before, after };
}

function printChecks(title: string, checks: Check[]): void {
  console.log(title);
  checks.forEach(({ target, state }, index) => {
    if (!target) {
      console.log(`  ${index + 1}. cannot pre-check (not a simple ADD COLUMN)`);
      return;
    }
    const found = {
      present: 'already exists',
      missing: 'is missing',
      'no-table': 'cannot be checked: the table does not exist',
      'cannot pre-check': 'cannot be checked',
    }[state];
    console.log(`  ${index + 1}. column ${target.table}.${target.column} ${found}`);
  });
}

/** What may be printed about a target: the file path or host name, never a token. */
function describeTarget(url: string): string | null {
  if (url.startsWith('file:')) return `local file ${url.slice('file:'.length)}`;
  try {
    const { hostname } = new URL(url);
    return hostname ? `database at ${hostname}` : null;
  } catch {
    return null;
  }
}

function parseArgs(argv: string[]): { file: string; apply: boolean; db?: string } | null {
  const files: string[] = [];
  let apply = false;
  let db: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--apply') apply = true;
    else if (argv[i] === '--db') {
      // A --db with no value must never fall through to production.
      db = argv[++i];
      if (!db || db.startsWith('--')) return null;
    } else if (argv[i].startsWith('-')) return null;
    else files.push(argv[i]);
  }
  return files.length === 1 ? { file: files[0], apply, db } : null;
}

/** The command line. Returns the exit code. */
export async function run(argv: string[]): Promise<number> {
  const fail = (message: string): number => {
    console.log(message);
    return 1;
  };
  const args = parseArgs(argv);
  if (!args) return fail(USAGE);

  const repoRoot = fileURLToPath(new URL('../', import.meta.url));
  let statements: string[];
  try {
    statements = splitStatements(readFileSync(resolve(repoRoot, args.file), 'utf8'));
  } catch {
    return fail(`Cannot read the migration file: ${args.file}`);
  }

  let creds: { url: string; token?: string };
  if (args.db !== undefined) creds = { url: args.db, token: process.env.TURSO_AUTH_TOKEN };
  else {
    try {
      creds = readProdCreds();
    } catch {
      return fail('Cannot read .env.local, which holds the production database address.');
    }
  }
  const label = describeTarget(creds.url);
  if (!label) return fail('The database address is not a valid URL.');

  let client: Client;
  try {
    client = createClient({ url: creds.url, authToken: creds.token });
  } catch {
    return fail(`Cannot open the ${label}. Check the address.`);
  }

  try {
    console.log(`Migration: ${args.file}`);
    console.log(`Target: ${args.db === undefined ? 'PRODUCTION, ' : ''}${label}`);
    console.log('Statements:');
    statements.forEach((s, i) => console.log(`  ${i + 1}. ${s.replace(/\s+/g, ' ')}`));

    let before: Check[];
    try {
      before = await precheck(client, statements);
    } catch (err) {
      return fail(`Cannot reach the database: ${errorText(err)}`);
    }
    printChecks('Before:', before);

    const stop = stopReason(before);
    if (stop) {
      console.log(stop.message);
      return stop.outcome === 'already-applied' ? 0 : 1;
    }
    if (!args.apply) {
      console.log('Dry run: nothing was written. To make the change, add --apply to run.');
      return 0;
    }

    const backup = args.db?.startsWith('file:')
      ? undefined
      : async (): Promise<void> => {
          await backupTables(client, resolve(repoRoot, 'backups'));
          console.log(`Backup written to backups/, dated ${resolveBackupDate()}.`);
        };
    const result = await applyMigration(client, statements, backup);
    printChecks('After:', result.after);
    console.log(result.message);
    return result.outcome === 'failed' || result.outcome === 'refused' ? 1 : 0;
  } finally {
    client.close();
  }
}

if (isMain(import.meta.url)) {
  run(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      console.error('apply-migration failed:', errorText(err));
      process.exit(1);
    },
  );
}
