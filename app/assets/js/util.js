/* ==========================================================================
   Zumah — shared helpers
   Pure functions only: no DOM singletons, no storage access.
   ========================================================================== */

/** Shorthand query helpers. */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) =>
  Array.from(root.querySelectorAll(sel));

/**
 * Tiny hyperscript factory. Returns a real DOM element.
 * el('a', { href: '#/x', class: 'chip' }, 'Label')
 */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key === 'html') node.innerHTML = value;
    else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else node.setAttribute(key, value === true ? '' : String(value));
  }
  append(node, children);
  return node;
}

function append(node, children) {
  for (const child of children.flat(4)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(
      child instanceof Node ? child : document.createTextNode(String(child))
    );
  }
}

/** Escape untrusted text before interpolating into an innerHTML template. */
export function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Deterministic 32-bit string hash (FNV-1a). */
export function hashString(input) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Seeded PRNG — same seed always yields the same stream (mulberry32). */
export function makeRng(seed) {
  let state = typeof seed === 'number' ? seed >>> 0 : hashString(String(seed));
  return function rng() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = (rng, list) =>
  list[Math.floor(rng() * list.length) % list.length];
export const int = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));
export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export function slugify(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

export function titleCase(value) {
  return String(value ?? '').replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

export function initials(name) {
  return String(name ?? '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('')
    .toUpperCase();
}

export function uid(prefix = 'id') {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${random}`;
}

export function debounce(fn, wait = 220) {
  let timer;
  return function debounced(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  };
}

/* --- Formatting ----------------------------------------------------------- */

const moneyFormatters = new Map();

export function money(amount, currency = 'GHS', options = {}) {
  const key = `${currency}:${options.decimals ?? 0}`;
  if (!moneyFormatters.has(key)) {
    moneyFormatters.set(
      key,
      new Intl.NumberFormat('en-GH', {
        style: 'currency',
        currency,
        maximumFractionDigits: options.decimals ?? 0,
        minimumFractionDigits: options.decimals ?? 0,
      })
    );
  }
  const safe = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return moneyFormatters.get(key).format(safe);
}

export function number(value) {
  return new Intl.NumberFormat('en-GH').format(Number(value) || 0);
}

function toDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value, style = 'medium') {
  const date = toDate(value);
  if (!date) return '';
  const options =
    style === 'long'
      ? { year: 'numeric', month: 'long', day: 'numeric' }
      : { year: 'numeric', month: 'short', day: 'numeric' };
  return new Intl.DateTimeFormat('en-GB', options).format(date);
}

export function formatDateTime(value) {
  const date = toDate(value);
  if (!date) return '';
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function timeAgo(value) {
  const date = toDate(value);
  if (!date) return '';
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const table = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  for (const [unit, secondsInUnit] of table) {
    if (Math.abs(seconds) >= secondsInUnit) {
      return rtf.format(Math.round(seconds / secondsInUnit), unit);
    }
  }
  return 'just now';
}

export function truncate(text, max = 160) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

/* --- Collections ---------------------------------------------------------- */

export function paginate(items, page = 1, perPage = 9) {
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  const current = clamp(Number(page) || 1, 1, pageCount);
  const start = (current - 1) * perPage;
  return {
    items: items.slice(start, start + perPage),
    page: current,
    perPage,
    total,
    pageCount,
    from: total === 0 ? 0 : start + 1,
    to: Math.min(start + perPage, total),
  };
}

export function groupBy(list, keyFn) {
  return list.reduce((acc, item) => {
    const key = keyFn(item);
    (acc[key] ||= []).push(item);
    return acc;
  }, {});
}

export function sortBy(list, selector, direction = 'asc') {
  const factor = direction === 'desc' ? -1 : 1;
  return [...list].sort((a, b) => {
    const left = selector(a);
    const right = selector(b);
    if (left === right) return 0;
    return (left < right ? -1 : 1) * factor;
  });
}

export const average = (values) =>
  values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0;

export const round = (value, places = 1) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

