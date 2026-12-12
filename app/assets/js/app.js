/* ==========================================================================
   Zumah, application bootstrap
   Boots the store, mounts the shell, registers routes and starts the router.
   ========================================================================== */

import { init, reset, subscribe } from './store.js';
import { navigate, route, setNotFound, start, render } from './router.js';
import { siteFooter, siteHeader, toast } from './components.js';
import { homeView } from './views.js';
import { browseView } from './views-browse.js';
import {
  categoriesView,
  categoryView,
  locationsView,
  providersView,
} from './views-taxonomy.js';
import { listingView } from './views-listing.js';
import { notFoundView, statusView } from './views-misc.js';
import { demoView, signInView, registerView } from './views-auth.js';
import { accountView, visibleTabs } from './views-account.js';
import { wizardView } from './views-wizard.js';
import { adminView, MODULES } from './views-admin.js';
import { mountAssistant } from './assistant.js';
import { signInAs, currentUser, refreshSession } from './auth.js';
import {
  contentPageView,
  contactView,
  pricingView,
  offersView,
  requestView,
  providerProfileView,
  locationDetailView,
} from './views-public.js';

const outlet = document.getElementById('outlet');
const headerSlot = document.getElementById('app-header');
const footerSlot = document.getElementById('app-footer');

if (!outlet) {
  throw new Error('[zumah] missing #outlet, check index.html');
}

/* --- Boot ----------------------------------------------------------------- */

const { db, source } = init();
console.info(
  `[zumah] store ready (${source}): ${db.listings.length} listings, ${db.providers.length} providers, ${db.categories.length} categories`
);

/* `?as=<role>` signs into a demo role before first paint, for QA and for a
   quick way into the dashboard without the launcher. */
const bootQuery = new URLSearchParams(window.location.search);
if (bootQuery.has('as')) {
  signInAs(bootQuery.get('as'));
}

/* --- Shell ---------------------------------------------------------------- */

let lastFooter;
function mountChrome(currentDb) {
  headerSlot.firstElementChild?.dispose();
  headerSlot.innerHTML = '';
  headerSlot.append(siteHeader(currentDb, visibleTabs(currentUser()), MODULES));
  // Keep the newsletter form and its live feedback during unrelated writes.
  const footerState = JSON.stringify([currentDb.settings, currentDb.categories, currentDb.pages]);
  if (footerState !== lastFooter) {
    footerSlot.replaceChildren(siteFooter(currentDb));
    lastFooter = footerState;
  }
  applyTheme(currentDb);
}

/* Theme tokens from the admin appearance settings. */
function applyTheme(currentDb) {
  const appearance = (currentDb.settings.admin || {}).appearance || {};
  const root = document.documentElement;
  if (appearance.brandColor) root.style.setProperty('--brand', appearance.brandColor);
  root.dataset.density = appearance.density || 'comfortable';
  root.dataset.buttons = appearance.buttonStyle || 'solid';
  root.dataset.heroArt = appearance.showHeroArt === false ? 'off' : 'on';
}

mountChrome(db);

/* --- Routes --------------------------------------------------------------- */

const guard = (view) => (context) => view(context) || notFoundView(context);

route('/', homeView);
route('/browse', browseView);
route('/categories', categoriesView);
route('/category/:slug', guard(categoryView));
route('/providers', providersView);
route('/locations', locationsView);
route('/listing/:slug', guard(listingView));
route('/demo', demoView);
route('/signin', signInView);
route('/register', registerView);
route('/account/wizard', wizardView);
route('/account', accountView);
route('/account/:tab', accountView);
route('/admin', adminView);
route('/admin/:tab', adminView);
route('/request', requestView);
route('/pricing', pricingView);
route('/offers', offersView);
route('/contact', contactView);
route('/help', () => contentPageView({ params: { slug: 'help' } }));
route('/page/:slug', guard(contentPageView));
route('/provider/:slug', guard(providerProfileView));
route('/location/:slug', guard(locationDetailView));
route('/status', statusView);

setNotFound(notFoundView);

/* --- Reactivity ----------------------------------------------------------- */

/* Any committed write re-renders the current route so counters stay honest. */
subscribe(({ db: next }) => {
  mountChrome(next);
  render(outlet);
});

/* A role switch changes the header (account menu, bell) as well as the body. */
window.addEventListener('zumah:session', () => {
  mountChrome(init().db);
  render(outlet);
});

/* Another tab moved the data or the session along; adopt it. */
window.addEventListener('storage', (event) => {
  if (event.key === 'zumah:v1:session') refreshSession();
  if (event.key !== 'zumah:v1' && event.key !== 'zumah:v1:session') return;
  mountChrome(init().db);
  render(outlet);
});

/* --- Keyboard affordances ------------------------------------------------- */

