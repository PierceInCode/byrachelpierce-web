/**
 * What a CATEGORY_TAG_MAP rule means for one tag and for one painting. No
 * database here: art-service.ts turns the same rules into queries.
 */

import type { PaintingWithTags } from '@/types';
import { CATEGORY_TAG_MAP, COLLECTION_CATEGORIES, type CategoryRule } from './constants';

export type CollectionCategory = (typeof COLLECTION_CATEGORIES)[number];

/** Whether a rule gathers this tag: named, or in a named tag category, and not excluded. */
export function ruleGathersTag(
  rule: CategoryRule,
  tag: { name: string; categoryName: string },
): boolean {
  if (rule.excludeTags?.includes(tag.name)) return false;
  return Boolean(rule.tags?.includes(tag.name) || rule.tagCategories?.includes(tag.categoryName));
}

export function ruleUsesTags(rule: CategoryRule): boolean {
  return Boolean(rule.tags?.length || rule.tagCategories?.length);
}

type Categorised = Pick<PaintingWithTags, 'medium' | 'formatType' | 'tags'>;

/**
 * How well a painting fits a rule: one for each of its tags the rule gathers,
 * and one each for a medium or format the rule asks for. 0 = not in the category.
 */
function ruleFit(rule: CategoryRule, painting: Categorised): number {
  if (rule.medium && painting.medium !== rule.medium) return 0;
  if (rule.formatType && painting.formatType !== rule.formatType) return 0;

  const gathered = painting.tags.filter((t) =>
    ruleGathersTag(rule, { name: t.tagName, categoryName: t.categoryName }),
  ).length;
  if (ruleUsesTags(rule) && gathered === 0) return 0;

  return gathered + (rule.medium ? 1 : 0) + (rule.formatType ? 1 : 0);
}

/**
 * Who wins a tie: the site's own category order, but with Beach & Coastal last.
 * Its tags describe the setting; the others describe the subject.
 */
const TIE_ORDER: readonly CollectionCategory[] = [
  ...COLLECTION_CATEGORIES.filter((c) => c.slug !== 'beach-coastal'),
  ...COLLECTION_CATEGORIES.filter((c) => c.slug === 'beach-coastal'),
];

/**
 * The one category a painting's breadcrumb names: the best fit, ties settled by
 * TIE_ORDER, or null when it belongs to none.
 */
export function getBreadcrumbCategory(painting: Categorised): CollectionCategory | null {
  let best: CollectionCategory | null = null;
  let bestFit = 0;
  for (const category of TIE_ORDER) {
    const fit = ruleFit(CATEGORY_TAG_MAP[category.slug], painting);
    if (fit > bestFit) {
      best = category;
      bestFit = fit;
    }
  }
  return best;
}
