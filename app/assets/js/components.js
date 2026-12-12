/* ==========================================================================
   Zumah — shared UI components
   Every function returns a real DOM element; no global state.
   ========================================================================== */

import { el, esc, money, initials, uid } from './util.js';
import { artworkFor } from './artwork.js';
import { formatDistance } from './geo.js';
import { currentUser, unreadCount, signOut } from './auth.js';
import { update } from './store.js';

/** Build an element from an HTML string. */
export function fromHtml(html) {
  const template = document.createElement('template');
  template.innerHTML = String(html).trim();
  return template.content.firstElementChild;
}

export function icon(name, extra = '') {
  return `<i class="fa-solid ${esc(name)} ${extra}" aria-hidden="true"></i>`;
}

/* --- Atoms ---------------------------------------------------------------- */

export function stars(rating) {
  const value = Number(rating) || 0;
  const full = Math.floor(value);
  const half = value - full >= 0.5;
  let out = '';
  for (let i = 0; i < 5; i += 1) {
    if (i < full) out += '<i class="fa-solid fa-star"></i>';
    else if (i === full && half) out += '<i class="fa-solid fa-star-half-stroke"></i>';
    else out += '<i class="fa-regular fa-star"></i>';
  }
  return `<span class="stars" aria-hidden="true">${out}</span>`;
}

export function ratingBadge(rating, count, opts = {}) {
  return `<span class="rating" aria-label="Rated ${Number(rating).toFixed(1)} out of 5">
    ${icon('fa-star')}<strong>${Number(rating).toFixed(1)}</strong>
    ${opts.hideCount ? '' : `<small>(${Number(count) || 0})</small>`}
  </span>`;
}

export function priceLabel(listing, opts = {}) {
  if (!listing) return '';
  if (listing.priceType === 'quote' || !listing.price) {
    return `<span class="listing-card__price">Quote<small>on request</small></span>`;
  }
  const value = money(listing.price, listing.currency);
  const prefix = listing.priceType === 'from' ? 'From ' : '';
  const note = opts.hideNote ? '' : `<small>${esc(listing.priceNote)}</small>`;
  return `<span class="listing-card__price">${prefix}${value}${note}</span>`;
}

export function avatar(name, size = 40) {
  const label = esc(initials(name));
  const hue = Array.from(String(name)).reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 360;
  return `<span class="avatar" style="--avatar-size:${size}px;--avatar-hue:${hue}" aria-hidden="true">${label}</span>`;
}

/* --- Listing card --------------------------------------------------------- */

/**
 * @param {object} listing
 * @param {object} context { category, provider, locationLabel, providersById }
 */
export function listingCard(listing, context = {}) {
  const image = listing.images && listing.images[0]
    ? listing.images[0]
    : artworkFor(listing.id);
  const category = context.category || { name: listing.categoryName };
  const place = context.locationLabel || '';
  const distance = Number.isFinite(context.distanceKm)
    ? formatDistance(context.distanceKm)
    : '';
  const flags = [];
  if (listing.featured) flags.push('<span class="badge badge--featured">Featured</span>');
  if (listing.verified) flags.push('<span class="badge badge--verified">Verified</span>');

  return fromHtml(`
    <article class="listing-card">
      <div class="listing-card__media">
        <img src="${esc(image)}" alt="" loading="lazy" width="640" height="400">
        <div class="listing-card__flags">${flags.join('')}</div>
      </div>
      <div class="listing-card__body">
        <span class="listing-card__category">${esc(category.name)}${
    place ? ` · ${esc(place)}` : ''
  }${distance ? ` · ${esc(distance)} away` : ''}</span>
        <h3 class="listing-card__title">
          <a href="#/listing/${esc(listing.slug)}">${esc(listing.title)}</a>
        </h3>
        <p class="listing-card__summary">${esc(listing.summary)}</p>
        <div class="listing-card__foot">
          ${priceLabel(listing)}
          ${ratingBadge(listing.rating, listing.reviewCount)}
        </div>
      </div>
    </article>
  `);
}

