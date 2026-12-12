/* ==========================================================================
   Zumah — fetch free-licensed stock photography
   Downloads CC0 photographs from Openverse (which indexes StockSnap and other
   free-stock providers) for the listing cards, hero mosaic and auth panel.
   Pexels' and Unsplash's search pages return 403/401 to automated clients, so
   this uses Openverse's open, key-free API and records full attribution.

   Usage: node tools/fetch-stock.mjs
          node tools/fetch-stock.mjs --only=hero-welding,phone-repairs
   Writes: app/assets/images/photos/<name>.jpg  +  docs/assets-stock.json
   ========================================================================== */

import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT_DIR = join(process.cwd(), 'app', 'assets', 'images', 'photos');
const MANIFEST_PATH = join(process.cwd(), 'docs', 'assets-stock.json');
mkdirSync(OUT_DIR, { recursive: true });

const SLOTS = [
  { out: 'gardening-service.jpg', query: 'gardener', keywords: ['garden', 'gardener', 'gardening', 'lawn', 'plant'], orientation: 'landscape' },
  { out: 'welding-service.jpg', query: 'welder', keywords: ['weld', 'welder', 'welding', 'metal', 'spark'], orientation: 'landscape' },
  { out: 'ac-repair.jpg', query: 'hvac technician', keywords: ['air condition', 'hvac', 'air-condition', 'technician', 'repair', 'vent'], orientation: 'landscape' },
  { out: 'seamstress-studio.jpg', query: 'seamstress sewing', keywords: ['sew', 'sewing', 'seamstress', 'tailor', 'fabric', 'dress'], orientation: 'landscape' },
  { out: 'cocktail-service.jpg', query: 'cocktail bartender', keywords: ['cocktail', 'bartender', 'drink', 'bar', 'mix'], orientation: 'landscape' },
  { out: 'event-drinks.jpg', query: 'catering buffet', keywords: ['catering', 'buffet', 'food', 'party', 'banquet', 'table'], orientation: 'landscape' },
  { out: 'agency-team.jpg', query: 'business team meeting', keywords: ['team', 'meeting', 'business', 'office', 'collaboration', 'people'], orientation: 'landscape' },
  { out: 'consultant-portrait.jpg', query: 'business professional portrait', keywords: ['business', 'professional', 'portrait', 'suit', 'man', 'woman'], orientation: 'landscape' },
  { out: 'chauffeur-car.jpg', query: 'car driver interior', keywords: ['driver', 'car', 'driving', 'steering', 'interior', 'vehicle'], orientation: 'landscape' },
  { out: 'phone-repairs.jpg', query: 'smartphone repair screen', keywords: ['phone', 'smartphone', 'repair', 'screen', 'technician', 'mobile'], orientation: 'landscape' },
  { out: 'school-furniture.jpg', query: 'school desk classroom', keywords: ['school', 'desk', 'classroom', 'furniture', 'education', 'chair'], orientation: 'landscape' },
  { out: 'hero-gardening.jpg', query: 'gardener', keywords: ['garden', 'gardener', 'gardening', 'lawn', 'plant', 'flower'], orientation: 'portrait' },
  { out: 'hero-welding.jpg', query: 'welding metal', keywords: ['weld', 'welder', 'welding', 'metal', 'spark', 'steel'], orientation: 'landscape' },
  { out: 'hero-ac-repair.jpg', query: 'hvac technician', keywords: ['hvac', 'technician', 'air condition', 'install', 'repair', 'vent'], orientation: 'landscape' },
  { out: 'auth-team.jpg', query: 'team meeting office', keywords: ['team', 'collaboration', 'meeting', 'business', 'office', 'people'], orientation: 'any' },
];

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

async function search(query, source) {
  /* Openverse rejects `page_size` above 20 for anonymous callers with a 401
     whose body reads "page_size may not exceed 20 for anonymous requests". */
  const params = new URLSearchParams({ q: query, license: 'cc0', page_size: '20' });
  if (source) params.set('source', source);
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(`https://api.openverse.org/v1/images/?${params}`, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
      });
      if (res.status === 429) {
        await new Promise((resolve) => setTimeout(resolve, 8000 * attempt));
        continue;
      }
      if (!res.ok) {
        const detail = (await res.text()).slice(0, 160).replace(/\s+/g, ' ');
        const error = new Error(`openverse ${res.status}: ${detail}`);
        /* 4xx is a bad request, not a bad network — retrying wastes minutes. */
        if (res.status < 500) error.permanent = true;
        throw error;
      }
      const data = await res.json();
      return data.results || [];
    } catch (error) {
      if (attempt === 3 || error.permanent) throw error;
      await new Promise((resolve) => setTimeout(resolve, 4000));
    }
  }
  return [];
}

