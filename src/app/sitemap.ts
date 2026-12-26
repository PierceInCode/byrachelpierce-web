/**
 * sitemap.ts — App Router sitemap convention (emits /sitemap.xml).
 *
 * Enumerates every public page plus every published painting detail page.
 * Painting URLs are shaped `/collection/painting/<slug>`, with slugs read
 * live from the DB (never hardcoded — the M4 sitemap-vs-db gate compares
 * this count against the live database).
 *
 * The trail status/check-in API routes are intentionally absent (they are
 * disallowed in robots.ts); this file lists crawlable public content only.
 */

import type { MetadataRoute } from 'next';
import { COLLECTION_CATEGORIES, SITE_URL } from '@/lib/constants';
import { getAllPaintingSlugs } from '@/lib/art-service';

// Public, statically-routed pages (no dynamic segment).
const STATIC_PATHS = [
  '/',
  '/collection',
  '/murals',
  '/murals/trail',
  '/contact',
  '/custom',
  '/press',
  '/story',
  '/visit',
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const slugs = await getAllPaintingSlugs();

  const staticEntries: MetadataRoute.Sitemap = STATIC_PATHS.map((path) => ({
    url: path === '/' ? SITE_URL : `${SITE_URL}${path}`,
  }));

  const categoryEntries: MetadataRoute.Sitemap = COLLECTION_CATEGORIES.map((c) => ({
    url: `${SITE_URL}/collection/${c.slug}`,
  }));

  const paintingEntries: MetadataRoute.Sitemap = slugs.map((slug) => ({
    url: `${SITE_URL}/collection/painting/${slug}`,
  }));

  return [...staticEntries, ...categoryEntries, ...paintingEntries];
}
