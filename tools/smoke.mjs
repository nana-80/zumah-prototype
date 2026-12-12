/* ==========================================================================
   Zumah — seed + store smoke test
   Run with:  node tools/smoke.mjs
   No dependencies, no runner: it asserts the invariants the UI relies on.
   ========================================================================== */

import assert from 'node:assert/strict';

/* --- Minimal browser shims for the persistence layer ---------------------- */

const memory = new Map();
globalThis.window = {
  localStorage: {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => memory.set(key, String(value)),
    removeItem: (key) => memory.delete(key),
  },
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {},
};

const { buildSeed } = await import('../app/assets/js/seed.js');
const { filterListings, sortListings, similarListings, catalogueStats } =
  await import('../app/assets/js/query.js');
const store = await import('../app/assets/js/store.js');

const results = [];
function check(name, fn) {
  try {
    fn();
    results.push(['PASS', name]);
  } catch (error) {
    results.push(['FAIL', name, error.message]);
  }
}

/* --- Determinism ---------------------------------------------------------- */

check('buildSeed is deterministic', () => {
  assert.equal(JSON.stringify(buildSeed()), JSON.stringify(buildSeed()));
});

check('seed ignores the wall clock', () => {
  const before = JSON.stringify(buildSeed());
  const realNow = Date.now;
  Date.now = () => 0;
  const after = JSON.stringify(buildSeed());
  Date.now = realNow;
  assert.equal(before, after);
});

/* --- Shape ---------------------------------------------------------------- */

const db = buildSeed();
/** Documented seed size — every listing lives in exactly one category. */
const EXPECTED_LISTINGS = 60;

check('expected collection sizes', () => {
  assert.equal(db.settings.siteName, 'Zumah');
  assert.equal(db.categories.length, 17);
  assert.equal(db.providers.length, 38);
  assert.equal(db.listings.length, EXPECTED_LISTINGS);
  assert.ok(db.reviews.length >= 70, `reviews: ${db.reviews.length}`);
  assert.equal(db.plans.length, 3);
  assert.equal(db.users.length, 3);
});

check('every listing resolves its relations', () => {
  const categoryIds = new Set(db.categories.map((item) => item.id));
  const providerIds = new Set(db.providers.map((item) => item.id));
  const locationIds = new Set(db.locations.map((item) => item.id));

  for (const listing of db.listings) {
    assert.ok(categoryIds.has(listing.categoryId), `category ${listing.categoryId}`);
    assert.ok(providerIds.has(listing.providerId), `provider ${listing.providerId}`);
    assert.ok(locationIds.has(listing.locationId), `location ${listing.locationId}`);
    assert.ok(locationIds.has(listing.regionId), `region ${listing.regionId}`);
    assert.ok(listing.slug.length > 0);
    assert.ok(listing.summary.length > 20);
    assert.ok(listing.description.includes('\n\n'));
    assert.equal(listing.status, 'published');
    assert.ok(listing.rating >= 3 && listing.rating <= 5);
  }
});

check('listing slugs and ids are unique', () => {
  assert.equal(new Set(db.listings.map((i) => i.slug)).size, db.listings.length);
  assert.equal(new Set(db.listings.map((i) => i.id)).size, db.listings.length);
});

check('every review points at a real listing', () => {
  const ids = new Set(db.listings.map((item) => item.id));
  db.reviews.forEach((review) => assert.ok(ids.has(review.listingId)));
});

check('category counts match listings', () => {
  const counts = new Map();
  db.listings.forEach((listing) => {
    counts.set(listing.categoryId, (counts.get(listing.categoryId) || 0) + 1);
  });
  db.categories.forEach((category) => {
    assert.equal(category.listingCount, counts.get(category.id) || 0, category.slug);
  });
});

check('provider listing counts match', () => {
  db.providers.forEach((provider) => {
    const expected = db.listings.filter((l) => l.providerId === provider.id).length;
    assert.equal(provider.listingCount, expected, provider.slug);
  });
});

check('contact details are non-routable placeholders', () => {
  db.providers.forEach((provider) => {
    assert.match(provider.phone, /^\+233 24 000 \d{3}$/);
    assert.match(provider.email, /@zumah\.example$/);
  });
  assert.match(db.settings.contact.email, /@zumah\.example$/);
});

