import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { getCategoryCards, getAllPaintings, searchPaintings } from '@/lib/art-service';
import { artUrl } from '@/lib/art-url';
import { PAGE_SIZE } from '@/lib/constants';
import { ArtworkGrid } from '@/components/collection/ArtworkGrid';
import { SearchBar } from '@/components/collection/SearchBar';
import { Pagination } from '@/components/collection/Pagination';
import type { CategoryCardData } from '@/types';
import '@/components/collection/collection.css';

// ── Rendering mode ──────────────────────────────────────────────────
// This page reads searchParams (view/q/page) to switch between the
// category grid and the all-paintings browse view — force-dynamic
// makes every request re-run the query rather than serving a static
// snapshot from build time.

export const dynamic = 'force-dynamic';

// The search box, filters and paging read the address with useSearchParams and
// deliberately have no <Suspense> around them: React would send them in a hidden
// block that only JavaScript reveals. Next needs one on static pages only.

export const metadata: Metadata = {
  title: 'Collection',
  description:
    'Browse the art of Rachel Pierce by subject: Beach & Coastal, Sea Life, Birds & Wildlife, Florals and more.',
};

export default async function CollectionPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const query = sp.q ?? '';
  const isAllView = sp.view === 'all' || !!query || !!sp.page;

  if (isAllView) {
    const page = Math.max(1, parseInt(sp.page ?? '1', 10) || 1);
    const { paintings, total } = query
      ? await searchPaintings(query, {}, { page, limit: PAGE_SIZE })
      : await getAllPaintings({ page, limit: PAGE_SIZE });
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    return (
      <AllPaintingsView
        paintings={paintings}
        total={total}
        page={page}
        totalPages={totalPages}
        query={query}
      />
    );
  }

  const categories = await getCategoryCards();
  return <CategoryGridView categories={categories} />;
}

// ── Category grid (default) view ────────────────────────────────────

function CategoryGridView({ categories }: { categories: CategoryCardData[] }) {
  return (
    <div className="collection collection-landing">
      <header>
        <h1>The Collection</h1>
        <p className="collection-intro">
          Rachel Pierce&apos;s work, arranged by subject. Start with one, or look through
          everything.
        </p>
        <Link href="/collection?view=all" className="collection-link">
          Browse all paintings
        </Link>
      </header>
      <div className="subject-grid">
        {categories.map((cat) => (
          <Link key={cat.slug} href={`/collection/${cat.slug}`}>
            <div className="subject-image">
              {cat.thumbPath ? (
                <Image
                  src={artUrl(cat.thumbPath)}
                  alt=""
                  fill
                  loading="lazy"
                  sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 220px"
                />
              ) : (
                <div className="art-blank" aria-hidden="true" />
              )}
            </div>
            <h2>{cat.label}</h2>
            {cat.count > 0 && (
              <p className="art-line">
                {cat.count} painting{cat.count !== 1 ? 's' : ''}
              </p>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}

// ── All-paintings (browse all) view ─────────────────────────────────

function AllPaintingsView({
  paintings,
  total,
  page,
  totalPages,
  query,
}: {
  paintings: Awaited<ReturnType<typeof getAllPaintings>>['paintings'];
  total: number;
  page: number;
  totalPages: number;
  query: string;
}) {
  const pageOutOfRange = total > 0 && page > totalPages;
  const emptyState = pageOutOfRange
    ? {
        heading: "That page doesn't exist.",
        body: `This view only has ${totalPages} page${totalPages !== 1 ? 's' : ''}.`,
        actionLabel: 'Back to page 1',
        actionHref: '/collection?view=all',
      }
    : query
      ? {
          heading: 'No paintings match that search — yet.',
          body: 'Try a different search term or browse everything instead.',
          actionLabel: 'Clear search',
          actionHref: '/collection?view=all',
        }
      : {
          heading: 'Nothing here yet.',
          body: 'There are no paintings to show at the moment.',
          actionLabel: 'Back to categories',
          actionHref: '/collection',
        };

  return (
    <div className="collection">
      <nav aria-label="Breadcrumb" className="collection-breadcrumb">
        <ol>
          <li>
            <Link href="/collection">Collection</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">All paintings</li>
        </ol>
      </nav>
      <h1>All paintings</h1>
      {total > 0 && (
        <p className="collection-count">
          {total} painting{total !== 1 ? 's' : ''}
        </p>
      )}
      <SearchBar />
      <section aria-labelledby="artworks-heading" className="collection-body">
        <h2 id="artworks-heading" className="sr-only">
          Paintings
        </h2>
        <div className="collection-results">
          <ArtworkGrid paintings={paintings} emptyState={emptyState} />
          <Pagination currentPage={page} totalPages={totalPages} />
        </div>
      </section>
    </div>
  );
}