document.addEventListener('keydown', (event) => {
  if (event.key !== '/' || event.metaKey || event.ctrlKey) return;
  if (document.querySelector('dialog[open]')) return;
  const tag = (event.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
  const search = document.getElementById('hero-q') || document.getElementById('f-q');
  if (!search) return;
  event.preventDefault();
  search.focus();
});

/* --- Start ---------------------------------------------------------------- */

start(outlet);
mountAssistant();

/* Expose a tiny console API for manual QA and screenshots. */
window.zumah = {
  reset() {
    const result = reset();
    if (result.ok) {
      toast('Demo data restored', 'success');
      mountChrome(result.db);
    } else {
      toast(`Reset failed (${result.reason})`, 'error');
    }
    return result;
  },
  inspect() {
    return init().db;
  },
  go(to) {
    navigate(to);
  },
};

/* `?probe=1` prints layout measurements into the DOM for headless QA.
   Add `&scroll=<px>` to scroll first, which is how the sticky header is tested. */
if (new URLSearchParams(window.location.search).has('probe')) {
  const probeQuery = new URLSearchParams(window.location.search);
  /* Count real scroll events: `is-stuck` rides on them, so a missing event and
     a broken class look identical from the outside. */
  let scrollEvents = 0;
  window.addEventListener('scroll', () => {
    scrollEvents += 1;
  }, { passive: true });
  setTimeout(() => {
    const scrollTo = Number(probeQuery.get('scroll')) || 0;
    const anchorSelector = probeQuery.get('anchor');
    const anchorTarget = anchorSelector ? document.querySelector(anchorSelector) : null;
    const jump = () => {
      if (scrollTo) window.scrollTo(0, scrollTo);
      if (anchorTarget) anchorTarget.scrollIntoView();
    };
    /* `is-stuck` is toggled by the scroll event, and a route that is still
       painting can clamp that scroll, so jump only after `load`. */
    let reported = false;
    const report = () => {
      if (reported) return;
      reported = true;
      const selectors = [
        '.site-header',
        '.hero',
        '.hero__grid',
        '.hero__inner',
        '.hero__title',
        '.hero__search',
        '.hero__mosaic',
        '.listing-layout',
        '.browse-layout',
        '.map',
        'body',
      ];
      const lines = [
        `viewport=${window.innerWidth}x${window.innerHeight}`,
        `scrollY=${Math.round(window.scrollY)}`,
      ];
      for (const selector of selectors) {
        const node = document.querySelector(selector);
        if (!node) continue;
        const rect = node.getBoundingClientRect();
        lines.push(
          `${selector} x=${Math.round(rect.x)} y=${Math.round(rect.y)} w=${Math.round(rect.width)} scrollW=${node.scrollWidth}`
        );
      }
      lines.push(`errors=${(window.zumahErrors || []).length}`);
      (window.zumahErrors || []).forEach((message, index) => {
        lines.push(`err${index}: ${message}`);
      });
      /* Sticky state: `&scroll=<px>` proves the header stays at y=0, this
         proves the scrolled look and the `scroll-padding-top` seam both fire. */
      const header = document.querySelector('.site-header');
      if (header) {
        const headerStyle = getComputedStyle(header);
        lines.push(
          `header position=${headerStyle.position} stuck=${header.classList.contains('is-stuck')} border=${headerStyle.borderBottomColor} scrolls=${scrollEvents} forced=${forced}`
        );
      }
      if (anchorSelector) {
        if (anchorTarget) {
          const rect = anchorTarget.getBoundingClientRect();
          const headerHeight = header ? Math.round(header.getBoundingClientRect().height) : 0;
          lines.push(
            `anchor ${anchorSelector} y=${Math.round(rect.y)} headerH=${headerHeight}`
          );
        } else {
          lines.push(`anchor ${anchorSelector} not found`);
        }
      }
      /* Sticky audit (opt in with `&audit`): a sticky header only sticks while
         every ancestor between it and the viewport is a non-scrolling box. */
      if (header && probeQuery.has('audit')) {
        const rootStyle = getComputedStyle(document.documentElement);
        lines.push(`html overflow=${rootStyle.overflowX}/${rootStyle.overflowY}`);
        let ancestor = header.parentElement;
        while (ancestor) {
          const style = getComputedStyle(ancestor);
          if (document.querySelector('dialog[open]')) return;
  const tag = ancestor.tagName.toLowerCase() + (ancestor.id ? `#${ancestor.id}` : '');
          lines.push(
            `up <${tag}> overflow=${style.overflowX}/${style.overflowY} contain=${style.contain} transform=${style.transform === 'none' ? 'none' : 'set'}`
          );
          ancestor = ancestor.parentElement;
        }
      }
      document.querySelectorAll('img[src*="photos/"]').forEach((img) => {
        lines.push(
          `img ${img.getAttribute('src')} natural=${img.naturalWidth}x${img.naturalHeight}`
        );
      });
      const pre = document.createElement('pre');
      pre.id = 'layout-probe';
      pre.textContent = lines.join('\n');
      pre.style.cssText =
        'position:fixed;inset:auto 0 0 0;z-index:9999;background:#fff;color:#000;font:12px monospace;padding:8px;white-space:pre-wrap';
      document.body.append(pre);
    };
    /* A headless page with nothing animating may not produce frames, so a timer
       drives the report, and `load` guarantees the layout is final first. */
    let forced = false;
    const settle = () => {
      jump();
      setTimeout(() => {
        /* A page that never paints never dispatches a scroll event, so replay
           one to exercise the handler `is-stuck` depends on. */
        if (!scrollEvents && window.scrollY > 8) {
          forced = true;
          window.dispatchEvent(new Event('scroll'));
        }
        setTimeout(report, 60);
      }, 400);
    };
    if (document.readyState === 'complete') settle();
    else window.addEventListener('load', settle, { once: true });
  }, 300);
}
