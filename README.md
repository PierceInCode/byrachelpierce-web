# by Rachel Pierce — byrachelpierce.com

Marketing and experience website for the **by Rachel Pierce** art gallery on Sanibel Island, Florida (1571 Periwinkle Way). Presents Rachel's 528-painting collection, her 14 island murals, and the gamified **Mural Selfie Trail**. This is a marketing site — e-commerce lives on an external Lightspeed shop.

## Governing documents

| Doc                                                            | What it is                                                                                      |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| [`docs/SITE-ARCHITECTURE-v2.md`](docs/SITE-ARCHITECTURE-v2.md) | Behavior contract: what every feature does (incl. design language §12 and the AR tool spec §13) |
| [`docs/FINAL-BUILD-SPEC.md`](docs/FINAL-BUILD-SPEC.md)         | Process contract: milestones R0–R5, quality gates, CI, engineering rules                        |
| [`OPERATOR-GUIDE.md`](OPERATOR-GUIDE.md)                       | The supervising human's runbook                                                                 |
| [`CLAUDE.md`](CLAUDE.md)                                       | Standing orders for Claude Code build sessions                                                  |
| [`PROGRESS.md`](PROGRESS.md) / [`DECISIONS.md`](DECISIONS.md)  | Live state · judgment-call log                                                                  |

## Tech stack

- **Next.js 15.5.20** (App Router, React 19) · **TypeScript 5** (strict) · **Tailwind CSS v4** (CSS-first `@theme` tokens in `src/app/globals.css`)
- **Turso** (libSQL/SQLite) via **Drizzle ORM** — auth, trail, and painting catalog. The production DB is live; see Spec §3 rule 1 before touching anything.
- **Auth.js v5** (pinned beta) + **Resend** magic-link email · **Leaflet** mural map · **Vercel** hosting + **Vercel Blob** for art images (R2)
- **Vitest** (+ V8 coverage) for unit/integration tests, **ESLint** + **Prettier** for lint/format, **Playwright** for e2e (minimal scaffold from R2 — image budgets only; full suite lands R3)

## Quickstart (local, no cloud credentials needed)

```powershell
npm ci
# .env.local minimum for local dev:
#   TURSO_DATABASE_URL=file:./dev.db
#   AUTH_SECRET=<any random string locally>
#   NEXTAUTH_URL=http://localhost:3000
#   NEXT_PUBLIC_ART_BASE_URL — leave unset locally; defaults to /art (serves
#     straight from the gitignored public/art/ folder). Set to the Vercel
#     Blob public URL only in deployed environments.
npm run db:seed-ci        # builds a local file DB from drizzle/ + tests/fixtures
npm run dev                # http://localhost:3000
```

## Commands

| Command                                      | What it does                                                               |
| -------------------------------------------- | -------------------------------------------------------------------------- |
| `npm run dev`                                | Start the dev server against `.env.local` (`file:./dev.db` by default)     |
| `npm run build`                              | Production build (`next build`)                                            |
| `npm run lint`                               | ESLint, zero warnings allowed                                              |
| `npm run format` / `format:check`            | Prettier write / check                                                     |
| `npm run typecheck`                          | `tsc --noEmit`                                                             |
| `npm run test`                               | Vitest (unit + integration, per-test-file file DBs)                        |
| `npm run test:coverage`                      | Vitest with V8 coverage; thresholds enforced in `vitest.config.ts`         |
| `npm run check`                              | lint + format:check + typecheck + test — the standard local gate           |
| `npm run db:seed-ci`                         | Rebuild `ci.db` from `drizzle/` migrations + `tests/fixtures/catalog.json` |
| `npm run e2e`                                | Playwright against a built + seeded site (image-budget test only until R3) |
| `npx tsx scripts/sync-art-blob.ts --dry-run` | Print the `public/art/` → Blob upload plan; no token needed                |
| `npm run mosaic:build`                       | Rebuild the home-page mosaic (layout + tile atlas) from the catalogue      |
| `npm run mosaic:coast`                       | Rebuild Sanibel's outline from `scripts/mosaic/source/SanibelCapSil.svg`   |

Full gate definitions: Spec §4.1. CI (`.github/workflows/ci.yml`) runs the same commands on every push to `main` and every PR.

## Repo map

```
src/app/            App Router pages. page.tsx is the home page (the island mosaic, full screen);
                    (site)/ holds every other page inside the shared header and footer
src/app/api/        Route handlers: auth ([...nextauth]), trail (checkin, status)
src/components/     UI (mosaic/ = the home page, collection/, trail/, map, chrome)
src/lib/            Services: art-service, trail-service, trail-emails, mural-data, constants
src/lib/mosaic/     Home-page data: Sanibel's outline, the tile layout, places, panel copy (DECISIONS D24)
src/db/             Drizzle schema + client (Turso / file: DBs)
drizzle/            Migration SQL, generated by drizzle-kit — never hand-edited
scripts/            Data pipelines (art extraction/migration, CI seeding, sync-art-blob.ts)
tests/              Vitest suite — helpers/ (file-DB factory, fixture seeding), fixtures/, lib/
docs/               Specification documents (agent-read-only; docs/intake/ = operator content drop zone)
public/art/         Art images — gitignored; source of truth for sync-art-blob.ts; served from Vercel
                    Blob in deployed environments via artUrl() (src/lib/art-url.ts, Architecture §6)
```

## Brand at a glance

Deep teal water (`--color-gulf`), cream paper panels (`--color-paper`), ink text, Boska display type and Switzer text, self-hosted from `public/fonts/` (DECISIONS D24, D26). The older pages still carry the legacy teal and coral tokens until each is rebuilt in the new design (PLAN.md Phase 3); Architecture §12 described that older look.

## External

Shop: https://store33134078.company.site/ · Instagram [@by_rachelpierce](https://www.instagram.com/by_rachelpierce/) · sister businesses: [Pierce's Paw Paradise](https://www.piercespawparadise.com), [Home by Rachel Pierce](https://www.homebyrachelpierce.com)
