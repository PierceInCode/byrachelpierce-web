import { describe, expect, it } from 'vitest';
import { formatPaintingSize, type PaintingSize } from '@/lib/size';

const size = (values: Partial<PaintingSize>) =>
  formatPaintingSize({
    widthIn: null,
    heightIn: null,
    depthIn: null,
    physicalSize: null,
    ...values,
  });

describe('formatPaintingSize', () => {
  it('gives the inches, width first, with no trailing zeros', () => {
    expect(size({ widthIn: 24, heightIn: 36 })).toBe('24 × 36 in');
    expect(size({ widthIn: 24.5, heightIn: 36.0 })).toBe('24.5 × 36 in');
  });

  it('adds the depth when it is known', () => {
    expect(size({ widthIn: 24, heightIn: 36, depthIn: 1.5 })).toBe('24 × 36 × 1.5 in');
  });

  it('prefers the inches to a range that disagrees', () => {
    expect(size({ widthIn: 20, heightIn: 20, physicalSize: 'Large (30-48in)' })).toBe('20 × 20 in');
  });

  it.each([
    ['Mini (under 8in)', 'Mini (under 8 in)'],
    ['Small (8-16in)', 'Small (8–16 in)'],
    ['Medium (16-30in)', 'Medium (16–30 in)'],
    ['Large (30-48in)', 'Large (30–48 in)'],
    ['Extra large (48in+)', 'Extra large (48 in and up)'],
    ['Mural scale', 'Mural scale'],
    ['About a yard (ish)', 'About a yard (ish)'],
  ])('tidies the range "%s"', (stored, shown) => {
    expect(size({ physicalSize: stored })).toBe(shown);
  });

  it('uses the range when only one side was measured', () => {
    expect(size({ widthIn: 24, physicalSize: 'Medium (16-30in)' })).toBe('Medium (16–30 in)');
    expect(size({ heightIn: 24 })).toBeNull();
  });

  it('is null when nothing is known', () => {
    expect(size({})).toBeNull();
    expect(size({ depthIn: 1.5, physicalSize: ' ' })).toBeNull();
  });
});
