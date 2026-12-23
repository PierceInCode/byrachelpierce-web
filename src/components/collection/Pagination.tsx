'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import './collection.css';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
}

/**
 * Page links under a painting grid. Real links, so search engines can reach
 * every page and a visitor can open one in a new tab. Each keeps the current
 * search and filters and changes only the page.
 */
export function Pagination({ currentPage, totalPages }: PaginationProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  if (totalPages <= 1) return null;

  function hrefFor(page: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (page === 1) {
      params.delete('page');
    } else {
      params.set('page', String(page));
    }
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  }

  // At most 7 page numbers and gaps
  const pages: (number | '...')[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (currentPage > 3) pages.push('...');
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (currentPage < totalPages - 2) pages.push('...');
    pages.push(totalPages);
  }

  // The page number comes from the URL, so it can be past the end: from there,
  // Prev goes to the last real page.
  const prevPage = Math.min(currentPage - 1, totalPages);
  const nextPage = currentPage + 1;

  return (
    <nav aria-label="Pagination" className="pagination">
      {prevPage >= 1 ? (
        <Link href={hrefFor(prevPage)} rel="prev" className="pagination-link">
          Prev
        </Link>
      ) : (
        <span role="link" aria-disabled="true" className="pagination-link">
          Prev
        </span>
      )}

      {pages.map((p, i) =>
        p === '...' ? (
          <span key={`ellipsis-${i}`} className="pagination-gap" aria-hidden="true">
            &hellip;
          </span>
        ) : (
          <Link
            key={p}
            href={hrefFor(p)}
            className="pagination-link"
            aria-current={p === currentPage ? 'page' : undefined}
          >
            {p}
          </Link>
        ),
      )}

      {nextPage <= totalPages ? (
        <Link href={hrefFor(nextPage)} rel="next" className="pagination-link">
          Next
        </Link>
      ) : (
        <span role="link" aria-disabled="true" className="pagination-link">
          Next
        </span>
      )}
    </nav>
  );
}
