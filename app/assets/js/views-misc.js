/* ==========================================================================
   Zumah — misc views: prototype status, 404
   ========================================================================== */

import { get, stats } from './store.js';
import { esc, formatDateTime, number } from './util.js';
import { fromHtml, icon } from './components.js';

const MILESTONES = [
  {
    id: 'M0',
    title: 'Scaffold, assets and documentation',
    state: 'done',
    note: 'Design tokens, deterministic seed, router, header/footer, Font Awesome vendored, brand wordmark derived from the client logo.',
  },
  {
    id: 'M1',
    title: 'Home and browse/search',
    state: 'done',
    note: 'Six-section homepage plus URL-driven search, filters, sorting, grid/list layouts and pagination.',
  },
  {
    id: 'M2',
    title: 'Listing detail and provider pages',
    state: 'done',
    note: 'Detail page with contact reveal, reviews, report, save/compare/share, booking request, claim and review form. Provider profiles live at #/provider/:slug.',
  },
  {
    id: 'M3',
    title: 'Accounts: sign in, register, submit a listing',
    state: 'done',
    note: 'Demo launcher, sign-in with show/hide, registration with optional provider onboarding, mocked session and role guards. Not security — see the warning on #/demo.',
  },
  {
    id: 'M4',
    title: 'Customer dashboard',
    state: 'done',
    note: 'Saved listings, compare table, enquiries, service requests, quotes, bookings, notifications, preferences and support tickets.',
  },
  {
    id: 'M5',
    title: 'Provider dashboard and listing editor',
    state: 'done',
    note: 'My listings, eight-step wizard with map pin-picking, leads, quotes, bookings, promotions, simulated billing, analytics with CSV, verification and media. Public listing pages carry a gallery with lightbox, FAQ and offers blocks.',
  },
  {
    id: 'M6',
    title: 'Admin console',
    state: 'done',
    note: 'Sixteen modules: overview, listings moderation, reviews, reports, claims, verification, categories + custom fields, locations, users, media, enquiries, monetization, schema-generated settings, content, reports & audit, and tools (backup/import/reset).',
  },
  {
    id: 'M7',
    title: 'Map, assistant and editorial',
    state: 'done',
    note: 'Illustrative SVG map with pan/zoom, clustering, radius filtering and pin-picking; deterministic help assistant with a support escalation; client photography across the hero, auth panel and twelve listings. A blog is deliberately out of scope.',
  },
  {
    id: 'M8',
    title: 'QA and acceptance',
    state: 'partial',
    note: '57 automated checks pass and every route has been rendered headlessly; the full click-through against docs/acceptance.md is not complete.',
  },
];

export function statusView() {
  const db = get();
  const info = stats();

  const view = fromHtml(`
    <div class="view view--status">
      <div class="page-head">
        <div class="container">
          <p class="eyebrow">${icon('fa-diagram-project')} Build status</p>
          <h1>Where this prototype stands</h1>
          <p class="page-head__meta">
            Everything below is generated from the local seed database — no server, no network calls.
          </p>
        </div>
      </div>

      <div class="container container--narrow">
        <div class="panel">
          <h2 class="panel__title">Data snapshot</h2>
          <dl class="stat-grid">
            <div><dt>Listings</dt><dd>${number(info.listings)}</dd></div>
            <div><dt>Providers</dt><dd>${number(info.providers)}</dd></div>
            <div><dt>Categories</dt><dd>${number(info.categories)}</dd></div>
            <div><dt>Reviews</dt><dd>${number(info.reviews)}</dd></div>
            <div><dt>Reports</dt><dd>${number(db.reports.length)}</dd></div>
            <div><dt>Storage</dt><dd>${(info.bytes / 1024).toFixed(1)} KB</dd></div>
          </dl>
          <p class="muted">
            Seed captured ${esc(formatDateTime(db.meta.seededAt))} ·
            schema v${esc(String(info.version))} · revision ${esc(String(info.revision))}
          </p>
        </div>

        <ol class="milestones">
          ${MILESTONES.map(
            (milestone) => `
            <li class="milestone milestone--${milestone.state}">
              <span class="milestone__id">${esc(milestone.id)}</span>
              <div>
                <h2>${esc(milestone.title)}</h2>
                <p>${esc(milestone.note)}</p>
              </div>
              <span class="badge badge--status milestone__state">${
                milestone.state === 'done'
                  ? 'Shipped'
                  : milestone.state === 'partial'
                  ? 'In progress'
                  : 'Planned'
              }</span>
            </li>`
          ).join('')}
        </ol>

        <div class="panel">
          <h2 class="panel__title">Known deviations from the source site</h2>
          <ul class="check-list check-list--muted">
            <li>"Similar Properties" is relabelled "Similar services" — the source reused a property template.</li>
            <li>No stock photography ships yet; every image is a deterministic SVG so nothing 404s.</li>
            <li>Phone numbers and email addresses are non-routable placeholders.</li>
            <li>Google Maps and the remote review API from the WordPress build are intentionally absent.</li>
          </ul>
        </div>
      </div>
    </div>
  `);

  return view;
}

export function notFoundView(context) {
  const path = context && context.path ? context.path : '/';
  const view = fromHtml(`
    <div class="view view--404">
      <div class="container container--narrow notfound">
        <p class="eyebrow">${icon('fa-compass')} 404</p>
        <h1>That page is not here</h1>
        <p class="muted">Nothing is served at <code>${esc(path)}</code>. It may have moved, or the link may be mistyped.</p>
        <div class="cluster">
          <a class="btn btn--primary" href="#/browse">Browse services</a>
          <a class="btn" href="#/">Back to home</a>
        </div>
      </div>
    </div>
  `);
  return view;
}
