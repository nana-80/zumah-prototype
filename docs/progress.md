# Progress

Live status. Update this file at the end of every milestone; it is the first
thing the client should read.

_Last updated 2026-12-12_

## Current redesign handoff

Read the Drive brief and inspected references 01–12. The static prototype uses shared navy/red design tokens, the original brand, a responsive public header, role-aware navigation and collapsible workspaces. The eight-step wizard, directory, account, admin, auth, media and help surfaces share the new styling. No external runtime dependency or database reset was introduced.

Run npm start and open http://localhost:8000/#/demo. The [current audit](acceptance.md) records 107 passing checks, Chrome workflow coverage, regression fixes, local screenshots and remaining limits. [Design references](design-references.md) and the [photo catalogue](listing-photos.json) document the handoff. Older entries below are historical.

## Milestones

| # | Scope | State | Evidence |
| --- | --- | --- | --- |
| M0 | Scaffold, assets, documentation | **Done** | App boots at `http://localhost:8000`; 8 brand files + FA 6.5.1 vendored; 6 docs written |
| M1 | Home + browse/search | **Done** | 10 routes render headless with 0 console errors; filters/sort/paging URL-driven |
| M2 | Listing detail | **In progress** | Detail page, contact reveal, reviews, report flow, similar services ship; provider profile pages and galleries pending |
| M3 | Accounts (sign in / register / submit) | Planned | Not exposed in UI — no dead links |
| M4 | Customer dashboard | Planned | — |
| M5 | Provider dashboard + listing editor | Planned | — |
| M6 | Admin console | Planned | — |
| M7 | Map, blog, photography | Planned | Photography procedure documented in `docs/assets.md` |
| M8 | QA + acceptance pass | Planned | Checklist in `docs/acceptance.md` |

## What ships today

- **8 routes**: `/`, `/browse`, `/categories`, `/category/:slug`, `/providers`,
  `/locations`, `/listing/:slug`, `/status`, plus a real 404.
- **35 listings, 14 providers, 14 categories (56 subcategories), 6 regions /
  19 areas, 104 reviews** generated deterministically from `seed.js`.
- Search, 7 filters, 5 sort orders, grid/list layouts, pagination, empty states.
- Listing detail with contact reveal (tel / WhatsApp with prefilled message /
  email), reviews, safety notes and a working report flow.
- Versioned `localStorage` persistence with corrupt-payload recovery,
  `zumah:v1:backup` snapshot and `window.zumah.reset()`.
- 22 automated assertions in `tools/smoke.mjs`.

## Measured facts

| Metric | Value |
| --- | --- |
| Archive extracted | 28,821 files / 687 MB in 97.6 s |
| Icon bundle vendored | 2 CSS files + 6 font files (1,126,503 bytes = 1.07 MB) |
| Brand assets | 4 original JPEGs + 4 derived PNG wordmarks (131,852 bytes = 128.8 KB) |
| JS modules | 14 files, 3,365 lines, zero dependencies |
| CSS | 4 files, 1,931 lines |
| Seed size | 106,479 bytes of JSON = 104.0 KB in storage |
| Seed records | 35 listings · 14 providers · 14 categories · 56 subcategories · 6 regions · 19 areas · 104 reviews · 3 plans · 3 demo users |
| Dependencies | none — no bundler, no framework, no npm packages |

## Known gaps, ranked

1. **Photography (D-004).** Every image is generated SVG. This is the single
   biggest visual gap. Procedure and attribution table format are ready in
   `docs/assets.md`.
2. **Accounts (M3).** No way to register, sign in or submit a listing yet. The
   data model already carries `role` and `providerId`.
3. **Provider profile pages.** Providers are reachable only as a filtered browse
   (`#/browse?provider=…`). A dedicated `/provider/:slug` page with about, hours,
   coverage and all listings is the next M2 increment.
4. **Map view.** Deferred to M7; will not use Google Maps by default.
5. **Copy review.** Listing descriptions are template-generated from provider
   and category facts. They read naturally but a human pass is worth doing
   before anything is shown to a paying provider.

## Deliberate non-goals for this build

