/**
 * The 404 page, for an address that matches no route and for a page that calls
 * notFound() (an unknown category or painting). It takes the place of
 * everything inside the root layout, so it brings the site chrome with it.
 */

import type { Metadata } from 'next';
import Link from 'next/link';
import { COLLECTION_CATEGORIES } from '@/lib/constants';
import SiteChrome from '@/components/SiteChrome';
import '@/components/notice.css';

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'This address is not on the site.',
  robots: { index: false },
};

export default function NotFound() {
  return (
    <SiteChrome>
      <div className="notice">
        <div>
          <h1>This page is not on the site.</h1>
          <p className="notice-text">
            The address may have changed, or it may have been typed with a mistake. These pages are
            a good place to pick up again.
          </p>
          <div className="notice-links">
            <Link className="site-link" href="/collection">
              Browse the collection
            </Link>
            <Link className="site-link" href="/">
              Home
            </Link>
            <Link className="site-link" href="/visit">
              Visit
            </Link>
            <Link className="site-link" href="/contact">
              Contact
            </Link>
          </div>
        </div>
        <section className="notice-categories" aria-labelledby="notice-categories">
          <h2 id="notice-categories">In the collection</h2>
          <ul className="site-rows">
            {COLLECTION_CATEGORIES.map((category) => (
              <li key={category.slug}>
                <Link className="site-link" href={`/collection/${category.slug}`}>
                  {category.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </SiteChrome>
  );
}
