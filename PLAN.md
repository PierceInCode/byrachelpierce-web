# byrachelpierce.com: plan to finish the site

Written 2026-10-06 from a top-down audit of the repo on `development` (commit `facc750`), the live Wix site, the Vercel project and the owner's asset folder. The decisions in section 4 were taken the same day.

- "Owner" means Matthew or Rachel. "Agent" means Claude working in this repo.
- Nothing here is ticketed yet. The Jira project BRPWebsite (key BRP) gets its epics and tickets from this document.

---

## 1. Where things stand

### Built and working

- The island mosaic home page (new design) on `development`, verified locally: check, build, e2e, Lighthouse.
- The collection: 9 category pages, search, filters, pagination, 528 painting pages, all from the Turso database.
- The murals map (14 real locations with addresses and coordinates).
- The selfie trail: magic-link sign-in, check-ins, completion emails.
- Deploy plumbing: Vercel project, Blob image hosting, 38 redirect rules from the Wix addresses, sitemap, robots, Vercel Analytics, CI on a self-hosted runner, a Lighthouse budget, 237 unit tests, 59 end-to-end tests.

### Not working or not real

- **Old design everywhere but home.** Every other page still wears the old design, and its fonts never load (the CSS asks for font names that `next/font` does not register), so those pages render in Georgia and Trebuchet.
- **No way to contact the gallery.** The mosaic form sends nothing. `/contact` has no email or phone. `/custom` says "form coming soon".
- **Placeholder pages.** `/press` shows three invented headlines under real publication names. `/visit` says "Under Construction". `/ar` is a coming-soon page with a dead signup.
- **A real bug.** On a category page, any search or filter drops the category: `/collection/sea-life?medium=Watercolor` returns every watercolor on the site.
- **Rough catalogue data.** 166 of 528 titles look like filenames or typos. 19 pairs of records share one image. Sizes are empty for all 528, availability for 527. The owner's catalogue database is now the source of truth; the import from it is the fix.
- **Murals are names and addresses only.** No title, description, year or photo on any of the 14. The trail promises a "special reward" that is defined nowhere.
- **Unconfirmed copy.** The mosaic's Giving and About text and the `/story` biography were drafted from public sources. Rachel has not confirmed them, and they contradict each other (and the catalogue) on what she paints in.
- **Partial SEO plumbing.** No canonical tags, no structured data, no social-share image, no custom 404, pagination crawlers cannot follow, and `/online-store/*` addresses from Wix that would 404 after cutover.
- **Deploy blocked on operator steps.** Blob upload of the mosaic images, the "Shine on Sanibel" production row, the Resend email account.

### Facts from the live site worth keeping

To confirm with Rachel, not to copy blindly.

- The only name, address, phone and hours on the Wix site: "Rachel Pierce Art Gallery", 1571 Periwinkle Way, Sanibel, Florida 33957, "OPEN EVERYDAY 10-4", 239-292-3327.
- The Wix privacy policy is real legal text (about 3,400 words) for "By Rachel Pierce, LLC".
- The Wix YouTube link is the channel `UCS-vpysj6A7F5DRqcEcCu-A`. The Instagram handle is `by_rachelpierce`.
- The jewelry page says the jewelry is a Mark Loren collaboration sold on his site. The Lightspeed store has no jewelry; its "Jewelry" address answers with the general product list.
- The domain is registered at GoDaddy, but its name servers are Wix's, so DNS is managed inside Wix today.
- Email on the domain runs on Microsoft 365 (MX, SPF and verification records). Moving DNS off Wix must recreate those records first, or email breaks.
- The Wix blog's newest post is "Live Painting", 17 September 2020. All 55 posts are from July to September 2020.

---

## 2. The order of work

Six phases. Phases 1 and 2 run alongside everything else because they wait on people, not code. Within a phase, items are in order.

### Phase 0: Foundations

Agent work, starts now, about a week. Everything later builds on these.

