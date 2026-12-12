import { wireRail } from './navigation.js';
/* ==========================================================================
   Zumah, customer and provider dashboard
   One shell, tabs filtered by role and by the admin "hidden tabs" setting.
   Every card links to the filtered list underneath it.
   ========================================================================== */

import { esc, money, formatDate, timeAgo, truncate, number } from './util.js';
import { fromHtml, icon, emptyState, toast, openModal, closeModal } from './components.js';
import { imageFor } from './artwork.js';
import { get, update } from './store.js';
import { currentUser, currentProvider, requireSignIn } from './auth.js';
import { restrictedView } from './views-auth.js';
import { navigate } from './router.js';
import {
  toggleFavorite,
  isFavorite,
  toggleCompare,
  compareIds,
  clearCompare,
  COMPARE_LIMIT,
  setEnquiryStatus,
  replyToEnquiry,
  submitQuote,
  decideQuote,
  closeRequest,
  setBookingStatus,
  buyPlan,
  buyFeatured,
  simulateFailedPayment,
  refundOrder,
  setListingStatus,
  duplicateListing,
  renewListing,
  saveProfile,
  savePreferences,
  markAllNotificationsRead,
  setNotificationRead,
  createTicket,
  submitVerification,
  eventSummary,
} from './account-data.js';

const TABS = [
  { key: 'overview', label: 'Overview', icon: 'fa-gauge-high' },
  { key: 'listings', label: 'My listings', icon: 'fa-rectangle-list', roles: ['provider'] },
  { key: 'add', label: 'Add listing', icon: 'fa-circle-plus', roles: ['provider'] },
  { key: 'saved', label: 'Saved listings', icon: 'fa-bookmark' },
  { key: 'compare', label: 'Compare', icon: 'fa-scale-balanced' },
  { key: 'enquiries', label: 'Enquiries', icon: 'fa-inbox' },
  { key: 'requests', label: 'Service requests', icon: 'fa-clipboard-list' },
  { key: 'quotes', label: 'Quotes', icon: 'fa-file-invoice-dollar' },
  { key: 'bookings', label: 'Bookings', icon: 'fa-calendar-check' },
  { key: 'promotions', label: 'Promotions', icon: 'fa-bullhorn', roles: ['provider'] },
  { key: 'billing', label: 'Plans & billing', icon: 'fa-credit-card', roles: ['provider'] },
  { key: 'analytics', label: 'Analytics', icon: 'fa-chart-line', roles: ['provider'] },
  { key: 'verification', label: 'Verification', icon: 'fa-certificate', roles: ['provider'] },
  { key: 'media', label: 'Media', icon: 'fa-images', roles: ['provider'] },
  { key: 'profile', label: 'My profile', icon: 'fa-user-pen' },
  { key: 'preferences', label: 'Preferences', icon: 'fa-sliders' },
  { key: 'notifications', label: 'Notifications', icon: 'fa-bell' },
  { key: 'support', label: 'Support', icon: 'fa-life-ring' },
];

/** Tabs the current user may see, after admin visibility settings. */
export function visibleTabs(user) {
  const hidden = (get().settings.admin.dashboard.hiddenTabs || []).filter(
    (key) => key !== 'overview'
  );
  const rank = user ? user.role : 'customer';
  return TABS.filter((tab) => {
    if (tab.roles && !tab.roles.includes(rank)) return false;
    if (hidden.includes(tab.key)) return false;
    return true;
  });
}

/* --- Small presentational helpers ----------------------------------------- */

export function statCard(label, value, note, href) {
  const glyph = [
    [/pending|awaiting/i, 'clock'], [/user/i, 'user'], [/notice/i, 'bell'],
    [/report/i, 'flag'], [/revenue|order|fee|ledger/i, 'credit-card'],
    [/view|analytics/i, 'eye'], [/booking/i, 'calendar-check'],
    [/enquir|request|contact/i, 'envelope'], [/saved/i, 'bookmark']
  ].find(([pattern]) => pattern.test(label))?.[1] || 'rectangle-list';
  const body = `
    <span class="metric-icon"><i class="fa-regular fa-${glyph}" aria-hidden="true"></i></span>
    <p class="stat__label">${esc(label)}</p>
    <p class="stat__value">${esc(String(value))}</p>
    ${note ? `<p class="stat__note">${esc(note)}</p>` : ''}`;
  return href
    ? `<a class="stat stat--link" href="${esc(href)}">${body}</a>`
    : `<div class="stat">${body}</div>`;
}

export function statusChip(status) {
  const map = {
    published: 'good',
    active: 'good',
    confirmed: 'good',
    paid: 'good',
    completed: 'good',
    replied: 'good',
    approved: 'good',
    pending: 'warn',
    requested: 'warn',
    quoted: 'warn',
    open: 'warn',
    draft: 'muted',
    new: 'info',
    read: 'muted',
    archived: 'muted',
    closed: 'muted',
    expired: 'muted',
    failed: 'bad',
    rejected: 'bad',
    declined: 'bad',
    cancelled: 'bad',
  };
  return `<span class="badge badge--${map[status] || 'muted'}">${esc(status)}</span>`;
}

export function dashTable(headers, rows, emptyText) {
  if (!rows.length) return `<p class="table-empty">${esc(emptyText)}</p>`;
  return `
    <div class="table-wrap" tabindex="0" role="region" aria-label="${esc(headers.join(', '))}">
      <table class="table">
        <thead><tr>${headers
          .map((head) => `<th scope="col">${esc(head)}</th>`)
          .join('')}</tr></thead>
        <tbody>${rows.map(row => {
          let column = 0;
          return row.replace(/<td(?=[ >])/g, () => `<td data-label="${esc(headers[column++] || '')}"`);
        }).join('')}</tbody>
      </table>
    </div>`;
}

function listingById(id) {
  return get().listings.find((item) => item.id === id) || null;
}

/* --- Shell ---------------------------------------------------------------- */

export function accountView(context) {
  const guardResult = requireSignIn();
  if (!guardResult.ok) return restrictedView({ reason: 'signin', needs: 'your dashboard' });

  const user = guardResult.user;
  const tabs = visibleTabs(user);
  const requested = context.params.tab || 'overview';
  const allowed = tabs.some((tab) => tab.key === requested);
  if (!allowed) {
    return restrictedView({
      reason: 'hidden',
      user,
      needs: `${requested} (hidden for your role by the dashboard settings)`,
    });
  }

  const node = fromHtml(`
    <div class="dash">
      <aside class="dash__side">
        <div class="dash__who">
          <p class="dash__eyebrow">Signed in as</p>
          <p class="dash__name">${esc(user.name)}</p>
          <p class="dash__role">${esc(user.role)}${user.providerId ? ' · provider profile' : ''}</p>
        </div>
        <nav class="dash__nav" aria-label="Dashboard">
          ${tabs
            .map(
              (tab) => `<a href="#/account/${tab.key}" ${
                tab.key === requested ? 'aria-current="page"' : ''
              }>${icon(tab.icon)}<span>${esc(tab.label)}</span></a>`
            )
            .join('')}
        </nav>
        <a class="btn btn--ghost btn--sm" href="#/demo">${icon('fa-people-group')} Switch role</a>
      </aside>
      <div class="dash__main" id="dash-main"></div>
    </div>
  `);

  wireRail(node);
  const main = node.querySelector('#dash-main');
  const render = (child) => {
    main.innerHTML = '';
    main.append(child instanceof Node ? child : fromHtml(String(child)));
  };

  const views = {
    overview: overviewTab,
    saved: savedTab,
    compare: compareTab,
    enquiries: enquiriesTab,
    requests: requestsTab,
    quotes: quotesTab,
    bookings: bookingsTab,
    listings: listingsTab,
    promotions: promotionsTab,
    billing: billingTab,
    analytics: analyticsTab,
    verification: verificationTab,
    media: mediaTab,
    profile: profileTab,
    preferences: preferencesTab,
    notifications: notificationsTab,
    support: supportTab,
  };

  if (requested === 'add') {
    render(
      fromHtml(`<div class="card stack">
        <h1>Add a listing</h1>
        <p class="page__lead">The wizard runs on its own route so a refresh keeps your place.</p>
        <a class="btn btn--primary" href="#/account/wizard">${icon(
          'fa-arrow-right'
        )} Start the eight-step wizard</a>
      </div>`)
    );
  } else {
    render(views[requested](user));
  }
  return node;
}

