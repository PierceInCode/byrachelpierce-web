import { describe, it, expect } from 'vitest';
import { getAvailabilityDisplay } from '@/lib/availability';
import { SHOP_URL } from '@/lib/constants';

describe('getAvailabilityDisplay', () => {
  it('returns null for null/empty availability', () => {
    expect(getAvailabilityDisplay(null)).toBeNull();
    expect(getAvailabilityDisplay('')).toBeNull();
    expect(getAvailabilityDisplay('   ')).toBeNull();
  });

  it('normalizes "Available" (any casing) to the gallery message + shop CTA', () => {
    for (const raw of ['Available', 'available', 'AVAILABLE']) {
      const result = getAvailabilityDisplay(raw);
      expect(result?.variant).toBe('available');
      expect(result?.label).toBe('Available at the gallery');
      expect(result?.cta?.href).toBe('https://store33134078.company.site/');
    }
  });

  it('normalizes "Sold" to a slate badge + commission cross-sell', () => {
    const result = getAvailabilityDisplay('Sold');
    expect(result?.variant).toBe('sold');
    expect(result?.label).toBe('Sold');
    expect(result?.cta).toEqual({ label: 'Commission a similar piece', href: '/custom' });
  });

  it.each([
    ['Available - original for sale', 'available', 'Original available', SHOP_URL],
    ['Sold - prints available', 'sold', 'Sold · prints available', '/contact'],
    ['Sold - no prints', 'sold', 'Sold', '/custom'],
  ])('shows the catalogue value "%s" as %s: "%s"', (raw, variant, label, href) => {
    for (const value of [raw, raw.toUpperCase(), ` ${raw} `]) {
      const result = getAvailabilityDisplay(value);
      expect(result?.variant).toBe(variant);
      expect(result?.label).toBe(label);
      expect(result?.cta.href).toBe(href);
    }
  });

  it.each([
    ['Available - original for sale', { label: 'Shop online', href: SHOP_URL }],
    ['Available', { label: 'Shop online', href: SHOP_URL }],
    ['Sold - prints available', { label: 'Ask about prints', href: '/contact' }],
    ['Sold - no prints', { label: 'Commission a similar piece', href: '/custom' }],
    ['Sold', { label: 'Commission a similar piece', href: '/custom' }],
  ])('offers the right next step for "%s"', (raw, cta) => {
    expect(getAvailabilityDisplay(raw)?.cta).toEqual(cta);
  });

  it('makes no claim for a value it does not know', () => {
    for (const raw of ['Unknown', 'On hold', 'Available soon', 'Not sold', 'Sold - prints']) {
      expect(getAvailabilityDisplay(raw), raw).toBeNull();
    }
  });
});