**0.1 Design system for the whole site**

- Lift the mosaic's palette, type and spacing out of `.mosaic` into global tokens.
- Self-host Boska and Switzer: one request on every page, no third-party CSS.
- Remove the dead Playfair and Jura loading.
- New base typography, links, focus rings, buttons and form fields.
- This is the prerequisite for every page rebuild in Phase 3.

**0.2 New shared chrome**

- Header, navigation, mobile menu and footer in the new design.
- Skip link, correct keyboard behaviour, a working `aria-current`.
- The full page list in the nav (today Press, Custom and Trail are missing; AR is hidden by decision 8).

**0.3 Site plumbing pages**

- `not-found.tsx` and `error.tsx` in the new design.
- A default social-share image, a web manifest, security headers.

**0.4 Repo hygiene that prevents accidents**

- Guard or delete `npm run db:migrate-art` (an unguarded insert against whatever the environment points at).
- Pin `npm run lighthouse` to a local file database. Stop Lighthouse uploading reports to public storage.
- Make CI run on `development` and on pull requests. Add `npm audit`.
- Add a mobile viewport to the end-to-end suite. Run axe in it.

**0.5 Fix the category filter bug**

- `searchPaintings` gets a category argument, with a regression test.
- Pagination becomes real links.
- Cache the collection landing queries (today about 36 sequential database round trips per request).

**0.6 Records**

- Correct `PROGRESS.md`: the mosaic is pushed; M0 and M1 are on `main`.
- Record in `DECISIONS.md` that the Chuck-era milestone gates in the spec are retired in favour of this plan and Jira.

### Phase 1: Data

Agent work. Starts as soon as Rachel has entered data worth importing; it can run more than once.

**1.1 Import from the owner's database**

