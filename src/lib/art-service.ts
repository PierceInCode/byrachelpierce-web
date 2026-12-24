/**
 * Art Service — data access for the painting collection
 *
 * All database queries for paintings, tags, categories, and search.
 * Called by server components and API routes.
 */

import { db } from '@/db';
import { paintings, tags, tagCategories, paintingTags } from '@/db/schema';
import { eq, like, inArray, or, sql, and, desc, asc, type SQL } from 'drizzle-orm';
import {
  CATEGORY_COVERS,
  CATEGORY_TAG_MAP,
  COLLECTION_CATEGORIES,
  HIDDEN_FILTER_TAG_CATEGORIES,
  PAGE_SIZE,
  type CategoryRule,
} from './constants';
import type { Painting, PaintingWithTags, CategoryCardData } from '@/types';

// ── Helpers ──────────────────────────────────────────────────────────

interface RuleTag {
  id: number;
  name: string;
  categoryName: string;
}

/** Every tag that at least one of the rules names, directly or by tag category (one query). */
async function getTagsNamedByRules(rules: CategoryRule[]): Promise<RuleTag[]> {
  const tagNames = rules.flatMap((rule) => rule.tags ?? []);
  const categoryNames = rules.flatMap((rule) => rule.tagCategories ?? []);
  return db
    .select({ id: tags.id, name: tags.name, categoryName: tagCategories.name })
    .from(tags)
    .innerJoin(tagCategories, eq(tags.categoryId, tagCategories.id))
    .where(or(inArray(tags.name, tagNames), inArray(tagCategories.name, categoryNames)));
}

/** Whether a rule gathers this tag: named, or in a named tag category, and not excluded. */
function ruleGathersTag(rule: CategoryRule, tag: RuleTag): boolean {
  if (rule.excludeTags?.includes(tag.name)) return false;
  return Boolean(rule.tags?.includes(tag.name) || rule.tagCategories?.includes(tag.categoryName));
}

function ruleUsesTags(rule: CategoryRule): boolean {
  return Boolean(rule.tags?.length || rule.tagCategories?.length);
}

/** Every tag id a category rule gathers: named tags plus whole tag categories, minus exclusions. */
export async function getTagIdsForRule(rule: CategoryRule): Promise<number[]> {
  const named = await getTagsNamedByRules([rule]);
  return named.filter((tag) => ruleGathersTag(rule, tag)).map((tag) => tag.id);
}

async function getPaintingIdsByTagIds(tagIds: number[]): Promise<number[]> {
  if (tagIds.length === 0) return [];
  const rows = await db
    .select({ paintingId: paintingTags.paintingId })
    .from(paintingTags)
    .where(inArray(paintingTags.tagId, tagIds));
  return [...new Set(rows.map((r) => r.paintingId))];
}

/**
 * The WHERE conditions that put a painting in a collection category, or null
 * when nothing can match: the slug is unknown, or no painting has its tags.
 */
async function getCategoryConditions(slug: string): Promise<SQL[] | null> {
  const rule = CATEGORY_TAG_MAP[slug];
  if (!rule) return null;

  const conditions: SQL[] = [];
  if (ruleUsesTags(rule)) {
    const paintingIds = await getPaintingIdsByTagIds(await getTagIdsForRule(rule));
    if (paintingIds.length === 0) return null;
    conditions.push(inArray(paintings.id, paintingIds));
  }
  if (rule.medium) conditions.push(eq(paintings.medium, rule.medium));
  if (rule.formatType) conditions.push(eq(paintings.formatType, rule.formatType));
  return conditions;
}

// ── Public API ───────────────────────────────────────────────────────

export async function getPaintingsByCategory(
  slug: string,
  options: { page?: number; limit?: number } = {},
): Promise<{ paintings: Painting[]; total: number }> {
  return searchPaintings('', { category: slug }, options);
}

