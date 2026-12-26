import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PaintingWithTags } from '@/types';
import { COLLECTION_CATEGORIES } from '@/lib/constants';
import { paintingJsonLd, serializeJsonLd } from '@/lib/structured-data';

const SEA_LIFE = COLLECTION_CATEGORIES.find((c) => c.slug === 'sea-life')!;

const full: PaintingWithTags = {
  id: 1,
  title: "Matthew's Turtle",
  slug: 'matthews-turtle',
  medium: 'Acrylic on canvas',
  formatType: 'Original painting',
  location: 'Sanibel Island',
  physicalSize: 'Medium (16-30in)',
  widthIn: 24,
  heightIn: 36,
  depthIn: null,
  yearCreated: '2024',
  availability: 'Available - original for sale',
  series: null,
  notes: null,
  widthPx: 5323,
  heightPx: 2639,
  orientation: 'Landscape',
  webImagePath: 'web/matthews-turtle.jpg',
  thumbPath: null,
  createdAt: null,
  updatedAt: null,
  tags: [
    { tagId: 3, categoryName: 'Scene / Setting', tagName: 'Underwater' },
    { tagId: 21, categoryName: 'Sea Life - Animals', tagName: 'Sea turtles' },
    { tagId: 102, categoryName: 'Products Available', tagName: 'Paper print' },
  ],
};

afterEach(() => vi.unstubAllEnvs());

describe('paintingJsonLd', () => {
  it('describes the painting and the breadcrumb', () => {
    vi.stubEnv('NEXT_PUBLIC_ART_BASE_URL', '');
    // toEqual on the whole graph: no offer, price or other claim can slip in.
    expect(paintingJsonLd(full, SEA_LIFE)).toEqual({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'VisualArtwork',
          name: "Matthew's Turtle",
          url: 'https://byrachelpierce.com/collection/painting/matthews-turtle',
          image: 'https://byrachelpierce.com/art/web/matthews-turtle.jpg',
          creator: { '@type': 'Person', name: 'Rachel Pierce' },
          artMedium: 'Acrylic on canvas',
          dateCreated: '2024',
          width: { '@type': 'QuantitativeValue', value: 24, unitCode: 'INH' },
          height: { '@type': 'QuantitativeValue', value: 36, unitCode: 'INH' },
          keywords: 'Underwater, Sea turtles',
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'Collection',
              item: 'https://byrachelpierce.com/collection',
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: 'Sea Life',
              item: 'https://byrachelpierce.com/collection/sea-life',
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: "Matthew's Turtle",
              item: 'https://byrachelpierce.com/collection/painting/matthews-turtle',
            },
          ],
        },
      ],
    });
  });

  it('keeps an image address that is already absolute', () => {
    vi.stubEnv('NEXT_PUBLIC_ART_BASE_URL', 'https://images.example/art');
    expect(paintingJsonLd(full, null)['@graph'][0]).toMatchObject({
      image: 'https://images.example/art/web/matthews-turtle.jpg',
    });
  });

  it('leaves out every field the catalogue has no value for', () => {
    const bare = {
      ...full,
      medium: null,
      yearCreated: null,
      heightIn: null,
      webImagePath: null,
      tags: [],
    };
    const [artwork, breadcrumb] = paintingJsonLd(bare, null)['@graph'];
    expect(Object.keys(artwork)).toEqual(['@type', 'name', 'url', 'creator']);
    expect(breadcrumb).toMatchObject({
      itemListElement: [{ name: 'Collection' }, { position: 2, name: "Matthew's Turtle" }],
    });
  });
});

describe('serializeJsonLd', () => {
  it('escapes "<" so text cannot close the script tag, and still parses', () => {
    const data = { name: '</script><b>' };
    expect(serializeJsonLd(data)).not.toContain('<');
    expect(JSON.parse(serializeJsonLd(data))).toEqual(data);
  });
});
