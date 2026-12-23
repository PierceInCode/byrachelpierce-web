'use client';

/**
 * One entry of NAV_ITEMS as a link, shared by the header, the mobile menu and
 * the footer. Marks the current page, and marks links that leave the site.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { NavItem } from '@/lib/constants';

export default function NavLink({ item }: { item: NavItem }) {
  const pathname = usePathname();

  if (item.external) {
    return (
      <a className="site-link" href={item.href} target="_blank" rel="noopener noreferrer">
        {item.label}
        <svg className="site-external" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M2 8 8 2M3 2h5v5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        </svg>
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  }

  return (
    <Link
      className="site-link"
      href={item.href}
      aria-current={pathname === item.href ? 'page' : undefined}
    >
      {item.label}
    </Link>
  );
}
