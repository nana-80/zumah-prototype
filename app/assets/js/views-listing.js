import { galleryImages } from './photos.js';
/* ==========================================================================
   Zumah, listing detail view
   ========================================================================== */

import { get, update } from './store.js';
import { artworkFor } from './artwork.js';
import { esc, formatDate, number, truncate } from './util.js';
import {
  avatar,
  breadcrumbs,
  closeModal,
  emptyState,
  fromHtml,
  icon,
  listingCard,
  openModal,
  priceLabel,
  ratingBadge,
  stars,
  toast,
} from './components.js';
import { similarListings } from './query.js';
import { coordsFor, formatDistance, haversineKm } from './geo.js';
import { createMap } from './map.js';
import { cardContext } from './views.js';
import { currentUser } from './auth.js';
import { navigate } from './router.js';
import {
  isFavorite,
  toggleFavorite,
  toggleCompare,
  compareIds,
  submitReview,
  createBooking,
  submitClaim,
} from './account-data.js';

const REPORT_REASONS = [
  'Contact details do not work',
  'This is not a real business',
  'Pricing or description is misleading',
  'Duplicate listing',
  'Something else',
];

export function listingView(context) {
  const db = get();
  const listing =
    db.listings.find(
      (item) => item.slug === context.params.slug && item.status === 'published'
    ) || db.listings.find((item) => item.id === context.params.slug);

  if (!listing) return null;

  const provider = db.providers.find((item) => item.id === listing.providerId) || {};
  const category = db.categories.find((item) => item.id === listing.categoryId);
  const location = db.locations.find((item) => item.id === listing.locationId);
  const region = location
    ? db.locations.find((item) => item.id === location.parentId)
    : null;
  const reviews = db.reviews.filter((item) => item.listingId === listing.id && item.status === 'published');
  const similar = similarListings(db.listings, listing, 3);
  const gallery = galleryImages(listing).map(src => ({ src, real: !src.startsWith('data:image/svg+xml') }));
  if (!gallery.length) gallery.push({ src: artworkFor(listing.id), real: false });


  const listingPoint = coordsFor(listing);
  const nearby = listingPoint
    ? db.listings
        .filter(
          (item) =>
            item.id !== listing.id &&
            item.status === 'published' &&
            typeof item.lat === 'number' &&
            typeof item.lng === 'number'
        )
        .map((item) => ({ item, km: haversineKm(listingPoint, item) }))
        .filter((entry) => entry.km <= 40)
        .sort((a, b) => a.km - b.km)
        .slice(0, 3)
    : [];
  const faqs = Array.isArray(listing.faqs) ? listing.faqs : [];
  const offers = Array.isArray(listing.offers) ? listing.offers : [];

  const view = fromHtml(`
    <div class="view view--listing">
      <div class="container listing-head">
        <h1>${esc(listing.title)}</h1>
        <div class="listing-head__meta">
          ${ratingBadge(listing.rating, listing.reviewCount)}
          <span class="badge badge--status">${icon('fa-location-dot')} ${esc(
    location ? location.name : 'Ghana'
  )}${region ? `, ${esc(region.name)}` : ''}</span>
          <span class="badge badge--status">${icon('fa-tag')} ${esc(
    listing.subcategory || listing.categoryName || 'Service'
  )}</span>
          ${listing.verified ? '<span class="badge badge--verified">Verified provider</span>' : ''}
        </div>
      </div>

      <div class="container listing-hero">
        <div class="gallery" id="listing-gallery">
          ${gallery
            .map(
              (image, index) => `
            <button class="gallery__item" type="button" data-gallery-index="${index}"
              aria-label="Open image ${index + 1} of ${gallery.length}">
              <img src="${esc(image.src)}" alt="${esc(
                image.real ? `${listing.title}, photo ${index + 1}` : listing.title
              )}" ${index === 0 ? '' : 'loading="lazy"'} width="1200" height="800">
              ${index === 0 ? `<span class="gallery__count">${gallery.length} ${gallery.length === 1 ? 'image' : 'images'}</span>` : ''}
            </button>`
            )
            .join('')}
        </div>
      </div>

      <div class="container listing-layout">
        <div class="listing-main">
          <section class="panel">
            <h2 class="panel__title">About this service</h2>
            ${listing.description
              .split('\n\n')
              .map((para) => `<p>${esc(para)}</p>`)
              .join('')}
            ${listing.features?.length ? `<h3>What's included</h3>
            <ul class="check-list">
              ${listing.features
                .map(
                  (feature) =>
                    `<li>${icon('fa-circle-check')} ${esc(feature)}</li>`
                )
                .join('')}
            </ul>` : ''}
          </section>

          ${
            offers.length
              ? `<section class="panel">
            <h2 class="panel__title">${icon('fa-tag')} Current offers</h2>
            <div class="offer-strip">
              ${offers
                .map(
                  (offer) => `
                <div class="offer">
                  <span class="offer__badge">${
                    offer.percent ? `−${offer.percent}%` : 'Offer'
                  }</span>
                  <div>
                    <p class="offer__title">${esc(offer.title)}</p>
                    <p class="offer__detail">${esc(offer.detail)}${
                    offer.expiresAt ? ` · valid until ${formatDate(offer.expiresAt)}` : ''
                  }</p>
                    <p class="offer__detail">Mention code
                      <span class="offer__code">${esc(offer.code)}</span> · demo offer, no payment is taken.</p>
                  </div>
                </div>`
                )
                .join('')}
            </div>
          </section>`
              : ''
          }

          ${
            faqs.length
              ? `<section class="panel" id="faqs">
            <h2 class="panel__title">Frequently asked</h2>
            <div class="faq-list">
              ${faqs
                .map(
                  (faq, index) => `
                <details class="faq"${index === 0 ? ' open' : ''}>
                  <summary>${esc(faq.question)}</summary>
                  <p>${esc(faq.answer)}</p>
                </details>`
                )
                .join('')}
            </div>
          </section>`
              : ''
          }

          <section class="panel">
            <h2 class="panel__title">About the provider</h2>
            <div class="provider-strip">
              ${avatar(provider.name || '', 56)}
              <div>
                <h3><a href="#/browse?provider=${esc(provider.id || '')}">${esc(
    provider.name || 'Unknown provider'
  )}</a></h3>
                <p class="muted">${esc(provider.tagline || '')}</p>
                <div class="cluster">
                  <span class="badge badge--status">${icon('fa-briefcase')} ${number(
    provider.completedJobs || 0
  )} jobs completed</span>
                  <span class="badge badge--status">${icon('fa-clock')} replies in ~${number(
    provider.responseMins || 0
  )} min</span>
                  <span class="badge badge--status">${icon('fa-calendar-check')} since ${
    provider.since || '–'
  }</span>
                </div>
              </div>
            </div>
            <p class="muted">${esc(provider.about || '')}</p>
          </section>

          <section class="panel" id="reviews">
            <div class="panel__head" style="padding:0 0 var(--s-3);border:0">
              <h2 class="panel__title">Reviews (${reviews.length})</h2>
              ${ratingBadge(listing.rating, listing.reviewCount)}
            </div>
            <div id="review-list"></div>
          </section>

          <section class="panel">
            <h2 class="panel__title">${icon('fa-map-location-dot')} Where the work happens</h2>
            <p class="muted">${esc(location ? location.name : 'Ghana')}${
    region ? `, ${esc(region.name)}` : ''
  } · the marker is the service area, not a street address.</p>
            <div id="listing-map"></div>
            ${
              nearby.length
                ? `<h3 class="nearby__title">Other services within 40 km</h3>
              <ul class="nearby-list">
                ${nearby
                  .map(
                    (entry) => `
                  <li>
                    <a href="#/listing/${esc(entry.item.slug)}">${esc(entry.item.title)}</a>
                    <span class="muted">${esc(entry.item.providerName)} · ${formatDistance(
                      entry.km
                    )} away</span>
                  </li>`
                  )
                  .join('')}
              </ul>`
                : ''
            }
          </section>
        </div>

        <aside class="listing-side" aria-label="Contact and pricing">
          <div class="panel contact-card">
            <div class="contact-card__price">
              ${priceLabel(listing)}
            </div>
            <button class="btn btn--primary btn--block" type="button" id="reveal-contact">
              ${icon('fa-phone')} Show contact details
            </button>
            <div id="contact-slot" class="contact-card__slot"></div>
            <ul class="contact-card__facts">
              <li>${icon('fa-clock')} ${esc(listing.hours || provider.hours || 'Mon–Sat · 08:00–18:00')}</li>
              <li>${icon('fa-location-dot')} ${esc(location ? location.name : 'Ghana')}</li>
              <li>${icon('fa-shield-halved')} Listed since ${formatDate(
                listing.createdAt
              )}</li>
              <li>${icon('fa-eye')} ${number(listing.views)} views</li>
            </ul>
            <div class="listing-actions" id="listing-actions">
              <button class="btn btn--ghost btn--block" type="button" id="save-listing">
                ${icon('fa-bookmark')} <span>Save</span>
              </button>
              <button class="btn btn--ghost btn--block" type="button" id="compare-listing">
                ${icon('fa-scale-balanced')} <span>Compare</span>
              </button>
              <button class="btn btn--ghost btn--block" type="button" id="share-listing">
                ${icon('fa-link')} Copy link
              </button>
              <button class="btn btn--ghost btn--block" type="button" id="book-listing">
                ${icon('fa-calendar-check')} Request a booking
              </button>
              <button class="btn btn--ghost btn--block" type="button" id="claim-listing">
                ${icon('fa-hand')} Claim this listing
              </button>
              <button class="btn btn--ghost btn--block" type="button" id="review-listing">
                ${icon('fa-pen')} Write a review
              </button>
            </div>
            <button class="btn btn--ghost btn--block" type="button" id="report-listing">
              ${icon('fa-flag')} Report this listing
            </button>
          </div>
          <div class="panel safety-card">
            <h2 class="panel__title">${icon('fa-triangle-exclamation')} Before you book</h2>
            <ul>
              <li>Agree the price and scope in writing first.</li>
              <li>Ask for a receipt for any deposit paid.</li>
              <li>Never pay the full amount before work starts.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  `);

  /* --- Reviews ------------------------------------------------------------ */
  const reviewList = view.querySelector('#review-list');
  if (!reviews.length) {
    reviewList.append(
      emptyState({
        title: 'No reviews yet',
        text: 'This listing has not been reviewed in the demo data.',
        iconName: 'fa-comment-dots',
      })
    );
  } else {
    reviewList.innerHTML = `
      <ul class="review-list">
        ${reviews
          .map(
            (review) => `
          <li class="review">
            <div class="review__head">
              ${avatar(review.authorName, 36)}
              <div class="review__who">
                <strong>${esc(review.authorName)}</strong>
                <span class="muted">${formatDate(review.createdAt)}</span>
              </div>
              ${stars(review.rating)}
            </div>
            <p>${esc(review.body)}</p>
            ${
              review.verifiedJob
                ? `<span class="badge badge--verified">${icon(
                    'fa-circle-check'
                  )} Verified job</span>`
                : ''
            }
          </li>`
          )
          .join('')}
      </ul>`;
  }

  /* --- Contact reveal ----------------------------------------------------- */
  const contactSlot = view.querySelector('#contact-slot');
  const revealButton = view.querySelector('#reveal-contact');
  revealButton.addEventListener('click', () => {
    const phone = provider.phone || '';
    const telHref = phone.replace(/[^\d+]/g, '');
    const digits = phone.replace(/\D/g, '');
    const message = encodeURIComponent(
      `Hi ${provider.name}, I found you on Zumah and would like a quote for "${listing.title}".`
    );
    contactSlot.innerHTML = `
      <a class="btn btn--block" href="tel:${esc(telHref)}">
        ${icon('fa-phone')} ${esc(phone)}
      </a>
      <a class="btn btn--block" href="https://wa.me/${esc(digits)}?text=${message}"
         target="_blank" rel="noopener noreferrer">
        <i class="fa-brands fa-whatsapp" aria-hidden="true"></i> WhatsApp
      </a>
      <a class="btn btn--ghost btn--block" href="#/provider/${esc(provider.slug || provider.id)}">View provider profile</a>
      <a class="btn btn--ghost btn--block" href="mailto:${esc(provider.email || '')}">
        ${icon('fa-envelope')} ${esc(provider.email || '')}
      </a>`;
    revealButton.remove();
  });

  /* --- Report flow -------------------------------------------------------- */
  view.querySelector('#report-listing').addEventListener('click', () => {
    openModal({
      title: 'Report this listing',
      body: `
        <p class="muted">Reports are stored locally in this prototype so the full flow is testable.</p>
        <div class="field">
          <label for="report-reason">What is wrong?</label>
          <select id="report-reason">
            ${REPORT_REASONS.map(
              (reason) => `<option>${esc(reason)}</option>`
            ).join('')}
          </select>
        </div>
        <div class="field">
          <label for="report-note">Anything else? <span class="muted">(optional)</span></label>
          <textarea id="report-note" rows="3" maxlength="400"
            placeholder="Add a short note for the review team"></textarea>
        </div>
        <p class="field__error" id="report-error" hidden></p>`,
      actions: [
        { label: 'Cancel' },
        {
          label: 'Submit report',
          tone: 'primary',
          keepOpen: true,
          onClick: () => {
            const reason = view.querySelector('#report-reason');
            const note = document.getElementById('report-note');
            const error = document.getElementById('report-error');
            const reasonEl = document.getElementById('report-reason');
            const noteValue = (note?.value || '').trim();

            if (noteValue.length > 400) {
              if (error) {
                error.hidden = false;
                error.textContent = 'Please keep the note under 400 characters.';
              }
              return;
            }

            const result = update((db2) => {
              db2.reports.push({
                id: `rep_${Date.now().toString(36)}`,
                listingId: listing.id,
                listingTitle: listing.title,
                reason: reasonEl ? reasonEl.value : REPORT_REASONS[0],
                note: noteValue,
                status: 'open',
                createdAt: new Date().toISOString(),
              });
            });

            if (!result.ok) {
              toast('Could not save the report. Storage may be full.', 'error');
              return;
            }
            closeModal();
            toast('Thanks, the report has been logged.', 'success');
            if (reason) reason.value = REPORT_REASONS[0];
          },
        },
      ],
    });
  });

  /* --- Similar services --------------------------------------------------- */
  if (similar.length) {
    const section = fromHtml(`
      <section class="section section--sunken">
        <div class="container">
          <div class="section__head">
            <div>
              <p class="eyebrow">Also worth a look</p>
              <h2>Similar services</h2>
            </div>
            <a class="btn" href="#/browse?category=${esc(listing.categorySlug)}">
              More in ${esc(category ? category.name : 'this category')}
            </a>
          </div>
          <div class="grid" id="similar-grid"></div>
        </div>
      </section>
    `);
    const grid = section.querySelector('#similar-grid');
    similar.forEach((item) => grid.append(listingCard(item, cardContext(db, item))));

    const crumbBar = document.createElement('div');
    crumbBar.className = 'container listing-crumbs';
    crumbBar.append(
      breadcrumbs([
        { label: 'Home', href: '#/' },
        {
          label: category ? category.name : 'Services',
          href: `#/category/${listing.categorySlug}`,
        },
        { label: listing.title },
      ])
    );
    view.prepend(crumbBar);
    view.querySelector('.listing-layout').after(section);
  }

  bindListingActions(view, listing, provider, db);

  /* --- Gallery + map ------------------------------------------------------ */
  view.querySelectorAll('[data-gallery-index]').forEach((button) => {
    button.addEventListener('click', () => {
      openLightbox(gallery, Number(button.dataset.galleryIndex) || 0, listing.title);
    });
  });

  if (listingPoint) {
    const map = createMap({
      markers: [
        {
          id: listing.id,
          lat: listingPoint.lat,
          lng: listingPoint.lng,
          title: listing.title,
          href: `#/listing/${listing.slug}`,
          group: location ? location.name : 'Ghana',
          meta: `${provider.name || ''} · ${listing.subcategory}`,
        },
      ],
      centre: listingPoint,
      zoom: 1.8,
      focusOnCentre: true,
      clustering: false,
    });
    const slot = view.querySelector('#listing-map');
    if (slot) slot.append(map.node);
    if (typeof context.setCleanup === 'function') context.setCleanup(() => map.destroy());
  }

  return view;
}

