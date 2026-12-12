/* ==========================================================================
   Zumah — deterministic demo dataset
   Everything here is generated from fixed data plus a seeded PRNG, so the
   same build always produces byte-identical records. No network, no dates
   read from the clock, no randomness from Math.random().
   ========================================================================== */

import { LISTING_SEED } from './seed-listings.js';
import { REAL_PROVIDERS, REAL_LISTINGS } from './seed-real.js';
import {
  PAGES,
  DIRECTORY_TYPES,
  FIELD_DEFS,
  ADMIN_SETTINGS,
  buildExtra,
} from './seed-extra.js';
import { makeRng, int, pick, slugify } from './util.js';
import { AREA_COORDS, jitterCoords } from './geo.js';

/** Frozen reference instant — the archive capture time of the source site. */
export const SEED_NOW = '2026-12-08T18:39:54Z';
export const SEED_TIMESTAMP = Date.parse(SEED_NOW);
export const CURRENCY = 'GHS';

const iso = (daysAgo, hour = 9) =>
  new Date(SEED_TIMESTAMP - daysAgo * 86400000 + hour * 3600000).toISOString();

/* --- Site settings (mirrors the source theme option shape) ---------------- */

const SETTINGS = {
  siteName: 'Zumah',
  domain: 'zumah.net',
  tagline: 'Your total services platform',
  description:
    'Zumah connects households and businesses across Ghana with verified local service providers — plumbing, electrical work, cleaning, catering, events, IT support and more.',
  brand: {
    logo: 'assets/images/brand/zumah-logo.jpg',
    logoLarge: 'assets/images/brand/zumah-logo-large.jpg',
    wordmarkLight: 'assets/images/brand/zumah-wordmark-white.png',
    wordmarkInk: 'assets/images/brand/zumah-wordmark-ink.png',
    wordmarkCompactLight:
      'assets/images/brand/zumah-wordmark-white-compact.png',
    wordmarkCompactInk: 'assets/images/brand/zumah-wordmark-ink-compact.png',
    favicon: 'assets/images/brand/zumah-mark-32.jpg',
    touchIcon: 'assets/images/brand/zumah-mark-180.jpg',
  },
  /* Demo contact details only — deliberately non-routable placeholders. */
  contact: {
    phone: '+233 24 000 0000',
    phoneDisplay: '024 000 0000',
    whatsapp: '+233 24 000 0000',
    email: 'hello@zumah.example',
    address: '12 Independence Avenue, Accra, Ghana',
    hours: 'Mon–Sat · 8:00–18:00',
  },
  /* Intentionally empty: no verified social profiles exist for this demo,
     and guessing URLs would create dead links in the footer. */
  social: [],
  locale: 'en-GH',
  currency: CURRENCY,
  listingsPerPage: 9,
  defaultView: 'grid',
  nav: [
    { label: 'Browse services', href: '#/browse' },
    { label: 'Categories', href: '#/categories' },
    { label: 'Providers', href: '#/providers' },
    { label: 'Locations', href: '#/locations' },
  ],
  home: {
    eyebrow: 'Verified local providers',
    heading: 'Find someone reliable for the job that needs doing',
    lead:
      'Search by service, compare providers side by side, and contact them directly. Every listing is reviewed before it goes live.',
    searchPlaceholder: 'Plumber, caterer, electrician…',
    featuredCount: 6,
    trendingCount: 8,
    steps: [
      {
        icon: 'fa-magnifying-glass',
        title: 'Describe the job',
        text: 'Search by service or browse a category to see providers near you.',
      },
      {
        icon: 'fa-scale-balanced',
        title: 'Compare honestly',
        text: 'Pricing model, coverage area, response time and reviews sit side by side.',
      },
      {
        icon: 'fa-paper-plane',
        title: 'Contact directly',
        text: 'Call, message on WhatsApp or request a quote. No middleman fees.',
      },
    ],
  },
  footer: {
    blurb:
      'A directory of local service providers across Ghana. Listings are seeded demo data for this prototype.',
    legal: 'Prototype build · seeded demo data · not a live marketplace',
  },
};

/* --- Membership plans ----------------------------------------------------- */

const PLANS = [
  {
    id: 'plan_free',
    slug: 'free',
    name: 'Free',
    price: 0,
    currency: CURRENCY,
    interval: 'month',
    listingLimit: 1,
    features: ['One listing', 'Direct phone & WhatsApp', 'Basic search placement'],
    isDefault: true,
  },
  {
    id: 'plan_boost',
    slug: 'boost',
    name: 'Boost',
    price: 120,
    currency: CURRENCY,
    interval: 'month',
    listingLimit: 3,
    features: [
      'Three listings',
      'Category page placement',
      'Photo gallery',
      'Response-time badge',
    ],
    isDefault: false,
  },
  {
    id: 'plan_pro',
    slug: 'pro',
    name: 'Pro',
    price: 320,
    currency: CURRENCY,
    interval: 'month',
    listingLimit: 10,
    features: [
      'Ten listings',
      'Featured placement on the homepage',
      'Verified badge',
      'Quote requests inbox',
      'Monthly performance summary',
    ],
    isDefault: false,
  },
];

