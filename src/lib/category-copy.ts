import type { COLLECTION_CATEGORIES } from './constants';

/**
 * INTERIM TEXT. The introduction that opens each category page, also used as
 * its search description. To be replaced with Rachel's own words when they
 * arrive under docs/intake/ (Jira BRP-28).
 *
 * Until then each one only names the subject: no counts, nothing about what is
 * for sale, and no facts the catalogue does not hold.
 */
export const CATEGORY_INTROS: Record<(typeof COLLECTION_CATEGORIES)[number]['slug'], string> = {
  'beach-coastal':
    'Paintings of the shore and the water: beaches, boats, docks and the sky over the sea, by Rachel Pierce.',
  'sea-life':
    'Paintings of sea turtles, dolphins, manatees and the other creatures of the Gulf, by Rachel Pierce.',
  'birds-wildlife':
    'Paintings of birds, from pelicans to flamingos, and of other animals wild and tame, by Rachel Pierce.',
  florals: 'Paintings of flowers and other plants, by Rachel Pierce.',
  abstracts:
    'Abstract paintings by Rachel Pierce, where color and movement come before the subject.',
  'palm-trees': 'Paintings with palm trees in them, by Rachel Pierce.',
  'mermaids-whimsy':
    'Mermaids, lighthouses, beach umbrellas and other playful subjects, painted by Rachel Pierce.',
  watercolors: 'Paintings in watercolor, by Rachel Pierce.',
  'line-art': 'Line art by Rachel Pierce, where the drawn line carries the picture.',
};
