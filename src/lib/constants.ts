/**
 * Site-wide constants for by Rachel Pierce.
 * Import from '@/lib/constants' throughout the project.
 */

import type { SisterBusiness } from '@/types';

// ── Site Identity ─────────────────────────────────────────────────────

export const SITE_NAME = 'by Rachel Pierce';
/** The live address, for the few places that need a whole URL. */
export const SITE_URL = 'https://www.byrachelpierce.com';
export const SITE_TAGLINE = 'Original Art Inspired by Island Life';
export const SITE_DESCRIPTION =
  'Original paintings, prints, and murals by Rachel Pierce. Visit our gallery on Sanibel Island, Florida.';

// ── Colours outside CSS ──────────────────────────────────────────────────

/**
 * The tokens --color-gulf and --color-paper from src/app/globals.css, for the
 * places CSS variables do not reach: the web manifest and the share image.
 * tests/seo/plumbing.test.ts keeps them equal to the tokens.
 */
export const GULF_HEX = '#0a2b38';
export const PAPER_HEX = '#fdf6f0';

// ── External Shop (Lightspeed) ──────────────────────────────────────────

export const SHOP_URL = 'https://store33134078.company.site/';

// ── Gallery Location ─────────────────────────────────────────────────────

export const GALLERY_NAME = 'Rachel Pierce Art Gallery';
export const GALLERY_ADDRESS = '1571 Periwinkle Way, Sanibel Island, FL 33957';
export const GALLERY_PHONE = '';
export const GALLERY_EMAIL = '';

// ── Social Links ─────────────────────────────────────────────────────

export const SOCIAL = {
  instagram: 'https://www.instagram.com/by_rachelpierce/',
  facebook: 'https://www.facebook.com/byrachelpierce',
  youtube: 'https://www.youtube.com/@byrachelpierce',
} as const;

// ── Sister Businesses ─────────────────────────────────────────────────────

export const SISTER_BUSINESSES: SisterBusiness[] = [
  {
    name: "Pierce's Paw Paradise",
    description:
      "A beloved pet boutique on Sanibel featuring curated toys, treats, accessories, and Rachel's pet-inspired artwork.",
    address: "Jerry's Plaza, Sanibel Island",
    url: 'https://www.piercespawparadise.com',
  },
  {
    name: 'Home by Rachel Pierce',
    description:
      'Coastal home goods and island-inspired décor — bringing the beauty of Sanibel into every room.',
    address: '1626 Periwinkle Way, Sanibel Island',
    url: 'https://www.homebyrachelpierce.com',
  },
];

// ── Collection Categories ───────────────────────────────────────────────────

export const COLLECTION_CATEGORIES = [
  { label: 'Beach & Coastal', slug: 'beach-coastal' },
  { label: 'Sea Life', slug: 'sea-life' },
  { label: 'Birds & Wildlife', slug: 'birds-wildlife' },
  { label: 'Flora', slug: 'flora' },
  { label: 'Abstracts', slug: 'abstracts' },
  { label: 'Mermaids & Whimsy', slug: 'mermaids-whimsy' },
  { label: 'Watercolors', slug: 'watercolors' },
  { label: 'Line Art', slug: 'line-art' },
] as const;

export type CategorySlug = (typeof COLLECTION_CATEGORIES)[number]['slug'];

/**
 * The painting (by slug) shown as each category's cover on the collection page.
 * Interim choices made by the operator on 2026-12-23, to be replaced from
 * Rachel's photos (Jira BRP-27). If a painting is not in the database, the
 * category falls back to its first painting by title.
 */
export const CATEGORY_COVERS: Partial<Record<CategorySlug, string>> = {
  'beach-coastal': 'sunset-boat',
  'sea-life': 'a-colorful-crowd',
  'birds-wildlife': 'brown-pelican-on-the-beach',
  flora: 'florida-flowers',
  abstracts: 'awash-in-blue-abstract',
  'mermaids-whimsy': 'three-mermaid-sisters',
  watercolors: 'a-gift-from-the-sea-junonia',
  'line-art': 'hello-sea-turtle',
};

