/* ==========================================================================
   Zumah — public views
   Each view reads the current database and returns a DOM node.
   ========================================================================== */

import { get } from './store.js';
import { artworkFor } from './artwork.js';
import { esc, number } from './util.js';
import { fromHtml, icon, listingCard } from './components.js';
import { catalogueStats, sortListings } from './query.js';
import { navigate } from './router.js';

/* --- Shared helpers ------------------------------------------------------- */

function locationOptions(db, selected = '') {
  return db.locations
    .filter((item) => item.type === 'region')
    .map((region) => {
      const areas = db.locations.filter((item) => item.parentId === region.id);
      return `<optgroup label="${esc(region.name)}">${areas
        .map(
          (area) =>
            `<option value="${esc(area.id)}"${
              area.id === selected ? ' selected' : ''
            }>${esc(area.name)}</option>`
        )
        .join('')}</optgroup>`;
    })
    .join('');
}

function allLocationsOption(db, selected = '') {
  return db.locations
    .filter((item) => item.type === 'region')
    .map((region) => {
      const areas = db.locations.filter((item) => item.parentId === region.id);
      return `<option value="${esc(region.id)}"${
        region.id === selected ? ' selected' : ''
      }>All of ${esc(region.name)}</option>${areas
        .map(
          (area) =>
            `<option value="${esc(area.id)}"${
              area.id === selected ? ' selected' : ''
            }>— ${esc(area.name)}</option>`
        )
        .join('')}`;
    })
    .join('');
}

function categoryOptions(db, selected = '') {
  return db.categories
    .map(
      (category) =>
        `<option value="${esc(category.slug)}"${
          category.slug === selected ? ' selected' : ''
        }>${esc(category.name)}</option>`
    )
    .join('');
}

/** "East Legon" for areas, "Greater Accra" for regions. */
export function locationName(db, id) {
  const loc = db.locations.find((item) => item.id === id);
  return loc ? loc.name : 'Ghana';
}

export function cardContext(db, listing) {
  return {
    category: db.categories.find((item) => item.id === listing.categoryId),
    locationLabel: locationName(db, listing.locationId),
  };
}

export function locationSelectOptions(db, selected = '') {
  return db.locations
    .filter((item) => item.type === 'region')
    .map((region) => {
      const areas = db.locations.filter((item) => item.parentId === region.id);
      return `<option value="${esc(region.id)}"${
        region.id === selected ? ' selected' : ''
      }>All of ${esc(region.name)}</option>${areas
        .map(
          (area) =>
            `<option value="${esc(area.id)}"${
              area.id === selected ? ' selected' : ''
            }>— ${esc(area.name)}</option>`
        )
        .join('')}`;
    })
    .join('');
}

export function categorySelectOptions(db, selected = '') {
  return db.categories
    .map(
      (category) =>
        `<option value="${esc(category.slug)}"${
          category.slug === selected ? ' selected' : ''
        }>${esc(category.name)}</option>`
    )
    .join('');
}

function renderGrid(container, listings, db) {
  container.innerHTML = '';
  listings.forEach((listing) => {
    const card = listingCard(listing, cardContext(db, listing));
    card.dataset.reveal = '';
    container.append(card);
  });
}

/* --- Home ----------------------------------------------------------------- */

