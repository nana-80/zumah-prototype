/* ==========================================================================
   Zumah — remaining public pages
   Content pages, contact, pricing, offers, the service-request form, provider
   profiles and location detail. Everything reads from the same store.
   ========================================================================== */

import { esc, money, formatDate, number } from './util.js';
import {
  fromHtml,
  icon,
  breadcrumbs,
  listingCard,
  ratingBadge,
  avatar,
  emptyState,
  toast,
  openModal,
} from './components.js';
import { get } from './store.js';
import { currentUser } from './auth.js';
import { navigate } from './router.js';
import { filterListings } from './query.js';
import { createRequest, createTicket } from './account-data.js';

function shell(title, lead, body, trail = []) {
  const crumbs = trail.length
    ? breadcrumbs([{ label: 'Home', href: '#/' }, ...trail])
    : '';
  return fromHtml(`
    <div class="page">
      ${crumbs ? crumbs.outerHTML : ''}
      <header class="page__head">
        <h1>${esc(title)}</h1>
        <p class="page__lead">${esc(lead)}</p>
      </header>
      ${body}
    </div>
  `);
}

/* --- Content pages (about, legal, help) ----------------------------------- */

export function contentPageView(context) {
  const db = get();
  const page = db.pages.find((item) => item.slug === context.params.slug);
  if (!page) {
    return shell(
      'Page not found',
      'That content page does not exist in this build.',
      `<div class="form__actions"><a class="btn btn--primary" href="#/help">Help &amp; FAQ</a>
       <a class="btn btn--ghost" href="#/">Home</a></div>`,
      [{ label: 'Not found', href: '#' }]
    );
  }

  const sections = (page.sections || [])
    .map(
      (section) => `<section class="prose-block">
        <h2>${esc(section.heading)}</h2>
        <p>${esc(section.body)}</p>
      </section>`
    )
    .join('');

  const faqs = (page.faqs || []).length
    ? `<section class="prose-block">
        <h2>Questions</h2>
        <div class="faq">
          ${page.faqs
            .map(
              (item, index) => `<details class="faq__item"${index === 0 ? ' open' : ''}>
                <summary>${esc(item.q)}</summary>
                <p>${esc(item.a)}</p>
              </details>`
            )
            .join('')}
        </div>
      </section>`
    : '';

  return shell(page.title, page.summary, `${sections}${faqs}
    <p class="callout">${icon('fa-circle-info')} ${esc(
      page.kind === 'legal'
        ? 'Placeholder text for client and legal review. Not a compliance claim.'
        : 'This page is editable from the admin content module.'
    )}</p>`, [{ label: page.title, href: `#/page/${page.slug}` }]);
}

/* --- Contact --------------------------------------------------------------- */

export function contactView() {
  const db = get();
  const contact = db.settings.contact;
  const user = currentUser();

  const node = shell(
    'Contact Zumah',
    'Questions about a listing, a plan or the prototype itself.',
    `<div class="contact-grid">
      <div class="card">
        <h2>Direct details</h2>
        <ul class="contact-list">
          <li>${icon('fa-phone')} <a href="tel:${esc(
            contact.phone.replace(/[^\d+]/g, '')
          )}">${esc(contact.phoneDisplay)}</a></li>
          <li>${icon('fa-envelope')} <a href="mailto:${esc(contact.email)}">${esc(
            contact.email
          )}</a></li>
          <li>${icon('fa-location-dot')} ${esc(contact.address)}</li>
          <li>${icon('fa-clock')} ${esc(contact.hours)}</li>
        </ul>
        <p class="muted">Demo details only: the address and number are placeholders.</p>
      </div>
      <form class="card form" data-contact>
        <h2>Send a message</h2>
        <div class="form-grid">
          <label class="field"><span>Your name</span>
            <input class="input" name="name" value="${esc(user ? user.name : '')}" required></label>
          <label class="field"><span>Email</span>
            <input class="input" name="email" type="email" value="${esc(
              user ? user.email : ''
            )}" required></label>
        </div>
        <label class="field"><span>Subject</span>
          <input class="input" name="subject" required maxlength="90"></label>
        <label class="field"><span>Message</span>
          <textarea class="input" name="message" rows="5" required maxlength="900"></textarea></label>
        <div class="form__actions"><button class="btn btn--primary" type="submit">Send</button></div>
        <p class="form__error" role="alert" hidden></p>
        <p class="muted">Messages become a local support ticket. Nothing is emailed.</p>
      </form>
    </div>`,
    [{ label: 'Contact', href: '#/contact' }]
  );

  node.querySelector('[data-contact]').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const error = form.querySelector('.form__error');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.value)) {
      error.hidden = false;
      error.textContent = 'Enter a valid email address.';
      return;
    }
    if (!user) {
      error.hidden = false;
      error.textContent = 'Sign in to file a ticket, or use the demo launcher.';
      return;
    }
    const result = createTicket({ subject: form.subject.value, message: form.message.value });
    if (!result.ok) {
      error.hidden = false;
      error.textContent = result.reason;
      return;
    }
    toast('Message recorded as a support ticket', 'success');
    navigate('#/account/support');
  });

  return node;
}

