/* ==========================================================================
   Zumah, demo help assistant
   A restrained bottom-right widget with deterministic, local answers. There is
   no model, no network and no live chat: every reply is built from the demo
   dataset, and the label says so. Transcripts stay in localStorage and can be
   cleared. Escalation writes a support ticket into the same store the admin
   console reads.
   ========================================================================== */

import { get, update } from './store.js';
import { fromHtml, icon, openModal, toast } from './components.js';
import { esc, uid } from './util.js';
import { navigate } from './router.js';

const TRANSCRIPT_KEY = 'zumah:assistant:v1';

const QUICK_ACTIONS = [
  { label: 'Find a service', message: 'I need a plumber in Accra' },
  { label: 'List my service', message: 'How do I list my service?' },
  { label: 'Plans and pricing', message: 'What does a listing cost?' },
  { label: 'Report a listing', message: 'How do I report a listing?' },
  { label: 'Account help', message: 'How do I sign in?' },
];

function settings() {
  const admin = (get().settings.admin || {}).assistant || {};
  return {
    enabled: admin.enabled !== false,
    greeting:
      admin.greeting || 'Hi, ask about a service, a price, or how Zumah works.',
    showOnMobile: admin.showOnMobile !== false,
    escalationEmail: admin.escalationEmail || 'support@zumah.example',
  };
}