/* --- Overview -------------------------------------------------------------- */

function overviewTab(user) {
  const db = get();
  const mine = user.providerId
    ? db.listings.filter((item) => item.providerId === user.providerId)
    : [];
  const myEnquiries = db.enquiries.filter((row) => row.providerId === user.providerId);
  const newEnquiries = myEnquiries.filter((row) => row.status === 'new').length;
  const myRequests = db.serviceRequests.filter((row) => row.customerId === user.id);
  const openRequests = myRequests.filter((row) => ['open', 'quoted'].includes(row.status)).length;
  const upcoming = db.bookings.filter(
    (row) =>
      (row.providerId === user.providerId || row.customerId === user.id) &&
      ['requested', 'confirmed'].includes(row.status)
  ).length;
  const saved = db.favorites.filter((row) => row.userId === user.id).length;
  const unread = db.notifications.filter((row) => row.userId === user.id && !row.read).length;
  const pending = mine.filter((item) => item.status === 'pending').length;
  const unpublished = mine.filter((item) => item.status !== 'published').length;
  const isProvider = Boolean(user.providerId);
  const summary = isProvider
    ? eventSummary({ providerId: user.providerId, days: 30 })
    : { views: 0, contacts: 0 };

  const stats = isProvider
    ? [
        statCard('Live listings', mine.filter((item) => item.status === 'published').length, `${unpublished} not live`, '#/account/listings?status=published'),
        statCard('Awaiting review', pending, 'Moderation queue', '#/account/listings?status=pending'),
        statCard('New enquiries', newEnquiries, `${myEnquiries.length} total`, '#/account/enquiries'),
        statCard('Upcoming bookings', upcoming, 'Requested + confirmed', '#/account/bookings'),
        statCard('Listing views (30d)', number(summary.views), `${number(summary.contacts)} contact clicks`, '#/account/analytics'),
        statCard('Unread notices', unread, 'Notifications', '#/account/notifications'),
      ].join('')
    : [
        statCard('Saved listings', saved, `Compare holds ${compareIds().length}/${COMPARE_LIMIT}`, '#/account/saved'),
        statCard('Open requests', openRequests, `${myRequests.length} total`, '#/account/requests'),
        statCard('Upcoming bookings', upcoming, 'Requested + confirmed', '#/account/bookings'),
        statCard('Unread notices', unread, 'Notifications', '#/account/notifications'),
      ].join('');

  const recent = isProvider
    ? dashTable(
        ['Listing', 'Status', 'Views', 'Updated'],
        mine.slice(0, 5).map(
          (item) => `<tr>
            <td><a href="#/listing/${esc(item.slug)}">${esc(item.title)}</a></td>
            <td>${statusChip(item.status)}</td>
            <td>${number(item.views || 0)}</td>
            <td>${esc(formatDate(item.updatedAt))}</td>
          </tr>`
        ),
        'No listings yet, the wizard takes about two minutes.'
      )
    : dashTable(
        ['Request', 'Category', 'Status', 'Created'],
        myRequests.slice(0, 5).map(
          (row) => `<tr>
            <td>${esc(row.title)}</td>
            <td>${esc(row.categoryName)}</td>
            <td>${statusChip(row.status)}</td>
            <td>${esc(formatDate(row.createdAt))}</td>
          </tr>`
        ),
        'No service requests yet.'
      );

  return fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>Overview</h1>
          <p class="page__lead">${esc(
            isProvider
              ? 'Manage your services, enquiries and bookings.'
              : 'Your saved services, requests and appointments.'
          )}</p>
        </div>
        <div class="cluster">
          ${
            isProvider && visibleTabs(user).some(tab => tab.key === 'add')
              ? `<a class="btn btn--primary btn--sm" href="#/account/wizard">${icon('fa-circle-plus')} Add listing</a>`
              : ''
          }
          <a class="btn btn--sm" href="#/browse">${icon('fa-magnifying-glass')} Browse services</a>
        </div>
      </header>
      <div class="stat-grid">${stats}</div>
      <section class="card">
        <div class="card__head">
          <h2>${isProvider ? 'Recent listings' : 'Recent requests'}</h2>
          <a class="linklike" href="#/account/${isProvider ? 'listings' : 'requests'}">View all</a>
        </div>
        ${recent}
      </section>
      ${
        user.verifications && !user.verifications.phone
          ? `<div class="callout">${icon('fa-circle-info')} Your phone number is unverified. Verification is simulated and never checks a real number.</div>`
          : ''
      }
    </div>
  `);
}

/* --- Saved listings -------------------------------------------------------- */

function savedTab(user) {
  const db = get();
  const rows = db.favorites
    .filter((row) => row.userId === user.id)
    .map((row) => ({ row, listing: listingById(row.listingId) }))
    .filter((entry) => entry.listing);

  const node = fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>Saved listings</h1>
          <p class="page__lead">${rows.length} saved. Favourites persist across reloads and tabs.</p>
        </div>
        <a class="btn btn--sm" href="#/account/compare">${icon(
          'fa-scale-balanced'
        )} Compare (${compareIds().length})</a>
      </header>
      <div class="saved-list" data-saved></div>
    </div>
  `);

  const host = node.querySelector('[data-saved]');
  if (!rows.length) {
    host.replaceWith(
      emptyState({
        title: 'Nothing saved yet',
        text: 'Tap the bookmark on any listing to keep it here.',
        iconName: 'fa-bookmark',
        action: { label: 'Browse services', href: '#/browse' },
      })
    );
    return node;
  }

  rows.forEach(({ row, listing }) => {
    const price =
      listing.priceType === 'quote' ? 'Quote on request' : money(listing.price, listing.currency);
    const card = fromHtml(`
      <article class="saved-card">
        <div>
          <a class="saved-card__title" href="#/listing/${esc(listing.slug)}">${esc(listing.title)}</a>
          <p class="muted">${esc(listing.categoryName)} · ${esc(listing.providerName)}</p>
          <p class="saved-card__saved">Saved ${esc(timeAgo(row.createdAt))} · ${esc(price)}</p>
        </div>
        <div class="cluster">
          <a class="btn btn--ghost btn--sm" href="#/listing/${esc(listing.slug)}">Open</a>
          <button class="btn btn--ghost btn--sm" type="button" data-remove="${esc(
            listing.id
          )}">Remove</button>
        </div>
      </article>
    `);
    card.querySelector('[data-remove]').addEventListener('click', () => {
      const result = toggleFavorite(listing.id);
      if (!result.ok) {
        toast(result.reason, 'error');
        return;
      }
      card.remove();
      toast('Removed from saved listings', 'info');
    });
    host.append(card);
  });

  return node;
}


/* --- Compare --------------------------------------------------------------- */

