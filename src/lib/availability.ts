/**
 * Availability display rule — Architecture §5.3. `paintings.availability`
 * holds one of the catalogue's fixed phrases; this is the ONE place that
 * decides what a visitor sees, so the honesty rule (no availability claim when
 * unknown) lives here rather than being re-implemented per render site.
 */

import { SHOP_URL } from './constants';

export interface AvailabilityDisplay {
  variant: 'available' | 'sold';
  label: string;
  cta: { label: string; href: string };
}

const SHOP_CTA = { label: 'Shop online', href: SHOP_URL };
const PRINTS_CTA = { label: 'Ask about prints', href: '/contact' };
const COMMISSION_CTA = { label: 'Commission a similar piece', href: '/custom' };

/** Keyed by the stored phrase in lower case. */
const DISPLAYS = new Map<string, AvailabilityDisplay>([
  [
    'available - original for sale',
    { variant: 'available', label: 'Original available', cta: SHOP_CTA },
  ],
  [
    'sold - prints available',
    { variant: 'sold', label: 'Sold · prints available', cta: PRINTS_CTA },
  ],
  ['sold - no prints', { variant: 'sold', label: 'Sold', cta: COMMISSION_CTA }],
  // The plain values used before the catalogue's phrases.
  ['available', { variant: 'available', label: 'Available at the gallery', cta: SHOP_CTA }],
  ['sold', { variant: 'sold', label: 'Sold', cta: COMMISSION_CTA }],
]);

/** What to show for a stored value; null (show nothing) for any value not listed above. */
export function getAvailabilityDisplay(availability: string | null): AvailabilityDisplay | null {
  return DISPLAYS.get(availability?.trim().toLowerCase() ?? '') ?? null;
}
