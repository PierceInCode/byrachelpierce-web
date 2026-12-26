# Shop test record: the real store inside our site (BRP-59)

Recorded 2026-12-26 from a local production build of the hidden page `/shop-test`, with the gallery's real Lightspeed store. Each run used a fresh automated Chromium browser. One low-cost item (Flamingo Keychain) was put in the bag. No order was placed.

## The short version

1. **The store and its checkout draw inside our page**, under our header and footer, at computer and phone size. The visitor's address stays on our site.
2. **Lightspeed's "disable all cookies" switch does not stop Facebook.** Facebook's tracking script still loads as soon as the shop opens, still sets its 90-day cookie, and still reports to Facebook.
3. **The same switch loses the shopping bag.** After a page reload the bag is empty. Without the switch it survives.
4. **A different documented setting did better in our test.** Answering "declined" to the store's consent question on the visitor's behalf, with the switch off, kept the bag, set no Facebook cookie and sent no reports to facebook.com. Facebook's script file was still downloaded.
5. **PayPal loads on the item page**, before anything is in the bag.

D41 point 4 assumed the switch removes the need for a cookie banner. Findings 2 and 3 mean that needs another look.

## What was not seen

The checkout was followed to its first step: bag, email address, and the store's terms. Going further means ticking "I agree with Terms & Conditions, Return Policy, Shipping & Payment Info, Privacy Policy" on the live store, which was not done. The shipping, address and card screens, and any card company's script that loads there, are therefore **not recorded**.

## How it looks

| Screen | What appears |
| --- | --- |
| Store front | Seven categories, then featured products. No prices in the list. |
| Item | Photo, name, price, stock, "Add to Bag", share buttons for Facebook, X and Pinterest, recommended items without prices. |
| Bag and checkout | One page: bag, shipping and total beside the email step. Buttons: Checkout, PayPal, Venmo. A PayPal Credit advertisement. The later steps are listed below. |

The store picks up our fonts and page background. Its buttons, orange links and layout are its own. "Powered by Lightspeed" shows at the bottom. At phone size everything fits the width with no sideways scrolling, and the first checkout step is usable.

## Who is contacted

"Switch on" is the page's normal state, at computer size.

| Company | Addresses | What loads | First seen |
| --- | --- | --- | --- |
| Lightspeed (Ecwid) | `app.ecwid.com`, `us-vir5-storefront-api.ecwid.com` | loader script, product and bag data | store front |
| Lightspeed, on Amazon's delivery network | `d34ikvsdm2rlij`, `d2j6dbq0eux0bg`, `d201eyh6wia12q` (all `.cloudfront.net`) | scripts and styles, photos, wording | store front |
| Facebook (Meta) | `connect.facebook.net`, `www.facebook.com` | tracking script, visit reports | store front |
| PayPal | `www.paypal.com`, `www.paypalobjects.com` | scripts, frames, images | item page |
| Visit statistics, only without the switch | `ecomm.events`, `d1tqsoh7s4xjz9.cloudfront.net` | statistics script, visit reports | store front |

We take the `cloudfront.net` addresses and `ecomm.events` to be Lightspeed's from how they are used; the addresses themselves do not name an owner.

### By type (switch on, computer size, all four screens)

| Type | Addresses |
| --- | --- |
| Script | `app.ecwid.com`, `d34ikvsdm2rlij.cloudfront.net`, `connect.facebook.net`, `www.paypal.com`, `www.paypalobjects.com` |
| Stylesheet | `d34ikvsdm2rlij.cloudfront.net` |
| Image | `d2j6dbq0eux0bg.cloudfront.net`, `www.facebook.com`, `www.paypalobjects.com` |
| Data (including background reports) | `us-vir5-storefront-api.ecwid.com`, `d201eyh6wia12q.cloudfront.net`, `www.paypal.com`, `www.facebook.com` |
| Frame | `www.paypal.com` |
| Font | none seen downloading; the store declares fonts from two more addresses (see the content policy section) |

## How much, how fast

Requests and size, not counting our own site's files (about 390 KB on first load).

