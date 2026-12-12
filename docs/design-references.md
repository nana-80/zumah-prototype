# Design references

What the UI is aiming at, and why it looks nothing like a stock directory theme.

## The brief, in one line

A services directory for Ghana that feels like a well-made local trade
directory — warm paper, deep ink, confident type — not a classifieds portal
with a green skin.

## Direction

**Editorial, not SaaS.** The type pairing does most of the work: a serif
display face (Iowan Old Style / Palatino / Georgia stack) for headings, and the
system UI face for everything else. That combination reads as a printed trade
directory rather than a dashboard, and it costs 0 KB because it is all local.

**Warm neutrals over pure white.** Paper is `#faf7f1`, raised surfaces
`#fffdf9`, sunken `#f2ede3`. Pure `#fff` on a 1440 px screen produces glare; the
warm base also lets the emerald read as ink rather than as a "success colour".

**One saturated colour.** Emerald `#1f6f5c` carries primary actions, verified
badges, category icons and active navigation. Sand `#c9a24a` is reserved for
ratings and small accents; berry `#8d3f5b` for "new" style flags. Nothing else
is allowed to be loud.

**Depth through borders, not shadows.** Surfaces are separated with
`1px solid var(--line)` and a very low-opacity shadow on hover. Cards lift 2 px
on hover with a 220 ms ease-out — enough to feel responsive, not enough to look
like a game.

**Sheen, not glass.** The primary button carries a 22 %-white top gradient
(`--sheen`). No backdrop blur on buttons, no frosted panels. The header does use
`backdrop-filter` because it sits over scrolling content, and that is the only
place.

## Tokens

Everything visual is a custom property in `app/assets/css/tokens.css` — colour,
spacing (`--s-1` … `--s-8`), radius, elevation, motion, type scale. Views never
hard-code a hex value except inside generated SVG artwork.

Type scale is fluid: `--fs-3xl: clamp(1.95rem, 1.4rem + 2.6vw, 3rem)`, so the
hero heading is 30 px on a phone and 48 px on a 1440 px screen without media
queries.

## Layout

- Container 1200 px, gutter `clamp(1rem, 0.6rem + 1.6vw, 2rem)`.
- Listing grid: `repeat(auto-fill, minmax(250px, 1fr))` — 1 column on mobile,
  3 across the browse results at 1440 px.
- Browse is `264px + 1fr`, collapsing to a single column under 960 px.
- Listing detail is `1fr + 340px`, with the contact card sticky under the header
  and un-stuck under 900 px.

## What was deliberately avoided

| Avoided | Why |
| --- | --- |
| Glassmorphism panels | Reads as a 2021 crypto dashboard; dates fast. |
| Purple/indigo gradients | The default "AI product" look; says nothing about local trades. |
| Stock hero of a smiling handyman | Every competitor has it, and we have no licence for one. |
| Icon-per-heading everywhere | Category icons earn their place; decorative icons are noise. |
| Dark mode toggle | The source had `wp-dark-mode` and it was unused in practice. One well-made light theme beats two half-made ones. |
| Carousels and auto-rotating heroes | Motion that steals the click. |

## Difference from the source theme

The WordPress site used the `localdirectory` Elementor theme: hero with stock
photography, a dark-mode plugin, animated counters and a Directorist listing
grid. The rebuild keeps the *information architecture* (categories, locations,
provider, price, rating) and replaces the presentation with the system above.
Nothing from the theme's demo imagery is reused.

## Accessibility choices

- Skip link to `#main` as the first tab stop.
- Every interactive element is a real `button` or `a`; the whole listing card is
  one link via a stretched `::after` on the title, so keyboard users get one tab
  stop per card instead of three.
- Focus ring `2px solid var(--emerald)` with 2 px offset on `:focus-visible`.
- The modal traps Tab, closes on Escape, restores body scroll and focuses the
  close button on open.
- `aria-live="polite"` on the toast region; `aria-current="page"` on the active
  nav link; `aria-pressed` on the grid/list toggle.
- All motion is disabled under `prefers-reduced-motion: reduce`.
- Contrast: ink `#12211d` on paper `#faf7f1` is ~15:1; emerald on paper ~5.1:1;
  muted `#5b6b64` on paper ~5.3:1. The one place that needed care was hero
  copy — the scrim gradient keeps cream text above 4.5:1 over the artwork.