export function homeView() {
  const db = get();
  const { settings, categories, listings } = db;
  const stats = catalogueStats(db);

  const featured = sortListings(
    listings.filter((item) => item.featured),
    'rating'
  ).slice(0, settings.home.featuredCount);
  const newest = sortListings(listings, 'newest').slice(0, 6);
  const topCategories = categories
    .slice()
    .sort((a, b) => b.listingCount - a.listingCount || a.sort - b.sort)
    .slice(0, 8);

  const heroArt = artworkFor('zumah-hero', { width: 1600, height: 900 });
  const heroPhotos = [
    {
      src: 'assets/images/photos/hero-gardening.jpg',
      label: 'Gardening crew, East Legon',
      tall: true,
    },
    {
      src: 'assets/images/photos/hero-welding.jpg',
      label: 'Welding workshop, Accra',
      tall: false,
    },
    {
      src: 'assets/images/photos/hero-ac-repair.jpg',
      label: 'AC servicing, Accra',
      tall: false,
    },
  ];
  const popularQueries = ['AC servicing', 'Plumber', 'Braiding', 'Catering', 'Welding', 'Tutoring'];

  const view = fromHtml(`
    <div class="view view--home">
      <section class="hero">
        <img class="hero__art" src="${heroArt}" alt="" width="1600" height="900">
        <div class="hero__scrim"></div>
        <div class="container">
          <div class="hero__grid">
            <div class="hero__inner">
              <p class="eyebrow hero__eyebrow">${icon('fa-circle-check')} ${esc(
    settings.home.eyebrow
  )}</p>
              <h1 class="hero__title">${esc(settings.home.heading)}</h1>
              <p class="hero__lead">${esc(settings.home.lead)}</p>
              <form class="hero__search" id="hero-search" role="search">
                <label class="visually-hidden" for="hero-q">Search services</label>
                <input id="hero-q" name="q" type="search" autocomplete="off"
                  placeholder="${esc(settings.home.searchPlaceholder)}">
                <label class="visually-hidden" for="hero-location">Location</label>
                <select id="hero-location" name="location">
                  <option value="">All of Ghana</option>
                  ${locationOptions(db)}
                </select>
                <button class="btn btn--primary" type="submit">${icon(
                  'fa-magnifying-glass'
                )} Search</button>
              </form>
              <div class="hero__chips" aria-label="Popular searches">
                <span class="hero__chips-label">Popular now</span>
                ${popularQueries
                  .map(
                    (term) =>
                      `<a class="chip" href="#/browse?q=${encodeURIComponent(term)}">${esc(term)}</a>`
                  )
                  .join('')}
              </div>
              <div class="hero__meta">
                <div class="hero__stat"><strong data-count="${stats.listings}">${
    number(stats.listings)
  }</strong><span>Live listings</span></div>
                <div class="hero__stat"><strong data-count="${stats.providers}">${
    number(stats.providers)
  }</strong><span>Providers</span></div>
                <div class="hero__stat"><strong data-count="${stats.categories}">${
    number(stats.categories)
  }</strong><span>Categories</span></div>
                <div class="hero__stat"><strong data-count="${stats.areas}">${
    number(stats.areas)
  }</strong><span>Areas covered</span></div>
              </div>
            </div>

            <div class="hero__mosaic" aria-label="Recent work from Zumah providers">
              ${heroPhotos
                .map(
                  (photo, index) => `
                <figure class="hero__tile${photo.tall ? ' hero__tile--tall' : ''}"
                  style="--tile-delay:${index * 140}ms">
                  <img src="${esc(photo.src)}" alt="${esc(photo.label)}"
                    width="1400" height="${photo.tall ? 1750 : 1050}">
                  <figcaption>${esc(photo.label)}</figcaption>
                </figure>`
                )
                .join('')}
            </div>
          </div>
        </div>
      </section>


      <section class="section">
        <div class="container">
          <div class="section__head">
            <div>
              <p class="eyebrow">Browse by trade</p>
              <h2>What do you need doing?</h2>
              <p>${categories.length} categories, each with providers who work in your area.</p>
            </div>
            <a class="btn" href="#/categories">All categories ${icon(
              'fa-arrow-right'
            )}</a>
          </div>
          <div class="category-grid">
            ${topCategories
              .map(
                (category) => `
              <a class="category-tile" href="#/category/${esc(category.slug)}">
                <span class="category-tile__icon">${icon(category.icon)}</span>
                <span class="category-tile__body">
                  <strong>${esc(category.name)}</strong>
                  <small>${category.listingCount} ${
                  category.listingCount === 1 ? 'listing' : 'listings'
                }</small>
                </span>
              </a>`
              )
              .join('')}
          </div>
        </div>
      </section>

      <section class="section section--sunken">
        <div class="container">
          <div class="section__head">
            <div>
              <p class="eyebrow">Featured this week</p>
              <h2>Providers worth calling first</h2>
              <p>Chosen for response time and review scores, not for how much they paid.</p>
            </div>
            <a class="btn" href="#/browse">Browse all ${icon('fa-arrow-right')}</a>
          </div>
          <div class="grid" id="home-featured"></div>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="section__head">
            <div>
              <p class="eyebrow">How Zumah works</p>
              <h2>Three steps, no middleman</h2>
            </div>
          </div>
          <div class="steps">
            ${settings.home.steps
              .map(
                (step, index) => `
              <div class="step">
                <span class="step__number">0${index + 1}</span>
                <span class="step__icon">${icon(step.icon)}</span>
                <h3>${esc(step.title)}</h3>
                <p>${esc(step.text)}</p>
              </div>`
              )
              .join('')}
          </div>
        </div>
      </section>

      <section class="section section--sunken">
        <div class="container">
          <div class="section__head">
            <div>
              <p class="eyebrow">Just added</p>
              <h2>Newest listings</h2>
            </div>
            <a class="btn" href="#/browse?sort=newest">See more ${icon(
              'fa-arrow-right'
            )}</a>
          </div>
          <div class="grid" id="home-newest"></div>
        </div>
      </section>
    </div>
  `);

  renderGrid(view.querySelector('#home-featured'), featured, db);
  renderGrid(view.querySelector('#home-newest'), newest, db);

  view.querySelector('#hero-search').addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    const q = String(data.get('q') || '').trim();
    const location = String(data.get('location') || '');
    if (q) params.set('q', q);
    if (location) params.set('location', location);
    navigate(`/browse${params.toString() ? `?${params}` : ''}`);
  });

  return view;
}
