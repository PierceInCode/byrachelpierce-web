import { describe, expect, it } from 'vitest';
import { disambiguate, slugFromTitle } from '../../scripts/lib/slug';

describe('slugFromTitle', () => {
  it.each([
    ["Biking Sanibel's Paths", 'biking-sanibels-paths'],
    ['Biking Sanibel’s Paths', 'biking-sanibels-paths'],
    ['1-2-3 Jump', '1-2-3-jump'],
    ['1 2 3 Jump!', '1-2-3-jump'],
    ['SCCF Sea Water Abstract 2', 'sccf-sea-water-abstract-2'],
    ['Café Crème at Señor Ibis', 'cafe-creme-at-senor-ibis'],
    ['A Surprise Guest (Bobcat)', 'a-surprise-guest-bobcat'],
    ['Low Tide (SOLD)', 'low-tide-sold'],
    ['Butterflies & Daisies', 'butterflies-daisies'],
    ['Pink, Black, And Gray Flamingos', 'pink-black-and-gray-flamingos'],
    ['Who?', 'who'],
    ['  dogs_and_cards  ', 'dogs-and-cards'],
    ['???', ''],
  ])('%s -> %s', (title, slug) => {
    expect(slugFromTitle(title)).toBe(slug);
  });
});

describe('disambiguate', () => {
  const entry = (id: number, title: string, medium: string | null = 'Acrylic on canvas') => ({
    id,
    title,
    medium,
  });
  const slugs = (entries: Parameters<typeof disambiguate>[0]) =>
    Object.fromEntries(disambiguate(entries));

  it('leaves a title used once alone', () => {
    expect(slugs([entry(1, 'Low Tide'), entry(2, 'Egret')])).toEqual({ 1: 'low-tide', 2: 'egret' });
  });

  it('appends the medium when it tells the paintings apart', () => {
    expect(
      slugs([entry(435, 'Mangrove Cuckoo', 'Watercolor'), entry(196, 'Mangrove Cuckoo')]),
    ).toEqual({
      196: 'mangrove-cuckoo-acrylic-on-canvas',
      435: 'mangrove-cuckoo-watercolor',
    });
  });

  it('numbers in id order when the medium is the same, whatever the input order', () => {
    const a = entry(276, 'SCCF Sea Water Abstract 2');
    const b = entry(281, 'SCCF Sea Water Abstract 2');
    const expected = { 276: 'sccf-sea-water-abstract-2', 281: 'sccf-sea-water-abstract-2-2' };
    expect(slugs([a, b])).toEqual(expected);
    expect(slugs([b, a])).toEqual(expected);
  });

  it('uses the medium first and a number for what still clashes', () => {
    expect(slugs([entry(1, 'Egret'), entry(2, 'Egret', 'Watercolor'), entry(3, 'Egret')])).toEqual({
      1: 'egret-acrylic-on-canvas',
      2: 'egret-watercolor',
      3: 'egret-acrylic-on-canvas-2',
    });
  });

  it('never takes an address that belongs to another title', () => {
    expect(slugs([entry(1, 'Egret'), entry(2, 'Egret'), entry(3, 'Egret 2')])).toEqual({
      1: 'egret',
      2: 'egret-3',
      3: 'egret-2',
    });
  });

  it('copes with a missing medium and with a title that has no letters', () => {
    expect(slugs([entry(1, 'Egret', null), entry(2, 'Egret', 'Watercolor')])).toEqual({
      1: 'egret',
      2: 'egret-watercolor',
    });
    expect(slugs([entry(7, '???')])).toEqual({ 7: 'painting-7' });
  });
});
