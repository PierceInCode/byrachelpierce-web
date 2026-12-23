// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { Pagination } from '@/components/collection/Pagination';

let searchParamsString = '';

vi.mock('next/navigation', () => ({
  usePathname: () => '/collection/sea-life',
  useSearchParams: () => new URLSearchParams(searchParamsString),
}));

const link = (name: string) => screen.getByRole('link', { name });
const href = (name: string) => link(name).getAttribute('href');

describe('Pagination', () => {
  beforeEach(() => {
    searchParamsString = 'tags=3,7';
  });

  // @testing-library/react only auto-registers its afterEach(cleanup) hook
  // when it detects vitest's `globals` mode, which this repo doesn't enable,
  // so without this each render() leaks into the next test's DOM.
  afterEach(() => {
    cleanup();
  });

  it('renders nothing when there is only one page', () => {
    // No @testing-library/jest-dom in this repo (see EmptyState.test.tsx),
    // so assert emptiness on the raw DOM node.
    const { container } = render(<Pagination currentPage={1} totalPages={1} />);
    expect(container.innerHTML).toBe('');
  });

  it('renders every page as a real link a crawler can follow', () => {
    render(<Pagination currentPage={2} totalPages={3} />);
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toBeTruthy();
    expect(screen.queryAllByRole('button')).toEqual([]);
    // URLSearchParams percent-encodes the comma in tags as %2C.
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/collection/sea-life?tags=3%2C7',
      '/collection/sea-life?tags=3%2C7',
      '/collection/sea-life?tags=3%2C7&page=2',
      '/collection/sea-life?tags=3%2C7&page=3',
      '/collection/sea-life?tags=3%2C7&page=3',
    ]);
  });

  it('keeps the search, medium and tags and replaces the page', () => {
    searchParamsString = 'q=blue+turtle&medium=Mixed+media&tags=3&page=2';
    render(<Pagination currentPage={2} totalPages={4} />);
    expect(href('Next')).toBe(
      '/collection/sea-life?q=blue+turtle&medium=Mixed+media&tags=3&page=3',
    );
  });

  it('links to the bare path for page 1 when there are no other params', () => {
    searchParamsString = 'page=2';
    render(<Pagination currentPage={2} totalPages={3} />);
    expect(href('Prev')).toBe('/collection/sea-life');
  });

  it('marks the previous and next links and the current page', () => {
    render(<Pagination currentPage={2} totalPages={3} />);
    expect(link('Prev').getAttribute('rel')).toBe('prev');
    expect(link('Next').getAttribute('rel')).toBe('next');
    expect(link('2').getAttribute('aria-current')).toBe('page');
    expect(link('1').hasAttribute('aria-current')).toBe(false);
  });

  it('disables Prev on page 1 and Next on the last page', () => {
    const { rerender } = render(<Pagination currentPage={1} totalPages={3} />);
    expect(link('Prev').getAttribute('aria-disabled')).toBe('true');
    expect(link('Prev').hasAttribute('href')).toBe(false);
    expect(link('Next').hasAttribute('aria-disabled')).toBe(false);

    rerender(<Pagination currentPage={3} totalPages={3} />);
    expect(link('Prev').hasAttribute('aria-disabled')).toBe(false);
    expect(link('Next').getAttribute('aria-disabled')).toBe('true');
    expect(link('Next').hasAttribute('href')).toBe(false);
  });

  it('sends an out-of-range page back to the last real page', () => {
    render(<Pagination currentPage={999} totalPages={3} />);
    expect(href('Prev')).toBe('/collection/sea-life?tags=3%2C7&page=3');
    expect(link('Next').getAttribute('aria-disabled')).toBe('true');
  });
});
