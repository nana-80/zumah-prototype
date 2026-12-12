import { presentationImages } from './photos.js';
/* ==========================================================================
   Zumah, persistence layer
   Single source of truth for the demo database (localStorage, versioned).
   Reads return deep clones so callers cannot mutate stored state by accident;
   writes are validated, versioned and broadcast.
   ========================================================================== */

import { buildSeed } from './seed.js';

export const STORAGE_KEY = 'zumah:v1';
export const BACKUP_KEY = 'zumah:v1:backup';
export const SESSION_KEY = 'zumah:v1:session';
export const SCHEMA_VERSION = 3;

/** Bumped whenever the seeded catalogue gains records worth merging in. */
const SEED_CONTENT_VERSION = 3;

const listeners = new Set();
let cache = null;

/* --- Safe clone ----------------------------------------------------------- */

function clone(value) {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(value);
    } catch {
      /* date/function edge cases fall through to a JSON copy */
    }
  }
  return JSON.parse(JSON.stringify(value));
}

/* --- Storage access (never throws) --------------------------------------- */

function readRaw(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (error) {
    console.warn('[zumah] localStorage unavailable', error);
    return null;
  }
}

function writeRaw(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return { ok: true };
  } catch (error) {
    const quota =
      error && (error.name === 'QuotaExceededError' || error.code === 22);
    console.warn('[zumah] write failed', error);
    return { ok: false, quota, error };
  }
}

/* --- Validation ----------------------------------------------------------- */

const REQUIRED_COLLECTIONS = [
  'categories',
  'locations',
  'providers',
  'listings',
  'reviews',
  'plans',
  'reports',
  'users',
  'pages',
  'fieldDefs',
  'favorites',
  'compare',
  'enquiries',
  'serviceRequests',
  'quotes',
  'bookings',
  'orders',
  'transactions',
  'subscriptions',
  'notifications',
  'analyticsEvents',
  'auditLog',
  'media',
  'newsletter',
];

/** A database is usable only if its shape matches what the app expects. */
export function isValidDatabase(db) {
  if (!db || typeof db !== 'object') return false;
  if (typeof db.version !== 'number') return false;
  if (!db.settings || typeof db.settings !== 'object') return false;
  return REQUIRED_COLLECTIONS.every((key) => Array.isArray(db[key]));
}

/** Older builds seeded a different demo password; repair it on load. */
const SEEDED_USER_IDS = ['user_admin', 'user_customer', 'user_provider'];
const DEMO_PASSWORD = 'ZumahDemo123!';

function healSeededCredentials(db) {
  if (!db || !Array.isArray(db.users)) return db;
  let changed = false;
  for (const id of SEEDED_USER_IDS) {
    const user = db.users.find((item) => item.id === id);
    if (user && user.password !== DEMO_PASSWORD) {
      user.password = DEMO_PASSWORD;
      changed = true;
    }
  }
  if (changed) {
    console.info('[zumah] repaired stale demo credentials in the stored payload');
  }
  return db;
}

/**
 * Merge catalogue records that this payload has never seen. An existing demo
 * store keeps everything the user created; new seed listings, providers,
 * categories and reviews are appended once, and seeded listings gain the
 * photography, coordinates, FAQs and offers that arrived with them.
 */
