# Directory imagery, 12 December 2026

The current catalogue manifest is [listing-photos.json](listing-photos.json). All 60 listings across 17 categories have local primary images. There are 51 generated WebP primaries and nine retained client photographs. The original client upload paths and dimensions remain in assets-photos.json. The new illustrations depict services, not actual provider identities or proof of work.

Generated service tiles are 400 by 400 pixels from six editorial image sheets. They favour fast card loads and can appear softer on large displays. The 1200-pixel-wide hero-installer.webp is a separate generation. The four other generated WebPs are plumber, designer, electrician and chef for authentication and supplemental galleries. Category tiles reuse a corresponding published listing. No runtime image service is used.

The raw seed keeps the original 12 image assignments for compatibility with historical checks. photos.js supplies presentation URLs to store reads, listing cards, gallery, preview and media. It recognises known seed IDs with empty arrays or the original primary. User images take priority. The artwork fallback remains for new records without images. The manifest lists additional illustrative gallery images separately so they do not become uploads.

## Original catalogue notes

/* ==========================================================================
   Zumah — assets record
   Every non-generated file that ships with the prototype, where it came from,
   and what its licence allows. Generated artwork is documented at the bottom.
   ========================================================================== */

## Brand assets — client owned

Derived from `zumah.net` uploads (`wp-content/uploads/2025/10/`). Client
property; no stock licence applies.

| File in `app/assets/images/brand/` | Origin | Notes |
| --- | --- | --- |
| `zumah-logo.jpg` | `Z-logo.jpg` (1070×1070, 70 KB) | Master square lockup, untouched byte copy. |
| `zumah-logo-large.jpg` | `Z-logo-1024x1024.jpg` | WordPress-resized copy of the master. |
| `zumah-mark-32.jpg` | `cropped-Z-logo-32x32.jpg` | The site icon WordPress actually served; used as `rel="icon"`. |
| `zumah-mark-180.jpg` | `cropped-Z-logo-180x180.jpg` | Apple touch icon. |
| `zumah-wordmark-ink.png` | generated from `zumah-logo.jpg` | 599×231, transparent, ink tint. |
| `zumah-wordmark-white.png` | generated from `zumah-logo.jpg` | 599×231, transparent, cream tint. |
| `zumah-wordmark-ink-compact.png` | generated from the above | 599×163, tagline cropped off, for the header. |
| `zumah-wordmark-white-compact.png` | generated from the above | 599×163, for dark surfaces. |

### Why the wordmark was extracted

The master is a **black square** with a white `ZUMAH.net` lockup and the
tagline *“…your total services platform…”* across the middle. Rendered at a
32 px header height it is an unreadable smudge, and the black tile sits badly
on the warm off-white surface used by the header.

The extraction is a straight alpha derivation from the client's own artwork:

1. Read the 1070×1070 JPEG into 32-bit ARGB.
2. Find rows containing bright pixels (luminance > 120), group them into
   bands, and keep the tallest band — that is the wordmark, excluding the
   faint background “Z” watermark (luminance ≈ 45).
3. Tight-crop that band to its bright pixel bounding box (plus 10 px bleed)
   → `x 236…814`, `y 455…665`, i.e. a 599×231 crop.
4. Set `alpha = clamp((luminance − 0.16) / 0.62)` and tint the RGB to either
   ink `#12211d` or cream `#f7f4ec`.
5. Save as PNG, then crop the top 70.5 % for the tagline-free compact pair.

No pixel was invented, no letterform was redrawn, and the original files are
still shipped untouched if the client prefers the square lockup.

**Extensions are honest:** the brand files that are JPEGs on disk keep the
`.jpg` extension and `image/jpeg` MIME type. Only the derived wordmarks are
real PNGs.

## Font Awesome Free 6.5.1 — vendored

Source: `wp-content/themes/localdirectory-child/assets/fontawesome/` inside the
site export. The bundle was already present on the client's server, so
vendoring it introduces no new licence obligation and no new network calls.

| File in `app/assets/icons/fontawesome/` | Size |
| --- | --- |
| `css/all.min.css` | 102.6 KB |
| `css/v4-shims.min.css` | 27.6 KB |
| `webfonts/fa-solid-900.woff2` | 156.5 KB |
| `webfonts/fa-solid-900.ttf` | 419.7 KB |
| `webfonts/fa-regular-400.woff2` | 25.5 KB |
| `webfonts/fa-regular-400.ttf` | 68.0 KB |
| `webfonts/fa-brands-400.woff2` | 117.4 KB |
| `webfonts/fa-brands-400.ttf` | 208.0 KB |

