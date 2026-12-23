'use client';

/**
 * The last resort: shown when the root layout or the site chrome fails. It
 * replaces the root layout, so it carries its own <html>, title and
 * stylesheets, and it uses none of the chrome's components in case one of them
 * is the cause. Visitors see no detail of the error.
 */

/* Plain <a> links on purpose: after a failure this deep, a full page load starts clean. */
/* eslint-disable @next/next/no-html-link-for-pages */

import { useEffect } from 'react';
import './globals.css';
import '@/components/notice.css';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <title>Something went wrong | by Rachel Pierce</title>
        <div className="site">
          <header className="site-header">
            <a className="site-wordmark" href="/">
              Rachel Pierce<small>Sanibel Island, Florida</small>
            </a>
          </header>
          <main className="notice">
            <div>
              <h1>The site did not load.</h1>
              <p className="notice-text">
                Something went wrong on our side. Trying again may be all it needs.
              </p>
              <div className="notice-links">
                <button type="button" className="notice-button" onClick={() => reset()}>
                  Try again
                </button>
                <a className="site-link" href="/collection">
                  Browse the collection
                </a>
                <a className="site-link" href="/">
                  Home
                </a>
              </div>
            </div>
          </main>
        </div>
      </body>
    </html>
  );
}
