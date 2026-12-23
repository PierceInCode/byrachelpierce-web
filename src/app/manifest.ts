/**
 * The web manifest, served at /manifest.webmanifest: the name, colours and
 * icons a phone uses when the site is added to its home screen. The icons are
 * the ones the root layout declares, served with the artwork.
 */

import type { MetadataRoute } from 'next';
import { artUrl } from '@/lib/art-url';
import { GALLERY_NAME, GULF_HEX } from '@/lib/constants';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: GALLERY_NAME,
    short_name: 'Rachel Pierce',
    start_url: '/',
    display: 'standalone',
    background_color: GULF_HEX,
    theme_color: GULF_HEX,
    icons: [
      { src: artUrl('site/icon-192.png'), sizes: '192x192', type: 'image/png' },
      { src: artUrl('site/apple-icon-180.png'), sizes: '180x180', type: 'image/png' },
    ],
  };
}
