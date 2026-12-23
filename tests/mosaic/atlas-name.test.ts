import { describe, expect, it } from 'vitest';
import { atlasFileName, staleAtlasFiles } from '../../scripts/mosaic/atlas-name';

describe('atlasFileName', () => {
  it('carries the first 8 hex characters of the SHA-256 of the bytes', () => {
    // SHA-256("abc") starts ba7816bf.
    expect(atlasFileName(Buffer.from('abc'))).toBe('atlas-ba7816bf.jpg');
  });

  it('changes when the bytes change', () => {
    expect(atlasFileName(Buffer.from('abd'))).not.toBe(atlasFileName(Buffer.from('abc')));
  });
});

describe('staleAtlasFiles', () => {
  it('picks every atlas image except the current one', () => {
    const names = ['atlas.jpg', 'atlas-00000000.jpg', 'atlas-ba7816bf.jpg', 'other.jpg'];
    expect(staleAtlasFiles(names, 'atlas-ba7816bf.jpg')).toEqual([
      'atlas.jpg',
      'atlas-00000000.jpg',
    ]);
  });
});
