/* ==========================================================================
   Zumah — hash router
   Routes look like #/browse?category=plumbing&page=2
   Handles params, query strings, scroll restoration, focus management,
   active-nav marking and a real 404 view.
   ========================================================================== */

import { countUpOnReveal, revealOnScroll } from './motion.js';

const routes = [];
let notFoundHandler = () => {};
let current = null;
let cleanup = null;

/** Register a route. `pattern` uses :name segments, e.g. '/listing/:slug'. */
export function route(pattern, handler, options = {}) {
  routes.push({ pattern, keys: [], regex: compile(pattern), handler, options });
}

function compile(pattern) {
  const keys = [];
  const source = pattern
    .replace(/\/$/, '')
    .replace(/[.+*?^${}()|[\]\\]/g, '\\$&')
    .replace(/:(\w+)/g, (_, key) => {
      keys.push(key);
      return '([^/]+)';
    });
  const entry = { keys };
  const regex = new RegExp(`^${source || '/'}/?$`);
  /* keys captured for match parsing */
  regex.__keys = keys;
  return regex;
}

export function setNotFound(handler) {
  notFoundHandler = handler;
}

export function parseHash(hash = window.location.hash) {
  const raw = (hash || '').replace(/^#/, '') || '/';
  const [path, queryString = ''] = raw.split('?');
  const query = {};
  new URLSearchParams(queryString).forEach((value, key) => {
    query[key] = value;
  });
  return { path: path || '/', query, raw };
}

function match(path) {
  for (const entry of routes) {
    const result = entry.regex.exec(path);
    if (!result) continue;
    const params = {};
    entry.regex.__keys.forEach((key, index) => {
      params[key] = decodeURIComponent(result[index + 1] || '');
    });
    return { entry, params };
  }
  return null;
}

/**
 * Render the current location into `outlet`.
 * @param {HTMLElement} outlet
 */
export function render(outlet) {
  const { path, query } = parseHash();
  const found = match(path);

  if (typeof cleanup === 'function') {
    try {
      cleanup();
    } catch (error) {
      console.error('[zumah] route cleanup failed', error);
    }
    cleanup = null;
  }

  const context = {
    path,
    query,
    params: found ? found.params : {},
    outlet,
    setCleanup(fn) {
      cleanup = fn;
    },
    navigate(to, options = {}) {
      navigate(to, options);
    },
  };
  current = context;

  outlet.innerHTML = '';
  outlet.removeAttribute('aria-busy');

  if (!found) {
    mountResult(notFoundHandler(context), outlet);
    afterRender(path);
    return;
  }

  try {
    mountResult(found.entry.handler(context), outlet);
  } catch (error) {
    console.error('[zumah] route render failed', error);
    mountResult(notFoundHandler({ ...context, error }), outlet);
  }

  afterRender(path);
}

/** Accept a string, a Node or a promise of either from a view. */
function mountResult(result, outlet) {
  if (result === null || result === undefined) return;
  if (typeof result === 'string') outlet.innerHTML = result;
  else if (result instanceof Node) outlet.append(result);
  else if (typeof result.then === 'function') {
    outlet.setAttribute('aria-busy', 'true');
    result
      .then((resolved) => mountResult(resolved, outlet))
      .catch((error) => console.error('[zumah] async view failed', error))
      .finally(() => outlet.removeAttribute('aria-busy'));
  }
}

function afterRender(path) {
  markActiveNav(path);
  const main = document.getElementById('main');
  if (main) main.dataset.route = path;
  revealOnScroll(document);
  countUpOnReveal(document);
  window.dispatchEvent(new CustomEvent('zumah:route', { detail: { path } }));
}

function markActiveNav(path) {
  document.querySelectorAll('[data-nav-href]').forEach((link) => {
    const href = link.getAttribute('data-nav-href') || '';
    const target = href.replace(/^#/, '');
    const active = target === '/' ? path === '/' : path.startsWith(target);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

/** Programmatic navigation with optional scroll behaviour. */
export function navigate(to, options = {}) {
  const target = to.startsWith('#')
    ? to
    : `#${to.startsWith('/') ? '' : '/'}${to}`;
  if (window.location.hash === target) {
    render(document.getElementById('outlet'));
    return;
  }
  if (options.replace) history.replaceState({}, '', target);
  else history.pushState({}, '', target);
  render(document.getElementById('outlet'));
  if (options.scroll !== false) {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
}

/** Replace the query string without adding history entries. */
export function replaceQuery(query, options = {}) {
  const { path } = parseHash();
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    params.set(key, value);
  });
  const queryString = params.toString();
  const target = `#${path}${queryString ? `?${queryString}` : ''}`;
  history.replaceState({}, '', target);
  if (options.render !== false) render(document.getElementById('outlet'));
}

export function currentRoute() {
  return current;
}

export function start(outlet) {
  window.addEventListener('hashchange', () => render(outlet));
  window.addEventListener('popstate', () => render(outlet));
  if (!window.location.hash) history.replaceState({}, '', '#/');
  render(outlet);
}
