# Decisions — byrachelpierce-web takeover (finish R5, ship v1.0.0)

**The veto contract.** This file is the ledger of every judgment call Chuck made while planning this takeover run. **Nothing executes until you have read it.** Approving the plan at Gate 1 means approving these decisions; `/chuck:run` refuses to start until `.chuck/plan-approved` exists, and only you create that marker. Read it like it owes you money.

`VETO POINT: yes` means a close call reasonable people would differ on — overrule freely. `VETO POINT: no` means settled by your scope or by verified fact, recorded for transparency.

**Continuity note:** this project's prior ledger (entries 001–035, R0–R4 era) is archived **verbatim and unedited** at `DECISIONS-r0-r4.md`; entries below cite it as "legacy 0NN". The execution-verified audit these decisions rest on is `TAKEOVER-AUDIT-2026-07-06.md`.

---

## D1 — Audit-first takeover mode

**Decision:** Planning ran in audit-first mode: real suites executed, git/CI/tag state inventoried, production claims re-verified or explicitly flagged pending, before any work item was written. Results in `TAKEOVER-AUDIT-2026-07-06.md`.

**Why:** The folder holds live source with a production database, and this repo's own history proves "DONE" records lie (legacy 035: R1's production migration was recorded operator-verified and had never run). SCOPE mandates it.

**Alternatives rejected:** Greenfield planning — factually wrong for a project with R0–R4 shipped.

VETO POINT: no

## D2 — The existing governing docs remain the authority

**Decision:** `docs/SITE-ARCHITECTURE-v2.md` stays the behavior contract and `docs/FINAL-BUILD-SPEC.md` the process ancestry; the Chuck package (root `BUILD-SPEC.md`, `byrachelpierce-web_Architecture_v1.md`, `.chuck/gates.json`) wraps them, carries R5's content as M1–M3, and never contradicts them. Agents still never edit `docs/`.

**Why:** SCOPE "Already decided" #1. Re-inventing a proven contract mid-ship is pure risk.

**Alternatives rejected:** Superseding the docs with a fresh architecture — churn without benefit; the site is built to the existing contract.

VETO POINT: no

## D3 — Ledger reconciliation: archive-and-continue, never overwrite

**Decision:** Legacy `DECISIONS.md` (001–035) → `DECISIONS-r0-r4.md` and legacy `PROGRESS.md` → `PROGRESS-r0-r4.md`, both moved with `git mv` (history follows), content untouched. Root `DECISIONS.md`/`PROGRESS.md` are now Chuck-format. `OPERATOR-GUIDE.md` keeps its full existing content with Chuck sections appended.

**Why:** Chuck's machinery (package checker, gate hooks, Milquetoast) requires its formats at these exact paths, and the legacy ledgers are an audit trail that must survive intact. Renaming preserves both.

**Alternatives rejected:** (a) Appending Chuck entries into the legacy format — fails the package checker and muddles two numbering schemes; (b) parallel `CHUCK-DECISIONS.md` — two live ledgers guarantee drift; (c) rewriting the legacy files — destroys the audit trail (never).

VETO POINT: yes

## D4 — Branch model: keep `main`, insert `chuck/integration`, PR-only to `main`

**Decision:** The default branch stays `main` through v1.0.0 (audit F5 recommendation — CI triggers, Vercel production, and the remote HEAD are all wired to it; renaming a live wired branch mid-ship is risk for zero functional gain). `chuck/integration` is created off `main`; work happens on `chuck/M<n>` branches merged to `chuck/integration` on PASS gate artifacts; `chuck/integration` reaches `main` only by an operator-merged PR at each checkpoint (which is also the production deploy). No `master` branch is created; where Chuck's conventions say "master moves at ship", read "the final checkpoint PR to `main` + tag `v1.0.0`".

**Why:** Preserves both regimes: the operator's PR-only discipline (held for PRs #2–#12) and Chuck's always-green integration branch. Deploys must reach `main` mid-run (M1 code, M2 content), so a ship-only trunk move would not work here.

**Alternatives rejected:** (a) Renaming `main`→`master` — operator's standing preference elsewhere, but breaks CI/Vercel wiring mid-ship (revisit post-v1.0.0 if wanted); (b) dropping `chuck/integration` and PRing `chuck/M<n>` straight to `main` — simpler, one less merge layer, but loses the gate-artifact merge-block that makes the run auditable. If you prefer (b), say so at Gate 1; it is workable.

VETO POINT: yes

## D5 — Milestone structure: M0 baseline → M1 R5-code → M2 content → M3 cutover

**Decision:** Four milestones. M0: audit closure + hygiene debts + production re-verification + secret rotation. M1: Spec §10.1 items 1–4 (sitemap/robots/metadata, Wix redirects, analytics, Lighthouse). M2: the operator+Rachel content loop with real mural content live (legacy Spec §9.2 ship-line condition). M3: env/Resend/DNS cutover + smoke matrix + `v1.0.0` (Spec §10.1 items 5–7, §10.2).

**Why:** Dependency order is real: M3 is hard-blocked on M2 (Invariant 4 — no placeholder fiction at go-live) and on M0's rotation (new secrets go into the M3 env checklist). M1 is pure code and can't slip past cutover. Splitting content (M2) from cutover (M3) keeps the human-hands long pole from blocking reviewable code work.

**Alternatives rejected:** (a) One monolithic "R5" milestone — hides the human-hands dependency and makes checkpoint pauses meaningless; (b) folding hygiene into M1 — audit closure deserves its own gate so the takeover baseline is provably green before new code lands.

VETO POINT: yes

## D6 — Lighthouse tooling: `@lhci/cli`

**Decision:** `@lhci/cli` (devDependency, pinned) implements `npm run lighthouse` (local seeded build) and `npm run lighthouse:prod` (real domain), asserting Performance ≥ 85 mobile / Accessibility ≥ 95 / SEO ≥ 95 on `/`, `/collection`, one painting page, `/murals/trail`.

**Why:** Legacy Spec §10 sanctions `@lhci/cli` or `unlighthouse` and requires the choice recorded. LHCI has first-class assertion config (budgets fail the command — exactly the machine-runnable gate shape), runs headless in CI, and is the maintained first-party tool.

**Alternatives rejected:** `unlighthouse` — nicer dashboard, weaker assertion story; the gate needs exit codes, not dashboards.

VETO POINT: yes

## D7 — Disarm `npm run db:push`

**Decision:** M0 replaces `db:push` with `db:push:dev`, a wrapper that refuses to run when the effective `TURSO_DATABASE_URL` is not a `file:` URL.

**Why:** Audit F8: `drizzle-kit push` reads `.env.local`, which carries production creds commented one line below the dev default — during content-loop/migration ops (creds temporarily uncommented) the existing script pushes schema straight at live production, the precise act Iron Rule 1 bans.

**Alternatives rejected:** (a) Deleting the script — loses a legitimate dev convenience; (b) leaving it with a warning comment — warnings don't stop a typo at 11pm.

VETO POINT: yes

## D8 — Agent-runnable read-only production probes are sanctioned

**Decision:** Scripts under `scripts/probes/` may read production: SELECT/PRAGMA against Turso (creds parsed from `.env.local`'s commented lines, never printed, never entering agent context) and anonymous HTTPS against the deployed site. They are gates (M0 `prod-verify`/`alias-smoke`, M2 `mural-content`, M3 `domain-live`). All production **writes** remain operator-authorized, backup-first, additive-only — unchanged.

**Why:** The audit's centerpiece obligation (SCOPE success criterion 1, and this repo's legacy-035 precedent) is _verify the live state, trust no record_. Without sanctioned read-only probes, every verification claim regresses to "someone said so." The R3-era posture ("never production Turso, even read-only, from an automated script") was written for tests/CI — which still touch only `file:` DBs.

**Alternatives rejected:** Operator-run manual verification per milestone — slower, error-prone, and historically exactly how "operator-verified" fictions entered the record.

VETO POINT: yes

## D9 — Roster: web specialist set; no Jira mirror; design language inherited, not re-authored

**Decision:** Core team plus the web set: **Lola** (SEO/content), **Steve** (security/compliance), **Cutter** (a11y/UX), **Portnoy** (performance), **Quiche** (design drift). No **Thornhump** (Jira declined at intake — `PROGRESS.md` is the sole status surface). No **the Major** (no IoT). The `frontend-design` companion is installed but was **not invoked** to author a design language: Architecture §12 already is the complete design language and SCOPE freezes it ("drift is a defect, not a choice"); Quiche reviews drift against §12, and Oliver may consult the companion without overriding §12.

**Why:** Domain mapping per the roster catalog; intake settlements; authoring a second design language for a built site would manufacture the very drift Quiche exists to catch.

**Alternatives rejected:** Invoking `frontend-design` to restate §12 — a transcription exercise with drift risk and no new information.

VETO POINT: no

## D10 — Dependency policy: approval-required; two pre-approved additions; `npm audit` standing gate

**Decision:** Dependencies stay frozen to `package.json` + lockfile. Pre-approved for this run, both legacy-Spec-sanctioned: `@vercel/analytics` (runtime) and `@lhci/cli` (dev). Anything else = `spec-amendment` escalation. New standing gate: `npm audit --omit=dev --audit-level=high` must exit 0. Product license: **proprietary** (intake); Steve verifies in M0 that the production dependency tree is permissive-licensed (MIT/Apache-2.0/BSD/ISC) for commercial use.

**Why:** SCOPE "Already decided" #2 + intake settlements. The audit gate is the one addition: Architecture §10.4 demands CVE triage, and a machine gate beats remembering (audit L9 found the last CVE PR handled by accident of a version bump, not by process).

**Alternatives rejected:** A license-checker dependency for the license sweep — adding a dep to police deps; Steve's one-time M0 review suffices at this tree size.

VETO POINT: yes

## D11 — Secret rotation executes in M0, not at cutover

**Decision:** The twice-deferred rotation (Resend key + Turso token, legacy 003/013) is M0 protocol HT1 with a machine gate on its returned result form. M3's env checklist then uses the new values. Not deferrable again: SCOPE success criterion 5 names rotation explicitly, and M0's definition of done includes it.

**Why:** Both credentials are leaked-by-precedent and live. Every week they stay valid is unnecessary exposure; rotating at cutover couples a security fix to the release's busiest day.

**Alternatives rejected:** Rotation inside M3's checklist — the historical pattern that produced two deferrals; "before R5" without a gate is how it slipped twice.

VETO POINT: yes

## D12 — Untracked-file dispositions

**Decision:** `R3-PLAN.md` → committed at `archive/R3-PLAN.md` (it documents how R3 was actually built; never previously committed). `byrachelpierce-web.lnk` → gitignored, left on disk (operator's shortcut). `SCOPE.md` → committed with the package (it is the run's charter).

**Why:** Audit F12; nothing is silently deleted.

**Alternatives rejected:** Deleting `R3-PLAN.md` — cheap disk space vs. lost engineering record; overrule at Gate 1 if you prefer deletion.

VETO POINT: yes

## D13 — Intake settlements (recorded)

