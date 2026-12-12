/* ==========================================================================
   Zumah — deterministic artwork generator
   Produces a tasteful inline SVG "photo" for any key, so cards never depend
   on a network request and every seeded record looks identical on every load.
   When real photography is present (listing.images[0]) callers use that instead.
   ========================================================================== */

import { hashString, makeRng } from './util.js';

const PALETTES = [
  ['#12352c', '#1f6f5c', '#c9a24a'],
  ['#101d19', '#2b5d4e', '#e4efe9'],
  ['#243b34', '#4a7f6b', '#f6eeda'],
  ['#1b2a3a', '#2f5f86', '#cdd9e2'],
  ['#3a2130', '#8d3f5b', '#f4e6ec'],
  ['#2a2418', '#7a5c14', '#f6eeda'],
  ['#12211d', '#3f6f5c', '#b9c8b0'],
  ['#26211b', '#6f5546', '#e8ded1'],
];

const SHAPES = ['rings', 'arcs', 'tiles', 'wave'];

/**
 * Build an SVG data URI.
 * @param {string} key      Stable identity (listing id, provider id, …)
 * @param {object} [options]
 * @param {number} [options.width]
 * @param {number} [options.height]
 * @param {'landscape'|'square'} [options.ratio]
 */
export function artworkFor(key, options = {}) {
  const rng = makeRng(hashString(String(key)));
  const palette = PALETTES[Math.floor(rng() * PALETTES.length) % PALETTES.length];
  const shape = SHAPES[Math.floor(rng() * SHAPES.length) % SHAPES.length];
  const width = options.width ?? 960;
  const height = options.height ?? Math.round(width * 0.66);
  const [deep, mid, accent] = palette;

  const body = buildShape(shape, rng, width, height, mid, accent);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img">
<defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="${deep}"/><stop offset="1" stop-color="${mid}"/>
</linearGradient>
<linearGradient id="v" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#ffffff" stop-opacity=".16"/>
<stop offset=".55" stop-color="#ffffff" stop-opacity="0"/>
<stop offset="1" stop-color="#000000" stop-opacity=".22"/>
</linearGradient>
</defs>
<rect width="${width}" height="${height}" fill="url(#g)"/>
${body}
<rect width="${width}" height="${height}" fill="url(#v)"/>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildShape(shape, rng, width, height, mid, accent) {
  const cx = width * (0.25 + rng() * 0.5);
  const cy = height * (0.3 + rng() * 0.4);
  const parts = [];

  if (shape === 'rings') {
    for (let i = 0; i < 5; i += 1) {
      const r = (Math.min(width, height) / 2) * (0.28 + i * 0.19) * (0.8 + rng() * 0.4);
      parts.push(
        `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="none" stroke="${accent}" stroke-opacity="${(0.5 - i * 0.07).toFixed(2)}" stroke-width="${(2 + rng() * 3).toFixed(1)}"/>`
      );
    }
  } else if (shape === 'arcs') {
    for (let i = 0; i < 6; i += 1) {
      const offset = i * (height * 0.11);
      parts.push(
        `<path d="M ${-width * 0.1} ${height * 0.9 - offset} Q ${cx} ${height * 0.35 - offset} ${width * 1.1} ${height * 0.95 - offset}" fill="none" stroke="${accent}" stroke-opacity="${(0.42 - i * 0.05).toFixed(2)}" stroke-width="${(2 + rng() * 4).toFixed(1)}"/>`
      );
    }
  } else if (shape === 'tiles') {
    const size = Math.max(38, Math.round(width / 14));
    const cols = Math.ceil(width / size);
    const rows = Math.ceil(height / size);
    for (let x = 0; x < cols; x += 1) {
      for (let y = 0; y < rows; y += 1) {
        if (rng() > 0.62) continue;
        const pad = size * 0.18;
        parts.push(
          `<rect x="${(x * size + pad).toFixed(1)}" y="${(y * size + pad).toFixed(1)}" width="${(size - pad * 2).toFixed(1)}" height="${(size - pad * 2).toFixed(1)}" rx="${(size * 0.12).toFixed(1)}" fill="${accent}" fill-opacity="${(0.1 + rng() * 0.22).toFixed(2)}"/>`
        );
      }
    }
  } else {
    const steps = 5;
    for (let i = 0; i < steps; i += 1) {
      const y = height * (0.2 + i * 0.15);
      const amp = height * (0.06 + rng() * 0.08);
      parts.push(
        `<path d="M 0 ${y.toFixed(1)} C ${(width * 0.3).toFixed(1)} ${(y - amp).toFixed(1)} ${(width * 0.7).toFixed(1)} ${(y + amp).toFixed(1)} ${width} ${y.toFixed(1)}" fill="none" stroke="${accent}" stroke-opacity="${(0.36 - i * 0.05).toFixed(2)}" stroke-width="${(2 + rng() * 3).toFixed(1)}"/>`
      );
    }
  }

  /* A soft accent bloom keeps flat SVGs from looking like missing images. */
  parts.push(
    `<circle cx="${(width * 0.82).toFixed(1)}" cy="${(height * 0.2).toFixed(1)}" r="${(Math.min(width, height) * 0.32).toFixed(1)}" fill="${accent}" fill-opacity="0.14"/>`
  );
  return parts.join('\n');
}

/** Resolve the best available image for a record. */
export function imageFor(record, fallbackKey = 'zumah') {
  const first = record && Array.isArray(record.images) ? record.images[0] : null;
  if (first) return first;
  return artworkFor((record && record.id) || fallbackKey);
}
