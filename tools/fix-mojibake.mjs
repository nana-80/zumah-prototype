/* ==========================================================================
   Zumah — repair double-encoded UTF-8 ("mojibake") in text files.

   Some files were written by a tool that decoded UTF-8 bytes as Windows-1252,
   so a real em dash (E2 80 94) ended up stored as the three characters
   â € ”. This script rewrites those sequences back to the intended glyphs.

   usage: node tools/fix-mojibake.mjs            (dry run, prints findings)
          node tools/fix-mojibake.mjs --write    (applies the repair)
   ========================================================================== */

import { readFileSync, writeFileSync } from 'node:fs';
import { readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOTS = ['app', 'docs', 'tools', 'README.md'];
const EXTENSIONS = new Set(['.js', '.mjs', '.css', '.html', '.md', '.json', '.ps1']);
const WRITE = process.argv.includes('--write');

/* Longer sequences first: 'â€' on its own is the tail of several others. */
const PAIRS = [
  ['\u00e2\u20ac\u201d', '\u2014'], // â€” -> —
  ['\u00e2\u20ac\u201c', '\u2013'], // â€“ -> –
  ['\u00e2\u20ac\u2122', '\u2019'], // â€™ -> ’
  ['\u00e2\u20ac\u0153', '\u201c'], // â€œ -> “
  ['\u00e2\u20ac\u00a6', '\u2026'], // â€¦ -> …
  ['\u00e2\u20ac\u00b9', '\u2039'], // â€¹ -> ‹
  ['\u00e2\u20ac\u00ba', '\u203a'], // â€º -> ›
  ['\u00e2\u20ac\u2018', '\u2018'], // â€˜ -> ‘
  ['\u00e2\u20ac', '\u201d'], // â€   -> ”
  ['\u00e2\u2020\u2019', '\u2192'], // â†’ -> →
  ['\u00e2\u20ac\u00a2', '\u2022'], // â€¢ -> •
  ['\u00c2\u00b7', '\u00b7'], // Â·   -> ·
  ['\u00c2\u00a0', '\u00a0'], // Â    -> nbsp
  ['\u00c3\u00a9', '\u00e9'], // Ã©   -> é
  ['\u00c3\u00a0', '\u00e0'], // Ã    -> à
  ['\u00e2\u20ac\u2039', ' '], // thin space artefact
  /* Box-drawing and maths glyphs that WordPress exports mangle the same way. */
  ['\u00e2\u201d\u0153', '\u251c'], // â”œ -> ├
  ['\u00e2\u201d\u20ac', '\u2500'], // â”€ -> ─
  ['\u00e2\u201d\u201a', '\u2502'], // â”‚ -> │
  ['\u00e2\u201d\u201d', '\u2514'], // â”” -> └
  ['\u00e2\u2030\u00a5', '\u2265'], // â‰¥ -> ≥
  ['\u00e2\u2030\u00a4', '\u2264'], // â‰¤ -> ≤
  ['\u00e2\u20ac\u00a6', '\u2026'], // â€¦ -> …
  ['\u00c2\u00b0', '\u00b0'], // Â° -> °
  ['\u00c3\u2014', '\u00d7'], // Ã— -> ×
  ['\u00e2\u201a\u00b5', '\u20b5'], // â‚µ -> ₵ (Ghana cedi)
  ['\u00d5', ''] // stray artifact
];

function walk(dir, out = []) {
  let entries = [];
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (entry === 'node_modules' || entry === 'reference' || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    const info = statSync(full);
    if (info.isDirectory()) walk(full, out);
    else if (EXTENSIONS.has(extname(entry))) out.push(full);
  }
  return out;
}

const files = ROOTS.flatMap((root) => {
  const full = join(process.cwd(), root);
  try {
    return statSync(full).isDirectory() ? walk(root) : [root];
  } catch {
    return [];
  }
}).filter((file) => !file.endsWith('fix-mojibake.mjs'));
let touched = 0;
let hits = 0;

for (const file of files) {
  let text = readFileSync(file, 'utf8');
  const original = text;
  let count = 0;
  /* Report true UTF-8 text that only *looks* broken before rewriting it. */
  for (const [bad, good] of PAIRS) {
    if (!text.includes(bad)) continue;
    count += text.split(bad).length - 1;
    text = text.split(bad).join(good);
  }
  if (!count) continue;
  hits += count;
  touched += 1;
  console.log(`${WRITE ? 'fixed' : 'found'} ${file}: ${count}`);
  if (WRITE) writeFileSync(file, text, 'utf8');
  else if (original === text) console.log('  (no change)');
}

console.log(
  `${WRITE ? 'rewrote' : 'would rewrite'} ${hits} sequence(s) in ${touched} file(s) of ${files.length} scanned`
);
if (!WRITE) console.log('re-run with --write to apply');