export function providerCard(provider, context = {}) {
  const place = context.locationLabel || '';
  const counts = provider.listingCount ?? (provider.listingIds || []).length;
  return fromHtml(`
    <article class="provider-card">
      ${avatar(provider.name, 48)}
      <div class="provider-card__body">
        <h3 class="provider-card__title">
          <a href="#/browse?provider=${esc(provider.id)}">${esc(provider.name)}</a>
        </h3>
        <p class="provider-card__tagline">${esc(provider.tagline)}</p>
        <div class="cluster">
          ${ratingBadge(provider.rating, provider.reviewCount)}
          <span class="badge badge--status">${counts} ${counts === 1 ? 'listing' : 'listings'}</span>
          ${place ? `<span class="badge badge--status">${esc(place)}</span>` : ''}
        </div>
      </div>
    </article>
  `);
}

/* --- Feedback ------------------------------------------------------------- */

export function emptyState({ title, text, iconName = 'fa-inbox', action = null }) {
  const node = fromHtml(`
    <div class="empty-state">
      <span class="empty-state__icon">${icon(iconName)}</span>
      <h3>${esc(title)}</h3>
      <p>${esc(text)}</p>
    </div>
  `);
  if (action) {
    const button = el(
      action.href ? 'a' : 'button',
      {
        class: 'btn btn--primary',
        href: action.href || null,
        type: action.href ? null : 'button',
      },
      action.label
    );
    if (!action.href && typeof action.onClick === 'function') {
      button.addEventListener('click', action.onClick);
    }
    node.append(button);
  }
  return node;
}

export function toast(message, tone = 'info') {
  let region = document.getElementById('toast-region');
  if (!region) {
    region = el('div', {
      id: 'toast-region',
      class: 'toast-region',
      role: 'status',
      'aria-live': 'polite',
    });
    document.body.append(region);
  }
  const node = el('div', { class: `toast toast--${tone}` }, message);
  region.append(node);
  setTimeout(() => node.classList.add('is-leaving'), 3200);
  setTimeout(() => node.remove(), 3600);
  return node;
}

/* --- Chrome --------------------------------------------------------------- */

export function siteHeader(db) {
  const settings = db.settings;
  const user = currentUser();
  const unread = user ? unreadCount(user.id) : 0;
  const links = settings.nav
    .map(
      (item) =>
        `<a class="site-nav__link" href="${esc(item.href)}" data-nav-href="${esc(
          item.href
        )}">${esc(item.label)}</a>`
    )
    .join('');

  const accountArea = user
    ? `
      <a class="btn btn--ghost btn--icon header-bell" href="#/account/notifications" aria-label="Notifications${
        unread ? ` (${unread} unread)` : ''
      }">
        ${icon('fa-bell')}${unread ? `<span class="header-bell__count">${unread}</span>` : ''}
      </a>
      <div class="account-menu">
        <button class="account-menu__trigger" type="button" aria-expanded="false" aria-controls="account-menu-list">
          ${avatar(user.name, 32)}
          <span class="account-menu__name">${esc(user.name.split(' ')[0])}</span>
          ${icon('fa-chevron-down', 'account-menu__caret')}
        </button>
        <div class="account-menu__list" id="account-menu-list" role="menu" hidden>
          <p class="account-menu__role">${esc(user.role)}${user.status === 'suspended' ? ' · suspended' : ''}</p>
          <a role="menuitem" href="#/account">${icon('fa-gauge-high')} Dashboard</a>
          <a role="menuitem" href="#/account/listings">${icon('fa-rectangle-list')} My listings</a>
          ${user.role === 'admin' ? `<a role="menuitem" href="#/admin">${icon('fa-shield-halved')} Admin console</a>` : ''}
          <a role="menuitem" href="#/account/profile">${icon('fa-user-pen')} My profile</a>
          <a role="menuitem" href="#/demo">${icon('fa-people-group')} Switch demo role</a>
          <button role="menuitem" type="button" data-sign-out>${icon('fa-arrow-right-from-bracket')} Sign out</button>
        </div>
      </div>`
    : `<a class="btn btn--ghost btn--sm" href="#/signin">Sign in</a>
       <a class="btn btn--primary btn--sm" href="#/register">List a service</a>`;

  const node = fromHtml(`
    <header class="site-header" id="site-header">
      <div class="container site-header__inner">
        <a class="brand" href="#/" aria-label="${esc(settings.siteName)} — home">
          <img class="brand__wordmark" src="${esc(
            settings.brand.wordmarkCompactInk
          )}" alt="${esc(settings.siteName)}" width="599" height="163">
        </a>
        <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Menu">
          ${icon('fa-bars')}
        </button>
        <nav class="site-nav" id="site-nav" aria-label="Primary">${links}</nav>
        <div class="site-header__actions">
          ${accountArea}
        </div>
      </div>
    </header>
  `);

  const toggle = node.querySelector('.nav-toggle');
  const nav = node.querySelector('#site-nav');
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  nav.addEventListener('click', (event) => {
    if (!event.target.closest('a')) return;
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
  });

  const trigger = node.querySelector('.account-menu__trigger');
  const menu = node.querySelector('.account-menu__list');
  if (trigger && menu) {
    const close = () => {
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      document.removeEventListener('click', onOutside, true);
    };
    const open = () => {
      menu.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      /* Defer the outside-click guard so the click that opens it cannot also
         close it in the same event turn. */
      setTimeout(() => document.addEventListener('click', onOutside, true), 0);
      menu.querySelector('a, button')?.focus();
    };
    const onOutside = (event) => {
      if (!node.contains(event.target)) close();
    };
    trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      if (menu.hidden) open();
      else close();
    });
    /* Selecting any item — link or sign-out button — collapses the menu. */
    menu.addEventListener('click', () => close());
    menu.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        close();
        trigger.focus();
      }
    });
    /* Route changes rebuild the body, not the header: collapse explicitly so
       the menu never stays pinned open after navigation. */
    window.addEventListener('zumah:route', close);
    node.querySelector('[data-sign-out]')?.addEventListener('click', () => {
      signOut();
      toast('Signed out', 'info');
      location.hash = '#/';
    });
  }

  /* The mobile drawer behaves the same way: it must close after navigating. */
  const closeNav = () => {
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
  };
  window.addEventListener('zumah:route', closeNav);

  const onScroll = () => node.classList.toggle('is-stuck', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  return node;
}