/* --- Demo accounts -------------------------------------------------------- */

const USERS = [
  {
    id: 'user_admin',
    name: 'Ama Boateng',
    email: 'admin@zumah.example',
    password: 'ZumahDemo123!',
    role: 'admin',
    status: 'active',
    providerId: null,
    createdAt: iso(420),
  },
  {
    id: 'user_customer',
    name: 'Kwesi Mensah',
    email: 'customer@zumah.example',
    password: 'ZumahDemo123!',
    role: 'customer',
    status: 'active',
    providerId: null,
    createdAt: iso(96),
  },
  {
    id: 'user_provider',
    name: 'Yaw Antwi',
    email: 'provider@zumah.example',
    password: 'ZumahDemo123!',
    role: 'provider',
    status: 'active',
    providerId: 'prov_antwi',
    createdAt: iso(210),
  },
];

/* --- Locations: region → city/area --------------------------------------- */

const LOCATION_SEED = [
  ['Greater Accra', ['Accra', 'East Legon', 'Madina', 'Adenta', 'Spintex', 'Osu', 'Tema']],
  ['Ashanti', ['Kumasi', 'Asokwa', 'Ayeduase', 'Nhyiaeso']],
  ['Western', ['Takoradi', 'Anaji']],
  ['Central', ['Cape Coast', 'Pedu']],
  ['Northern', ['Tamale', 'Lamashegu']],
  ['Eastern', ['Koforidua', 'Adweso']],
];

/* --- Service categories --------------------------------------------------- */

const CATEGORY_SEED = [
  {
    slug: 'home-cleaning',
    name: 'Home Cleaning',
    icon: 'fa-broom',
    blurb: 'Deep cleans, move-outs and post-construction tidy-ups.',
    subs: ['Deep cleaning', 'Move-out cleaning', 'Carpet & upholstery', 'Post-construction'],
  },
  {
    slug: 'plumbing',
    name: 'Plumbing',
    icon: 'fa-faucet-drip',
    blurb: 'Leaks, blocked drains, tanks and pipe installation.',
    subs: ['Leak repair', 'Pipe installation', 'Water tanks', 'Drain unblocking'],
  },
  {
    slug: 'electrical',
    name: 'Electrical',
    icon: 'fa-bolt',
    blurb: 'Wiring, rewiring and everything that carries current.',
    subs: ['Wiring', 'Rewiring', 'Generator servicing', 'Lighting installation'],
  },
  {
    slug: 'ac-refrigeration',
    name: 'AC & Refrigeration',
    icon: 'fa-snowflake',
    blurb: 'Split units, cold rooms and fridges that keep their cool.',
    subs: ['AC installation', 'AC servicing', 'Cold room repair', 'Fridge repair'],
  },
  {
    slug: 'carpentry',
    name: 'Carpentry & Furniture',
    icon: 'fa-hammer',
    blurb: 'Built-in wardrobes, doors, and made-to-measure pieces.',
    subs: ['Custom furniture', 'Doors & windows', 'Wardrobes', 'Furniture repair'],
  },
  {
    slug: 'painting',
    name: 'Painting & Finishing',
    icon: 'fa-paint-roller',
    blurb: 'Interior and exterior painting, POP and plaster work.',
    subs: ['Interior painting', 'Exterior painting', 'POP & plaster', 'Wallpaper'],
  },
  {
    slug: 'construction',
    name: 'Construction & Renovation',
    icon: 'fa-trowel-bricks',
    blurb: 'Tiling, masonry, roofing and full renovations.',
    subs: ['Tiling', 'Masonry', 'Roofing', 'Project management'],
  },
  {
    slug: 'catering-events',
    name: 'Catering & Events',
    icon: 'fa-utensils',
    blurb: 'Private chefs, wedding catering and event planning.',
    subs: ['Private chef', 'Wedding catering', 'Corporate lunches', 'Event planning'],
  },
  {
    slug: 'beauty-wellness',
    name: 'Beauty & Wellness',
    icon: 'fa-spa',
    blurb: 'Braiding, makeup, barbering and home spa visits.',
    subs: ['Braiding', 'Makeup artist', 'Barbering', 'Home massage'],
  },
  {
    slug: 'technology-it',
    name: 'Technology & IT',
    icon: 'fa-laptop-code',
    blurb: 'Websites, networks, CCTV and computer repairs.',
    subs: ['Web design', 'Networking', 'CCTV & access control', 'Computer repair'],
  },
  {
    slug: 'transport-logistics',
    name: 'Transport & Logistics',
    icon: 'fa-truck-fast',
    blurb: 'Moving, haulage, courier runs and airport transfers.',
    subs: ['Moving & haulage', 'Airport transfers', 'Courier', 'Car hire'],
  },
  {
    slug: 'automobile',
    name: 'Automobile Services',
    icon: 'fa-car-side',
    blurb: 'Mechanics, detailing, tyres and diagnostics.',
    subs: ['Mechanic', 'Auto detailing', 'Tyres & alignment', 'Diagnostics'],
  },
  {
    slug: 'education-tutoring',
    name: 'Education & Tutoring',
    icon: 'fa-graduation-cap',
    blurb: 'Exam prep, primary tutoring and language lessons.',
    subs: ['WASSCE prep', 'Primary tutoring', 'Language lessons', 'Music lessons'],
  },
  {
    slug: 'health-care',
    name: 'Health & Care',
    icon: 'fa-hand-holding-heart',
    blurb: 'Home nursing, physiotherapy and childcare support.',
    subs: ['Home nursing', 'Physiotherapy', 'Elder care', 'Childcare'],
  },
  {
    slug: 'garden-outdoors',
    name: 'Garden & Outdoors',
    icon: 'fa-seedling',
    blurb: 'Lawns, hedges, landscaping and pest control.',
    subs: ['Garden maintenance', 'Landscaping', 'Tree surgery', 'Pest control'],
  },
  {
    slug: 'creative-marketing',
    name: 'Creative & Marketing',
    icon: 'fa-palette',
    blurb: 'Branding, social content, copywriting and consulting.',
    subs: ['Branding & design', 'Digital marketing', 'Copywriting', 'Consulting'],
  },
  {
    slug: 'fashion-tailoring',
    name: 'Fashion & Tailoring',
    icon: 'fa-scissors',
    blurb: 'Made-to-measure clothing, alterations and kente pieces.',
    subs: ['Tailoring', 'Alterations', 'Kente & cloth', 'Bridal'],
  },
];

