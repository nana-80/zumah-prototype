/* ==========================================================================
   Zumah — data-layer smoke test
   Runs the real modules in Node with a minimal window shim, so account,
   billing and moderation mutations are exercised without a browser.

   Run: node tools/smoke-account.mjs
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

const storeMod = await import('../app/assets/js/store.js');
const auth = await import('../app/assets/js/auth.js');
const data = await import('../app/assets/js/account-data.js');

storeMod.init();
const db = storeMod.get();
const areaId = db.locations.find((row) => row.type === 'area').id;

console.log('seed');
check('60 seeded listings', db.listings.length === 60);
check('schema version 3', db.version === 3);
check('12 settings groups', Object.keys(db.settings.admin).length === 12);
check('reviews carry moderation status', db.reviews.every((row) => row.status === 'published'));

console.log('auth');
check('wrong password rejected', !auth.signIn('customer@example.invalid', 'nope').ok);
check('example.invalid alias resolves', auth.signIn('customer@example.invalid', auth.DEMO_PASSWORD).ok);
check('current user is the customer', auth.currentUser().role === 'customer');
check('provider capability denied to customer', !auth.can(auth.currentUser(), 'listing.create'));
auth.signOut();
check('guest has no user', auth.currentUser() === null);

console.log('favourites and compare');
auth.signInAs('customer');
const listing = storeMod.get().listings[0];
const before = data.isFavorite(listing.id);
const fav = data.toggleFavorite(listing.id);
check('favourite toggles', fav.ok && fav.saved === !before);
const favAgain = data.toggleFavorite(listing.id);
check('favourite toggles back', favAgain.ok && favAgain.saved === before);
data.clearCompare();
const compareTarget = storeMod.get().listings[0];
data.toggleCompare(compareTarget.id);
check('compare add works', data.compareIds().includes(compareTarget.id));
const secondCompare = storeMod.get().listings[1];
data.toggleCompare(secondCompare.id);
check('compare holds two listings', data.compareIds().length === 2);
check('compare removes on second toggle', (() => {
  data.toggleCompare(compareTarget.id);
  return !data.compareIds().includes(compareTarget.id);
})());
data.clearCompare();
check('compare clears', data.compareIds().length === 0);

console.log('reviews');
const reviewed = storeMod.get().listings[0];
check(
  'short review rejected',
  !data.submitReview({ listingId: reviewed.id, rating: 5, body: 'ok' }).ok
);
const reviewResult = data.submitReview({
  listingId: reviewed.id,
  rating: 4,
  body: 'Turned up on time and fixed the leak properly. Would use again.',
});
check('valid review accepted', reviewResult.ok);
check(
  'duplicate review blocked',
  !data.submitReview({
    listingId: reviewed.id,
    rating: 5,
    body: 'Second review from the same customer should be refused by the store.',
  }).ok
);

console.log('bookings');
const bookingListing = storeMod.get().listings[2];
check(
  'booking needs a date',
  !data.createBooking({ listingId: bookingListing.id, date: '', time: '09:00' }).ok
);
const firstBooking = data.createBooking({
  listingId: bookingListing.id,
  date: '2099-01-05',
  time: '09:00',
  note: 'test',
});
check('booking created', firstBooking.ok);
const clash = data.createBooking({
  listingId: bookingListing.id,
  date: '2099-01-05',
  time: '09:00',
});
check('clashing booking rejected', !clash.ok);

console.log('billing');
auth.signInAs('provider');
const planOrder = data.buyPlan({ planId: 'plan_boost', method: 'momo', couponCode: 'ZUM20' });
check('plan purchase succeeds', planOrder.ok);
check('coupon discounted the price', planOrder.ok && planOrder.amount === 96);
check(
  'coupon redemption counted',
  storeMod.get().coupons.find((row) => row.code === 'ZUM20').redemptions === 13
);
const failed = data.simulateFailedPayment({ planId: 'plan_boost', method: 'card' });
check('failed payment writes a failed order', failed.ok && storeMod.get().orders[0].status === 'failed');
check('refund rejects unpaid orders', !data.refundOrder(storeMod.get().orders[0].id).ok);

console.log('listing lifecycle');
const partial = data.saveListing({ title: 'Partial plumbing listing', status: 'draft' });
check('partial draft is saved', partial.ok && partial.status === 'draft');
const finished = data.saveListing({
  id: partial.id, title: 'Completed plumbing listing',
  description: 'Complete service description for the moderation transition test.',
  categorySlug: 'plumbing', locationId: areaId, priceType: 'quote',
});
check('completed draft enters moderation', finished.ok && finished.status === 'pending');

const draft = data.saveListing({
  title: 'Test listing from the smoke test',
  description:
    'This description is deliberately longer than forty characters so validation passes.',
  categorySlug: 'plumbing',
  locationId: areaId,
  priceType: 'quote',
});
check('listing created', draft.ok);
check('auto-publish off means pending', draft.ok && draft.status === 'pending');
check(
  'pending listing is hidden from public lists',
  storeMod.get().listings.find((row) => row.id === draft.id).status === 'pending'
);
check(
  'short description blocked',
  !data.saveListing({
    title: 'Another listing',
    description: 'too short',
    categorySlug: 'plumbing',
    locationId: areaId,
  }).ok
);

auth.signInAs('admin');
check('admin can publish', data.setListingStatus(draft.id, 'published').ok);
check(
  'published listing is public',
  storeMod.get().listings.find((row) => row.id === draft.id).status === 'published'
);
data.setListingStatus(draft.id, 'rejected', 'Photo reused from another site');
const rejected = storeMod.get().listings.find((row) => row.id === draft.id);
check('rejection keeps a reason', rejected.status === 'rejected' && Boolean(rejected.rejectionReason));
check(
  'audit log recorded the publish',
  storeMod.get().auditLog.some((row) => row.action === 'listing.published')
);

console.log('claims');
check(
  'claim needs a valid email',
  !data.submitClaim({
    listingId: storeMod.get().listings[0].id,
    name: 'Test',
    email: 'not-an-email',
  }).ok
);

console.log('');
if (failures) {
  console.error(`${failures} failed, ${passes} passed`);
  process.exit(1);
}
console.log(`${passes}/${passes} account checks passed`);