function readTranscript() {
  try {
    const raw = window.localStorage.getItem(TRANSCRIPT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(-30) : [];
  } catch {
    return [];
  }
}

function writeTranscript(messages) {
  try {
    window.localStorage.setItem(TRANSCRIPT_KEY, JSON.stringify(messages.slice(-30)));
  } catch {
    /* quota is not worth interrupting the conversation for */
  }
}

/** Build a reply from the live demo data. Pure, deterministic, local. */
export function answerFor(text, db = get()) {
  const query = String(text || '').toLowerCase();
  const links = [];
  const say = (message) => ({ message, links });

  const contact = db.settings.contact || {};
  const plans = db.plans || [];
  const categories = db.categories || [];

  /* Service lookup: keyword match against titles, categories and providers. */
  const terms = query
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2);
  const matches = db.listings
    .filter((listing) => listing.status === 'published')
    .map((listing) => {
      const haystack = `${listing.title} ${listing.categoryName} ${listing.subcategory} ${
        listing.providerName
      } ${(listing.tags || []).join(' ')}`.toLowerCase();
      const score = terms.reduce((total, term) => total + (haystack.includes(term) ? 1 : 0), 0);
      return { listing, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.listing.rating - a.listing.rating)
    .slice(0, 3);

  const wantsService =
    /(need|find|looking for|recommend|quote|price of|cost of|hire|book)/.test(query) &&
    matches.length > 0;

  if (wantsService) {
    matches.forEach((entry) =>
      links.push({ label: entry.listing.title, href: `#/listing/${entry.listing.slug}` })
    );
    const place = query.match(/\b(accra|kumasi|tema|takoradi|tamale|koforidua|cape coast)\b/);
    if (place) {
      const area = db.locations.find(
        (item) => item.type === 'area' && item.name.toLowerCase() === place[1]
      );
      if (area) links.push({ label: `Browse ${area.name}`, href: `#/browse?location=${area.id}` });
    }
    return say(
      `I found ${matches.length} demo listing${
        matches.length === 1 ? '' : 's'
      } that could fit. Prices and ratings here are sample data, so confirm the details with the provider.`
    );
  }

  if (/(price|cost|plan|subscription|package|fee|pay|charge)/.test(query)) {
    links.push({ label: 'Compare plans', href: '#/pricing' });
    const cheapest = plans.slice().sort((a, b) => (a.price || 0) - (b.price || 0))[0];
    return say(
      `There ${plans.length === 1 ? 'is' : 'are'} ${plans.length} demo plan${
        plans.length === 1 ? '' : 's'
      }${
        cheapest
          ? `, starting with ${cheapest.name} at ${
              cheapest.price === 0 ? 'no cost' : `GH₵${cheapest.price}`
            }`
          : ''
      }. No real payment is taken anywhere in this prototype.`
    );
  }

  if (/(report|scam|fake|wrong|misleading|abuse)/.test(query)) {
    links.push({ label: 'Report a listing', href: '#/contact' });
    links.push({ label: 'Reviews policy', href: '#/page/reviews-policy' });
    return say(
      'Open the listing and use "Report this listing", or send the details through the contact form. Reports land in the admin moderation queue with a reason and a note.'
    );
  }

  if (
    /(publish|post a|add a listing|list my|list a service|sign up as|advertise|become a provider|provider account)/.test(
      query
    )
  ) {
    links.push({ label: 'Add a listing', href: '#/account/wizard' });
    links.push({ label: 'Plans', href: '#/pricing' });
    return say(
      'Providers publish through the listing wizard: category, details, price, area, hours, photos and FAQs, then submit. You need a provider account, the demo launcher has one.'
    );
  }

  if (/(sign in|login|log in|account|password|register|demo)/.test(query)) {
    links.push({ label: 'Sign in', href: '#/signin' });
    links.push({ label: 'Demo launcher', href: '#/demo' });
    return say(
      'Use the demo launcher: customer@example.invalid, provider@example.invalid or admin@example.invalid, all with the password ZumahDemo123!. Registration creates a normal customer account.'
    );
  }

  if (/(refund|cancel|complain|support|human|ticket)/.test(query)) {
    links.push({ label: 'Contact support', href: '#/contact' });
    return say(
      `Support is handled through the contact form or a ticket (demo address ${settings().escalationEmail}). There is no live chat in this prototype.`
    );
  }

  if (/(hour|open|contact|phone|email|address|where)/.test(query)) {
    links.push({ label: 'Contact page', href: '#/contact' });
    return say(
      `Zumah's demo contact details are ${contact.phoneDisplay || contact.phone || 'not set'} and ${
        contact.email || 'not set'
      }, ${contact.hours || 'weekdays'}. Provider details are on each listing.`
    );
  }

  if (/(category|browse|what|service)/.test(query)) {
    links.push({ label: 'Browse services', href: '#/browse' });
    links.push({ label: 'All categories', href: '#/categories' });
    const names = categories.slice(0, 4).map((category) => category.name);
    return say(
      `You can browse ${categories.length} categories, including ${names.join(', ')}. Filters cover location, budget, rating, verification and distance from a chosen area.`
    );
  }

  links.push({ label: 'Help & FAQ', href: '#/help' });
  links.push({ label: 'Browse services', href: '#/browse' });
  return say(
    'I can help you find a service, understand pricing, publish a listing, or find the report and account flows. Try one of the quick actions, or ask about a trade, for example "electrician in Tema".'
  );
}


/** Mount the widget. Safe to call once per page load. */
export function mountAssistant() {
  const config = settings();
  if (!config.enabled) return null;
  if (document.querySelector('[data-assistant]')) return null;

  const messages = readTranscript();

  const node = fromHtml(`
    <div class="assistant${config.showOnMobile ? '' : ' assistant--desktop-only'}" data-assistant>
      <button class="assistant__launcher" type="button" data-assistant-toggle aria-label="Help"
        aria-expanded="false" aria-controls="assistant-panel">
        ${icon('fa-comment-dots')}<span class="assistant__launcher-label">Help</span>
      </button>
      <section class="assistant__panel" id="assistant-panel" role="dialog"
        aria-label="Demo help assistant" hidden>
        <header class="assistant__head">
          <div>
            <p class="assistant__title">Zumah help</p>
            <p class="assistant__sub">Demo help assistant, automated sample responses</p>
          </div>
          <button class="btn btn--ghost btn--icon" type="button" data-assistant-close
            aria-label="Close help">${icon('fa-xmark')}</button>
        </header>
        <div class="assistant__log" data-assistant-log role="log" aria-live="polite"></div>
        <div class="assistant__quick" data-assistant-quick>
          ${QUICK_ACTIONS.map(
            (action) =>
              `<button class="chip" type="button" data-quick="${esc(action.message)}">${esc(
                action.label
              )}</button>`
          ).join('')}
        </div>
        <form class="assistant__form" data-assistant-form>
          <label class="visually-hidden" for="assistant-input">Ask a question</label>
          <input id="assistant-input" name="message" type="text" autocomplete="off"
            placeholder="Ask about a service, price or account">
          <button class="btn btn--primary btn--icon" type="submit" aria-label="Send">
            ${icon('fa-paper-plane')}
          </button>
        </form>
        <footer class="assistant__foot">
          <button class="assistant__link" type="button" data-assistant-ticket>
            Send this to support
          </button>
          <button class="assistant__link" type="button" data-assistant-clear>
            Clear conversation
          </button>
        </footer>
      </section>
    </div>
  `);

  const panel = node.querySelector('.assistant__panel');
  const toggle = node.querySelector('[data-assistant-toggle]');
  const log = node.querySelector('[data-assistant-log]');
  const quick = node.querySelector('[data-assistant-quick]');
  const form = node.querySelector('[data-assistant-form]');
  const input = form.querySelector('input');

  const paint = () => {
    log.innerHTML = messages
      .map(
        (entry) => `
        <div class="assistant__msg assistant__msg--${entry.role}">
          <p>${esc(entry.text)}</p>
          ${
            entry.links && entry.links.length
              ? `<div class="assistant__links">${entry.links
                  .map(
                    (link) =>
                      `<a href="${esc(link.href)}" data-assistant-link>${esc(link.label)}</a>`
                  )
                  .join('')}</div>`
              : ''
          }
        </div>`
      )
      .join('');
    log.scrollTop = log.scrollHeight;
  };

  const push = (role, text, links = []) => {
    messages.push({ role, text, links });
    writeTranscript(messages);
    paint();
  };

  if (!messages.length) push('assistant', config.greeting);
  else paint();

  const ask = (text) => {
    const clean = String(text || '').trim();
    if (!clean) return;
    push('visitor', clean);
    const reply = answerFor(clean);
    push('assistant', reply.message, reply.links);
  };

  const open = () => {
    panel.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    node.classList.add('is-open');
    input.focus();
  };

  const close = () => {
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    node.classList.remove('is-open');
    toggle.focus();
  };

  toggle.addEventListener('click', () => (panel.hidden ? open() : close()));
  node.querySelector('[data-assistant-close]').addEventListener('click', close);

  node.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) {
      event.stopPropagation();
      close();
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    ask(input.value);
    input.value = '';
  });

  quick.addEventListener('click', (event) => {
    const button = event.target.closest('[data-quick]');
    if (button) ask(button.dataset.quick);
  });

  node.querySelector('[data-assistant-clear]').addEventListener('click', () => {
    messages.length = 0;
    writeTranscript(messages);
    push('assistant', `Conversation cleared. ${config.greeting}`);
    toast('Conversation cleared', 'info');
  });

  /* Links inside answers navigate the hash router without a reload. */
  log.addEventListener('click', (event) => {
    const link = event.target.closest('[data-assistant-link]');
    if (!link) return;
    event.preventDefault();
    navigate(link.getAttribute('href'));
    close();
  });

  node.querySelector('[data-assistant-ticket]').addEventListener('click', () => {
    openTicket(messages, push);
  });

  document.body.append(node);
  return node;
}

