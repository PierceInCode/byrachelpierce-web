'use client';

/**
 * The menu button and menu for narrow screens. The menu is a native modal
 * <dialog>: the browser traps focus in it, closes it on Escape and makes the
 * page behind it inert. chrome.css locks the page's scrolling while it is open.
 */

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV_ITEMS } from '@/lib/constants';
import NavLink from './NavLink';

export default function MobileNav() {
  const pathname = usePathname();
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => dialog.current?.close(), [pathname]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className="site-menu-button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        Menu
        <svg viewBox="0 0 22 12" aria-hidden="true">
          <path d="M0 1h22M0 6h22M0 11h22" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      </button>

      <dialog
        ref={dialog}
        className="site-dialog"
        aria-label="Menu"
        // Safari does not focus a tapped button, so it has nothing to return focus to.
        onClose={() => button.current?.focus()}
        onClick={(event) => {
          // The dialog itself is only hit through its backdrop. A link closes the
          // menu too, including a link to the page already showing.
          const target = event.target as Element;
          if (target === event.currentTarget || target.closest('a')) event.currentTarget.close();
        }}
      >
        <div className="site-dialog-body">
          <div className="site-dialog-top">
            <Link className="site-wordmark" href="/">
              Rachel Pierce<small>Sanibel Island, Florida</small>
            </Link>
            <button
              type="button"
              className="site-menu-button"
              onClick={() => dialog.current?.close()}
            >
              Close
            </button>
          </div>
          <nav aria-label="Main">
            <ul className="site-rows">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <NavLink item={item} />
                  {item.children && (
                    <ul className="site-subrows">
                      {/* The row above already links to the whole collection. */}
                      {item.children
                        .filter((child) => child.href !== item.href)
                        .map((child) => (
                          <li key={child.href}>
                            <NavLink item={child} />
                          </li>
                        ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </dialog>
    </>
  );
}
