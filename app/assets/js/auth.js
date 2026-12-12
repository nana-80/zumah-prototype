/* ==========================================================================
   Zumah, mock authentication and capability checks
   Deliberately NOT security: the password is compared in the browser and the
   session is a localStorage stamp. Production needs server-side auth, password
   hashing, HttpOnly cookies and CSRF protection. Stated in the README.
   ========================================================================== */

import { SESSION_KEY, get, update } from './store.js';
import { uid } from './util.js';

/* Fixed demo credentials, shown on the demo launcher and in the README. */
export const DEMO_PASSWORD = 'ZumahDemo123!';

export const DEMO_ACCOUNTS = [
  {
    role: 'guest',
    email: null,
    name: 'Guest',
    icon: 'fa-user-secret',
    blurb: 'Browse, search and compare. Favourites and reviews need an account.',
  },
  {
    role: 'customer',
    email: 'customer@example.invalid',
    name: 'Kwesi Mensah',
    icon: 'fa-user',
    blurb: 'Saved listings, enquiries, service requests, quotes and bookings.',
  },
  {
    role: 'provider',
    email: 'provider@example.invalid',
    name: 'Yaw Antwi',
    icon: 'fa-briefcase',
    blurb: 'Listings, leads, quotes, bookings, billing and analytics.',
  },
  {
    role: 'admin',
    email: 'admin@example.invalid',
    name: 'Ama Boateng',
    icon: 'fa-shield-halved',
    blurb: 'Moderation queue, directory settings, users, billing and reports.',
  },
];

/* The seed uses @zumah.example; the launcher advertises @example.invalid as
   the brief requires. Both resolve to the same demo account. */
const EMAIL_ALIASES = {
  'customer@example.invalid': 'customer@zumah.example',
  'provider@example.invalid': 'provider@zumah.example',
  'admin@example.invalid': 'admin@zumah.example',
};

/** The three accounts the seed owns; only these are safe to repair in place. */
export const SEEDED_USER_IDS = ['user_admin', 'user_customer', 'user_provider'];

export const ROLE_RANK = { guest: 0, customer: 1, provider: 2, admin: 3 };

/* --- Session -------------------------------------------------------------- */

let cached = undefined;

