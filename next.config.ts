import type { NextConfig } from 'next';
import { HTML_LIMITED_BOT_UA_RE } from 'next/dist/shared/lib/router/utils/html-bots';
import { COLLECTION_CATEGORIES, SITE_URL } from './src/lib/constants';
import paintingRedirects from './src/lib/redirects/painting-redirects.json';

/**
 * Wix → new-site redirect map (M1 item 3, operator-approved ESCALATIONS E6,
 * 2026-07-19). Every rule is a permanent redirect, which Next.js serves as
 * HTTP 308. External store rules point at the Lightspeed store; the literal
 * below is intentionally duplicated (Next config cannot import from
 * src/lib/constants without an alias resolver in the config context) — the
 * seo redirects unit test asserts it stays equal to SHOP_URL.
 *
 * Exported so tests/seo/redirects.test.ts can assert the exact map without
 * ESM/TS-config interop friction; redirects() below returns this same array,
 * keeping the config the single source.
 */

// keep in sync with SHOP_URL in src/lib/constants.ts
const SHOP_URL = 'https://store33134078.company.site/';

export const redirectRules = [
  // ── Internal Wix path → new-site path ──────────────────────────────────
  { source: '/custom-orders', destination: '/custom', permanent: true },
  { source: '/about-rachel-pierce', destination: '/story', permanent: true },
  { source: '/bio', destination: '/story', permanent: true },
  { source: '/events', destination: '/visit', permanent: true },
  { source: '/retail-locations', destination: '/visit', permanent: true },
  { source: '/social-media', destination: '/', permanent: true },
  { source: '/category/all-products', destination: '/collection', permanent: true },
  { source: '/watercolors', destination: '/collection/watercolors', permanent: true },
  { source: '/copy-of-2019', destination: '/collection/abstracts', permanent: true },
  { source: '/copy-of-2019-1', destination: '/collection/beach-coastal', permanent: true },
  { source: '/copy-of-2019-2', destination: '/collection/birds-wildlife', permanent: true },
  { source: '/copy-of-2019-3', destination: '/collection/birds-wildlife', permanent: true },
  { source: '/copy-of-2019-4', destination: '/collection/sea-life', permanent: true },
  { source: '/copy-of-2019-5', destination: '/collection/flora', permanent: true },
  { source: '/copy-of-2019-6', destination: '/collection', permanent: true },
  { source: '/copy-of-2019-7', destination: '/collection/sea-life', permanent: true },
  { source: '/copy-of-2019-8', destination: '/collection/mermaids-whimsy', permanent: true },
  { source: '/copy-of-2019-9', destination: '/collection/sea-life', permanent: true },
  { source: '/copy-of-2019-10', destination: '/collection/flora', permanent: true },
  { source: '/copy-of-2019-11', destination: '/collection/sea-life', permanent: true },
  { source: '/copy-of-2019-12', destination: '/collection/sea-life', permanent: true },
  { source: '/copy-of-2019-13', destination: '/collection/sea-life', permanent: true },
  { source: '/copy-of-2019-14', destination: '/collection/sea-life', permanent: true },
  { source: '/copy-of-2019-15', destination: '/collection/birds-wildlife', permanent: true },
  { source: '/copy-of-octopus', destination: '/collection/line-art', permanent: true },
  { source: '/2018', destination: '/collection', permanent: true },
  { source: '/2019', destination: '/collection', permanent: true },
  { source: '/2020', destination: '/collection', permanent: true },
  { source: '/privacy-policy', destination: '/', permanent: true },
  { source: '/return-policy', destination: '/', permanent: true },
  { source: '/shipping-policy', destination: '/', permanent: true },
  { source: '/blog', destination: '/press', permanent: true },
  // Wildcard: any blog subpath (categories, individual posts) → press.
  { source: '/blog/:path*', destination: '/press', permanent: true },
  // Wildcard: blanket for all 55 old Wix blog posts under /post/*.
  { source: '/post/:slug*', destination: '/press', permanent: true },

  // ── External Wix path → Lightspeed store ───────────────────────────────
  { source: '/shop', destination: SHOP_URL, permanent: true },
  { source: '/online-store', destination: SHOP_URL, permanent: true },
  { source: '/items', destination: SHOP_URL, permanent: true },
  { source: '/jewelry', destination: SHOP_URL, permanent: true },
] as const;

/** Category pages that were merged into another one: Florals and Palm Trees are now Flora. */
export const categoryRedirectRules = [
  { source: '/collection/florals', destination: '/collection/flora', permanent: true },
  { source: '/collection/palm-trees', destination: '/collection/flora', permanent: true },
] as const;