/* --- Gallery lightbox ----------------------------------------------------- */

function openLightbox(images, startIndex, title) {
  let index = startIndex;
  const overlay = fromHtml(`
    <div class="lightbox" role="dialog" aria-modal="true" aria-label="${esc(
      title
    )} photos">
      <div class="lightbox__bar">
        <p class="lightbox__caption" data-lightbox-caption></p>
        <button class="btn btn--ghost btn--icon" type="button" data-lightbox-close
          aria-label="Close photos">${icon('fa-xmark')}</button>
      </div>
      <div class="lightbox__stage">
        <img data-lightbox-image ${images.length === 1 ? 'data-single' : ''} alt="">
      </div>
      <div class="lightbox__nav">
        <button class="btn btn--ghost" type="button" data-lightbox-prev>
          ${icon('fa-arrow-left')} Previous
        </button>
        <button class="btn btn--ghost" type="button" data-lightbox-next>
          Next ${icon('fa-arrow-right')}
        </button>
      </div>
    </div>
  `);

  const image = overlay.querySelector('[data-lightbox-image]');
  const caption = overlay.querySelector('[data-lightbox-caption]');
  const previousFocus = document.activeElement;

  const paint = () => {
    const entry = images[index];
    image.src = entry.src;
    image.alt = `${title}, image ${index + 1}`;
    caption.textContent = `${title} · ${index + 1} of ${images.length}`;
  };

  const close = () => {
    overlay.remove();
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onKey);
    if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
  };

  const step = (delta) => {
    index = (index + delta + images.length) % images.length;
    paint();
  };

  const onKey = (event) => {
    if (event.key === 'Escape') close();
    if (event.key === 'ArrowRight') step(1);
    if (event.key === 'ArrowLeft') step(-1);
  };

  overlay.querySelector('[data-lightbox-close]').addEventListener('click', close);
  overlay.querySelector('[data-lightbox-prev]').addEventListener('click', () => step(-1));
  overlay.querySelector('[data-lightbox-next]').addEventListener('click', () => step(1));
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) close();
  });
  document.addEventListener('keydown', onKey);

  paint();
  document.body.append(overlay);
  document.body.style.overflow = 'hidden';
  overlay.querySelector('[data-lightbox-close]').focus();
}