/* --- Providers ------------------------------------------------------------ */

const PROVIDER_SEED = [
  {
    id: 'prov_antwi',
    slug: 'antwi-plumbing-works',
    name: 'Antwi Plumbing Works',
    ownerName: 'Yaw Antwi',
    categorySlugs: ['plumbing'],
    locationSlug: 'accra',
    tagline: 'Leak-free plumbing, done once and done properly.',
    about:
      'A three-man crew working out of Accra since 2016. Most of our work is repeat business from landlords and estate managers who need a leak traced and fixed the same day.',
    verified: true,
    featured: true,
    rating: 4.8,
    reviewCount: 124,
    completedJobs: 610,
    responseMins: 25,
    since: 2016,
    plan: 'pro',
    memberships: ['Verified', 'Top rated'],
  },
  {
    id: 'prov_kente',
    slug: 'kente-co-cleaning',
    name: 'Kente & Co. Cleaning',
    ownerName: 'Abena Kente',
    categorySlugs: ['home-cleaning'],
    locationSlug: 'east-legon',
    tagline: 'Whole-home cleaning with a checklist you can inspect.',
    about:
      'A nine-person cleaning team covering East Legon, Osu and Spintex. We work from a written checklist and photograph each room before we leave.',
    verified: true,
    featured: true,
    rating: 4.7,
    reviewCount: 98,
    completedJobs: 840,
    responseMins: 40,
    since: 2018,
    plan: 'pro',
    memberships: ['Verified'],
  },
  {
    id: 'prov_volta',
    slug: 'volta-electricals',
    name: 'Volta Electricals',
    ownerName: 'Selorm Agbeko',
    categorySlugs: ['electrical'],
    locationSlug: 'spintex',
    tagline: 'Certified wiring, rewiring and fault finding.',
    about:
      'Licensed electrical contractors focused on domestic rewiring and generator changeovers. Every job ends with a load test and a written report.',
    verified: true,
    featured: true,
    rating: 4.9,
    reviewCount: 156,
    completedJobs: 1290,
    responseMins: 20,
    since: 2012,
    plan: 'pro',
    memberships: ['Verified', 'Top rated', 'Insured'],
  },
  {
    id: 'prov_sahara',
    slug: 'sahara-cool-systems',
    name: 'Sahara Cool Systems',
    ownerName: 'Fatima Issah',
    categorySlugs: ['ac-refrigeration'],
    locationSlug: 'tema',
    tagline: 'AC servicing that actually lowers the bill.',
    about:
      'Split-unit installation, gas top-ups and cold-room maintenance across Tema and eastern Accra. Labour rates are published up front.',
    verified: true,
    featured: false,
    rating: 4.6,
    reviewCount: 73,
    completedJobs: 420,
    responseMins: 60,
    since: 2017,
    plan: 'boost',
    memberships: ['Verified'],
  },
  {
    id: 'prov_osu',
    slug: 'osu-carpentry-studio',
    name: 'Osu Carpentry Studio',
    ownerName: 'Kojo Adjei',
    categorySlugs: ['carpentry'],
    locationSlug: 'osu',
    tagline: 'Built-in wardrobes cut to your millimetres.',
    about:
      'A joinery workshop in Osu building wardrobes, kitchen units and doors from hardwood and marine board. We install what we build.',
    verified: true,
    featured: true,
    rating: 4.8,
    reviewCount: 61,
    completedJobs: 240,
    responseMins: 90,
    since: 2015,
    plan: 'boost',
    memberships: ['Verified'],
  },
  {
    id: 'prov_akoben',
    slug: 'akoben-builders',
    name: 'Akoben Builders',
    ownerName: 'Kwabena Osei',
    categorySlugs: ['construction'],
    locationSlug: 'adenta',
    tagline: 'Renovations with a fixed schedule and one contact.',
    about:
      'Tiling, masonry and roofing led by a site foreman who reports progress every Friday. Whole-house renovations and single-room refits.',
    verified: true,
    rating: 4.4,
    reviewCount: 45,
    completedJobs: 96,
    responseMins: 120,
    since: 2014,
    plan: 'boost',
    memberships: ['Verified', 'Insured'],
  },
  {
    id: 'prov_brush',
    slug: 'brushline-painters',
    name: 'Brushline Painters',
    ownerName: 'Nii Armah',
    categorySlugs: ['painting'],
    locationSlug: 'madina',
    tagline: 'Neat edges, dust sheets down, furniture put back.',
    about:
      'Interior and exterior painting for homes and small offices. Quoted per room, floors protected, site left cleaner than we found it.',
    verified: true,
    rating: 4.5,
    reviewCount: 88,
    completedJobs: 310,
    responseMins: 75,
    since: 2019,
    plan: 'boost',
    memberships: ['Verified'],
  },
  {
    id: 'prov_adesi',
    slug: 'adesi-kitchen-events',
    name: 'Adesi Kitchen & Events',
    ownerName: 'Efua Adesi',
    categorySlugs: ['catering-events'],
    locationSlug: 'accra',
    tagline: 'Weddings and corporate lunches, plated on time.',
    about:
      'A catering kitchen in Accra running weddings, corporate lunches and private dinners. Menus are tasted before booking and costed per head.',
    verified: true,
    featured: true,
    rating: 4.9,
    reviewCount: 210,
    completedJobs: 480,
    responseMins: 45,
    since: 2011,
    plan: 'pro',
    memberships: ['Verified', 'Top rated'],
  },
  {
    id: 'prov_glow',
    slug: 'glow-house-beauty',
    name: 'Glow House Beauty',
    ownerName: 'Akosua Frimpong',
    categorySlugs: ['beauty-wellness'],
    locationSlug: 'east-legon',
    tagline: 'Bridal makeup and braiding, in-studio or at home.',
    about:
      'A four-chair studio in East Legon with a mobile team for bridal parties. Fragrance-free products on request, with a record of what was used.',
    verified: true,
    rating: 4.7,
    reviewCount: 132,
    completedJobs: 520,
    responseMins: 30,
    since: 2017,
    plan: 'boost',
    memberships: ['Verified'],
  },
  {
    id: 'prov_byte',
    slug: 'byteworks-it',
    name: 'Byteworks IT',
    ownerName: 'Daniel Owusu',
    categorySlugs: ['technology-it'],
    locationSlug: 'accra',
    tagline: 'Networks, CCTV and websites for small businesses.',
    about:
      'Office networks, CCTV, access control and the websites that sit on top. Remote-first support with same-week site visits in Accra.',
    verified: true,
    rating: 4.8,
    reviewCount: 76,
    completedJobs: 190,
    responseMins: 50,
    since: 2018,
    plan: 'pro',
    memberships: ['Verified'],
  },
  {
    id: 'prov_movo',
    slug: 'movo-logistics',
    name: 'Movo Logistics',
    ownerName: 'Ibrahim Musah',
    categorySlugs: ['transport-logistics'],
    locationSlug: 'tema',
    tagline: 'House moves quoted by volume, not by guesswork.',
    about:
      'Two vans and a 5-tonne truck based in Tema. House moves are quoted by room count, with a packing list sent alongside the confirmation.',
    verified: true,
    rating: 4.5,
    reviewCount: 64,
    completedJobs: 350,
    responseMins: 35,
    since: 2016,
    plan: 'boost',
    memberships: ['Verified', 'Insured'],
  },
  {
    id: 'prov_axle',
    slug: 'axle-care-auto',
    name: 'Axle Care Auto',
    ownerName: 'Michael Asante',
    categorySlugs: ['automobile'],
    locationSlug: 'asokwa',
    tagline: 'Diagnostics first, parts second.',
    about:
      'A workshop in Asokwa, Kumasi covering servicing, diagnostics and detailing. Worn parts are photographed before anything is replaced.',
    verified: true,
    rating: 4.6,
    reviewCount: 52,
    completedJobs: 780,
    responseMins: 65,
    since: 2013,
    plan: 'boost',
    memberships: ['Verified'],
  },
  {
    id: 'prov_scholar',
    slug: 'scholars-desk',
    name: "Scholar's Desk",
    ownerName: 'Gifty Ampofo',
    categorySlugs: ['education-tutoring'],
    locationSlug: 'kumasi',
    tagline: 'WASSCE prep in small groups of six.',
    about:
      'Small-group tutoring for core maths, English and integrated science, plus primary support. Parents get a written progress note every month.',
    verified: true,
    rating: 4.9,
    reviewCount: 41,
    completedJobs: 130,
    responseMins: 110,
    since: 2020,
    plan: 'free',
    memberships: ['Verified'],
  },
  {
    id: 'prov_care',
    slug: 'carenest-home-health',
    name: 'CareNest Home Health',
    ownerName: 'Ruth Aidoo',
    categorySlugs: ['health-care'],
    locationSlug: 'accra',
    tagline: 'Home nursing and elder care with a named carer.',
    about:
      'Registered nurses providing home care, physiotherapy follow-up and childcare support. Every client keeps the same named carer where possible.',
    verified: true,
    rating: 4.8,
    reviewCount: 37,
    completedJobs: 88,
    responseMins: 55,
    since: 2021,
    plan: 'boost',
    memberships: ['Verified'],
  },
];

