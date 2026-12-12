/* ==========================================================================
   Zumah, browse / search view
   Filter state is held entirely in the URL hash, so every result set is
   shareable, bookmarkable and survives a reload.
   ========================================================================== */

import { get } from './store.js';
import { debounce, esc, paginate } from './util.js';
import {
  emptyState,
  fromHtml,
  icon,
  listingCard,
  pagination,
} from './components.js';
import { SORT_OPTIONS, filterListings } from './query.js';
import { coordsFor } from './geo.js';
import { createMap, markersForListings } from './map.js';
import { navigate, replaceQuery } from './router.js';
import {
  cardContext,
  categorySelectOptions,
  locationSelectOptions,
} from './views.js';

const PRICE_BUCKETS = [
  { value: '', label: 'Any price' },
  { value: 'under500', label: 'Under GH₵500' },
  { value: '500to1500', label: 'GH₵500 – 1,500' },
  { value: 'over1500', label: 'Over GH₵1,500' },
  { value: 'quote', label: 'Quote on request' },
];

// Preserve the panel through automatic query updates. Explicit Apply closes it.
let reopenFilters = false;
export function browseView(context) {
  const db = get();
  const query = context.query || {};
  const settings = db.settings.admin?.listings || {};
  const nearLocation = db.locations.find((item) => item.id === query.near);
  const centre = nearLocation
    ? coordsFor({ slug: nearLocation.slug }) || coordsFor({ slug: nearLocation.parentId })
    : null;
  const radiusKm = Number(query.radius) || 0;
  const results = filterListings(db.listings, {
    ...query,
    centre,
    radiusKm,
  });
  const pager = paginate(
    results,
    Number(query.page) || 1,
    Number(settings.perPage) || db.settings.listingsPerPage || 9
  );
  const requestedView = query.view || settings.defaultView || db.settings.defaultView;
  const viewMode = ['list', 'map'].includes(requestedView) ? requestedView : 'grid';

  const activeCategory = db.categories.find((c) => c.slug === query.category);
  const activeLocation = db.locations.find((l) => l.id === query.location);
  const heading = activeCategory
    ? activeCategory.name
    : activeLocation
    ? `Services in ${activeLocation.name}`
    : 'Browse services';

  const view = fromHtml(`
    <div class="view view--browse">
      <div class="page-head">
        <div class="container">
          <h1>${esc(heading)}</h1>
          <p class="page-head__meta">
            ${results.length} ${results.length === 1 ? 'listing' : 'listings'}${
    activeLocation ? ` in ${esc(activeLocation.name)}` : ' across Ghana'
  }${query.q ? ` matching “${esc(query.q)}”` : ''}
          </p>
        </div>
      </div>

      <div class="container browse-layout">
        <button class="btn filter-toggle" type="button" aria-expanded="false" aria-controls="filters">Search and filters</button>
        <form class="filters" id="filters" role="search">
          <div class="filters__group">
            <label for="f-q">Keyword</label>
            <input id="f-q" name="q" type="search" autocomplete="off"
              value="${esc(query.q || '')}" placeholder="Plumber, catering, CCTV…">
          </div>
          <div class="filters__group">
            <label for="f-category">Category</label>
            <select id="f-category" name="category">
              <option value="">All categories</option>
              ${categorySelectOptions(db, query.category)}
            </select>
          </div>
          <div class="filters__group">
            <label for="f-location">Location</label>
            <select id="f-location" name="location">
              <option value="">All of Ghana</option>
              ${locationSelectOptions(db, query.location)}
            </select>
          </div>
          <div class="filters__group">
            <span class="filters__legend">Budget</span>
            ${PRICE_BUCKETS.map(
              (bucket) => `
              <label class="filters__check">
                <input type="radio" name="price" value="${bucket.value}"
                  ${(query.price || '') === bucket.value ? 'checked' : ''}>
                ${esc(bucket.label)}
              </label>`
            ).join('')}
          </div>
          <div class="filters__group">
            <span class="filters__legend">Trust</span>
            <label class="filters__check">
              <input type="checkbox" name="verified" value="1"
                ${query.verified === '1' ? 'checked' : ''}>
              Verified providers only
            </label>
            <label class="filters__check">
              <input type="checkbox" name="featured" value="1"
                ${query.featured === '1' ? 'checked' : ''}>
              Featured listings
            </label>
          </div>
          <div class="filters__group">
            <label for="f-rating">Minimum rating</label>
            <select id="f-rating" name="minRating">
              <option value="">Any rating</option>
              ${[4, 4.5, 4.8]
                .map(
                  (value) =>
                    `<option value="${value}"${
                      query.minRating === String(value) ? ' selected' : ''
                    }>${value.toFixed(1)} and above</option>`
                )
                .join('')}
            </select>
          </div>
          <div class="filters__group">
            <span class="filters__legend">Distance</span>
            <label class="visually-hidden" for="f-near">Measure from</label>
            <select id="f-near" name="near">
              <option value="">Anywhere in Ghana</option>
              ${locationSelectOptions(db, query.near)}
            </select>
            <label class="visually-hidden" for="f-radius">Radius</label>
            <select id="f-radius" name="radius">
              ${[5, 10, 25, 50, 100]
                .map(
                  (value) =>
                    `<option value="${value}"${
                      String(radiusKm) === String(value) ? ' selected' : ''
                    }>Within ${value} km</option>`
                )
                .join('')}
            </select>
            <p class="filters__hint">Straight-line distance over sample coordinates.</p>
          </div>
          <button class="btn btn--primary btn--block" type="submit">Apply filters</button>
          <button class="btn btn--ghost btn--block" type="button" id="f-reset">Clear all</button>
        </form>

        <div class="results">
          <div class="toolbar">
            <label class="visually-hidden" for="f-sort">Sort by</label>
            <select id="f-sort" aria-label="Sort by">
              ${SORT_OPTIONS.map(
                (option) =>
                  `<option value="${option.value}"${
                    (query.sort || 'featured') === option.value ? ' selected' : ''
                  }>${esc(option.label)}</option>`
              ).join('')}
            </select>
            <div class="toolbar__spacer"></div>
            <div class="view-toggle" role="group" aria-label="Layout">
              <button type="button" data-view="grid" aria-pressed="${
                viewMode === 'grid'
              }" aria-label="Grid view">${icon('fa-table-cells-large')}</button>
              <button type="button" data-view="list" aria-pressed="${
                viewMode === 'list'
              }" aria-label="List view">${icon('fa-list')}</button>
              <button type="button" data-view="map" aria-pressed="${
                viewMode === 'map'
              }" aria-label="Map view">${icon('fa-map-location-dot')}</button>
            </div>
          </div>
          <div class="results__split${viewMode === 'map' ? ' results__split--map' : ''}">
            <div class="results__map${viewMode === 'map' ? '' : ' is-hidden'}" id="map-slot"></div>
            <div id="results"></div>
          </div>
        </div>
      </div>
    </div>
  `);

  const form = view.querySelector('#filters');
  const toggle = view.querySelector('.filter-toggle');
  if (reopenFilters || history.state?.filtersOpen) {
    reopenFilters = false;
    toggle.setAttribute('aria-expanded', 'true');
    toggle.textContent = 'Close filters';
  }
  toggle.onclick = () => {
    const open = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!open));
    toggle.textContent = open ? 'Search and filters' : 'Close filters';
    history.replaceState({ ...history.state, filtersOpen: !open }, '');
    if (!open) form.querySelector('input').focus({preventScroll:true});
  };
  const sortSelect = view.querySelector('#f-sort');

  const apply = () => {
    if (!form.isConnected) return;
    reopenFilters = toggle.getAttribute('aria-expanded') === 'true';
    const params = new URLSearchParams();
    new FormData(form).forEach((value, key) => {
      if (!value) return;
      params.set(key, String(value));
    });
    if (sortSelect.value && sortSelect.value !== 'featured') {
      params.set('sort', sortSelect.value);
    }
    if (query.view) params.set('view', viewMode);
    navigate(`/browse${params.toString() ? `?${params}` : ''}`);
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    toggle.setAttribute('aria-expanded', 'false');
    history.replaceState({ ...history.state, filtersOpen: false }, '');
    apply();
  });

  view.querySelector('#f-q').addEventListener('input', debounce(apply, 340));
  form
    .querySelectorAll('input[type="radio"], input[type="checkbox"], select')
    .forEach((input) => input.addEventListener('change', apply));
  sortSelect.addEventListener('change', apply);
  view.querySelector('#f-reset').addEventListener('click', () => navigate('/browse'));

  view.querySelectorAll('[data-view]').forEach((button) => {
    button.addEventListener('click', () => {
      const next = { ...query, view: button.dataset.view };
      delete next.page;
      replaceQuery(next);
    });
  });

  const resultsEl = view.querySelector('#results');
  const mapSlot = view.querySelector('#map-slot');
  let map = null;

  if (!pager.total) {
    resultsEl.append(
      emptyState({
        title: 'No listings match those filters',
        text: 'Try removing a filter, widening the location, or searching for a different trade.',
        iconName: 'fa-magnifying-glass',
        action: { label: 'Clear all filters', href: '#/browse' },
      })
    );
  } else {
    const grid = fromHtml(
      `<div class="grid${
        viewMode === 'list' || viewMode === 'map' ? ' grid--list' : ''
      }"></div>`
    );
    if (viewMode === 'grid') {
      grid.classList.add('browse-grid');
      grid.style.setProperty('--browse-columns', String(Math.max(1, Math.min(6, Math.trunc(Number(settings.columns) || 3)))));
    }
    pager.items.forEach((listing) => {
      const card = listingCard(listing, {
        ...cardContext(db, listing),
        distanceKm: listing.distanceKm,
      });
      card.dataset.reveal = '';
      card.dataset.listingId = listing.id;
      grid.append(card);
    });
    resultsEl.append(grid);

    const pagerNode = pagination(pager, (page) =>
      replaceQuery({ ...query, page: page === 1 ? '' : String(page) })
    );
    if (pagerNode) resultsEl.append(pagerNode);

    if (viewMode === 'map') {
      map = createMap({
        markers: markersForListings(results, db),
        centre,
        radiusKm,
        zoom: centre ? 1.7 : 1,
        focusOnCentre: Boolean(centre),
        clustering: !centre ? true : results.length > 12,
        onSelect: (id) => {
          const card = grid.querySelector(`[data-listing-id="${id}"]`);
          if (!card) return;
          card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          card.classList.add('is-flashing');
          setTimeout(() => card.classList.remove('is-flashing'), 1200);
        },
      });
      mapSlot.append(map.node);

      grid.querySelectorAll('[data-listing-id]').forEach((card) => {
        const id = card.dataset.listingId;
        const focus = () => map && map.setHighlight(id);
        card.addEventListener('mouseenter', focus);
        card.addEventListener('focusin', focus);
      });

      if (typeof context.setCleanup === 'function') {
        context.setCleanup(() => {
          if (map) map.destroy();
          map = null;
        });
      }
    }
  }

  /* The toolbar shows a hint when a radius filter is doing the work. */
  if (centre && radiusKm) {
    const note = fromHtml(
      `<p class="results__note">${icon('fa-location-crosshairs')} Showing listings within ${radiusKm} km of ${esc(
        nearLocation.name
      )} · <a href="#/browse?${new URLSearchParams({
        ...(query.q ? { q: query.q } : {}),
        ...(query.category ? { category: query.category } : {}),
        ...(query.view ? { view: query.view } : {}),
      })}">clear distance</a></p>`
    );
    resultsEl.prepend(note);
  }

  return view;
}