export async function getPaintingBySlug(slug: string): Promise<PaintingWithTags | null> {
  const rows = await db.select().from(paintings).where(eq(paintings.slug, slug)).limit(1);

  if (rows.length === 0) return null;
  const painting = rows[0];

  // Get tags with category names
  const tagRows = await db
    .select({
      tagName: tags.name,
      categoryName: tagCategories.name,
    })
    .from(paintingTags)
    .innerJoin(tags, eq(paintingTags.tagId, tags.id))
    .innerJoin(tagCategories, eq(tags.categoryId, tagCategories.id))
    .where(eq(paintingTags.paintingId, painting.id))
    .orderBy(asc(tagCategories.sortOrder), asc(tags.sortOrder));

  return {
    ...painting,
    tags: tagRows.map((r) => ({
      categoryName: r.categoryName,
      tagName: r.tagName,
    })),
  };
}

/**
 * Paintings that match the text query and every filter given. `category` is a
 * collection category slug: the search then stays inside that category.
 */
export async function searchPaintings(
  query: string,
  filters: { medium?: string; tagIds?: number[]; category?: string } = {},
  options: { page?: number; limit?: number } = {},
): Promise<{ paintings: Painting[]; total: number }> {
  const page = options.page ?? 1;
  const limit = options.limit ?? PAGE_SIZE;
  const offset = (page - 1) * limit;

  const conditions: (SQL | undefined)[] = [];

  if (filters.category !== undefined) {
    const categoryConditions = await getCategoryConditions(filters.category);
    if (!categoryConditions) return { paintings: [], total: 0 };
    conditions.push(...categoryConditions);
  }

  if (query) {
    conditions.push(or(like(paintings.title, `%${query}%`), like(paintings.notes, `%${query}%`)));
  }

  if (filters.medium) {
    conditions.push(eq(paintings.medium, filters.medium));
  }

  if (filters.tagIds && filters.tagIds.length > 0) {
    const paintingIds = await getPaintingIdsByTagIds(filters.tagIds);
    if (paintingIds.length === 0) return { paintings: [], total: 0 };
    conditions.push(inArray(paintings.id, paintingIds));
  }

  const where = and(...conditions);

  const [rows, countResult] = await Promise.all([
    db
      .select()
      .from(paintings)
      .where(where)
      .orderBy(asc(paintings.title))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`COUNT(*)` })
      .from(paintings)
      .where(where),
  ]);

  return { paintings: rows, total: Number(countResult[0].count) };
}

export async function getAllPaintings(
  options: { page?: number; limit?: number } = {},
): Promise<{ paintings: Painting[]; total: number }> {
  const page = options.page ?? 1;
  const limit = options.limit ?? PAGE_SIZE;
  const offset = (page - 1) * limit;

  const [rows, countResult] = await Promise.all([
    db.select().from(paintings).orderBy(asc(paintings.title)).limit(limit).offset(offset),
    db.select({ count: sql<number>`COUNT(*)` }).from(paintings),
  ]);

  return { paintings: rows, total: Number(countResult[0].count) };
}

/**
 * Every painting slug in the collection, for sitemap enumeration.
 * There is no draft/published split in the schema — every row is a live,
 * public painting page — so this returns all slugs. (The M4 sitemap-vs-db
 * gate compares this count against the live DB; it must not be hardcoded.)
 */
export async function getAllPaintingSlugs(): Promise<string[]> {
  const rows = await db
    .select({ slug: paintings.slug })
    .from(paintings)
    .orderBy(asc(paintings.slug));
  return rows.map((r) => r.slug);
}

/**
 * The category cards for the collection landing page. Three queries in
 * all, whatever the number of categories: the membership rules are applied
 * here in memory, and agree with getPaintingsByCategory (tested). Each cover is
 * the painting named in CATEGORY_COVERS, or else the first member by title.
 */
