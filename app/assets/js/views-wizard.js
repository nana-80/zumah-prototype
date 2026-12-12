/* ==========================================================================
   Zumah, add / edit listing wizard
   Eight steps driven by a declarative schema so validation and markup stay in
   ========================================================================== */

import { esc, money } from './util.js';
import { fromHtml, icon, toast } from './components.js';
import { get } from './store.js';
import { requireSignIn, currentProvider } from './auth.js';
import { restrictedView } from './views-auth.js';
import { navigate } from './router.js';
import { saveListing } from './account-data.js';
import { artworkFor, imageFor } from './artwork.js';
import { coordsFor } from './geo.js';
import { createMap } from './map.js';

const STEP_LABELS = [
  'Directory & plan',
  'Category',
  'Service details',
  'Pricing',
  'Location',
  'Hours & attributes',
  'Media & extras',
  'Preview & submit',
];

const field = (name, label, type, extra = {}) => ({ name, label, type, ...extra });

/** Step schema. Each field maps straight onto the listing record. */
function stepSchema(db, settings) {
  const categories = db.categories;
  const areas = db.locations.filter((item) => item.type === 'area');
  return [
    {
      key: 'type',
      fields: [
        field('planId', 'Plan', 'select', {
          options: db.plans.map((plan) => [
            plan.id,
            `${plan.name}, ${plan.price ? money(plan.price, plan.currency) : 'Free'} (${plan.listingLimit} listing${plan.listingLimit === 1 ? '' : 's'})`,
          ]),
          help: 'Plans set the listing allowance. Payment is simulated separately.',
        }),
        field('type', 'Directory type', 'select', {
          options: db.directoryTypes.map((type) => [type.slug, type.name]),
          disabled: !settings.general.multiDirectory,
          help: settings.general.multiDirectory
            ? 'Multiple directory types are enabled.'
            : 'This build runs a single "Services" directory.',
        }),
      ],
    },
    {
      key: 'category',
      fields: [
        field('categorySlug', `Category${settings.submission.requireCategory ? ' *' : ''}`, 'select', {
          required: settings.submission.requireCategory,
          options: [['', 'Choose a category…'], ...categories.map((c) => [c.slug, c.name])],
        }),
      ],
    },
    {
      key: 'details',
      fields: [
        field('title', 'Title *', 'text', { maxlength: 90, placeholder: 'Same-day plumbing repairs in Accra' }),
        field('summary', 'Short summary', 'text', { maxlength: 180, placeholder: 'What you do, in one line' }),
        field('description', `Description${settings.submission.requireDescription ? ' *' : ''}`, 'textarea', {
          maxlength: 2000,
          help: 'At least 40 characters. Plain text; HTML is escaped.',
        }),
      ],
    },
    {
      key: 'price',
      fields: [
        field('priceType', 'Price model', 'select', {
          options: [
            ['quote', 'Quote on request'],
            ['fixed', 'Fixed price'],
            ['from', 'From'],
          ],
        }),
        field('price', 'Amount (GHS, whole cedis)', 'number', { min: 0, step: 1 }),
        field('priceNote', 'Price note', 'text', { maxlength: 60, placeholder: 'e.g. callout included' }),
      ],
    },
    {
      key: 'location',
      fields: [
        field('locationId', `Area${settings.submission.requireLocation ? ' *' : ''}`, 'select', {
          required: settings.submission.requireLocation,
          options: [
            ['', 'Choose an area…'],
            ...areas.map((area) => {
              const region = db.locations.find((item) => item.id === area.parentId);
              return [area.id, `${area.name}, ${region ? region.name : ''}`];
            }),
          ],
        }),
        field('address', 'Street address (optional)', 'text', { maxlength: 120 }),
      ],
    },
    { key: 'hours', fields: [] },
    { key: 'media', fields: [] },
    { key: 'review', fields: [] },
  ];
}

