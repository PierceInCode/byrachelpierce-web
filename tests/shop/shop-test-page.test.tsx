// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ShopTestPage, { metadata } from '@/app/(site)/shop-test/page';

/** The hidden store test page (BRP-59). The store's own script is never loaded here. */

vi.mock('next/script', () => ({ default: () => null }));

describe('shop test page', () => {
  it('has its heading and the place the store is drawn into', () => {
    const { container } = render(<ShopTestPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Shop test' })).toBeDefined();
    expect(container.querySelector('#my-store-33134078')).not.toBeNull();
  });

  it('stays out of search results', () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