- Source: `ArtDatabase/art_collection.db`, edited through `art_admin.py`. Keyed on its `id`, which matches the site's source ids one to one.
- Fields: title, width, height, depth in inches (exact size or no size; the catalogue's size band is never shown), medium, format, location, availability, year, series, notes, tags.
- Writes the catalogue file and the local database. The production load is an operator step with backup, dry run and verification.

**1.2 Page addresses and redirects**

- New page addresses from the clean titles.
- A redirect table from the current 528 addresses to the new ones. Cheap now, impossible after launch.
- Image files renamed to match and uploaded to Blob.

**1.3 Duplicates**

- Rachel resolves the 19 same-image pairs in the admin page (decision 13).
- The import takes the database as it stands and prints any remaining identical pairs as a warning.
- The list of pairs goes to her in the Phase 2 spreadsheet.

**1.4 Categories and tags**

- Carry the "Lily" and "Other plants" split through to the site (done at the source already).
- Place the 9 uncategorised paintings.
- Decide what to do with the 24 unused tags and the empty "Products Available" group.
- Keep the filter panel to tags that mean something to a visitor.

**1.5 One source of truth for the mosaic**

- Rebuild the tile layout from the catalogue the database is written from, so a renamed, archived or added painting cannot leave a dead tile.
- Decide whether duplicates and untitled works belong on the island.

### Phase 2: Content from Rachel

Owner work, in parallel, and the long pole. Nothing an agent can invent; each item has a place in the repo waiting for it.

Delivery format (decision 12): spreadsheets in `docs/intake/`, one per topic (murals, press, facts and sign-offs, duplicates). The murals sheet matches the `murals.csv` the ingest script already reads.

**2.1 Murals**

- Title, one or two sentences, year, and a photo for each of the 14 walls.
- Is the Rec Center "Heron Room" a 15th?

**2.2 Trail reward**

- What it is, any limits, and confirmation that gallery staff will honour the codes.

**2.3 Press**

- The real clippings: outlet, headline, date, link or scan.
- Known so far: Estero Life (July 2019), Fort Myers Scene, Florida Weekly, Gulfshore Business, Santiva Chronicle, Island Reporter.

**2.4 Biography and Giving sign-off**

- TV years and station, the 2020 and January 2022 dates, "four children".
- Her SCCF and CFI roles, Ding Darling 2021, the Golisano mentoring, the "18 businesses" after Ian.
- The quote on `/story`, and which media she works in.

**2.5 Gallery facts**

- Hours, phone, public email, recurring events.
- The legal entity name.
- The sister businesses: names, addresses, sites.
- The YouTube channel.

**2.6 Commission process**

- The four steps on `/custom`, and whether a newsletter exists.

**2.7 Policies**

- Privacy (the Wix one can be carried over if still accurate).
- Returns and shipping, or links to the Lightspeed store's.

**2.8 Photos**

- The portrait for `/story`, photos of the gallery and the sister businesses, category cover images if wanted.

**2.9 Category copy**

- 50 to 100 words per category.
- Names for any subject pages (sea turtles, octopus, manatees, flamingos, shells).

### Phase 3: Page rebuilds in the new design

Agent work, in this order (by visitor value). Every rebuild includes: the new design on phone and desktop; accessibility (contrast, keyboard, headings, labels); metadata with canonical and share image; unit and end-to-end tests; a Lighthouse check.

**3.1 Collection landing and category pages**

- The most-visited pages after home, and the redirect targets for 17 Wix gallery pages.
- Category intros, crawlable pagination, honest availability wording, sensible filters.

**3.2 Painting page**

- Clean title, real size and availability, grouped tags, related works.
- A shop or enquire action that matches availability.
- Structured data for the artwork.

**3.3 Visit**

- Name, address, phone, hours, map, directions, events, the sister businesses.
- Takes over the Wix "retail locations" and "events" content.
- This page carries the gallery's identity for Google.

**3.4 Contact and commissions**

- One working form backed by Resend, with spam protection and a confirmation.
- Used by the mosaic Contact tab, `/contact` and `/custom`.
- `/contact` and `/visit` stay separate (decision 7): Visit is where and when; Contact is form, email, phone and commissions.

**3.5 Story**

- Rebuilt around the confirmed biography and real photos.
- The mosaic About tab draws from the same text.

**3.6 Murals and the trail**

- Mural pages with photo, title, description and year.
- The trail restyled.
- Reliability fixes: emails sent with `after()`, branded sign-in and error pages, one Resend key name, no personal fallback address, rate limiting.

**3.7 Press**

- Real clippings, grouped by year, with images and links.

**3.8 AR**

- Hidden until it exists (decision 8): removed from navigation and the sitemap; the address redirects to `/collection`.
- The real tool is post-launch work.

**3.9 Home mosaic follow-ups**

- The phone copyright line.
- Crawlable links to categories and key pages in the server HTML.
- Keyboard access to tiles (a list view behind the canvas), tab and dialog semantics.
- The vector logo when it arrives.

### Phase 4: SEO overhaul

Agent work, threaded through Phase 3 and finished before cutover.

**4.1 Canonical host is `www.byrachelpierce.com`** (decision 1)

- Applied in sitemap, robots, metadata, tests and the cutover runbook.
- The bare domain redirects to www in one hop, path preserved.

**4.2 Canonical tags on every page**

- Including the dynamic ones.
- `noindex` on any host that is not production (the vercel.app addresses are indexable today).

**4.3 Structured data**

- ArtGallery/LocalBusiness: name, address, phone, hours, geo, social profiles.
- Person for Rachel. WebSite on the home page. VisualArtwork on painting pages. BreadcrumbList.

**4.4 Redirect map, second pass**

- Add `/online-store/:path*` to the Lightspeed store with the path kept (Lightspeed answers unknown ids with its general listing, which beats a 404).
- `/jewelry` keeps going to the store front page (decision 6).
- The blog stays redirected to `/press` with nothing migrated (decision 5); individual targets only if Search Console later shows a post with traffic.
- Give the policy pages a real target. Cover `/blog-feed.xml` and `/blog/page/N`.
- Extend the redirect tests to www and trailing-slash variants.

**4.5 Subject landing pages**

- Sea turtles, octopus, manatees, seahorses, shells, fish, flamingos: the seven-to-one Wix redirects become one-to-one.

**4.6 Sitemap and images**

- `lastmod` and image entries in the sitemap.
- Share images per page type. Alt text from the clean titles.

**4.7 Search Console, Bing, Google Business Profile**

- Whether the property is verified is still unknown (decision 2). If it is, get access or an export of the last 16 months. If not, add the verification record in Wix DNS now, while Wix still serves the site.
- After cutover: submit the new sitemap, watch coverage and 404 reports.
- Google Business Profile: confirm the listing matches the site; update its website link at cutover.
- Measurement stays Vercel Analytics, plus Speed Insights (decision 4).

**4.8 Post-cutover check script**

- Fetches every address in the Wix inventory (102 sitemap addresses plus the store and blog paths) against the live domain and reports anything that is not a 200 or a single hop.

### Phase 5: Platform and operations

Operator and agent together.

**5.1 Email**

- New Resend account and domain verification. DNS is in Wix's panel today (decision 3), so the Resend records can be added there now, before cutover.
- Messages go to a `byrachelpierce.com` mailbox Rachel reads (decision 11; exact address still to be named).
- The site sends from an address on the domain. `GALLERY_EMAIL`, `EMAIL_FROM`, one key name.

**5.2 Images**

- The Blob upload as a documented, repeatable step.
- The renamed images from Phase 1.

**5.3 Production data steps**

- The "Shine on Sanibel" row now. The Phase 1 import later.
- Both with backup and verification.

**5.4 Dependency decisions**

- `next-auth` is pinned to a 2024 beta that matters only because sign-in uses the email provider: run `npm audit`, decide whether to upgrade.
- Next 15.5 to 16: not needed for launch; decide after.

**5.5 Admin panel on the site**

- After launch (decision 9). Until then, the local admin page plus the import is the editing path.
- The shop stays the Lightspeed store, linked out, unchanged (decision 10).

### Phase 6: Launch

**6.1 Pre-flight**

- Every Phase 2 item confirmed or deliberately hidden.
- Lighthouse budgets green on the real pages. Full redirect inventory green on a preview.
- Rachel walks the site on her phone.

**6.2 Cutover**

- Per the existing HT3 runbook, amended for what DNS looks like.
- Move the name servers from Wix to GoDaddy (or Cloudflare), with the Microsoft 365 mail records, the Resend records and the Search Console record recreated first and verified.
- Attach `www.byrachelpierce.com` and the bare domain in Vercel; the bare domain redirects to www.
- Keep Wix live for a week for rollback.
- Run the post-cutover check, submit the sitemap, update Google Business Profile and the social bios.

**6.3 After launch**

- Watch Search Console and Vercel Analytics for two weeks.
- Then: the admin panel, AR, the newsletter if wanted, the Next 16 upgrade.

---

## 3. What depends on what

- **Owner database** feeds Phase 1 (data), which feeds the painting pages, the mosaic rebuild and the address redirects.
- **Rachel's content** (Phase 2) feeds Visit, Story, Press, the mural pages, the trail reward and the policies.
- **Design system (0.1)** feeds the chrome (0.2), which feeds every Phase 3 page.
- **DNS access** feeds the Resend domain, which feeds the contact form and trail sign-in in production.
- **Search Console** feeds the blog-post mapping and the post-launch watch.
- **All of the above** feed the launch.

The two things that set the launch date are Rachel's content (Phase 2) and the email domain (5.1). Everything else is agent work that can start now.

---

## 4. Decisions (operator, 2026-10-06)

| #   | Question                 | Decision                                                                                            |
| --- | ------------------------ | --------------------------------------------------------------------------------------------------- |
| 1   | Canonical host           | Keep `www.byrachelpierce.com`; bare domain redirects to it                                          |
| 2   | Search Console           | Unknown whether verified; operator to check (property dropdown at search.google.com/search-console) |
| 3   | Domain and DNS           | Registrar GoDaddy; name servers at Wix; Microsoft 365 email on the domain (found by lookup)         |
| 4   | Analytics                | Vercel Analytics only (plus Speed Insights); no GA4, no pixel                                       |
| 5   | Wix blog                 | Redirect to `/press`, no content migrated; newest post is from September 2020                       |
| 6   | `/jewelry`               | Keeps redirecting to the Lightspeed store front page (the store has no jewelry)                     |
| 7   | Page set                 | `/contact` and `/visit` stay separate pages                                                         |
| 8   | AR page                  | Hidden until the feature exists; address redirects to `/collection`                                 |
| 9   | Admin panel on the site  | After launch                                                                                        |
| 10  | Shop                     | Lightspeed stays as is, linked out                                                                  |
| 11  | Contact inbox and sender | A `byrachelpierce.com` mailbox (address to be named); sender on the domain via Resend               |
| 12  | Rachel's input           | Spreadsheets in `docs/intake/`, one per topic                                                       |
| 13  | Duplicate paintings      | Rachel resolves them in the admin page; the import takes the database as is                         |

Also decided the same day:

- The catalogue source of truth is `ArtDatabase/art_collection.db`, edited through `art_admin.py`.
- Paintings get actual sizes in inches (new `width_in`, `height_in`, `depth_in` columns and admin boxes). Exact size or no size: the catalogue's size band is never shown to visitors (operator ruling).
- The fused "LillyOther plants" tag is split into "Lily" and "Other plants" at the source.

Still open:

- The Search Console check (2).
- The exact destination mailbox (11).
- The Jira project BRPWebsite, which has to be created by hand before ticketing.

---

## 5. Timeline and tickets (Jira project BRP)

Re-planned 2026-12-23: every open ticket moved forward 78 days from the 2026-10-06 plan. Target cutover: Wednesday 2027-02-24. Jira holds the live dates and statuses.

| Phase                     | Epic   | Start      | Due                      | Tickets                                |
| ------------------------- | ------ | ---------- | ------------------------ | -------------------------------------- |
| 0 Foundations             | BRP-1  | 2026-12-23 | 2027-01-03               | BRP-8 to BRP-13                        |
| 1 Data                    | BRP-2  | 2026-10-08 | 2027-01-31               | BRP-14 to BRP-18 (14, 16, 17, 18 done) |
| 2 Content from Rachel     | BRP-3  | 2026-12-24 | 2027-01-24               | BRP-19 to BRP-28                       |
| 3 Page rebuilds           | BRP-4  | 2027-01-06 | 2027-02-11               | BRP-29 to BRP-37                       |
| 4 SEO overhaul            | BRP-5  | 2026-12-30 | 2027-02-13               | BRP-38 to BRP-45                       |
| 5 Platform and operations | BRP-6  | 2026-12-23 | 2027-02-13               | BRP-46 to BRP-49                       |
| 6 Launch                  | BRP-7  | 2027-02-17 | 2027-03-10               | BRP-51 to BRP-53                       |
| 7 After launch            | BRP-54 | 2027-03-03 | 2027-04-18 (placeholder) | BRP-50                                 |

Owner-assigned tickets: BRP-3, 16, 20 to 28, 44, 46, 47, 48, 51, 52, 53. Dependencies are "blocks" links in Jira.

## 6. Next

1. Done 2026-10-06: Jira project BRPWebsite created and ticketed from this plan.
2. Agent starts Phase 0 on `development`; nothing in it waits on an answer.
3. Phase 1 starts as soon as Rachel has entered data worth importing. Phase 3 page rebuilds start once the design system (0.1) and chrome (0.2) exist.
