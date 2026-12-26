'use client';

import Script from 'next/script';
import { useEffect, useState } from 'react';

// Public: it is part of the shop's own address (SHOP_URL).
const STORE_ID = '33134078';
const CONTAINER_ID = `my-store-${STORE_ID}`;

type StoreWindow = Window & {
  ec?: { config?: Record<string, unknown> };
  ecwid_script_defer?: boolean;
  ecwid_dynamic_widgets?: boolean;
  _xnext_initialization_scripts?: { widgetType: string; id: string; arg: string[] }[];
  ecwid_onBodyDone?: () => void;
  Ecwid?: { destroy?: () => void };
};

/**
 * The storefront, loaded the way Lightspeed documents for sites that change
 * pages without a full reload ("Dynamic embedding of the storefront"):
 * https://docs.ecwid.com/api-reference/rest-api/storefront-widget-details/dynamic-loading-for-storefront-widget
 *
 * The store reads its settings as its script starts, so the script is only
 * rendered once they are in place.
 *
 * `?cookies=all` leaves the store's non-essential cookies on, for comparison.
 * It is read when the page loads.
 *
 * The site's Content-Security-Policy (next.config.ts, report-only) does not
 * list the store. Seen reported on 2026-12-26, up to the first checkout step:
 *   script-src   app.ecwid.com d34ikvsdm2rlij.cloudfront.net
 *                connect.facebook.net www.paypal.com
 *                d1tqsoh7s4xjz9.cloudfront.net (only with ?cookies=all)
 *   style-src    d34ikvsdm2rlij.cloudfront.net
 *   img-src      d2j6dbq0eux0bg.cloudfront.net www.facebook.com
 *   font-src     don16obqbay2c.cloudfront.net ec-icons.shopsettings.com
 *   connect-src  us-vir5-storefront-api.ecwid.com d201eyh6wia12q.cloudfront.net
 *                www.paypal.com www.facebook.com
 *                ecomm.events (only with ?cookies=all)
 *   frame-src    www.paypal.com
 * Choosing Square on the payment screen also contacts:
 *   script, style, img, frame  web.squarecdn.com
 *   font-src     square-fonts-production-f.squarecdn.com
 *   connect-src  pci-connect.squareup.com
 * Full record: docs/intake/shop-test-record.md
 */
export function StoreEmbed() {
  const [configured, setConfigured] = useState(false);

  useEffect(() => {
    const w = window as StoreWindow;
    w.ec = w.ec || {};
    w.ec.config = w.ec.config || {};
    w.ec.config.storefrontUrls = { cleanUrls: false };
    if (new URLSearchParams(window.location.search).get('cookies') !== 'all') {
      w.ec.config.disable_all_cookies = true;
    }

    w.ecwid_script_defer = true;
    w.ecwid_dynamic_widgets = true;
    w._xnext_initialization_scripts = [
      { widgetType: 'ProductBrowser', id: CONTAINER_ID, arg: [`id=${CONTAINER_ID}`] },
    ];

    // Back on this page after visiting another: the script is still loaded and
    // only has to draw the store again.
    w.ecwid_onBodyDone?.();
    setConfigured(true);

    return () => w.Ecwid?.destroy?.();
  }, []);

  return (
    <>
      <div id={CONTAINER_ID} />
      {configured && (
        <Script
          id="ecwid-script"
          src={`https://app.ecwid.com/script.js?${STORE_ID}&data_platform=code&data_date=2026-12-26`}
          strategy="afterInteractive"
        />
      )}
    </>
  );
}
