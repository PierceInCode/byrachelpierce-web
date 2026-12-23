/**
 * The atlas is named after its contents, like the painting images, so a rebuilt
 * atlas gets a new address: sync-art-blob skips names the host already has.
 */

import { createHash } from 'node:crypto';

/** `atlas-<first 8 hex of the SHA-256 of the JPEG>.jpg`. */
export function atlasFileName(jpeg: Uint8Array): string {
  return `atlas-${createHash('sha256').update(jpeg).digest('hex').slice(0, 8)}.jpg`;
}

/** The atlas images among `names` that earlier builds left behind. */
export function staleAtlasFiles(names: string[], current: string): string[] {
  return names.filter((name) => /^atlas.*\.jpg$/.test(name) && name !== current);
}