/** Escalate the conversation into a demo support ticket. */
function openTicket(messages, push) {
  const transcript = messages
    .slice(-6)
    .map((entry) => `${entry.role === 'visitor' ? 'You' : 'Assistant'}: ${entry.text}`)
    .join('\n');
  openModal({
    title: 'Send this to support',
    body: `
      <p class="muted">Creates a demo support ticket in the admin console. Nothing is emailed.</p>
      <label class="field"><span>Subject</span>
        <input class="input" id="ticket-subject" value="Help assistant question" maxlength="120"></label>
      <label class="field"><span>Message</span>
        <textarea class="input" id="ticket-message" rows="4" maxlength="600">${esc(
          transcript || 'Help assistant escalation'
        )}</textarea></label>
      <p class="field__error" id="ticket-error" hidden></p>`,
    actions: [
      { label: 'Cancel' },
      {
        label: 'Create ticket',
        tone: 'primary',
        onClick: () => {
          const subject = document.getElementById('ticket-subject').value.trim();
          const message = document.getElementById('ticket-message').value.trim();
          if (subject.length < 4 || message.length < 10) {
            const error = document.getElementById('ticket-error');
            if (error) {
              error.hidden = false;
              error.textContent = 'Add a subject and a little more detail.';
            }
            return;
          }
          const result = update((draft) => {
            if (!Array.isArray(draft.supportTickets)) draft.supportTickets = [];
            draft.supportTickets.push({
              id: uid('tkt'),
              userId: null,
              userName: 'Website visitor (assistant)',
              subject,
              message,
              status: 'open',
              createdAt: new Date().toISOString(),
              replies: [],
              source: 'help-assistant',
            });
          });
          if (result.ok) {
            push('assistant', 'Ticket created, it is now in the admin support queue.');
            toast('Support ticket created', 'success');
          } else {
            toast('Ticket could not be saved', 'error');
          }
        },
      },
    ],
  });
}

