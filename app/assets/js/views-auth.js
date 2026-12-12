/* ==========================================================================
   Zumah — sign in, register and the demo launcher
   Mock auth only. The demo launcher is the intended way in: it shows the
   fixed credentials so nothing is hidden behind developer tools.
   ========================================================================== */

import { esc } from './util.js';
import { fromHtml, icon, toast } from './components.js';
import { get } from './store.js';
import {
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  signIn,
  signInAs,
  signUp,
  currentUser,
} from './auth.js';
import { navigate } from './router.js';

function getBrand() {
  return get().settings.brand;
}
function authAside({ eyebrow, title, lede, benefits, foot }) {
  const brand = getBrand();
  return `
    <aside class="auth__aside">
      <a class="auth__aside-brand" href="#/" aria-label="Zumah — home">
        <img src="${esc(brand.wordmarkCompactLight)}" alt="Zumah" width="599" height="163">
      </a>
      <div class="auth__aside-body">
        <p class="eyebrow">${esc(eyebrow)}</p>
        <h2 class="auth__aside-title">${esc(title)}</h2>
        <p class="auth__aside-lede">${esc(lede)}</p>
        <ul class="auth__benefits">
          ${benefits.map((item) => `<li>${icon('fa-check')}<span>${esc(item)}</span></li>`).join('')}
        </ul>
      </div>
      <p class="auth__aside-foot">${foot || ''}</p>
    </aside>`;
}

function authShell(aside, cardBody) {
  const brand = getBrand();
  return fromHtml(`
    <div class="auth">
      ${aside}
      <section class="auth__panel">
        <div class="auth__card">
          <a class="auth__mobile-brand" href="#/" aria-label="Zumah — home">
            <img src="${esc(brand.wordmarkCompactInk)}" alt="Zumah" width="599" height="163">
          </a>
          ${cardBody}
        </div>
      </section>
    </div>
  `);
}

/* --- Demo launcher -------------------------------------------------------- */

export function demoView() {
  const user = currentUser();
  const cards = DEMO_ACCOUNTS.map((account) => {
    const active = account.role === 'guest' ? !user : user && user.role === account.role;
    return `
      <article class="launch-card${active ? ' is-active' : ''}">
        <span class="launch-card__icon">${icon(account.icon)}</span>
        <p class="launch-card__role">${esc(account.role)}${active ? ' · signed in' : ''}</p>
        <h2>${esc(account.name)}</h2>
        <p class="launch-card__blurb">${esc(account.blurb)}</p>
        ${
          account.email
            ? `<dl class="launch-card__creds">
                 <dt>Email</dt><dd>${esc(account.email)}</dd>
                 <dt>Password</dt><dd>${esc(DEMO_PASSWORD)}</dd>
               </dl>`
            : '<p class="launch-card__creds" style="grid-template-columns:1fr">No account needed.</p>'
        }
        <button class="btn ${account.role === 'guest' ? '' : 'btn--primary'} btn--sm" type="button"
          data-role="${esc(account.role)}">
          ${
            active
              ? 'Current role'
              : account.role === 'guest'
                ? 'Continue as guest'
                : `Enter as ${account.role}`
          }
        </button>
      </article>
    `;
  }).join('');

  const node = fromHtml(`
    <div class="launch">
      <header class="launch__head">
        <p class="eyebrow">Demo launcher</p>
        <h1>Four roles, one datastore</h1>
        <p>Switching roles changes what you can see and do. Every guard is simulated in the
          browser — these are fake accounts with a fixed password, and sign-in here is not security.</p>
      </header>
      <div class="launch-grid">${cards}</div>
      <div class="callout callout--warn launch__note">
        ${icon('fa-triangle-exclamation')} Never type a real password into a prototype. Password resets
        are simulated: use the launcher instead of waiting for an email. Signed in as
        <strong>${esc(user ? `${user.name} (${user.role})` : 'guest')}</strong>.
      </div>
    </div>
  `);

  node.querySelectorAll('[data-role]').forEach((button) => {
    button.addEventListener('click', () => {
      const role = button.dataset.role;
      const result = signInAs(role);
      if (!result.ok) {
        toast(result.reason, 'error');
        return;
      }
      toast(role === 'guest' ? 'Browsing as guest' : `Signed in as ${role}`, 'success');
      navigate(role === 'admin' ? '#/admin' : role === 'guest' ? '#/' : '#/account');
    });
  });

  return node;
}

/* --- Sign in -------------------------------------------------------------- */

