import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { COLLECTION_CATEGORIES, SHOP_URL, PAGE_SIZE } from '@/lib/constants';
import { CATEGORY_INTROS } from '@/lib/category-copy';
import { searchPaintings, getFilterOptions } from '@/lib/art-service';
import { canonicalPath, pageMetadata, type PageSearchParams } from '@/lib/page-metadata';
import { parseTagIds } from '@/lib/painting-tags';
import { ArtworkGrid } from '@/components/collection/ArtworkGrid';
import { SearchBar } from '@/components/collection/SearchBar';
import { FilterPanel } from '@/components/collection/FilterPanel';
import { Pagination } from '@/components/collection/Pagination';
import { ActiveFilters } from '@/components/collection/ActiveFilters';
import '@/components/collection/collection.css';

// ── Rendering mode ──────────────────────────────────────────────────
// Architecture §2: this page reads searchParams (q/medium/tags/page).
// generateStaticParams + searchParams is the R2-audit rendering bug —
// force-dynamic makes every request re-run the query.

export const dynamic = 'force-dynamic';

// The search box, filters and paging read the address with useSearchParams and
// deliberately have no <Suspense> around them: React would send them in a hidden
// block that only JavaScript reveals. Next needs one on static pages only.

// An unknown category normally never gets here: unknownCategoryRewrite in
// next.config.ts sends it to the 404 page. The notFound() calls are a backstop.

/** ?q=a&q=b arrives as an array, ?q=a as a string. */
type Param = string | string[] | undefined;

function paramValues(param: Param): string[] {
  return [param ?? []].flat();
}

// ── Dynamic metadata ──────────────────────────────────────────────

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<PageSearchParams>;
}): Promise<Metadata> {
  const { category } = await params;
  const cat = COLLECTION_CATEGORIES.find((c) => c.slug === category);
  // Returning a title here would compete with the 404 page's own metadata.
  if (!cat) notFound();

  return pageMetadata({
    title: cat.label,
    description: CATEGORY_INTROS[cat.slug],
    path: canonicalPath(`/collection/${cat.slug}`, await searchParams),
  });
}

// ── Page ──────────────────────────────────────────────────────────

export default async function CollectionCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ q?: Param; medium?: Param; tags?: Param; page?: Param }>;
}) {
  const { category } = await params;
  const sp = await searchParams;
  const cat = COLLECTION_CATEGORIES.find((c) => c.slug === category);

  if (!cat) notFound();

  const page = Math.max(1, parseInt(paramValues(sp.page)[0] ?? '1', 10) || 1);
  // The first value counts, as it does in the search box and filter panel.
  const query = paramValues(sp.q)[0] ?? '';
  const medium = paramValues(sp.medium)[0] ?? '';
  const tagIds = parseTagIds(sp.tags);

  const hasSearchFilters = query || medium || tagIds.length > 0;

  // The category always applies; the search and filters narrow within it.
  const { paintings, total } = await searchPaintings(
    query,
    { category: cat.slug, medium: medium || undefined, tagIds },
    { page, limit: PAGE_SIZE },
  );

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageOutOfRange = total > 0 && page > totalPages;
  const filterOptions = await getFilterOptions(cat.slug);

  // An old or hand-typed link can carry a tag this category doesn't have; its
  // "active filter" pill still needs the tag's name rather than a bare id.
  const offeredTagIds = new Set(
    Object.values(filterOptions.tagsByCategory).flatMap((tags) => tags.map((t) => t.id)),
  );
  const pillOptions = tagIds.every((id) => offeredTagIds.has(id))
    ? filterOptions
    : await getFilterOptions();

  const emptyState = pageOutOfRange
    ? {
        heading: "That page doesn't exist.",
        body: `This category only has ${totalPages} page${totalPages !== 1 ? 's' : ''}.`,
        actionLabel: 'Back to page 1',
        actionHref: `/collection/${cat.slug}`,
      }
    : hasSearchFilters
      ? {
          heading: 'No paintings match those filters — yet.',
          body: 'Try clearing a filter or searching for something else.',
          actionLabel: 'Clear filters',
          actionHref: `/collection/${cat.slug}`,
        }
      : {
          heading: 'Nothing here yet.',
          body: 'There are no paintings in this category at the moment.',
          actionLabel: 'Browse everything',
          actionHref: '/collection?view=all',
        };

  return (
    <div className="collection">
      <nav aria-label="Breadcrumb" className="collection-breadcrumb">
        <ol>
          <li>
            <Link href="/collection">Collection</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{cat.label}</li>
        </ol>
      </nav>
      <h1>{cat.label}</h1>
      <p className="collection-intro">{CATEGORY_INTROS[cat.slug]}</p>
      {total > 0 && (
        <p className="collection-count">
          {total} painting{total !== 1 ? 's' : ''}
        </p>
      )}

      <SearchBar />
      <ActiveFilters mediums={pillOptions.mediums} tagsByCategory={pillOptions.tagsByCategory} />

      <section aria-labelledby="artworks-heading" className="collection-body">
        <h2 id="artworks-heading" className="sr-only">
          Paintings
        </h2>
        <FilterPanel
          mediums={filterOptions.mediums}
          tagsByCategory={filterOptions.tagsByCategory}
        />
        <div className="collection-results">
          <ArtworkGrid paintings={paintings} emptyState={emptyState} />
          <Pagination currentPage={page} totalPages={totalPages} />
        </div>
      </section>

      <section className="collection-more">
        <h2>Looking for something in particular?</h2>
        <div className="collection-more-links">
          <a href={SHOP_URL} target="_blank" rel="noopener noreferrer" className="collection-link">
            Shop online<span className="sr-only"> (opens in a new tab)</span>
          </a>
          <Link href="/contact" className="collection-link">
            Commission a custom piece
          </Link>
        </div>
      </section>
    </div>
  );
}