export function breadcrumbs(trail) {
  const items = trail
    .map((crumb, index) => {
      const last = index === trail.length - 1;
      const body = last
        ? `<span aria-current="page">${esc(crumb.label)}</span>`
        : `<a href="${esc(crumb.href)}">${esc(crumb.label)}</a>`;
      return `<li>${body}</li>`;
    })
    .join('');
  return fromHtml(
    `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol>${items}</ol></nav>`
  );
}

export function siteFooter(db) {
  const settings = db.settings;
  const topCategories = db.categories.slice(0, 5);
  const contact = settings.contact;
  const phoneHref = contact.phone.replace(/[^\d+]/g, '');
  const legalPages = db.pages.filter((page) => page.kind === 'legal');

  const node = fromHtml(`
    <footer class="site-footer">
      <div class="container">
        <div class="site-footer__grid">
          <div class="site-footer__brand">
            <img src="${esc(settings.brand.wordmarkCompactLight)}" alt="${esc(
              settings.siteName
            )}" width="599" height="163" class="site-footer__wordmark">
            <p>${esc(settings.footer.blurb)}</p>
            <p class="site-footer__contact">
              ${icon('fa-location-dot')} ${esc(contact.address)}<br>
              ${icon('fa-clock')} ${esc(contact.hours)}<br>
              ${icon('fa-envelope')} ${esc(contact.email)}
            </p>
            <form class="newsletter" data-newsletter>
              <label class="newsletter__label" for="newsletter-email">Get new listings by email</label>
              <div class="newsletter__row">
                <input class="input" id="newsletter-email" name="email" type="email" required
                  placeholder="you@example.com" autocomplete="email">
                <button class="btn btn--primary btn--sm" type="submit">Join</button>
              </div>
              <label class="checkline checkline--tiny">
                <input type="checkbox" name="consent" required>
                <span>I agree to occasional emails. Demo only — unsubscribe any time.</span>
              </label>
              <p class="newsletter__status" role="status" aria-live="polite"></p>
            </form>
          </div>
          <nav aria-label="Explore">
            <h2 class="site-footer__heading">Explore</h2>
            <ul class="site-footer__links">
              <li><a href="#/browse">All services</a></li>
              <li><a href="#/categories">Categories</a></li>
              <li><a href="#/locations">Locations</a></li>
              <li><a href="#/browse?sort=newest">Newest listings</a></li>
            </ul>
          </nav>
          <nav aria-label="Popular categories">
            <h2 class="site-footer__heading">Popular categories</h2>
            <ul class="site-footer__links">
              ${topCategories
                .map(
                  (category) =>
                    `<li><a href="#/category/${esc(category.slug)}">${esc(
                      category.name
                    )}</a></li>`
                )
                .join('')}
            </ul>
          </nav>
          <nav aria-label="For professionals">
            <h2 class="site-footer__heading">For professionals</h2>
            <ul class="site-footer__links">
              <li><a href="#/register?provider=1">List a service</a></li>
              <li><a href="#/pricing">Plans &amp; pricing</a></li>
              <li><a href="#/request">Request a service</a></li>
              <li><a href="#/account">Provider dashboard</a></li>
              <li><a href="#/help">Provider help</a></li>
            </ul>
          </nav>
          <nav aria-label="Company and support">
            <h2 class="site-footer__heading">Company</h2>
            <ul class="site-footer__links">
              <li><a href="#/page/about">About</a></li>
              <li><a href="#/contact">Contact</a></li>
              <li><a href="#/help">Help &amp; FAQ</a></li>
              <li><a href="#/status">Prototype status</a></li>
            </ul>
          </nav>
          <div>
            <h2 class="site-footer__heading">Contact</h2>
            <ul class="site-footer__links">
              <li><a href="tel:${esc(phoneHref)}">${esc(contact.phoneDisplay)}</a></li>
              <li><a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a></li>
              <li><a href="#/status">Prototype status</a></li>
            </ul>
          </div>
        </div>
        <div class="site-footer__legal">
          <h2 class="site-footer__heading">Legal</h2>
          <ul class="site-footer__links site-footer__links--row">
            ${legalPages
              .map(
                (page) =>
                  `<li><a href="#/page/${esc(page.slug)}">${esc(page.title)}</a></li>`
              )
              .join('')}
            <li><button class="linklike" type="button" data-cookie-prefs>Cookie preferences</button></li>
          </ul>
        </div>
        <div class="site-footer__bottom">
          <span>© ${new Date().getFullYear()} ${esc(settings.siteName)}</span>
          <span>${esc(settings.footer.legal)}</span>
        </div>
      </div>
    </footer>
  `);

  /* Newsletter: explicit consent, stored locally, no network. */
  const form = node.querySelector('[data-newsletter]');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const email = form.email.value.trim().toLowerCase();
    const status = form.querySelector('.newsletter__status');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      status.textContent = 'Enter a valid email address.';
      status.dataset.tone = 'error';
      return;
    }
    if (!form.consent.checked) {
      status.textContent = 'Tick the consent box to join.';
      status.dataset.tone = 'error';
      return;
    }
    const result = update((draft) => {
      const existing = draft.newsletter.find((row) => row.email === email);
      if (existing) {
        existing.unsubscribedAt = null;
        existing.consentAt = new Date().toISOString();
      } else {
        draft.newsletter.push({
          id: uid('sub'),
          email,
          consentAt: new Date().toISOString(),
          unsubscribedAt: null,
          source: 'footer',
        });
      }
      return draft;
    });
    status.dataset.tone = result.ok ? 'success' : 'error';
    status.textContent = result.ok
      ? 'Added. Demo only — nothing was emailed.'
      : 'Could not save the subscription (storage full).';
    if (result.ok) form.reset();
  });

  /* Cookie preferences: one optional local flag, no third-party anything. */
  node.querySelector('[data-cookie-prefs]').addEventListener('click', () => {
    openModal({
      title: 'Cookie preferences',
      body: `<p>This build sets no cookies. Local storage holds your demo data and session.
        You can also switch off the anonymous local usage events that feed provider analytics.</p>
        <label class="checkline"><input type="checkbox" checked disabled>
          <span>Essential storage — required for the demo to work</span></label>
        <label class="checkline"><input type="checkbox" id="cookie-analytics">
          <span>Local usage events for provider analytics (no network)</span></label>`,
      actions: [
        { label: 'Cancel' },
        {
          label: 'Save preferences',
          tone: 'primary',
          onClick: () => {
            const box = document.getElementById('cookie-analytics');
            const value = box ? box.checked : true;
            try {
              window.localStorage.setItem('zumah:v1:cookies', JSON.stringify({ analytics: value }));
            } catch {
              /* preference is simply not persisted */
            }
            toast(`Preferences saved (analytics ${value ? 'on' : 'off'})`, 'success');
          },
        },
      ],
    });
    try {
      const saved = JSON.parse(window.localStorage.getItem('zumah:v1:cookies') || '{}');
      const box = document.getElementById('cookie-analytics');
      if (box && saved.analytics === false) box.checked = false;
    } catch {
      /* no stored preference */
    }
  });

  return node;
}

