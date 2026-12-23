/**
 * Footer for every page except the home page: the gallery, the page list,
 * the social links and the copyright line. Styles are in chrome.css.
 * This is a Server Component.
 */

import { GALLERY_ADDRESS, GALLERY_NAME, NAV_ITEMS, SOCIAL } from '@/lib/constants';
import NavLink from './NavLink';

const SOCIAL_ITEMS = [
  { label: 'Facebook', href: SOCIAL.facebook, external: true },
  { label: 'Instagram', href: SOCIAL.instagram, external: true },
  { label: 'YouTube', href: SOCIAL.youtube, external: true },
];

export default function Footer() {
  const [street, ...rest] = GALLERY_ADDRESS.split(', ');

  return (
    <footer className="site-footer">
      <div className="site-footer-grid">
        <div>
          <p className="site-footer-name">{GALLERY_NAME}</p>
          <address>
            {street}
            <br />
            {rest.join(', ')}
          </address>
        </div>
        <nav aria-label="Footer">
          <ul className="site-footer-pages">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <NavLink item={item} />
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Social media">
          <ul>
            {SOCIAL_ITEMS.map((item) => (
              <li key={item.href}>
                <NavLink item={item} />
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <p className="site-copyright">
        &copy; {new Date().getFullYear()} Rachel Pierce. All rights reserved.
      </p>
    </footer>
  );
}