function readSession() {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeSession(session) {
  try {
    if (session) window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch (error) {
    console.warn('[zumah] session could not be persisted', error);
  }
  cached = session;
  window.dispatchEvent(new CustomEvent('zumah:session', { detail: session }));
}

// Another tab changed the shared stamp. Refresh without emitting a write.
export function refreshSession() {
  cached = readSession();
}

/** Raw session stamp (userId + role + sign-in time) or null. */
export function session() {
  if (cached === undefined) cached = readSession();
  return cached;
}

/** The signed-in user record, or null for a guest. */
export function currentUser() {
  const stamp = session();
  if (!stamp) return null;
  const user = get().users.find((item) => item.id === stamp.userId);
  if (!user || user.status === 'suspended') {
    writeSession(null);
    return null;
  }
  return user;
}

export const isSignedIn = () => Boolean(currentUser());
export const isAdmin = () => (currentUser() || {}).role === 'admin';
export const isProvider = () => (currentUser() || {}).role === 'provider';

/** The provider profile owned by the signed-in user, if any. */
export function currentProvider() {
  const user = currentUser();
  if (!user || !user.providerId) return null;
  return get().providers.find((item) => item.id === user.providerId) || null;
}

/* --- Sign in / out -------------------------------------------------------- */

function normaliseEmail(email) {
  const clean = String(email || '').trim().toLowerCase();
  return EMAIL_ALIASES[clean] || clean;
}

/**
 * @returns {{ok:true, user:object}|{ok:false, reason:string}}
 */
export function signIn(email, password) {
  const db = get();
  const normalised = normaliseEmail(email);
  const user = db.users.find((item) => item.email === normalised);
  if (!user) return { ok: false, reason: 'No demo account uses that email.' };
  if (user.password !== password) {
    /* Self-heal a stale demo store. An earlier build seeded `demo1234`; browsers
       that still hold that payload would reject the advertised password for
       ever. A correct demo password repairs the three seeded records in place
       instead of failing, and user-created accounts are never touched. */
    const healable = SEEDED_USER_IDS.includes(user.id) && password === DEMO_PASSWORD;
    if (!healable) {
      return { ok: false, reason: 'That password does not match the demo account.' };
    }
    update((draft) => {
      const row = draft.users.find((item) => item.id === user.id);
      if (row) row.password = DEMO_PASSWORD;
    });
    user.password = DEMO_PASSWORD;
  }
  if (user.status === 'suspended') return { ok: false, reason: 'This demo account is suspended.' };
  writeSession({ userId: user.id, role: user.role, startedAt: new Date().toISOString() });
  audit('auth.signed_in', 'user', user.id, `${user.email} signed in`);
  return { ok: true, user };
}

export function signOut() {
  const user = currentUser();
  if (user) audit('auth.signed_out', 'user', user.id, `${user.email} signed out`);
  writeSession(null);
  return { ok: true };
}

/** One-click demo entry used by the launcher. */
export function signInAs(role) {
  const account = DEMO_ACCOUNTS.find((item) => item.role === role);
  if (!account || role === 'guest') {
    writeSession(null);
    return { ok: true, user: null };
  }
  return signIn(account.email, DEMO_PASSWORD);
}

/**
 * Register a customer, optionally with a provider profile in the same step.
 * @returns {{ok:true, user:object}|{ok:false, reason:string, field?:string}}
 */
export function signUp({ name, email, password, phone = '', becomeProvider = false }) {
  const clean = String(email || '').trim().toLowerCase();
  if (!name || name.trim().length < 2) {
    return { ok: false, reason: 'Enter a name.', field: 'name' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    return { ok: false, reason: 'Enter a valid email address.', field: 'email' };
  }
  if (String(password || '').length < 8) {
    return { ok: false, reason: 'Use at least 8 characters.', field: 'password' };
  }

  const db = get();
  if (db.users.some((item) => item.email === clean)) {
    return { ok: false, reason: 'That email already has a demo account.', field: 'email' };
  }

  const userId = uid('user');
  const providerId = becomeProvider ? uid('prov') : null;
  const now = new Date().toISOString();

  const result = update((draft) => {
    draft.users.push({
      id: userId,
      name: name.trim(),
      email: clean,
      password,
      phone,
      role: becomeProvider ? 'provider' : 'customer',
      status: 'active',
      providerId,
      createdAt: now,
      about: '',
      website: '',
      verifications: { email: false, phone: false, business: false },
      notifications: { email: true, product: true, marketing: false },
      preferences: { view: 'grid', currency: 'GHS', radiusKm: 25, digest: 'weekly' },
    });
    if (becomeProvider) {
      draft.providers.push({
        id: providerId,
        name: name.trim(),
        slug: String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
        tagline: 'New provider on Zumah',
        type: 'individual',
        verified: false,
        rating: 0,
        reviewCount: 0,
        listingIds: [],
        listingCount: 0,
        categoryIds: [],
        ownerUserId: userId,
        coverage: [],
        branches: [],
        portfolio: [],
        hours: 'Mon–Sat · 08:00–18:00',
        createdAt: now,
      });
    }
    draft.notifications.push({
      id: uid('ntf'),
      userId,
      type: 'system',
      title: 'Welcome to Zumah',
      body: becomeProvider
        ? 'Your provider profile is ready. Add your first listing to appear in search.'
        : 'Your account is ready. Save listings to compare them later.',
      href: becomeProvider ? '#/account/add' : '#/account/saved',
      read: false,
      createdAt: now,
    });
    return draft;
  });

  if (!result.ok) return { ok: false, reason: 'Could not save the account (storage full).' };
  writeSession({ userId, role: becomeProvider ? 'provider' : 'customer', startedAt: now });
  audit('user.created', 'user', userId, `${clean} registered${becomeProvider ? ' as a provider' : ''}`);
  return { ok: true, user: currentUser() };
}

/* --- Capabilities ---------------------------------------------------------
   Checked in views AND again in mutation helpers, because a role switch must
   not be able to mutate another owner's records.
   -------------------------------------------------------------------------- */

const GUEST_CAPS = ['browse', 'listing.report', 'support.create'];
const CUSTOMER_CAPS = [
  ...GUEST_CAPS,
  'favorite',
  'compare',
  'listing.review',
  'enquiry.create',
  'request.create',
  'quote.accept',
  'booking.create',
  'claim.create',
  'profile.edit',
];
const PROVIDER_CAPS = [
  ...CUSTOMER_CAPS,
  'listing.create',
  'listing.edit.own',
  'listing.archive.own',
  'listing.duplicate.own',
  'listing.renew.own',
  'lead.view',
  'lead.respond',
  'quote.create',
  'booking.manage',
  'promotion.buy',
  'media.manage',
  'verification.submit',
  'analytics.view',
  'billing.manage',
];

export const CAPABILITIES = {
  guest: GUEST_CAPS,
  customer: CUSTOMER_CAPS,
  provider: PROVIDER_CAPS,
};

/**
 * @param {object|null} user signed-in user (null for guest)
 * @param {string} capability e.g. 'listing.edit.own'
 * @param {object} [resource] record being acted on, checked for ownership
 */
export function can(user, capability, resource = null) {
  if (!user) return GUEST_CAPS.includes(capability);
  if (user.role === 'admin') return true;
  const rank = ROLE_RANK[user.role] ?? 0;
  const list = rank >= ROLE_RANK.provider ? PROVIDER_CAPS : CUSTOMER_CAPS;
  if (!list.includes(capability)) return false;
  if (capability.endsWith('.own') && resource) {
    return (
      resource.userId === user.id ||
      resource.ownerUserId === user.id ||
      resource.providerId === user.providerId ||
      resource.customerId === user.id
    );
  }
  return true;
}

/** Route guard: { ok } or { ok:false, reason:'signin'|'forbidden' }. */
export function requireSignIn() {
  const user = currentUser();
  if (!user) return { ok: false, reason: 'signin', user: null };
  return { ok: true, user };
}

export function requireRole(roles) {
  const user = currentUser();
  if (!user) return { ok: false, reason: 'signin', user: null };
  if (!roles.includes(user.role)) return { ok: false, reason: 'forbidden', user };
  return { ok: true, user };
}

/* --- Side effects: audit, notifications, outbox ----------------------------- */

function adminSettings() {
  const db = get();
  return (db.settings && db.settings.admin) || {};
}

/** Append an audit entry unless the admin switched recording off. */
export function audit(action, target, targetId, detail = '') {
  const settings = adminSettings();
  if (settings.tools && settings.tools.showAudit === false) return { ok: true, skipped: true };
  const actor = currentUser();
  return update((draft) => {
    draft.auditLog.unshift({
      id: uid('aud'),
      action,
      target,
      targetId,
      detail,
      actorId: actor ? actor.id : null,
      actorName: actor ? actor.name : 'system',
      createdAt: new Date().toISOString(),
    });
    draft.auditLog = draft.auditLog.slice(0, 300);
    return draft;
  });
}

/** In-app notification for one user. */
export function notify(userId, type, title, body, href = '#/account') {
  return update((draft) => {
    draft.notifications.unshift({
      id: uid('ntf'),
      userId,
      type,
      title,
      body,
      href,
      read: false,
      createdAt: new Date().toISOString(),
    });
    return draft;
  });
}

/**
 * Render a template into the demo outbox. Never sends anything anywhere.
 * @param {string} template key from settings.admin.email.templates
 * @param {string} to recipient address
 * @param {object} vars replacements for {{name}} style placeholders
 */
export function sendMail(template, to, vars = {}) {
  const settings = adminSettings();
  const email = settings.email || {};
  const def = (email.templates || []).find((item) => item.key === template);
  const render = (text) =>
    String(text || '').replace(/\{\{(\w+)\}\}/g, (_, key) =>
      vars[key] === undefined ? `{{${key}}}` : String(vars[key])
    );
  return update((draft) => {
    draft.outbox.unshift({
      id: uid('mail'),
      to,
      from: email.sender || 'no-reply@zumah.example',
      subject: render(def ? def.subject : template),
      body: render(def ? def.body : ''),
      template,
      createdAt: new Date().toISOString(),
    });
    draft.outbox = draft.outbox.slice(0, 60);
    return draft;
  });
}

/** Number of unread notifications for a user. */
export function unreadCount(userId) {
  if (!userId) return 0;
  return get().notifications.filter((item) => item.userId === userId && !item.read).length;
}
