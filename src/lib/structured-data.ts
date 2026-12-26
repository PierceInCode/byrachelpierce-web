/**
 * Structured data (schema.org JSON-LD) for search engines. It states only what
 * the catalogue holds: no price or offer, and no field for a missing value.
 */

import type { PaintingWithTags } from '@/types';
import { artUrl } from './art-url';
import type { CollectionCategory } from './category-rules';
import { SITE_URL } from './constants';
import { getSubjectTags } from './painting-tags';

const absolute = (path: string) => new URL(path, SITE_URL).href;
const inches = (value: number) => ({ '@type': 'QuantitativeValue', value, unitCode: 'INH' });

/** The painting and its breadcrumb; `category` is the one the visible breadcrumb names. */
export function paintingJsonLd(painting: PaintingWithTags, category: CollectionCategory | null) {
  const url = absolute(`/collection/painting/${painting.slug}`);
  const keywords = getSubjectTags(painting.tags).map((tag) => tag.tagName);
  const crumbs = [
    { name: 'Collection', item: absolute('/collection') },
    ...(category ? [{ name: category.label, item: absolute(`/collection/${category.slug}`) }] : []),
    { name: painting.title, item: url },
  ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'VisualArtwork',
        name: painting.title,
        url,
        ...(painting.webImagePath && { image: absolute(artUrl(painting.webImagePath)) }),
        creator: { '@type': 'Person', name: 'Rachel Pierce' },
        ...(painting.medium && { artMedium: painting.medium }),
        ...(painting.yearCreated && { dateCreated: painting.yearCreated }),
        ...(painting.widthIn &&
          painting.heightIn && {
            width: inches(painting.widthIn),
            height: inches(painting.heightIn),
          }),
        ...(keywords.length > 0 && { keywords: keywords.join(', ') }),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map((crumb, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          ...crumb,
        })),
      },
    ],
  };
}

/** JSON for a <script> tag, with "<" escaped so no text in it can close the tag. */
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