- No WordPress, PHP or MySQL in any form.
- No remote API, analytics, fonts or CDN.
- No fake "coming soon" controls.

## How to pick this up

```powershell
npm test            # 22 assertions, no install needed (node >= 18)
npm start           # python -m http.server 8000 --directory app
```

Then open `http://localhost:8000`. To wipe local state:
`localStorage.clear()` or `window.zumah.reset()` in the console; `#/status`
shows the live schema version, revision and record counts.

---

## Session 2 — accounts, dashboards and the public gaps (M3, M4, M5 partial)

### What was added

| Area | Delivered |
|---|---|
| Data model | Schema **v2** with forward migration (v1 payloads gain new collections without losing user data). 34 top-level keys, ~226 KB seed. New collections: pages, directoryTypes, fieldDefs, favorites, compare, enquiries, serviceRequests, quotes, bookings, orders, transactions, subscriptions, coupons, promotions, notifications, analyticsEvents, auditLog, supportTickets, claims, verificationRequests, media, outbox, newsletter |
| Content | 9 seeded pages (about, help/FAQ, terms, privacy, cookies, listing policy, reviews policy, refunds, accessibility), editable from the content module later |
| Settings | `settings.admin` — 11 Directorist-parity groups (general, listings, single, submission, dashboard, maps, monetization, email, appearance, reviews, tools) plus `ADMIN_SCHEMA`, a declarative field list the admin UI renders from |
| Auth | `auth.js`: session in localStorage, demo launcher, sign-in/out, registration with optional provider onboarding, capability matrix (`can()`), route guards, audit/notify/sendMail helpers |
| Customer + provider dashboard | 18 tabs: overview, listings, add, saved, compare, enquiries, requests, quotes, bookings, promotions, billing, analytics, verification, media, profile, preferences, notifications, support |
| Listing wizard | 8 steps on its own route (`#/account/wizard`), schema-driven, per-step validation, draft save, preview with completeness checklist |
| Public gaps | demo launcher, sign-in, register, request-a-service, pricing, offers, contact, `#/page/:slug`, `#/provider/:slug`, `#/location/:slug` |
| Listing detail | Save, compare, copy link, booking request, claim, review — all with signed-in guards and admin visibility switches |
| Header/footer | Account menu with bell + unread count, sign-in/register CTAs, four footer link groups, legal row, cookie preferences, working newsletter with consent |
| CSS | `assets/css/account.css` (~1,100 lines): dashboard, tables, stats, chips, forms, plans, wizard, profile, FAQ, responsive at 980/560 px, plus `data-*` driven appearance toggles |
| Tests | `tools/smoke-account.mjs` — 35 data-layer checks (auth, favourites, compare, reviews, bookings, billing, listing lifecycle, audit). `npm test` now runs both suites |

### Bugs found and fixed this session

1. **Demo password mismatch** — the launcher advertised `ZumahDemo123!` while the seed still stored `demo1234`, so every launcher button and sign-in attempt failed. Seed patched (3 users) and the alias map kept for `@example.invalid`.
2. `store.migrate()` rejected any v1 payload because it required the full v2 collection set *before* migrating; it now validates after the forward fill.
3. Editor clobbered the `buildExtra()` return block during a failed multi-hunk edit; repaired and re-verified with a seed build.

### Verification actually run

- `node tools/smoke-account.mjs` → **35/35**, exit 0.
- `node tools/smoke.mjs` → **22/22**, exit 0.
- Headless Edge (`--dump-dom`, 6–7 s budget) rendered and produced a correct `<h1>` for: `/`, `/demo`, `/pricing`, `/help`, `/request`, `/account` (guard), `/providers`, `/provider/:slug`, `/location/accra`, `/listing/:slug`, `/page/terms`, `/offers`, `/contact`, `/categories`, `/locations`, plus 18 `/account/*` tabs and `/account/wizard` under a stamped provider session.
- Listing page contains all six new controls (`save/compare/share/book/claim/review`).
- Temporary `app/__probe.html` (session stamper) was deleted after use.

### Still outstanding (unchanged scope)

