import { describe, expect, it } from 'vitest';
import {
  updateRedirects,
  type RedirectPainting,
  type RedirectTable,
} from '../../scripts/lib/painting-redirects';

const p = (
  sourceId: number,
  title: string,
  slug: string,
  medium: string | null = 'Acrylic on canvas',
): RedirectPainting => ({ sourceId, title, slug, medium });

const update = (input: {
  table?: RedirectTable;
  previous: RedirectPainting[];
  older?: RedirectPainting[][];
  next: RedirectPainting[];
  sourceTitles?: [number, string][];
}) =>
  updateRedirects({
    table: input.table ?? {},
    older: input.older ?? [],
    previous: input.previous,
    next: input.next,
    sourceTitles: new Map(input.sourceTitles ?? []),
  });

describe('updateRedirects', () => {
  it('adds old -> new for a changed address and nothing for an unchanged one', () => {
    const { table, report } = update({
      previous: [p(1, 'Egret', 'egret_product'), p(2, 'Low Tide', 'low-tide')],
      next: [p(1, 'Egret', 'egret'), p(2, 'Low Tide', 'low-tide')],
    });
    expect(table).toEqual({ egret_product: 'egret' });
    expect(report.added).toEqual([{ from: 'egret_product', to: 'egret' }]);
  });

  it('sends a removed duplicate to the kept painting with the same title', () => {
    const { table } = update({
      previous: [
        p(1, 'Sanibel Bobcat', 'bobcat_watercolor', 'Watercolor'),
        p(2, 'Sanibel Bobcat Watercolor', 'bobcat_watercolor-2', 'Watercolor'),
      ],
      next: [p(1, 'Sanibel Bobcat', 'sanibel-bobcat', 'Watercolor')],
      sourceTitles: [[2, '*DUPE*Sanibel Bobcat Watercolor']],
    });
    expect(table).toEqual({
      bobcat_watercolor: 'sanibel-bobcat',
      'bobcat_watercolor-2': 'sanibel-bobcat',
    });
  });

  it("uses the removed painting's corrected title at the source, not only its old one", () => {
    const { table } = update({
      previous: [p(74, 'Courageous Turtle', 'courageous-turtle', 'Mixed media')],
      next: [p(331, 'Soaring Sea Turtle', 'soaring-sea-turtle')],
      sourceTitles: [[74, '*DUPE*Soaring Sea Turtle']],
    });
    expect(table).toEqual({ 'courageous-turtle': 'soaring-sea-turtle' });
  });

  it('falls back to the titles both had before when the kept one has been renamed', () => {
    const { table } = update({
      previous: [
        p(442, 'Pelican on Shore Watercolor', 'pelican_watercolor', 'Watercolor'),
        p(515, 'Pelican on Shore Watercolor', 'pelican_watercolor-2', 'Watercolor'),
      ],
      next: [p(442, 'Heron On The Shore', 'heron-on-the-shore', 'Watercolor')],
      sourceTitles: [[515, '*DUPE*Pelican on Shore Watercolor']],
    });
    expect(table['pelican_watercolor-2']).toBe('heron-on-the-shore');
  });

  it('matches a title whose words are run together', () => {
    const { table } = update({
      previous: [p(91, 'DogsPlayingPoker', 'dogsplayingpoker')],
      next: [p(46, 'Dogs Playing Poker', 'dogs-playing-poker')],
    });
    expect(table).toEqual({ dogsplayingpoker: 'dogs-playing-poker' });
  });

  it('strips a trailing medium word from either title', () => {
    const { table } = update({
      previous: [p(9, 'Egret Acrylic on Canvas', 'egret-old')],
      next: [p(1, 'Egret', 'egret')],
    });
    expect(table).toEqual({ 'egret-old': 'egret' });
  });

  it('sends a removed painting to the collection when no twin, or more than one, matches', () => {
    const { table, report } = update({
      previous: [p(8, 'Reef', 'reef-old'), p(9, 'Egret', 'egret-old')],
      next: [
        p(1, 'Egret', 'egret-acrylic-on-canvas'),
        p(2, 'Egret', 'egret-watercolor', 'Watercolor'),
      ],
    });
    expect(table).toEqual({ 'egret-old': '/collection', 'reef-old': '/collection' });
    expect(report.toCollection.map((r) => r.slug)).toEqual(['reef-old', 'egret-old']);
  });

  it('never removes an entry, and collapses A -> B -> C to A -> C', () => {
    const { table, report } = update({
      table: { a: 'b', z: '/collection' },
      previous: [p(1, 'B', 'b')],
      next: [p(1, 'C', 'c')],
    });
    expect(table).toEqual({ a: 'c', b: 'c', z: '/collection' });
    expect(report.collapsed).toEqual([{ from: 'a', to: 'c' }]);
  });

  it('collapses to the collection when the painting at the end of the chain is removed', () => {
    const { table } = update({ table: { a: 'b' }, previous: [p(1, 'B', 'b')], next: [] });
    expect(table).toEqual({ a: '/collection', b: '/collection' });
  });

  it('drops the redirect for an address that is live again, and says so', () => {
    const { table, report } = update({
      table: { a: 'b' },
      previous: [p(1, 'B', 'b')],
      next: [p(1, 'A', 'a')],
    });
    expect(table).toEqual({ b: 'a' });
    expect(report.dropped).toEqual([{ from: 'a', to: 'a' }]);
  });

  it('follows the painting, not the address, when another painting takes the old address', () => {
    const { table } = update({
      table: { a: 'b' },
      previous: [p(1, 'B', 'b'), p(2, 'X', 'x')],
      next: [p(1, 'C', 'c'), p(2, 'B', 'b')],
    });
    // "a" was painting 1, so it goes to "c"; "b" is painting 2's page now.
    expect(table).toEqual({ a: 'c', x: 'b' });
  });

  it('takes in addresses from older catalogues, the newer catalogue winning', () => {
    const { table } = update({
      older: [[p(1, 'Shine', 'shine-typo'), p(2, 'Gone', 'gone')]],
      previous: [p(1, 'Shine', 'shine_product')],
      next: [p(1, 'Shine', 'shine')],
    });
    expect(table).toEqual({ gone: '/collection', 'shine-typo': 'shine', shine_product: 'shine' });
  });

  it('changes nothing on a second run', () => {
    const next = [p(1, 'Egret', 'egret')];
    const first = update({ previous: [p(1, 'Egret', 'egret_product')], next });
    const second = update({ table: first.table, previous: next, next });
    expect(second.table).toEqual(first.table);
    expect(second.report).toEqual({
      added: [],
      toCollection: [],
      collapsed: [],
      dropped: [],
      dangling: [],
    });
  });

  it('reports an entry whose destination is not a current address', () => {
    const { table, report } = update({
      table: { a: 'nowhere' },
      previous: [],
      next: [p(1, 'B', 'b')],
    });
    expect(table).toEqual({ a: 'nowhere' });
    expect(report.dangling).toEqual([{ from: 'a', to: 'nowhere' }]);
  });
});
