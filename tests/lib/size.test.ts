import { describe, expect, it } from 'vitest';
import { formatPaintingSize, type PaintingSize } from '@/lib/size';

const size = (values: Partial<PaintingSize>) =>
  formatPaintingSize({ widthIn: null, heightIn: null, depthIn: null, ...values });

describe('formatPaintingSize', () => {
  it('gives the inches, width first, with no trailing zeros', () => {
    expect(size({ widthIn: 24, heightIn: 36 })).toBe('24 × 36 in');
    expect(size({ widthIn: 24.5, heightIn: 36.0 })).toBe('24.5 × 36 in');
  });

  it('adds the depth when it is known', () => {
    expect(size({ widthIn: 24, heightIn: 36, depthIn: 1.5 })).toBe('24 × 36 × 1.5 in');
  });

  it('is null unless both sides were measured', () => {
    expect(size({})).toBeNull();
    expect(size({ widthIn: 24 })).toBeNull();
    expect(size({ heightIn: 36, depthIn: 1.5 })).toBeNull();
  });

  it('never falls back to the size range', () => {
    const row = { widthIn: null, heightIn: null, depthIn: null, physicalSize: 'Medium (16-30in)' };
    expect(formatPaintingSize(row)).toBeNull();
  });
});
