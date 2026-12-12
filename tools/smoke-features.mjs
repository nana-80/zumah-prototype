/* ==========================================================================
   Zumah — feature smoke test (map, radius, assistant, content merge)
   Runs the real modules in Node with a minimal window shim.

   Run: node tools/smoke-features.mjs
   ========================================================================== */

const store = new Map();
let failures = 0;
let passes = 0;

globalThis.CustomEvent = class CustomEvent {
  constructor(type, options = {}) {
    this.type = type;
    this.detail = options.detail;
  }
};

globalThis.window = {
  localStorage: {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  },
  dispatchEvent: () => true,
  addEventListener: () => {},
};

function check(label, condition) {
  if (condition) {
    passes += 1;
    console.log(`  ok  ${label}`);
  } else {
    failures += 1;
    console.error(`  FAIL  ${label}`);
  }
}

const seedMod = await import('../app/assets/js/seed.js');
const storeMod = await import('../app/assets/js/store.js');
const auth = await import('../app/assets/js/auth.js');
const query = await import('../app/assets/js/query.js');
const geo = await import('../app/assets/js/geo.js');
const map = await import('../app/assets/js/map.js');
const assistant = await import('../app/assets/js/assistant.js');

console.log('content');
const seed = seedMod.buildSeed();
const { existsSync } = await import('node:fs');
const { presentationImages, galleryImages } = await import('../app/assets/js/photos.js');
check('approved navy is the fresh default', seed.settings.admin.appearance.brandColor === '#1D1A4E');
check('every seed has locally shipped directory photos', seed.listings.every(item => {
  const images = galleryImages(item);
  return images.length && images.every(src =>
    src.startsWith('assets/images/photos/') && existsSync(new URL('../app/' + src, import.meta.url))
  );
}));
const custom = { ...seed.listings[0], images: ['uploads/custom.jpg', 'uploads/second.jpg'] };
check('custom galleries take priority', galleryImages(custom) === custom.images);
check('unrecognised listings retain the artwork fallback', !presentationImages({id:'custom'}).length);

check('60 listings in the seed', seed.listings.length === 60);
check('17 categories', seed.categories.length === 17);
check('real provider present', seed.providers.some((p) => p.name === 'Power Mark Electrical Services'));
check(
  'real listing present',
  seed.listings.some((l) => l.title === 'Weekly compound and lawn maintenance')
);
const photoListings = seed.listings.filter((l) => l.images.length);
check('twelve listings carry photography', photoListings.length === 12);
check(
  'photographs point at shipped files',
  photoListings.every((l) => l.images[0].startsWith('assets/images/photos/'))
);
check('every listing has three FAQs', seed.listings.every((l) => l.faqs.length === 3));
check(
  'FAQ shape is question/answer',
  seed.listings.every((l) => l.faqs.every((f) => f.question && f.answer))
);
check('some listings have offers', seed.listings.some((l) => l.offers.length > 0));
check(
  'offers expire in the future',
  seed.listings
    .flatMap((l) => l.offers)
    .every((offer) => Date.parse(offer.expiresAt) > seedMod.SEED_TIMESTAMP)
);
check(
  'every listing has coordinates',
  seed.listings.every((l) => typeof l.lat === 'number' && typeof l.lng === 'number')
);

console.log('geo');
const accra = geo.AREA_COORDS.accra;
const kumasi = geo.AREA_COORDS.kumasi;
const accraKumasi = geo.haversineKm(accra, kumasi);
check('Accra to Kumasi is about 200-260 km', accraKumasi > 200 && accraKumasi < 260);
check('distance is symmetric', Math.abs(accraKumasi - geo.haversineKm(kumasi, accra)) < 0.001);
check('distance to self is zero', geo.haversineKm(accra, accra) < 0.001);
const projected = geo.project(accra, 720, 1000);
const roundTrip = geo.unproject(projected, 720, 1000);
check(
  'project/unproject round-trips',
  Math.abs(roundTrip.lat - accra[0]) < 0.01 && Math.abs(roundTrip.lng - accra[1]) < 0.01
);
check('formatDistance handles sub-kilometre', geo.formatDistance(0.4) === '400 m');

console.log('radius + nearby sort');
const centre = geo.toLatLng(accra);
const radius25 = query.filterListings(seed.listings, { centre, radiusKm: 25 });
const radius300 = query.filterListings(seed.listings, { centre, radiusKm: 300 });
check('radius filter returns fewer than an unrestricted list', radius25.length < radius300.length);
check(
  'every radius result is inside the radius',
  radius25.every((l) => l.distanceKm <= 25)
);
check(
  'radius excludes other regions',
  radius25.every((l) => l.regionId === 'loc_greater-accra')
);
const nearest = query.filterListings(seed.listings, {
  centre,
  radiusKm: 300,
  sort: 'nearby',
});
check(
  'nearby sort is ascending by distance',
  nearest.every((l, i) => i === 0 || nearest[i - 1].distanceKm <= l.distanceKm)
);
check('nearby sort keeps the closest first', nearest[0].distanceKm <= nearest[1].distanceKm);

