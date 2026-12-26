/**
 * Root Layout — wraps every page with fonts, metadata and analytics.
 * Boska and Switzer are self-hosted: files in public/fonts, @font-face rules
 * in globals.css.
 * This is a Server Component.
 *
 * The Header and Footer are NOT here: the home page is the full-screen
 * mosaic and draws its own chrome. Every other page gets them from
 * src/app/(site)/layout.tsx.
 */

import type { Metadata } from 'next';
import './globals.css';
import { Analytics } from '@vercel/analytics/next';
import { artUrl } from '@/lib/art-url';
import { SITE_URL } from '@/lib/constants';

// ── Site-wide Metadata ───────────────────────────────────────────────────────────

export const metadata: Metadata = {
  title: {
    template: '%s | by Rachel Pierce',
    default: 'by Rachel Pierce | Original Art on Sanibel Island',
  },
  description:
    'Original paintings, prints, and murals by Rachel Pierce. Visit our gallery on Sanibel Island, Florida.',
  metadataBase: new URL(SITE_URL),
  // The tab icon is the blue crab the Wix site used. Image binaries stay out of
  // git (they live with the artwork), so there is no favicon.ico in the repo.
  icons: {
    icon: [
      { url: artUrl('site/icon-32.png'), sizes: '32x32', type: 'image/png' },
      { url: artUrl('site/icon-192.png'), sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: artUrl('site/apple-icon-180.png'), sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    siteName: 'by Rachel Pierce',
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
  },
  robots: {
    index: true,
    follow: true,
  },
};

// ── Root Layout ──────────────────────────────────────────────────────────────

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        {/* The two most-used font files, so text does not wait for the stylesheet. */}
        <link
          rel="preload"
          href="/fonts/boska-300.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/switzer-400.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        {children}
        {/* Vercel Analytics — production page-view telemetry (M1 / R5). */}
        <Analytics />
      </body>
    </html>
  );
}