function compareTab() {
  const db = get();
  const ids = compareIds();
  const listings = ids.map((id) => listingById(id)).filter(Boolean);

  const node = fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>Compare</h1>
          <p class="page__lead">Up to ${COMPARE_LIMIT} listings, side by side. Missing detail stays visible.</p>
        </div>
        ${listings.length ? '<button class="btn btn--sm" type="button" data-clear>Clear all</button>' : ''}
      </header>
      <div data-compare></div>
      <p class="muted">Compare state is stored per account and survives a reload.</p>
    </div>
  `);

  const host = node.querySelector('[data-compare]');
  node.querySelector('[data-clear]')?.addEventListener('click', () => {
    clearCompare();
    toast('Compare cleared', 'info');
    navigate('#/account/compare');
  });

  if (!listings.length) {
    host.append(
      emptyState({
        title: 'Nothing to compare',
        text: 'Add two or three listings and price, rating, area and response time line up here.',
        iconName: 'fa-scale-balanced',
        action: { label: 'Find services', href: '#/browse' },
      })
    );
    return node;
  }

  const providerOf = (listing) =>
    db.providers.find((item) => item.id === listing.providerId) || {};
  const labels = [
    'Price',
    'Category',
    'Provider',
    'Rating',
    'Reviews',
    'Response time',
    'Verified',
    'Hours',
    'Coverage',
  ];
  const values = (listing) => {
    const provider = providerOf(listing);
    const coverage = (provider.coverage || [])
      .map((id) => (db.locations.find((loc) => loc.id === id) || {}).name)
      .filter(Boolean)
      .join(', ');
    return [
      listing.priceType === 'quote'
        ? 'Quote on request'
        : money(listing.price, listing.currency),
      listing.categoryName,
      listing.providerName,
      `${Number(listing.rating).toFixed(1)} / 5`,
      String(listing.reviewCount || 0),
      `${provider.responseMins || 45} min`,
      listing.verified ? 'Yes' : 'No',
      provider.hours || listing.hours || '–',
      coverage || 'Not stated',
    ];
  };

  host.append(
    fromHtml(`
      <div class="table-wrap" tabindex="0" role="region" aria-label="Listing comparison">
        <table class="table table--compare">
          <thead>
            <tr>
              <th scope="col">Attribute</th>
              ${listings
                .map(
                  (listing) => `<th scope="col">
                    <a href="#/listing/${esc(listing.slug)}">${esc(listing.title)}</a>
                    <button class="linklike" type="button" data-remove="${esc(
                      listing.id
                    )}">Remove</button>
                  </th>`
                )
                .join('')}
            </tr>
          </thead>
          <tbody>
            ${labels
              .map(
                (label, index) => `<tr>
                  <th scope="row">${esc(label)}</th>
                  ${listings
                    .map((listing) => `<td>${esc(values(listing)[index])}</td>`)
                    .join('')}
                </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `)
  );

  host.querySelectorAll('[data-remove]').forEach((button) => {
    button.addEventListener('click', () => {
      toggleCompare(button.dataset.remove);
      navigate('#/account/compare');
    });
  });

  return node;
}


/* --- Enquiries (provider inbox / customer sent) ---------------------------- */

function enquiriesTab(user) {
  const db = get();
  const isProvider = Boolean(user.providerId);
  const rows = isProvider
    ? db.enquiries.filter((row) => row.providerId === user.providerId)
    : db.enquiries.filter((row) => row.fromUserId === user.id);

  const node = fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>Enquiries</h1>
          <p class="page__lead">${
            isProvider
              ? 'Messages written by the contact form. There is no live chat anywhere in this build.'
              : 'What you sent to providers through the contact form.'
          }</p>
        </div>
        <span class="badge badge--info">${rows.filter((row) => row.status === 'new').length} new</span>
      </header>
      <div class="stack" data-list></div>
    </div>
  `);

  const host = node.querySelector('[data-list]');
  if (!rows.length) {
    host.append(
      emptyState({
        title: 'No enquiries yet',
        text: isProvider ? 'Enquiries from the contact form land here.' : 'Send one from any listing.',
        iconName: 'fa-inbox',
      })
    );
    return node;
  }

  rows.forEach((row) => {
    const listing = listingById(row.listingId);
    const card = fromHtml(`
      <article class="card enquiry">
        <div class="card__head">
          <h2>${esc(row.subject)}</h2>
          ${statusChip(row.status)}
        </div>
        <p class="muted">
          ${esc(isProvider ? row.fromName : listing ? listing.providerName : 'Provider')} ·
          ${esc(formatDate(row.createdAt))} · prefers ${esc(row.contactPreference)}
        </p>
        <p>${esc(row.message)}</p>
        ${
          row.reply
            ? `<div class="enquiry__reply"><p class="enquiry__reply-label">Reply</p><p>${esc(
                row.reply
              )}</p></div>`
            : ''
        }
        <div class="cluster">
          ${
            listing
              ? `<a class="btn btn--ghost btn--sm" href="#/listing/${esc(
                  listing.slug
                )}">Open listing</a>`
              : ''
          }
          ${
            isProvider
              ? `<button class="btn btn--ghost btn--sm" type="button" data-reply="${esc(
                  row.id
                )}">Reply</button>
                 <button class="btn btn--ghost btn--sm" type="button" data-archive="${esc(
                   row.id
                 )}">Archive</button>
                 <button class="btn btn--ghost btn--sm" type="button" data-read="${esc(
                   row.id
                 )}">Mark read</button>`
              : ''
          }
        </div>
      </article>
    `);

    card.querySelector('[data-archive]')?.addEventListener('click', () => {
      setEnquiryStatus(row.id, 'archived');
      toast('Enquiry archived', 'info');
      navigate('#/account/enquiries');
    });
    card.querySelector('[data-read]')?.addEventListener('click', () => {
      setEnquiryStatus(row.id, 'read');
      navigate('#/account/enquiries');
    });
    card.querySelector('[data-reply]')?.addEventListener('click', () => {
      openModal({
        title: 'Reply to enquiry',
        body: `<p class="muted">Recorded against the enquiry and written to the demo outbox. Nothing is emailed.</p>
          <label class="field"><span>Reply</span>
          <textarea class="input" id="reply-body" rows="4" maxlength="600"></textarea></label>`,
        actions: [
          { label: 'Cancel' },
          {
            label: 'Send reply',
            tone: 'primary',
            onClick: () => {
              const body = document.getElementById('reply-body').value;
              const result = replyToEnquiry(row.id, body);
              if (!result.ok) {
                toast(result.reason, 'error');
                return;
              }
              toast('Reply recorded', 'success');
              navigate('#/account/enquiries');
            },
          },
        ],
      });
    });

    host.append(card);
  });

  return node;
}


/* --- Service requests ------------------------------------------------------ */

function requestsTab(user) {
  const db = get();
  const isProvider = Boolean(user.providerId);
  const rows = isProvider
    ? db.serviceRequests.filter(
        (row) => (row.matchedProviderIds || []).includes(user.providerId) || row.status === 'awarded'
      )
    : db.serviceRequests.filter((row) => row.customerId === user.id);

  const node = fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>Service requests</h1>
          <p class="page__lead">${
            isProvider
              ? 'Requests matched to your categories. Submit a quote, then wait for the customer.'
              : 'Describe the job once and compare quotes instead of ringing round.'
          }</p>
        </div>
        <a class="btn btn--primary btn--sm" href="#/request">${icon('fa-plus')} New request</a>
      </header>
      <div class="stack" data-list></div>
    </div>
  `);

  const host = node.querySelector('[data-list]');
  if (!rows.length) {
    host.append(
      emptyState({
        title: 'No requests',
        text: 'Requests are matched by category and coverage, no AI involved.',
        iconName: 'fa-clipboard-list',
        action: { label: 'Post a request', href: '#/request' },
      })
    );
    return node;
  }

  rows.forEach((request) => {
    const quotes = db.quotes.filter((quote) => quote.requestId === request.id);
    const mine = quotes.find((quote) => quote.providerId === user.providerId);
    const card = fromHtml(`
      <article class="card">
        <div class="card__head"><h2>${esc(request.title)}</h2>${statusChip(request.status)}</div>
        <p class="muted">${esc(request.categoryName)} · ${esc(request.budget)} · needed by ${esc(
          request.neededBy ? formatDate(request.neededBy) : 'flexible'
        )}</p>
        <p>${esc(truncate(request.description, 220))}</p>
        <p class="muted">${quotes.length} quote${quotes.length === 1 ? '' : 's'} · created ${esc(
          formatDate(request.createdAt)
        )}</p>
        <div class="cluster">
          ${
            isProvider
              ? mine
                ? `<span class="badge badge--info">You quoted ${esc(
                    money(mine.amount, mine.currency)
                  )}</span>`
                : `<button class="btn btn--primary btn--sm" type="button" data-quote="${esc(
                    request.id
                  )}">Submit a quote</button>`
              : ''
          }
          ${
            !isProvider && request.status !== 'closed'
              ? `<button class="btn btn--ghost btn--sm" type="button" data-close="${esc(
                  request.id
                )}">Close request</button>`
              : ''
          }
          <a class="btn btn--ghost btn--sm" href="#/account/quotes">View quotes</a>
        </div>
      </article>
    `);

    card.querySelector('[data-quote]')?.addEventListener('click', () => {
      openModal({
        title: 'Submit a quote',
        body: `<div class="form">
          <label class="field"><span>Amount (GHS)</span>
            <input class="input" id="quote-amount" type="number" min="1" step="1" required></label>
          <label class="field"><span>Timeframe (days)</span>
            <input class="input" id="quote-days" type="number" min="1" max="90" value="7"></label>
          <label class="field"><span>Note</span>
            <textarea class="input" id="quote-note" rows="3" maxlength="400"></textarea></label>
        </div>`,
        actions: [
          { label: 'Cancel' },
          {
            label: 'Send quote',
            tone: 'primary',
            onClick: () => {
              const result = submitQuote({
                requestId: request.id,
                amount: document.getElementById('quote-amount').value,
                timeframeDays: document.getElementById('quote-days').value,
                note: document.getElementById('quote-note').value,
              });
              toast(result.ok ? 'Quote sent' : result.reason, result.ok ? 'success' : 'error');
              if (result.ok) navigate('#/account/quotes');
            },
          },
        ],
      });
    });

    card.querySelector('[data-close]')?.addEventListener('click', () => {
      closeRequest(request.id);
      toast('Request closed', 'info');
      navigate('#/account/requests');
    });

    host.append(card);
  });

  return node;
}


/* --- Quotes ---------------------------------------------------------------- */

function quotesTab(user) {
  const db = get();
  const isProvider = Boolean(user.providerId);
  const rows = isProvider
    ? db.quotes.filter((row) => row.providerId === user.providerId)
    : db.quotes.filter((quote) => {
        const request = db.serviceRequests.find((item) => item.id === quote.requestId);
        return request && request.customerId === user.id;
      });

  const node = fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>Quotes</h1>
          <p class="page__lead">${
            isProvider
              ? 'What you quoted. Accepting is the customer’s call.'
              : 'Compare the quotes you received and accept one. Accepting declines the rest.'
          }</p>
        </div>
      </header>
      ${dashTable(
        ['Request', isProvider ? 'Customer' : 'Provider', 'Amount', 'Timeframe', 'Status', ''],
        rows.map((row) => {
          const request = db.serviceRequests.find((item) => item.id === row.requestId) || {};
          return `<tr>
            <td>${esc(request.title || 'Request removed')}</td>
            <td>${esc(isProvider ? request.customerName || '–' : row.providerName)}</td>
            <td>${esc(money(row.amount, row.currency))}</td>
            <td>${esc(String(row.timeframeDays))} days</td>
            <td>${statusChip(row.status)}</td>
            <td>${
              !isProvider && row.status === 'submitted'
                ? `<button class="btn btn--primary btn--sm" type="button" data-accept="${esc(
                    row.id
                  )}">Accept</button>
                   <button class="btn btn--ghost btn--sm" type="button" data-decline="${esc(
                     row.id
                   )}">Decline</button>`
                : ''
            }</td>
          </tr>`;
        }),
        'No quotes yet.'
      )}
    </div>
  `);

  node.querySelectorAll('[data-accept]').forEach((button) => {
    button.addEventListener('click', () => {
      const result = decideQuote(button.dataset.accept, 'accept');
      toast(result.ok ? 'Quote accepted, other quotes declined' : result.reason, result.ok ? 'success' : 'error');
      navigate('#/account/quotes');
    });
  });
  node.querySelectorAll('[data-decline]').forEach((button) => {
    button.addEventListener('click', () => {
      decideQuote(button.dataset.decline, 'decline');
      toast('Quote declined', 'info');
      navigate('#/account/quotes');
    });
  });

  return node;
}