`all.min.css` references `../webfonts/…` with relative URLs, which resolves
correctly because `css/` and `webfonts/` are siblings in our tree. The `.ttf`
files are kept alongside the `.woff2` files so every `src:` fallback in the
stock CSS resolves instead of 404-ing.

Licences (as declared by Font Awesome):

- **Icons** — CC BY 4.0
- **Fonts** — SIL Open Font License 1.1
- **Code** — MIT

Attribution notice: `app/assets/icons/fontawesome/LICENSE-NOTICE.txt`.

No copy of `svg-with-js.*`, `fontawesome.css`, or the v4/v5 font-face shims was
taken; only `all.min.css`, the v4 icon-name shims and the six font files above.

## Photography — CC0 stock, attributed

The brief asks for **Pexels / Unsplash-style free-stock photography** with the
source and licence recorded. `tools/fetch-stock.mjs` (`npm run fetch:stock`)
implements that: it searches Openverse (which indexes StockSnap, Rawpixel and
Flickr's public-domain pool), scores candidates on resolution, aspect ratio and
title/keyword match, downloads the best one per slot and records title, creator,
licence and source URL in `docs/assets-stock.json`. Pexels' and Unsplash' search
endpoints block automated clients (403/401), so Openverse is the key-free route.

**Status: 14 of the 15 files in `photos/` are CC0 stock.** `phone-repairs.jpg`
still holds the client's own upload because Openverse returned no landscape CC0
match for "smartphone repair screen"; re-run it any time with
`node tools/fetch-stock.mjs --only=phone-repairs`.

### Attribution

Every file below is CC0 / public domain — attribution is not legally required,
but it is recorded because the brief asks for it.

| File | Title | Creator | Source |
| --- | --- | --- | --- |
| `hero-gardening.jpg` | Flowers Garden | Wanda Bowers | [stocksnap.io](https://stocksnap.io/photo/flowers-garden-TZFYQJ18EK) |
| `hero-welding.jpg` | Fire Flame | waqed walid | [stocksnap.io](https://stocksnap.io/photo/fire-flame-B1QW38H9VW) |
| `hero-ac-repair.jpg` | Apartment Technician HVAC-16 | waketechcc | [flickr.com](https://www.flickr.com/photos/42853072@N07/54600351249) |
| `auth-team.jpg` | Team Meeting | Startup Stock Photos | [stocksnap.io](https://stocksnap.io/photo/team-meeting-JBW2PXDOL6) |
| `gardening-service.jpg` | Rosie assists in construction | Wonderlane | [flickr.com](https://www.flickr.com/photos/71401718@N00/11087870864) |
| `welding-service.jpg` | Dark Night | Darius Anton | [stocksnap.io](https://stocksnap.io/photo/dark-night-MO2OUO1MD5) |
| `ac-repair.jpg` | Apartment Technician HVAC-14 | waketechcc | [flickr.com](https://www.flickr.com/photos/42853072@N07/54600154736) |
| `seamstress-studio.jpg` | Seamstress sewing fabric | (StockSnap via Rawpixel) | [rawpixel.com](https://www.rawpixel.com/image/5921283/photo-image-public-domain-hands-person) |
| `cocktail-service.jpg` | Bartender serving cocktails | (StockSnap via Rawpixel) | [rawpixel.com](https://www.rawpixel.com/image/5917705/image-public-domain-person-glass) |
| `event-drinks.jpg` | Food Catering | donterase | [stocksnap.io](https://stocksnap.io/photo/food-catering-GD3RFDBLXX) |
| `agency-team.jpg` | Team Meeting | Startup Stock Photos | [stocksnap.io](https://stocksnap.io/photo/team-meeting-VQXYE2ZEHC) |
| `consultant-portrait.jpg` | Business Woman | Direct Media | [stocksnap.io](https://stocksnap.io/photo/business-woman-FPQIEQBMPA) |
| `chauffeur-car.jpg` | Retro Car | Candace McDaniel | [stocksnap.io](https://stocksnap.io/photo/retro-car-NWAMHZBODR) |
| `school-furniture.jpg` | Student School | Tamarcus Brown | [stocksnap.io](https://stocksnap.io/photo/student-school-1KOT8HDPAX) |

### Notes for whoever runs the fetch next

- **`page_size` must be ≤ 20 for anonymous callers.** Asking for 24 returns
  `401 page_size may not exceed 20 for anonymous requests` — an easy misread as
  "the API blocked us".
- **Bursts trip a Cloudflare managed challenge.** The script paces requests at
  1.2 s, backs off on 429 and does not retry 4xx (a bad request stays bad).
- **`--only=a,b`** re-fetches just those slots and *merges* `assets-stock.json`
  instead of replacing it, so a partial run never loses attribution. Two slots
  can never receive the same photograph: landing URLs already used are excluded.
- **Quality is keyword-driven, so spot-check.** Titles like "Dark Night" or
  "Retro Car" are real welding and car-interior photographs, but Openverse's CC0
  pool is uneven — look at the rendered page after a run.

## Client-owned uploads (replaced, restorable)

Before the stock run, all fifteen files in `app/assets/images/photos/` were JPEGs
cropped from the **client's own `zumah.net` uploads** (`wp-content/uploads/`).
The table stays as the provenance record for the one file still in place, and
`tools/prepare-photos.ps1` re-creates all fifteen (centre/top crop to a 3:2 box,
bicubic resize, JPEG quality 82), so the client's photography can be restored
with one script if they prefer their own shots over stock.

| File | Source in the export | Use |
| --- | --- | --- |
| `hero-gardening.jpg` | `2026/06/IMG-20260617-WA0004.jpg` | Home hero mosaic |
| `hero-welding.jpg` | `2025/10/FB_IMG_17600298537945554.jpg` | Home hero mosaic |
| `hero-ac-repair.jpg` | `2026/06/images-23.jpeg` | Home hero mosaic |
| `auth-team.jpg` | `2026/04/IMG-20260423-WA0004.jpg` | Sign-in / register aside |
| `gardening-service.jpg` | `2026/06/IMG-20260617-WA0004.jpg` | Top Gardening Services listing |
| `welding-service.jpg` | `2025/10/FB_IMG_17600298537945554.jpg` | Atsu's Welding Services listing |
| `ac-repair.jpg` | `2026/06/images-23.jpeg` | Prince AC Repairs listing |
| `seamstress-studio.jpg` | `2026/06/IMG-20260605-WA7385.jpg` | SM Creative Stitch House listing |
| `cocktail-service.jpg` | `2025/10/Shirley-Temple-BeMond-2.jpg` | BeMond cocktail listing |
| `event-drinks.jpg` | `2026/04/Screenshot_20260323_193905.jpg` | Taco Marie catering listing |
| `agency-team.jpg` | `2026/04/IMG-20260423-WA0004.jpg` | Idea Vault Marketing listing |
| `consultant-portrait.jpg` | `2026/04/IMG-20260409-WA0000.jpg` | Ansah consulting listing |
| `chauffeur-car.jpg` | `2026/05/Screenshot_20260509_134621.jpg` | Be Happy Rentals listing |
| `phone-repairs.jpg` | `2026/11/IMG-20261130-WA0022.jpg` | King's Phones listings (still in use) |
| `school-furniture.jpg` | `2026/11/IMG-20261125-WA0009.jpg` | Vitalis furniture listing |

`docs/assets-photos.json` records the original source path, output size and byte
count for each of those client files.

### What was deliberately excluded

- **Watermarked stock.** One listing photo carries a Dreamstime watermark
  (`…indian-male-driver…`), so it is not shipped.
- **Business flyers and phone screenshots.** Around twenty uploads are promo
  graphics (`PowerMARK` banner, `Biggs Bite` flyer, shop screenshots). They are
  real listing imagery but would read as adverts inside a hero or a card grid,
  so those listings keep the generated artwork instead.
- **Unrelated stock.** Forest and lifestyle images that arrived in the media
  library are not attached to trade listings.

Stock sourcing covered the trades with no client photograph as well as the trades
whose client uploads were flyers or screenshots. All fourteen stock files are CC0
/public domain, so the prototype now shows photography rather than substitute
artwork. `docs/decisions.md` D-019 records the licensing reasoning, including why
watermarked uploads are still excluded.


## Generated artwork — no licence needed

`app/assets/js/artwork.js` builds an SVG data URI from a hash of the record id.
Palette, geometry (rings / arcs / tiles / wave) and accent bloom are all derived
from that hash, so:

- the same listing always gets the same image, on every device;
- nothing 404s, including offline;
- no `<img>` ever shows a broken-image icon.

It is a placeholder system, not a claim of photography. The moment a listing
has a real `images[0]`, `imageFor()` prefers the photograph. Every listing also
gets two artwork frames behind its photographs so the gallery and lightbox have
something to page through.

## Never copied from the export

| Item | Why not |
| --- | --- |
| User avatars and personal photos | Third-party individuals, no licence. |
| Business flyers carrying other companies' logos | Trademark-heavy promo graphics; excluded from the hero and card grid. |
| `bl_1.jpeg`, `bl_2.jpeg`, `bl_3.jpeg` brand-slider logos (Virgin, “New Echo”) | Other companies' trademarks. |
| `demo.themesartist.com` hero / CTA photography | Licensed to the theme demo, not to Zumah. |
| Hosted corporate video (MP4) | Remote hotlink, no rights. |
| Fonts other than Font Awesome | Not verified for licence. |