/* --- Builders ------------------------------------------------------------- */

/** slug → location record, for areas only (regions keep their own slug). */
const areaIndex = new Map();

function buildLocations() {
  areaIndex.clear();
  const rows = [];
  for (const [regionName, areas] of LOCATION_SEED) {
    const regionSlug = slugify(regionName);
    const regionId = `loc_${regionSlug}`;
    rows.push({
      id: regionId,
      slug: regionSlug,
      name: regionName,
      type: 'region',
      parentId: null,
      total: 0,
    });
    for (const area of areas) {
      const areaSlug = slugify(area);
      const id = `${regionId}-${areaSlug}`;
      areaIndex.set(areaSlug, id);
      rows.push({
        id,
        slug: areaSlug,
        name: area,
        type: 'area',
        parentId: regionId,
        total: 0,
      });
    }
  }
  return rows;
}

function buildCategories() {
  return CATEGORY_SEED.map((category, index) => ({
    id: `cat_${category.slug}`,
    slug: category.slug,
    name: category.name,
    icon: category.icon,
    blurb: category.blurb,
    parentId: null,
    sort: index,
    featured: index < 8,
    subcategories: category.subs.map((name) => ({
      id: `${category.slug}:${slugify(name)}`,
      name,
      slug: slugify(name),
    })),
    listingCount: 0,
    providerCount: 0,
  }));
}