**Decision:** License: proprietary, all rights reserved. Dependency allowlist: approval-required (D10). Jira: off. Notifications: in-session only. Execution mode preference: **checkpoint** (you confirm by writing `.chuck/mode` at Gate 1).

**Why:** Operator-selected at intake 2026-07-06; recorded in SCOPE.md §Intake settlements.

**Alternatives rejected:** As offered at intake; none carried hidden trade-offs worth restating.

VETO POINT: no

## D14 — The M2 mural gate measures presence; the operator attests realness

**Decision:** The machine gate for "all 14 murals show real names" is: (a) all 14 `mural-data.ts` entries carry a non-empty `description` (the Architecture §4.4 un-suppression signal — 0/14 today by design), and (b) all 14 names appear in the deployed `/murals/trail` HTML. Whether the content is _Rachel's real content_ (vs plausible fiction) is attested by you in HT2's result form — a machine cannot judge truth, and Invariant 4 forbids pretending it can.

**Why:** Gate-authoring discipline: deterministic probe for what a machine can check, review/attestation for what it cannot. Description-presence is the only field that flips 0→14 at ingest, making it a clean signal.

**Alternatives rejected:** (a) Gating on `name` changes — names are non-empty today (real business locations), so no deterministic before/after signal exists; (b) a placeholder-wordlist scan — fabricated content doesn't announce itself with the word "placeholder".

VETO POINT: yes

## D15 — Plan-refutation resolutions (2026-07-07)

**Decision:** A fresh Snorklewacker (no planning context, charged to REFUTE) attacked the committed package and returned 13 findings plus one UNVERIFIED suspicion. Every finding was resolved — fixed in the package or recorded here. The dispositions, numbered as the refuter numbered them:

