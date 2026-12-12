# Decisions

Numbered, dated, with the reasoning attached. Superseded decisions stay in the
file — a decision log that deletes its own history is useless.

---

## D-001 — Selective asset extraction into a git-ignored `reference/`

**Date:** 2026-12-11 · **Status:** accepted

The export is a 383 MB archive that expands to 28,821 files. Two options were
considered:

1. **Selective extraction.** Extract everything to `reference/` (read-only
   corpus), then copy only the handful of assets we are allowed to ship into
   `app/assets/`.
2. **Serve-from-archive.** Point the prototype at the WordPress tree and cherry
   pick URLs at runtime.

Option 2 was rejected: it would leave PHP, SQL dumps and third-party user media
reachable from a browser, which is unacceptable for a prototype handed to a
client. Option 1 keeps the evidence available for reference while the shipped
tree contains only licensed material.

`reference/` is git-ignored, excluded from the editor's file watcher and search,
and never served by the dev server (the server root is `app/`, not the repo
root).

---

## D-002 — Font Awesome Free is vendored from the client's own install

**Date:** 2026-12-11 · **Status:** accepted

The brief called for Font Awesome rather than Lucide. The export already
contains Font Awesome Free 6.5.1 in
`wp-content/themes/localdirectory-child/assets/fontawesome/`.

Copying from there means: the icon set the client already chose, the exact
version their site used, zero new licence obligations, and zero remote
requests. Only `all.min.css`, `v4-shims.min.css` and the six `.woff2`/`.ttf`
font files were taken — not the `svg-with-js` bundle or the v5 shims.

Licences (icons CC BY 4.0, fonts OFL 1.1, CSS MIT) and the required attribution
are recorded in `app/assets/icons/fontawesome/LICENSE-NOTICE.txt` and
`docs/assets.md`.

---

## D-003 — The header uses a derived wordmark, not the square logo

**Date:** 2026-12-11 · **Status:** accepted

`Z-logo.jpg` is a 1070×1070 **black tile** with a white `ZUMAH.net` lockup and
the tagline across the middle. At a 32 px header height the wordmark is an
unreadable smudge, and a black tile fights the warm off-white header.

Rather than invent a mark, the wordmark was extracted from the client's own
artwork: bright-pixel band detection to isolate the lockup (excluding the faint
background "Z"), tight crop, then `alpha = luminance` to knock out the black
background, producing ink and cream variants for light and dark surfaces.

The untouched originals still ship in `app/assets/images/brand/`, and the square
32 px crop is used exactly where it belongs: the favicon and Apple touch icon.
The full derivation is documented in `docs/assets.md`.

---

## D-004 — No listing photography yet; deterministic SVG instead

**Date:** 2026-12-11 · **Status:** provisional — revisit in M2

The export's 163 upload images are real customers' photos of their own homes and
businesses. Shipping them would be a licensing problem *and* would misrepresent
seeded demo records. Stock sources were unreachable from the build environment,
and fabricating photographer credits would be worse than shipping nothing.

So `artwork.js` derives an SVG from a hash of each record id: stable palette,
stable geometry, no network, no 404s, no broken-image icons. A real
`listing.images[0]` always wins once photography lands. The replacement
procedure (file naming, size budget, attribution row format) is written down in
`docs/assets.md` so this is a scheduling gap, not an architectural one.

---

## D-005 — Relabel "Similar Properties" → "Similar services"

**Date:** 2026-12-11 · **Status:** accepted (source defect)

The source site reuses a property-directory template: the related-listings
heading still reads **"Similar Properties"** on a cleaning or catering listing.
A services directory that talks about properties reads as an unfinished
template, so the heading is "Similar services" and the eyebrow is "Also worth a
look".

---

## D-006 — "Report" is a real flow, not a `tel:` link

**Date:** 2026-12-11 · **Status:** accepted (source defect)

On the source listing page the **Report** control is a `tel:` link to the site's
own phone number. That is clearly a placeholder someone forgot to finish.

Here it opens a modal with a reason select, an optional note, validation, a
written report record in the store and a confirmation toast. Reports are visible
in the store (`db.reports`) and the count is shown on the status page, so the
whole loop is testable without a backend.

---

## D-007 — Two-level location taxonomy (region → area)

**Date:** 2026-12-11 · **Status:** accepted (documented deviation)

The source exposes a flat `location` taxonomy: `Accra`, `Tema`, `Kumasi` and so
on all sit at the same level, with no relationship between a city and its
region. Filters therefore cannot answer "everything in Greater Accra".

The seed models `region → area` (6 regions, 18 areas) and stores both ids on
each listing, so a region filter matches every child area. A third level could
be added later without touching the filter code, because matching already uses
id prefixes plus `regionId`.

