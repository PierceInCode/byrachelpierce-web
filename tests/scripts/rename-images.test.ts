import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { renamedImagePath, renameImages } from '../../scripts/lib/rename-images';

let dir: string;
const put = (name: string, bytes: string) => writeFileSync(join(dir, name), bytes);
const read = (name: string) => readFileSync(join(dir, name), 'utf8');

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'brp-rename-'));
  mkdirSync(join(dir, 'web'));
  mkdirSync(join(dir, 'thumbs'));
});

describe('renamedImagePath', () => {
  it('keeps the folder, the 8-character hash and the extension', () => {
    expect(renamedImagePath('web/abirdersdream-88fc976a.jpg', 'a-birders-dream')).toBe(
      'web/a-birders-dream-88fc976a.jpg',
    );
    expect(renamedImagePath('thumbs/x_product-00ff00ff.png', 'x')).toBe('thumbs/x-00ff00ff.png');
  });

  it('refuses a name with no hash instead of inventing one', () => {
    expect(() => renamedImagePath('web/no-hash.jpg', 'x')).toThrow(/no-hash/);
  });
});

describe('renameImages', () => {
  const step = { from: ['web/old-aaaaaaaa.jpg'], to: 'web/new-aaaaaaaa.jpg' };

  it('renames, leaves other files alone, and does nothing the second time', () => {
    put('web/old-aaaaaaaa.jpg', 'one');
    put('web/duplicate-bbbbbbbb.jpg', 'two');
    expect(renameImages([step], dir)).toEqual({ renamed: 1, already: 0, missing: [] });
    expect(readdirSync(join(dir, 'web')).sort()).toEqual([
      'duplicate-bbbbbbbb.jpg',
      'new-aaaaaaaa.jpg',
    ]);
    expect(read('web/new-aaaaaaaa.jpg')).toBe('one');
    expect(renameImages([step], dir)).toEqual({ renamed: 0, already: 1, missing: [] });
  });

  it('tries each known earlier name', () => {
    put('web/older-aaaaaaaa.jpg', 'one');
    const plan = [{ ...step, from: ['web/old-aaaaaaaa.jpg', 'web/older-aaaaaaaa.jpg'] }];
    expect(renameImages(plan, dir).renamed).toBe(1);
  });

  it('refuses when the new name holds different bytes, before renaming anything', () => {
    put('thumbs/a-cccccccc.jpg', 'three');
    put('web/old-aaaaaaaa.jpg', 'one');
    put('web/new-aaaaaaaa.jpg', 'different');
    const plan = [{ from: ['thumbs/a-cccccccc.jpg'], to: 'thumbs/b-cccccccc.jpg' }, step];
    expect(() => renameImages(plan, dir)).toThrow(/new-aaaaaaaa\.jpg/);
    expect(readdirSync(join(dir, 'thumbs'))).toEqual(['a-cccccccc.jpg']);
    expect(read('web/old-aaaaaaaa.jpg')).toBe('one');
  });

  it('accepts a target that already holds the same bytes and deletes nothing', () => {
    put('web/old-aaaaaaaa.jpg', 'one');
    put('web/new-aaaaaaaa.jpg', 'one');
    expect(renameImages([step], dir)).toEqual({ renamed: 0, already: 1, missing: [] });
    expect(readdirSync(join(dir, 'web'))).toHaveLength(2);
  });

  it('lists a file it cannot find', () => {
    expect(renameImages([step], dir).missing).toEqual(['web/new-aaaaaaaa.jpg']);
  });
});