export function signInView(context) {
  const aside = authAside({
    eyebrow: 'Member sign-in',
    title: 'Your saved listings, quotes and bookings are waiting.',
    lede:
      'Sign in to pick up where you left off. Guests can browse and compare; everything else belongs to an account.',
    benefits: [
      'Saved listings and side-by-side comparison',
      'Service requests matched to providers near you',
      'Bookings, enquiries and quotes in one inbox',
    ],
    foot: 'Demo build · seeded data · nothing leaves your browser',
  });

  const demoRows = DEMO_ACCOUNTS.filter((account) => account.email)
    .map(
      (account) => `<button class="auth__demo-row" type="button" data-fill="${esc(account.role)}">
        <span>
          <strong>${esc(account.name)}</strong>
          <span>${esc(account.email)}</span>
        </span>
        ${icon('fa-arrow-right')}
      </button>`
    )
    .join('');

  const node = authShell(
    aside,
    `<header class="auth__head">
      <p class="eyebrow">Sign in</p>
      <h1 class="auth__title">Welcome back</h1>
      <p class="auth__lede">Use a demo account below, or one you created.</p>
    </header>
    <form class="auth__form" novalidate>
      <div class="auth-field">
        <label class="auth-field__label" for="signin-email">Email</label>
        <input class="auth-field__control" id="signin-email" name="email" type="email"
          autocomplete="username" value="${esc(
            context.query.email || 'customer@example.invalid'
          )}" required>
        <p class="auth-field__error" data-error="email" hidden></p>
      </div>
      <div class="auth-field">
        <label class="auth-field__label" for="signin-password">Password</label>
        <div class="auth-field__row">
          <input class="auth-field__control" id="signin-password" name="password" type="password"
            autocomplete="current-password" value="${esc(DEMO_PASSWORD)}" required>
          <button class="auth-field__toggle" type="button" data-toggle-password
            aria-label="Show password">${icon('fa-eye')}</button>
        </div>
        <p class="auth-field__error" data-error="password" hidden></p>
      </div>
      <p class="auth__error" role="alert" hidden></p>
      <div class="auth__actions">
        <button class="auth__submit" type="submit">Sign in</button>
        <span class="auth__alt">New here? <a href="#/register">Create an account</a></span>
      </div>
    </form>
    <div class="auth__divider">or use a demo account</div>
    <div class="auth__demo">${demoRows}</div>
    <p class="auth__foot">All three demo accounts use <code>${esc(
      DEMO_PASSWORD
    )}</code>. <a href="#/demo">Open the launcher</a></p>`
  );

  const form = node.querySelector('form');
  const password = form.querySelector('#signin-password');
  form.querySelector('[data-toggle-password]').addEventListener('click', (event) => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    event.currentTarget.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    event.currentTarget.innerHTML = icon(show ? 'fa-eye-slash' : 'fa-eye');
  });

  node.querySelectorAll('[data-fill]').forEach((button) => {
    button.addEventListener('click', () => {
      const account = DEMO_ACCOUNTS.find((item) => item.role === button.dataset.fill);
      form.email.value = account.email;
      form.password.value = DEMO_PASSWORD;
      form.email.focus();
      toast(`Credentials filled for ${account.name}`, 'info');
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const error = form.querySelector('.auth__error');
    const result = signIn(form.email.value, form.password.value);
    if (!result.ok) {
      error.hidden = false;
      error.textContent = result.reason;
      return;
    }
    toast(`Signed in as ${result.user.name}`, 'success');
    const next = context.query.next || (result.user.role === 'admin' ? '#/admin' : '#/account');
    navigate(next.startsWith('#') ? next : `#${next}`);
  });

  return node;
}


/* --- Register ------------------------------------------------------------- */

export function registerView(context) {
  const wantsProvider = context.query.provider === '1';
  const aside = authAside({
    eyebrow: 'Join Zumah',
    title: 'Customers compare. Providers get found.',
    lede:
      'One account covers both sides. Tick "list services" below and you will also get listings, leads and analytics.',
    benefits: [
      'Free account — pay only if you want extra visibility',
      'Verified badges are earned, never bought',
      'Your data stays in this browser; nothing is transmitted',
    ],
    foot: 'Demo build · synthetic contacts only',
  });

  const node = authShell(
    aside,
    `<header class="auth__head">
      <p class="eyebrow">Create an account</p>
      <h1 class="auth__title">Start here</h1>
      <p class="auth__lede">Takes under a minute. The store keeps a fixed demo password.</p>
    </header>
    <form class="auth__form" novalidate>
      <div class="auth-field">
        <label class="auth-field__label" for="reg-name">Full name</label>
        <input class="auth-field__control" id="reg-name" name="name" type="text"
          autocomplete="name" required>
        <p class="auth-field__error" data-error="name" hidden></p>
      </div>
      <div class="auth-field">
        <label class="auth-field__label" for="reg-email">Email</label>
        <input class="auth-field__control" id="reg-email" name="email" type="email"
          autocomplete="email" required>
        <p class="auth-field__hint">Demo only — use something like <code>you@example.com</code>.</p>
        <p class="auth-field__error" data-error="email" hidden></p>
      </div>
      <div class="auth-field">
        <label class="auth-field__label" for="reg-phone">Phone <span class="muted">(optional)</span></label>
        <input class="auth-field__control" id="reg-phone" name="phone" type="tel"
          autocomplete="tel" placeholder="+233 24 000 0000">
      </div>
      <div class="auth-field">
        <label class="auth-field__label" for="reg-password">Password</label>
        <div class="auth-field__row">
          <input class="auth-field__control" id="reg-password" name="password" type="password"
            autocomplete="new-password" minlength="8" required>
          <button class="auth-field__toggle" type="button" data-toggle-password
            aria-label="Show password">${icon('fa-eye')}</button>
        </div>
        <p class="auth-field__hint">At least 8 characters. Stored as demo text, never hashed.</p>
        <p class="auth-field__error" data-error="password" hidden></p>
      </div>
      <label class="checkline">
        <input type="checkbox" name="provider" ${wantsProvider ? 'checked' : ''}>
        <span>I want to list services as a provider</span>
      </label>
      <label class="checkline">
        <input type="checkbox" name="terms" required>
        <span>I accept the <a href="#/page/terms">terms</a> and
          <a href="#/page/privacy">privacy policy</a>.</span>
      </label>
      <p class="auth__error" role="alert" hidden></p>
      <div class="auth__actions">
        <button class="auth__submit" type="submit">Create account</button>
        <span class="auth__alt">Already have one? <a href="#/signin">Sign in</a></span>
      </div>
    </form>
    <p class="auth__foot">Prefer not to register? <a href="#/demo">Use a demo account</a></p>`
  );

  const form = node.querySelector('form');
  const password = form.querySelector('#reg-password');
  form.querySelector('[data-toggle-password]').addEventListener('click', (event) => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    event.currentTarget.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    event.currentTarget.innerHTML = icon(show ? 'fa-eye-slash' : 'fa-eye');
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const error = form.querySelector('.auth__error');
    const fail = (field, message) => {
      form.querySelectorAll('.auth-field__error').forEach((slot) => {
        slot.hidden = true;
      });
      const slot = form.querySelector(`[data-error="${field}"]`);
      if (slot) {
        slot.hidden = false;
        slot.textContent = message;
      }
      error.hidden = true;
    };

    if (!form.terms.checked) {
      error.hidden = false;
      error.textContent = 'Accept the terms to continue.';
      return;
    }
    const result = signUp({
      name: form.name.value,
      email: form.email.value,
      password: form.password.value,
      phone: form.phone.value,
      becomeProvider: form.provider.checked,
    });
    if (!result.ok) {
      if (result.field) fail(result.field, result.reason);
      else {
        error.hidden = false;
        error.textContent = result.reason;
      }
      return;
    }
    toast('Account created', 'success');
    navigate(result.user.role === 'provider' ? '#/account/wizard' : '#/account');
  });

  return node;
}