const DEMO_PHONE_PREFIX = '+233 24 000 ';

function buildProviders() {
  return [...PROVIDER_SEED, ...REAL_PROVIDERS].map((provider, index) => {
    const phone = `${DEMO_PHONE_PREFIX}${101 + index}`;
    return {
      id: provider.id,
      slug: provider.slug,
      name: provider.name,
      ownerName: provider.ownerName,
      type: 'business',
      tagline: provider.tagline,
      about: provider.about,
      categoryIds: provider.categorySlugs.map((slug) => `cat_${slug}`),
      primaryCategoryId: `cat_${provider.categorySlugs[0]}`,
      locationId: areaIndex.get(provider.locationSlug) || null,
      verified: Boolean(provider.verified),
      featured: Boolean(provider.featured),
      rating: provider.rating,
      reviewCount: provider.reviewCount,
      completedJobs: provider.completedJobs,
      responseMins: provider.responseMins,
      since: provider.since,
      planId: `plan_${provider.plan}`,
      memberships: provider.memberships.slice(),
      phone,
      whatsapp: phone,
      email: `${provider.slug.split('-')[0]}@zumah.example`,
      hours: 'Mon–Sat · 08:00–18:00',
      images: [],
      listingIds: [],
      createdAt: iso(400 + index * 11),
    };
  });
}

/* --- Listing copy --------------------------------------------------------- */

/** Stable coordinates: area centre plus a deterministic offset by title. */
function coordsForListing(locationSlug, key) {
  const base = AREA_COORDS[locationSlug] || AREA_COORDS.accra;
  return jitterCoords(base, `${locationSlug}:${key}`, 1400) || { lat: base[0], lng: base[1] };
}