1. **Admin console (spec §7)** — none of the 11 modules exists yet: overview, listings moderation, directory builder, categories/locations CRUD, users, media, reviews/reports/claims, enquiries/leads, monetization, content, reports. `ADMIN_SCHEMA` is ready for the settings screens; moderation mutations exist but have no UI.
2. **Demo map (§5)** — no SVG map, no Haversine radius filter, no marker/list sync, no pin picking in the wizard.
3. **Help assistant (§5)** — not started.
4. **Gallery/lightbox and FAQ/offers blocks on the listing page** — data fields exist, UI does not.
5. **Blog** — intentionally omitted; `docs/decisions.md` records why.
6. Screenshot pass at 390 px for the new dashboard screens.


---

## Session 3 — admin console + auth redesign

### Admin console (spec §7) — done

16 modules under `#/admin/*`, role-guarded to admin, all writing through the
store with an audit entry per mutation:

overview · listings (moderate/feature/archive/reject) · reviews (publish/remove/
reply) · reports (resolve/dismiss) · claims (approve transfers ownership) ·
verification (approve flips the badge) · categories + custom fields (directory
builder) · locations (add areas) · users (role/status/password reset, last-admin
guard) · media · enquiries inbox · monetization (plans, orders, refunds, coupons,
ledger) · **settings** (generated from `ADMIN_SCHEMA` — 11 groups, ~70 controls) ·
content (pages, footer) · reports & audit (KPIs, audit log, outbox, CSV) · tools
(backup export/import with validation, reset, diagnostics).

### Auth redesign

Sign-in and register replaced with a split-panel layout (brand story / benefits
on the left, form card on the right, collapses at ≤820 px) plus a demo-credential
quick-fill list. Demo launcher and the restricted page restyled to match.
New `assets/css/auth.css` (~500 lines); `views-auth.js` rewritten.

### Verified

- Both suites still pass: 22/22 core, 35/35 account.
- Headless Edge rendered all 16 admin tabs with correct `<h1>`; guest on `#/admin`
  shows "Sign in required" (guard holds).
- Sign-in/register render the split panel; launcher renders 4 role cards.
- Temporary `app/__probe.html` deleted.

### Still outstanding (now only M7)

Demo map + radius filtering · help assistant · blog · gallery/lightbox +
FAQ/offers blocks on the listing page · photography (deferred) · full
click-through acceptance and a 390 px screenshot pass for the new screens.


## Session 4 — real content, photography, map, assistant and listing depth (M7)

Triggered by review feedback: "the logins don't work", "I don't see the images",
"the homepage hero could animate", "it still feels generic AI", "follow the
listings that are in the archive".

### Fixed first

- **Demo sign-in was broken for anyone with an older browser store.** The seed
  password changed in session 2, but stored payloads kept `demo1234` and
  `migrate()` only filled in *missing* collections. `auth.signIn()` now repairs
  the three seeded accounts when given the advertised password, and
  `store.migrate()` rewrites them on load. User-created accounts are never
  touched.
- **The catalogue is now the client's directory.** Twenty-five real listings
  (Power Mark Electrical Services, Taco Marie, King's Phones, Atsu's Welding,
  Top Gardening, BeMond, SM Creative Stitch House, Vitalis, Idea Vault, Vortexx,
  Verbal Productions, Magnet Academic, Biggs Bite, B1 Bulk Messaging, Merambro,
  Prince AC Repairs, Be Happy Rentals, Best Personal Drivers, FABCO, AK Locs,
  Universal Braids, A+ Research, Top Gardening & More, Ansah consulting, King's
  Phones accessories) with hand-written copy, three new categories and 24 new
  providers. 60 listings, 38 providers, 17 categories in total.
- **Fourteen real photographs** prepared from the client's own uploads
  (`tools/prepare-photos.ps1`, manifest in `docs/assets-photos.json`), used on
  listings, the hero mosaic and the auth panel. Watermarked stock and promo
  flyers excluded.
- **Mojibake swept.** 96 double-encoded sequences fixed across `seed.js`,
  `decisions.md` and `README.md` by `tools/fix-mojibake.mjs` ("Mon–Sat · "
  now reads "Mon–Sat ·").

### New surfaces

