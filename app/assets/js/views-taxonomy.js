/* ==========================================================================
   Zumah — taxonomy views: category index, single category, locations
   ========================================================================== */

import { get } from './store.js';
import { esc, number } from './util.js';
import {
  breadcrumbs,
  emptyState,
  fromHtml,
  icon,
  listingCard,
  providerCard,
} from './components.js';
import { filterListings, providerDirectory, sortListings } from './query.js';
import { cardContext } from './views.js';

export function categoriesView() {
  const db = get();
  const view = fromHtml(`
    <div class="view view--categories">
      <div class="page-head">
        <div class="container">
          <h1>Every category on Zumah</h1>
          <p class="page-head__meta">${db.categories.length} categories, ${number(
    db.listings.length
  )} listings in total.</p>
        </div>
      </div>
      <div class="container">
        <div class="category-list">
          ${db.categories
            .map(
              (category) => `
            <section class="category-card">
              <div class="category-card__head">
                <span class="category-card__icon">${icon(category.icon)}</span>
                <div>
                  <h2><a href="#/category/${esc(category.slug)}">${esc(
                category.name
              )}</a></h2>
                  <p>${esc(category.blurb)}</p>
                </div>
                <span class="badge badge--status">${category.listingCount} ${
                category.listingCount === 1 ? 'listing' : 'listings'
              }</span>
              </div>
              <ul class="category-card__subs">
                ${category.subcategories
                  .map(
                    (sub) =>
                      `<li><a href="#/browse?category=${esc(
                        category.slug
                      )}&q=${encodeURIComponent(sub.name)}">${esc(
                        sub.name
                      )}</a></li>`
                  )
                  .join('')}
              </ul>
            </section>`
            )
            .join('')}
        </div>
      </div>
    </div>
  `);
  return view;
}

export function categoryView(context) {
  const db = get();
  const category = db.categories.find((item) => item.slug === context.params.slug);

  if (!category) return null;

  const listings = sortListings(
    filterListings(db.listings, { category: category.slug }),
    'featured'
  );
  const providers = db.providers.filter((provider) =>
    provider.categoryIds.includes(category.id)
  );

  const view = fromHtml(`
    <div class="view view--category">
      <div class="page-head">
        <div class="container">
          <p class="eyebrow">${icon(category.icon)} Category</p>
          <h1>${esc(category.name)}</h1>
          <p class="page-head__meta">${esc(category.blurb)} ${listings.length} ${
    listings.length === 1 ? 'listing' : 'listings'
  } from ${providers.length} ${providers.length === 1 ? 'provider' : 'providers'}.</p>
          <div class="cluster" style="margin-top:var(--s-4)">
            ${category.subcategories
              .map(
                (sub) =>
                  `<a class="chip" href="#/browse?category=${esc(
                    category.slug
                  )}&q=${encodeURIComponent(sub.name)}">${esc(sub.name)}</a>`
              )
              .join('')}
          </div>
        </div>
      </div>
      <div class="container">
        <div class="section__head">
          <h2>${esc(category.name)} listings</h2>
          <a class="btn" href="#/browse?category=${esc(category.slug)}">Filter in browse ${
    ''
  }${icon('fa-sliders')}</a>
        </div>
        <div class="grid" id="category-grid"></div>
      </div>
    </div>
  `);

  const grid = view.querySelector('#category-grid');
  if (!listings.length) {
    grid.append(
      emptyState({
        title: 'Nothing listed here yet',
        text: 'This category has no published listings in the demo data.',
        iconName: category.icon,
        action: { label: 'Browse all services', href: '#/browse' },
      })
    );
  } else {
    listings.forEach((listing) => {
      grid.append(listingCard(listing, cardContext(db, listing)));
    });
  }

  /* Breadcrumb strip is appended after creation so it keeps its own markup. */
  const head = view.querySelector('.page-head .container');
  head.prepend(
    breadcrumbs([
      { label: 'Home', href: '#/' },
      { label: 'Categories', href: '#/categories' },
      { label: category.name },
    ])
  );

  return view;
}

export function providersView() {
  const db = get();
  const providers = providerDirectory(db).map((provider) => ({
    ...provider,
    locationLabel: (() => {
      const loc = db.locations.find((item) => item.id === provider.locationId);
      return loc ? loc.name : '';
    })(),
  }));

  const view = fromHtml(`
    <div class="view view--providers">
      <div class="page-head">
        <div class="container">
          <h1>Providers on Zumah</h1>
          <p class="page-head__meta">${providers.length} verified businesses and independent trades, ${number(
    db.listings.length
  )} listings between them.</p>
        </div>
      </div>
      <div class="container">
        <div class="provider-list" id="provider-list"></div>
      </div>
    </div>
  `);

  const list = view.querySelector('#provider-list');
  providers.forEach((provider) => {
    list.append(
      providerCard(provider, { locationLabel: provider.locationLabel })
    );
  });
  return view;
}

export function locationsView() {
  const db = get();
  const regions = db.locations.filter((item) => item.type === 'region');
  const areas = db.locations.filter((item) => item.type === 'area');

  const view = fromHtml(`
    <div class="view view--locations">
      <div class="page-head">
        <div class="container">
          <h1>Where we cover</h1>
          <p class="page-head__meta">${regions.length} regions · ${areas.length} areas, with listings in every one of them.</p>
        </div>
      </div>
      <div class="container">
        <div class="location-grid">
          ${regions
            .map((region) => {
              const regionAreas = areas.filter((area) => area.parentId === region.id);
              const total = db.listings.filter(
                (listing) => listing.regionId === region.id
              ).length;
              return `
              <section class="location-card">
                <div class="location-card__head">
                  <h2><a href="#/browse?location=${esc(region.id)}">${esc(
                region.name
              )}</a></h2>
                  <span class="badge badge--status">${total} ${
                total === 1 ? 'listing' : 'listings'
              }</span>
                </div>
                <ul class="location-card__areas">
                  ${regionAreas
                    .map(
                      (area) => `
                    <li>
                      <a href="#/browse?location=${esc(area.id)}">${esc(area.name)}</a>
                      <span>${area.total}</span>
                    </li>`
                    )
                    .join('')}
                </ul>
              </section>`;
            })
            .join('')}
        </div>
      </div>
    </div>
  `);
  return view;
}