/* --- Pricing / plans ------------------------------------------------------- */

export function pricingView() {
  const db = get();
  const config = db.settings.admin.monetization;
  const user = currentUser();

  const plans = db.plans
    .map(
      (plan) => `<article class="plan-card">
        <h2>${esc(plan.name)}</h2>
        <p class="plan-card__price">${
          plan.price ? esc(money(plan.price, plan.currency)) : 'Free'
        }${plan.price ? '<small>/month</small>' : ''}</p>
        <ul class="plan-card__features">${plan.features
          .map((feature) => `<li>${icon('fa-check')} ${esc(feature)}</li>`)
          .join('')}</ul>
        <p class="muted">${esc(String(plan.listingLimit))} live listing${
          plan.listingLimit === 1 ? '' : 's'
        }</p>
        ${
          config.enabled
            ? `<a class="btn ${plan.isDefault ? '' : 'btn--primary'} btn--sm" href="${
                user ? '#/account/billing' : '#/register?provider=1'
              }">${plan.isDefault ? 'Start free' : `Choose ${esc(plan.name)}`}</a>`
            : '<p class="badge badge--muted">Paid plans disabled in this demo</p>'
        }
      </article>`
    )
    .join('');

  return shell(
    'Plans & pricing',
    'Paying for a plan changes visibility and allowance. It never buys a better rating or a verified badge.',
    `<div class="plan-grid">${plans}</div>
     <div class="callout callout--warn">${icon(
       'fa-triangle-exclamation'
     )} Checkout is simulated. No card, Mobile Money number or bank detail is collected, and no money moves.</div>
     <section class="card">
       <h2>What is included in every plan</h2>
       <ul class="tick-list">
         <li>${icon('fa-check')} Direct phone, WhatsApp and email contact</li>
         <li>${icon('fa-check')} Enquiry inbox and booking requests</li>
         <li>${icon('fa-check')} Ratings from customers who actually enquired</li>
         <li>${icon('fa-check')} Location-based search across ${esc(
           String(db.locations.filter((item) => item.type === 'area').length)
         )} areas</li>
       </ul>
     </section>`,
    [{ label: 'Pricing', href: '#/pricing' }]
  );
}

/* --- Offers ---------------------------------------------------------------- */

export function offersView() {
  const db = get();
  const featured = db.listings.filter((item) => item.featured && item.status === 'published');
  const coupons = db.coupons.filter((row) => row.active);

  const cards = featured
    .map((listing) => {
      const category = db.categories.find((item) => item.id === listing.categoryId) || {};
      return listingCard(listing, { category }).outerHTML;
    })
    .join('');

  return shell(
    'Offers & featured services',
    'Paid placement is labelled sponsored. Coupons below apply to plans and are simulated at checkout.',
    `<section class="card">
       <div class="card__head"><h2>Featured listings</h2><span class="badge badge--featured">Sponsored</span></div>
       <div class="card-grid">${cards || '<p class="table-empty">No featured listings right now.</p>'}</div>
     </section>
     <section class="card">
       <div class="card__head"><h2>Plan coupons</h2></div>
       ${
         coupons.length
           ? `<div class="coupon-grid">${coupons
               .map(
                 (coupon) => `<div class="coupon">
                   <p class="coupon__code">${esc(coupon.code)}</p>
                   <p>${coupon.type === 'percent' ? `${coupon.value}% off` : `${money(coupon.value, 'GHS')} off`}</p>
                   <p class="muted">Expires ${esc(formatDate(coupon.expiresAt))} · ${esc(
                     String(coupon.maxRedemptions - coupon.redemptions)
                   )} left</p>
                 </div>`
               )
               .join('')}</div>`
           : '<p class="table-empty">No active coupons.</p>'
       }
     </section>
     <p class="muted">Redeem a code on the provider billing screen after choosing a plan.</p>`,
    [{ label: 'Offers', href: '#/offers' }]
  );
}

/* --- Request a service ------------------------------------------------------ */

export function requestView() {
  const db = get();
  const user = currentUser();
  const categories = db.categories;
  const areas = db.locations.filter((item) => item.type === 'area');

  if (!user) {
    return shell(
      'Request a service',
      'Describe the job once and let matched providers quote you.',
      `<div class="callout">${icon(
        'fa-right-to-bracket'
      )} A request is tied to an account so providers can reply to a real person.
        Demo accounts are one click away.</div>
       <div class="form__actions">
         <a class="btn btn--primary" href="#/signin">Sign in</a>
         <a class="btn btn--ghost" href="#/demo">Use a demo account</a>
       </div>`,
      [{ label: 'Request a service', href: '#/request' }]
    );
  }

  const node = shell(
    'Request a service',
    'Matched by category and coverage. Providers reply with a quote; you compare and accept.',
    `<form class="card form" data-request>
      <label class="field"><span>What do you need? *</span>
        <input class="input" name="title" required maxlength="90"
          placeholder="Leaking pipe under the kitchen sink"></label>
      <label class="field"><span>Details *</span>
        <textarea class="input" name="description" rows="5" required maxlength="900"
          placeholder="What is wrong, what you have already tried, access notes…"></textarea>
        <small class="field__help">At least 20 characters.</small></label>
      <div class="form-grid">
        <label class="field"><span>Category</span>
          <select class="input" name="categorySlug">
            ${categories
              .map((c) => `<option value="${esc(c.slug)}">${esc(c.name)}</option>`)
              .join('')}
          </select></label>
        <label class="field"><span>Area</span>
          <select class="input" name="locationId">
            ${areas
              .map((area) => {
                const region = db.locations.find((item) => item.id === area.parentId);
                return `<option value="${esc(area.id)}">${esc(area.name)} — ${esc(
                  region ? region.name : ''
                )}</option>`;
              })
              .join('')}
          </select></label>
        <label class="field"><span>Budget</span>
          <input class="input" name="budget" placeholder="GHS 300 – 600" maxlength="40"></label>
        <label class="field"><span>Needed by</span>
          <input class="input" name="neededBy" type="date"></label>
        <label class="field"><span>Preferred contact</span>
          <select class="input" name="preference">
            <option value="phone">Phone</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="email">Email</option>
          </select></label>
      </div>
      <div class="form__actions"><button class="btn btn--primary" type="submit">Post request</button></div>
      <p class="form__error" role="alert" hidden></p>
      <p class="muted">Requests stay local and are matched without AI.</p>
    </form>`,
    [{ label: 'Request a service', href: '#/request' }]
  );

  node.querySelector('[data-request]').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const error = form.querySelector('.form__error');
    const result = createRequest({
      title: form.title.value,
      description: form.description.value,
      categorySlug: form.categorySlug.value,
      locationId: form.locationId.value,
      budget: form.budget.value,
      neededBy: form.neededBy.value || null,
      preference: form.preference.value,
    });
    if (!result.ok) {
      error.hidden = false;
      error.textContent = result.reason;
      return;
    }
    toast('Request posted — matched providers can quote', 'success');
    navigate('#/account/requests');
  });

  return node;
}

/* --- Provider profile ------------------------------------------------------ */

export function providerProfileView(context) {
  const db = get();
  const provider =
    db.providers.find((item) => item.slug === context.params.slug) ||
    db.providers.find((item) => item.id === context.params.slug);
  if (!provider) {
    return shell(
      'Provider not found',
      'That provider is not in this demo dataset.',
      `<div class="form__actions"><a class="btn btn--primary" href="#/providers">All providers</a></div>`,
      [{ label: 'Providers', href: '#/providers' }, { label: 'Not found', href: '#' }]
    );
  }

  const listings = db.listings.filter(
    (item) => item.providerId === provider.id && item.status === 'published'
  );
  const coverage = (provider.coverage || [])
    .map((id) => (db.locations.find((loc) => loc.id === id) || {}).name)
    .filter(Boolean);
  const reviews = db.reviews
    .filter((row) => row.providerId === provider.id && row.status === 'published')
    .slice(0, 3);
  const cards = listings
    .map((listing) => {
      const category = db.categories.find((item) => item.id === listing.categoryId) || {};
      return listingCard(listing, { category }).outerHTML;
    })
    .join('');

  return shell(
    provider.name,
    provider.tagline || 'Service provider on Zumah',
    `<div class="profile">
      <aside class="profile__side card">
        <div class="profile__identity">
          ${avatar(provider.name, 64)}
          <div>
            <h2>${esc(provider.name)}</h2>
            ${ratingBadge(provider.rating, provider.reviewCount)}
            ${provider.verified ? '<span class="badge badge--verified">Verified</span>' : ''}
          </div>
        </div>
        <ul class="contact-list">
          ${provider.phone ? `<li>${icon('fa-phone')} ${esc(provider.phone)}</li>` : ''}
          ${provider.email ? `<li>${icon('fa-envelope')} ${esc(provider.email)}</li>` : ''}
          <li>${icon('fa-clock')} ${esc(provider.hours || 'Hours not stated')}</li>
          <li>${icon('fa-location-dot')} ${esc(
            coverage.length ? coverage.join(', ') : 'Coverage not stated'
          )}</li>
          <li>${icon('fa-stopwatch')} Replies in about ${esc(
            String(provider.responseMins || 45)
          )} minutes</li>
        </ul>
        <p class="muted">Contact details are synthetic demo values.</p>
        <div class="form__actions">
          <a class="btn btn--primary btn--sm" href="#/request">${icon(
            'fa-paper-plane'
          )} Request a quote</a>
          <a class="btn btn--ghost btn--sm" href="#/browse?provider=${esc(
            provider.id
          )}">All listings</a>
        </div>
      </aside>
      <div class="profile__main">
        <section class="card">
          <h2>About</h2>
          <p>${esc(
            provider.bio ||
              `${provider.name} lists ${listings.length} service${
                listings.length === 1 ? '' : 's'
              } on Zumah. No longer introduction has been written yet.`
          )}</p>
          <p class="muted">${esc(
            provider.type === 'business' ? 'Registered business' : 'Individual provider'
          )} · joined ${esc(formatDate(provider.createdAt))}</p>
        </section>
        <section class="card">
          <div class="card__head"><h2>Services</h2><span class="badge badge--status">${
            listings.length
          }</span></div>
          <div class="card-grid">${
            cards || '<p class="table-empty">No published listings.</p>'
          }</div>
        </section>
        <section class="card">
          <h2>Recent reviews</h2>
          ${
            reviews.length
              ? reviews
                  .map(
                    (review) => `<article class="review">
                      <div class="review__head">
                        <strong>${esc(review.authorName)}</strong>
                        ${ratingBadge(review.rating, 0, { hideCount: true })}
                        <span class="muted">${esc(formatDate(review.createdAt))}</span>
                      </div>
                      <p>${esc(review.body)}</p>
                    </article>`
                  )
                  .join('')
              : '<p class="table-empty">No published reviews yet.</p>'
          }
        </section>
      </div>
    </div>`,
    [{ label: 'Providers', href: '#/providers' }, { label: provider.name, href: '#' }]
  );
}

/* --- Location detail ------------------------------------------------------- */

export function locationDetailView(context) {
  const db = get();
  const location =
    db.locations.find((item) => item.slug === context.params.slug) ||
    db.locations.find((item) => item.id === context.params.slug);
  if (!location) {
    return shell(
      'Location not found',
      'That area is not in the demo dataset.',
      `<div class="form__actions"><a class="btn btn--primary" href="#/locations">All locations</a></div>`,
      [{ label: 'Locations', href: '#/locations' }, { label: 'Not found', href: '#' }]
    );
  }

  const rows = filterListings(db.listings, { location: location.id, sort: 'featured' });
  const cards = rows
    .map((listing) => {
      const category = db.categories.find((item) => item.id === listing.categoryId) || {};
      return listingCard(listing, { category }).outerHTML;
    })
    .join('');

  return shell(
    location.name,
    `${rows.length} published listing${rows.length === 1 ? '' : 's'} in ${location.name}.`,
    `<div class="card-grid">${
      cards ||
      '<p class="table-empty">Nothing published here yet. Try a neighbouring area.</p>'
    }</div>
     <div class="form__actions">
       <a class="btn" href="#/browse?location=${esc(location.id)}">Open in search</a>
       <a class="btn btn--ghost" href="#/locations">All locations</a>
     </div>`,
    [
      { label: 'Locations', href: '#/locations' },
      { label: location.name, href: `#/location/${location.slug || location.id}` },
    ]
  );
}