function mergeSeedContent(db) {
  if (!db || !Array.isArray(db.listings)) return db;
  const current = Number((db.meta && db.meta.seedVersion) || 0);
  if (current >= SEED_CONTENT_VERSION) return db;

  const baseline = buildSeed();
  const append = (name) => {
    if (!Array.isArray(db[name])) {
      db[name] = [];
    }
    const known = new Set(db[name].map((row) => row.id));
    for (const row of baseline[name]) {
      if (!known.has(row.id)) db[name].push(row);
    }
  };
  append('categories');
  append('providers');
  append('listings');
  append('reviews');

  const fresh = new Map(baseline.listings.map((listing) => [listing.id, listing]));
  for (const listing of db.listings) {
    if (!Array.isArray(listing.images)) listing.images = [];
    if (!Array.isArray(listing.faqs)) listing.faqs = [];
    if (!Array.isArray(listing.offers)) listing.offers = [];
    const seeded = fresh.get(listing.id);
    if (!seeded) continue;
    if (!listing.images.length && seeded.images.length) listing.images = seeded.images.slice();
    if (!listing.faqs.length && seeded.faqs.length) listing.faqs = seeded.faqs.slice();
    if (!listing.offers.length && seeded.offers.length) listing.offers = seeded.offers.slice();
    if (typeof listing.lat !== 'number' || typeof listing.lng !== 'number') {
      listing.lat = seeded.lat;
      listing.lng = seeded.lng;
    }
  }

  /* Counts are derived, never stored independently of the records. */
  for (const category of db.categories) {
    category.listingCount = db.listings.filter(
      (listing) => listing.categoryId === category.id && listing.status === 'published'
    ).length;
    category.providerCount = new Set(
      db.providers
        .filter((provider) => (provider.categoryIds || []).includes(category.id))
        .map((provider) => provider.id)
    ).size;
  }
  for (const location of db.locations) {
    location.total = db.listings.filter(
      (listing) =>
        listing.status === 'published' &&
        (listing.locationId === location.id || listing.regionId === location.id)
    ).length;
  }
  for (const provider of db.providers) {
    provider.listingIds = db.listings
      .filter((listing) => listing.providerId === provider.id)
      .map((listing) => listing.id);
    provider.listingCount = provider.listingIds.length;
  }

  db.meta = { ...(db.meta || {}), seedVersion: SEED_CONTENT_VERSION };
  /* New admin settings groups arrive with defaults instead of vanishing. */
  const adminDefaults = (baseline.settings && baseline.settings.admin) || {};
  if (db.settings && db.settings.admin) {
    for (const key of Object.keys(adminDefaults)) {
      if (!(key in db.settings.admin)) {
        db.settings.admin[key] = adminDefaults[key];
      }
    }
  }
  console.info(
    `[zumah] merged catalogue content up to seed v${SEED_CONTENT_VERSION} (${db.listings.length} listings)`
  );
  return db;
}

/** Upgrade an older payload. Returns null when it is unrecoverable. */
function migrate(db) {
  if (!db || typeof db !== 'object') return null;
  if (typeof db.version !== 'number') return null;
  if (db.version > SCHEMA_VERSION) {
    console.warn(
      `[zumah] stored schema v${db.version} is newer than this build (v${SCHEMA_VERSION}); re-seeding.`
    );
    return null;
  }

  let next = healSeededCredentials(db);
  const previousVersion = db.version;

  if (next.version < SCHEMA_VERSION) {
    /* Forward migration: add anything the older payload has never had, but
       never overwrite data the user already owns. */
    const baseline = buildSeed();
    for (const key of Object.keys(baseline)) {
      if (key === 'version' || key === 'meta') continue;
      if (key === 'settings') {
        const current = next.settings && typeof next.settings === 'object' ? next.settings : {};
        next.settings = { ...baseline.settings, ...current };
        if (!current.admin) next.settings.admin = baseline.settings.admin;
        continue;
      }
      if (next[key] === undefined) next[key] = baseline[key];
    }
    next.version = SCHEMA_VERSION;
    console.info(
      `[zumah] migrated stored payload from v${previousVersion} to v${SCHEMA_VERSION}`
    );
  }

  next = mergeSeedContent(next);
  const appearance = next.settings?.admin?.appearance;
  if (String(appearance?.brandColor).toLowerCase() === '#1f6f5c') appearance.brandColor = '#1D1A4E';

  return isValidDatabase(next) ? next : null;
}

/* --- Boot ----------------------------------------------------------------- */

/**
 * Load the database, seeding on first run or on corrupt/newer payloads.
 * Returns { db, source } where source is 'stored' | 'seed' | 'reseed'.
 */
