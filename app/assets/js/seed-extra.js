/* ==========================================================================
   Zumah — seeded extras
   Everything the public directory needs in order to grow a customer area, a
   provider area and an admin console: content pages, custom field definitions,
   directory types, the settings schema (Directorist parity) and the request /
   quote / booking / billing / moderation collections.

   Same rules as seed.js: fixed input, seeded PRNG, no clock reads.
   ========================================================================== */

/* --- Content pages -------------------------------------------------------- */

export const PAGES = [
  {
    id: 'page_about',
    slug: 'about',
    title: 'About Zumah',
    kind: 'about',
    summary:
      'A Ghanaian directory that puts households directly in touch with the people who do the work.',
    sections: [
      {
        heading: 'Why we exist',
        body: 'Finding a reliable plumber, caterer or electrician in Ghana usually means asking around. Zumah puts those recommendations somewhere everyone can see them: who does what, where they work, what they charge and what past customers said.',
      },
      {
        heading: 'How listings work',
        body: 'Providers list their service with a description, coverage area, hours and a price or "quote on request". A moderator reviews new listings before they appear publicly. Verified badges are granted after a manual check, not bought with a subscription.',
      },
      {
        heading: 'What this build is',
        body: 'This is a working prototype with seeded demo data. Providers, reviews and customers are synthetic. Contact details are non-routable placeholders so nothing leaves your machine.',
      },
    ],
  },
  {
    id: 'page_help',
    slug: 'help',
    title: 'Help & FAQ',
    kind: 'help',
    summary: 'Short answers to the questions that come up most often.',
    sections: [],
    faqs: [
      {
        q: 'How do I contact a provider?',
        a: 'Open any listing and press "Show contact details". The number, WhatsApp link and email come from the provider profile. Nothing is sent until you tap one of them.',
      },
      {
        q: 'Is the verified badge a guarantee?',
        a: 'No. Verified means we checked a business registration or a utility bill for the trading name. It is not insurance and we do not vet workmanship.',
      },
      {
        q: 'What does "quote on request" mean?',
        a: 'The provider prices per job rather than from a fixed rate. Describe the work in the enquiry form and they reply with an amount.',
      },
      {
        q: 'Can I list more than one service?',
        a: 'Yes. The plan decides how many live listings an account may hold: 1 on Free, 3 on Boost, 10 on Business.',
      },
      {
        q: 'How do I get a listing removed?',
        a: 'Use "Report this listing" on the detail page. Reports go to the moderation queue with a reason; the listing stays live until a moderator decides.',
      },
      {
        q: 'Do you take a cut of the job?',
        a: 'No. Customers contact providers directly. Revenue in this prototype comes from optional listing plans and featured placement.',
      },
    ],
  },
  {
    id: 'page_terms',
    slug: 'terms',
    title: 'Terms of service',
    kind: 'legal',
    summary: 'Placeholder terms for client and legal review — not a compliance claim.',
    sections: [
      {
        heading: '1. Using the directory',
        body: 'Zumah lists service providers. We do not perform the work, set the price or guarantee quality. Any agreement you reach is between you and the provider.',
      },
      {
        heading: '2. Accounts',
        body: 'You are responsible for the accuracy of your listing and for keeping your sign-in details private. Accounts may be suspended for misleading listings or abusive behaviour.',
      },
      {
        heading: '3. Reviews',
        body: 'Reviews must describe your own experience. Reviews may be removed if they are abusive, off-topic or written by someone who did not engage the provider.',
      },
      {
        heading: '4. Paid placement',
        body: 'Featured placement and paid plans affect visibility only. They never buy a better rating or a verified badge.',
      },
    ],
  },
  {
    id: 'page_privacy',
    slug: 'privacy',
    title: 'Privacy policy',
    kind: 'legal',
    summary: 'How the prototype handles data — and what production would require.',
    sections: [
      {
        heading: 'What is stored',
        body: 'This prototype keeps everything in your browser local storage. No record is transmitted anywhere: there is no server, no analytics script and no third-party font or icon request.',
      },
      {
        heading: 'Contact details',
        body: 'Provider phone numbers and emails are synthetic placeholders (+233 24 000 0XX and @zumah.example). Any real details you type into the forms stay on this device.',
      },
      {
        heading: 'Before launch',
        body: 'A live deployment in Ghana needs a lawful basis for processing provider and customer data under the Data Protection Act, 2012 (Act 843), a retention schedule and a way to honour access and erasure requests. None of that is implemented here.',
      },
    ],
  },
  {
    id: 'page_cookies',
    slug: 'cookies',
    title: 'Cookie policy',
    kind: 'legal',
    summary: 'One storage key, no third-party requests, no tracking.',
    sections: [
      {
        heading: 'What we set',
        body: 'A single local storage entry (zumah:v1) holds the demo database, plus a session entry for the signed-in demo user. Clearing site data removes both.',
      },
      {
        heading: 'What we do not set',
        body: 'No advertising cookies, no third-party pixels, no fingerprinting. Your cookie preference is stored locally and can be changed from the footer or the admin Appearance tab.',
      },
    ],
  },
  {
    id: 'page_listing-policy',
    slug: 'listing-policy',
    title: 'Listing & acceptable use policy',
    kind: 'legal',
    summary: 'What may and may not be listed.',
    sections: [
      {
        heading: 'Allowed',
        body: 'Legitimate services offered by individuals or registered businesses operating in Ghana, described honestly and priced clearly.',
      },
      {
        heading: 'Not allowed',
        body: 'Counterfeit goods, financial or investment schemes, unlicensed medical advice, adult services, weapons, stolen goods, and listings that impersonate another business.',
      },
    ],
  },
  {
    id: 'page_reviews-policy',
    slug: 'reviews-policy',
    title: 'Reviews policy',
    kind: 'legal',
    summary: 'How reviews are collected, moderated and displayed.',
    sections: [
      {
        heading: 'Eligibility',
        body: 'One review per customer per listing. Providers cannot review their own listing, and reviews from accounts with no enquiry or booking on record are held for moderation.',
      },
      {
        heading: 'Moderation',
        body: 'A moderator may publish, hold or remove a review. Removals keep the reason in the audit log. Provider replies are allowed and shown beneath the review.',
      },
    ],
  },
  {
    id: 'page_refunds',
    slug: 'refunds',
    title: 'Refund & cancellation policy',
    kind: 'legal',
    summary:
      'Paid plans in this prototype are simulations. Here is what a real policy would cover.',
    sections: [
      {
        heading: 'Plan cancellation',
        body: 'A plan may be cancelled at any time; it stays active until the paid period ends and then drops back to Free. Listings above the Free allowance are archived, not deleted.',
      },
      {
        heading: 'Refunds',
        body: 'Placeholder: a live product would refund an unused full month if the request arrives within 14 days of payment, excluding promotional credit. Payments here are simulated and move no money.',
      },
    ],
  },
  {
    id: 'page_accessibility',
    slug: 'accessibility',
    title: 'Accessibility statement',
    kind: 'legal',
    summary: 'What has been done, and what has not.',
    sections: [
      {
        heading: 'Implemented',
        body: 'Semantic landmarks, a skip link, visible focus rings, 44 px minimum targets on phones, labelled form controls with inline errors, dialogs that trap and restore focus, Escape to close, reduced-motion support and text that reflows to 390 px without horizontal scrolling.',
      },
      {
        heading: 'Known gaps',
        body: 'This build has not been tested with a screen reader on a real device, and the contrast of small text over the hero artwork has not been independently audited. Both are on the QA list.',
      },
    ],
  },
];