function score(item, keywords, orientation) {
  const title = String(item.title || '').toLowerCase();
  const aspect = item.width && item.height ? item.width / item.height : 1;
  if (!item.width || item.width < 800) return -1;
  if (orientation === 'landscape' && (aspect < 1.15 || aspect > 2.3)) return -1;
  if (orientation === 'portrait' && (aspect < 0.55 || aspect > 1.05)) return -1;
  let total = Math.min(item.width / 200, 8);
  for (const kw of keywords) if (title.includes(kw)) total += 2;
  total += title.length < 90 ? 1 : 0;
  return total;
}

async function download(url, out) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`download ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(join(OUT_DIR, out), buf);
  return buf.length;
}

const manifest = [];
let filled = 0;
const skipped = [];

/* `--only=a,b` re-fetches just those slots; the manifest is merged, not
   replaced, so a partial run never drops attribution for the other files. */
const onlyArg = process.argv.find((arg) => arg.startsWith('--only='));
const only = onlyArg
  ? new Set(onlyArg.slice('--only='.length).split(',').map((name) => name.trim().replace(/\.jpg$/, '')))
  : null;
const slots = only ? SLOTS.filter((slot) => only.has(slot.out.replace(/\.jpg$/, ''))) : SLOTS;
if (!slots.length) throw new Error(`--only matched no slot: ${[...only].join(', ')}`);

let previous = [];
try {
  previous = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
} catch {
  previous = [];
}
/* Two slots must never end up with the same photograph. */
const usedSources = new Set(previous.map((entry) => entry.sourceUrl));

for (const slot of slots) {
  await new Promise((resolve) => setTimeout(resolve, 1200));
  let best = null;
  for (const source of ['stocksnap', '']) {
    let results;
    try {
      results = await search(slot.query, source);
    } catch (error) {
      console.warn(`search failed "${slot.query}" (${source || 'any'}): ${error.message}`);
      continue;
    }
    const scored = results
      .map((item) => ({ item, score: score(item, slot.keywords, slot.orientation) }))
      .filter((entry) => !usedSources.has(entry.item.foreign_landing_url))
      .filter((entry) => entry.score >= 2)
      .sort((a, b) => b.score - a.score);
    if (scored.length && (!best || scored[0].score > best.score)) {
      best = { ...scored[0], source };
    }
    if (best && best.score >= 6) break;
  }

  if (!best) {
    skipped.push(slot.out);
    console.log(`skip  ${slot.out} (no ${slot.orientation} match for "${slot.query}")`);
    continue;
  }

  try {
    const bytes = await download(best.item.url, slot.out);
    manifest.push({
      file: `app/assets/images/photos/${slot.out}`,
      title: best.item.title,
      creator: best.item.creator,
      license: best.item.license,
      licenseUrl: best.item.license_url,
      sourceUrl: best.item.foreign_landing_url,
      width: best.item.width,
      height: best.item.height,
      bytes,
      query: slot.query,
    });
    usedSources.add(best.item.sourceUrl);
    filled += 1;
    console.log(
      `ok    ${slot.out}  <- "${best.item.title}" (${best.item.width}x${best.item.height}, ${Math.round(bytes / 1024)} KB) ${best.item.creator}`
    );
  } catch (error) {
    skipped.push(slot.out);
    console.warn(`fail  ${slot.out}: ${error.message}`);
  }
}

const byFile = new Map(previous.map((entry) => [entry.file, entry]));
for (const entry of manifest) byFile.set(entry.file, entry);
writeFileSync(
  MANIFEST_PATH,
  `${JSON.stringify([...byFile.values()].sort((a, b) => a.file.localeCompare(b.file)), null, 2)}\n`
);
console.log(`\nfilled ${filled}/${slots.length}; skipped: ${skipped.join(', ') || 'none'}`);
if (skipped.length) console.log(`re-run just those with: node tools/fetch-stock.mjs --only=${skipped.map((file) => file.replace(/\.jpg$/, '')).join(',')}`);