// BRP-36: the unfinished AR page is hidden until post-launch, BRP-54 brings it back.
export const hiddenPageRedirectRules = [
  { source: '/ar', destination: '/collection', permanent: true },
] as const;

/**
 * Old painting addresses → where each one goes now. The table is written by
 * scripts/import-catalogue.ts whenever a title correction moves a page; its
 * values are painting slugs, or a path starting with "/" (the collection).
 */
export const paintingRedirectRules = Object.entries(paintingRedirects).map(([from, to]) => ({
  source: `/collection/painting/${from}`,
  destination: to.startsWith('/') ? to : `/collection/painting/${to}`,
  permanent: true,
}));

/**
 * Sends /collection/<unknown category> to an address with no route, so the
 * server answers with the 404 page as whole HTML; the visitor's address stays.
 * The category page can't do this itself: notFound() during rendering sends an
 * empty page that only JavaScript fills in, and `dynamicParams = false` has no
 * effect on a force-dynamic page.
 *
 * The "." lets /collection/<category>.rsc through, the form a link click's data
 * request can take on Vercel. Next never routes a folder that starts with "_".
 */
export const unknownCategoryRewrite = {
  source: `/collection/:category((?!(?:${COLLECTION_CATEGORIES.map((c) => c.slug).join('|')})(?:\\.|$))[^/]+)`,
  destination: '/_unknown-category',
};

/**
 * Crawlers that get a page's title, description and canonical in the <head>
 * (BRP-39). On pages rendered per request Next otherwise sends those late, in
 * the <body>, where Google does not honour a canonical. Visitors still get the
 * faster form. Setting this replaces Next's own list, so it is built from it;
 * Googlebot is the one search engine that list leaves out.
 */
const headMetadataBots = new RegExp(
  [
    HTML_LIMITED_BOT_UA_RE.source,
    'Googlebot',
    'Bingbot',
    'DuckDuckBot',
    'Applebot',
    'YandexBot',
    'Baiduspider',
  ].join('|'),
  'i',
);

/**
 * What the site loads, as a Content-Security-Policy. Sent as Report-Only: the
 * browser logs violations to its console and blocks nothing.
 */
function contentSecurityPolicy(): string {
  // Artwork: the Blob store in deployed environments, this site's own /art locally.
  const artBase = process.env.NEXT_PUBLIC_ART_BASE_URL;
  const artOrigin = artBase?.startsWith('https://') ? ` ${new URL(artBase).origin}` : '';
  // `next dev` compiles modules with eval; production code never needs it.
  const devEval = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';

  return [
    "default-src 'self'",
    // 'unsafe-inline': Next puts each page's data in inline scripts. The only
    // stricter option is a per-request nonce, which would end static pages.
    // va.vercel-scripts.com is Vercel Analytics' development script; in
    // production it loads from this site's own /_vercel path.
    `script-src 'self' 'unsafe-inline'${devEval} https://va.vercel-scripts.com`,
    // 'unsafe-inline': the older pages use style={{ }} and Leaflet positions
    // the murals map with inline styles.
    "style-src 'self' 'unsafe-inline'",
    // tile.openstreetmap.org serves the murals map's tiles (MuralMap.tsx); data: covers
    // small images the build inlines from Leaflet's stylesheet.
    `img-src 'self' data:${artOrigin} https://tile.openstreetmap.org`,
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

const nextConfig: NextConfig = {
  // Image optimization — artwork serves from Vercel Blob in deployed
  // environments (Architecture §6); the store subdomain is assigned per
  // project, so the pattern wildcards it.
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.public.blob.vercel-storage.com',
      },
    ],
  },
  // Strict mode for catching React issues early
  reactStrictMode: true,
  htmlLimitedBots: headMetadataBots,
  // The home page is a full-screen map with its panel in the bottom-left
  // corner, exactly where the dev-tools badge sits; it covers the panel's links
  // on a phone-sized screen, so it is switched off. Build errors still show.
  devIndicators: false,
  // 308 redirects: the Wix map (M1 item 3), merged categories, hidden pages and old painting addresses, above.
  async redirects() {
    return [
      ...redirectRules,
      ...categoryRedirectRules,
      ...hiddenPageRedirectRules,
      ...paintingRedirectRules,
    ];
  },
  async rewrites() {
    return [unknownCategoryRewrite];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Content-Security-Policy-Report-Only', value: contentSecurityPolicy() },
        ],
      },
      {
        // Every address but the official one (Vercel's own, previews, localhost)
        // asks search engines to stay away. The host is compared without a port.
        source: '/:path*',
        missing: [{ type: 'host', value: new URL(SITE_URL).host }],
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
      {
        // Kept for a year without asking again, so a changed font file needs a new name.
        source: '/fonts/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
};

export default nextConfig;