| Screen | Computer, switch on | Computer, switch off | Phone, switch on | Computer, "declined" only |
| --- | --- | --- | --- | --- |
| Store front | 51 / 2,632 KB | 53 / 2,631 KB | 51 / 3,447 KB | 51 / 2,519 KB |
| Item | 31 / 679 KB | 37 / 681 KB | 30 / 438 KB | 34 / 681 KB |
| Added to bag | 8 / 17 KB | 9 / 17 KB | 8 / 17 KB | 7 / 17 KB |
| Bag and checkout | 17 / 249 KB | 18 / 249 KB | 16 / 242 KB | 16 / 249 KB |
| **Total** | **107 / 3,577 KB** | **117 / 3,578 KB** | **105 / 4,144 KB** | **108 / 3,466 KB** |
| Store first drawn | 2.0 s | 2.0 s | 1.5 s | 1.4 s |

Times are one run each on a fast connection with our site served locally. The differences between columns are not meaningful, and real phones will be slower. Most of the size is product photos.

## Cookies

| Cookie | Belongs to | Lasts | Switch on | Switch off | "Declined" only |
| --- | --- | --- | --- | --- | --- |
| `_fbp` | our address, set by Facebook's script | 90 days | from the store front | from the store front | never |
| `__cf_bm` | `.ecwid.com` | 30 minutes | from the store front | from the store front | from the store front |
| `ec-33134078-session` | our address, set by the store | 90 days | never | once an item is in the bag | once an item is in the bag |

No cookie changed between adding to the bag and the first checkout step. PayPal set no cookie in this test, and one from facebook.com was offered without a name and not kept. A browser already signed in to either may behave differently. `__cf_bm` is commonly Cloudflare's robot check.

### Other storage on our address (no expiry)

| Name | Switch on | Switch off | "Declined" only |
| --- | --- | --- | --- |
| `lastExternalReferrer`, `lastExternalReferrerTime` | yes | yes | no |
| `ec-33134078-checkout` | no | yes | yes |
| `__eca_v_id_`, `__eca_s_id_` | no | yes | no |
| `PSec__storefront__ab__test__33134078…` | no | yes | no |
| `__paypal_storage__` (from the item page on) | yes | yes | yes |

PayPal's own frames also hold a `__paypal_storage__` entry on `www.paypal.com`.

### Does the bag survive?

| | Switch on | Switch off | "Declined" only |
| --- | --- | --- | --- |
| Going to another page by a link and back | yes | yes | not tested |
| Reloading the page | **no, bag is empty** | yes | yes |

### The settings compared

- **Switch on:** `disable_all_cookies = true`. What `/shop-test` does.
- **Switch off:** `/shop-test?cookies=all`. The store asked no consent question and showed no banner to this visitor.
- **"Declined" only:** `tracking.ask_consent = true` and `tracking.user_response = "DECLINED"`. Injected by the test; the page has no address for it. Statistics reports to `ecomm.events` continued.
- **Both together:** same as the switch alone. Facebook loaded and the bag was lost.

The Facebook tracker is most likely a setting in the store's own control panel; that was not checked. Turning it off there would affect the current shop too, so it is the gallery's decision.

## Content policy

Our site's content policy only reports; it blocks nothing, and it was left as it is. The browser reported the store under these headings. An enforced policy would have to allow them, plus whatever the later checkout screens use.

| Directive | Addresses reported |
| --- | --- |
| `script-src` | `app.ecwid.com`, `d34ikvsdm2rlij.cloudfront.net`, `connect.facebook.net`, `www.paypal.com`; switch off: `d1tqsoh7s4xjz9.cloudfront.net` |
| `style-src` | `d34ikvsdm2rlij.cloudfront.net` |
| `img-src` | `d2j6dbq0eux0bg.cloudfront.net`, `www.facebook.com` |
| `font-src` | `don16obqbay2c.cloudfront.net`, `ec-icons.shopsettings.com` |
| `connect-src` | `us-vir5-storefront-api.ecwid.com`, `d201eyh6wia12q.cloudfront.net`, `www.paypal.com`, `www.facebook.com`; switch off: `ecomm.events` |
| `frame-src` | `www.paypal.com` |

PayPal's own frame also reported `www.paypalobjects.com` images. The only console errors were our Vercel statistics script, which does not exist on a local build.
