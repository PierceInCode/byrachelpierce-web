'use client';

/**
 * Shown when a page fails while rendering. It replaces everything inside the
 * root layout, so it brings the site chrome with it. Visitors see no detail of
 * the error; it goes to the console only. If the chrome itself is what failed,
 * this page fails too and global-error.tsx takes over.
 */

import { startTransition, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SiteChrome from '@/components/SiteChrome';
import '@/components/notice.css';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  // reset() alone renders the same failed server response again; refresh()
  // asks the server for a new one.
  const tryAgain = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <SiteChrome>
      <div className="notice">
        <div>
          <h1>This page did not load.</h1>
          <p className="notice-text">
            Something went wrong on our side. Trying again may be all it needs.
          </p>
          <div className="notice-links">
            <button type="button" className="notice-button" onClick={tryAgain}>
              Try again
            </button>
            <Link className="site-link" href="/collection">
              Browse the collection
            </Link>
            <Link className="site-link" href="/">
              Home
            </Link>
          </div>
        </div>
      </div>
    </SiteChrome>
  );
}