/* --- Pagination ----------------------------------------------------------- */

/**
 * @param {object} pager  result of util.paginate()
 * @param {(page:number)=>void} onPage
 */
export function pagination(pager, onPage) {
  if (!pager || pager.pageCount <= 1) return null;

  const buttons = [];
  const push = (page, label, opts = {}) => {
    buttons.push(
      `<button type="button" class="page-btn${opts.active ? ' is-active' : ''}"
        data-page="${page}"${opts.active ? ' aria-current="page"' : ''}${
        opts.disabled ? ' disabled' : ''
      } aria-label="${esc(opts.label || `Page ${page}`)}">${label}</button>`
    );
  };

  push(pager.page - 1, icon('fa-chevron-left'), {
    disabled: pager.page === 1,
    label: 'Previous page',
  });

  const start = Math.max(1, Math.min(pager.page - 1, pager.pageCount - 2));
  for (let page = start; page <= Math.min(pager.pageCount, start + 2); page += 1) {
    push(page, String(page), { active: page === pager.page });
  }

  push(pager.page + 1, icon('fa-chevron-right'), {
    disabled: pager.page === pager.pageCount,
    label: 'Next page',
  });

  const node = fromHtml(`
    <div class="pagination">
      <p class="pagination__summary">Showing <strong>${pager.from}–${pager.to}</strong> of <strong>${pager.total}</strong></p>
      <div class="pagination__controls">${buttons.join('')}</div>
    </div>
  `);

  node.querySelectorAll('button[data-page]').forEach((button) => {
    button.addEventListener('click', () => {
      const page = Number(button.dataset.page);
      if (!page || page < 1 || page > pager.pageCount) return;
      onPage(page);
    });
  });
  return node;
}

