# Zumah — services directory prototype

A static, dependency-free rebuild of **zumah.net**, a Ghanaian services
directory originally built on WordPress + Directorist. The prototype keeps the
information architecture of the original and replaces the theme, the plugin
stack and the demo content with something that can be read, shipped and audited.

```powershell
npm start          # http://localhost:8000
npm test           # 22 core + 35 account + 44 feature assertions, no install required
```

Requires Node ≥ 18 for the tests and any static file server (Python 3 is fine)
for the app. There is nothing to build: `app/` is the deliverable.

## Demo accounts

Open `#/demo` (also linked from the account menu) and pick a role — the launcher
signs you in with one click and shows the credentials.

| Role | Email | Password |
|---|---|---|
| Customer | `customer@example.invalid` | `ZumahDemo123!` |
| Provider | `provider@example.invalid` | `ZumahDemo123!` |
| Admin | `admin@example.invalid` | `ZumahDemo123!` |

The seed stores the same accounts at `@zumah.example`; both spellings resolve to
the same record. A browser that still holds an older demo payload is repaired on
load, so the advertised password always works — see `docs/decisions.md` D-020.
Registration is open — it creates a customer, optionally with a provider profile
in the same step. **Sign-in is not security**: the password is compared in the
browser and the session is a local storage stamp. Production needs server-side
auth, hashing, HttpOnly cookies and CSRF protection.

## What is here

```
zumah-prototype/
├── app/                       # the prototype — this is what you ship
│   ├── index.html             # shell: header/footer slots, main outlet
│   └── assets/
│       ├── css/               # tokens → base → components → public → account → auth
│       ├── js/                # 27 ES modules, no dependencies
│       ├── icons/fontawesome/ # Font Awesome Free 6.5.1 + licence notice
│       └── images/
│           ├── brand/         # client logo + derived wordmarks
│           └── photos/        # client-owned photographs, prepared locally
├── docs/                      # audit, design, assets, decisions, acceptance, progress
├── tools/smoke.mjs            # seed + store invariants (22 checks)
├── tools/smoke-account.mjs    # auth, favourites, reviews, billing, lifecycle (35 checks)
├── tools/smoke-features.mjs   # geo, radius, map markers, assistant, migration (44 checks)
├── tools/prepare-photos.ps1   # crops/re-encodes the photographs from the export
├── tools/shot.ps1             # headless screenshot helper for QA
├── reference/                 # git-ignored original export (never served)
└── package.json               # type: module, start/test scripts
```

## Routes

Public: `#/` · `#/browse` · `#/categories` · `#/category/:slug` · `#/locations` ·
`#/location/:slug` · `#/listing/:slug` · `#/providers` · `#/provider/:slug` ·
`#/offers` · `#/pricing` · `#/request` · `#/help` · `#/page/:slug` · `#/contact` ·
`#/status`

Account: `#/demo` · `#/signin` · `#/register` · `#/account` and 18 tabs
(`#/account/listings`, `/saved`, `/compare`, `/enquiries`, `/requests`, `/quotes`,
`/bookings`, `/promotions`, `/billing`, `/analytics`, `/verification`, `/media`,
`/profile`, `/preferences`, `/notifications`, `/support`) · `#/account/wizard`

Admin (`#/admin/*`) is complete: 16 modules (`/listings`, `/reviews`, `/reports`, `/claims`, `/verification`, `/categories`, `/locations`, `/users`, `/media`, `/inbox`, `/monetization`, `/settings`, `/content`, `/analytics`, `/tools`) — see `docs/progress.md`.

Direct links, refresh, back/forward and an explicit 404 all work, because the
router compiles each pattern and the store re-renders on every committed write.

## How it works

**No backend.** The entire directory lives in `localStorage` under the key
`zumah:v1`. `seed.js` builds it from fixed tables plus a seeded PRNG, so the
same build always produces byte-identical data — no clock reads, no
`Math.random()`. `store.js` owns the schema version, migrations, a
corrupt-payload backup and a hard reset.

**No network.** Icons, fonts, images and styles are all local. The only external
link in shipped code is the `wa.me` URL built when a visitor reveals a
provider's contact details.

**No dead ends.** Anything not built yet is absent from the UI rather than
faked. `#/status` reports exactly which milestone each feature belongs to.

**Deterministic images, plus real photography.** Twenty-five of the listings are
the businesses that were actually on `zumah.net`, and twelve of them use
photographs from the client's own media library (prepared by
`tools/prepare-photos.ps1`). Every other record's image is an SVG derived from a
hash of its id (`artwork.js`) — stable across reloads, zero requests, no broken
images.

## Data

60 listings · 38 providers · 17 categories (68 subcategories) · 6 regions ·
19 areas · 180 reviews · 3 plans · 3 demo users, plus the seeded account
records the dashboards read: 6 enquiries, 5 service requests, 4 quotes,
4 bookings, 3 orders, a 4-entry ledger, 4 favourites, 2 compare entries,
8 notifications, 3 support tickets, 2 claims, 2 verification requests,
3 coupons, 1 promotion, 350 analytics events, 9 content pages, 7 custom fields
and 12 settings groups. Twenty-five of the listings are the client's real
directory businesses; the rest are clearly-labelled sample records so every
filter has depth.

Reset at any time:

```js
window.zumah.reset();   // restore the seed
window.zumah.inspect(); // read the current database
window.zumah.go('#/account'); // navigate from the console
```

## Documentation

Start with [`docs/progress.md`](docs/progress.md) for status, then
[`docs/decisions.md`](docs/decisions.md) for the reasoning behind the
non-obvious choices. [`docs/source-audit.md`](docs/source-audit.md) records what
the WordPress export contained and what was deliberately left behind;
[`docs/assets.md`](docs/assets.md) carries the licence and attribution record;
[`docs/acceptance.md`](docs/acceptance.md) is the sign-off checklist.

## Constraints honoured

- The original export in `reference/` is read-only evidence: never executed,
  never imported, never served, and git-ignored.
- No third-party photography, logos or fonts are redistributed.
- Every brand asset is the client's own file, and the derived wordmarks are
  documented pixel-for-pixel in `docs/assets.md`.

## Licence

Prototype code: client project, all rights reserved. Font Awesome Free is
redistributed under CC BY 4.0 / OFL 1.1 / MIT — see
`app/assets/icons/fontawesome/LICENSE-NOTICE.txt`.
