/* ==========================================================================
   Zumah — geography helpers
   Sample coordinates for the seeded areas, a Haversine distance and a plain
   equirectangular projection so the demo SVG map can place markers without a
   mapping provider. Swap `mapAdapter` for Google Maps in production; nothing
   else in the app knows which flavour is in use.
   ========================================================================== */

/** [lat, lng] per area slug used by the seed. */
export const AREA_COORDS = {
  accra: [5.5502, -0.2174],
  'east-legon': [5.635, -0.156],
  madina: [5.6837, -0.166],
  adenta: [5.707, -0.16],
  spintex: [5.625, -0.09],
  osu: [5.559, -0.177],
  tema: [5.6698, -0.0166],
  kumasi: [6.6885, -1.6244],
  asokwa: [6.66, -1.61],
  ayeduase: [6.67, -1.57],
  nhyiaeso: [6.65, -1.62],
  takoradi: [4.898, -1.76],
  anaji: [4.93, -1.78],
  'cape-coast': [5.1053, -1.2464],
  pedu: [5.12, -1.26],
  tamale: [9.4008, -0.8393],
  lamashegu: [9.38, -0.82],
  koforidua: [6.094, -0.2591],
  adweso: [6.08, -0.27],
};

/** [lat, lng] per region slug, used as a fallback and as a map default centre. */
export const REGION_COORDS = {
  'greater-accra': [5.66, -0.19],
  ashanti: [6.68, -1.62],
  western: [4.93, -1.77],
  central: [5.11, -1.25],
  northern: [9.4, -0.84],
  eastern: [6.09, -0.26],
};

/** Ghana bounding box used by the projection and the map clamp. */
export const GHANA_BOUNDS = {
  west: -3.6,
  east: 1.4,
  south: 4.5,
  north: 11.4,
};

export const DEFAULT_MAP_CENTRE = { lat: 5.66, lng: -0.19, zoom: 1 };

const EARTH_RADIUS_KM = 6371;

/** Great-circle distance in kilometres between two {lat,lng} or [lat,lng]. */
export function haversineKm(a, b) {
  const from = toLatLng(a);
  const to = toLatLng(b);
  if (!from || !to) return Number.POSITIVE_INFINITY;
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const lat1 = toRadians(from.lat);
  const lat2 = toRadians(to.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function toLatLng(value) {
  if (!value) return null;
  if (Array.isArray(value) && value.length >= 2) {
    return { lat: Number(value[0]), lng: Number(value[1]) };
  }
  if (typeof value.lat === 'number' && typeof value.lng === 'number') {
    return { lat: value.lat, lng: value.lng };
  }
  return null;
}

/** Coordinates for an area, a region, or a listing/provider record. */
export function coordsFor(record) {
  if (!record) return null;
  const direct = toLatLng(record);
  if (direct) return direct;
  const slug = record.areaSlug || record.slug;
  if (slug && AREA_COORDS[slug]) return toLatLng(AREA_COORDS[slug]);
  return toLatLng(REGION_COORDS[slug]);
}

/**
 * Project a coordinate into SVG units for a given viewBox size.
 * Equirectangular is plenty for a demo map of one country; the disclaimer on
 * the map says so.
 */
export function project(point, width = 720, height = 1000) {
  const { lat, lng } = toLatLng(point) || { lat: 7.9, lng: -1.1 };
  const x =
    ((lng - GHANA_BOUNDS.west) / (GHANA_BOUNDS.east - GHANA_BOUNDS.west)) * width;
  const y =
    ((GHANA_BOUNDS.north - lat) / (GHANA_BOUNDS.north - GHANA_BOUNDS.south)) * height;
  return { x, y };
}

/** Kilometres per SVG unit, used to size the radius ring honestly. */
export function kmPerUnit(height = 1000) {
  const latSpanKm =
    ((GHANA_BOUNDS.north - GHANA_BOUNDS.south) * (Math.PI / 180)) * EARTH_RADIUS_KM;
  return latSpanKm / height;
}

/** Inverse of project(): SVG units back to { lat, lng }. */
export function unproject(point, width = 720, height = 1000) {
  const x = Math.min(width, Math.max(0, point.x));
  const y = Math.min(height, Math.max(0, point.y));
  return {
    lat: GHANA_BOUNDS.north - (y / height) * (GHANA_BOUNDS.north - GHANA_BOUNDS.south),
    lng: GHANA_BOUNDS.west + (x / width) * (GHANA_BOUNDS.east - GHANA_BOUNDS.west),
  };
}

export function formatDistance(km) {
  if (!Number.isFinite(km)) return '';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/** Stable pseudo-random offset so listings in one area do not stack exactly. */
export function jitterCoords(point, seed = '', metres = 900) {
  const base = toLatLng(point);
  if (!base) return null;
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 100000;
  }
  const angle = ((hash % 360) * Math.PI) / 180;
  const distance = ((hash % 100) / 100) * metres;
  const dLat = (distance * Math.cos(angle)) / 111320;
  const dLng = (distance * Math.sin(angle)) / (111320 * Math.cos(toRadians(base.lat)));
  return { lat: base.lat + dLat, lng: base.lng + dLng };
}

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}