/* --- Bookings -------------------------------------------------------------- */

function bookingsTab(user) {
  const db = get();
  const isProvider = Boolean(user.providerId);
  const rows = db.bookings.filter((row) =>
    isProvider ? row.providerId === user.providerId : row.customerId === user.id
  );

  const node = fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>Bookings</h1>
          <p class="page__lead">Request-based only. Overlapping confirmed appointments are rejected.</p>
        </div>
        <a class="btn btn--sm" href="#/browse">${icon('fa-plus')} Book a service</a>
      </header>
      ${dashTable(
        ['When', 'Service', isProvider ? 'Customer' : 'Provider', 'Status', ''],
        rows.map((row) => {
          const listing = listingById(row.listingId) || {};
          const provider = db.providers.find((item) => item.id === row.providerId) || {};
          return `<tr>
            <td>${esc(formatDate(row.date))} · ${esc(row.time)}</td>
            <td>${esc(listing.title || 'Listing removed')}</td>
            <td>${esc(isProvider ? row.customerName : provider.name || '–')}</td>
            <td>${statusChip(row.status)}${
              row.rescheduleReason
                ? `<p class="muted">${esc(row.rescheduleReason)}</p>`
                : ''
            }</td>
            <td class="cluster">
              ${
                isProvider && row.status === 'requested'
                  ? `<button class="btn btn--primary btn--sm" type="button" data-set="${esc(
                      row.id
                    )}" data-status="confirmed">Confirm</button>
                     <button class="btn btn--ghost btn--sm" type="button" data-set="${esc(
                       row.id
                     )}" data-status="cancelled">Decline</button>`
                  : ''
              }
              ${
                isProvider && row.status === 'confirmed'
                  ? `<button class="btn btn--ghost btn--sm" type="button" data-set="${esc(
                      row.id
                    )}" data-status="completed">Complete</button>`
                  : ''
              }
              ${
                !isProvider && ['requested', 'confirmed'].includes(row.status)
                  ? `<button class="btn btn--ghost btn--sm" type="button" data-set="${esc(
                      row.id
                    )}" data-status="cancelled">Cancel</button>`
                  : ''
              }
            </td>
          </tr>`;
        }),
        'No bookings yet.'
      )}
    </div>
  `);

  node.querySelectorAll('[data-set]').forEach((button) => {
    button.addEventListener('click', () => {
      const result = setBookingStatus(button.dataset.set, button.dataset.status);
      toast(result.ok ? `Booking ${button.dataset.status}` : result.reason, result.ok ? 'success' : 'error');
      navigate('#/account/bookings');
    });
  });

  return node;
}


/* --- My listings ----------------------------------------------------------- */