export async function getCategoryCards(): Promise<CategoryCardData[]> {
  const [ruleTags, allPaintings] = await Promise.all([
    getTagsNamedByRules(Object.values(CATEGORY_TAG_MAP)),
    db
      .select({
        id: paintings.id,
        slug: paintings.slug,
        medium: paintings.medium,
        formatType: paintings.formatType,
        thumbPath: paintings.thumbPath,
      })
      .from(paintings)
      .orderBy(asc(paintings.title)),
  ]);

  const links = await db
    .select({ paintingId: paintingTags.paintingId, tagId: paintingTags.tagId })
    .from(paintingTags)
    .where(
      inArray(
        paintingTags.tagId,
        ruleTags.map((tag) => tag.id),
      ),
    );

  return COLLECTION_CATEGORIES.map(({ label, slug }) => {
    const rule = CATEGORY_TAG_MAP[slug];
    const tagIds = new Set(ruleTags.filter((t) => ruleGathersTag(rule, t)).map((t) => t.id));
    const taggedIds = new Set(links.filter((l) => tagIds.has(l.tagId)).map((l) => l.paintingId));

    const members = allPaintings.filter(
      (p) =>
        (!ruleUsesTags(rule) || taggedIds.has(p.id)) &&
        (!rule.medium || p.medium === rule.medium) &&
        (!rule.formatType || p.formatType === rule.formatType),
    );

    const chosen = allPaintings.find((p) => p.slug === CATEGORY_COVERS[slug]);
    const thumbPath = (chosen ?? members[0])?.thumbPath ?? null;

    return { label, slug, count: members.length, thumbPath };
  });
}

export async function getRelatedPaintings(
  paintingId: number,
  limit: number = 6,
): Promise<Painting[]> {
  // Get this painting's tag IDs
  const myTags = await db
    .select({ tagId: paintingTags.tagId })
    .from(paintingTags)
    .where(eq(paintingTags.paintingId, paintingId));

  if (myTags.length === 0) return [];

  const tagIds = myTags.map((r) => r.tagId);

  // Find paintings sharing the most tags, excluding the current one
  const related = await db
    .select({
      paintingId: paintingTags.paintingId,
      sharedCount: sql<number>`COUNT(*)`,
    })
    .from(paintingTags)
    .where(
      and(inArray(paintingTags.tagId, tagIds), sql`${paintingTags.paintingId} != ${paintingId}`),
    )
    .groupBy(paintingTags.paintingId)
    .orderBy(desc(sql`COUNT(*)`))
    .limit(limit);

  if (related.length === 0) return [];

  const relatedIds = related.map((r) => r.paintingId);
  return db.select().from(paintings).where(inArray(paintings.id, relatedIds));
}

/**
 * The mediums and tags the filter panel offers. Given a category slug, only
 * those that at least one painting in that category has. Tag categories in
 * HIDDEN_FILTER_TAG_CATEGORIES are never offered.
 */
export async function getFilterOptions(category?: string): Promise<{
  mediums: string[];
  tagsByCategory: Record<string, { id: number; name: string }[]>;
}> {
  let inCategory: SQL | undefined;
  if (category !== undefined) {
    const conditions = await getCategoryConditions(category);
    if (!conditions) return { mediums: [], tagsByCategory: {} };
    inCategory = and(...conditions);
  }

  const [mediums, tagRows] = await Promise.all([
    db
      .select({ medium: paintings.medium })
      .from(paintings)
      .where(and(sql`${paintings.medium} IS NOT NULL AND ${paintings.medium} != ''`, inCategory))
      .groupBy(paintings.medium)
      .orderBy(asc(paintings.medium)),
    db
      .select({
        tagId: tags.id,
        tagName: tags.name,
        categoryName: tagCategories.name,
        categorySortOrder: tagCategories.sortOrder,
        tagSortOrder: tags.sortOrder,
      })
      .from(tags)
      .innerJoin(tagCategories, eq(tags.categoryId, tagCategories.id))
      .where(
        inCategory &&
          inArray(
            tags.id,
            db
              .select({ tagId: paintingTags.tagId })
              .from(paintingTags)
              .innerJoin(paintings, eq(paintingTags.paintingId, paintings.id))
              .where(inCategory),
          ),
      )
      .orderBy(asc(tagCategories.sortOrder), asc(tags.sortOrder)),
  ]);

  // Group tags by category, leaving out the gallery's internal ones
  const tagsByCategory: Record<string, { id: number; name: string }[]> = {};
  for (const row of tagRows) {
    if (HIDDEN_FILTER_TAG_CATEGORIES.includes(row.categoryName)) continue;
    if (!tagsByCategory[row.categoryName]) {
      tagsByCategory[row.categoryName] = [];
    }
    tagsByCategory[row.categoryName].push({
      id: row.tagId,
      name: row.tagName,
    });
  }

  return {
    mediums: mediums.map((r) => r.medium).filter(Boolean) as string[],
    tagsByCategory,
  };
}