// ── Art Collection ──────────────────────────────────────────────────────────

export const PAGE_SIZE = 24;

/**
 * Tag categories the filter panel never offers. "Products Available" is the
 * gallery's own merchandising data (which products carry a design), not
 * something a visitor browses by. A link that already filters by such a tag
 * still works.
 */
export const HIDDEN_FILTER_TAG_CATEGORIES: readonly string[] = ['Products Available'];

/**
 * Tag categories that do not count when ranking "More like this": nearly every
 * painting shares some of their tags, which would drown out the subject.
 */
export const RELATED_EXCLUDED_TAG_CATEGORIES: readonly string[] = [
  ...HIDDEN_FILTER_TAG_CATEGORIES,
  'Color Palette',
];

/**
 * Maps each marketing category slug to the database filters that define it.
 * A painting belongs to a category when ANY of these match:
 * - `tags`: it carries one of these tag names
 * - `tagCategories`: it carries any tag in one of these tag categories (the
 *   gallery adds tags through its admin page, so a rule by tag category keeps
 *   working as the tag list grows; DECISIONS D25)
 * - `medium` / `formatType`: the painting's column equals this value
 * `excludeTags` removes named tags from the set a `tagCategories` rule gathers.
 */
export interface CategoryRule {
  tags?: string[];
  tagCategories?: string[];
  excludeTags?: string[];
  medium?: string;
  formatType?: string;
}

export const CATEGORY_TAG_MAP: Record<string, CategoryRule> = {
  'beach-coastal': {
    tags: [
      'Beach / shore',
      'Ocean / open water',
      'Sunset / sunrise',
      'Dock / harbor',
      'Boats',
      'Sailboat',
      'Fish houses / docks',
      'Sanibel Causeway',
    ],
  },
  'sea-life': {
    tagCategories: ['Sea Life - Animals', 'Sea Life - Fish', 'Sea Life - Elements'],
  },
  'birds-wildlife': {
    tagCategories: ['Birds', 'Wildlife / Other'],
    // "Wildlife / Other" also holds the whimsy subjects and some coastal objects.
    excludeTags: [
      'Mermaids',
      'Lighthouses',
      'Beach umbrellas / chairs',
      'Dragon',
      'Boats',
      'Sailboat',
      'Fish houses / docks',
      'Sanibel Causeway',
      'Chapel by the Sea',
      'Church',
      'Truck',
      'Bikes',
    ],
  },
  flora: {
    tagCategories: ['Flora'],
  },
  abstracts: {
    formatType: 'Abstract',
  },
  'mermaids-whimsy': {
    tags: ['Mermaids', 'Beach umbrellas / chairs', 'Lighthouses', 'Dragon'],
  },
  watercolors: {
    medium: 'Watercolor',
  },
  'line-art': {
    formatType: 'Line art',
  },
};

// ── Navigation ────────────────────────────────────────────────────────────

export interface NavItem {
  label: string;
  href: string;
  /** Leaves this site: opens in a new tab and is marked as such. */
  external?: boolean;
  children?: readonly NavItem[];
}

/** The page list for the header, the mobile menu and the footer, in order. */
export const NAV_ITEMS: readonly NavItem[] = [
  {
    label: 'Collection',
    href: '/collection',
    children: [
      ...COLLECTION_CATEGORIES.map((c) => ({
        label: c.label,
        href: `/collection/${c.slug}`,
      })),
      { label: 'View all', href: '/collection' },
    ],
  },
  { label: 'Murals', href: '/murals' },
  { label: 'Mural Trail', href: '/murals/trail' },
  { label: 'Story', href: '/story' },
  { label: 'Press', href: '/press' },
  { label: 'Visit', href: '/visit' },
  { label: 'Commissions', href: '/custom' },
  { label: 'Contact', href: '/contact' },
  { label: 'Shop', href: SHOP_URL, external: true },
];