/* --- Modal ---------------------------------------------------------------- */

let openDialog = null;

export function closeModal() {
  if (!openDialog) return;
  openDialog.remove();
  openDialog = null;
  document.body.style.overflow = '';
}

/**
 * Focus-managed dialog. Closes on Escape and backdrop click.
 * @param {{title:string, body:string, actions?:Array<object>}} config
 */
export function openModal({ title, body, actions = [] }) {
  closeModal();
  const dialog = fromHtml(`
    <div class="modal" role="presentation">
      <div class="modal__scrim" data-close></div>
      <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div class="modal__head">
          <h2 id="modal-title">${esc(title)}</h2>
          <button type="button" class="btn btn--ghost btn--icon" data-close aria-label="Close">${icon(
            'fa-xmark'
          )}</button>
        </div>
        <div class="modal__body">${body}</div>
        <div class="modal__foot"></div>
      </div>
    </div>
  `);

  const foot = dialog.querySelector('.modal__foot');
  actions.forEach((action) => {
    const button = el(
      'button',
      {
        type: 'button',
        class: `btn ${action.tone === 'primary' ? 'btn--primary' : ''}`,
      },
      action.label
    );
    button.addEventListener('click', () => {
      if (typeof action.onClick === 'function') action.onClick();
      if (action.keepOpen !== true) closeModal();
    });
    foot.append(button);
  });
  if (!actions.length) foot.remove();

  dialog.querySelectorAll('[data-close]').forEach((node) => {
    node.addEventListener('click', closeModal);
  });

  document.body.append(dialog);
  document.body.style.overflow = 'hidden';
  openDialog = dialog;

  const onKey = (event) => {
    if (event.key === 'Escape') {
      closeModal();
      document.removeEventListener('keydown', onKey);
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = dialog.querySelectorAll(
      'a[href], button:not([disabled]), input, select, textarea'
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };
  document.addEventListener('keydown', onKey);

  const closeButton = dialog.querySelector('.modal__head button');
  if (closeButton) closeButton.focus();

  return dialog;
}



