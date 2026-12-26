/**
 * Shop test (BRP-59): the gallery's real Lightspeed store, unstyled, inside
 * this site. Linked from nowhere and kept out of search results; it exists so
 * the operator can see the actual checkout before the Shop page is built.
 */

import type { Metadata } from 'next';
import { StoreEmbed } from './StoreEmbed';

export const metadata: Metadata = {
  title: 'Shop test',
  description: 'A test of the real store inside this site.',
  robots: { index: false, follow: false },
};

export default function ShopTestPage() {
  return (
    <div className="container-site">
      <h1>Shop test</h1>
      <p>A test of the real store inside this site. Nothing here is final.</p>
      <StoreEmbed />
    </div>
  );
}
