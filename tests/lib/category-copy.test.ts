import { describe, it, expect } from 'vitest';
import { CATEGORY_INTROS } from '@/lib/category-copy';
import { COLLECTION_CATEGORIES } from '@/lib/constants';

describe('CATEGORY_INTROS', () => {
  it('has an introduction for each of the eight categories and no others', () => {
    expect(COLLECTION_CATEGORIES).toHaveLength(8);
    expect(Object.keys(CATEGORY_INTROS).sort()).toEqual(
      COLLECTION_CATEGORIES.map((c) => c.slug).sort(),
    );
  });

  it('claims no counts and nothing about what is for sale', () => {
    for (const [slug, intro] of Object.entries(CATEGORY_INTROS)) {
      expect(intro.trim(), slug).not.toBe('');
      expect(intro, slug).not.toMatch(/\d|available|for sale|original|prints?\b/i);
    }
  });
});
