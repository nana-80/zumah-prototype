import { esc } from './util.js';

const shortcuts = [
  ['#/', 'Home', 'fa-house'],
  ['#/browse', 'Browse', 'fa-magnifying-glass'],
];

const paths = {
  'fa-house': 'M3 10L12 3 21 10V21H15V14H9V21H3Z',
  'fa-magnifying-glass': 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  'fa-circle-plus': 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12h8M12 8v8',
  'fa-shield-halved': 'M12 2L21 6V11Q21 17 12 22Q3 17 3 11V6Z M8 12l3 3 5-6',
  'fa-user': 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0Z',
  'fa-bookmark': 'M5 3H19V21L12 16L5 21Z'
};
function glyphMarkup(name) {
  return paths[name] ? `<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`
    : `<i class="fa-solid ${name}" aria-hidden="true"></i>`;
}

function links(items) {
  return items.map(([href, label, glyph]) =>
    `<a href="${esc(href)}" data-nav-href="${esc(href)}">${glyphMarkup(glyph)}<span>${esc(label)}</span></a>`
  ).join('');
}

export function wireHeader(node, user, tabs, modules, unread, logout) {
  const toggle = node.querySelector('.nav-toggle');
  const avatar = node.querySelector('.account-menu__trigger');
  const menu = node.querySelector('.account-menu__list');
  const phone = matchMedia('(max-width: 980px)');
  const controller = new AbortController();
  const { signal } = controller;
  const admin = user?.role === 'admin';
  const has = key => tabs.some(t => t.key === key);
  const account = tabs.map(t => ['#/account/' + t.key, t.label + (t.key === 'notifications' && unread ? ' (' + unread + ')' : ''), t.icon]);
  const items = modules.map(t => ['#/admin/' + t.key, t.label, t.icon]);
  const dialog = document.createElement('dialog');
  dialog.className = 'drawer';
  dialog.id = 'mobile-menu';
  node.append(dialog);
  toggle.setAttribute('aria-controls', dialog.id);
  toggle.innerHTML = '<span></span>';
  if (avatar) {
    avatar.setAttribute('aria-label', 'Account menu');
    if (!has('listings')) menu.querySelector('[href="#/account/listings"]').remove();
    if (!has('profile')) menu.querySelector('[href="#/account/profile"]').remove();
    if (!has('notifications')) node.querySelector('.header-bell').remove();
    const bottom = [...shortcuts];
    if (admin) bottom.push(['#/admin','Admin','fa-shield-halved']);
    else if (has('add') && user.status !== 'suspended') bottom.push(['#/account/wizard','Add','fa-circle-plus']);
    if (has('saved') && !admin) bottom.push(['#/account/saved','Saved','fa-bookmark']);
    bottom.push(['#/account','Account','fa-user']);
    node.insertAdjacentHTML('beforeend', '<nav class="mobile-bar" aria-label="Shortcuts">' + links(bottom) + '</nav>');
  }
  let opener;
  function close() {
    if (dialog.open) dialog.close();
    opener?.setAttribute('aria-expanded','false');
    opener = null;
    if (menu) menu.hidden = true;
    avatar?.setAttribute('aria-expanded','false');
    avatar?.setAttribute('aria-controls',phone.matches ? dialog.id : 'account-menu-list');
  }
  close();
  function mark() {
    const path = location.hash.split('?')[0] || '#/';
    node.querySelectorAll('.drawer a,.mobile-bar a').forEach(a => {
      const target = a.hash;
      const active = target === path || target === path + '/overview' ||
        (a.closest('.mobile-bar') && path.startsWith(target + '/') &&
        !a.parentElement.querySelector('a[href="' + CSS.escape(path) + '"]'));
      if (active) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
  }
  function show(trigger) {
    close();
    opener = trigger;
    const personal = trigger === avatar;
    const heading = personal ? esc(user.name) + ' · ' + esc(user.role) : 'Menu';
    const publicNav = node.querySelector('.site-nav').cloneNode(true);
    for (const a of publicNav.querySelectorAll('a')) {
      if (shortcuts.some(([href]) => href === a.hash)) a.remove();
    }
    dialog.innerHTML = `<header><strong id="drawer-title">${heading}</strong>
      <button type="button" aria-label="Close menu" data-close>×</button></header>
      <nav>${links(shortcuts)}${personal ?
        links(admin ? [...items, ...account] : account) +
        '<a href="#/demo">Switch demo role</a><button data-sign-out>Sign out</button>' :
        publicNav.innerHTML + (user ? '<a href="#/demo">Switch demo role</a>' :
        '<a href="#/signin">Sign in</a><a href="#/register">List a service</a>')}</nav>`;
    dialog.setAttribute('aria-labelledby','drawer-title');
    trigger.setAttribute('aria-expanded','true');
    mark();
    trigger.focus();
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  toggle.onclick = () => show(toggle);
  if (avatar) avatar.onclick = () => {
    if (phone.matches) return show(avatar);
    if (!menu.hidden) return close();
    menu.hidden = false;
    avatar.setAttribute('aria-expanded','true');
    menu.querySelector('a').focus();
  };
  node.addEventListener('click', e => {
    if (e.target === dialog && e.clientX >= dialog.getBoundingClientRect().left) return;
    if (e.target === dialog || e.target.closest('a,[data-close],[data-sign-out]')) close();
    if (e.target.closest('[data-sign-out]')) logout();
  });
  dialog.oncancel = close;
  document.addEventListener('click', e => {
    if (menu && !menu.hidden && !e.target.closest('.account-menu')) close();
  }, {signal});
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu && !menu.hidden) { close(); avatar.focus(); }
  }, {signal});
  phone.addEventListener('change',close,{signal});
  let frame;
  function scroll() {
    frame = 0;
    const hero = document.querySelector('.hero');
    node.classList.toggle('is-stuck', !document.querySelector('.dash,.wizard') &&
      (hero ? hero.getBoundingClientRect().bottom < 68 : window.scrollY > 144));
  }
  window.addEventListener('scroll', () => { frame ||= requestAnimationFrame(scroll); }, {passive:true,signal});
  window.addEventListener('zumah:route', () => { close(); mark(); scroll(); }, {signal});
  mark();
  scroll();
  node.dispose = () => { close(); controller.abort(); cancelAnimationFrame(frame); };
}

export function wireRail(node) {
  const rail = node.querySelector('.dash__side');
  const key = 'zumah:ui:compact';
  const button = document.createElement('button');
  button.className = 'rail-toggle';
  rail.prepend(button);
  rail.querySelector('nav').insertAdjacentHTML('afterbegin', links(shortcuts));
  for (const a of rail.querySelectorAll('a')) {
    a.title = a.textContent.trim();
    a.setAttribute('aria-label',a.title);
  }
  function display(compact) {
    node.classList.toggle('compact',compact);
    button.title = compact ? 'Expand sidebar' : 'Collapse sidebar';
    button.setAttribute('aria-label',button.title);
    button.setAttribute('aria-expanded',String(!compact));
    button.innerHTML = '<i aria-hidden="true" class="fa-solid fa-angles-' + (compact ? 'right' : 'left') + '"></i>';
  }
  try { display(localStorage.getItem(key) === '1'); } catch { display(false); }
  button.onclick = () => {
    const compact = !node.classList.contains('compact');
    display(compact);
    try { localStorage.setItem(key, compact ? '1' : '0'); } catch { /* session only */ }
  };
}