---

## D-008 — Customer and provider roles modelled in data, enforced later

**Date:** 2026-12-11 · **Status:** accepted, partially implemented

The source has a single WordPress user with no distinction between someone
booking a service and someone offering one. The seed ships three accounts
(`admin`, `customer`, `provider`) with an explicit `role` field and a
`providerId` link for providers.

Only the data model exists today; sign-in and route guards arrive in M3. The
point of doing it now is that every later view can assume the role exists.

---

## D-009 — Hash routing, no server

**Date:** 2026-12-11 · **Status:** accepted

The prototype must be openable from a static host or a plain
`python -m http.server` with no rewrite rules. Hash routes
(`#/browse?category=plumbing`) guarantee refresh-safety and shareable filtered
URLs without configuring a server. The trade-off — no clean `/browse` paths — is
acceptable for a prototype and is isolated inside `router.js` if it ever needs
to change.

---

## D-010 — Local seed database instead of a fake API

**Date:** 2026-12-11 · **Status:** accepted

Everything the UI reads comes from `seed.js` → `localStorage` under a versioned
key (`zumah:v1`), with a schema version, migrations, a corrupt-payload backup
(`zumah:v1:backup`) and a hard reset.

Why not mock fetch calls: the moment a mock server is added, half the demo stops
working offline, and the data resets on every reload. A persisted local database
makes the prototype behave like a real product — edits stick, reset is explicit,
and the storage layer is the single seam where a real API will later go.

---

## D-011 — Contact details are deliberately non-routable

**Date:** 2026-12-11 · **Status:** accepted

Every seeded phone number uses `+233 24 000 0XX` and every address uses
`@zumah.example`. Real-looking numbers and addresses on demo records invite
someone to call a stranger, and `.example` is reserved by RFC 2606 so no email
can leave the building. The smoke test asserts this pattern so it cannot regress
by accident.

---

## D-012 — Documented placeholders instead of hidden gaps

**Date:** 2026-12-11 · **Status:** accepted

Milestones not yet built (accounts, dashboards, admin) are **not** exposed as
navigation links or buttons. Nothing in the shipped UI dead-ends. Where the
client needs visibility into progress, `#/status` states exactly what is done,
what is in progress and what is planned, generated from the same source of truth
as the rest of the app.

The alternative — a "coming soon" toast behind every unbuilt control — trains
users to distrust the whole prototype.


---

## Session 2 decisions

### D-011 — Prices are stored in whole cedis, not pesewas

The brief asks for integer pesewas. Every price in this build is an integer
number of **cedis** (`120` = GH₵120) because all demo services are quoted in
whole cedis and the UI never shows decimals. This is a deliberate deviation.

**Impact:** converting to pesewas later means multiplying seed values by 100 and
dividing at render time in `money()`. Nothing else in the store assumes a unit.
**Revisit before** any real payment integration.

### D-012 — Demo passwords are plaintext and aliased

The seed stores `ZumahDemo123!` as plain text and `auth.js` compares it in the
browser. The launcher advertises `@example.invalid` addresses; an alias map in
`auth.js` resolves those to the seeded `@zumah.example` records so both work.

**Why:** the brief requires visible fixed credentials and forbids real
passwords. Storing a hash would add no security in a client-only demo and would
make the launcher unable to display the password it tells you to type.
**Production:** server-side hashing (Argon2id or bcrypt), HttpOnly cookies, CSRF
tokens and rate limiting. Documented in the README and on `#/demo`.

### D-013 — Settings schema ships before the settings UI

`ADMIN_SCHEMA` in `seed-extra.js` declares 11 groups and ~70 controls with
labels, types, options, validation ranges and help text, and
`settings.admin` supplies their defaults. The public and dashboard code already
reads these values (per-page count, allowed sorts, single-listing blocks,
reviews moderation, monetization flags, appearance tokens, dashboard tab
visibility), so the settings are functionally live.

**What is missing** is the admin screen that renders the schema. Shipping the
schema first means the console is a rendering job, not a design decision — and
it avoids the failure mode the brief warns about, a settings page that saves
values nothing reads.

### D-014 — Moderation mutations exist without an admin UI

`setListingStatus`, `recalculateRating`, verification and claim decisions are
implemented and unit-tested at the store level. Until the admin console exists,
only the *provider/customer* halves of those flows are reachable by clicking.

**Why:** the alternative was either to skip the logic (making the provider
side a lie) or to build a throwaway UI. The tested logic is the part that
survives a UI rewrite.

### D-015 — One module per surface, no framework

