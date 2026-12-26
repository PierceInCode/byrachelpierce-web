// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import Footer from '@/components/Footer';
import Header from '@/components/Header';
import { NAV_ITEMS } from '@/lib/constants';

let pathname = '/story';

vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

const categories = NAV_ITEMS[0].children ?? [];

/** The bar's own navigation; the mobile menu's is inside the dialog. */
const bar = () => document.querySelector<HTMLElement>('.site-nav')!;
const dialog = () => document.querySelector('dialog')!;
const menuButton = () => within(bar()).getByRole('button', { name: 'Collection' });
const hrefs = (root: Element) => [...root.querySelectorAll('a')].map((a) => a.getAttribute('href'));

describe('site chrome', () => {
  beforeEach(() => {
    pathname = '/story';
  });
  afterEach(cleanup);

  it('lists the agreed pages in order, without /ar', () => {
    expect(NAV_ITEMS.map((item) => item.label)).toEqual([
      'Collection',
      'Murals',
      'Mural Trail',
      'Story',
      'Press',
      'Visit',
      'Commissions',
      'Contact',
      'Shop',
    ]);
    expect(categories).toHaveLength(9);
    expect([...NAV_ITEMS, ...categories].map((item) => item.href)).not.toContain('/ar');
  });

  it('builds the header, the mobile menu and the footer from NAV_ITEMS', () => {
    render(
      <>
        <Header />
        <Footer />
      </>,
    );
    const pages = NAV_ITEMS.map((item) => item.href);
    const categoryPages = categories.map((item) => item.href);

    expect(hrefs(bar())).toEqual([...categoryPages, ...pages.slice(1)]);
    // On a phone the Collection row is itself the "view all" link.
    expect(hrefs(dialog().querySelector('nav')!)).toEqual([
      '/collection',
      ...categoryPages.filter((href) => href !== '/collection'),
      ...pages.slice(1),
    ]);
    const footer = document.querySelector('footer nav[aria-label="Footer"]')!;
    expect(hrefs(footer)).toEqual(pages);
  });

  it('marks only the current page with aria-current="page"', () => {
    pathname = '/murals/trail';
    render(<Header />);
    const current = [...bar().querySelectorAll('[aria-current]')];
    expect(current.map((el) => el.textContent)).toEqual(['Mural Trail']);
    expect(current[0].getAttribute('aria-current')).toBe('page');
    expect(dialog().querySelector('[aria-current="page"]')?.textContent).toBe('Mural Trail');
  });

  it('marks the Collection button on a category page, and the category in the menu', () => {
    pathname = '/collection/flora';
    render(<Header />);
    expect(menuButton().getAttribute('aria-current')).toBe('true');
    expect(bar().querySelector('[aria-current="page"]')?.textContent).toBe('Flora');
  });

  it('opens and closes the Collection menu from its button', () => {
    render(<Header />);
    const button = menuButton();
    const panel = document.getElementById(button.getAttribute('aria-controls')!)!;
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(panel.hidden).toBe(true);

    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(panel.hidden).toBe(false);

    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(panel.hidden).toBe(true);
  });

  it('closes the Collection menu on Escape and returns focus to its button', () => {
    render(<Header />);
    fireEvent.click(menuButton());
    const link = within(bar()).getByRole('link', { name: 'Flora' });
    link.focus();
    fireEvent.keyDown(link, { key: 'Escape' });
    expect(menuButton().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(menuButton());
  });

  it('closes the Collection menu when focus leaves it', () => {
    render(<Header />);
    fireEvent.click(menuButton());
    const inside = within(bar()).getByRole('link', { name: 'Flora' });
    const outside = within(bar()).getByRole('link', { name: 'Murals' });
    fireEvent.blur(menuButton(), { relatedTarget: inside });
    expect(menuButton().getAttribute('aria-expanded')).toBe('true');
    fireEvent.blur(inside, { relatedTarget: outside });
    expect(menuButton().getAttribute('aria-expanded')).toBe('false');
  });

  it('closes both menus when the route changes', () => {
    const { rerender } = render(<Header />);
    fireEvent.click(menuButton());
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    expect(dialog().open).toBe(true);
    pathname = '/visit';
    rerender(<Header />);
    expect(menuButton().getAttribute('aria-expanded')).toBe('false');
    expect(dialog().open).toBe(false);
  });

  it('carries the copyright line and no newsletter or phone number', () => {
    render(<Footer />);
    const text = document.querySelector('footer')!.textContent!;
    expect(text).toContain(`© ${new Date().getFullYear()} Rachel Pierce. All rights reserved.`);
    expect(text).not.toMatch(/newsletter|sign up|phone/i);
  });
});
