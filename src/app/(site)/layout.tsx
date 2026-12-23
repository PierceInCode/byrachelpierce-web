/**
 * Layout for every page except the home page: a skip link, the site Header,
 * the page content and the Footer.
 *
 * `(site)` is a route group, so it adds nothing to the URLs: this folder's
 * `collection/page.tsx` is still served at `/collection`. The home page sits
 * outside the group because the mosaic is full-screen and draws its own
 * chrome (see src/app/page.tsx).
 */

import Header from '@/components/Header';
import Footer from '@/components/Footer';
import '@/components/chrome.css';

export default function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="site">
      <a className="site-skip" href="#main-content">
        Skip to content
      </a>
      <Header />
      {/* The header is sticky and takes its own space, so the content needs no offset. */}
      <main id="main-content" tabIndex={-1}>
        {children}
      </main>
      <Footer />
    </div>
  );
}