21 ES modules: `store`, `seed`, `seed-extra`, `seed-listings`, `auth`,
`account-data`, `query`, `util`, `artwork`, `components`, `router`, `app`,
`views`, `views-browse`, `views-taxonomy`, `views-listing`, `views-misc`,
`views-auth`, `views-account`, `views-wizard`, `views-public`, plus per-view
CSS. Mutations live in `account-data.js`; views never write to the store
directly, so capability checks cannot be skipped by a stray button.


---

## Session 3 decisions

### D-016 — Admin console reuses the dashboard shell and account mutations

The admin app is a second `views-admin.js` shell (same `.dash` layout as the
customer/provider area) and it calls the same `account-data.js` mutations where
they already existed (`setListingStatus`, `recalculateRating`) instead of
duplicating logic. Admin-only writes that had no existing home (claim ownership
transfer, verification approval, role changes, coupon creation, settings merge)
live in `views-admin.js` behind the admin route guard.

**Why:** one write path per concept keeps capability checks coherent — a role
switch cannot reach a second, weaker implementation.

### D-017 — Settings are generated from a schema, not hand-wired

`settingsTab()` renders `ADMIN_SCHEMA` generically (toggle/select/multiselect/
tags/number/text/textarea/color/templates) and merges the result into
`settings.admin`. The same values are read by browse, the listing page, the
wizard, dashboards and the theme, so a saved setting always has an observable
effect — the brief's explicit requirement that "no control be decorative".

### D-018 — Auth forms: split panel, not a lone card

The original `.form.card` sign-in read as a form on a page. The redesign pairs a
dark brand panel (value proposition + benefits) with the form card, and collapses
to a single column with an inline wordmark at ≤820 px. Quick-fill demo rows keep
the fixed credentials discoverable without developer tools, which the brief asks
for explicitly.


### D-019 — The catalogue is the client's real directory, with their own photography

**Problem.** The first build invented thirty-five plausible listings ("Emergency
leak repair", "Bridal makeup and gele"). Reviewers said the directory still felt
generated, and asked for the businesses that were actually on `zumah.net`.

**Decision.** Recover the real listing titles from the client's export (41
`at_biz_dir` posts in `sqldump.sql`), keep the twenty-five that map cleanly to a
category, and write honest copy for them. Three categories were added to hold
them (`Garden & Outdoors`, `Creative & Marketing`, `Fashion & Tailoring`), which
takes the directory to 17 categories / 38 providers / 60 listings. The synthetic
listings stay, so category coverage and filters still have depth.

Photography started as the client's own uploads — see `docs/assets.md`. Fifteen
uploads were cropped and re-encoded locally; watermarked stock, promo flyers and
phone screenshots are excluded. Ratings, prices and contact details for the real
businesses remain synthetic, because the export's live values and real phone
numbers must not be republished in a demo.

The brief asks for Pexels/Unsplash-style free stock rather than the client's own
files, so `tools/fetch-stock.mjs` (`npm run fetch:stock`) searches Openverse
(StockSnap, Rawpixel, Flickr public domain), scores candidates on resolution,
aspect ratio and title/keyword match per slot, and writes full attribution to
`docs/assets-stock.json`. **Fourteen of the fifteen photos are now CC0 stock**;
`phone-repairs.jpg` keeps the client upload because Openverse has no landscape
CC0 match for it. Early runs looked blocked (401/429) but the real causes were a
too-large `page_size` (the anonymous cap is 20) and a Cloudflare managed
challenge on request bursts — the script now paces at 1.2 s, backs off on 429,
does not retry 4xx, takes `--only=<slots>` for one-off refetches, and merges the
manifest instead of replacing it. `tools/prepare-photos.ps1` still restores the
client's own photography in one command.

### D-024 — The console is a standard SaaS shell, the public site is editorial

**Problem.** The account and admin pages reused the marketing look: serif
headings, floating cards and a wide open layout. Reviewers read that as "a
website with a dashboard bolted on" and asked for a standard SaaS console.

**Decision.** The split is now typographic and structural, applied through one
shared shell so every console page inherits it:

- inside `.dash`, headings, card titles and stat figures use `--font-ui`; the
  public site keeps `--font-display` (serif),
- the sidebar is a single sticky bordered panel with the user block as its
  header, a filled active nav pill, and a horizontal tab strip under 900 px,
- cards share a 12 px radius and one shadow ramp.

**Cost.** `account.css` ends with one "standard SaaS dashboard polish" block
rather than scattered per-page overrides; the public CSS is untouched.

### D-025 — The sticky header needs a non-boxing wrapper

**Problem.** `.site-header` had `position: sticky; top: 0` from the first build,
but it still scrolled away. Reviewers reported it as "the header isn't sticky".