/* --- Directory types ------------------------------------------------------ */

export const DIRECTORY_TYPES = [
  {
    id: 'dirtype_services',
    slug: 'services',
    name: 'Services',
    isDefault: true,
    enabled: true,
    description:
      'Trades, professionals and businesses that perform work for a customer.',
  },
  {
    id: 'dirtype_events',
    slug: 'events',
    name: 'Events & venues',
    isDefault: false,
    enabled: false,
    description:
      'Halls, decorators and planners booked for a date. Disabled in this build.',
  },
];

/* --- Custom field definitions --------------------------------------------
   Admin-editable. The submission wizard, the listing detail page and the
   browse filters all read from here, so adding a field in the console really
   does change the public site.
   -------------------------------------------------------------------------- */

export const FIELD_DEFS = [
  {
    id: 'field_emergency',
    key: 'emergency',
    label: 'Emergency callout',
    type: 'checkbox',
    categorySlug: 'plumbing',
    required: false,
    filterable: true,
    order: 1,
    help: 'Can they come out the same day?',
  },
  {
    id: 'field_experience',
    key: 'experience',
    label: 'Years of experience',
    type: 'number',
    categorySlug: 'plumbing',
    required: true,
    filterable: false,
    order: 2,
    min: 0,
    max: 60,
  },
  {
    id: 'field_certified',
    key: 'certified',
    label: 'Certified electrician (ECG / GhIE)',
    type: 'checkbox',
    categorySlug: 'electrical',
    required: false,
    filterable: true,
    order: 1,
  },
  {
    id: 'field_crew',
    key: 'crew',
    label: 'Crew size',
    type: 'select',
    categorySlug: 'catering-events',
    required: false,
    filterable: true,
    order: 1,
    options: ['1–3 people', '4–10 people', '10+ people'],
  },
  {
    id: 'field_halal',
    key: 'halal',
    label: 'Halal options',
    type: 'checkbox',
    categorySlug: 'catering-events',
    required: false,
    filterable: true,
    order: 2,
  },
  {
    id: 'field_response',
    key: 'responseWindow',
    label: 'Response window',
    type: 'select',
    categorySlug: '*',
    required: false,
    filterable: false,
    order: 9,
    options: ['Within 1 hour', 'Same day', 'Within 2 days', 'By appointment'],
  },
  {
    id: 'field_warranty',
    key: 'warranty',
    label: 'Workmanship warranty',
    type: 'text',
    categorySlug: '*',
    required: false,
    filterable: false,
    order: 10,
    placeholder: 'e.g. 6 months on parts and labour',
  },
];

/* --- Admin settings (Directorist settings-panel parity) -------------------
   Defaults only. `ADMIN_SCHEMA` below describes how each group is rendered
   and edited; the admin console builds its forms from that schema, and every
   key is read somewhere in the public or dashboard code.
   -------------------------------------------------------------------------- */

export const ADMIN_SETTINGS = {
  general: {
    multiDirectory: false,
    defaultType: 'services',
    permalinkBase: 'services',
    guestSubmission: false,
    autoPublish: false,
    defaultStatus: 'pending',
    expiryDays: 365,
    renewalReminderDays: 14,
    permanentDelete: false,
    debugFlags: false,
    loginRedirect: '#/account',
    submissionConfirm:
      'Thanks — your listing is in the moderation queue. We usually review within one working day.',
  },
  listings: {
    defaultLayout: 'sidebar',
    showTopSearch: true,
    showCounts: true,
    applyLabel: 'Apply filters',
    resetLabel: 'Clear all',
    sortingEnabled: true,
    allowedSorts: ['featured', 'newest', 'rating', 'price_asc', 'price_desc'],
    defaultView: 'grid',
    allowedViews: ['grid', 'list', 'map'],
    columns: 3,
    perPage: 9,
    imageFit: 'cover',
    defaultRadiusKm: 25,
    advancedFilters: true,
  },
  single: {
    gallery: true,
    attributes: true,
    pricing: true,
    owner: true,
    hours: true,
    map: true,
    reviews: true,
    related: true,
    faq: true,
    report: true,
    share: true,
    claim: true,
    booking: true,
  },
  submission: {
    requireCategory: true,
    requireLocation: true,
    requireDescription: true,
    requirePrice: false,
    maxImages: 4,
    maxImageKb: 400,
    termsRequired: true,
    editNeedsApproval: true,
  },
  dashboard: {
    hiddenTabs: [],
  },
  maps: {
    enabled: true,
    provider: 'demo',
    centerLat: 5.6037,
    centerLng: -0.187,
    zoom: 11,
    country: 'GH',
    clustering: true,
    markerColor: '#1f6f5c',
    distanceUnit: 'km',
    manualFallback: true,
    showMapView: true,
  },
  monetization: {
    enabled: true,
    featuredFee: 80,
    featuredDays: 30,
    methods: ['momo', 'card', 'bank'],
    defaultMethod: 'momo',
    bankTitle: 'Zumah Ltd — Stanbic Bank',
    bankInstructions:
      'Transfer to account 0000000000 and use your order number as the reference. Demo only: no money moves.',
    currency: 'GHS',
    currencyPosition: 'before',
    showRevenue: true,
  },
  email: {
    sender: 'no-reply@zumah.example',
    optOut: true,
    templates: [
      {
        key: 'listing_submitted',
        subject: 'We received "{{title}}"',
        body: 'Your listing is in the queue. You will get another email when a moderator reviews it.',
      },
      {
        key: 'listing_approved',
        subject: '"{{title}}" is live',
        body: 'Your listing is now visible on Zumah.',
      },
      {
        key: 'listing_rejected',
        subject: '"{{title}}" needs changes',
        body: 'A moderator asked for changes: {{reason}}',
      },
      {
        key: 'enquiry_received',
        subject: 'New enquiry from {{name}}',
        body: 'You have a new enquiry about "{{title}}". Reply directly — never share passwords.',
      },
      {
        key: 'order_paid',
        subject: 'Receipt for order {{orderId}}',
        body: 'Payment simulated successfully. Your plan is active until {{until}}.',
      },
    ],
  },
  appearance: {
    brandColor: '#1f6f5c',
    buttonStyle: 'solid',
    density: 'comfortable',
    showHeroArt: true,
  },
  reviews: {
    enabled: true,
    moderation: 'auto',
    allowReplies: true,
    duplicatePrevention: true,
    criteria: ['Quality', 'Punctuality', 'Value'],
    minLength: 20,
  },
  assistant: {
    enabled: true,
    greeting: 'Hi — ask about a service, a price, or how Zumah works.',
    showOnMobile: true,
    escalationEmail: 'support@zumah.example',
  },
  tools: {
    sampleData: true,
    cacheReset: true,
    showAudit: true,
  },
};

