# Source audit

The archive index independently confirms Directorist dashboard templates for
My listings (`tab-my-listings.php`), profile (`tab-profile.php`), favourites
(`tab-fav-listings.php`), preferences (`tab-preferences.php`) and FormGent
(`tab-formgent.php`). Their prototype counterparts are `#/account/listings`,
`#/account/profile`, `#/account/saved`, `#/account/preferences` and
`#/account/enquiries`. The settings panel class is present in the archive.
These files establish available source features. Site-specific tab visibility,
ordering, labels, FormGent mappings and individual settings still require
comparison with the exported configuration.

What was in the export, what is worth keeping, and what was deliberately left
behind. Every number here was measured from the extracted archive, not
estimated.

## 1. The archive

| Property | Value |
| --- | --- |
| File | `zumah.net__2026-12-08T18_39_54+0000.zip` |
| Size | 383 MB |
| Captured | 2026-12-08 18:39:54 UTC (`timestamp: 1796755194` in `meta.json`) |
| Extracted | 28,821 files, 687 MB on disk |
| Layout | `files/` (document root), `meta.json`, `sqldump.sql` |
| Document root | `/var/www/vhosts/zumah.net/httpdocs` |
| DB table prefix | `XSijDAc7_` (custom, not `wp_`) |
| Credentials in `meta.json` | `login: null`, `password: null` — already stripped |

Extraction went to `reference/zumah-backup/` with a plain
`ZipFile.ExtractToDirectory` (97.6 s, exit 0, no errors). That directory is
git-ignored and is **never** served, executed or imported:

- no PHP was run;
- `sqldump.sql` was inspected as text only, never restored;
- the dev server root is `app/`, so `reference/` is not reachable over HTTP.

## 2. Stack inventory

**WordPress core** — present in full under `files/wp-includes/`, including the
new `php-ai-client` and `sodium_compat` libraries.

**Plugins (16):**

`addonskit-for-elementor`, `all-in-one-seo-pack`, `child-theme-configurator`,
`classified-listing`, `directorist`, `elementor`, `formgent`,
`google-analytics-for-wordpress`, `google-site-kit`, `one-click-demo-import`,
`onelisting-toolkit`, `themes-artist-demo-importer`, `updraftplus`,
`wp-dark-mode`, `wpforms-lite`, `wpwax-demo-importer`.

**Themes (6):** `blockstrap`, `classified-ads-listings`, `ipsum`,
`localdirectory`, `localdirectory-child` (active), `onelisting`.

**Versions read from `readme.txt`:** Directorist **8.7.1**, Elementor
**4.0.6**.

**Directory engine:** Directorist, using its `at_biz_dir` listing post type.
The SQL dump contains 24 `INSERT` statements and 41 references to
`at_biz_dir`.

## 3. What the site actually is

A Directorist services directory built on the `localdirectory` parent theme
with a `localdirectory-child` child theme, page-composed with Elementor, SEO'd
with All in One SEO Pack, tracked with GA4 + Site Kit, and themed with a dark
mode plugin.

The child theme is where the real customisation lives:

- `assets/fontawesome/` — a complete, self-hosted Font Awesome Free 6.5.1
  bundle (CSS + woff2 + ttf). **Reused** (see `docs/assets.md`).
- Brand mark in `uploads/2025/10/` — `Z-logo.jpg`, its WordPress resizes, and
  the `cropped-Z-logo-*` site-icon crops. **Reused**.
- Demo-import leftovers: `themes-artist-demo-importer`,
  `wpwax-demo-importer`, `one-click-demo-import`, plus the unused `ipsum`,
  `onelisting`, `blockstrap` and `classified-ads-listings` themes.

## 4. Media inventory

`files/wp-content/uploads/` holds **1,063 files / 80.6 MB**. That is mostly
WordPress-generated thumbnails of a much smaller number of originals:
listing photos, provider avatars, a brand slider, and Elementor hero/CTA
artwork fetched from the theme demo host.

None of it ships with the prototype. Reasons are recorded per item in
`docs/assets.md`; the short version is licensing (other people's photos and
other companies' logos) and honesty (they would illustrate seeded fake
providers).

## 5. Defects and gaps found in the source

These are the things the rebuild deliberately fixes, each logged in
`docs/decisions.md`.

| # | Finding | Where | Response |
| --- | --- | --- | --- |
| 1 | Related listings still say **"Similar Properties"** on a services site — a property template was reused | Listing detail template | Relabelled "Similar services" (D-005) |
| 2 | **Report** is a `tel:` link to the site's own phone number | Listing detail | Replaced with a real report flow (D-006) |
| 3 | Locations are a **flat** taxonomy: cities and regions sit at the same level, so "everything in Greater Accra" is unanswerable | Directorist taxonomy config | Two-level region → area model (D-007) |
| 4 | One WordPress user type; nothing distinguishes a customer from a provider | Users / roles | `role` + `providerId` in the data model (D-008) |
| 5 | Demo-importer plugins and four unused themes still installed | Plugins / themes | Not carried over |
| 6 | Analytics, tag-manager and SEO plugins wired into every page | Plugins | Not carried over; the prototype makes zero network calls |
| 7 | Dark-mode plugin, Elementor page builder, forms plugin | Plugins | Not carried over — replaced by plain CSS and native forms |
| 8 | No visible map configuration or geo data in the export | Theme options | Deferred to M7, and it will not be Google Maps by default |

## 6. Taken vs. left behind

**Taken (licence-safe, ships in `app/`):**

- Font Awesome Free 6.5.1 CSS + six font files.
- The four brand JPEGs, plus four PNG wordmarks derived from them.
- Taxonomy *structure* and category naming (rebuilt by hand, not copied data).
- Nothing else.

**Left behind:**

- All PHP, the SQL dump, WordPress core, plugins, unused themes.
- 1,063 upload files: listing photos, avatars, brand-slider trademarks, demo
  hero/CTA imagery, hosted video.
- Post, user and order records — the prototype seeds its own data instead.

## 7. Reproduction

```powershell
# 1. Extract (already done; idempotent)
Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::ExtractToDirectory(
  'zumah.net__2026-12-08T18_39_54+0000.zip',
  'reference/zumah-backup')

# 2. Verify the vendored icon set is intact
Get-ChildItem -Recurse reference/zumah-backup/files/wp-content/themes/localdirectory-child/assets/fontawesome

# 3. Serve only the app
python -m http.server 8000 --directory app
```
