/* ==========================================================================
   Zumah — demo map
   A deliberately illustrative SVG map of Ghana: coastline, borders, Lake
   Volta, area labels and listing markers. No tiles, no network, no key, no
   real location permission. Pan, zoom, clustering, marker ⇄ result sync and a
   radius ring all work; the caption says plainly that it is not for
   navigation. `mapAdapter` is the seam for swapping in Google Maps later.
   ========================================================================== */

import { fromHtml, icon } from './components.js';
import { esc } from './util.js';
import {
  GHANA_BOUNDS,
  coordsFor,
  formatDistance,
  haversineKm,
  kmPerUnit,
  project,
  unproject,
} from './geo.js';

const VIEW_WIDTH = 720;
const VIEW_HEIGHT = 1000;
const MIN_ZOOM = 1;
const MAX_ZOOM = 6;

/* Coarse coastline + borders — recognisably Ghana, explicitly illustrative. */
const OUTLINE = [
  [-3.24, 5.09], [-3.06, 5.02], [-2.94, 4.94], [-2.79, 4.98], [-2.62, 5.05],
  [-2.42, 5.06], [-2.2, 5.07], [-1.95, 5.02], [-1.75, 5.05], [-1.55, 5.1],
  [-1.3, 5.13], [-1.05, 5.2], [-0.87, 5.25], [-0.65, 5.35], [-0.45, 5.42],
  [-0.25, 5.5], [-0.08, 5.55], [0.1, 5.62], [0.32, 5.75], [0.52, 5.83],
  [0.72, 5.92], [0.9, 6.0], [1.12, 6.1], [1.19, 6.1], [1.0, 6.35],
  [0.88, 6.6], [0.8, 6.95], [0.7, 7.2], [0.62, 7.5], [0.58, 7.9],
  [0.62, 8.2], [0.75, 8.5], [0.86, 8.8], [0.92, 9.2], [0.95, 9.55],
  [0.88, 9.9], [0.75, 10.2], [0.62, 10.5], [0.55, 10.8], [0.5, 11.1],
  [0.2, 11.14], [-0.15, 11.14], [-0.5, 11.1], [-0.85, 11.05], [-1.2, 11.0],
  [-1.55, 11.05], [-1.9, 10.98], [-2.3, 10.95], [-2.65, 10.98], [-2.83, 10.9],
  [-2.9, 10.72], [-2.79, 10.4], [-2.75, 10.1], [-2.83, 9.8], [-2.93, 9.55],
  [-2.78, 9.25], [-2.75, 8.95], [-2.72, 8.55], [-2.7, 8.2], [-2.6, 7.8],
  [-2.72, 7.5], [-2.85, 7.2], [-3.02, 6.9], [-3.15, 6.55], [-3.25, 6.2],
  [-3.32, 5.85], [-3.28, 5.55],
];

const LAKE_VOLTA = [
  [6.3, -0.05], [6.6, -0.1], [7.1, -0.05], [7.6, 0.05], [8.1, 0.05],
  [8.6, -0.05], [9.1, -0.1], [9.3, -0.3], [9.05, -0.45], [8.6, -0.4],
  [8.2, -0.35], [7.8, -0.45], [7.4, -0.4], [7.0, -0.3], [6.6, -0.35],
  [6.3, -0.25],
];

const AREA_LABELS = [
  { slug: 'accra', name: 'Accra', minZoom: 1 },
  { slug: 'kumasi', name: 'Kumasi', minZoom: 1 },
  { slug: 'tamale', name: 'Tamale', minZoom: 1 },
  { slug: 'takoradi', name: 'Takoradi', minZoom: 1 },
  { slug: 'cape-coast', name: 'Cape Coast', minZoom: 1.5 },
  { slug: 'koforidua', name: 'Koforidua', minZoom: 1.5 },
  { slug: 'tema', name: 'Tema', minZoom: 2 },
];

const AREA_POINTS = {
  accra: [5.5502, -0.2174],
  kumasi: [6.6885, -1.6244],
  tamale: [9.4008, -0.8393],
  takoradi: [4.898, -1.76],
  'cape-coast': [5.1053, -1.2464],
  koforidua: [6.094, -0.2591],
  tema: [5.6698, -0.0166],
};

function pathFromLatLng(points) {
  /* Points are stored [lon, lat] for readability; the projection wants
     { lat, lng }, so the pair is flipped here. */
  return `${points
    .map((point, index) => {
      const { x, y } = project([point[1], point[0]], VIEW_WIDTH, VIEW_HEIGHT);
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ')} Z`;
}


/**
 * @param {object} config
 * @param {object[]} config.markers  [{ id, lat, lng, title, href, group, meta }]
 * @param {{lat:number,lng:number}|null} config.centre
 * @param {number|null} config.radiusKm
 * @param {boolean} config.clustering
 * @param {string} [config.highlightId]
 * @param {(id:string)=>void} [config.onSelect]
 * @param {(group:string, items:object[])=>void} [config.onCluster]
 */