function listingsTab(user) {
  const db = get();
  const all = db.listings.filter((item) => item.providerId === user.providerId);
  const query = new URLSearchParams((location.hash.split('?')[1] || ''));
  const statusFilter = query.get('status') || 'all';
  const rows = statusFilter === 'all' ? all : all.filter((item) => item.status === statusFilter);
  const reminderDays = Number(db.settings.admin.general.renewalReminderDays) || 14;
  const soon = Date.now() + reminderDays * 86400000;

  const counts = ['all', 'published', 'pending', 'draft', 'expired', 'archived', 'rejected']
    .map((key) => {
      const count = key === 'all' ? all.length : all.filter((item) => item.status === key).length;
      return `<a class="chip${key === statusFilter ? ' is-active' : ''}" href="#/account/listings${
        key === 'all' ? '' : `?status=${key}`
      }">${esc(key)} <span>${count}</span></a>`;
    })
    .join('');

  const node = fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>My listings</h1>
          <p class="page__lead">${all.length} total · plan allows ${planLimit(user)} live listing${
            planLimit(user) === 1 ? '' : 's'
          }.</p>
        </div>
        <a class="btn btn--primary btn--sm" href="#/account/wizard">${icon('fa-circle-plus')} Add listing</a>
      </header>
      <div class="chip-row">${counts}</div>
      ${dashTable(
        ['Listing', 'Status', 'Price', 'Views', 'Expires', 'Actions'],
        rows.map((item) => {
          const expiring = item.expiresAt && new Date(item.expiresAt).getTime() < soon;
          return `<tr>
            <td>
              <a href="#/listing/${esc(item.slug)}">${esc(item.title)}</a>
              <p class="muted">${esc(item.categoryName)}${item.featured ? ' · featured' : ''}</p>
            </td>
            <td>${statusChip(item.status)}${
              item.rejectionReason
                ? `<p class="muted">${esc(truncate(item.rejectionReason, 60))}</p>`
                : ''
            }</td>
            <td>${esc(item.priceType === 'quote' ? 'Quote' : money(item.price, item.currency))}</td>
            <td>${number(item.views || 0)}</td>
            <td>${esc(formatDate(item.expiresAt))}${
              expiring ? '<p class="badge badge--warn">Expiring soon</p>' : ''
            }</td>
            <td class="cluster">
              <a class="btn btn--ghost btn--sm" href="#/account/wizard?edit=${esc(item.id)}">Edit</a>
              <button class="btn btn--ghost btn--sm" type="button" data-duplicate="${esc(
                item.id
              )}">Duplicate</button>
              <button class="btn btn--ghost btn--sm" type="button" data-renew="${esc(
                item.id
              )}">Renew</button>
              <button class="btn btn--ghost btn--sm" type="button" data-archive="${esc(
                item.id
              )}">Archive</button>
            </td>
          </tr>`;
        }),
        `No listings with status "${statusFilter}".`
      )}
    </div>
  `);

  node.querySelectorAll('[data-duplicate]').forEach((button) => {
    button.addEventListener('click', () => {
      const result = duplicateListing(button.dataset.duplicate);
      toast(result.ok ? 'Draft copy created' : result.reason, result.ok ? 'success' : 'error');
      if (result.ok) navigate(`#/account/wizard?edit=${result.id}`);
    });
  });
  node.querySelectorAll('[data-renew]').forEach((button) => {
    button.addEventListener('click', () => {
      const result = renewListing(button.dataset.renew);
      toast(result.ok ? 'Listing renewed' : result.reason, result.ok ? 'success' : 'error');
      navigate('#/account/listings');
    });
  });
  node.querySelectorAll('[data-archive]').forEach((button) => {
    button.addEventListener('click', () => {
      openModal({
        title: 'Archive this listing?',
        body: '<p>Archiving hides the listing from the public site. You can restore it later by editing the record.</p>',
        actions: [
          { label: 'Cancel' },
          {
            label: 'Archive',
            tone: 'primary',
            onClick: () => {
              const result = setListingStatus(button.dataset.archive, 'archived');
              toast(result.ok ? 'Listing archived' : result.reason, result.ok ? 'success' : 'error');
              navigate('#/account/listings');
            },
          },
        ],
      });
    });
  });

  return node;
}

/** Live-listing allowance from the active subscription (falls back to Free). */
export function planLimit(user) {
  const db = get();
  const sub = db.subscriptions.find(
    (row) => row.providerId === user.providerId && row.status === 'active'
  );
  const plan = db.plans.find((item) => item.id === (sub ? sub.planId : 'plan_free'));
  return plan ? plan.listingLimit : 1;
}


/* --- Promotions ------------------------------------------------------------ */

function promotionsTab(user) {
  const db = get();
  const mine = db.listings.filter((item) => item.providerId === user.providerId);
  const config = db.settings.admin.monetization;
  const active = db.promotions.filter((row) => row.providerId === user.providerId);

  const node = fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>Promotions</h1>
          <p class="page__lead">Featured placement is labelled sponsored in search and on cards.
            ${config.enabled ? '' : 'Paid placement is currently disabled by the administrator.'}</p>
        </div>
      </header>
      <div class="stat-grid">
        ${statCard('Featured fee', money(config.featuredFee, 'GHS'), `for ${config.featuredDays} days`)}
        ${statCard('Active promotions', active.filter((row) => new Date(row.endsAt) > new Date()).length, 'running now')}
        ${statCard('Featured listings', mine.filter((item) => item.featured).length, 'of your listings')}
      </div>
      <section class="card">
        <div class="card__head"><h2>Buy placement</h2></div>
        ${dashTable(
          ['Listing', 'Featured until', 'Actions'],
          mine.map(
            (item) => `<tr>
              <td>${esc(item.title)}</td>
              <td>${esc(item.featured ? formatDate(item.featuredUntil) : 'Not featured')}</td>
              <td>${
                config.enabled && !item.featured
                  ? `<button class="btn btn--primary btn--sm" type="button" data-feature="${esc(
                      item.id
                    )}">Feature for ${esc(money(config.featuredFee, 'GHS'))}</button>`
                  : statusChip(item.featured ? 'active' : 'draft')
              }</td>
            </tr>`
          ),
          'Add a listing before buying placement.'
        )}
      </section>
      <section class="card">
        <div class="card__head"><h2>Campaign history</h2></div>
        ${dashTable(
          ['Listing', 'Started', 'Ends', 'Amount', 'Status'],
          active.map((row) => {
            const listing = listingById(row.listingId) || {};
            return `<tr>
              <td>${esc(listing.title || 'Removed')}</td>
              <td>${esc(formatDate(row.startsAt))}</td>
              <td>${esc(formatDate(row.endsAt))}</td>
              <td>${esc(money(row.amount, 'GHS'))}</td>
              <td>${statusChip(new Date(row.endsAt) > new Date() ? 'active' : 'expired')}</td>
            </tr>`;
          }),
          'No campaigns yet.'
        )}
      </section>
    </div>
  `);

  node.querySelectorAll('[data-feature]').forEach((button) => {
    button.addEventListener('click', () => {
      openModal({
        title: 'Simulate featured placement',
        body: `<p>Writes a paid order and a ledger entry. No money moves and no card or
          Mobile Money number is collected.</p>
          <p class="muted">Fee: ${esc(money(config.featuredFee, 'GHS'))} · ${esc(
            String(config.featuredDays)
          )} days</p>`,
        actions: [
          { label: 'Cancel' },
          {
            label: 'Pay (simulated)',
            tone: 'primary',
            onClick: () => {
              const result = buyFeatured({ listingId: button.dataset.feature, method: 'momo' });
              toast(result.ok ? 'Listing featured' : result.reason, result.ok ? 'success' : 'error');
              navigate('#/account/promotions');
            },
          },
        ],
      });
    });
  });

  return node;
}


/* --- Plans and billing ------------------------------------------------------ */

