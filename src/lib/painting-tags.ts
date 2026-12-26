import type { PaintingTag } from '@/types';
import { HIDDEN_FILTER_TAG_CATEGORIES } from './constants';

const isProductTag = (tag: PaintingTag) => HIDDEN_FILTER_TAG_CATEGORIES.includes(tag.categoryName);

/**
 * The tag ids in an address's ?tags=1,2 (or ?tags=1&tags=2). Anything else in a
 * hand-typed address is dropped; it would reach the database as NaN.
 */
export function parseTagIds(param: string | string[] | undefined): number[] {
  return [param ?? []]
    .flat()
    .flatMap((value) => value.split(','))
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
}

/** The tags a visitor browses by: all but the gallery's product tags, in stored order. */
export function getSubjectTags(tags: PaintingTag[]): PaintingTag[] {
  return tags.filter((tag) => !isProductTag(tag));
}

/** Subject tags under their tag category, both in stored order. */
export function groupSubjectTags(tags: PaintingTag[]): { name: string; tags: PaintingTag[] }[] {
  const groups = new Map<string, PaintingTag[]>();
  for (const tag of getSubjectTags(tags)) {
    groups.set(tag.categoryName, [...(groups.get(tag.categoryName) ?? []), tag]);
  }
  return [...groups].map(([name, groupTags]) => ({ name, tags: groupTags }));
}

/** Not products: the availability row speaks for the original, and an illustration is a use of the art. */
const NOT_SOLD_AS_PRODUCT: readonly string[] = ['Original painting', 'Book illustration'];

/**
 * "Available as paper print, framed print and greeting cards", or null when the
 * painting has no tags for something a visitor can buy.
 */
export function getAvailableAsText(tags: PaintingTag[]): string | null {
  const products = tags
    .filter((tag) => isProductTag(tag) && !NOT_SOLD_AS_PRODUCT.includes(tag.tagName))
    .map((tag) => tag.tagName.toLowerCase());
  if (products.length === 0) return null;

  const last = products[products.length - 1];
  const rest = products.slice(0, -1).join(', ');
  return `Available as ${rest ? `${rest} and ${last}` : last}`;
}
