/**
 * Layout for every page except the home page: a skip link, the site Header,
 * the page content and the Footer.
 *
 * `(site)` is a route group, so it adds nothing to the URLs: this folder's
 * `collection/page.tsx` is still served at `/collection`. The home page sits
 * outside the group because the mosaic is full-screen and draws its own
 * chrome (see src/app/page.tsx).
 */

import SiteChrome from '@/components/SiteChrome';

export default function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <SiteChrome>{children}</SiteChrome>;
}