/* --- Restricted access ---------------------------------------------------- */

export function restrictedView({ reason = 'signin', user = null, needs = 'this area' } = {}) {
  const signedIn = Boolean(user);

  if (signedIn) {
    return fromHtml(`
      <div class="restricted">
        <span class="restricted__icon">${icon('fa-lock')}</span>
        <h1>Not available for this role</h1>
        <p>Your demo role (<strong>${esc(user.role)}</strong>) cannot open ${esc(
          needs
        )}. Role guards are simulated in the store — switch role from the launcher to inspect it.</p>
        <div class="restricted__actions">
          <a class="btn btn--primary" href="#/demo">Open demo launcher</a>
          <a class="btn" href="#/account">Back to dashboard</a>
        </div>
        <p class="muted" style="margin-top:var(--s-4)">Reason code: <code>${esc(reason)}</code></p>
      </div>
    `);
  }

  return fromHtml(`
    <div class="restricted">
      <span class="restricted__icon">${icon('fa-right-to-bracket')}</span>
      <h1>Sign in required</h1>
      <p>Guests can browse and compare, but ${esc(
        needs
      )} belongs to an account. This is a demo guard, not real security.</p>
      <div class="restricted__actions">
        <a class="btn btn--primary" href="#/signin">Sign in</a>
        <a class="btn" href="#/register">Create an account</a>
        <a class="btn" href="#/demo">Use a demo account</a>
      </div>
      <p class="muted" style="margin-top:var(--s-4)">Reason code: <code>${esc(reason)}</code></p>
    </div>
  `);
}

