import type { Metadata } from 'next';
import { SITE_NAME } from './constants';

/**
 * The picture src/app/opengraph-image.tsx draws. Next adds it by itself only to
 * the home page: a page in a deeper folder that sets `openGraph` loses it.
 * tests/lib/page-metadata.test.ts keeps these values equal to that file's.
 */
export const DEFAULT_SHARE_IMAGE = {
  url: '/opengraph-image',
  alt: 'Rachel Pierce, Sanibel Island, Florida',
  type: 'image/png',
  width: 1200,
  height: 630,
};

interface PageMetadataInput {
  title?: string;
  description?: string;
  /** The page's one official address, from the site root: "/story". */
  path: string;
  /** The page's own share picture; without one it gets the site's. */
  image?: string;
  imageAlt?: string;
}

/**
 * A page's metadata, with its official address (canonical) and a complete set
 * of share tags. Next replaces the root layout's `openGraph` with the page's
 * rather than merging the two, so everything is repeated here.
 *
 * The share title and description are left out on purpose: Next copies them
 * from the page's own, including the "| by Rachel Pierce" ending, which it does
 * not add to an `openGraph.title`.
 */
export function pageMetadata({
  title,
  description,
  path,
  image,
  imageAlt,
}: PageMetadataInput): Metadata {
  const ownImage = image ? { url: image, ...(imageAlt && { alt: imageAlt }) } : undefined;
  // On the home page an `images` key would switch off Next's own image tags.
  const shareImage = ownImage ?? (path === '/' ? undefined : DEFAULT_SHARE_IMAGE);
  const images = shareImage && { images: [shareImage] };

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      siteName: SITE_NAME,
      locale: 'en_US',
      type: 'website',
      url: path,
      ...images,
    },
    twitter: { card: 'summary_large_image', ...images },
  };
}

export type PageSearchParams = Record<string, string | string[] | undefined>;

/**
 * The official address of a page that reads its query string: the page number
 * from 2 up, plus the parameters in `keep` when they have exactly the value
 * given there. Searches and filters are dropped, so they all count as `base`.
 */
export function canonicalPath(
  base: string,
  sp: PageSearchParams,
  { keep = {} }: { keep?: Record<string, string> } = {},
): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(keep)) {
    if (sp[name] === value) query.set(name, value);
  }
  // Read the way the pages read it, so the address matches what is shown.
  const page = parseInt([sp.page].flat()[0] ?? '', 10);
  if (page >= 2) query.set('page', String(page));

  return query.size > 0 ? `${base}?${query}` : base;
}