const FAQ_TEMPLATES = [
  [
    'Is the quote free?',
    'Yes. {providerName} quotes before any work starts, and the price only changes if the scope does.',
  ],
  [
    'Which areas do you cover?',
    '{area} and the rest of {region}. Travel outside the region is quoted separately.',
  ],
  [
    'How quickly can you start?',
    'Most enquiries get an answer within {mins} minutes during working hours, and site visits are usually within two working days.',
  ],
  [
    'How do I pay?',
    'Cash, bank transfer or Mobile Money, agreed in writing before the job begins. No deposit is taken through this site.',
  ],
  [
    'Do you bring your own materials?',
    'Yes, and materials are itemised on the quote so you can see what you are paying for.',
  ],
  [
    'What if something goes wrong afterwards?',
    'Workmanship is covered for 30 days. Call the number on the listing and the issue is looked at again at no extra charge.',
  ],
];

/** Three credible FAQs per listing, deterministic per record. */
function buildFaqs(local, context) {
  const picks = shuffleTake(local, FAQ_TEMPLATES, 3);
  return picks.map(([question, answer]) => ({
    question,
    answer: fill(answer, {
      ...context,
      providerName: context.providerName || 'The provider',
    }),
  }));
}

const SUMMARY_TEMPLATES = [
  '{title} handled by {provider} in {area}. {tagline}',
  '{title} for homes and offices in {area}, from {provider}.',
  '{provider} covers {subLower} across {area} — {titleLower}.',
];

const OPENERS = [
  '{provider} has been working in {region} since {since}, and this listing covers {subLower} for homes and small businesses in {area}.',
  'Booked through {provider}, this service covers {subLower} in {area} and the surrounding {region} area. The team has been trading since {since}.',
  '{provider} runs {subLower} jobs across {area}. They started in {since} and get most work through referrals from landlords and estate managers.',
];

const SCOPE_POOL = [
  'On-site assessment before any work starts',
  'Written quote with no hidden call-out fee',
  'Materials sourced and itemised separately',
  'Clean-up and debris removal afterwards',
  'Workmanship guarantee for 30 days',
  'Weekend appointments available on request',
  'Photo updates while the job is in progress',
  'Invoicing available for corporate clients',
];

const CLOSERS = [
  'Average response time is about {mins} minutes. Call or send a WhatsApp message with a photo of the problem and you will usually get a same-day answer.',
  'Most enquiries get an answer within {mins} minutes. If the job needs a site visit, that is arranged during the first call.',
  'Response time is around {mins} minutes in working hours. Quotes are confirmed in writing before any work begins.',
];

function fill(template, context) {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(context, key) ? context[key] : match
  );
}

function shuffleTake(rng, list, count) {
  const pool = list.slice();
  const out = [];
  while (pool.length && out.length < count) {
    out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }
  return out;
}

const PRICE_NOTES = {
  from: 'starting price',
  fixed: 'fixed price',
  hourly: 'per hour',
  per_day: 'per day',
  per_head: 'per guest',
  quote: 'quote on request',
};

function buildListings(rng, providers, categories, locations) {
  const providerById = new Map(providers.map((item) => [item.id, item]));
  const locationById = new Map(locations.map((item) => [item.id, item]));
  const categoryBySlug = new Map(categories.map((item) => [item.slug, item]));

  return LISTING_SEED.map((row, index) => {
    const [
      title,
      categorySlug,
      subcategory,
      providerId,
      locationSlug,
      priceType,
      price,
      featured,
    ] = row;

    const provider = providerById.get(providerId);
    const category = categoryBySlug.get(categorySlug);
    const locationId = areaIndex.get(locationSlug);
    const location = locationById.get(locationId);
    const region = locationById.get(location.parentId);
    const coords = coordsForListing(locationSlug, title);

    /* Per-listing stream: copy never shifts when the table is reordered. */
    const local = makeRng(`listing:${title}`);
    const context = {
      title,
      titleLower: title.charAt(0).toLowerCase() + title.slice(1),
      provider: provider.name,
      tagline: provider.tagline,
      area: location.name,
      region: region.name,
      sub: subcategory,
      subLower: subcategory.toLowerCase(),
      since: provider.since,
      mins: provider.responseMins,
    };

    const description = [
      fill(pick(local, OPENERS), context),
      fill(pick(local, CLOSERS), context),
    ].join('\n\n');

    return {
      id: `lst_${slugify(title).slice(0, 48)}`,
      slug: slugify(title),
      title,
      categoryId: category.id,
      categorySlug: category.slug,
      categoryName: category.name,
      subcategory,
      providerId: provider.id,
      providerName: provider.name,
      locationId,
      regionId: location.parentId,
      lat: coords.lat,
      lng: coords.lng,
      summary: fill(pick(local, SUMMARY_TEMPLATES), context),
      description,
      features: shuffleTake(local, SCOPE_POOL, 4),
      faqs: buildFaqs(local, {
        area: location.name,
        region: region.name,
        mins: provider.responseMins,
        title,
      }),
      offers: [],
      tags: [subcategory, category.name, location.name],
      priceType,
      price: Number(price) || 0,
      priceNote: PRICE_NOTES[priceType] || 'price on request',
      currency: CURRENCY,
      status: 'published',
      featured: Boolean(featured),
      verified: provider.verified,
      rating: Math.min(5, Math.round((provider.rating + (local() - 0.55) * 0.4) * 10) / 10),
      reviewCount: int(local, 3, 21),
      views: int(local, 60, 1600),
      responseMins: provider.responseMins,
      images: [],
      createdAt: iso(6 + index * 9, 10),
      updatedAt: iso(3 + index * 2, 15),
      sortIndex: index,
    };
  });
}

