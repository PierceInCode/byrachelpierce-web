/**
 * The table of old painting addresses and where each one goes now (Jira
 * BRP-15), stored in src/lib/redirects/painting-redirects.json and served as
 * permanent redirects by next.config.ts. Pure: no I/O.
 *
 * The table is cumulative. Every entry points straight at a current address
 * (or the collection), never at another old one.
 */

import { slugFromTitle } from './slug';

export const COLLECTION = '/collection';

/** `{ "<old slug>": "<current slug, or /collection>" }` */
export type RedirectTable = Record<string, string>;

export interface RedirectPainting {
  sourceId: number;
  title: string;
  slug: string;
  medium: string | null;
}

interface Redirect {
  from: string;
  to: string;
}

export interface RedirectReport {
  /** Entries that are new in the table. */
  added: Redirect[];
  /** Removed paintings with no single twin; their addresses go to the collection. */
  toCollection: { id: number; slug: string; title: string }[];
  /** Older entries re-pointed because their destination moved. */
  collapsed: Redirect[];
  /** Redirects left out because the old address is a current painting's address. */
  dropped: Redirect[];
  /** Entries that point at an address no painting has. */
  dangling: Redirect[];
}

export interface RedirectInput {
  table: RedirectTable;
  /** Catalogues from before `previous`, oldest first. Only needed to catch up on history. */
  older: RedirectPainting[][];
  /** The catalogue being replaced. */
  previous: RedirectPainting[];
  next: RedirectPainting[];
  /** Titles in the gallery's database now, by id, including paintings that are left out. */
  sourceTitles: Map<number, string>;
}

const withoutNote = (title: string): string => title.trim().replace(/^\*[^*]+\*/, '');

/** The title's slug without one trailing medium, so "Egret Watercolor" equals "Egret". */
function twinKey(title: string, medium: string | null): string {
  const slug = slugFromTitle(withoutNote(title));
  const words = ['watercolor', 'acrylic-on-canvas', 'acrylic', 'oil-on-canvas', 'oil'];
  for (const word of [slugFromTitle(medium ?? ''), ...words]) {
    if (word && slug.endsWith(`-${word}`)) return slug.slice(0, -word.length - 1);
  }
  return slug;
}

/**
 * The kept painting a removed one duplicates, or undefined. Compares titles as
 * they are now, then as both were in the catalogue the removed one comes from
 * (the kept one may have been renamed since). Within each, the whole title is
 * tried before the title without its medium. Only a single match counts.
 */
function findTwin(
  removed: RedirectPainting,
  catalogue: RedirectPainting[],
  next: RedirectPainting[],
  sourceTitles: Map<number, string>,
): RedirectPainting | undefined {
  const nextById = new Map(next.map((p) => [p.sourceId, p]));
  const keptThen = catalogue.filter((p) => nextById.has(p.sourceId));
  const attempts: [string, RedirectPainting[]][] = [
    [sourceTitles.get(removed.sourceId) ?? removed.title, next],
    [removed.title, keptThen],
  ];
  const whole = (title: string): string => slugFromTitle(withoutNote(title));
  for (const [title, candidates] of attempts) {
    for (const key of [whole, twinKey]) {
      // Hyphens are ignored: older titles run words together ("DogsPlayingPoker").
      const joined = (t: string, m: string | null): string => key(t, m).replaceAll('-', '');
      const wanted = joined(title, removed.medium);
      const matches = candidates.filter((p) => wanted && joined(p.title, p.medium) === wanted);
      if (matches.length === 1) return nextById.get(matches[0].sourceId);
    }
  }
  return undefined;
}

export function updateRedirects(input: RedirectInput): {
  table: RedirectTable;
  report: RedirectReport;
} {
  const { next, previous, sourceTitles } = input;
  const report: RedirectReport = {
    added: [],
    toCollection: [],
    collapsed: [],
    dropped: [],
    dangling: [],
  };
  const nextSlugs = new Map(next.map((p) => [p.sourceId, p.slug]));
  const live = new Set(nextSlugs.values());

  /** Where each address in a catalogue leads now, for those that moved or went away. */
  const movesFrom = (catalogue: RedirectPainting[]): Map<string, string> => {
    const moves = new Map<string, string>();
    for (const p of catalogue) {
      const to =
        nextSlugs.get(p.sourceId) ?? findTwin(p, catalogue, next, sourceTitles)?.slug ?? COLLECTION;
      if (to !== p.slug) moves.set(p.slug, to);
    }
    return moves;
  };

  // Destinations in the table are addresses from `previous`, so its moves bring them up to date.
  const latest = movesFrom(previous);
  const merged = new Map<string, string>();
  for (const [from, was] of Object.entries(input.table)) {
    const to = latest.get(was) ?? was;
    merged.set(from, to);
    if (to !== was && !live.has(from)) report.collapsed.push({ from, to });
  }
  for (const moves of [...input.older.map(movesFrom), latest]) {
    for (const [from, to] of moves) merged.set(from, to);
  }

  for (const [from, to] of merged) {
    if (live.has(from)) {
      report.dropped.push({ from, to });
      merged.delete(from);
    } else {
      if (!Object.hasOwn(input.table, from)) report.added.push({ from, to });
      if (to !== COLLECTION && !live.has(to)) report.dangling.push({ from, to });
    }
  }
  const seen = new Set<string>();
  for (const p of [...input.older, previous].flat()) {
    if (seen.has(p.slug) || nextSlugs.has(p.sourceId)) continue;
    if (merged.get(p.slug) !== COLLECTION) continue;
    seen.add(p.slug);
    report.toCollection.push({ id: p.sourceId, slug: p.slug, title: p.title });
  }

  const table = Object.fromEntries([...merged].sort(([a], [b]) => (a < b ? -1 : 1)));
  return { table, report };
}

export function formatRedirectReport(table: RedirectTable, report: RedirectReport): string {
  const list = (rows: Redirect[]): string[] => rows.map((r) => `  ${r.from} -> ${r.to}`);
  return [
    `redirect table: ${Object.keys(table).length} old addresses (${report.added.length} new)`,
    `  re-pointed because their destination moved: ${report.collapsed.length}`,
    `removed paintings with no twin, sent to ${COLLECTION}: ${report.toCollection.length}`,
    ...report.toCollection.map((r) => `  ${r.id}  ${r.slug}  "${r.title}"`),
    `redirects dropped because a current painting has the address: ${report.dropped.length}`,
    ...list(report.dropped),
    `redirects to an address that no painting has: ${report.dangling.length}`,
    ...list(report.dangling),
  ].join('\n');
}