export function createMap(config = {}) {
  const state = {
    markers: config.markers || [],
    centre: config.centre || null,
    radiusKm: config.radiusKm || null,
    clustering: Boolean(config.clustering),
    highlightId: config.highlightId || null,
    zoom: Number(config.zoom) || 1,
    tx: 0,
    ty: 0,
  };

  const node = fromHtml(`
    <div class="map" data-map>
      <div class="map__frame">
        <svg class="map__svg" viewBox="0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}" role="img"
          aria-label="Illustrative map of Ghana with ${state.markers.length} service listings">
          <defs>
            <linearGradient id="map-land" x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0" stop-color="#e5ddc9"/>
              <stop offset="1" stop-color="#cfc4a7"/>
            </linearGradient>
            <pattern id="map-grid" width="36" height="36" patternUnits="userSpaceOnUse">
              <path d="M36 0V36H0" fill="none" stroke="#12211d" stroke-opacity="0.06" stroke-width="1"/>
            </pattern>
          </defs>
          <rect width="${VIEW_WIDTH}" height="${VIEW_HEIGHT}" fill="url(#map-grid)"/>
          <g class="map__world">
            <path class="map__land" d="${pathFromLatLng(OUTLINE)}" fill="url(#map-land)"
              stroke="#12211d" stroke-opacity="0.5" stroke-width="2.5"/>
            <path class="map__lake" d="${pathFromLatLng(LAKE_VOLTA)}" fill="#a8c3b8"
              fill-opacity="0.7" stroke="#12211d" stroke-opacity="0.25" stroke-width="1"/>
            <g class="map__labels"></g>
            <g class="map__ring-layer"></g>
            <g class="map__pins"></g>
          </g>
        </svg>
        <p class="map__disclaimer">${icon('fa-circle-info')} Demo map — not for navigation</p>
      </div>
      <div class="map__controls" role="group" aria-label="Map controls">
        <button class="btn btn--ghost btn--icon" type="button" data-map-zoom="in"
          aria-label="Zoom in">${icon('fa-plus')}</button>
        <button class="btn btn--ghost btn--icon" type="button" data-map-zoom="out"
          aria-label="Zoom out">${icon('fa-minus')}</button>
        <button class="btn btn--ghost btn--icon" type="button" data-map-reset
          aria-label="Reset the map">${icon('fa-arrows-rotate')}</button>
        <label class="map__toggle">
          <input type="checkbox" data-map-cluster ${state.clustering ? 'checked' : ''}>
          <span>Group by area</span>
        </label>
      </div>
      <div class="map__popup" data-map-popup hidden></div>
      <p class="map__status visually-hidden" role="status" data-map-status></p>
    </div>
  `);

  const svg = node.querySelector('.map__svg');
  const world = node.querySelector('.map__world');
  const pinLayer = node.querySelector('.map__pins');
  const labelLayer = node.querySelector('.map__labels');
  const ringLayer = node.querySelector('.map__ring-layer');
  const popup = node.querySelector('[data-map-popup]');
  const status = node.querySelector('[data-map-status]');
  if (config.pickMode) node.classList.add('map--picker');

  /** Convert a pointer event into { lat, lng } inside the drawn country. */
  function clickToLatLng(event) {
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(svg.getScreenCTM().inverse());
    const scale = 0.86 * state.zoom;
    const worldX =
      (local.x - VIEW_WIDTH / 2) / scale + VIEW_WIDTH / 2 - state.tx / scale;
    const worldY =
      (local.y - VIEW_HEIGHT / 2) / scale + VIEW_HEIGHT / 2 - state.ty / scale;
    return unproject({ x: worldX, y: worldY }, VIEW_WIDTH, VIEW_HEIGHT);
  }

  function applyTransform() {
    const scale = 0.86 * state.zoom;
    world.setAttribute(
      'transform',
      `translate(${VIEW_WIDTH / 2} ${VIEW_HEIGHT / 2}) scale(${scale}) translate(${
        -VIEW_WIDTH / 2 + state.tx / scale
      } ${-VIEW_HEIGHT / 2 + state.ty / scale})`
    );
    node.dataset.zoom = String(state.zoom);
    drawLabels();
  }

  function drawLabels() {
    labelLayer.innerHTML = AREA_LABELS.filter((area) => state.zoom >= area.minZoom)
      .map((area) => {
        const { x, y } = project(AREA_POINTS[area.slug], VIEW_WIDTH, VIEW_HEIGHT);
        return `<text class="map__label" x="${x.toFixed(1)}" y="${(y - 16).toFixed(
          1
        )}" text-anchor="middle">${esc(area.name)}</text>`;
      })
      .join('');
  }

  function drawRing() {
    if (!state.centre || !state.radiusKm) {
      ringLayer.innerHTML = '';
      return;
    }
    const { x, y } = project(state.centre, VIEW_WIDTH, VIEW_HEIGHT);
    const radius = state.radiusKm / kmPerUnit(VIEW_HEIGHT);
    ringLayer.innerHTML = `
      <circle class="map__ring" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}"
        r="${radius.toFixed(1)}"/>
      <circle class="map__centre" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6"/>`;
  }

  function pinMarkup(marker) {
    const point = coordsFor(marker) || marker;
    const { x, y } = project(point, VIEW_WIDTH, VIEW_HEIGHT);
    const active = state.highlightId && marker.id === state.highlightId ? ' is-active' : '';
    return `
      <g class="map__pin${active}" data-pin="${esc(marker.id)}"
        transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" tabindex="0" role="button"
        aria-label="${esc(marker.title)}">
        <circle r="13" class="map__pin-dot"/>
        <circle r="5" class="map__pin-core"/>
      </g>`;
  }

  function drawPins() {
    const markers = state.markers.filter((marker) => coordsFor(marker));
    if (!markers.length) {
      pinLayer.innerHTML = '';
      return;
    }

    if (!state.clustering) {
      pinLayer.innerHTML = markers.map((marker) => pinMarkup(marker)).join('');
      return;
    }

    /* Group by area so a dense neighbourhood reads as one counted pin. */
    const groups = new Map();
    markers.forEach((marker) => {
      const key = marker.group || 'Ghana';
      const bucket = groups.get(key) || { key, items: [], lat: 0, lng: 0 };
      const point = coordsFor(marker);
      bucket.items.push(marker);
      bucket.lat += point.lat;
      bucket.lng += point.lng;
      groups.set(key, bucket);
    });

    pinLayer.innerHTML = [...groups.values()]
      .map((group) => {
        const { x, y } = project(
          { lat: group.lat / group.items.length, lng: group.lng / group.items.length },
          VIEW_WIDTH,
          VIEW_HEIGHT
        );
        return `
          <g class="map__pin map__pin--cluster" data-cluster="${esc(group.key)}"
            transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" tabindex="0" role="button"
            aria-label="${esc(group.key)}: ${group.items.length} listings">
            <circle r="${14 + Math.min(10, group.items.length)}" class="map__pin-dot"/>
            <text class="map__pin-count" text-anchor="middle" dy="4">${group.items.length}</text>
          </g>`;
      })
      .join('');
  }

  function showPopup(marker) {
    if (!marker) {
      popup.hidden = true;
      popup.innerHTML = '';
      return;
    }
    const point = coordsFor(marker);
    const distance = state.centre && point ? haversineKm(state.centre, point) : null;
    popup.hidden = false;
    popup.innerHTML = `
      <button class="map__popup-close btn btn--ghost btn--icon" type="button"
        aria-label="Close">${icon('fa-xmark')}</button>
      <p class="map__popup-meta">${esc(marker.group || 'Ghana')}${
      distance != null ? ` · ${formatDistance(distance)} away` : ''
    }</p>
      <h3 class="map__popup-title">${esc(marker.title)}</h3>
      <p class="map__popup-detail">${esc(marker.meta || '')}</p>
      <a class="btn btn--sm btn--primary" href="${esc(marker.href || '#/browse')}">View listing</a>
    `;
    popup.querySelector('.map__popup-close').addEventListener('click', () => showPopup(null));
  }

  function selectPin(pin) {
    const marker = state.markers.find((item) => item.id === pin.dataset.pin);
    if (marker) {
      state.highlightId = marker.id;
      drawPins();
      showPopup(marker);
      status.textContent = `${marker.title} selected`;
      if (typeof config.onSelect === 'function') config.onSelect(marker.id);
      return;
    }
    const group = pin.dataset.cluster;
    if (group) {
      const items = state.markers.filter((item) => (item.group || 'Ghana') === group);
      status.textContent = `${group}: ${items.length} listings`;
      /* Zooming into a group is the least surprising way to "open" it. */
      state.zoom = Math.min(MAX_ZOOM, Math.max(2, state.zoom + 1));
      applyTransform();
      if (typeof config.onCluster === 'function') config.onCluster(group, items);
    }
  }


  node.addEventListener('click', (event) => {
    const pin = event.target.closest('[data-pin], [data-cluster]');
    if (pin) {
      selectPin(pin);
      return;
    }
    if (config.pickMode && !dragged) {
      const picked = clickToLatLng(event);
      status.textContent = `Pin set at ${picked.lat.toFixed(3)}, ${picked.lng.toFixed(3)}`;
      if (typeof config.onPick === 'function') config.onPick(picked);
      return;
    }
    const zoomButton = event.target.closest('[data-map-zoom]');
    if (zoomButton) {
      const direction = zoomButton.dataset.mapZoom === 'in' ? 1 : -1;
      state.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, state.zoom + direction * 0.5));
      if (state.zoom === MIN_ZOOM) {
        state.tx = 0;
        state.ty = 0;
      }
      applyTransform();
      return;
    }
    if (event.target.closest('[data-map-reset]')) {
      state.zoom = 1;
      state.tx = 0;
      state.ty = 0;
      applyTransform();
      showPopup(null);
    }
  });

  node.addEventListener('keydown', (event) => {
    const pin = event.target.closest('[data-pin], [data-cluster]');
    if (pin && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      selectPin(pin);
    }
    if (event.key === 'Escape') showPopup(null);
  });

  node.querySelector('[data-map-cluster]').addEventListener('change', (event) => {
    state.clustering = event.currentTarget.checked;
    drawPins();
    status.textContent = state.clustering
      ? 'Markers grouped by area'
      : 'Markers shown individually';
  });

  /* Drag to pan and wheel to zoom are pointer-only extras on top of the
     buttons, so keyboard users are never blocked. A drag that moved more than
     a few pixels is not treated as a pin drop. */
  let dragging = null;
  let dragged = false;
  svg.addEventListener('pointerdown', (event) => {
    dragging = { x: event.clientX, y: event.clientY, tx: state.tx, ty: state.ty };
    dragged = false;
    svg.setPointerCapture(event.pointerId);
    svg.classList.add('is-dragging');
  });
  svg.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const dx = event.clientX - dragging.x;
    const dy = event.clientY - dragging.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) dragged = true;
    state.tx = dragging.tx + dx;
    state.ty = dragging.ty + dy;
    applyTransform();
  });
  const endDrag = (event) => {
    if (!dragging) return;
    dragging = null;
    svg.classList.remove('is-dragging');
    if (event && event.pointerId != null && svg.hasPointerCapture?.(event.pointerId)) {
      svg.releasePointerCapture(event.pointerId);
    }
  };
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);
  svg.addEventListener('pointerleave', endDrag);

  svg.addEventListener(
    'wheel',
    (event) => {
      if (!event.ctrlKey && Math.abs(event.deltaY) < 8) return;
      event.preventDefault();
      state.zoom = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, state.zoom + (event.deltaY < 0 ? 0.25 : -0.25))
      );
      applyTransform();
    },
    { passive: false }
  );

  drawPins();
  drawRing();
  applyTransform();
  if (state.centre && typeof config.focusOnCentre !== 'undefined' && config.focusOnCentre) {
    focusCentre();
  }

  /** Centre the view on a coordinate at the current zoom. */
  function focusCentre() {
    if (!state.centre) return;
    const point = project(state.centre, VIEW_WIDTH, VIEW_HEIGHT);
    const scale = 0.86 * state.zoom;
    state.tx = scale * (VIEW_WIDTH / 2 - point.x);
    state.ty = scale * (VIEW_HEIGHT / 2 - point.y);
    applyTransform();
  }

  return {
    node,
    /** Replace the marker set (filters changed). */
    setMarkers(markers) {
      state.markers = markers;
      drawPins();
    },
    setHighlight(id) {
      state.highlightId = id;
      drawPins();
      const marker = state.markers.find((item) => item.id === id);
      if (marker) showPopup(marker);
    },
    setCentre(centre, radiusKm) {
      state.centre = centre || null;
      state.radiusKm = radiusKm || null;
      drawRing();
    },
    focusCentre,
    closePopup() {
      showPopup(null);
    },
    zoomTo(zoom) {
      state.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(zoom) || 1));
      applyTransform();
      focusCentre();
    },
    destroy() {
      popup.innerHTML = '';
    },
  };
}

/** Production seam: swap this stub for a Google Maps adapter. */
export const mapAdapter = {
  provider: 'demo',
  describe() {
    return `Illustrative SVG map, bounds ${GHANA_BOUNDS.west}…${GHANA_BOUNDS.east} east / ${GHANA_BOUNDS.south}…${GHANA_BOUNDS.north} north`;
  },
};

/** Markers for a set of listings, ready for createMap(). */
export function markersForListings(listings, db) {
  return listings
    .map((listing) => {
      const area = db.locations.find((item) => item.id === listing.locationId);
      const point =
        typeof listing.lat === 'number' && typeof listing.lng === 'number'
          ? { lat: listing.lat, lng: listing.lng }
          : coordsFor({ slug: area ? area.slug : '' });
      if (!point) return null;
      return {
        id: listing.id,
        lat: point.lat,
        lng: point.lng,
        title: listing.title,
        href: `#/listing/${listing.slug}`,
        group: area ? area.name : 'Ghana',
        meta: `${listing.providerName} · ${listing.subcategory}`,
      };
    })
    .filter(Boolean);
}
