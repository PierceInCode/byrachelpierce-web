/**
 * Renaming the local painting images to match their page addresses (Jira
 * BRP-15). The picture is unchanged, so the content hash in the name stays.
 */

import { existsSync, readFileSync, renameSync } from 'node:fs';
import path from 'node:path';

/** `web/abirdersdream-88fc976a.jpg` + `a-birders-dream` -> `web/a-birders-dream-88fc976a.jpg`. */
export function renamedImagePath(imagePath: string, slug: string): string {
  const match = /^(.*\/)?[^/]*-([0-9a-f]{8}\.[^./]+)$/.exec(imagePath);
  if (!match) throw new Error(`image name has no 8-character hash: ${imagePath}`);
  return `${match[1] ?? ''}${slug}-${match[2]}`;
}

export interface ImageRename {
  /** Names the file may have now, most likely first. */
  from: string[];
  to: string;
}

export interface RenameResult {
  renamed: number;
  /** Files that had the new name before this run. */
  already: number;
  /** New names for which no file was found under any name. */
  missing: string[];
}

/**
 * Carry out the plan inside `artDir`. Every target is checked first: if one
 * exists with different bytes, this throws and nothing has been renamed.
 */
export function renameImages(plan: ImageRename[], artDir: string): RenameResult {
  const result: RenameResult = { renamed: 0, already: 0, missing: [] };
  const moves: [string, string][] = [];
  for (const { from, to } of plan) {
    const target = path.join(artDir, to);
    const current = from
      .filter((name) => name !== to)
      .map((name) => path.join(artDir, name))
      .find((file) => existsSync(file));
    if (existsSync(target)) {
      if (current && !readFileSync(current).equals(readFileSync(target)))
        throw new Error(`REFUSED: ${target} already exists and is a different image.`);
      result.already++;
    } else if (current) {
      moves.push([current, target]);
    } else {
      result.missing.push(to);
    }
  }
  for (const [current, target] of moves) {
    renameSync(current, target);
    result.renamed++;
  }
  return result;
}
