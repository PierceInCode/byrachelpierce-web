/**
 * Page addresses (slugs) from painting titles (Jira BRP-15). Pure: the same
 * paintings always give the same addresses, whatever order they arrive in.
 */

/** `"Biking Sanibel's Paths"` -> `biking-sanibels-paths`. Empty when nothing is left. */
export function slugFromTitle(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/['‘’ʼ`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export interface TitledPainting {
  id: number;
  title: string;
  medium: string | null;
}

/**
 * One address per painting, keyed by id. A title used once gives its own slug.
 * Paintings that share one get their medium appended when the mediums differ;
 * whatever still clashes is numbered -2, -3... in id order.
 */
export function disambiguate(entries: TitledPainting[]): Map<number, string> {
  const groups = new Map<string, TitledPainting[]>();
  for (const entry of [...entries].sort((a, b) => a.id - b.id)) {
    const base = slugFromTitle(entry.title) || `painting-${entry.id}`;
    groups.set(base, [...(groups.get(base) ?? []), entry]);
  }

  const result = new Map<number, string>();
  // Titles' own slugs are reserved, so a number or medium never lands on another title's address.
  const taken = new Set(groups.keys());
  for (const [base, group] of groups) {
    const mediumsDiffer = new Set(group.map((e) => slugFromTitle(e.medium ?? ''))).size > 1;
    let baseIsFree = true;
    for (const entry of group) {
      const medium = mediumsDiffer ? slugFromTitle(entry.medium ?? '') : '';
      const wanted = medium ? `${base}-${medium}` : base;
      let slug = wanted;
      if (wanted === base && baseIsFree) {
        baseIsFree = false;
      } else {
        for (let n = 2; taken.has(slug); n++) slug = `${wanted}-${n}`;
      }
      taken.add(slug);
      result.set(entry.id, slug);
    }
  }
  return result;
}