/* --- Real directory listings --------------------------------------------- */

/**
 * Turn the hand-written `REAL_LISTINGS` rows into full listing records, using
 * the same shape the synthetic builder produces so every view works unchanged.
 */
function buildRealListings(providers, categories, locations) {
  const providerById = new Map(providers.map((item) => [item.id, item]));
  const locationById = new Map(locations.map((item) => [item.id, item]));
  const categoryBySlug = new Map(categories.map((item) => [item.slug, item]));

  return REAL_LISTINGS.map((row, index) => {
    const provider = providerById.get(row.providerId);
    const category = categoryBySlug.get(row.categorySlug);
    const locationId = areaIndex.get(row.locationSlug);
    const location = locationById.get(locationId);
    const region = locationById.get(location.parentId);
    const local = makeRng(`real:${row.title}`);
    const slug = slugify(row.title);
    const coords = coordsForListing(row.locationSlug, row.title);
    const images = (row.photos || []).slice();

    return {
      id: `lst_${slug.slice(0, 48)}`,
      slug,
      title: row.title,
      categoryId: category.id,
      categorySlug: category.slug,
      categoryName: category.name,
      subcategory: row.subcategory,
      providerId: provider.id,
      providerName: provider.name,
      locationId,
      regionId: location.parentId,
      lat: coords.lat,
      lng: coords.lng,
      summary: row.summary,
      description: row.description || `${row.summary}\n\n${provider.about}`,
      features: (row.features || []).slice(),
      faqs: (row.faqs || []).length
        ? row.faqs.map(([question, answer]) => ({ question, answer }))
        : buildFaqs(local, {
            area: location.name,
            region: region.name,
            mins: provider.responseMins,
            title: row.title,
            providerName: provider.name,
          }),
      offers: (row.offers || []).map((offer) => ({
        id: `off_${slug.slice(0, 24)}_${(offer.title || '').split(' ')[0].toLowerCase()}`,
        title: offer.title,
        detail: offer.detail,
        percent: Number(offer.percent) || 0,
        expiresAt: iso(-(Number(offer.daysValid) || 30)),
        code: (offer.code || `ZUMAH${Number(offer.percent) || 10}`).toUpperCase(),
      })),
      tags: [row.subcategory, category.name, location.name],
      priceType: row.priceType,
      price: Number(row.price) || 0,
      priceNote: PRICE_NOTES[row.priceType] || 'price on request',
      currency: CURRENCY,
      status: 'published',
      featured: Boolean(row.featured),
      verified: provider.verified,
      rating: provider.rating,
      reviewCount: provider.reviewCount,
      views: int(local, 120, 2400),
      responseMins: provider.responseMins,
      images,
      createdAt: iso(Number(row.daysAgo) || 30, 10),
      updatedAt: iso(Math.max(1, (Number(row.daysAgo) || 30) - 2), 15),
      sortIndex: 100 + index,
    };
  });
}

/* --- Reviews -------------------------------------------------------------- */

const REVIEW_AUTHORS = [
  'Akua Darko',
  'Kwame Asare',
  'Naa Adjei',
  'Yaa Serwaa',
  'Kofi Baffoe',
  'Esi Nyarko',
  'Mensah Agyapong',
  'Adwoa Pomaa',
  'Selina Owusu',
  'Ato Quaison',
  'Abigail Tetteh',
  'Nana Yeboah',
  'Hajia Salamatu',
  'Perpetua Aidoo',
  'Emmanuel Dzikunu',
  'Rhoda Amankwah',
];