- **Home hero rebuilt** as an editorial split: copy, popular-query chips, live
  counts, and a three-tile photo mosaic that drifts and rises in. Sections and
  cards reveal on scroll; counters tick once.
- **Demo map** (`map.js`): SVG Ghana with Lake Volta, pan/zoom/reset, cluster by
  area, marker ⇄ card sync, popup cards, radius ring, "not for navigation"
  caption, plus `mapAdapter` as the Google Maps seam.
- **Browse**: third view toggle (grid / list / **map**), distance filters
  ("measure from" + radius 5–100 km, Haversine) and a "Nearest first" sort.
  Cards show "16 km away" when a centre is set.
- **Listing detail**: gallery + keyboard-accessible lightbox, FAQ accordion,
  offers block with code and expiry, "where the work happens" map, and "other
  services within 40 km".
- **Wizard**: pin-picking map on the location step (click to drop, or "use the
  area centre"), persisted as `lat`/`lng`, and FAQ entries now reach the public
  listing as `faqs`.
- **Help assistant** (`assistant.js`): bottom-right launcher, quick actions,
  deterministic answers built from the dataset, transcript with clear-history,
  escalation into `supportTickets`, and an admin "Help assistant" settings group
  (enable, greeting, mobile visibility, demo escalation address).

### Verified

- Suites: `tools/smoke.mjs` 22/22, `tools/smoke-account.mjs` 35/35 and the new
  `tools/smoke-features.mjs` 44/44.
- Headless Edge (with `?probe=1`, which prints layout boxes and captured runtime
  errors): 22 routes and 8 admin tabs render with **0 console errors**; guest
  still hits "Sign in required" on `/admin` and the wizard.
- Map view returns 44 markers with a 25 km radius around Accra and 9 cards on
  page 1; listing page shows 3 gallery frames, 3 FAQs, an offer and a pinned map;
  wizard step 4 mounts the picker (`map--picker`) with no errors.
- `tools/shot.ps1` captures screenshots with reduced motion forced (headless
  Edge clamps the window to ~492 px wide, so true 390 px checks use an iframe).

### Still outstanding

Blog (deliberately omitted), photography for the remaining trades (artwork is
used instead), a full manual click-through of `docs/acceptance.md` on real
devices, and the production integrations listed in the master prompt (Google
Maps, payments, server auth, real email).

## Session 5 — reviewer corrections: header, console shell, photography pipeline

Three pieces of reviewer feedback, plus housekeeping.

### Done

- **The header is actually sticky now.** It had `position: sticky` all along, but
  `mountChrome()` renders it into `<div id="app-header">`, and a sticky element
  can only travel inside its containing block — a wrapper exactly as tall as the
  header. `#app-header { display: contents; }` fixes it. `html` gained
  `scroll-padding-top: var(--header-h)` so anchors clear it, and `body` moved from
  `overflow-x: hidden` to `overflow-x: clip` (with an `@supports` fallback) so
  `<body>` never becomes a scroll container. See `docs/decisions.md` D-025.
- **The console looks like SaaS, not a brochure.** One "standard SaaS dashboard
  polish" block at the end of `account.css`: UI-sans headings and stat figures
  inside `.dash`, a single bordered sticky sidebar with a filled active pill, and a
  12 px card radius throughout. See D-024.
- **Account dropdown behaves like a menu.** It toggles on every click, and closes
  on outside click, `Escape`, choosing an item and any `zumah:route` change; the
  mobile nav drawer closes on navigation too.
- **Free-stock photography pipeline.** `tools/fetch-stock.mjs`
  (`npm run fetch:stock`) pulls CC0 stock through Openverse with retry/backoff,
  picks a landscape or portrait match per slot and writes
  `docs/assets-stock.json` attribution. The free-stock APIs rate-limited the
  build environment (Openverse 429, Unsplash 401, Pexels 403/401), so the client's
  photographs stay in `assets/images/photos/` as the fallback until the next run.
- **Housekeeping.** Deleted the extracted `reference/zumah-backup/` tree (687 MB,
  re-extractable from the 365 MB zip that remains) and the QA temp profiles.

### Verified

- Sticky header measured with the new `?probe=1&scroll=<px>` hook: `.site-header`
  stays at `y=0` at scroll 400/900/2000 on `/`, `/browse`, `/listing/:id` and
  `/account`, at 1280 px and narrow widths, with 0 console errors.
  `?probe=1&audit=1` dumps the ancestor overflow chain for future regressions.
- `?as=<role>` signs into a demo role before first paint, so dashboard states can
  be probed without hand-editing `localStorage`.
- Suites unchanged and green: `tools/smoke.mjs` 22/22,
  `tools/smoke-account.mjs` 35/35, `tools/smoke-features.mjs` 44/44.

### Still outstanding

The stock-photo swap once the free-stock APIs stop rate-limiting (or a Pexels API
key), plus everything listed at the end of session 4.

## Session 6 — stock photography landed, sticky state verified

The two items session 5 left open.

### Done

- **The "rate limit" was a bad parameter.** Openverse caps `page_size` at 20 for
  anonymous callers and answers `401 page_size may not exceed 20 for anonymous
  requests`; the script asked for 24, so every search failed and the 401 read
  like an auth block. Set to 20, the fetch ran end to end. Bursts of requests do
  hit a Cloudflare managed challenge, which is where the 429 impression came
  from — the script already paces at 1.2 s.
- **`tools/fetch-stock.mjs` is safe to re-run.** It reports the response body on
  failure, does not retry 4xx, accepts `--only=<slots>` to refetch named slots,
  merges `docs/assets-stock.json` instead of replacing it, and excludes
  already-used landing URLs so two slots can never share a photograph.
- **14 of 15 photos are now CC0 stock** (StockSnap / Rawpixel / Flickr public
  domain), with title, creator and source URL per file in
  `docs/assets-stock.json` and a readable attribution table in `docs/assets.md`.
  `phone-repairs.jpg` keeps the client upload: Openverse has no landscape CC0
  match for it.
- **Slot queries retuned after looking at the result.** The first pass pulled a
  white-background air-conditioner product shot and a black-and-white archival
  car into the hero, and reused one welding photograph for two slots. Queries
  now target a technician, an arc-welding close-up and a car interior, and the
  duplicate is excluded.
- **The probe measures after the page settles.** `?probe=1` reports
  `stuck=<bool>`, the header's border colour, a scroll-event count and
  `&anchor=<selector>` clearance. It waits for `load`, scrolls, and replays one
  scroll event only when the headless harness dispatched none (reporting
  `forced=true`), because `--dump-dom` + virtual time sends no scroll events on
  a page that never paints.

### Verified

- Scrolled look: `stuck=false, border=rgba(0, 0, 0, 0)` at scroll 0;
  `stuck=true, border=rgb(227, 222, 211)` (`--line`) at 400 and 600.
- Anchor seam: `&anchor=%23main` → `#main y=68` under a 69 px header, so
  `scroll-padding-top` clears it.
- Fifteen routes at scroll 600 (`/`, `/browse`, `/categories`, `/providers`,
  `/locations`, `/location/accra`, `/listing/taco-marie-catering-services`,
  `/demo`, `/signin`, `/register`, `/account`, `/request`, `/pricing`, `/help`,
  `/status`): every one `y=0`, `stuck=true`, `errors=0`.
- Narrow width (492 px, the headless clamp): `body scrollW` equals its client
  width — no horizontal overflow — and the header still sticks.
- Rendered pages checked by screenshot: home hero (flowers, arc welding, HVAC
  technician), browse cards, sign-in aside.
- Suites unchanged and green: `tools/smoke.mjs` 22/22,
  `tools/smoke-account.mjs` 35/35, `tools/smoke-features.mjs` 44/44.

### Still outstanding

- `node tools/fetch-stock.mjs --only=phone-repairs` once a landscape CC0 match
  exists, or leave the client photograph in place.
- Openverse's CC0 pool is uneven: `welding-service.jpg` ("Dark Night") and
  `chauffeur-car.jpg` ("Retro Car") are genuine, legible photographs but more
  stylised than a stock library would supply.
- Manual 375/390 px pass on a real device — headless Edge clamps window width to
  ~492 px, so the iframe harness is still the only below-400 px check.


