/* ==========================================================================
   Zumah — view helpers
   Querying, filtering and sorting live here so views stay declarative.
   ========================================================================== */

import { average, clamp, round, sortBy } from './util.js';
import { coordsFor, haversineKm } from './geo.js';

export const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured first' },
  { value: 'nearby', label: 'Nearest first' },
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'popular', label: 'Most viewed (demo)' },
  { value: 'title_asc', label: 'Title: A–Z' },
  { value: 'title_desc', label: 'Title: Z–A' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
];

/** Distance in km from a centre point to a listing, or null when unknown. */
export function distanceTo(listing, centre) {
  const point = coordsFor(
    typeof listing.lat === 'number' && typeof listing.lng === 'number'
      ? listing
      : { slug: listing.areaSlug || '' }
  );
  if (!centre || !point) return null;
  return haversineKm(centre, point);
}

/**
 * Filter listings by a query object.
 * @param {object[]} listings
 * @param {object} query { q, category, location, price, verified, featured, provider, minRating, sort }
 */
export function filterListings(listings, query = {}) {
  const term = (query.q || '').trim().toLowerCase();
  let rows = listings.filter((listing) => listing.status === 'published');

  if (term) {
    rows = rows.filter((listing) =>
      [listing.title, listing.summary, listing.providerName, listing.categoryName, listing.subcategory]
        .join(' ')
        .toLowerCase()
        .includes(term)
    );
  }
  if (query.category) {
    rows = rows.filter((listing) => listing.categorySlug === query.category);
  }
  if (query.location) {
    /* Match the area, or any area inside a region when a region is chosen. */
    rows = rows.filter(
      (listing) =>
        listing.locationId === query.location ||
        listing.regionId === query.location ||
        (listing.locationId || '').startsWith(`${query.location}-`)
    );
  }
  if (query.provider) {
    rows = rows.filter((listing) => listing.providerId === query.provider);
  }
  if (query.verified === '1' || query.verified === true) {
    rows = rows.filter((listing) => listing.verified);
  }
  if (query.featured === '1') {
    rows = rows.filter((listing) => listing.featured);
  }
  if (query.minRating) {
    const floor = Number(query.minRating);
    if (Number.isFinite(floor) && floor > 0) {
      rows = rows.filter((listing) => listing.rating >= floor);
    }
  }
  if (query.price) {
    rows = rows.filter((listing) => matchesPrice(listing, query.price));
  }

  /* Radius search: works on the sample coordinates, not a geocoder. */
  const centre = query.centre || null;
  const radiusKm = Number(query.radiusKm) || 0;
  if (centre) {
    rows = rows.map((listing) => ({
      ...listing,
      distanceKm: distanceTo(listing, centre),
    }));
    if (radiusKm > 0) {
      rows = rows.filter(
        (listing) => listing.distanceKm != null && listing.distanceKm <= radiusKm
      );
    }
  }

  return sortListings(rows, query.sort || 'featured');
}

function matchesPrice(listing, bucket) {
  if (bucket === 'quote') return listing.priceType === 'quote';
  const price = Number(listing.price) || 0;
  if (bucket === 'under500') return price > 0 && price < 500;
  if (bucket === '500to1500') return price >= 500 && price <= 1500;
  if (bucket === 'over1500') return price > 1500;
  return true;
}

export function sortListings(listings, sort) {
  const rows = listings.slice();
  switch (sort) {
    case 'nearby':
      return rows.sort((a, b) => {
        const da = Number.isFinite(a.distanceKm) ? a.distanceKm : Number.POSITIVE_INFINITY;
        const db2 = Number.isFinite(b.distanceKm) ? b.distanceKm : Number.POSITIVE_INFINITY;
        return da - db2 || b.rating - a.rating;
      });
    case 'newest':
      return rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    case 'oldest':
      return rows.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    case 'popular':
      return rows.sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0));
    case 'title_asc':
      return rows.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), undefined, { sensitivity: 'base' }));
    case 'title_desc':
      return rows.sort((a, b) => String(b.title || '').localeCompare(String(a.title || ''), undefined, { sensitivity: 'base' }));
    case 'rating':
      return rows.sort(
        (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount
      );
    case 'price_asc':
      return rows.sort((a, b) => priceRank(a) - priceRank(b));
    case 'price_desc':
      return rows.sort((a, b) => priceRank(a) === Number.MAX_SAFE_INTEGER ? (priceRank(b) === Number.MAX_SAFE_INTEGER ? 0 : 1) : priceRank(b) === Number.MAX_SAFE_INTEGER ? -1 : priceRank(b) - priceRank(a));
    case 'featured':
    default:
      return rows.sort(
        (a, b) =>
          Number(b.featured) - Number(a.featured) ||
          b.rating - a.rating ||
          (a.sortIndex ?? 0) - (b.sortIndex ?? 0)
      );
  }
}

function priceRank(listing) {
  if (listing.priceType === 'quote' || !listing.price) return Number.MAX_SAFE_INTEGER;
  return Number(listing.price);
}

/** Category distribution, used by the browse sidebar and the categories index. */
export function categoryFacets(listings) {
  const counts = new Map();
  listings.forEach((listing) => {
    counts.set(listing.categorySlug, (counts.get(listing.categorySlug) || 0) + 1);
  });
  return counts;
}

export function locationFacets(listings) {
  const counts = new Map();
  listings.forEach((listing) => {
    counts.set(listing.locationId, (counts.get(listing.locationId) || 0) + 1);
    if (listing.regionId) {
      counts.set(listing.regionId, (counts.get(listing.regionId) || 0) + 1);
    }
  });
  return counts;
}

/** Listings similar to `listing`: same category first, then same region. */
export function similarListings(listings, listing, limit = 3) {
  const scored = listings
    .filter((item) => item.id !== listing.id && item.status === 'published')
    .map((item) => {
      let score = 0;
      if (item.categoryId === listing.categoryId) score += 3;
      if (item.subcategory === listing.subcategory) score += 2;
      if (item.regionId === listing.regionId) score += 1;
      if (item.providerId === listing.providerId) score -= 1;
      return { item, score };
    })
    .filter((entry) => entry.score > 0);

  return scored
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.item.rating - a.item.rating ||
        (a.item.id < b.item.id ? -1 : 1)
    )
    .slice(0, limit)
    .map((entry) => entry.item);
}

/** Aggregate numbers for the hero and stats strips. */
export function catalogueStats(db) {
  const published = db.listings.filter((item) => item.status === 'published');
  const avg = average(published.map((item) => item.rating));
  return {
    listings: published.length,
    providers: db.providers.length,
    categories: db.categories.length,
    areas: db.locations.filter((item) => item.type === 'area').length,
    regions: db.locations.filter((item) => item.type === 'region').length,
    reviews: db.reviews.length,
    avgRating: round(clamp(avg, 0, 5), 1),
    verified: db.providers.filter((item) => item.verified).length,
  };
}

/** Providers sorted for the directory view, with counts. */
export function providerDirectory(db) {
  return sortBy(db.providers, (provider) => provider.name).map((provider) => ({
    ...provider,
    listingCount: provider.listingCount ?? provider.listingIds.length,
  }));
}
