/**
 * lighthouse-local — the local `npm run lighthouse` gate, pinned to a local database.
 *
 * Next.js loads `.env.local` during `next build` and `next start`, and that file can
 * point TURSO_DATABASE_URL at the live database. It never overwrites a variable that
 * is already set, so this wrapper sets both Turso variables before the seed, the
 * build, and the audit (whose server inherits them). Done in Node rather than in the
 * npm script because `VAR=x cmd` syntax does not work on Windows.
 *
 * Any argv is forwarded to run-lighthouse.mjs (and from there to `lhci autorun`).
 */

import { spawnSync } from 'node:child_process';
import { isMain } from './lib/entrypoint';

/** `base` with the database forced to the local CI file, whatever it held before. */
export function localLighthouseEnv(base: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return { ...base, TURSO_DATABASE_URL: 'file:./ci.db', TURSO_AUTH_TOKEN: '' };
}

function main(): void {
  const env = localLighthouseEnv(process.env);
  // localhost deliberately carries the stay-away header (BRP-39), so this audit only means something on the www host, which lighthouse:prod covers.
  const skip = '--collect.settings.skipAudits=is-crawlable';
  const audit = ['node scripts/run-lighthouse.mjs', skip, ...process.argv.slice(2)].join(' ');

  for (const command of ['npm run db:seed-ci', 'npm run build', audit]) {
    const result = spawnSync(command, { stdio: 'inherit', env, shell: true });
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
}

if (isMain(import.meta.url)) {
  main();
}