/* --- Settings schema ------------------------------------------------------
   One declaration per control. The admin console renders these generically,
   validates with the same metadata and shows a "what this changes" note, so
   no control is decorative.
   -------------------------------------------------------------------------- */

export const ADMIN_SCHEMA = [
  {
    key: 'general',
    label: 'General directory',
    icon: 'fa-sliders',
    blurb: 'Directory identity, submission policy and lifecycle defaults.',
    fields: [
      {
        key: 'multiDirectory',
        label: 'Enable multiple directory types',
        type: 'toggle',
        help: 'Off in this build: one "Services" directory. Turning it on reveals the type switcher in the directory builder.',
      },
      {
        key: 'defaultType',
        label: 'Default directory type',
        type: 'select',
        options: [
          ['services', 'Services'],
          ['events', 'Events & venues'],
        ],
        help: 'Pre-selected on the submission form.',
      },
      {
        key: 'permalinkBase',
        label: 'Listing route base',
        type: 'text',
        help: 'Shown in share links. The router keeps #/listing/:slug so deep links stay stable.',
      },
      {
        key: 'guestSubmission',
        label: 'Allow guest submission',
        type: 'toggle',
        help: 'Off: submitting needs an account. On: guests may submit, still moderated.',
      },
      {
        key: 'autoPublish',
        label: 'Auto-publish new listings',
        type: 'toggle',
        help: 'Off means every new listing waits for a moderator. This is the switch behind acceptance test E04.',
      },
      {
        key: 'defaultStatus',
        label: 'Default listing status',
        type: 'select',
        options: [
          ['pending', 'Pending review'],
          ['draft', 'Draft'],
          ['published', 'Published'],
        ],
        help: 'Ignored when auto-publish is on.',
      },
      {
        key: 'expiryDays',
        label: 'Listing validity (days)',
        type: 'number',
        min: 30,
        max: 1095,
        help: 'Sets expiresAt on submission and drives the "Expiring soon" filter.',
      },
      {
        key: 'renewalReminderDays',
        label: 'Renewal reminder lead time (days)',
        type: 'number',
        min: 1,
        max: 90,
        help: 'Badge threshold in My listings.',
      },
      {
        key: 'permanentDelete',
        label: 'Allow permanent deletion',
        type: 'toggle',
        help: 'Off keeps deletion as archive (soft delete), which the admin table relies on.',
      },
      {
        key: 'debugFlags',
        label: 'Debug flags',
        type: 'toggle',
        help: 'Shows storage byte counts and seed revision in the console footer.',
      },
      {
        key: 'loginRedirect',
        label: 'Post-login redirect',
        type: 'text',
        help: 'Route opened after sign-in for customers.',
      },
      {
        key: 'submissionConfirm',
        label: 'Submission confirmation message',
        type: 'textarea',
        help: 'Shown on the wizard success screen.',
      },
    ],
  },
  {
    key: 'listings',
    label: 'All listings & search',
    icon: 'fa-list',
    blurb: 'Layout, counts and sorting rules for the public browse page.',
    fields: [
      {
        key: 'defaultLayout',
        label: 'Default filter layout',
        type: 'select',
        options: [
          ['sidebar', 'Left sidebar'],
          ['popup', 'Popup / drawer'],
        ],
        help: 'Popup renders the filters in a drawer at every screen size.',
      },
      {
        key: 'showTopSearch',
        label: 'Show top search bar',
        type: 'toggle',
        help: 'Adds the keyword field above the results.',
      },
      {
        key: 'showCounts',
        label: 'Show counts in filters',
        type: 'toggle',
        help: 'Category and location result counts beside each label.',
      },
      {
        key: 'sortingEnabled',
        label: 'Enable sorting',
        type: 'toggle',
        help: 'Off hides the sort control and forces "Featured first".',
      },
      {
        key: 'allowedSorts',
        label: 'Available sort orders',
        type: 'multiselect',
        options: [
          ['featured', 'Featured first'],
          ['newest', 'Newest'],
          ['rating', 'Highest rated'],
          ['price_asc', 'Price: low to high'],
          ['price_desc', 'Price: high to low'],
          ['az', 'A–Z'],
          ['za', 'Z–A'],
        ],
        help: 'Anything unticked disappears from the dropdown.',
      },
      {
        key: 'defaultView',
        label: 'Default view',
        type: 'select',
        options: [
          ['grid', 'Grid'],
          ['list', 'List'],
          ['map', 'Map'],
        ],
      },
      {
        key: 'allowedViews',
        label: 'Allowed views',
        type: 'multiselect',
        options: [
          ['grid', 'Grid'],
          ['list', 'List'],
          ['map', 'Map'],
        ],
      },
      {
        key: 'columns',
        label: 'Grid columns',
        type: 'select',
        options: [
          ['2', '2'],
          ['3', '3'],
          ['4', '4'],
        ],
        help: 'Applied as a CSS variable; collapses to one column on phones.',
      },
      {
        key: 'perPage',
        label: 'Listings per page',
        type: 'number',
        min: 3,
        max: 24,
      },
      {
        key: 'advancedFilters',
        label: 'Advanced filters',
        type: 'toggle',
        help: 'Rating, verified-only, featured and price-type filters.',
      },
      {
        key: 'defaultRadiusKm',
        label: 'Default search radius (km)',
        type: 'number',
        min: 1,
        max: 200,
        help: 'Used by the distance filter and the map view.',
      },
    ],
  },
  {
    key: 'single',
    label: 'Single listing',
    icon: 'fa-rectangle-list',
    blurb: 'Which blocks appear on a listing detail page.',
    fields: [
      { key: 'gallery', label: 'Gallery', type: 'toggle' },
      { key: 'attributes', label: 'Attribute table', type: 'toggle' },
      { key: 'pricing', label: 'Price block', type: 'toggle' },
      { key: 'owner', label: 'Owner / provider card', type: 'toggle' },
      { key: 'hours', label: 'Opening hours', type: 'toggle' },
      { key: 'map', label: 'Map panel', type: 'toggle' },
      { key: 'reviews', label: 'Ratings and reviews', type: 'toggle' },
      { key: 'related', label: 'Similar services', type: 'toggle' },
      { key: 'faq', label: 'FAQ block', type: 'toggle' },
      {
        key: 'report',
        label: 'Report control',
        type: 'toggle',
        help: 'Opens the moderation report form.',
      },
      {
        key: 'share',
        label: 'Share / copy link',
        type: 'toggle',
        help: 'Clipboard API with a manual-copy fallback.',
      },
      {
        key: 'claim',
        label: 'Claim this listing',
        type: 'toggle',
        help: 'Creates a claim record for admin review.',
      },
      { key: 'booking', label: 'Request a booking', type: 'toggle' },
    ],
  },
  {
    key: 'submission',
    label: 'Submission & moderation',
    icon: 'fa-file-circle-plus',
    blurb: 'What a provider must supply, and how new listings are reviewed.',
    fields: [
      {
        key: 'requireCategory',
        label: 'Category required',
        type: 'toggle',
        help: 'Blocks step 2 until a category is chosen.',
      },
      {
        key: 'requireLocation',
        label: 'Location required',
        type: 'toggle',
      },
      {
        key: 'requireDescription',
        label: 'Description required',
        type: 'toggle',
        help: 'Minimum 40 characters when on.',
      },
      {
        key: 'requirePrice',
        label: 'Price or "quote on request" required',
        type: 'toggle',
      },
      {
        key: 'maxImages',
        label: 'Max gallery images',
        type: 'number',
        min: 1,
        max: 8,
        help: 'Enforced when adding artwork to a listing.',
      },
      {
        key: 'maxImageKb',
        label: 'Max image size (KB)',
        type: 'number',
        min: 50,
        max: 2000,
        help: 'Uploads are resized with Canvas before storage; bigger files are rejected with a reason.',
      },
      {
        key: 'termsRequired',
        label: 'Require policy checkbox',
        type: 'toggle',
      },
      {
        key: 'editNeedsApproval',
        label: 'Edits need re-approval',
        type: 'toggle',
        help: 'On: editing a published listing returns it to the moderation queue.',
      },
    ],
  },
  {
    key: 'dashboard',
    label: 'User dashboard',
    icon: 'fa-table-columns',
    blurb: 'Which account tabs are visible. Hiding a tab removes it from the sidebar; direct links show a restricted notice instead of a dead page.',
    fields: [
      {
        key: 'hiddenTabs',
        label: 'Hidden tabs',
        type: 'multiselect',
        options: [
          ['overview', 'Overview'],
          ['listings', 'My listings'],
          ['add', 'Add listing'],
          ['saved', 'Saved listings'],
          ['compare', 'Compare'],
          ['enquiries', 'Enquiries'],
          ['requests', 'Service requests'],
          ['quotes', 'Quotes'],
          ['bookings', 'Bookings'],
          ['promotions', 'Promotions'],
          ['billing', 'Plans & billing'],
          ['analytics', 'Analytics'],
          ['verification', 'Verification'],
          ['media', 'Media'],
          ['profile', 'My profile'],
          ['preferences', 'Preferences'],
          ['notifications', 'Notifications'],
          ['support', 'Support'],
        ],
        help: 'Overview is always shown; hiding it is ignored.',
      },
    ],
  },
  {
    key: 'maps',
    label: 'Maps & locations',
    icon: 'fa-map-location-dot',
    blurb: 'The map is a local SVG illustration. The adapter below is where Google Maps would plug in.',
    fields: [
      {
        key: 'enabled',
        label: 'Enable maps',
        type: 'toggle',
        help: 'Off hides the map view, the detail map panel and pin picking.',
      },
      {
        key: 'provider',
        label: 'Map provider',
        type: 'select',
        options: [
          ['demo', 'Demo map (local, offline)'],
          ['google', 'Google Maps (not configured)'],
        ],
        help: 'Choosing Google keeps rendering the demo map and shows the configuration checklist instead of pretending to work.',
      },
      { key: 'centerLat', label: 'Centre latitude', type: 'number', step: '0.0001' },
      { key: 'centerLng', label: 'Centre longitude', type: 'number', step: '0.0001' },
      { key: 'zoom', label: 'Default zoom', type: 'number', min: 5, max: 16 },
      {
        key: 'country',
        label: 'Country restriction',
        type: 'select',
        options: [['GH', 'Ghana only']],
        help: 'Fixture locations are Ghanaian; no geocoding happens locally.',
      },
      { key: 'clustering', label: 'Cluster nearby markers', type: 'toggle' },
      { key: 'showMapView', label: 'Offer map view in browse', type: 'toggle' },
      {
        key: 'markerColor',
        label: 'Marker colour',
        type: 'text',
        help: 'Any CSS colour. Used for pins and the selected pin ring.',
      },
      {
        key: 'distanceUnit',
        label: 'Distance unit',
        type: 'select',
        options: [
          ['km', 'Kilometres'],
          ['mi', 'Miles'],
        ],
      },
      {
        key: 'manualFallback',
        label: 'Manual location fallback',
        type: 'toggle',
        help: 'On: a provider can pick a point on the map instead of typing an address.',
      },
    ],
  },
  {
    key: 'monetization',
    label: 'Monetization',
    icon: 'fa-sack-dollar',
    blurb: 'Plans, featured placement and simulated checkout. No payment network is contacted.',
    fields: [
      {
        key: 'enabled',
        label: 'Enable paid plans',
        type: 'toggle',
        help: 'Off hides every paid CTA and keeps existing subscriptions readable.',
      },
      {
        key: 'featuredFee',
        label: 'Featured placement fee (GHS)',
        type: 'number',
        min: 0,
        max: 5000,
        help: 'Charged per featured window; simulated.',
      },
      {
        key: 'featuredDays',
        label: 'Featured duration (days)',
        type: 'number',
        min: 1,
        max: 365,
        help: 'Sets featuredUntil when a promotion is bought.',
      },
      {
        key: 'methods',
        label: 'Payment methods',
        type: 'multiselect',
        options: [
          ['momo', 'Mobile Money'],
          ['card', 'Card'],
          ['bank', 'Bank transfer'],
        ],
      },
      {
        key: 'defaultMethod',
        label: 'Default method',
        type: 'select',
        options: [
          ['momo', 'Mobile Money'],
          ['card', 'Card'],
          ['bank', 'Bank transfer'],
        ],
      },
      {
        key: 'bankTitle',
        label: 'Bank transfer account name',
        type: 'text',
      },
      {
        key: 'bankInstructions',
        label: 'Bank transfer instructions',
        type: 'textarea',
      },
      {
        key: 'currencyPosition',
        label: 'Currency position',
        type: 'select',
        options: [
          ['before', 'Before amount'],
          ['after', 'After amount'],
        ],
      },
      {
        key: 'showRevenue',
        label: 'Show revenue in reports',
        type: 'toggle',
        help: 'Revenue is simulated order totals, not real income.',
      },
    ],
  },
  {
    key: 'email',
    label: 'Email & notifications',
    icon: 'fa-envelope',
    blurb: 'Templates for the in-app outbox. Nothing is sent over the network.',
    fields: [
      { key: 'sender', label: 'From address', type: 'text' },
      {
        key: 'templates',
        label: 'Templates',
        type: 'templates',
        help: 'Edit subject and body. {{title}}, {{name}}, {{reason}}, {{orderId}} and {{until}} are replaced at send time.',
      },
      {
        key: 'optOut',
        label: 'Respect notification opt-out',
        type: 'toggle',
        help: 'When on, a user who disabled notifications gets no outbox entry.',
      },
    ],
  },
  {
    key: 'appearance',
    label: 'Appearance',
    icon: 'fa-palette',
    blurb: 'Token-level theming with an accessible fallback, not raw CSS.',
    fields: [
      {
        key: 'brandColor',
        label: 'Brand colour',
        type: 'color',
        help: 'Applied to CSS variables immediately on save.',
      },
      {
        key: 'buttonStyle',
        label: 'Primary button style',
        type: 'select',
        options: [
          ['solid', 'Solid'],
          ['outline', 'Outline'],
        ],
      },
      {
        key: 'density',
        label: 'Layout density',
        type: 'select',
        options: [
          ['comfortable', 'Comfortable'],
          ['compact', 'Compact'],
        ],
      },
      {
        key: 'showHeroArt',
        label: 'Show hero artwork',
        type: 'toggle',
        help: 'Off leaves a typographic hero only, which is cheaper on low-end phones.',
      },
    ],
  },
  {
    key: 'reviews',
    label: 'Reviews & ratings',
    icon: 'fa-star-half-stroke',
    blurb: 'Eligibility, moderation and how the listing score is derived.',
    fields: [
      { key: 'enabled', label: 'Enable reviews', type: 'toggle' },
      {
        key: 'moderation',
        label: 'Moderation',
        type: 'select',
        options: [
          ['auto', 'Publish immediately'],
          ['manual', 'Hold for review'],
        ],
        help: 'Held reviews show "Awaiting moderation" and do not affect the score.',
      },
      {
        key: 'allowReplies',
        label: 'Allow provider replies',
        type: 'toggle',
      },
      {
        key: 'duplicatePrevention',
        label: 'One review per customer per listing',
        type: 'toggle',
      },
      {
        key: 'criteria',
        label: 'Rating criteria',
        type: 'tags',
        help: 'Shown as labelled sub-scores on the review form.',
      },
      {
        key: 'minLength',
        label: 'Minimum review length (characters)',
        type: 'number',
        min: 0,
        max: 500,
      },
    ],
  },
  {
    key: 'assistant',
    label: 'Help assistant',
    icon: 'fa-comment-dots',
    blurb: 'The bottom-corner widget. Responses are built locally from this dataset.',
    fields: [
      {
        key: 'enabled',
        label: 'Show the help assistant',
        type: 'toggle',
        help: 'Off hides the launcher everywhere, including for signed-in users.',
      },
      {
        key: 'greeting',
        label: 'Opening message',
        type: 'text',
        help: 'Shown when the transcript is empty or has just been cleared.',
      },
      {
        key: 'showOnMobile',
        label: 'Show on small screens',
        type: 'toggle',
        help: 'Off keeps phones uncluttered; the help page still lists every answer.',
      },
      {
        key: 'escalationEmail',
        label: 'Escalation address (demo)',
        type: 'text',
        help: 'Displayed in answers only. Tickets are stored locally, never emailed.',
      },
    ],
  },
  {
    key: 'tools',
    label: 'Advanced & tools',
    icon: 'fa-screwdriver-wrench',
    blurb: 'Export, reset and diagnostics. Destructive tools always confirm first.',
    fields: [
      {
        key: 'sampleData',
        label: 'Allow data reset',
        type: 'toggle',
        help: 'Reset rebuilds the deterministic seed and discards local changes.',
      },
      {
        key: 'cacheReset',
        label: 'Allow cache reset',
        type: 'toggle',
        help: 'Clears the version stamp so the next load re-derives counts.',
      },
      {
        key: 'showAudit',
        label: 'Record audit entries',
        type: 'toggle',
        help: 'Every moderation, billing and settings action appends to the audit log.',
      },
    ],
  },
];