function billingTab(user) {
  const db = get();
  const config = db.settings.admin.monetization;
  const sub = db.subscriptions.find(
    (row) => row.providerId === user.providerId && row.status === 'active'
  );
  const currentPlan = db.plans.find((item) => item.id === (sub ? sub.planId : 'plan_free'));
  const orders = db.orders.filter((row) => row.userId === user.id);
  const txns = db.transactions.filter((row) => row.userId === user.id);

  const planCards = db.plans
    .map(
      (plan) => `<article class="plan-card${
        currentPlan && plan.id === currentPlan.id ? ' is-current' : ''
      }">
        <h3>${esc(plan.name)}</h3>
        <p class="plan-card__price">${
          plan.price ? esc(money(plan.price, plan.currency)) : 'Free'
        }${plan.price ? '<small>/month</small>' : ''}</p>
        <ul class="plan-card__features">${plan.features
          .map((feature) => `<li>${icon('fa-check')} ${esc(feature)}</li>`)
          .join('')}</ul>
        ${
          currentPlan && plan.id === currentPlan.id
            ? '<p class="badge badge--good">Current plan</p>'
            : config.enabled
              ? `<button class="btn btn--primary btn--sm" type="button" data-plan="${esc(
                  plan.id
                )}">Choose ${esc(plan.name)}</button>`
              : '<p class="badge badge--muted">Paid plans disabled</p>'
        }
      </article>`
    )
    .join('');

  const node = fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>Plans &amp; billing</h1>
          <p class="page__lead">Every payment here is simulated. Receipts are stamped DEMO.</p>
        </div>
      </header>
      <div class="stat-grid">
        ${statCard(
          'Current plan',
          currentPlan ? currentPlan.name : 'None',
          sub ? `Renews ${formatDate(sub.renewsAt)}` : 'No subscription'
        )}
        ${statCard('Live listing allowance', planLimit(user), 'enforced on publish')}
        ${statCard('Orders', orders.length, `${orders.filter((row) => row.status === 'paid').length} paid`)}
        ${statCard('Ledger entries', txns.length, 'charges + refunds')}
      </div>
      <div class="plan-grid">${planCards}</div>
      <section class="card">
        <div class="card__head"><h2>Orders</h2></div>
        ${dashTable(
          ['Reference', 'Description', 'Amount', 'Method', 'Status', ''],
          orders.map(
            (row) => `<tr>
              <td><code>${esc(row.reference)}</code></td>
              <td>${esc(row.description)}${
                row.discount
                  ? `<p class="muted">Coupon ${esc(row.couponCode)} −${esc(
                      money(row.discount, 'GHS')
                    )}</p>`
                  : ''
              }</td>
              <td>${esc(money(row.amount, row.currency))}</td>
              <td>${esc(row.method)}</td>
              <td>${statusChip(row.status)} <span class="badge badge--muted">DEMO</span></td>
              <td>${
                row.status === 'paid'
                  ? `<button class="btn btn--ghost btn--sm" type="button" data-refund="${esc(
                      row.id
                    )}">Refund</button>`
                  : ''
              }</td>
            </tr>`
          ),
          'No orders yet.'
        )}
      </section>
    </div>
  `);

  node.querySelectorAll('[data-plan]').forEach((button) => {
    button.addEventListener('click', () => {
      openModal({
        title: 'Simulated checkout',
        body: `<div class="form">
          <label class="field"><span>Payment method</span>
            <select class="input" id="pay-method">
              ${config.methods
                .map((method) => `<option value="${esc(method)}">${esc(method)}</option>`)
                .join('')}
            </select></label>
          <label class="field"><span>Coupon (optional)</span>
            <input class="input" id="pay-coupon" placeholder="ZUM20"></label>
          <p class="muted">No card number, PIN or MoMo number is collected.</p>
        </div>`,
        actions: [
          { label: 'Cancel' },
          {
            label: 'Simulate failure',
            onClick: () => {
              simulateFailedPayment({
                planId: button.dataset.plan,
                method: document.getElementById('pay-method').value,
              });
              toast('Payment failed (simulated), no entitlement granted', 'error');
              navigate('#/account/billing');
            },
          },
          {
            label: 'Pay (simulated success)',
            tone: 'primary',
            onClick: () => {
              const result = buyPlan({
                planId: button.dataset.plan,
                method: document.getElementById('pay-method').value,
                couponCode: document.getElementById('pay-coupon').value,
              });
              toast(
                result.ok ? `Paid ${money(result.amount, 'GHS')} (simulated)` : result.reason,
                result.ok ? 'success' : 'error'
              );
              if (result.ok) navigate('#/account/billing');
            },
          },
        ],
      });
    });
  });

  node.querySelectorAll('[data-refund]').forEach((button) => {
    button.addEventListener('click', () => {
      const result = refundOrder(button.dataset.refund);
      toast(result.ok ? 'Refund recorded (mock)' : result.reason, result.ok ? 'success' : 'error');
      navigate('#/account/billing');
    });
  });

  return node;
}


/* --- Analytics ------------------------------------------------------------- */

function analyticsTab(user) {
  const db = get();
  const ranges = [7, 30, 90];
  const active = Number(new URLSearchParams(location.hash.split('?')[1] || '').get('days')) || 30;
  const summary = eventSummary({ providerId: user.providerId, days: active });
  const mine = db.listings.filter((item) => item.providerId === user.providerId);
  const max = Math.max(summary.impressions, summary.views, 1);

  const bars = [
    ['Impressions', summary.impressions],
    ['Detail views', summary.views],
    ['Contact clicks', summary.contacts],
    ['Favourites', summary.favorites],
    ['Compare adds', summary.compares],
    ['Enquiries', summary.enquiries],
  ]
    .map(
      ([label, value]) => `<div class="bar-row">
        <span class="bar-row__label">${esc(label)}</span>
        <span class="bar-row__track"><span class="bar-row__fill" style="width:${Math.round(
          (value / max) * 100
        )}%"></span></span>
        <span class="bar-row__value">${number(value)}</span>
      </div>`
    )
    .join('');

  const conversion = summary.views ? ((summary.contacts / summary.views) * 100).toFixed(1) : '0.0';

  const node = fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>Analytics</h1>
          <p class="page__lead">Local demo events only, seeded history plus anything done in this
            browser. Never presented as market data.</p>
        </div>
        <div class="chip-row">
          ${ranges
            .map(
              (days) =>
                `<a class="chip${
                  days === active ? ' is-active' : ''
                }" href="#/account/analytics?days=${days}">${days} days</a>`
            )
            .join('')}
        </div>
      </header>
      <div class="stat-grid">
        ${statCard('Detail views', number(summary.views), `last ${active} days`)}
        ${statCard('Contact clicks', number(summary.contacts), 'reveal, call, WhatsApp')}
        ${statCard('Enquiries', number(summary.enquiries), 'contact form')}
        ${statCard('View → contact', `${conversion}%`, 'not a booking rate')}
      </div>
      <section class="card">
        <div class="card__head">
          <h2>Event mix</h2>
          <button class="btn btn--ghost btn--sm" type="button" data-csv>${icon(
            'fa-file-csv'
          )} Export CSV</button>
        </div>
        ${bars}
      </section>
      <section class="card">
        <div class="card__head"><h2>Per listing</h2></div>
        ${dashTable(
          ['Listing', 'Views', 'Contacts', 'Rating'],
          mine.map((item) => {
            const stats = eventSummary({ listingIds: [item.id], days: active });
            return `<tr>
              <td><a href="#/listing/${esc(item.slug)}">${esc(item.title)}</a></td>
              <td>${number(stats.views)}</td>
              <td>${number(stats.contacts)}</td>
              <td>${Number(item.rating).toFixed(1)} (${item.reviewCount || 0})</td>
            </tr>`;
          }),
          'No listings to measure yet.'
        )}
      </section>
    </div>
  `);

  node.querySelector('[data-csv]')?.addEventListener('click', () => {
    const header = 'listing,views,contacts,favourites,compares,enquiries';
    const rows = mine.map((item) => {
      const stats = eventSummary({ listingIds: [item.id], days: active });
      return [
        item.title,
        stats.views,
        stats.contacts,
        stats.favorites,
        stats.compares,
        stats.enquiries,
      ]
        .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
        .join(',');
    });
    download(`zumah-analytics-${active}d.csv`, [header, ...rows].join('\n'));
    toast('CSV exported', 'success');
  });

  return node;
}

/** Client-side file download; no server involved. */
export function download(filename, text) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}


/* --- Verification ---------------------------------------------------------- */

function verificationTab(user) {
  const db = get();
  const provider = currentProvider();
  const requests = db.verificationRequests.filter((row) => row.providerId === user.providerId);
  const latest = requests[0];

  const node = fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>Verification</h1>
          <p class="page__lead">A verified badge means a moderator checked a synthetic document.
            It is never sold with a subscription.</p>
        </div>
        ${
          provider && provider.verified
            ? '<span class="badge badge--good">Verified</span>'
            : '<span class="badge badge--muted">Not verified</span>'
        }
      </header>
      <section class="card">
        <h2>Submit evidence</h2>
        <p class="muted">Uploads are file names only, nothing is read, stored or transmitted.</p>
        <form class="form" data-verify>
          <label class="field"><span>Account type</span>
            <select class="input" name="kind">
              <option value="individual">Individual</option>
              <option value="business">Registered business</option>
            </select></label>
          <label class="field"><span>Evidence label</span>
            <input class="input" name="document" placeholder="business-registration-demo.pdf" maxlength="80"></label>
          <div class="form__actions">
            <button class="btn btn--primary" type="submit">Submit for review</button>
          </div>
          <p class="form__error" role="alert" hidden></p>
        </form>
      </section>
      <section class="card">
        <div class="card__head"><h2>Requests</h2></div>
        ${dashTable(
          ['Submitted', 'Type', 'Documents', 'Status', 'Reason'],
          requests.map(
            (row) => `<tr>
              <td>${esc(formatDate(row.submittedAt))}</td>
              <td>${esc(row.kind)}</td>
              <td>${esc((row.documents || []).join(', '))}</td>
              <td>${statusChip(row.status)}</td>
              <td>${esc(row.reason || '–')}</td>
            </tr>`
          ),
          'No verification requests yet.'
        )}
      </section>
      ${
        latest && latest.status === 'rejected'
          ? `<div class="callout callout--warn">${icon(
              'fa-triangle-exclamation'
            )} Last request rejected: ${esc(latest.reason)}</div>`
          : ''
      }
    </div>
  `);

  node.querySelector('[data-verify]').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const error = form.querySelector('.form__error');
    const result = submitVerification({
      kind: form.kind.value,
      documents: [form.document.value || 'synthetic-evidence-demo.pdf'],
    });
    if (!result.ok) {
      error.hidden = false;
      error.textContent = result.reason;
      return;
    }
    toast('Verification submitted', 'success');
    navigate('#/account/verification');
  });

  return node;
}