export function wizardView(context) {
  const guardResult = requireSignIn();
  if (!guardResult.ok) return restrictedView({ reason: 'signin', needs: 'the listing wizard' });
  const user = guardResult.user;
  if (!user.providerId) {
    return restrictedView({ reason: 'forbidden', user, needs: 'the listing wizard (provider role)' });
  }

  const db = get();
  const settings = db.settings.admin;
  const provider = currentProvider();
  const editing = context.query.edit
    ? db.listings.find((item) => item.id === context.query.edit)
    : null;

  const state = {
    id: editing ? editing.id : null,
    title: editing ? editing.title : '',
    summary: editing ? editing.summary : '',
    description: editing ? editing.description : '',
    categorySlug: editing ? editing.categorySlug : '',
    priceType: editing ? editing.priceType : 'quote',
    price: editing ? editing.price || '' : '',
    priceNote: editing ? editing.priceNote || '' : '',
    locationId: editing ? editing.locationId : '',
    address: editing ? editing.address || '' : '',
    lat: editing && typeof editing.lat === 'number' ? editing.lat : null,
    lng: editing && typeof editing.lng === 'number' ? editing.lng : null,
    hours: editing && editing.hours ? editing.hours : 'Mon–Sat · 08:00–18:00',
    planId: editing ? editing.planId || 'plan_free' : 'plan_free',
    type: settings.general.defaultType,
    images: editing ? editing.images || [] : [],
    customFields: editing ? editing.customFields || {} : {},
    faq: editing ? editing.faq || [] : [],
    status: editing ? editing.status : 'draft',
  };

  let step = Math.min(Math.max(Number(context.query.step) || 0, 0), STEP_LABELS.length - 1);
  const steps = stepSchema(db, settings);

  const node = fromHtml(`
    <div class="page wizard">
      <header class="page__head">
        <p class="eyebrow">${esc(editing ? 'Edit listing' : 'New listing')}</p>
        <h1>${esc(editing ? editing.title : 'Describe the service you offer')}</h1>
        <p class="page__lead">${
          settings.general.autoPublish
            ? 'Auto-publish is on: submitting makes this listing live immediately.'
            : 'Auto-publish is off: a moderator reviews every submission before it appears publicly.'
        }</p>
      </header>
      <ol class="wizard__steps" data-steps></ol>
      <form class="card form" data-wizard novalidate></form>
      <p class="muted">Changes are only saved when you save a draft or submit.</p>
      <div class="wizard__foot">
        <button class="btn" type="button" data-back>${icon('fa-arrow-left')} Back</button>
        <div class="cluster">
          <button class="btn btn--ghost" type="button" data-draft>Save draft</button>
          <button class="btn btn--primary" type="button" data-next>Continue ${icon(
            'fa-arrow-right'
          )}</button>
        </div>
      </div>
      <p class="muted">Nothing is written until you save. Leaving mid-way keeps the record untouched.</p>
    </div>
  `);

  const stepsEl = node.querySelector('[data-steps]');
  const formEl = node.querySelector('[data-wizard]');
  const backBtn = node.querySelector('[data-back]');
  const nextBtn = node.querySelector('[data-next]');
  const draftBtn = node.querySelector('[data-draft]');

  const customFields = () =>
    db.fieldDefs
      .filter((item) => item.categorySlug === '*' || item.categorySlug === state.categorySlug)
      .sort((a, b) => a.order - b.order);

  const control = (spec) => {
    const value = state[spec.name] ?? '';
    if (spec.type === 'select') {
      return `<select class="input" name="${esc(spec.name)}" ${
        spec.disabled ? 'disabled' : ''
      } ${spec.required ? 'required' : ''}>
        ${spec.options
          .map(
            ([optionValue, label]) =>
              `<option value="${esc(optionValue)}"${
                String(value) === String(optionValue) ? ' selected' : ''
              }>${esc(label)}</option>`
          )
          .join('')}
      </select>`;
    }
    if (spec.type === 'textarea') {
      return `<textarea class="input" name="${esc(spec.name)}" rows="6" maxlength="${
        spec.maxlength || 2000
      }">${esc(value)}</textarea>`;
    }
    return `<input class="input" name="${esc(spec.name)}" type="${esc(spec.type)}"
      value="${esc(value)}"
      ${spec.maxlength ? `maxlength="${spec.maxlength}"` : ''}
      ${spec.min !== undefined ? `min="${spec.min}"` : ''}
      ${spec.step ? `step="${spec.step}"` : ''}
      ${spec.placeholder ? `placeholder="${esc(spec.placeholder)}"` : ''}
      ${spec.disabled ? 'disabled' : ''}>`;
  };

  const customControl = (spec) => {
    const value = state.customFields[spec.key];
    if (spec.type === 'checkbox') {
      return `<label class="checkline"><input type="checkbox" data-custom="${esc(spec.key)}" ${
        value ? 'checked' : ''
      }><span>${esc(spec.label)}</span></label>`;
    }
    if (spec.type === 'select') {
      return `<label class="field"><span>${esc(spec.label)}</span>
        <select class="input" data-custom="${esc(spec.key)}">
          <option value="">Choose…</option>
          ${(spec.options || [])
            .map(
              (option) =>
                `<option value="${esc(option)}"${
                  value === option ? ' selected' : ''
                }>${esc(option)}</option>`
            )
            .join('')}
        </select></label>`;
    }
    return `<label class="field"><span>${esc(spec.label)}</span>
      <input class="input" type="${spec.type === 'number' ? 'number' : 'text'}"
        data-custom="${esc(spec.key)}" value="${esc(value ?? '')}">
      ${spec.help ? `<small class="field__help">${esc(spec.help)}</small>` : ''}
    </label>`;
  };


  const paintSteps = () => {
    stepsEl.style.setProperty('--progress', String(step / (STEP_LABELS.length - 1)));
    stepsEl.innerHTML = STEP_LABELS.map(
      (label, index) =>
        `<li ${index === step ? 'aria-current="step"' : ''} class="${index === step ? 'is-current' : index < step ? 'is-done' : ''}">
          <span class="wizard__num">${index < step ? "✓" : index + 1}</span><span>${esc(label)}</span>
        </li>`
    ).join('');
  };

  const previewMarkup = () => {
    const category = db.categories.find((item) => item.slug === state.categorySlug);
    const checks = [
      ['Title', Boolean(state.title && state.title.length >= 5)],
      ['Category', Boolean(state.categorySlug)],
      ['Description (40+ characters)', (state.description || '').length >= 40],
      ['Location', Boolean(state.locationId)],
    ];
    return `<h2>Preview &amp; submit</h2>
      <div class="preview">
        <img src="${esc(imageFor(state, state.title || 'preview'))}" alt="${esc(state.title || 'Listing preview')}" width="640" height="400">
        <div>
          <p class="eyebrow">${esc(category ? category.name : 'No category')}</p>
          <h3>${esc(state.title || 'Untitled listing')}</h3>
          <p>${esc(state.summary || state.description || 'No description yet.')}</p>
          <p class="muted">${esc(
            state.priceType === 'quote'
              ? 'Quote on request'
              : state.price
                ? money(Number(state.price), 'GHS')
                : 'No price set'
          )} · ${esc(state.hours)}</p>
        </div>
      </div>
      <ul class="checklist">
        ${checks
          .map(
            ([label, ok]) =>
              `<li class="${ok ? 'is-ok' : 'is-missing'}">${icon(
                ok ? 'fa-circle-check' : 'fa-circle-xmark'
              )} ${esc(label)}</li>`
          )
          .join('')}
      </ul>
      ${
        settings.submission.termsRequired
          ? `<label class="checkline"><input type="checkbox" name="terms">
               <span>I confirm this listing follows the
               <a href="#/page/listing-policy">listing policy</a>.</span></label>`
          : ''
      }
      <p class="muted">Provider: ${esc(provider ? provider.name : user.name)} ·
        status after submit: ${esc(
          settings.general.autoPublish ? 'published' : settings.general.defaultStatus
        )}</p>
      <p class="form__error" role="alert" hidden></p>`;
  };

  const currentFields = () => steps[step].fields || [];

  /* Sample-coordinate pin picker on the location step. Click sets lat/lng;
     the button falls back to the chosen area's centre. */
  const mountPinPicker = () => {
    const slot = formEl.querySelector('[data-pin-map]');
    const readout = formEl.querySelector('[data-pin-readout]');
    if (!slot) return;

    const areaOf = (id) => db.locations.find((item) => item.id === id) || null;
    const areaPoint = (id) => {
      const area = areaOf(id);
      return area ? coordsFor({ slug: area.slug }) : null;
    };

    const describe = () => {
      if (!readout) return;
      const area = areaOf(state.locationId);
      readout.innerHTML =
        typeof state.lat === 'number' && typeof state.lng === 'number'
          ? `${icon('fa-location-dot')} Pin at ${state.lat.toFixed(3)}, ${state.lng.toFixed(
              3
            )}${area ? ` · ${esc(area.name)}` : ''}`
          : 'No pin yet, click the map or use the area centre.';
    };

    const initial = typeof state.lat === 'number'
      ? { lat: state.lat, lng: state.lng }
      : areaPoint(state.locationId);

    let picker = null;
    const markers = () =>
      typeof state.lat === 'number' && typeof state.lng === 'number'
        ? [
            {
              id: 'pin',
              lat: state.lat,
              lng: state.lng,
              title: 'Service area pin',
              group: (areaOf(state.locationId) || {}).name || 'Ghana',
              meta: 'Sample coordinates for the demo map',
            },
          ]
        : [];

    picker = createMap({
      markers: markers(),
      centre: initial,
      zoom: 1.6,
      focusOnCentre: Boolean(initial),
      pickMode: true,
      onPick: ({ lat, lng }) => {
        state.lat = Number(lat.toFixed(4));
        state.lng = Number(lng.toFixed(4));
        picker.setMarkers(markers());
        picker.setHighlight('pin');
        describe();
      },
    });

    slot.append(picker.node);
    describe();

    formEl.querySelector('[data-pin-centre]')?.addEventListener('click', () => {
      const select = formEl.querySelector('[name="locationId"]');
      if (select) state.locationId = select.value;
      const point = areaPoint(state.locationId);
      if (!point) {
        toast('Choose an area first', 'error');
        return;
      }
      state.lat = Number(point.lat.toFixed(4));
      state.lng = Number(point.lng.toFixed(4));
      renderStep();
      toast('Pin moved to the area centre', 'success');
    });
  };

  const renderStep = () => {
    paintSteps();
    backBtn.disabled = step === 0;
    nextBtn.textContent = step === STEP_LABELS.length - 1 ? 'Submit listing' : 'Continue';
    const key = steps[step].key;

    if (key === 'review') {
      formEl.innerHTML = previewMarkup();
      return;
    }

    let body = currentFields()
      .map(
        (spec) => `<label class="field"><span>${esc(spec.label)}</span>
          ${control(spec)}
          ${spec.help ? `<small class="field__help">${esc(spec.help)}</small>` : ''}
        </label>`
      )
      .join('');

    if (key === 'hours') {
      body = `<label class="field"><span>Opening hours</span>
          <input class="input" name="hours" value="${esc(state.hours)}"></label>
        ${customFields().map(customControl).join('') || '<p class="muted">No custom fields for this category.</p>'}`;
    }
    if (key === 'media') {
      body = `<p class="muted">Artwork is generated deterministically per listing. Uploads are capped at
          ${esc(String(settings.submission.maxImageKb))} KB and
          ${esc(String(settings.submission.maxImages))} images.</p>
        <button class="btn btn--ghost btn--sm" type="button" data-artwork>
          ${icon('fa-wand-magic-sparkles')} Use generated artwork</button>
        <div class="media-grid" data-artwork-grid>
          ${state.images
            .map(
              (src) =>
                `<figure class="media-card"><img src="${esc(src)}" alt="" width="320" height="200">
                 <figcaption><span class="muted">attached</span></figcaption></figure>`
            )
            .join('')}
        </div>
        <label class="field"><span>FAQ entry</span>
          <input class="input" name="faq" placeholder="Do you charge a callout fee? | No, quotes are free."></label>
        <button class="btn btn--ghost btn--sm" type="button" data-add-faq>Add FAQ</button>
        <ul class="wizard__faq">${state.faq
          .map((item) => `<li>${esc(item.q)}, ${esc(item.a)}</li>`)
          .join('')}</ul>`;
    }

    formEl.innerHTML = `<h2>${esc(STEP_LABELS[step])}</h2>${body}${
      key === 'location'
        ? `<fieldset class="field pin-field">
             <legend>Pin the service area</legend>
             <p class="field__help">Click the map to drop the pin. It feeds the radius search and the
               map on your public listing, it is never shown as a street address.</p>
             <div data-pin-map></div>
             <p class="pin-field__readout" data-pin-readout></p>
             <button class="btn btn--ghost btn--sm" type="button" data-pin-centre>
               ${icon('fa-location-crosshairs')} Use the area centre</button>
           </fieldset>`
        : ''
    }
      <p class="form__error" role="alert" hidden></p>`;

    if (key === 'location') mountPinPicker();

    formEl.querySelector('[data-artwork]')?.addEventListener('click', () => {
      const seed = state.id || state.title || 'preview';
      state.images = [`${artworkFor(seed)}`];
      renderStep();
      toast('Artwork attached', 'success');
    });

    formEl.querySelector('[data-add-faq]')?.addEventListener('click', () => {
      const input = formEl.querySelector('[name="faq"]');
      const raw = (input.value || '').split('|');
      if (raw.length < 2 || raw[0].trim().length < 4) {
        toast('Use the format: question | answer', 'error');
        return;
      }
      state.faq.push({ q: raw[0].trim(), a: raw[1].trim() });
      input.value = '';
      renderStep();
      toast('FAQ added', 'success');
    });
  };

  const collect = () => {
    formEl.querySelectorAll('input[name], select[name], textarea[name]').forEach((controlEl) => {
      const name = controlEl.name;
      if (!name || name === 'terms' || name === 'faq') return;
      if (controlEl.type === 'checkbox') {
        state[name] = controlEl.checked;
        return;
      }
      state[name] = controlEl.value;
    });
    formEl.querySelectorAll('[data-custom]').forEach((controlEl) => {
      const key = controlEl.dataset.custom;
      state.customFields[key] =
        controlEl.type === 'checkbox' ? controlEl.checked : controlEl.value;
    });
  };

  const validateStep = () => {
    const error = formEl.querySelector('.form__error');
    const show = (message) => {
      if (error) {
        error.hidden = false;
        error.textContent = message;
      }
      return false;
    };
    if (error) error.hidden = true;
    const key = steps[step].key;
    if (key === 'details') {
      if (settings.submission.requireDescription && (state.description || '').trim().length < 40) {
        return show('Describe the service in at least 40 characters.');
      }
    }
    if (key === 'category' && settings.submission.requireCategory && !state.categorySlug) {
      return show('Choose a category to continue.');
    }
    if (key === 'location' && settings.submission.requireLocation && !state.locationId) {
      return show('Choose the area you work in.');
    }
    if (key === 'price' && settings.submission.requirePrice && !state.price && state.priceType !== 'quote') {
      return show('Enter a price or switch to "Quote on request".');
    }
    return true;
  };

  const save = (mode) => {
    collect();
    if (mode !== 'draft' && step === STEP_LABELS.length - 1) {
      const terms = formEl.querySelector('[name="terms"]');
      if (settings.submission.termsRequired && terms && !terms.checked) {
        const error = formEl.querySelector('.form__error');
        error.hidden = false;
        error.textContent = 'Tick the listing policy checkbox to submit.';
        return;
      }
    }
    const result = saveListing({
      ...state,
      price: state.price === '' ? 0 : Number(state.price),
      status: mode === 'draft' ? 'draft' : undefined,
    });
    if (!result.ok) {
      const error = formEl.querySelector('.form__error');
      if (error) {
        error.hidden = false;
        error.textContent = result.reason;
      }
      toast(result.reason, 'error');
      return;
    }
    toast(
      mode === 'draft'
        ? 'Draft saved'
        : result.status === 'published'
          ? 'Listing published'
          : 'Submitted for review',
      'success'
    );
    navigate(
      result.status === 'published' ? `#/listing/${result.slug}` : '#/account/listings'
    );
  };

  backBtn.addEventListener('click', () => {
    if (step === 0) return;
    collect();
    step -= 1;
    renderStep();
  });

  nextBtn.addEventListener('click', () => {
    collect();
    if (!validateStep()) return;
    if (step === STEP_LABELS.length - 1) {
      save('submit');
      return;
    }
    step += 1;
    renderStep();
  });

  draftBtn.addEventListener('click', () => save('draft'));

  renderStep();
  return node;
}