/* --- Save, compare, share, book, claim ------------------------------------
   Every control writes through account-data.js, so capability and ownership
   checks live in one place rather than in the button handlers.
   -------------------------------------------------------------------------- */

function bindListingActions(view, listing, provider, db) {
  const single = db.settings.admin.single;
  const user = currentUser();
  const needUser = () => {
    if (user) return true;
    toast('Sign in to save, compare or book. Use the demo launcher.', 'error');
    return false;
  };

  /* Admin visibility settings win: a hidden control is removed, not inert. */
  if (!single.share) view.querySelector('#share-listing')?.remove();
  if (!single.booking) view.querySelector('#book-listing')?.remove();
  if (!single.claim) view.querySelector('#claim-listing')?.remove();

  const saveBtn = view.querySelector('#save-listing');
  const compareBtn = view.querySelector('#compare-listing');

  const paint = () => {
    if (saveBtn) {
      const saved = isFavorite(listing.id);
      saveBtn.innerHTML = `${icon('fa-bookmark')} <span>${saved ? 'Saved' : 'Save'}</span>`;
      saveBtn.setAttribute('aria-pressed', String(saved));
    }
    if (compareBtn) {
      const inCompare = compareIds().includes(listing.id);
      compareBtn.innerHTML = `${icon('fa-scale-balanced')} <span>${
        inCompare ? 'In compare' : 'Compare'
      }</span>`;
      compareBtn.setAttribute('aria-pressed', String(inCompare));
    }
  };
  paint();

  saveBtn?.addEventListener('click', () => {
    if (!needUser()) return;
    const result = toggleFavorite(listing.id);
    if (!result.ok) {
      toast(result.reason, 'error');
      return;
    }
    paint();
    toast(result.saved ? 'Saved to your list' : 'Removed from saved', 'success');
  });

  compareBtn?.addEventListener('click', () => {
    if (!needUser()) return;
    const result = toggleCompare(listing.id);
    if (!result.ok) {
      toast(result.reason, 'error');
      return;
    }
    paint();
    toast(result.added ? 'Added to compare' : 'Removed from compare', 'success');
  });

  view.querySelector('#share-listing')?.addEventListener('click', async () => {
    const url = `${location.origin}${location.pathname}#/listing/${listing.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied', 'success');
    } catch {
      openModal({
        title: 'Copy this link',
        body: `<p class="muted">The clipboard API was blocked, so the link is shown instead.</p>
          <input class="input" value="${esc(url)}" readonly>`,
        actions: [{ label: 'Close' }],
      });
    }
  });

  view.querySelector('#book-listing')?.addEventListener('click', () => {
    if (!needUser()) return;
    openModal({
      title: 'Request a booking',
      body: `<div class="form">
        <p class="muted">Request-based only: the provider confirms, declines or reschedules.
          Confirmed clashes are rejected.</p>
        <label class="field"><span>Date</span>
          <input class="input" id="book-date" type="date" required></label>
        <label class="field"><span>Time</span>
          <input class="input" id="book-time" type="time" value="09:00" required></label>
        <label class="field"><span>Note</span>
          <textarea class="input" id="book-note" rows="3" maxlength="300"></textarea></label>
        <p class="field__error" id="book-error" hidden></p>
      </div>`,
      actions: [
        { label: 'Cancel' },
        {
          label: 'Request booking',
          tone: 'primary',
          onClick: () => {
            const error = document.getElementById('book-error');
            const result = createBooking({
              listingId: listing.id,
              date: document.getElementById('book-date').value,
              time: document.getElementById('book-time').value,
              note: document.getElementById('book-note').value,
            });
            if (!result.ok) {
              if (error) {
                error.hidden = false;
                error.textContent = result.reason;
              }
              toast(result.reason, 'error');
              return;
            }
            toast('Booking requested', 'success');
            navigate('#/account/bookings');
          },
        },
      ],
    });
  });

  view.querySelector('#claim-listing')?.addEventListener('click', () => {
    if (!needUser()) return;
    openModal({
      title: 'Claim this listing',
      body: `<div class="form">
        <p class="muted">Evidence is a file name only. A moderator decides; approval is the only
          thing that transfers ownership.</p>
        <label class="field"><span>Your name</span>
          <input class="input" id="claim-name" value="${esc(user.name)}" required></label>
        <label class="field"><span>Email</span>
          <input class="input" id="claim-email" type="email" value="${esc(user.email)}" required></label>
        <label class="field"><span>Phone</span>
          <input class="input" id="claim-phone" placeholder="+233 24 000 0000"></label>
        <label class="field"><span>Relationship to the business</span>
          <select class="input" id="claim-relationship">
            <option>I run this business</option>
            <option>I am an authorised manager</option>
            <option>Former manager</option>
          </select></label>
        <label class="field"><span>Evidence label</span>
          <input class="input" id="claim-evidence" value="business-registration-demo.pdf"></label>
        <p class="field__error" id="claim-error" hidden></p>
      </div>`,
      actions: [
        { label: 'Cancel' },
        {
          label: 'Submit claim',
          tone: 'primary',
          onClick: () => {
            const error = document.getElementById('claim-error');
            const result = submitClaim({
              listingId: listing.id,
              name: document.getElementById('claim-name').value,
              email: document.getElementById('claim-email').value,
              phone: document.getElementById('claim-phone').value,
              relationship: document.getElementById('claim-relationship').value,
              evidence: document.getElementById('claim-evidence').value,
            });
            if (!result.ok) {
              if (error) {
                error.hidden = false;
                error.textContent = result.reason;
              }
              toast(result.reason, 'error');
              return;
            }
            toast('Claim submitted for review', 'success');
          },
        },
      ],
    });
  });

  view.querySelector('#review-listing')?.addEventListener('click', () => {
    if (!needUser()) return;
    const criteria = db.settings.admin.reviews.criteria || [];
    openModal({
      title: `Review ${listing.title}`,
      body: `<div class="form">
        <p class="muted">One review per customer per listing. Reviews are moderated before they
          affect the score.</p>
        <label class="field"><span>Rating</span>
          <select class="input" id="review-rating">
            <option value="5">5, excellent</option>
            <option value="4">4, good</option>
            <option value="3">3, fair</option>
            <option value="2">2, poor</option>
            <option value="1">1, bad</option>
          </select></label>
        <label class="field"><span>Your experience</span>
          <textarea class="input" id="review-body" rows="4" maxlength="600"></textarea>
          <small class="field__help">At least ${
            db.settings.admin.reviews.minLength
          } characters.${criteria.length ? ` Criteria: ${criteria.join(', ')}.` : ''}</small>
        </label>
        <p class="field__error" id="review-error" hidden></p>
      </div>`,
      actions: [
        { label: 'Cancel' },
        {
          label: 'Submit review',
          tone: 'primary',
          onClick: () => {
            const error = document.getElementById('review-error');
            const result = submitReview({
              listingId: listing.id,
              rating: document.getElementById('review-rating').value,
              body: document.getElementById('review-body').value,
            });
            if (!result.ok) {
              if (error) {
                error.hidden = false;
                error.textContent = result.reason;
              }
              toast(result.reason, 'error');
              return;
            }
            toast(
              result.status === 'pending' ? 'Review held for moderation' : 'Review published',
              'success'
            );
            navigate(`#/listing/${listing.slug}`);
          },
        },
      ],
    });
  });
}
