'use client';

/**
 * Header for every page except the home page: the mosaic's top bar carried
 * inland. Wide screens show the navigation in the bar, with the Collection
 * categories in a disclosure menu; narrow screens show the MobileNav button.
 * Styles are in chrome.css.
 */

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV_ITEMS, type NavItem } from '@/lib/constants';
import MobileNav from './MobileNav';
import NavLink from './NavLink';

function DisclosureMenu({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLLIElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const inSection = pathname === item.href || pathname.startsWith(`${item.href}/`);

  // Back and forward change the page without a click in the menu.
  useEffect(() => setOpen(false), [pathname]);

  const closeToButton = () => {
    setOpen(false);
    button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeToButton();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  return (
    <li
      ref={root}
      onBlur={(event) => {
        // No relatedTarget means focus went nowhere: Safari does that when a
        // link in the menu is pressed, and closing then would lose the click.
        const next = event.relatedTarget;
        if (next && !event.currentTarget.contains(next)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        className="site-link"
        aria-expanded={open}
        aria-controls={panelId}
        aria-current={inSection ? 'true' : undefined}
        onClick={() => setOpen(!open)}
      >
        {item.label}
        <svg className="site-chevron" viewBox="0 0 10 10" aria-hidden="true">
          <path d="m2 3.5 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      </button>
      <ul id={panelId} className="site-menu" hidden={!open}>
        {item.children?.map((child) => (
          <li key={child.label} onClick={closeToButton}>
            <NavLink item={child} />
          </li>
        ))}
      </ul>
    </li>
  );
}

export default function Header() {
  return (
    <header className="site-header">
      <Link className="site-wordmark" href="/">
        Rachel Pierce<small>Sanibel Island, Florida</small>
      </Link>
      <nav className="site-nav" aria-label="Main">
        <ul>
          {NAV_ITEMS.map((item) =>
            item.children ? (
              <DisclosureMenu key={item.href} item={item} />
            ) : (
              <li key={item.href}>
                <NavLink item={item} />
              </li>
            ),
          )}
        </ul>
      </nav>
      <MobileNav />
    </header>
  );
}