const REVIEW_BODIES = {
  5: [
    'Came the same afternoon and had it sorted in under two hours. Cleaned up after themselves too.',
    'Straightforward, no upselling, and the price quoted was the price paid.',
    'Booked on Wednesday, done by Friday. Sent photos of the finished work without me asking.',
    'Really easy to deal with. Explained what was wrong in plain language.',
  ],
  4: [
    'Good work overall. Started a little later than agreed but finished properly.',
    'Solid job and fair pricing. Would use them again for anything smaller.',
    'Tidy, polite and on time. Only note is that the invoice arrived a day late.',
  ],
  3: [
    'Did what was asked, though communication between visits could be better.',
    'Finished the work but I had to chase twice for the receipt.',
  ],
};

function buildReviews(listings) {
  const reviews = [];
  listings.forEach((listing, index) => {
    const local = makeRng(`reviews:${listing.id}`);
    const count = 2 + (index % 3);
    for (let i = 0; i < count; i += 1) {
      /* Band choice is weighted by the listing rating. */
      const roll = local();
      const band = listing.rating >= 4.6 ? (roll > 0.75 ? 4 : 5) : listing.rating >= 4.3 ? (roll > 0.5 ? 4 : 5) : roll > 0.6 ? 4 : 3;
      const bandBodies = REVIEW_BODIES[band];
      reviews.push({
        id: `rev_${listing.id}_${i + 1}`,
        listingId: listing.id,
        providerId: listing.providerId,
        authorName: REVIEW_AUTHORS[int(local, 0, REVIEW_AUTHORS.length - 1)],
        rating: band,
        body: bandBodies[int(local, 0, bandBodies.length - 1)],
        verifiedJob: true,
        createdAt: iso(int(local, 4, 240), int(local, 8, 19)),
        status: 'published',
        userId: null,
        reply: null,
        repliedAt: null,
      });
    }
  });
  /* Newest first, so the detail page needs no extra sort. */
  return reviews.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

/* --- Assembly ------------------------------------------------------------- */

/**
 * Build the complete database. Deterministic: identical output on every call,
 * on every machine, with no reference to the current clock.
 */
export function buildSeed() {
  const rng = makeRng('zumah-seed-v1');
  const locations = buildLocations();
  const categories = buildCategories();
  const providers = buildProviders();
  const listings = buildListings(rng, providers, categories, locations).concat(
    buildRealListings(providers, categories, locations)
  );
  const reviews = buildReviews(listings);

  const providerById = new Map(providers.map((item) => [item.id, item]));
  const categoryById = new Map(categories.map((item) => [item.id, item]));
  const locationById = new Map(locations.map((item) => [item.id, item]));

  for (const listing of listings) {
    const provider = providerById.get(listing.providerId);
    const category = categoryById.get(listing.categoryId);
    const location = locationById.get(listing.locationId);
    const region = locationById.get(location.parentId);

    provider.listingIds.push(listing.id);
    category.listingCount += 1;
    if (category.subcategories.some((sub) => sub.name === listing.subcategory)) {
      /* subcategory counts are read-only in views; not persisted separately */
    }
    location.total += 1;
    region.total += 1;
  }

  providers.forEach((provider) => {
    provider.listingCount = provider.listingIds.length;
  });
  categories.forEach((category) => {
    category.providerCount = new Set(
      providers
        .filter((provider) => provider.categoryIds.includes(category.id))
        .map((provider) => provider.id)
    ).size;
  });

  const users = USERS.map((user, index) => ({
    ...user,
    phone: `+233 24 000 0${String(10 + index).padStart(2, '0')}`,
    about: '',
    website: '',
    verifications: { email: true, phone: index !== 1, business: false },
    notifications: { email: true, product: true, marketing: false },
    preferences: { view: 'grid', currency: CURRENCY, radiusKm: 25, digest: 'weekly' },
  }));

  const extra = buildExtra({ iso, providers, listings, users });

  return {
    version: 3,
    meta: {
      seededAt: SEED_NOW,
      seedVersion: 3,
      generator: 'zumah-seed',
      revision: 1,
      updatedAt: SEED_NOW,
    },
    settings: {
      ...JSON.parse(JSON.stringify(SETTINGS)),
      admin: JSON.parse(JSON.stringify(ADMIN_SETTINGS)),
    },
    plans: PLANS.map((plan) => ({ ...plan, features: plan.features.slice() })),
    users,
    locations,
    categories,
    providers,
    listings,
    reviews,
    reports: [],
    pages: PAGES.map((page) => ({ ...page })),
    directoryTypes: DIRECTORY_TYPES.map((type) => ({ ...type })),
    fieldDefs: FIELD_DEFS.map((field) => ({ ...field })),
    ...extra,
  };
}

export {
  SETTINGS,
  PLANS,
  USERS,
  LOCATION_SEED,
  CATEGORY_SEED,
  PROVIDER_SEED,
  buildLocations,
  buildCategories,
  buildProviders,
  buildListings,
  buildReviews,
  areaIndex,
  iso,
};