/* --- Media ----------------------------------------------------------------- */

function mediaTab(user) {
  const db = get();
  const rows = db.media.filter((row) => row.ownerId === user.providerId);

  return fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>Media</h1>
          <p class="page__lead">Images for your listings are stored locally.</p>
        </div>
        <span class="badge badge--muted">${rows.length} assets</span>
      </header>
      <div class="media-grid">
        ${
          rows.length
            ? rows
                .map((row) => {
                  const listing = listingById(row.listingId);
                  return `<figure class="media-card">
                    <img src="${esc(imageFor(db.listings.find(item => item.id === row.listingId), row.seed || row.listingId))}" alt="${esc(
                      (row.alt || '').replace(/ artwork$/, '')
                    )}" loading="lazy" width="320" height="200">
                    <figcaption>
                      <strong>${esc((row.alt || '').replace(/ artwork$/, ''))}</strong>
                      <span class="muted">${esc(row.kind)} · ${esc(
                        row.public ? 'public' : 'private'
                      )}</span>
                      ${
                        listing
                          ? `<a class="linklike" href="#/listing/${esc(
                              listing.slug
                            )}">Used by listing</a>`
                          : ''
                      }
                    </figcaption>
                  </figure>`;
                })
                .join('')
            : '<p class="table-empty">No media yet. Generated artwork appears here once you add listings.</p>'
        }
      </div>
    </div>
  `);
}


/* --- Profile --------------------------------------------------------------- */