/* --- Generated collections -------------------------------------------------
   Built from the already-seeded directory so every reference is real. The
   caller passes `iso` and `rng` in, which keeps this module free of clock and
   module-cycle dependencies.
   -------------------------------------------------------------------------- */

export function buildExtra({ iso, providers, listings, users }) {
  const published = listings.filter((item) => item.status === 'published');
  const customer = users.find((user) => user.role === 'customer');
  const providerUser = users.find((user) => user.role === 'provider');
  const admin = users.find((user) => user.role === 'admin');
  const pickAt = (index) => published[index % published.length];

  /* Favourites and compare list for the demo customer. */
  const favorites = [0, 4, 9, 15].map((index, position) => ({
    id: `fav_${position + 1}`,
    userId: customer.id,
    listingId: pickAt(index).id,
    createdAt: iso(30 - position * 4),
  }));

  const compare = [0, 4].map((index, position) => ({
    id: `cmp_${position + 1}`,
    userId: customer.id,
    listingId: pickAt(index).id,
    createdAt: iso(12 - position),
  }));

  /* Enquiries: what the contact form writes. */
  const enquirySeed = [
    {
      subject: 'Burst pipe under the kitchen sink',
      message:
        'Water is coming up through the cabinet floor and I have shut the main off. Can anyone come today?',
      status: 'new',
      daysAgo: 1,
      preference: 'phone',
    },
    {
      subject: 'Quote for a 40-guest lunch',
      message:
        'Church group, Saturday, jollof plus grilled chicken. Do you deliver to East Legon?',
      status: 'replied',
      daysAgo: 3,
      preference: 'whatsapp',
    },
    {
      subject: 'Rewire two bedrooms',
      message:
        'Old wiring, no earth. Need sockets moved and a new consumer unit. Building is a bungalow.',
      status: 'read',
      daysAgo: 5,
      preference: 'email',
    },
    {
      subject: 'Deep clean before move-in',
      message:
        'Three-bedroom flat, empty, needs windows and kitchen. Can you do Friday morning?',
      status: 'replied',
      daysAgo: 8,
      preference: 'phone',
    },
    {
      subject: 'Air-conditioner servicing',
      message: 'Two split units, one is not cooling. Annual service if the price is right.',
      status: 'archived',
      daysAgo: 21,
      preference: 'phone',
    },
    {
      subject: 'Same-day delivery to Tema',
      message: 'Small parcel, under 5 kg, needs to reach Community 25 before 5pm.',
      status: 'new',
      daysAgo: 1,
      preference: 'whatsapp',
    },
  ];

  const enquiries = enquirySeed.map((row, index) => {
    const listing = pickAt(index * 3);
    return {
      id: `enq_${index + 1}`,
      listingId: listing.id,
      providerId: listing.providerId,
      fromUserId: customer.id,
      fromName: customer.name,
      fromEmail: customer.email,
      fromPhone: '+233 24 000 011',
      subject: row.subject,
      message: row.message,
      contactPreference: row.preference,
      status: row.status,
      createdAt: iso(row.daysAgo, 10),
      readAt: row.status === 'new' ? null : iso(row.daysAgo, 14),
      reply:
        row.status === 'replied'
          ? 'Thanks for the details — I can do that. I will confirm timing within the hour.'
          : null,
      repliedAt: row.status === 'replied' ? iso(row.daysAgo - 0.4, 15) : null,
    };
  });

  /* Service requests (customer side) and quotes (provider side). */
  const requestSeed = [
    {
      title: 'Leaking pipe under the kitchen sink',
      description:
        'Slow leak from the trap, cabinet floor is swelling. Need a proper repair rather than tape.',
      categoryIndex: 0,
      budget: 'GHS 300 – 600',
      neededBy: iso(-3),
      status: 'quoted',
      daysAgo: 4,
    },
    {
      title: 'Rewire a two-bedroom flat',
      description:
        'Old rubber wiring, no earth in the sockets, needs a new consumer unit and extra sockets in both bedrooms.',
      categoryIndex: 4,
      budget: 'GHS 2,000+',
      neededBy: iso(-14),
      status: 'awarded',
      daysAgo: 11,
    },
    {
      title: 'Catering for a 40-guest lunch',
      description:
        'Church anniversary lunch, jollof and grilled chicken, vegetarian option for six, served at 1pm.',
      categoryIndex: 9,
      budget: 'GHS 1,500 – 2,500',
      neededBy: iso(-9),
      status: 'open',
      daysAgo: 2,
    },
    {
      title: 'Move-out deep clean',
      description: 'Three-bedroom flat, no furniture, windows and kitchen included. Landlord inspection on Friday.',
      categoryIndex: 3,
      budget: 'GHS 400 – 800',
      neededBy: iso(-30),
      status: 'closed',
      daysAgo: 33,
    },
    {
      title: 'Install two split air-conditioners',
      description: 'Units already bought. Need brackets, drainage and a test run in both rooms.',
      categoryIndex: 6,
      budget: 'GHS 500 – 900',
      neededBy: iso(-6),
      status: 'quoted',
      daysAgo: 7,
    },
  ];

  const serviceRequests = requestSeed.map((row, index) => {
    const anchor = pickAt(row.categoryIndex);
    return {
      id: `req_${index + 1}`,
      customerId: customer.id,
      customerName: customer.name,
      title: row.title,
      description: row.description,
      categoryId: anchor.categoryId,
      categorySlug: anchor.categorySlug,
      categoryName: anchor.categoryName,
      locationId: anchor.locationId,
      regionId: anchor.regionId,
      budget: row.budget,
      neededBy: row.neededBy,
      contactPreference: index % 2 === 0 ? 'phone' : 'email',
      status: row.status,
      matchedProviderIds: [anchor.providerId, pickAt(row.categoryIndex + 5).providerId],
      awardedQuoteId: row.status === 'awarded' ? `quo_${index + 1}` : null,
      createdAt: iso(row.daysAgo, 11),
      closedAt: row.status === 'closed' ? iso(row.daysAgo - 4, 16) : null,
    };
  });

  const quotes = [
    {
      requestIndex: 0,
      providerIndex: 0,
      amount: 480,
      timeframeDays: 2,
      status: 'submitted',
      note: 'Includes the trap, a new waste pipe and sealing the cabinet floor.',
      daysAgo: 3,
    },
    {
      requestIndex: 0,
      providerIndex: 7,
      amount: 620,
      timeframeDays: 1,
      status: 'submitted',
      note: 'Same-day callout, two-year guarantee on the joint.',
      daysAgo: 2,
    },
    {
      requestIndex: 1,
      providerIndex: 4,
      amount: 3400,
      timeframeDays: 6,
      status: 'accepted',
      note: 'Full rewire, new distribution board, certificate on completion.',
      daysAgo: 9,
    },
    {
      requestIndex: 4,
      providerIndex: 6,
      amount: 760,
      timeframeDays: 3,
      status: 'submitted',
      note: 'Brackets and drainage included; refrigerant top-up quoted separately.',
      daysAgo: 5,
    },
  ].map((row, index) => {
    const request = serviceRequests[row.requestIndex];
    const anchor = pickAt(row.providerIndex);
    return {
      id: `quo_${index + 1}`,
      requestId: request.id,
      providerId: anchor.providerId,
      providerName: anchor.providerName,
      amount: row.amount,
      currency: 'GHS',
      timeframeDays: row.timeframeDays,
      note: row.note,
      status: row.status,
      createdAt: iso(row.daysAgo, 13),
      decidedAt: row.status === 'accepted' ? iso(row.daysAgo - 1, 9) : null,
    };
  });

  /* Bookings, billing and promotions. */
  const bookings = [
    { listingIndex: 2, daysFrom: 4, time: '09:00', status: 'confirmed', note: 'Gate code 1234, park on the street.' },
    { listingIndex: 5, daysFrom: 6, time: '14:30', status: 'requested', note: 'Second visit for the upstairs unit.' },
    { listingIndex: 8, daysFrom: 12, time: '11:00', status: 'requested', note: 'Quote inspection first, then decide.' },
    { listingIndex: 1, daysFrom: -9, time: '08:30', status: 'completed', note: 'Completed in one visit.' },
  ].map((row, index) => {
    const listing = pickAt(row.listingIndex);
    return {
      id: `bkg_${index + 1}`,
      listingId: listing.id,
      providerId: listing.providerId,
      customerId: customer.id,
      customerName: customer.name,
      date: iso(-row.daysFrom, 9).slice(0, 10),
      time: row.time,
      note: row.note,
      status: row.status,
      createdAt: iso(row.daysFrom > 0 ? 2 : 12, 10),
      decidedAt: row.status === 'requested' ? null : iso(1, 12),
      rescheduleReason: null,
    };
  });

  const orders = [
    {
      kind: 'plan',
      planId: 'plan_boost',
      amount: 120,
      status: 'paid',
      method: 'momo',
      daysAgo: 26,
      reference: 'ZUM-MOMO-8841',
    },
    {
      kind: 'featured',
      listingIndex: 2,
      amount: 80,
      status: 'paid',
      method: 'momo',
      daysAgo: 9,
      reference: 'ZUM-MOMO-9012',
    },
    {
      kind: 'featured',
      listingIndex: 5,
      amount: 80,
      status: 'failed',
      method: 'card',
      daysAgo: 3,
      reference: 'ZUM-CARD-9117',
    },
  ].map((row, index) => {
    const listing = row.listingIndex === undefined ? null : pickAt(row.listingIndex);
    return {
      id: `ord_${index + 1}`,
      userId: providerUser.id,
      providerId: providerUser.providerId,
      kind: row.kind,
      planId: row.planId || null,
      listingId: listing ? listing.id : null,
      description:
        row.kind === 'plan'
          ? 'Boost plan — monthly'
          : `Featured placement — ${listing ? listing.title : 'listing'}`,
      amount: row.amount,
      currency: 'GHS',
      couponCode: null,
      status: row.status,
      method: row.method,
      reference: row.reference,
      createdAt: iso(row.daysAgo, 12),
      paidAt: row.status === 'paid' ? iso(row.daysAgo, 12) : null,
    };
  });

  const transactions = [
    { orderIndex: 0, type: 'charge', amount: 120, daysAgo: 26, method: 'momo' },
    { orderIndex: 1, type: 'charge', amount: 80, daysAgo: 9, method: 'momo' },
    { orderIndex: 2, type: 'charge', amount: 80, daysAgo: 3, method: 'card' },
    { orderIndex: 2, type: 'refund', amount: 80, daysAgo: 3, method: 'card' },
  ].map((row, index) => ({
    id: `txn_${index + 1}`,
    orderId: orders[row.orderIndex].id,
    userId: providerUser.id,
    type: row.type,
    amount: row.amount,
    currency: 'GHS',
    method: row.method,
    note: row.type === 'refund' ? 'Failed card authorisation reversed' : 'Simulated payment',
    createdAt: iso(row.daysAgo, 13),
  }));

  const subscriptions = [
    {
      id: 'sub_1',
      providerId: providerUser.providerId,
      planId: 'plan_boost',
      status: 'active',
      startedAt: iso(26, 12),
      renewsAt: iso(-4, 12),
      cancelledAt: null,
      orderId: 'ord_1',
    },
  ];

  const coupons = [
    { code: 'ZUM20', type: 'percent', value: 20, maxRedemptions: 50, redemptions: 12, daysLeft: 40 },
    { code: 'GHANA50', type: 'fixed', value: 50, maxRedemptions: 20, redemptions: 4, daysLeft: 12 },
    { code: 'LAUNCH', type: 'percent', value: 10, maxRedemptions: 200, redemptions: 200, daysLeft: 0 },
  ].map((row, index) => ({
    id: `cpn_${index + 1}`,
    code: row.code,
    type: row.type,
    value: row.value,
    currency: 'GHS',
    expiresAt: iso(-row.daysLeft),
    maxRedemptions: row.maxRedemptions,
    redemptions: row.redemptions,
    active: row.redemptions < row.maxRedemptions && row.daysLeft > 0,
  }));

  const promotions = [
    {
      id: 'prom_1',
      listingId: pickAt(2).id,
      providerId: pickAt(2).providerId,
      kind: 'featured',
      amount: 80,
      status: 'active',
      startsAt: iso(9, 12),
      endsAt: iso(-21, 12),
      orderId: 'ord_2',
    },
  ];

  /* Notifications, analytics, moderation queues and the demo outbox. */
  const notifications = [
    ['enquiry', 'New enquiry on your listing', 'A customer asked about your plumbing callout.', '#/account/enquiries', false, 1],
    ['booking', 'Booking confirmed', 'Your visit is confirmed for 09:00.', '#/account/bookings', false, 2],
    ['quote', 'Quote received', 'A provider quoted GHS 480 for your request.', '#/account/requests', false, 3],
    ['listing', 'Listing approved', 'A moderator published your listing.', '#/account/listings', true, 5],
    ['billing', 'Receipt available', 'Your Boost plan receipt is ready.', '#/account/billing', true, 9],
    ['review', 'New review', 'A customer left a 5-star review.', '#/account/analytics', true, 12],
    ['system', 'Verification submitted', 'Your documents are with the moderation team.', '#/account/verification', true, 15],
    ['support', 'Support reply', 'We answered your ticket about editing a listing.', '#/account/support', true, 18],
  ].map((row, index) => ({
    id: `ntf_${index + 1}`,
    userId: index < 3 ? customer.id : providerUser.id,
    type: row[0],
    title: row[1],
    body: row[2],
    href: row[3],
    read: row[4],
    createdAt: iso(row[5], 9),
  }));

  const analyticsEvents = [];
  published.forEach((listing, index) => {
    const shape = [
      ['view', 1],
      ['impression', 3],
      ['contact', 5],
      ['favorite', 8],
      ['compare', 11],
    ];
    shape.forEach((pair) => {
      const type = pair[0];
      const step = pair[1];
      const count = 1 + ((index + step) % 3);
      for (let i = 0; i < count; i += 1) {
        analyticsEvents.push({
          id: `evt_${listing.id}_${type}_${i}`,
          listingId: listing.id,
          providerId: listing.providerId,
          type,
          sessionId: `sess_${(index * 7 + step + i) % 40}`,
          createdAt: iso((index + step + i * 2) % 30, 8 + (i % 9)),
        });
      }
    });
  });

  const auditLog = [
    ['listing.approved', 'listing', 'Ama Boateng', 2, 'Auto-publish was off; approved after check.'],
    ['listing.rejected', 'listing', 'Ama Boateng', 6, 'Price missing and photo reused from another site.'],
    ['user.role_changed', 'user', 'Ama Boateng', 5, 'Customer upgraded to provider after onboarding.'],
    ['order.paid', 'order', 'system', 9, 'Simulated Mobile Money payment accepted.'],
    ['claim.approved', 'claim', 'Ama Boateng', 20, 'Business registration matched the trading name.'],
    ['settings.updated', 'settings', 'Ama Boateng', 1, 'Auto-publish switched off for launch.'],
    ['review.removed', 'review', 'Ama Boateng', 14, 'Abusive language; reason sent to author.'],
    ['verification.rejected', 'provider', 'Ama Boateng', 25, 'Uploaded document was unreadable.'],
  ].map((row, index) => ({
    id: `aud_${index + 1}`,
    action: row[0],
    target: row[1],
    actorName: row[2],
    actorId: row[2] === 'system' ? null : admin.id,
    dayOffset: row[3],
    detail: row[4],
    createdAt: iso(row[3], 11),
  }));

  const supportTickets = [
    {
      id: 'tkt_1',
      userId: providerUser.id,
      userName: providerUser.name,
      subject: 'How do I edit a published listing?',
      message: 'I need to change my price but the edit button says the listing is locked.',
      status: 'closed',
      createdAt: iso(19, 10),
      replies: [
        {
          by: 'Zumah support',
          body: 'Editing is allowed at any time; the change returns to the queue when re-approval is on. It was a stale tab.',
          at: iso(18, 15),
        },
      ],
    },
    {
      id: 'tkt_2',
      userId: customer.id,
      userName: customer.name,
      subject: 'My report is not listed',
      message: 'I reported a listing twice and cannot see it under my account.',
      status: 'open',
      createdAt: iso(2, 9),
      replies: [],
    },
  ];

  const claims = [
    {
      id: 'clm_1',
      listingId: pickAt(11).id,
      providerId: pickAt(11).providerId,
      claimantName: 'Nana Adjoa Owusu',
      claimantEmail: 'claims@zumah.example',
      claimantPhone: '+233 24 000 055',
      relationship: 'I run this business',
      evidence: 'business-registration-demo.pdf',
      status: 'pending',
      createdAt: iso(4, 10),
      decidedAt: null,
      reason: null,
    },
    {
      id: 'clm_2',
      listingId: pickAt(17).id,
      providerId: pickAt(17).providerId,
      claimantName: 'Kwabena Owusu-Ansah',
      claimantEmail: 'owner@zumah.example',
      claimantPhone: '+233 24 000 056',
      relationship: 'Former manager',
      evidence: 'letter-of-authority-demo.pdf',
      status: 'rejected',
      createdAt: iso(28, 10),
      decidedAt: iso(26, 11),
      reason: 'Evidence did not match the registered trading name. Asked for a utility bill.',
    },
  ];

  const verificationRequests = [
    {
      id: 'ver_1',
      providerId: pickAt(13).providerId,
      userId: providerUser.id,
      kind: 'business',
      documents: ['business-registration-demo.pdf', 'utility-bill-demo.pdf'],
      status: 'pending',
      submittedAt: iso(3, 12),
      decidedAt: null,
      reason: null,
    },
    {
      id: 'ver_2',
      providerId: pickAt(19).providerId,
      userId: providerUser.id,
      kind: 'individual',
      documents: ['ghana-card-demo.pdf'],
      status: 'rejected',
      submittedAt: iso(24, 12),
      decidedAt: iso(22, 9),
      reason: 'ID photo was blurred. Re-submit with both sides in focus.',
    },
  ];

  const media = published.slice(0, 6).map((listing, index) => ({
    id: `med_${index + 1}`,
    ownerId: listing.providerId,
    listingId: listing.id,
    kind: 'generated',
    seed: listing.id,
    url: null,
    alt: `${listing.title} artwork`,
    public: true,
    bytes: 0,
    createdAt: iso(20 + index, 9),
  }));

  const outbox = [
    {
      id: 'mail_1',
      to: providerUser.email,
      subject: 'We received your listing',
      body: 'Your listing is in the queue. You will get another email when a moderator reviews it.',
      template: 'listing_submitted',
      createdAt: iso(2, 9),
    },
    {
      id: 'mail_2',
      to: customer.email,
      subject: 'Your enquiry reached the provider',
      body: 'A provider was notified about your request. Replies appear under Enquiries.',
      template: 'enquiry_received',
      createdAt: iso(1, 10),
    },
    {
      id: 'mail_3',
      to: providerUser.email,
      subject: 'Receipt for order ord_1',
      body: 'Payment simulated successfully. Your Boost plan is active until the next renewal date.',
      template: 'order_paid',
      createdAt: iso(26, 12),
    },
  ];

  return {
    favorites,
    compare,
    enquiries,
    serviceRequests,
    quotes,
    bookings,
    orders,
    transactions,
    subscriptions,
    coupons,
    promotions,
    notifications,
    analyticsEvents,
    auditLog,
    supportTickets,
    claims,
    verificationRequests,
    media,
    outbox,
    newsletter: [],
    demo: { customerId: customer.id, providerUserId: providerUser.id, adminId: admin.id },
  };
}
