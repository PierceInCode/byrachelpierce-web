import { describe, expect, it } from 'vitest';
import { getAvailableAsText, groupSubjectTags, parseTagIds } from '@/lib/painting-tags';

const tag = (tagId: number, categoryName: string, tagName: string) => ({
  tagId,
  categoryName,
  tagName,
});
const products = (...names: string[]) => names.map((n, i) => tag(i, 'Products Available', n));

describe('getAvailableAsText', () => {
  it('lists the products as a sentence, without the original or book illustrations', () => {
    expect(getAvailableAsText(products('Paper print'))).toBe('Available as paper print');
    expect(
      getAvailableAsText(
        products('Original painting', 'Paper print', 'Canvas print', 'Book illustration'),
      ),
    ).toBe('Available as paper print and canvas print');
    expect(
      getAvailableAsText(products('Paper print', 'Framed print', 'Canvas print', 'Greeting cards')),
    ).toBe('Available as paper print, framed print, canvas print and greeting cards');
  });

  it('is null when there is nothing to list', () => {
    expect(getAvailableAsText([])).toBeNull();
    expect(getAvailableAsText(products('Original painting', 'Book illustration'))).toBeNull();
    expect(getAvailableAsText([tag(1, 'Birds', 'Herons')])).toBeNull();
  });
});

describe('parseTagIds', () => {
  it('reads one value or several, and drops anything that is not an id', () => {
    expect(parseTagIds(undefined)).toEqual([]);
    expect(parseTagIds('21')).toEqual([21]);
    expect(parseTagIds(['1,2', '3'])).toEqual([1, 2, 3]);
    expect(parseTagIds('1,abc,,-2,0,1.5')).toEqual([1]);
  });
});

describe('groupSubjectTags', () => {
  it('groups in stored order and leaves out product tags', () => {
    const herons = tag(14, 'Birds', 'Herons');
    const pelicans = tag(13, 'Birds', 'Pelicans');
    const warm = tag(68, 'Color Palette', 'Warm tones');
    expect(groupSubjectTags([herons, pelicans, warm, ...products('Paper print')])).toEqual([
      { name: 'Birds', tags: [herons, pelicans] },
      { name: 'Color Palette', tags: [warm] },
    ]);
  });
});
