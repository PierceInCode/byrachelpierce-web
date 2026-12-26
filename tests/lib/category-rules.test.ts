import { describe, expect, it } from 'vitest';
import { getBreadcrumbCategory } from '@/lib/category-rules';

const slugFor = (
  tags: [categoryName: string, tagName: string][],
  columns: { medium?: string; formatType?: string } = {},
) =>
  getBreadcrumbCategory({
    medium: columns.medium ?? null,
    formatType: columns.formatType ?? null,
    tags: tags.map(([categoryName, tagName], i) => ({ tagId: i + 1, categoryName, tagName })),
  })?.slug;

describe('getBreadcrumbCategory', () => {
  const turtle: [string, string] = ['Sea Life - Animals', 'Sea turtles'];
  const octopus: [string, string] = ['Sea Life - Animals', 'Octopus'];
  const beach: [string, string] = ['Scene / Setting', 'Beach / shore'];

  it('picks the category that gathers the most tags, not the first in the site order', () => {
    expect(slugFor([beach])).toBe('beach-coastal');
    expect(slugFor([beach, turtle, octopus])).toBe('sea-life');
  });

  it('gives a tie to the subject over the setting, whatever the order of the tags', () => {
    const heron: [string, string] = ['Birds', 'Herons'];
    expect(slugFor([beach, turtle])).toBe('sea-life');
    expect(slugFor([turtle, beach])).toBe('sea-life');
    expect(slugFor([beach, heron])).toBe('birds-wildlife');
  });

  it('keeps Beach & Coastal for setting tags alone, or when they outnumber the subject', () => {
    const sunset: [string, string] = ['Scene / Setting', 'Sunset / sunrise'];
    expect(slugFor([beach, sunset])).toBe('beach-coastal');
    expect(slugFor([beach, sunset, turtle])).toBe('beach-coastal');
  });

  it('settles any other tie by the site order', () => {
    expect(slugFor([['Birds', 'Herons'], turtle])).toBe('sea-life');
    expect(
      slugFor([
        ['Flora', 'Palm trees'],
        ['Birds', 'Herons'],
      ]),
    ).toBe('birds-wildlife');
  });

  it('counts a medium or format as one match', () => {
    expect(slugFor([turtle], { medium: 'Watercolor' })).toBe('sea-life');
    expect(slugFor([turtle, octopus], { formatType: 'Abstract' })).toBe('sea-life');
  });

  it('matches by medium and by format', () => {
    expect(slugFor([], { medium: 'Watercolor' })).toBe('watercolors');
    expect(slugFor([], { formatType: 'Abstract' })).toBe('abstracts');
    expect(slugFor([], { formatType: 'Line art' })).toBe('line-art');
  });

  it('honours the tags a rule excludes', () => {
    expect(slugFor([['Wildlife / Other', 'Cats']])).toBe('birds-wildlife');
    expect(slugFor([['Wildlife / Other', 'Mermaids']])).toBe('mermaids-whimsy');
  });

  it('is null when no category fits', () => {
    expect(getBreadcrumbCategory({ medium: 'Mixed media', formatType: null, tags: [] })).toBeNull();
    expect(slugFor([['Color Palette', 'Warm tones']])).toBeUndefined();
  });
});
