/**
 * The frame around every page except the home page: a skip link, the site
 * Header, the page content and the Footer. Used by the (site) layout, and by
 * the 404 and error pages, which stand outside that layout.
 */

import Footer from './Footer';
import Header from './Header';
import './chrome.css';

export default function SiteChrome({ children }: Readonly<{ children: React.ReactNode }>) {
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