- **R1 (severe):** The F8 `db:push` disarm and the F6/F7 backup/restore closure had no falsifiable gates — closure was asserted, not proved. **Fixed:** new M0 gates `push-guard` (probe runs `db:push:dev` against a `libsql://` URL and demands non-zero exit + the literal `DB PUSH REFUSED`; also fails if the unguarded `db:push` script still exists) and `restore-roundtrip` (`tests/backup-restore.roundtrip.test.ts`, backup→restore→count-equality on local `file:` DBs; vitest exits 1 today on the missing file — executed).
- **R2 (severe):** `backup-check.mjs` verified only the backup's DATE — a 0-byte file passed. **Fixed:** the probe now requires one parseable JSON-array dump per app table for the covering date and paintings at exactly 528 rows (the same constant `prod-verify.mjs` asserts). Executed both ways: fixture with 528 rows → `BACKUP OK`; empty paintings dump → `BACKUP FAIL … 0 rows (expected 528)`. The backup file shape (`backups/<table>-<YYYY-MM-DD>.json`) is now pinned in BUILD-SPEC M0 item 2, Architecture §6, and HT2.
- **R3:** BUILD-SPEC called L7/L8 "pending" while the audit records both VERIFIED. **Fixed:** M0 item 7 and the DoD now say "re-prove at milestone close", not "pending".
- **R4:** The security narrative ("leaked values remain in git history; the sweep allowlists them") was contradicted by execution: an all-branch scan found ZERO secret-shaped strings — the leak predates this repo and the allowlist was dead code. **Fixed:** narrative corrected in Architecture §8, OPERATOR-GUIDE 0.1, and Invariant 3; the inert allowlist REMOVED from `secret-sweep.mjs` (the sweep is now absolute). Re-executed after removal: `history lines scanned: 60347` / `SWEEP CLEAN`. Rotation stays owed — the exposure was real, just not in-repo.
- **R5:** BUILD-SPEC M1 assigned fallback work to "Rosebud", who is absent from D9's roster. **Fixed in wording:** Rosebud is Chuck's standing-crew researcher (present in every run, like Oliver/Bill/Hodge-Podge); D9 lists only the Anxiety-Closet _specialists_. The M1 text now says so explicitly. D9 itself is unchanged — it was never a complete cast list.
- **R6:** "All 528 painting pages" in the sitemap was never measured by any gate (the seeded build proves ~20, e2e proved ≥1). **Fixed:** new M3 gate `sitemap-prod` (`sitemap-count.mjs`: fetches the live `/sitemap.xml`, asserts exactly 528 distinct `/collection/painting/` URLs); M1's e2e assertion tightened to "exactly the 20 fixture painting URLs".
- **R7:** The M2 deployed assertion checked mural _names_ only — a regression shipping titles but suppressing descriptions would pass; and the `local` lane label on a network probe read as mislabeled. **Fixed:** `mural-content.ts` now also asserts all 14 _descriptions_ appear in the deployed HTML (normalized against HTML entity escaping) — this supersedes D14(b)'s names-only deployed check (D14's principle stands: machines prove presence/deployment, the operator attests realness). Lane semantics defined in BUILD-SPEC Testing strategy: `lane` names where the command executes; the schema offers only `local`/`ci`/`on-target`, so network probes are `local`-lane. Executed: probe returns `14/14 names, 0/14 descriptions … MURAL GATE FAIL` today — correct pre-content behavior.
- **R8:** Probes were described as "deterministic" while the plan's own risk register documents a 40-minute network outage breaking them. **Fixed:** now described as "deployed-state production probes (network-dependent)"; a persistent outage is a `blocked-gate` escalation, never a silent skip.
- **R9:** HT2's "non-trivially sized" was unquantified. **Fixed:** HT2 step 3 now states the bar (per-table JSON arrays, paintings = 528 rows, probe-enforced).
- **R10:** The F15 fix cited "Architecture §5.2.3", which does not exist. **Fixed:** now cites `docs/SITE-ARCHITECTURE-v2.md` §5.2 list item 3 (line 171), both occurrences. (The audit file's original citation stays as written — it is a historical record.)
- **R11:** BUILD-SPEC pinned Node 20.x while the gate machine runs Node 24.4.0, unpinned — a "green locally / red in CI" divergence risk (and real: a libuv teardown crash on Node 24 was hit while testing `mural-content.ts` and worked around with `process.exitCode`). **Resolved as policy, not a fix:** CI (Node 20) is the authoritative lane on version-sensitive divergence; M0 adds an advisory `engines: { "node": ">=20 <25" }`. Installing Node 20 locally is your call — overrule here if you want the stronger pin.
- **R12:** F17's Wix-inventory ownership was muddled across three documents (M0 DoD vs M1 input vs audit). **Fixed:** stated once — F17 is an M1 input the operator supplies at the M0 checkpoint; removed from M0's DoD.
- **R13:** The Lighthouse gates were `exit0` against an unwritten LHCI config — a config that collects without asserting exits 0 regardless of score, silently de-gating the budgets. **Fixed:** BUILD-SPEC M1 item 5 pins `lighthouserc.json` with error-level assertions (performance 0.85 / accessibility 0.95 / SEO 0.95) and the audited painting page (`/collection/painting/matthews-turtle`); new gate `lighthouse-config` (M1 + M3) fails unless the committed config actually asserts those minima. Executed today: `LHCI CONFIG FAIL: cannot read lighthouserc.json` — correctly red until M1 writes it.
- **UNVERIFIED (recorded, not resolved by fiat):** legacy `CLAUDE.md` routes test suites to a Haiku `test-runner`, while Chuck's routing doctrine denies Haiku dispatches. Within `/chuck:run`, Chuck's doctrine governs (suites run by Bill or gate commands; any test-runner delegation goes to `sonnet`, not Haiku). Non-Chuck sessions keep CLAUDE.md as written. If you want CLAUDE.md itself reconciled, say so at Gate 1 — agents won't edit your standing orders unprompted.

**Why:** Refutation protocol — every finding is fixed in the package or surfaced here with rationale; nothing is waved off. The four the refuter would not have let past Gate 1 (R1, R2, R4, R6) are all machine-gated now.

**Alternatives rejected:** Treating narrative findings (R3/R4/R8) as cosmetic — in a project whose thesis is "verify, don't trust the record", a record that contradicts execution is precisely the defect class this run exists to kill.

VETO POINT: yes

## D16 — Admin panel: in-run, pre-cutover, full CRUD, magic-link + admin flag, soft-delete (scope added at Gate 1 intake, 2026-07-07)

**Decision:** A new milestone **M3 — Admin panel** ships non-developer CRUD over the painting collection BEFORE cutover; go-live renumbers to **M4** (references to "M3" in D1–D15 mean the go-live milestone, now M4). Operator-settled at intake 2026-07-07: (a) timing — in this run, pre-cutover, so the ops manager can edit and QC the site through it before DNS moves; (b) scope — field/tag edits, archive/restore, AND create with upload of pre-processed images (the Photoshop pipeline produces web/thumb JPEGs that already fit the existing requirements; the panel uploads them and collects the full edit field set — the form's "Description" writes the existing `notes` column, no `description` column exists or is added — plus tags and dimensions-in-inches); (c) admins — Matthew, Rachel, Laciey (byRachelPierce.com addresses) via the EXISTING magic-link flow plus an additive `users.is_admin` flag; admin management is CLI-only (`scripts/set-admin.ts`, operator-run), no admin-management UI; (d) deletes are soft (additive `paintings.archived_at`; archive/restore; no hard delete from the panel). Full behavior contract: Architecture v1 §11 — routes, `requireAdmin()` 404 posture, slug immutability, upload conventions (`<slug>-<hash8>.jpg`, 600 KB/200 KB caps), JPEG SOF px parsing (no new dependency), revalidation set, e2e session seam.

**Ordering call within the decision:** M3 runs AFTER M2 (content loop) because the CSV ingest ritual assumes a single writer to `paintings` — the CSV era ends before the panel becomes a second writer, killing the lost-update/diverging-dry-run window. Cost: if Rachel's content drags, panel work waits behind it. The M2 escalation path names the mitigation: the operator may reorder M2↔M3 via `/chuck:change`, accepting that the panel must not open to admins until `--apply` has run.

**Why:** Operator direction (the feature "does not exist" was correct — nothing in R0–R5 or the legacy spec provides any in-app write surface); the intake answers above are the operator's own; the design maximizes reuse (Auth.js flow, Blob conventions, existing honesty rules) and adds zero dependencies.

**Alternatives rejected:** (a) Post-launch release — operator explicitly overruled (QC must happen through the panel pre-cutover); (b) separate admin credential system — new attack surface the architecture deliberately avoids; (c) hard delete — irreversible against live data where mis-clicks live; (d) slug editing in the panel — permalink/SEO breakage with no redirect story this release; (e) panel-before-content ordering — concurrent-writer risk on the ingest ritual (recorded above with its escape hatch).

VETO POINT: yes

## D17 — Invariant-1 amendment + the count contract after the panel exists

**Decision:** Two consequences of D16, settled now so no gate quietly rots: (1) **Invariant 1 amended** — production writes now have two sanctioned channels: the operator ritual (schema, bulk, admin-flag flips) and, from M3 on, row-level painting/tag mutations through the authenticated admin panel (admin DB-sessions only, soft-delete only). Destructive/raw SQL, hard deletes, and schema changes remain ritual-only; agents still never write production. (2) **The collection count stops being a constant** once the panel is live. Every 528-asserting gate runs pre-panel and stays valid (M0 `prod-verify`, M2 `backup-check` — both run before M3 starts); from M4 on, count gates compare two live sources: the new `sitemap-vs-db` probe (live sitemap painting URLs === production non-archived count) **replaces** `sitemap-count.mjs` (written for refutation R6 earlier today, superseded before ever gating — deleted, not orphaned). `admin-lockout` re-runs at M4 against the real domain.

**Why:** The refutation standard (D15): a gate that asserts a stale constant after the world can legally change is a gate that fails honest operators or passes dishonest states. Comparing sitemap to live DB is strictly stronger than comparing to 528 — it also catches archived-but-still-in-sitemap leaks, which is the exact regression the archived-exclusion sweep must prevent.

**Alternatives rejected:** (a) Keeping 528 with a "update the constant when it changes" comment — a manual step on a machine gate is a future lie; (b) freezing the collection until after go-live — defeats the operator's stated purpose (pre-cutover QC edits).

VETO POINT: yes

---

## Amendments

After Gate 1, the approved plan does not change by drive-by edits. The gate hook blocks direct writes to `DECISIONS.md`, `BUILD-SPEC.md`, and `byrachelpierce-web_Architecture_v1.md` once `.chuck/plan-approved` exists. The one sanctioned path for a mid-run change is `/chuck:change`: it captures a change-request, produces a delta plan and delta budget, pauses for your mini-veto, and only then appends the settled change here as a new `## D<n>` entry continuing the sequence. Never rewrite or delete an earlier entry.

---

## D18 — Amendment A1: secret-rotation COMPLETED by the operator; `rotation-recorded` gate retired (2026-07-14)

Continues the sequence per the `## Amendments` rule (the sanctioned mid-run change path). This supersedes the premise of change-request `CR1`, which had proposed WAIVING rotation; the operator instead COMPLETED it, so this amendment records completion — not a waiver — and carries no standing-exposure risk statement.

**What changed and why.** On 2026-07-14 the operator rotated both leaked credentials (legacy DECISIONS 003/013): a new Resend API key and a new Turso production database auth token were created and the prior ones invalidated; `Database Token.txt` was deleted; the `public/art/` backup (Phase 0.6) is confirmed. This satisfies the security purpose of HT1 (see D11). Because the human-hands result form is only 4/7 operator-observed (the magic-link send-test and the Vercel-preview confirmation were not performed in-session), the form-based `rotation-recorded` gate cannot pass on honest data and is retired in favour of the operator's direct confirmation, recorded here and in `ESCALATIONS.md` E2.

**Delta applied.**

1. `.chuck/gates.json` M0: the `rotation-recorded` gate object is removed. M0 now has 12 machine gates; all remain machine-runnable as written.
2. `BUILD-SPEC.md` M0 (frozen text amended by reference — not edited in place): work item 9 (HT1) is retired as an obligation; the escalation trigger "HT1 not returned → human-hands" no longer applies; the DoD clause "secrets are rotated (HT1 all-Pass)" is superseded by — "the leaked Resend key and Turso production token are rotated (operator-confirmed 2026-07-14, Amendment A1); magic-link delivery is verified in M3 once the dedicated Resend account + key exists."
3. `BUILD-SPEC.md` M3 item 7 (by reference): unchanged in force — still requires creating the NEW dedicated ByRachelPierce Resend account + API key (magic-link auth is non-functional until it lands), then the SPF/DKIM domain verification in that account.
4. `BUILD-SPEC.md` M4 (by reference): item 2 env-checklist wording "M0-rotated secrets" → "the current rotated secrets (Resend key from the M3 account; Turso token rotated 2026-07-14)"; item 6 (Milo / ship report) carries the Phase-0.7 Vercel-preview confirmation and the magic-link live-delivery confirmation as explicit ship-report checklist lines.

**Not affected.** M1, M2. No past-green milestone is reopened. Budget: null delta — no band change (CR1's Otis-discipline statement stands).

**Open riders (unchanged, non-blocking).** RIDER 1 (stale remote-branch deletions) and RIDER 2 (F15 `Lilly`→`Lily` in `docs/SITE-ARCHITECTURE-v2.md` line 171) remain for the operator, carried to the next touchpoint.

---

## D19 — M0 gate NSR dispositions: build-tooling license acceptance (F-BINK-5) and `.prettierignore` note (F-BINK-7) (2026-07-14)

Records the operator's dispositions of two NEEDS-SENIOR-REVIEW / NIT findings from Binkley's M0 gate (report `.chuck/reports/M0/milestone-report.md`). Continues the sequence per the `## Amendments` rule.

**F-BINK-5 — build-tooling licenses accepted (operator-approved 2026-07-14).** `lightningcss` / `lightningcss-win32-x64-msvc` 1.31.1 (MPL-2.0, pulled via `tailwindcss`) and `caniuse-lite` (CC-BY-4.0, pulled via `next`) appear in the `npm ls --omit=dev` tree, outside D10's allowlist (MIT / Apache-2.0 / BSD / ISC). Both are build-time-only tooling with zero app-source references and are never bundled into the running site (MPL is file-level copyleft on the tool's own files; CC-BY is data attribution). Clarification of D10: the allowlist governs runtime-BUNDLED dependencies (code shipped in the deployed app), not build/tooling transitive dependencies. These two are accepted on that basis. If a future dependency introduces a non-permissive license into the runtime bundle, D10 still applies in full.

**F-BINK-7 — `.prettierignore` recorded.** The `.prettierignore` added during M0 (excludes generated/vendored files from Prettier) was not itemized in a BUILD-SPEC work item or a DECISIONS entry (rule-10 ambiguity-protocol miss). Its contents are benign and standard; it is recorded here retroactively. No behavior change.

---

## D20 — Amendment: Turso token — operator waiver of F-BINK-1; correction of A1's rotation claim (2026-07-14)

Continues the sequence per the `## Amendments` rule. Corrects Amendment A1 (D18) on one point and records the operator's disposition of gate finding F-BINK-1 (report `.chuck/reports/M0/milestone-report.md`; ESCALATIONS E3).

A1 recorded the Turso production token as rotated 2026-07-14 with "no standing exposure." Binkley's executed evidence (F-BINK-1) showed the token in `.env.local` is a JWT issued 2026-03-01, unchanged since 2026-07-04, still authenticating against live production — so the rotation is NOT independently verifiable and the "no standing exposure" framing was UNVERIFIED.

**Operator decision (2026-07-14, explicit).** Accept the current Turso token as-is; waive further rotation/verification; do not re-raise. Basis: the credential was never in the public GitHub repo (secret-sweep CLEAN across full history); known exposure is local-machine files and retained AI-conversation history only, not any indexed/public location.

**Effect.** F-BINK-1 is closed by operator waiver (not by a fix). The M0 DoD "secrets rotated" clause is satisfied for the Turso token by this waiver; the token continues in use as-is. The Resend key replacement remains an M3 functional prerequisite (magic-link auth). No code change. This supersedes A1 only on the Turso rotation/exposure characterization; A1's gate/spec deltas (retired `rotation-recorded`, etc.) stand.

---

## D21 — E4 resolution: cycle-4 authorized for the db:push guard `.env`-layering fix (F-RG-3); F-RG-4 accepted (2026-07-14)

Records the operator's resolution of escalation **E4** (gate-3-strikes). The operator authorized ONE more scoped cycle (cycle 4) past the §7 three-strike line for this specific bounded fix.

**F-RG-3 (HIGH) — to be fixed (cycle 4).** The `db:push` guard reads only `.env.local`, but `drizzle-kit push` also auto-loads a sibling plain `.env` (before `.env.local`, `override=false`), so a remote URL placed in `.env` would target production while the guard says ALLOW (reproduced hermetically, cycle-3 report `.chuck/reports/M0/snorklewacker-regate2.md`). Fix: the guard replicates drizzle-kit's full env resolution (load `.env` then `.env.local` with drizzle-kit's precedence) so its resolved URL matches drizzle-kit's actual target in the `.env`-present case; tests cover the layering shapes; the `push-guard.mjs` gate probe is extended to exercise the `.env`-layering axis so the gate itself catches this class.

**F-RG-4 (MEDIUM) — ACCEPTED as an inherent limitation.** A raw `npx drizzle-kit push` (bypassing the npm wrapper scripts) is not interceptable by a wrapper guard. The guard's remit is the sanctioned `npm run db:push*` path (D7 disarms those); running the raw binary against production is an out-of-band operator action outside M0's guard scope. Documented, not gated.

---

## D22 — E5 resolution: F-RG-5 accepted as a low-risk latent gap; M0 passes with accepted residual (2026-07-15)

Records the operator's resolution of escalation **E5** (fourth-cycle gate). The operator elected to ACCEPT F-RG-5 rather than authorize a fifth remediation cycle.

**F-RG-5 (HIGH-in-class, accepted).** On win32 (the sole sanctioned dev OS) `process.env` keys are case-insensitive, but the db:push guard's `definesUrl` (`scripts/db-push-dev.ts`) checks the key case-sensitively — so a case-variant `.env` key (e.g. `turso_database_url=<remote>`) could resolve to `file:` in the guard (ALLOW) while real `drizzle-kit push` targets the remote (cycle-4 report `.chuck/reports/M0/snorklewacker-regate3.md`, ledger RG4-8). Reachability is identical to the already-dispositioned F-RG-3/F-RG-4 class: no `.env` on disk (only `.env.local`), `.env*` gitignored, and it requires a developer to hand-create a local `.env` with a case-variant remote key — not exploitable as the repo stands.

**Decision.** Accepted as a low-risk latent gap. The guard is materially hardened over four cycles (all `.env.local` bypass shapes, the `.env`-layering axis with the complete drizzle-kit env-file set `{.env, .env.local}`, empty-value and duplicate-key edges — closed and gate-probed). M0 passes with this accepted residual.

**Follow-up work item (deferred, non-blocking).** Harden the guard to a FAIL-CLOSED posture: REFUSE the push unless it can positively prove the effective target is a local `file:` DB, resolving `TURSO_DATABASE_URL` case-insensitively across both `.env` and `.env.local` (mirroring win32 `process.env`), and extend `push-guard.mjs` with lowercase/mixed-case cases. Carried as a hardening item for a later maintenance pass; it does not block M0.

---

## D23 — M1 Lighthouse resolves Chrome via the committed Playwright chromium (2026-07-15)

Continues the sequence per the `## Amendments` rule. Records the mechanism by which the M1 `lighthouse` gate obtains a Chrome binary.

M1 Lighthouse resolves Chrome via the committed Playwright chromium because no standalone Chrome is installed on the sole sanctioned dev machine (Windows) — only Microsoft Edge, which `lhci autorun` will not accept, failing "Chrome installation not found." A `scripts/run-lighthouse.mjs` wrapper sets `process.env.CHROME_PATH` from `require('playwright').chromium.executablePath()` (falling back to an ambient `CHROME_PATH` if one is already set, e.g. a CI runner with real Chrome), then invokes `lhci autorun`, forwarding any collect overrides (the `lighthouse:prod` variant's `--collect.*` args). The `lighthouse` and `lighthouse:prod` npm scripts are repointed through the wrapper. This keeps the local `lighthouse` gate hands-free (`bash -c "export TURSO_DATABASE_URL=file:./ci.db && npm run lighthouse"` needs no ambient `CHROME_PATH`); `lighthouserc.json` stays a JSON file with its error-level budgets (perf 0.85 / a11y 0.95 / seo 0.95) intact and still passes `scripts/probes/lighthouse-config-check.mjs`. No new dependency: `playwright` is already present (pulled by `@playwright/test`).

---

## D24 — The home page becomes the island mosaic; every other page moves under `(site)/` unchanged (2026-10-04)

**Operator direction.** After reviewing design options outside the repo, the operator and Rachel chose the "island mosaic": every painting in the catalogue is one tile, the tiles are laid out in the shape of Sanibel on its real coastline, and the visitor moves around it like a map. The operator directed that it be brought into `development` as the page the site moves forward from, with permission to change any file, and ruled that the other pages stay as they are for now and are restyled to the new design later.

**What changed.**

- `src/app/page.tsx` is now the mosaic (`src/components/mosaic/`: `IslandMosaic.tsx` renders the markup once, `engine.ts` runs the canvas and all interaction, `mosaic.css` is scoped under `.mosaic`). The old home page is gone.
- The home page is full screen, so the shared header and footer moved out of `src/app/layout.tsx` into `src/app/(site)/layout.tsx`, and `ar`, `collection`, `contact`, `custom`, `murals`, `press`, `story`, `visit` moved into `src/app/(site)/`. A route group does not change URLs; those pages render exactly as before.
- `src/lib/mosaic/` holds the data: `coast.ts` (generated outline), `layout.json` (generated tile layout), `geo.ts` (latitude/longitude to map position), `places.ts`, `content.ts` (panel copy and links), `tween.ts` (a small animation helper).

**Choices made, and why.**

1. **This supersedes the design language in Architecture §12 for the home page only.** `docs/` is not edited (rule 8); this entry is the record. The rest of the site still follows §12 until it is restyled.
2. **No new dependency (rule 7).** The prototype used GSAP; the port uses `tween.ts` instead. `sharp` is used by the build script only and is already installed with Next.js; it is imported dynamically and not added to `package.json`.
3. **Fonts.** The mosaic uses Boska and Switzer, loaded by `<link>` from Fontshare's CDN on the home page only. This is a new third-party request at runtime. Self-hosting them is the alternative if the operator prefers; the other pages keep their existing fonts.
4. **The coastline is the operator's own artwork** (`scripts/mosaic/source/SanibelCapSil.svg`, copied from the SanibelTides project). `npm run mosaic:coast` flattens it into `coast.ts`. No OpenStreetMap data is used on this page.
5. **The layout is built from `scripts/art-data.json`, not the database** (`npm run mosaic:build`), so building it never touches Turso. Consequence: a painting added, removed or re-slugged in the database does not appear on the map until the catalogue file is updated and the script re-run. `tests/mosaic/layout.test.ts` checks the layout against the catalogue file, not against production.
6. **Where a tile sits.** Paintings whose title names a subject are placed where that subject lives (15 lighthouse paintings at the point, 14 mangrove/SCCF by SCCF, 72 birds by the refuge, 62 turtles and shells along the Gulf shore); the other 365 are ordered by colour from west to east. This uses title keywords, not the catalogue's tags. It is a visual arrangement and makes no claim about a painting.
7. **Images stay out of git (rule 5).** The tile atlas is written to `public/art/mosaic/atlas.jpg`; Rachel's photographs and the logo are in `public/art/site/`. All are referenced through `artUrl()`. `scripts/sync-art-blob.ts` now includes the `mosaic` and `site` folders. **Until the operator runs that upload, a deployed build shows plain-colour tiles and no photograph or logo.**
8. **Touch targets.** `globals.css` gives every button and link a 44px minimum. Inside `.mosaic` that floor is lifted, because seven tabs cannot fit a phone at 44px each. The tab row is measured to fit from 320px wide.
9. **`devIndicators: false` in `next.config.ts`.** Next's development badge covered the panel's links on a phone. Development only; no effect on a build.
10. **`window.__mosaic`** is a small handle the engine publishes (camera, `flyTo`, `toScreen`, the layout). The e2e spec uses it to find a tile on screen. It exposes nothing private.
11. **Muted panel text is `#587179`,** one step darker than the prototype's `#5d7680`, which measured 4.49:1 on the panel against the 4.5:1 minimum (found by the Lighthouse run).
12. **Tab icon.** The site had none. The root layout now declares the blue-crab icon the Wix site uses, at 32px and 192px plus a 180px Apple touch icon, made from the image Wix serves (the Wix site has no `.ico` file). Because images stay out of git (rule 5), the three files are in `public/art/site/` and referenced through `artUrl()`; there is no `favicon.ico` in the repo. They go to Blob with the rest of that folder.

**Open items for the operator (none of these is decided here).**

- **The Contact tab's form is not connected.** Submitting it sends nothing and shows "This is a preview, so the form is not connected yet and nothing was sent." The site removed a dead contact form once already (Spec §8.1.4), so before this goes live the form must either be wired to send (the repo already has Resend) or be replaced with the direct contact details. `tests/e2e/home-mosaic.spec.ts` pins the current honest behaviour.
- **Unconfirmed copy (rule 3).** The Giving tab's six causes and their descriptions, and the About tab's paragraphs, were drafted from public sources and have not been confirmed by Rachel. They need her review before launch.
- **YouTube link.** The mosaic links to `youtube.com/channel/UCS-vpysj6A7F5DRqcEcCu-A`, which differs from `SOCIAL.youtube` in `src/lib/constants.ts`. One of them is wrong or out of date.
- **Deferred by the operator:** a copyright line on phone-width screens (wide screens have one); swapping the logo for a vector version when one is found; restyling the other pages.
- **Short laptop screens.** On the Murals and Giving tabs the photograph is shown only when at least 240px is free above the panel. At 1280x720 there is not, so it is hidden there. Carried over from the approved prototype unchanged.

---

## D25 — The gallery's catalogue database is the source of truth; `import-catalogue` replaces the old one-time migration; categories follow whole tag groups (2026-12-23)

**Context.** The gallery reviewed every painting in `ArtDatabase/art_collection.db` through `art_admin.py` between 10 and 20 October 2026 (Jira BRP-14 to BRP-17, PLAN.md Phase 1): 307 titles corrected, years on 495 works, sizes in inches on 208, availability on 501, 105 new tags, every record marked confirmed. The director of operations approved all new tags; on 2026-12-23 the operator confirmed five spelling fixes (Banyan, Muhly, Scotch Bonnet, Scallop, Blacktip) and eight merges (Pufferfish, Lionfish, Alligator, Butterfly, Daisy, French Bulldog, Bulldog, Scottish Terrier), applied in the catalogue database with a backup first.

**Decisions.**

1. **`scripts/import-catalogue.ts` is the only way catalogue data enters the site.** It reads the catalogue database by `id` (equal to the site's painting id after a load), writes `scripts/art-data.json`, loads the catalogue tables of a local `file:` database in one transaction, and rebuilds the mosaic. Dry run by default; `--apply` writes; any non-local database target is refused. The production load is an operator step with a backup (BRP-48). `scripts/migrate-art-data.ts` (an unguarded plain INSERT against whatever the environment pointed at) is deleted.
2. **A title beginning `*DUPE*` means "duplicate record, leave out".** This is the gallery's own convention from the review; the import honours it and lists what it left out. 30 records are excluded this way, so the site shows 501 paintings, not 528.
3. **Page addresses do not change on import.** Slugs are carried from the previous catalogue file by id, so a re-import never moves a page. Renaming addresses to match the clean titles is a separate step (BRP-15).
4. **`paintings.year_created`** is added (migration `0004_add_painting_year.sql`, additive, applied locally; production applies it before its first load).
5. **Category rules may name whole tag categories** (`CategoryRule.tagCategories`, with `excludeTags`), so a tag the gallery adds later under Birds, Sea Life or Flora counts without a code change. Sea life, birds and wildlife, and florals use this; beach and coastal, palm trees and whimsy keep named tags. The whimsy and coastal subjects that live under "Wildlife / Other" are excluded from birds and wildlife by name. Result on the imported catalogue: beach 315, sea life 203, birds and wildlife 154, florals 35, abstracts 61, palms 53, whimsy 32, watercolors 116, line art 5; two paintings fall in no category (96 "Motorcycle Ride", 265 "Reading"; they have no subject tag).
6. **Nothing is guessed.** The import reports but does not change: three works with a height and depth but no width (32 "Blowing In", 170 "Lighthouse Memories", 299 "Scuba Back"; the depth column probably holds the width) and two titles used by two different works ("Mangrove Cuckoo" 196 and 435; "SCCF Sea Water Abstract 2" 276 and 281). These are for the gallery to settle in the admin page.

**Not yet done:** availability now holds the catalogue's wording ("Available - original for sale", "Sold - prints available", "Sold - no prints"); `src/lib/availability.ts` only recognises "available" and "sold" and shows anything else as literal text. The painting page rebuild (BRP-30) reads the new wording and the Products Available tags.

---

## D26 — One shared look: the mosaic's tokens become the site's, Boska and Switzer are self-hosted, Playfair and Jura are gone (2026-12-23)

**Context.** Jira BRP-8 (PLAN.md Phase 0). The home page's palette, type and spacing lived only inside `.mosaic`; its two fonts came from Fontshare's CDN; the other pages loaded Playfair Display and Jura through `next/font/google`. Implemented by a sub-agent under the operator's direction that Fable manages and sub-agents code.

**Correction to D24 and the 2026-10-06 audit.** The audit said the old pages' fonts "never load" because nothing referenced the `--font-playfair`/`--font-jura` variables. That was wrong: `next/font` registers the real family names, so the `'Playfair Display'` and `'Jura'` names in `globals.css` did resolve and the old pages did render in those fonts. The sub-agent proved it with `document.fonts` and screenshots before changing anything.

**Decisions.**

1. **Fonts are files in the repo.** Six woff2 files in `public/fonts/` (Boska 300, 400, 400 italic; Switzer 400, 500, 600) from Fontshare (Indian Type Foundry, Fontshare Free Font Licence, which permits self-hosting), declared with plain `@font-face` in `globals.css`, `font-display: swap`. `next/font/local` was not used: plain rules are simpler and the mosaic stylesheet needs the family names directly. The root layout preloads Boska 300 and Switzer 400, the two files the home page's first view uses. Fonts are not image binaries, so rule 5 does not apply; they total 168 KB.
2. **Global tokens** in a `@theme static` block: `--color-gulf`, `--color-deep`, `--color-paper`, `--color-ink`, `--color-mute`, `--color-rule`, `--color-coral-bright` (the mosaic's #ff6f5e, distinct from the legacy `--color-coral` #fd8473), `--font-display` (Boska), `--font-text` (Switzer), `--ease-out-expo`. `mosaic.css` now reads these through its short names; the home page is pixel-identical before and after (0 differing pixels at phone and desktop sizes, on the home view and the Murals and Contact tabs).
3. **Legacy tokens stay** until each old page is rebuilt (Phase 3), but `--font-heading`, `--font-nav` and `--font-body` now point at Boska and Switzer, so Playfair and Jura are gone from the build. **Consequence:** every old page visibly changes now: bold Playfair headings become light Boska, Jura labels become Switzer. Accepted as an interim state because each of those pages is rebuilt in Phase 3; the operator has the before/after screenshots.
4. **Shared defaults** in `globals.css`: body in Switzer 15px/1.45 (16px from 900px wide) on paper in ink; h1 and h2 Boska 300, h3 to h6 Boska 400, with fake bold switched off (`font-synthesis-weight: none`) since only 300 and 400 are loaded; links inside paragraphs underlined; a focus ring in ink with a paper band inside (bright coral on paper is about 2.5:1, under the 3:1 minimum; the mosaic keeps its own coral ring on its dark water); text fields as a single bottom rule, 16px so iOS does not zoom; only submit buttons get the solid ink look (styling every button would pad the 44px icon buttons); the 44px touch-target rule and the mosaic's exception stay as they were; reduced motion also turns off smooth scrolling.
5. **No cache header for `/fonts/*` yet;** it joins the security headers in BRP-10.

**Open:** README.md's design line is updated; Architecture §12 describes the old look and is not edited (rule 8).

---

## D27 — The site chrome: one page list, a native dialog for the phone menu, and a footer that states only confirmed facts (2026-12-23)

**Context.** Jira BRP-9 (PLAN.md Phase 0), built by a sub-agent and verified by another (check 262 tests, e2e 144 passed on desktop and Pixel 7, build clean). Commit 8eafb77.

**Decisions.**

1. **One page list.** `NAV_ITEMS` in `src/lib/constants.ts` drives the header, the phone menu and the footer: Collection (nine categories and "View all"), Murals, Mural Trail, Story, Press, Visit, Commissions (`/custom`), Contact, Shop (external). `/ar` is not listed (decision 8 of 2026-10-06).
2. **Sticky header at the unchanged 68px** (`--header-height`), so no page needs a top offset. The full list shows from 1024px; below that a labelled "Menu" button opens the phone menu, and Shop is only inside the menu.
3. **Collection is a button on desktop,** opening on click only (not hover); it closes on Escape, on a press outside, on choosing a link and on route change; its links are out of the tab order while closed. The `/collection` page is reached through "View all"; the button carries `aria-current="true"` on any collection page, and `aria-current="page"` goes only on the exact page's link. In the phone menu, Collection is a plain link with the categories always listed beneath it.
4. **The phone menu is a native `<dialog>`** opened with `showModal()`: focus trap, Escape and the inert page behind come from the browser; focus returns to the button on close; scroll lock is CSS only (`:has()`). Cream panel, full width to 420px, right-aligned over a dimmed page above that.
5. **External links** (Shop, social) open in a new tab with an arrow and hidden "(opens in a new tab)" text. Social links are text, not icons, in the footer.
6. **The footer states only what is confirmed:** "Rachel Pierce Art Gallery" (the wording already on the mosaic's Visit panel, in the mural data and the trail emails), the address, the social links, the page list, and "© {year} Rachel Pierce. All rights reserved." (the mosaic's wording; the old "by Rachel Pierce, LLC" line is gone until BRP-24 confirms the legal name). The newsletter sign-up (no newsletter exists; BRP-25) and the sister-business cards (BRP-24) are removed, and `CrossSellModule.tsx` with them. No phone, email or hours until BRP-24.
7. **Styling** lives in `src/components/chrome.css` on the shared tokens only; no inline style objects in the chrome. The skip link focuses `<main>` without drawing a ring around the whole page.

**Known, carried to the Phase 3 polish:** the phone menu stays open if the window is widened past 1024px while open; after choosing a menu link, focus returns to the menu button rather than the new page's content. **Open for BRP-24:** the footer links the `@byrachelpierce` YouTube handle from `SOCIAL`, the mosaic links the channel URL; one of them is wrong.

---

## D28 — Dependency upgrades approved and applied: the critical advisories are closed; the rest wait on named decisions (2026-12-23)

**Context.** The CI audit step added under BRP-11 found 21 advisories on the pinned packages (5 critical, 15 high, 1 moderate), including an unauthenticated remote code execution in Next 15.5.20's Image Optimization API and criticals in next-auth 5.0.0-beta.25 / @auth/core. Rule 7 freezes dependencies; the operator approved three steps on 2026-12-23: `npm audit fix` within pinned ranges, `next` to the latest 15.5.x, `next-auth` to its latest release, each gated on green check, e2e and build. Jira BRP-49, commit f6a9f3c.

**Applied.** next 15.5.31 (exact) and eslint-config-next to match; next-auth 5.0.0-beta.32 (exact; no stable 5.x exists) with @auth/core 0.41.3; in range: undici, ws, postcss (top level), cross-spawn, nanoid, source-map-js, semver, @vercel/blob 2.9, @auth/drizzle-adapter 1.11.3; dev-only vite 6 to 8 (inside vitest's range; `vitest.config.ts` now declares the automatic JSX runtime the Vite 8 way; the ARM64 CI runner has not yet run Vite 8). No application code changed. The magic-link flow was re-tested on a throwaway database. Audit after: 12 advisories, 0 critical, 11 high, 1 moderate.

**Still open, each needing the operator's word:** sharp 0.34.5 (1 high; an in-range fix exists now that Next accepts ^0.35.5); resend 4.8 (5 high via domutils; fix is a major, 6.x); @vercel/blob 2.9 (4 high via zod; fix is a major, 3.x, used only by `scripts/sync-art-blob.ts`); postcss 8.4.31 bundled inside Next (1 high, 1 moderate; fixed only by Next 16, post-launch by decision 9). The CI audit step stays non-blocking until these are closed or formally excepted here.

**Also recorded today:** the operator accepted the interim look of the old pages (new fonts and chrome over the old layouts) until each page is rebuilt in Phase 3.

## D29 — The Chuck-era milestone gates are retired; PLAN.md and Jira BRP are the plan of record (2026-12-23)

`docs/FINAL-BUILD-SPEC.md` sections 5 to 10 and 13 describe milestone gates run by the Chuck plugin (`/chuck:change`, `chuck/M3`, `/chuck:ship`), which was removed on 2026-10-04 (PROGRESS.md). Those gates are not run and not required. The plan of record is `PLAN.md` (2026-10-06, re-planned 2026-12-23) and the Jira project BRPWebsite (key BRP); the engineering rules in CLAUDE.md and the spec's section 3 still apply in full. `docs/` is not edited (rule 8); this entry is the record. Corrections to earlier PROGRESS statements: the mosaic commit facc750 was pushed on 2026-10-04, and M0/M1 landed on `main` with d1e9001 the same day. Jira BRP-13.

---

## D30 — Plumbing pages and the collection fixes: how unknown addresses are served, the share image, the headers, and what the filter bug changed (2026-12-23)

**Context.** Jira BRP-10 (commit 82262d5) and BRP-12 (commit 65a02e7), built by sub-agents and verified by others (check 282 tests, e2e 174 on desktop and Pixel 7, build clean, raw server HTML checked without a browser).

**Unknown addresses.** A `notFound()` thrown while rendering a dynamic page produces Next 15.5's empty `<html id="__next_error__">` shell, so the styled 404 page reached only visitors with JavaScript; search engines and script-less visitors saw a blank page. Verified on a real build; `node_modules/next/dist/server/app-render/app-render.js` carries the comment above that shell. Fixes: unknown painting slugs are refused with `dynamicParams = false`, so the prerendered 404 page answers (**a painting added to the live database needs a redeploy before its page exists;** the data-load contract already ends every load with a redeploy, and the import's notes say so); unknown category slugs are rewritten in `next.config.ts` to an unrouted address, since the category page must stay `force-dynamic` (a Suspense boundary returned 200, which is worse). The 404 page keeps one title, one robots signal (`noindex`) and the site chrome. **Known gap:** a category address in the wrong case (`/collection/SEA-LIFE`) still gets the blank shell with a correct 404, because rewrites match case-insensitively; carried as a follow-up on BRP-10.

**Share image.** `ImageResponse` cannot load woff2 and the repo holds no other font format, so the default share image draws the wordmark from vector outlines traced from the repo's own Boska 400 italic and Switzer 500 (`src/lib/wordmark-outlines.ts`); changing the wording means re-tracing. Painting pages keep their own image. No separate Twitter image (Next repeats the Open Graph one).

**Headers.** `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and a **report-only** Content-Security-Policy listing what the site loads (self, Vercel analytics, CARTO map tiles, the Blob image origin, `'unsafe-inline'` for scripts and styles because Next inlines page data and the old pages use inline styles). It is not enforced until the violations seen on a preview are read; no report endpoint yet. `/fonts/*` is cached for a year as immutable, so a changed font file needs a new name. The Vercel preview toolbar (`vercel.live`) is not listed and will show report-only violations on previews.

**Error pages.** "Try again" on the page error calls `reset()` and `router.refresh()` (reset alone re-renders the same failed server response); the last-resort page uses plain links so leaving it is a full reload. No error text reaches visitors. The two colour values needed outside CSS live in `constants.ts` with a test that they equal the tokens.

**Collection.** Category membership has one definition: `searchPaintings()` takes the category and `getPaintingsByCategory()` wraps it; the filter panel offers only tags and mediums present in the current category (not narrowed further by the other active filters). Pagination is links on the shared tokens; a page past the end points back at the last real page so crawlers do not walk empty pages. `/collection` stays `force-dynamic` with no cache, because `unstable_cache` would survive a redeploy and catalogue imports change data without one. Query parameters are normalised (positive-integer tag ids only; repeated parameters no longer crash). `getCategoryCards()` runs three queries instead of thirty-two.

---

## D31 — The remaining approved dependency upgrades are applied; the repo declares Node 22 (2026-12-23)

**Context.** BRP-49, the rest of D28. The operator approved all three on 2026-12-23 ("Do 1, 2, and 3"). Each step was gated separately (check 282, e2e 174 on desktop and Pixel 7, build clean) by the sub-agent that did it.

**What changed.** `sharp` 0.34.5 → 0.35.6 through `npm audit fix` (no `--force`; the same command also moved three dev-only transitive packages: brace-expansion, express, qs). The mosaic build still prints 501 paintings with an unchanged layout and a byte-identical atlas, and the image optimiser still serves webp. `resend` 4.8.0 → 6.51.2, pinned exactly; the 5.x and 6.x breaking changes (optional react renderer, attachment field rename) touch nothing this site uses, no code changed, and an invalid-key send is still caught and returned as `{ success: false }` rather than thrown. `@vercel/blob` 2.9.0 → 3.0.1, pinned exactly; `put` and `list` are unchanged, the dry run plans 1,063 files without a token, and the call shapes were exercised against a local fake server (the real `--apply` has not been run since).

**Node.** `@vercel/blob` 3 requires Node 22+. Vercel already builds this project on Node 24 and stopped accepting Node 20 in October 2026, so `ci.yml` (`node-version: 22`), `package.json` (`engines >=22 <25`) and the CLAUDE.md environment line now say 22 or later. `scripts/sync-art-blob.ts` must be run on Node 22+.

**What remains.** `npm audit --omit=dev --audit-level=high` is down from 21 advisories to the four on the `postcss` copy bundled inside Next 15 (one high, fix only in Next 16); so the CI audit step keeps `continue-on-error` until the Next 16 upgrade after launch (D28). Findings for BRP-34, not caused by the upgrade: the check-in route logs `trail_email_failed` only when the send promise rejects, which the email module never does, so a failed send leaves no log line carrying the user id; and the email unit tests assert only the `html` argument.

---

## D32 — Live-database migrations run through `scripts/apply-migration.ts`, by the operator, from his terminal (2026-12-23)

**Context.** The first push of `development` (bb44eb5) passed CI but failed its Vercel preview build: the painting pages now read `year_created`, and the live database did not have the column (migration 0004). I had known both facts for hours and did not connect them before pushing; the operator rightly objected. I also sent him to the Turso website, which he has never used; the repo's own backup script already reaches the live database from this machine, so that was the wrong door.

**Decision.** One reviewed migration file at a time is applied with `npx tsx scripts/apply-migration.ts drizzle/<file>.sql --apply`, run by the operator (iron rule 1). The script names the target (host name only), pre-checks every ADD COLUMN, dry-runs by default, backs up every table before writing, and re-checks after. It reads the same commented production credentials as `backup-prod.ts` and prints no token. It does **not** write drizzle's `__drizzle_migrations` history table: production migrations have always been applied by hand here, so `drizzle-kit migrate` must never be pointed at production, or it will try to replay files. If a history table is ever wanted, that is a separate decision.

**Rule for me (also saved to memory).** Before any push or deploy, list what the branch needs that the live environment may lack (schema columns, env vars, Blob files, Node version) and say so first, with the operator's exact action.

---

## D33 — Loading the reviewed catalogue into the live database: `--prod` mode, every starred title note excludes, hashed collage image, batch load (2026-12-23)

**Context.** BRP-48 step 2 and BRP-47. The operator asked for the live-database import to be prepared. Preparing it the D32 way (check what the live environment needs first) turned up four things.

**1. `import-catalogue.ts --prod`.** The import gains a production mode, operator-run, following D32: credentials from the commented lines of `.env.local` via `readProdCreds`, hostname printed and never the token, dry run by default, full `backupTables` backup before writing, before/after counts (including how many live addresses go away and how many are new), and three read-back checks after the load (the `shine-on-sanibel` row with its title, the painting count, the tag-link count). It writes no files and does not rebuild the mosaic: it first proves the built catalogue equals the committed `scripts/art-data.json` (ids, slugs, image paths, titles, tag and category sets), because the committed mosaic layout links to those slugs and the painting pages are prebuilt from the database at deploy time (D30). The dry run also refuses if the live `paintings` table lacks a column the load needs. The title check ignores case. `--prod` and `--db` together are refused.

**2. Any starred working note in a title excludes the painting** (extends D25's `*DUPE*` rule). The reviewed catalogue carries the director's notes as title prefixes: `*DUPE*` (30), `*NEEDS ROTATED*` (3), `*DELETE*` (1), `*WRONG COLORATION*` (1). Only `*DUPE*` was excluded, so five paintings would have gone public with the notes in their names, three of them with images the director has flagged as wrong. Now any `*SOMETHING*` prefix excludes, and the import report lists the excluded paintings grouped by note, so they return automatically once the note is removed at the source. The site has 496 paintings, 179 tags and 5,432 tag links.

**3. The collage image is named by its content** (`mosaic/atlas-<8 hex of SHA-256>.jpg`, recorded as `atlasPath` in `layout.json`; the home page reads it from there). The upload tool skips any filename already on the image host, so a regenerated collage under the fixed name `atlas.jpg` would never have replaced the hosted one, and the committed layout would have described tiles the hosted image did not have. The build removes stale `atlas*.jpg` locally.

**4. The load is one batch, not an interactive transaction.** `loadCatalogue` made about 6,000 round trips inside one interactive transaction; Turso gives those a five-second limit, so it would have failed over the network. It now sends a single all-or-nothing write batch (up to 100 rows per insert). Local mode uses the same path and the rollback test still passes.

**Order for the operator** (each step's output pasted back): upload images (`sync-art-blob.ts --apply`, adds only, skips what is hosted); load the catalogue (`import-catalogue.ts --prod --apply`); then a push or Vercel redeploy, because the painting pages are prebuilt and unknown addresses are refused (D30). Between the load and the redeploy, collection pages (read live) can link to painting pages that do not exist yet; keep the gap short.

**Known gaps.** The consistency check compares ids, slugs, paths, titles and tag sets, not availability, year, sizes, notes or individual tag links; those load silently if they changed at the source since the last commit. `backupTables` does not include the `email_list` table (not touched by the import). The dry run of the upload tool never contacts the host, so its "planned" count is every local file. The live database kept "Shine On Sanibel" with a capital O, as the director entered it and as 65 of the gallery's other titles capitalise small words.

---

## D34 — Painting addresses come from titles; a cumulative redirect table covers every address that ever existed; image files are named by address (2026-12-23)

**Context.** BRP-15. The operator directed the work to start with the titles as they stand in the reviewed catalogue and took the title decisions on himself ("I am the law"); the job re-runs whenever titles change, moving pages and adding redirects.

**Addresses.** `slugFromTitle`: lowercase, accents stripped, apostrophes removed ("Sanibel's" → "sanibels"), any other non-alphanumeric run → one hyphen. Shared titles: when the mediums differ every painting in the group gets its medium appended (`mangrove-cuckoo-acrylic-on-canvas`, `mangrove-cuckoo-watercolor`); when they are the same, the lowest source id keeps the plain address and the rest get `-2`, `-3`. A generated address never takes one that belongs to another title. This supersedes D25 item 3 (addresses kept by source id). 217 of 496 addresses changed; bracketed words in titles ("(Triptych)") stay in the address.

**Redirect table** `src/lib/redirects/painting-redirects.json` (248 entries), maintained by the import and never pruned: old → new for every moved address; for a removed painting, old → the kept twin when exactly one matches by title (the source title, or the pre-review titles, whole or without a trailing medium word, hyphens ignored), else old → `/collection` (10 today). Chains are collapsed. If a current painting owns an old address, that redirect is dropped and reported: two cases today, `umbrellas-in-the-sun` (now painting 305) and `sccf-sea-water` (now 279), so those two old addresses show a different painting instead of redirecting; only a title change at the source fixes that. The import accepts `--older-catalogue <file>` to fold in addresses from earlier committed catalogues; it was run once with the three earlier versions, which is how `shite-on-sanibel` → `shine-on-sanibel` entered the table. `next.config.ts` emits one 308 per entry (287 redirects in total with the Wix map; Vercel allows 2,048), tested one by one in `tests/e2e/redirects.spec.ts`.

**Images.** Files are `web/<slug>-<8 hex>.jpg` and `thumbs/...`, the hash unchanged (bytes unchanged, checksums verified). The local `--apply` renames the files before loading the database, refusing a target that exists with different bytes; `--prod` touches no files. 436 files renamed locally. The image host only ever gains files, so the old names remain there; the 32 local files outside the catalogue (duplicates, flagged) stay as they are.

**Release order** (same as D33, and it matters more now): upload images, load the live database, deploy at once. Code deployed before the load would redirect old addresses to pages that do not exist yet.

**For the operator's title decisions** (addresses follow once fixed in the painting admin tool and the import re-run): "Watch Your Step Product" (394), "...Welcoming Commitee" (285), "Banyon Beach Blues" (18, the tag was corrected to Banyan); "Midnight Calla Lilies" (209, removed) is probably the same work as "Calla Lilies By Midnight" (54); the SCCF series has four near-identical titles (275, 276, 279, 281), giving `sccf-sea-water-abstract-2-2`.

---

## D35 — The murals map's background tiles come from OpenStreetMap's own tile server, not CARTO (2026-12-23)

**Context.** BRP-55. On the development preview every tile of the murals map carried the watermark "API KEY REQUIRED — carto.com/basemaps/apikey": CARTO's free basemaps now need a registered key. Pins, pop-ups and directions were unaffected.

**Choice.** `MuralMap.tsx` loads `https://tile.openstreetmap.org/{z}/{x}/{y}.png` (no subdomains, no retina suffix), attribution reduced to the OpenStreetMap credit; the Content-Security-Policy `img-src` entry and its test swap `*.basemaps.cartocdn.com` for `tile.openstreetmap.org`. Operator approved the choice over registering a CARTO key (another account, another secret on Vercel, a provider that has already changed terms once). D30's list of report-only allowances now reads "OpenStreetMap map tiles" where it said CARTO.

**Consequences.** OpenStreetMap's tile usage policy asks for the credit line (shown) and a normal browser Referer (the site sends `strict-origin-when-cross-origin`); it discourages heavy traffic, which this site does not produce. Tiles are not retina-sharp on high-density screens. If the gallery ever wants a styled basemap again, that is a key-holding provider and a DECISIONS entry.

---

## D36 — Collection and category pages in the shared look; availability labels from the catalogue's wording; merchandising tags hidden from filters (2026-12-23)

**Context.** Jira BRP-29 (PLAN.md 3.1), started two weeks ahead of its planned date while Rachel's content sheet is out. Built by an Opus sub-agent, verified by a Sonnet sub-agent, under Fable's management.

**Decisions.**

1. **Look.** Both pages are paper and ink on the D26 tokens, with no inline styles and no legacy tokens; all rules in `src/components/collection/collection.css`. Paintings are shown whole, never cropped, standing on a shared baseline above their captions (category covers on the landing page are still cropped). Bright coral appears only as the dot beside "Original available". The filter column starts at 1024px to match the header; below that the filters fold behind a real "Filters" button that pushes the grid down rather than covering it. The "All Categories" and "Browse by Category" back-links are gone because the breadcrumb does that job.
2. **Interim category introductions** live in `src/lib/category-copy.ts`, one neutral sentence per slug describing the subject only, marked as interim until Rachel's words (BRP-28). They also serve as each page's search description. The line "200 original paintings and prints … available through our online store" and the phrases "full body of work", "new work is added regularly" and "all available works" are removed as unsupported claims; a plain count ("200 paintings") computed from the data remains.
3. **Availability** (`src/lib/availability.ts`): "Available - original for sale" → "Original available"; "Sold - prints available" → "Sold · prints available"; "Sold - no prints" → "Sold"; plain "available"/"sold" keep their old labels; anything else, including empty, shows nothing. The `literal` variant that rendered raw catalogue text is gone (Architecture §5.3's honesty rule). The painting page's search description now uses the same labels; its full rebuild is BRP-30, which should also show the Products Available tags on the page itself.
4. **Filters** exclude the tag category `Products Available` (`HIDDEN_FILTER_TAG_CATEGORIES` in `src/lib/constants.ts`, applied in `getFilterOptions`); a link already carrying such a tag still filters, and its pill reads "Other filter".
5. **Paging** was already plain links with `rel` and `aria-current` (BRP-12); it now has browser coverage. The search box has a real label, a submit button and a GET form; the `<Suspense>` wrappers that hid search, filters and paging from visitors without JavaScript are removed. Filter checkboxes still need JavaScript, and below 1024px the folded filter panel cannot be opened without it. The verifier confirmed against the local copy of the catalogue that every subject the nine introductions name (manatees, dolphins, pelicans, flamingos, mermaids, lighthouses, beach umbrellas) is tagged into that category.
6. **Wrong-case or unknown category** (`/collection/SEA-LIFE`) returns 404. The server's own HTML for that address is still the blank shell noted in D30; closing that needs middleware and is not in this ticket.
7. **Browser tests** run against two servers: the usual one on port 3100 and a second on 3101 serving the same build over four copies of the fixture catalogue (`SEED_COPIES=4`, `e2e-large.db`, gitignored), because 20 paintings never fill a page of 24 and the fixture has no Products Available tag. Playwright starts both; CI needs no new step.

**Open.** Category covers on the landing page are the first painting by title, so Florals and Palm Trees share one and so do Beach & Coastal and Watercolors; choosing covers is a content decision for BRP-27. "Commission a custom piece" on these pages still goes to `/contact` while the menu's Commissions goes to `/custom`; BRP-32 settles which.

## D37 — Florals and Palm Trees merged into Flora; interim category covers (2026-12-23)

**Context.** Jira BRP-56. The operator, reviewing the rebuilt collection page on the preview, found Florals, Palm Trees and the filter panel's "Flora" group confusing (ten paintings sat in both categories and the same bobcat-among-sea-grapes painting was both covers) and directed: "It should be Flora, not Florals and Palm Trees, and both should be in there as a sub-category." He also said, of the forwarding of the old addresses: "We are going to be moving from Wix to Lightspeed, so don't worry too much about the Wix links landing correctly." What exactly moves to Lightspeed (the shop only, or the whole web address) is an open question put to him the same evening; Phase 4's forwarding pass, subject pages and address checker (BRP-41, 42, 45) depend on the answer. Built by a Sonnet sub-agent, verified by another.

**Decisions.**

1. **One category, "Flora" (`/collection/flora`)**, holding everything in the Flora tag category, palms included. Eight categories in all. `/collection/florals`, `/collection/palm-trees` and the two old Wix addresses redirect there permanently.
2. **Covers are chosen by the operator** (`CATEGORY_COVERS`), interim until Rachel's photos (BRP-27). A missing painting falls back to the category's first by title.
3. **Sub-categories are filters, not pages.** Palm trees, hibiscus, plumeria and the other plant tags appear in the filter panel on the Flora page, which is what the operator asked for; the old palm-trees Wix address forwards to plain Flora rather than a pre-filtered view, per his direction above.

**Consequence.** The eight-category grid leaves one empty slot in its last row on wide screens; the Watercolors cover's square crop pushes the shell to the left edge. Both are cover and layout polish for BRP-27.

## D38 — Only the online shop moves to Lightspeed; the website and its forwarding stay in scope (2026-12-26)

**Context.** On 2026-12-23 the operator said Rachel is moving from Wix to Lightspeed and the Wix links matter less. Asked on 2026-12-26 what exactly moves, he answered: just the online shop. byrachelpierce.com stays the site this repo builds.

**Consequences.** Phase 4 keeps its full scope: the Wix-to-new-site forwarding (BRP-41), the seven subject pages (BRP-42), the address checker (BRP-45) and the cutover (BRP-52) all still matter, because the address itself is not moving. Only addresses that pointed at the Wix _store_ lose their importance. The shop address lives in `SHOP_URL` in `src/lib/constants.ts`, with a second copy in the forwarding rules in `next.config.ts` that a test keeps in step; when the Lightspeed store exists, both change and every "Shop online" link follows. No ticket is closed or reduced by this decision.

## D39 — The painting page in the shared look: size from inches, one availability source, best-fit breadcrumb, related works by subject, structured data (2026-12-26)

**Context.** Jira BRP-30 (PLAN.md 3.2), started three weeks ahead of its planned date. Built by an Opus sub-agent, verified by a Sonnet sub-agent, under Fable's management. The operator's answer on Lightspeed (D38) came the same day and changes nothing here.

**Decisions.**

1. **Look.** Paper and ink on the D26 tokens, no inline styles, no legacy tokens; rules in `src/components/collection/painting.css` on top of collection.css. Two columns from 1024px (image 3:2 against details), stacked below. The painting is shown whole and uncropped; from 1024px it is also capped to the window height (128px allowance for breadcrumb and margins), so a 20 × 60 in canvas is visible without scrolling and a square one shrinks a little on short windows. Phones keep the full width, so a tall painting pushes the title below the fold there; accepted.
2. **Size** (`src/lib/size.ts`): inches when the catalogue has both ("24 × 36 in", depth appended when known), else the stored range phrase tidied for reading ("Medium (16–30 in)", "Extra large (48 in and up)"), else nothing. Inches win where the two disagree. Pixel dimensions, orientation, format type and location are never shown as facts about the painting.
3. **Availability** stays in `src/lib/availability.ts`, which now also decides the one action button: for sale → "Shop online" (the shop, new tab); sold with prints → "Ask about prints" (`/contact`); sold without → "Commission a similar piece" (`/custom`); unknown → no row and no button. The old "Shop Online" capital was dropped.
4. **"Available as paper print, canvas print and framed print."** comes from the Products Available tags, in stored order, leaving out "Original painting" (the availability row covers it) and "Book illustration" (a use of the art, not a product). Shown even when availability is unknown: these tags are the catalogue's own record of prints, not a claim about the original.
5. **Tags** are grouped by category in stored order, Products Available excluded, each a link to `/collection?tags=<id>`. The collection landing page did not read `tags`, so it now does: a tag link shows the matching paintings with a removable pill, and clearing the last filter returns to all paintings rather than the eight-category grid.
6. **Breadcrumb** (`src/lib/category-rules.ts`): Collection › category › title, the category being the one whose rule gathers the most of the painting's tags (a matching medium or format counts as one). Ties go to the site's category order with Beach & Coastal last, because its tags describe the setting and the others the subject: "Matthew's Turtle" (one setting tag, one sea-turtle tag) reads Sea Life, not Beach & Coastal. On the real catalogue this moves 163 breadcrumbs away from Beach & Coastal. Two paintings ("Motorcycle Ride", "Reading") fit no category and read Collection › title. Category pages themselves are unchanged.
7. **Related works** ("More like this", six in one row on desktop) rank by shared tags excluding Products Available and Color Palette (`RELATED_EXCLUDED_TAG_CATEGORIES`), ties by title, returned in that order; nearly every painting shares the product tags, which is why the old ranking looked random.
8. **Structured data** (`src/lib/structured-data.ts`): one JSON-LD graph with a VisualArtwork (name, address, image, creator Rachel Pierce, medium, year, width and height in inches, subject keywords, each only when known; no offer and no price) and a BreadcrumbList matching the visible breadcrumb. `SITE_URL` is a new constant for the absolute addresses; the older copies in the sitemap, robots and layout files are untouched. The search description reads `"Title" — medium, size, year. By Rachel Pierce. <availability>.`, not "Original painting … Sanibel Island", which was untrue for murals and line art.
9. **Data.** The `Painting` type gained the inches and year columns the schema already had (migrations 0003 and 0004, already live). The browser-test fixture gives "Matthew's Turtle" invented inches and a year (24 × 36 in, 2024; the real painting is 48 × 24 in, no year) and makes "A Colorful Crowd" for sale, so both availability states and the size rule are covered; nothing public reads the fixture.

**Verified.** Builder: check 426 tests, build clean, full browser suite 210 passed on desktop and Pixel 7 (one earlier run had a real fault, fixed, and one had four timeouts). Verifier: the same four gates, 210 passed first time, real-catalogue pages checked by hand. Nothing new is needed in the live environment.

**Open.** The page's share-image block replaces the site-wide one, so the share type, locale and site name are missing on painting pages, as before (BRP-38/39 territory). The text-selection colour in globals.css still uses legacy tokens site-wide. The browser-test log repeats a harmless "NoFallbackError" for unknown painting addresses. The intermittent 30-second timeouts (D36) did not appear in the final runs but are not explained.

## D40 — Operator corrections to D39: exact size or no size; prints are bought in the shop (2026-12-26)

**Context.** The operator saw the rebuilt painting page on the preview and overruled two of D39's choices at once. Both were mine to have asked about and I did not. He also said an earlier session had already been told the first rule and had not recorded it; this entry, PLAN.md, the BRP-30 ticket and the agent's own notes now carry it.

**Corrections.**

1. **Exact size or no size.** D39 item 2 is withdrawn. A painting's size is shown only when the catalogue has its inches ("24 × 36 in", depth appended when known). The catalogue's size band ("Medium (16-30in)" and the rest) is never shown anywhere public: not on the page, not in the search description, not in structured data. Buyers need the real measurement to know whether a painting fits a wall; a band tells them nothing. The band stays in the database untouched; the code that displayed it is deleted. 291 of the 496 paintings have no inches and so show no size until Rachel measures them in the painting admin tool. That is a content gap for her, not something to paper over.
2. **Prints are bought in the shop.** D39 item 3 is withdrawn. A sold painting with prints gets a "Shop prints" button opening the online shop in a new tab, exactly as "Shop online" does for a for-sale original. A sold painting with no prints gets no button at all. The availability file no longer points anywhere but the shop; the contact and commissions pages are not part of buying. Both buttons open the shop's front page, since the catalogue holds no per-painting shop links; when the Lightspeed store exists (D38) the one shop address changes and both follow.

**Standing rule for every future page and ticket.** Decisions about what a visitor is told or offered (wording, buttons, where they lead, which facts appear) are the operator's. The agent proposes them before building, in plain words, and builds only what he confirms. Layout and engineering choices within the approved look remain the agent's.

**Verified.** Check 418 tests, build clean, full browser suite 216 passed on desktop and Pixel 7, first run.

## D41 — The shop comes inside the site: Lightspeed eCom embedded, buying from painting pages, prices only on item pages (2026-12-26)

**Context.** The operator asked whether the shopping features could be integrated into the website so visitors stop clicking out to the shop. Facts established first: the current shop at the company.site address is Lightspeed eCom (E-Series, the product formerly called Ecwid), the online store tied to the gallery's Lightspeed Retail R-Series till; the store is on the Business or Unlimited plan; Rachel and Laciey list every item; most but not all product codes match painting titles. A Sonnet research agent read Lightspeed's and Ecwid's official documentation and legal texts; an Opus agent built a clickable mock-up (`mockups/lightspeed-shop/index.html`, outside the repo) which the operator approved on 2026-12-26 with one change.

**What the documentation supports.** Three documented ways to put the store on an outside site, all keeping the visitor on our address: the whole store embedded on a page; buy buttons per product driven by the storefront script; and live product data (prices, stock, options) read through the store's data interface with a browser-safe public key on paid plans. Checkout always runs in Lightspeed's own checkout, which renders inside our page; a checkout of our own is not documented and will not be built. R-Series and E-Series sync products and stock both ways; a sold-out item stays listed as sold out by default. The company.site address cannot be switched off or forwarded; its search indexing can be.

**Decisions.**

1. **Go the full way**: a Shop page at `/shop` in the site's look, a buying block on each painting page (original and print choices, add to cart, cart in the header), stock and prices read live from the store, and a privacy page. A new epic, Phase 3b, carries the tickets; it runs alongside Phase 3 and finishes before the cutover.
2. **Prices only on an individual item's page.** Never in the collection grids, the shop grid, "More like this" or any list. Operator's rule.
3. **Matching** products to paintings by the product code, with a written rule for the exceptions and a mismatch list for the gallery to fix in the store; the agent proposes the rule after reading the real product list.
4. **Privacy.** Lightspeed's data-processing agreement already makes Rachel the data controller; the shop's legal pages are already her text. The site gains a privacy page built from that text plus the mural trail's email sign-in, footer links to the store's terms, returns and shipping pages, and the store's non-essential cookies switched off so no cookie banner is needed. Florida's privacy statute does not reach a business this size; California's applies to any site collecting personal data from Californians and asks for a conspicuously posted policy. None of this is legal advice; sources are in the research report.
5. **Nothing is built before two things**: the real store on a test page so the operator sees the actual checkout as it renders, and the keys and facts from the store (ticket 3b.1).

**Consequence for D40.** The "Shop online" and "Shop prints" buttons on the painting page are interim; the buying block replaces them when 3b.5 lands. `SHOP_URL` and the `/shop` forwarding rules become internal when the Shop page exists.

## D42 — Store-side settings the gallery changes before the shop comes inside the site (2026-12-26)

**Context.** The real store embedded on the `shop-test` branch (BRP-59) showed, measured in the browser: Facebook's tracker loading with the store and setting a 90-day cookie; PayPal's script loading on item pages with an empty bag; a "PayPal Credit, no interest if paid in full" advert on every item page and beside the bag. Lightspeed's "disable all cookies" switch does not stop the Facebook tracker and empties the bag on reload; the consent-declined setting keeps the bag and stops the Facebook cookie but not the download.

**Operator decisions.**

1. **Facebook tracking off.** The gallery does not want it if it brings privacy notices with it. The Meta Pixel ID is removed under Settings → General → Tracking & Analytics; the Facebook sales channel is disconnected only if the tracker still loads afterwards, since that also removes the Facebook Shop and Instagram tagging.
2. **No PayPal Credit advert anywhere on the site.** The "Show Pay Later button for payment on credit" switch under Payment → PayPal Checkout goes off. Whether the Express and Venmo buttons stay, and whether PayPal can be trimmed further, waits on the gallery reporting which processor handles cards.
3. After each change the test page is re-measured; the privacy page (BRP-63) and the no-banner approach (D41 item 4) are confirmed or revised on what is measured, not on what the documentation implies.

**Observed, for BRP-62.** The store already models prints as one product per painting with a "Size" choice and a price step per size (for example 6 × 6 base price, 8 × 8 +$15, up to 36 × 36 +$350), named "<Title> print" under Prints → Paper Prints. The buying block can read that structure as it is.

## D43 — The AR page is hidden by redirect, code kept (2026-12-26, BRP-36)

**Question.** How to hide the unfinished "see it on your wall" page until it exists (Decision 8).

**Choice.** `/ar` answers with a permanent redirect to `/collection`, in its own small rule list in `next.config.ts` so the locked list of 38 old Wix forwards stays untouched. The page is removed from the sitemap, its file is kept with a no-index mark, and nothing in the site links to it.

**Why.** A redirect is the one thing that both visitors and search engines respect; deleting the page would lose the post-launch starting point (BRP-54).

**Known for BRP-54.** Browsers remember a permanent redirect, so when the page returns some past visitors may still land on the collection for a time; bringing it back should use a fresh address or accept that.

## D44 — www.byrachelpierce.com is the one official address (2026-12-26, BRP-38)

**Question.** Which form of the address the new site calls official, given the code named the bare form and the live Wix site serves at www with the bare form forwarding to it.

**Choice.** `https://www.byrachelpierce.com`, as planning Decision 1 said; the operator confirmed on 2026-12-26 before the work started. The address lives once, in `SITE_URL`, and the page metadata base, robots file, sitemap and structured data all read it from there; a test locks the value and that those four derive from it. The domain-live probe now expects the bare address to forward in one permanent hop to the same path on www and the www address to answer 200 from Vercel; the cutover checklists check the same.

**Why.** Google already knows the site at www; naming anything else would split its standing between two "sites".

**At cutover (BRP-52), not now.** The bare domain must be set at Vercel to forward permanently to www, and production `NEXTAUTH_URL` must be the www form.

**Known, not changed.** BUILD-SPEC.md (write-protected history) still names the bare address at lines 109, 238 and 252; line 252 runs the admin-lockout probe against the bare address, which after cutover would receive the forward and pass without reaching /admin. Run that probe with `ADMIN_BASE_URL=https://www.byrachelpierce.com`. ESCALATIONS.md near line 146 still calls the bare address official; history, left as written.

## D45 — Official-address line on every page; stay-away signal off www; crawlers get the head form (2026-12-26, BRP-39)

**What was built.** One helper, `pageMetadata` in `src/lib/page-metadata.ts`, used by the home page and the ten public pages. It sets the canonical, `og:url` equal to it, the site name and language on every page (Next does not merge a page's share block with the layout's, which is why painting pages had lost them), the artwork image on painting pages and the site's default share image elsewhere. A header rule adds `X-Robots-Tag: noindex, nofollow` on every host except `www.byrachelpierce.com`.

**Canonical rules (manager's reading of the ticket; smallest sensible).** Filtered lists point at their unfiltered form: `q`, `tags`, `medium` are dropped. Page 2 and later keep their page number, because Google asks that later pages not be folded into the first. `/collection` also keeps `view=all`, since that grid is a different page from the category landing. Page 1 is written without a number.

**Crawlers get the head form.** Next streams a dynamic page's metadata into the body for ordinary browsers and puts it in the head only for user agents on its "limited bots" list; that list did not include Googlebot. Measured: with a Googlebot user agent the collection and category pages had their canonical and description in the body. Google honours a canonical only in the head, so `htmlLimitedBots` is now Next's default list plus Googlebot, Bingbot, DuckDuckBot, Applebot, YandexBot and Baiduspider. Visitors' pages are unchanged. The default list is imported from an internal Next path (`next/dist/shared/lib/router/utils/html-bots`); Next is pinned, and a test plus the build fail loudly if an upgrade moves it.

**Speed checks audit as a crawler.** The Lighthouse user agent (shared config, so local and production runs alike) now contains `Chrome-Lighthouse`, which is on the crawler list; the local wrapper skips `is-crawlable` because localhost deliberately carries the stay-away header. Found while doing this, not caused by it: `/collection` had been failing the local SEO floor on the missing head description since before BRP-39, and `/murals/trail` sits on the 0.85 performance floor (0.82–0.88 across runs); the latter is noted on BRP-34, the floor is not lowered.

**At cutover (BRP-52), critical.** `www` must be the primary domain at Vercel with the bare domain forwarding to it. If it were set the other way round, the entire real site would be served with the stay-away header.

**Known, accepted.** `/collection?page=2` and `/collection?view=all&page=2` show the same list under two canonicals; a page number past the end names itself; non-home pages reference the default share image without a version suffix; running the Lighthouse collector on its own (not via the npm scripts) loses the crawler agent.

## D46 — Contact and commission form: scope and the operator's choices (2026-12-26, BRP-32)

**Operator decisions (asked and answered 2026-12-26).**

1. The Contact and Commissions pages are rebuilt in the shared look as part of BRP-32; no separate ticket.
2. The Commissions form adds: idea or subject (required), size wanted, needed by, rough budget (all optional). The plain form stays name, email, message.
3. Senders get a confirmation email. Subject "We got your message"; body "Thanks for writing. Your message reached the gallery on Sanibel Island. We reply within a few days." Sent in the gallery's name.
4. One gallery mailbox receives both contact messages and trail check-ins, set privately in the hosting settings, never in the code. The code fallback to the operator's personal address in the trail emails goes; with the setting empty, nothing is sent and the omission is logged.

**Manager's technical choices (ambiguity protocol).**

- Every message is first stored in a new `contact_messages` table (additive migration 0005), then emailed. Reason: email sending is not set up until BRP-46, and even after it is, a stored message is never lost to a mail failure. The spam limit counts stored rows per hashed sender address in the last ten minutes; the store does double duty.
- Spam protection: a hidden trap field, a minimum fill time, and the per-address limit above. No outside service, no new package.
- Email is sent exactly as the trail emails are: the same mail library, mocked in tests, no key in CI.

**Needs from the live environment before this deploys (predict-before-push rule).** Migration 0005 must be applied to the production database by the operator; the gallery mailbox setting must exist (it may be empty until BRP-46). The "arrives in the gallery mailbox" proof waits for BRP-46; until then the message store and the mocked send are the proof.

## D47 — Contact form: no confirmation email; wording approved; launch check (2026-12-26, amends D46)

**Amends D46 item 3.** The verifier showed that a fixed confirmation email, sent to whatever address is typed, lets a script use the form to mail strangers in the gallery's name and damage its sending reputation. Operator decision 2026-12-26: **no confirmation email to the sender at all.** Only the gallery's copy is sent, with reply-to the sender. Stored status now means: `emailed` = gallery copy sent; `email_failed` = tried and failed (`error` says why); `stored` = not tried because the mail key or the gallery mailbox setting is missing (`error` names which).

**Wording approved by the operator, verbatim.** Labels: Name, Email, Message, Idea or subject, Size wanted (optional), Needed by (optional), Rough budget (optional). Button: "Send message", then "Sending…". Thank-you: "Thank you. We have your message, and we reply within a few days." Field errors: "Please enter your name." "Please enter a valid email address." "Please enter your idea or subject." "Please write at least 10 characters." "Please use at most N characters." Under the button: "Please check the marked fields." "Your message could not be sent. Please try again." "You have sent a few messages in a row. Please wait a few minutes and try again."

**The "few days" promise before email exists.** Accepted by the operator because the site is not live until cutover and email sending (BRP-46) is due before it. Launch check added to BRP-51: no cutover until a test message from the production form arrives in the gallery mailbox with status `emailed`.

**Accepted as is.** The 3-per-10-minutes limit is count-then-insert, so simultaneous sends could exceed it slightly. The fill-time check trusts the browser's clock at both ends (comparing with the server's would drop real messages from wrong clocks).

**Live environment before deploy.** Migration 0005 applied to production by the operator (previews share the production database, so preview submissions become real rows); `GALLERY_EMAIL` set in hosting (trail check-in notices now depend on it too; the personal-address fallback is gone); after 0005 is live, add `contact_messages` to `BACKUP_TABLES` in `scripts/backup-prod.ts` (adding it earlier would make the pre-migration backup fail).