console.log('map markers');
const markers = map.markersForListings(seed.listings, seed);
check('one marker per listing', markers.length === seed.listings.length);
check('markers carry coordinates', markers.every((m) => m.lat && m.lng));
check('markers carry an area group', markers.every((m) => typeof m.group === 'string' && m.group));
check(
  'markers link to the listing route',
  markers.every((m) => m.href.startsWith('#/listing/'))
);
check('map adapter is the demo provider', map.mapAdapter.provider === 'demo');

console.log('assistant answers');
const signInAnswer = assistant.answerFor('How do I sign in?', seed);
check('sign-in reply names the demo password', signInAnswer.message.includes('ZumahDemo123!'));
check(
  'sign-in reply links to the sign-in route',
  signInAnswer.links.some((link) => link.href === '#/signin')
);
const serviceAnswer = assistant.answerFor('I need an electrician in Tema', seed);
check(
  'service reply links to listings',
  serviceAnswer.links.some((link) => link.href.startsWith('#/listing/'))
);
const priceAnswer = assistant.answerFor('What does a listing cost?', seed);
check('pricing reply mentions plans', /plan/i.test(priceAnswer.message));
check(
  'pricing reply links to the pricing page',
  priceAnswer.links.some((link) => link.href === '#/pricing')
);
const reportAnswer = assistant.answerFor('I want to report a fake listing', seed);
check(
  'report reply links to the contact route',
  reportAnswer.links.some((link) => link.href === '#/contact')
);
const fallback = assistant.answerFor('banana', seed);
check('unknown questions fall back to help', fallback.links.some((l) => l.href === '#/help'));
check(
  'answers are deterministic',
  assistant.answerFor('plumber', seed).message === assistant.answerFor('plumber', seed).message
);
check(
  'answer text never contains a raw script tag',
  !assistant.answerFor('<script>alert(1)</script>', seed).message.includes('<script>')
);

console.log('store healing + content merge');
store.clear();
/* An old payload: password demo1234, one user-created listing, seedVersion 2. */
const legacy = seedMod.buildSeed();
legacy.version = 2;
legacy.meta.seedVersion = 2;
legacy.users.forEach((user) => {
  user.password = 'demo1234';
});
legacy.listings.push({
  id: 'lst_user_owned',
  slug: 'user-owned-listing',
  title: 'My own listing that must survive',
  categoryId: legacy.categories[0].id,
  categorySlug: legacy.categories[0].slug,
  categoryName: legacy.categories[0].name,
  subcategory: 'Deep cleaning',
  providerId: legacy.providers[0].id,
  providerName: legacy.providers[0].name,
  locationId: legacy.locations[1].id,
  regionId: legacy.locations[0].id,
  summary: 'A listing the user created in an earlier session of the prototype.',
  description: 'A listing the user created in an earlier session of the prototype, kept verbatim.',
  features: [],
  faqs: [],
  offers: [],
  tags: [],
  priceType: 'from',
  price: 100,
  priceNote: 'starting price',
  currency: 'GHS',
  status: 'published',
  featured: false,
  verified: false,
  rating: 4.5,
  reviewCount: 1,
  views: 10,
  responseMins: 30,
  images: [],
  createdAt: seed.meta.seededAt,
  updatedAt: seed.meta.seededAt,
  sortIndex: 999,
});
store.set(storeMod.STORAGE_KEY, JSON.stringify(legacy));
const initialized = storeMod.init();
const healed = initialized.db;
check('legacy payload is kept, not reseeded', initialized.source === 'stored');
check('user-owned listing survives the migration',
  healed.listings.some((l) => l.id === 'lst_user_owned'));
check('schema version is now 3', healed.version === 3);
check('seed currency content merged', healed.meta.seedVersion === 3);
check(
  'legacy password repaired in place',
  healed.users.find((u) => u.id === 'user_customer').password === auth.DEMO_PASSWORD
);
const repairedSignIn = auth.signIn('customer@example.invalid', auth.DEMO_PASSWORD);
check('sign-in works against the repaired payload', repairedSignIn.ok);
check(
  'stale photo-less listings gained photography',
  healed.listings.filter((l) => l.images.length).length >= 12
);
check(
  'assistant settings arrived with defaults',
  Boolean(healed.settings.admin.assistant && healed.settings.admin.assistant.enabled)
);
check(
  'derived counts were recomputed',
  healed.categories.every(
    (category) =>
      category.listingCount ===
      healed.listings.filter(
        (listing) => listing.categoryId === category.id && listing.status === 'published'
      ).length
  )
);

console.log('');
if (failures) {
  console.error(`${failures} check(s) failed, ${passes} passed`);
  process.exitCode = 1;
} else {
  console.log(`all ${passes} feature checks passed`);
}