function profileTab(user) {
  const provider = currentProvider();

  const node = fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>My profile</h1>
          <p class="page__lead">This is what customers see when they open your listing.</p>
        </div>
        ${
          provider
            ? `<a class="btn btn--ghost btn--sm" href="#/provider/${esc(
                provider.slug
              )}">${icon('fa-eye')} Public preview</a>`
            : ''
        }
      </header>
      <form class="card form" data-profile>
        <div class="form-grid">
          <label class="field"><span>Name / display name</span>
            <input class="input" name="name" value="${esc(user.name)}" required></label>
          <label class="field"><span>Phone</span>
            <input class="input" name="phone" value="${esc(
              user.phone || ''
            )}" placeholder="+233 24 000 0000"></label>
          <label class="field"><span>Email</span>
            <input class="input" value="${esc(user.email)}" disabled>
            <small class="field__help">Email changes are not simulated.</small></label>
          ${
            provider
              ? `<label class="field"><span>Tagline</span>
                   <input class="input" name="tagline" value="${esc(
                     provider.tagline || ''
                   )}" maxlength="90"></label>
                 <label class="field"><span>Business type</span>
                   <select class="input" name="type">
                     <option value="individual"${
                       provider.type === 'individual' ? ' selected' : ''
                     }>Individual</option>
                     <option value="business"${
                       provider.type === 'business' ? ' selected' : ''
                     }>Registered business</option>
                   </select></label>
                 <label class="field"><span>Hours</span>
                   <input class="input" name="hours" value="${esc(provider.hours || '')}"></label>
                 <label class="field"><span>Website</span>
                   <input class="input" name="website" type="url" value="${esc(
                     provider.website || ''
                   )}" placeholder="https://"></label>`
              : ''
          }
        </div>
        <label class="field"><span>About</span>
          <textarea class="input" name="about" rows="4" maxlength="600">${esc(
            provider ? provider.bio || '' : user.about || ''
          )}</textarea>
          <small class="field__help">Plain text only. HTML is escaped before display.</small></label>
        <div class="form__actions">
          <button class="btn btn--primary" type="submit">Save changes</button>
          <a class="btn btn--ghost" href="#/account/preferences">Preferences</a>
        </div>
        <p class="form__error" role="alert" hidden></p>
      </form>
      <section class="card">
        <h2>Password</h2>
        <p class="muted">Changing a password is simulated: the store keeps the fixed demo value so the
          launcher always works.</p>
        <button class="btn btn--ghost btn--sm" type="button" data-password>Simulate password change</button>
      </section>
    </div>
  `);

  node.querySelector('[data-profile]').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const error = form.querySelector('.form__error');
    const result = saveProfile({
      name: form.name.value,
      phone: form.phone.value,
      about: form.about.value,
      website: form.website ? form.website.value : '',
      tagline: form.tagline ? form.tagline.value : '',
      hours: form.hours ? form.hours.value : '',
      type: form.type ? form.type.value : undefined,
    });
    error.hidden = result.ok;
    if (!result.ok) error.textContent = result.reason;
    toast(result.ok ? 'Profile saved' : result.reason, result.ok ? 'success' : 'error');
    if (result.ok) navigate('#/account/profile');
  });

  node.querySelector('[data-password]').addEventListener('click', () => {
    toast('Password change simulated, demo password unchanged', 'info');
  });

  return node;
}


/* --- Preferences ----------------------------------------------------------- */

function preferencesTab(user) {
  const prefs = user.preferences || {};
  const notices = user.notifications || {};
  const subscription = get().newsletter.find((row) => row.email === user.email);

  const node = fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>Preferences</h1>
          <p class="page__lead">Notification, display and data controls. Everything stays local.</p>
        </div>
      </header>
      <form class="card form" data-prefs>
        <h2>Notifications</h2>
        <label class="checkline"><input type="checkbox" name="email" ${
          notices.email ? 'checked' : ''
        }><span>Email me about enquiries and bookings (demo outbox only)</span></label>
        <label class="checkline"><input type="checkbox" name="product" ${
          notices.product ? 'checked' : ''
        }><span>In-app notifications</span></label>
        <label class="checkline"><input type="checkbox" name="marketing" ${
          notices.marketing ? 'checked' : ''
        }><span>Occasional product news</span></label>
        <h2>Display</h2>
        <div class="form-grid">
          <label class="field"><span>Default browse view</span>
            <select class="input" name="view">
              <option value="grid"${prefs.view === 'grid' ? ' selected' : ''}>Grid</option>
              <option value="list"${prefs.view === 'list' ? ' selected' : ''}>List</option>
            </select></label>
          <label class="field"><span>Search radius (km)</span>
            <input class="input" name="radiusKm" type="number" min="1" max="200" value="${esc(
              prefs.radiusKm || 25
            )}"></label>
          <label class="field"><span>Email digest</span>
            <select class="input" name="digest">
              <option value="never"${prefs.digest === 'never' ? ' selected' : ''}>Never</option>
              <option value="weekly"${prefs.digest === 'weekly' ? ' selected' : ''}>Weekly</option>
              <option value="monthly"${prefs.digest === 'monthly' ? ' selected' : ''}>Monthly</option>
            </select></label>
        </div>
        <div class="form__actions">
          <button class="btn btn--primary" type="submit">Save preferences</button>
        </div>
      </form>
      <section class="card">
        <h2>Your data</h2>
        <p class="muted">Export or clear the demo records tied to this account. Exports never include
          another person's data.</p>
        <div class="cluster">
          <button class="btn btn--ghost btn--sm" type="button" data-export>${icon(
            'fa-download'
          )} Export my data</button>
          <button class="btn btn--ghost btn--sm" type="button" data-unsubscribe ${
            subscription && !subscription.unsubscribedAt ? '' : 'disabled'
          }>Unsubscribe from newsletter</button>
          <button class="btn btn--ghost btn--sm" type="button" data-delete>Simulate account removal</button>
        </div>
      </section>
    </div>
  `);

  node.querySelector('[data-prefs]').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const result = savePreferences({
      view: form.view.value,
      radiusKm: Number(form.radiusKm.value) || 25,
      digest: form.digest.value,
      notifications: {
        email: form.email.checked,
        product: form.product.checked,
        marketing: form.marketing.checked,
      },
    });
    toast(result.ok ? 'Preferences saved' : result.reason, result.ok ? 'success' : 'error');
  });

  node.querySelector('[data-export]').addEventListener('click', () => {
    const db = get();
    const scope = {
      exportedAt: new Date().toISOString(),
      user,
      favorites: db.favorites.filter((row) => row.userId === user.id),
      compare: db.compare.filter((row) => row.userId === user.id),
      enquiries: db.enquiries.filter(
        (row) => row.fromUserId === user.id || row.providerId === user.providerId
      ),
      requests: db.serviceRequests.filter((row) => row.customerId === user.id),
      bookings: db.bookings.filter(
        (row) => row.customerId === user.id || row.providerId === user.providerId
      ),
      notifications: db.notifications.filter((row) => row.userId === user.id),
    };
    const blob = new Blob([JSON.stringify(scope, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'zumah-account-export.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Export downloaded', 'success');
  });

  node.querySelector('[data-unsubscribe]').addEventListener('click', () => {
    update((draft) => {
      draft.newsletter.forEach((row) => {
        if (row.email === user.email) row.unsubscribedAt = new Date().toISOString();
      });
      return draft;
    });
    toast('Unsubscribed from the demo newsletter', 'info');
    navigate('#/account/preferences');
  });

  node.querySelector('[data-delete]').addEventListener('click', () => {
    openModal({
      title: 'Simulate account removal',
      body: '<p>This prototype does not delete records. To start again, reset the demo data from the admin tools.</p>',
      actions: [
        { label: 'Close' },
        { label: 'Go to admin tools', tone: 'primary', onClick: () => navigate('#/admin/tools') },
      ],
    });
  });

  return node;
}


/* --- Notifications --------------------------------------------------------- */

function notificationsTab(user) {
  const db = get();
  const rows = db.notifications.filter((row) => row.userId === user.id);
  const unread = rows.filter((row) => !row.read).length;

  const node = fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>Notifications</h1>
          <p class="page__lead">${unread} unread of ${rows.length}. In-app only, nothing is sent.</p>
        </div>
        <button class="btn btn--sm" type="button" data-read-all ${
          unread ? '' : 'disabled'
        }>Mark all read</button>
      </header>
      <div class="stack" data-list>
        ${
          rows.length
            ? rows
                .map(
                  (row) => `<article class="notice${row.read ? '' : ' is-unread'}">
                    <div>
                      <p class="notice__title">${esc(row.title)}</p>
                      <p class="muted">${esc(row.body)}</p>
                      <p class="notice__meta">${esc(row.type)} · ${esc(timeAgo(row.createdAt))}</p>
                    </div>
                    <div class="cluster">
                      <a class="btn btn--ghost btn--sm" href="${esc(
                        row.href || '#/account'
                      )}">Open</a>
                      <button class="btn btn--ghost btn--sm" type="button" data-toggle="${
                        row.id
                      }">${row.read ? 'Mark unread' : 'Mark read'}</button>
                    </div>
                  </article>`
                )
                .join('')
            : '<p class="table-empty">No notifications yet.</p>'
        }
      </div>
    </div>
  `);

  node.querySelector('[data-read-all]')?.addEventListener('click', () => {
    markAllNotificationsRead();
    toast('All notifications marked read', 'info');
    navigate('#/account/notifications');
  });

  node.querySelectorAll('[data-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      const row = rows.find((item) => item.id === button.dataset.toggle);
      setNotificationRead(button.dataset.toggle, !(row && row.read));
      navigate('#/account/notifications');
    });
  });

  return node;
}

/* --- Support --------------------------------------------------------------- */

function supportTab(user) {
  const db = get();
  const tickets = db.supportTickets.filter((row) => row.userId === user.id);

  const node = fromHtml(`
    <div class="stack">
      <header class="dash__head">
        <div>
          <h1>Support</h1>
          <p class="page__lead">Tickets are stored locally. Nothing is emailed or sent to a helpdesk.</p>
        </div>
        <a class="btn btn--ghost btn--sm" href="#/help">${icon(
          'fa-circle-question'
        )} Help &amp; FAQ</a>
      </header>
      <form class="card form" data-ticket>
        <h2>New ticket</h2>
        <label class="field"><span>Subject</span>
          <input class="input" name="subject" required maxlength="90"></label>
        <label class="field"><span>What went wrong?</span>
          <textarea class="input" name="message" rows="3" required maxlength="800"></textarea></label>
        <div class="form__actions">
          <button class="btn btn--primary" type="submit">Create ticket</button>
        </div>
        <p class="form__error" role="alert" hidden></p>
      </form>
      <section class="card">
        <div class="card__head"><h2>Your tickets</h2></div>
        ${
          tickets.length
            ? tickets
                .map(
                  (ticket) => `<article class="ticket">
                    <div class="card__head">
                      <h3>${esc(ticket.subject)}</h3>
                      ${statusChip(ticket.status)}
                    </div>
                    <p class="muted">Created ${esc(formatDate(ticket.createdAt))}</p>
                    <p>${esc(ticket.message)}</p>
                    ${(ticket.replies || [])
                      .map(
                        (reply) => `<div class="enquiry__reply">
                          <p class="enquiry__reply-label">${esc(reply.by)} · ${esc(
                            formatDate(reply.at)
                          )}</p><p>${esc(reply.body)}</p>
                        </div>`
                      )
                      .join('')}
                  </article>`
                )
                .join('')
            : '<p class="table-empty">No tickets yet.</p>'
        }
      </section>
    </div>
  `);

  node.querySelector('[data-ticket]').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const error = form.querySelector('.form__error');
    const result = createTicket({ subject: form.subject.value, message: form.message.value });
    if (!result.ok) {
      error.hidden = false;
      error.textContent = result.reason;
      return;
    }
    toast('Ticket created', 'success');
    navigate('#/account/support');
  });

  return node;
}