**Decision.** `mountChrome()` renders the header into `<div id="app-header">`.
A sticky element can only travel *inside its containing block*, and that wrapper
was exactly as tall as the header — so the header was pinned in place and left
the viewport with the wrapper. `#app-header { display: contents; }` removes the
wrapper's box, leaving `<body>` (full document height) as the containing block.

**Verified.** `?probe=1&scroll=<px>` reports `.site-header y=0` at scroll offsets
400/900/2000 across `/`, `/browse`, `/listing/:slug` and `/account`, at both
1280 px and narrow widths, with 0 console errors. The probe now also reports the
scrolled state (`stuck=`, border colour) and `&anchor=<selector>` clearance: at
1280 px the scrolled header carries `is-stuck`, the border resolves to `--line`,
and `&anchor=%23main` lands at `y=68` under a 69 px header. All fifteen routes
were swept at scroll 600 and every one returned `y=0`, `stuck=true`, 0 errors.
`?probe=1&audit=1` prints the ancestor overflow chain if this ever regresses.
`body` also moved from `overflow-x: hidden` to `overflow-x: clip`, since `hidden`
makes `<body>` a scroll container — the same class of trap — and `html` gained
`scroll-padding-top` so anchors clear the now-genuinely-sticky header.

**Harness note.** `is-stuck` rides on the `scroll` event, and Chrome's
`--dump-dom --virtual-time-budget` harness dispatches *no* scroll events on a
page that never paints (measured: `scrolls=0` while `scrollY=600`). The probe
waits for `load`, scrolls, then replays one `scroll` event only when none
arrived, and reports `forced=true` so a synthetic pass is never mistaken for a
real one. Pages that do paint — anything with an entrance animation — reported
`forced=false`.

**Cost.** `docs/assets.md` now distinguishes client-owned photography from stock
that could not be licensed, and `tools/prepare-photos.ps1` reproduces every file.

### D-020 — A stale demo store heals itself instead of locking people out

**Problem.** Sign-in appeared broken after the demo password changed from
`demo1234` to `ZumahDemo123!`. The seed was correct, but any browser that had
already stored the old payload kept the old password, and `migrate()` only
upgraded *missing collections* — so the advertised credentials failed for ever.

**Decision.** Two layers of repair, neither of which can touch a user-created
account:

1. `store.migrate()` rewrites the password on the three seeded user ids
   (`user_admin`, `user_customer`, `user_provider`) whenever it differs from
   `DEMO_PASSWORD`.
2. `auth.signIn()` accepts the advertised password for those ids even if the
   stored value is stale, and repairs the record as a side effect.

Seed *content* is merged on the same pass (`mergeSeedContent`): new listings,
providers, categories and reviews are appended by id, seeded listings gain
photography, coordinates, FAQs and offers, missing admin settings groups get
defaults, and every derived count is recomputed. A user-created listing survives
untouched — `tools/smoke-features.mjs` asserts exactly that.

### D-021 — The map is an honest demo, with a documented adapter seam

`app/assets/js/map.js` draws Ghana as an SVG outline with Lake Volta, area labels
and listing markers. Everything is local: pan, zoom, reset, clustering by area,
marker ⇄ result synchronisation, a radius ring and pin-picking in the wizard.
The caption says **"Demo map — not for navigation"**, coordinates are sample
values held in `app/assets/js/geo.js`, and no location permission is requested.

`mapAdapter` is the single seam a production build replaces: the rest of the app
only knows "here are markers, here is a centre, here is a radius". Radius
filtering is a real Haversine calculation over those sample coordinates, and the
`nearby` sort plus the listing page's "within 40 km" list use the same function.

### D-022 — The help assistant is deterministic, local and labelled as such

The widget answers from the dataset (categories, listings, plans, contact
settings, help pages) using ordered intent rules. It never calls a model, never
transmits a transcript, and its header reads "Demo help assistant — automated
sample responses". Links in answers are real routes; escalation creates a demo
support ticket in `supportTickets`, which the admin console already reads. The
transcript lives in `localStorage` with a visible "Clear conversation" control.
Admins can switch the widget off, edit the opening message, hide it on small
screens and change the demo escalation address, so the control is not decorative.

### D-023 — Motion is entrance-only and never load-bearing

Hero tiles drift and rise in, sections reveal on scroll, counters tick once, and
the map pins transition — all with `prefers-reduced-motion: reduce` honoured and
no animation that delays content. Two implementation notes worth keeping:

- **No `decoding="async"` on the hero images.** Combined with headless virtual
  time it left the tiles blank in screenshots; the attribute bought nothing at
  these sizes.
- **`[data-reveal]` starts hidden only under `no-preference`**, so a machine that
  cannot run IntersectionObserver still shows every card.