export function init() {
  const raw = readRaw(STORAGE_KEY);
  if (raw) {
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      console.warn('[zumah] stored payload is not valid JSON', error);
    }
    const migrated = migrate(parsed);
    if (migrated) {
      cache = migrated;
      return { db: clone(cache), source: 'stored' };
    }
    /* Keep the unusable payload for post-mortem before overwriting. */
    writeRaw(BACKUP_KEY, raw);
  }

  const seeded = buildSeed();
  cache = seeded;
  const result = writeRaw(STORAGE_KEY, JSON.stringify(seeded));
  if (!result.ok) {
    console.warn('[zumah] seed could not be persisted; running in memory only');
  }
  return { db: clone(cache), source: raw ? 'reseed' : 'seed' };
}

/* --- Reads ---------------------------------------------------------------- */

export function get() {
  if (!cache) init();
  const db = clone(cache);
  for (const listing of db.listings) listing.images = presentationImages(listing);
  const scores = (rows) => ({
    reviewCount: rows.length,
    rating: rows.length ? Math.round(rows.reduce((sum, row) => sum + (Number(row.rating) || 0), 0) / rows.length * 10) / 10 : 0,
  });
  const published = db.reviews.filter((row) => row.status === 'published');
  for (const listing of db.listings) Object.assign(listing, scores(published.filter((row) => row.listingId === listing.id)));
  for (const provider of db.providers) Object.assign(provider, scores(published.filter((row) => row.providerId === provider.id)));
  return db;
}

export function getCollection(name) {
  const db = get();
  return Array.isArray(db[name]) ? db[name] : [];
}

export function find(collection, id) {
  return getCollection(collection).find((item) => item.id === id) || null;
}

export function findBySlug(collection, slug) {
  return getCollection(collection).find((item) => item.slug === slug) || null;
}

/* --- Writes --------------------------------------------------------------- */

/**
 * Apply a mutation. The callback receives a mutable draft and may return a
 * replacement database. Listeners fire only when the commit succeeded.
 * Returns { ok, reason?, db? }, never throws.
 */
export function update(mutator, meta = {}) {
  const draft = get();
  const next = mutator(draft) || draft;
  if (!isValidDatabase(next)) {
    console.error('[zumah] refusing to commit an invalid database');
    return { ok: false, reason: 'invalid' };
  }
  next.version = SCHEMA_VERSION;
  const previous = (next.meta && next.meta.revision) || 0;
  next.meta = {
    ...(next.meta || {}),
    updatedAt: new Date().toISOString(),
    revision: previous + 1,
  };

  const result = writeRaw(STORAGE_KEY, JSON.stringify(next));
  if (!result.ok) {
    return {
      ok: false,
      reason: result.quota ? 'quota' : 'write',
      error: result.error,
    };
  }
  cache = next;
  emit({ ...meta, db: clone(next) });
  return { ok: true, db: clone(next) };
}

/** Replace the whole database (used by import and reset). */
export function replace(nextDb, meta = {}) {
  return update((draft) => Object.assign(draft, nextDb), meta);
}

/** Restore the deterministic seed. */
export function reset() {
  const seeded = buildSeed();
  return update((draft) => Object.assign(draft, seeded), {
    type: 'reset',
    message: 'Demo data restored',
  });
}

/* --- Events --------------------------------------------------------------- */

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit(detail) {
  for (const listener of listeners) {
    try {
      listener(detail);
    } catch (error) {
      console.error('[zumah] store listener failed', error);
    }
  }
  window.dispatchEvent(new CustomEvent('zumah:store', { detail }));
}

/* --- Portability ---------------------------------------------------------- */

export function exportJson() {
  return JSON.stringify(get(), null, 2);
}

export function importJson(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'parse' };
  }
  const migrated = migrate(parsed);
  if (!migrated) return { ok: false, reason: 'shape' };
  return update((draft) => Object.assign(draft, migrated), {
    type: 'import',
    message: 'Backup imported',
  });
}

export function stats() {
  const db = get();
  const bytes = (readRaw(STORAGE_KEY) || '').length;
  return {
    version: db.version,
    revision: (db.meta && db.meta.revision) || 0,
    updatedAt: db.meta && db.meta.updatedAt,
    seededAt: db.meta && db.meta.seededAt,
    listings: db.listings.length,
    providers: db.providers.length,
    categories: db.categories.length,
    reviews: db.reviews.length,
    bytes,
  };
}