/* --- Query behaviour ------------------------------------------------------ */

check('search matches title, summary or category', () => {
  const rows = filterListings(db.listings, { q: 'plumbing' });
  assert.ok(rows.length >= 3, `rows: ${rows.length}`);
  rows.forEach((row) =>
    assert.ok(
      `${row.title} ${row.summary} ${row.categoryName}`.toLowerCase().includes('plumbing')
    )
  );
});

check('location filter includes child areas of a region', () => {
  const greaterAccra = db.locations.find((item) => item.slug === 'greater-accra');
  const rows = filterListings(db.listings, { location: greaterAccra.id });
  assert.ok(rows.length > 0);
  rows.forEach((row) => assert.equal(row.regionId, greaterAccra.id));
});

check('price bucket filter is exclusive', () => {
  const quote = filterListings(db.listings, { price: 'quote' });
  assert.ok(quote.length > 0);
  quote.forEach((row) => assert.equal(row.priceType, 'quote'));

  const under = filterListings(db.listings, { price: 'under500' });
  under.forEach((row) => assert.ok(row.price > 0 && row.price < 500));
});

check('sorting is total and ordered', () => {
  const asc = sortListings(db.listings, 'price_asc');
  assert.equal(asc.length, db.listings.length);
  const rated = sortListings(db.listings, 'rating');
  for (let i = 1; i < rated.length; i += 1) {
    assert.ok(rated[i - 1].rating >= rated[i].rating);
  }
});

check('similar listings exclude the source listing', () => {
  const seed = db.listings[0];
  const similar = similarListings(db.listings, seed, 3);
  assert.ok(similar.length <= 3);
  similar.forEach((row) => assert.notEqual(row.id, seed.id));
});

check('catalogue stats are coherent', () => {
  const stats = catalogueStats(db);
  assert.equal(stats.listings, db.listings.length);
  assert.ok(stats.avgRating > 3 && stats.avgRating <= 5);
});

/* --- Store lifecycle ------------------------------------------------------ */

check('store seeds an empty localStorage', () => {
  memory.clear();
  const { source, db: booted } = store.init();
  assert.equal(source, 'seed');
  assert.equal(booted.listings.length, EXPECTED_LISTINGS);
  assert.ok(memory.has('zumah:v1'));
});

check('store reloads what it persisted', () => {
  assert.equal(store.init().source, 'stored');
});

check('store recovers from a corrupt payload', () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    memory.set('zumah:v1', '{not json');
    const { source, db: booted } = store.init();
    assert.equal(source, 'reseed');
    assert.equal(booted.listings.length, EXPECTED_LISTINGS);
    assert.equal(memory.get('zumah:v1:backup'), '{not json');
  } finally {
    console.warn = warn;
  }
});

check('store reset restores the identical seed', () => {
  const before = JSON.stringify(store.get().listings);
  const result = store.reset();
  assert.equal(result.ok, true);
  assert.equal(JSON.stringify(store.get().listings), before);
});

check('store refuses an invalid database', () => {
  const error = console.error;
  console.error = () => {};
  try {
    const result = store.update((draft) => {
      draft.listings = 'not an array';
    });
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'invalid');
    assert.equal(store.get().listings.length, EXPECTED_LISTINGS);
  } finally {
    console.error = error;
  }
});

check('store writes bump the revision', () => {
  const start = store.stats().revision;
  store.update((draft) => {
    draft.reports.push({ id: 'rep_test', reason: 'test' });
  });
  assert.equal(store.stats().revision, start + 1);
  assert.equal(store.get().reports.length, 1);
});

check('export/import round-trips', () => {
  const result = store.importJson(store.exportJson());
  assert.equal(result.ok, true);
});

/* --- Report --------------------------------------------------------------- */

const failures = results.filter((row) => row[0] === 'FAIL');
for (const [state, name, detail] of results) {
  console.log(`${state === 'PASS' ? '  ok' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}
console.log(`\n${results.length - failures.length}/${results.length} checks passed`);
if (failures.length) process.exitCode = 1;

