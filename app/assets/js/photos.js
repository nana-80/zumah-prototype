// Seed ID -> [current primary, legacy seed photo]. User media always wins.
const photos = {
  "lst_emergency-leak-repair-pipe-replacement": ["assets/images/photos/emergency-leak-repair-pipe-replacement.webp", null],
  "lst_water-tank-installation-and-servicing": ["assets/images/photos/water-tank-installation-and-servicing.webp", null],
  "lst_blocked-drain-clearing-same-day": ["assets/images/photos/blocked-drain-clearing-same-day.webp", null],
  "lst_deep-clean-for-3-bedroom-homes": ["assets/images/photos/deep-clean-for-3-bedroom-homes.webp", null],
  "lst_move-out-clean-with-checklist-report": ["assets/images/photos/move-out-clean-with-checklist-report.webp", null],
  "lst_post-construction-site-cleaning": ["assets/images/photos/post-construction-site-cleaning.webp", null],
  "lst_full-house-rewiring-with-load-test": ["assets/images/photos/full-house-rewiring-with-load-test.webp", null],
  "lst_generator-changeover-and-servicing": ["assets/images/photos/generator-changeover-and-servicing.webp", null],
  "lst_lighting-installation-and-fault-finding": ["assets/images/photos/lighting-installation-and-fault-finding.webp", null],
  "lst_split-ac-installation-1-2hp": ["assets/images/photos/split-ac-installation-1-2hp.webp", null],
  "lst_ac-servicing-and-gas-top-up": ["assets/images/photos/ac-servicing-and-gas-top-up.webp", null],
  "lst_cold-room-repair-and-maintenance": ["assets/images/photos/cold-room-repair-and-maintenance.webp", null],
  "lst_built-in-wardrobe-made-to-measure": ["assets/images/photos/built-in-wardrobe-made-to-measure.webp", null],
  "lst_hardwood-doors-supplied-and-fitted": ["assets/images/photos/hardwood-doors-supplied-and-fitted.webp", null],
  "lst_furniture-repair-and-refinishing": ["assets/images/photos/furniture-repair-and-refinishing.webp", null],
  "lst_interior-repaint-per-room": ["assets/images/photos/interior-repaint-per-room.webp", null],
  "lst_exterior-painting-and-weatherproofing": ["assets/images/photos/exterior-painting-and-weatherproofing.webp", null],
  "lst_pop-ceiling-and-plaster-finishing": ["assets/images/photos/pop-ceiling-and-plaster-finishing.webp", null],
  "lst_bathroom-tiling-and-waterproofing": ["assets/images/photos/bathroom-tiling-and-waterproofing.webp", null],
  "lst_roof-repair-and-gutter-replacement": ["assets/images/photos/roof-repair-and-gutter-replacement.webp", null],
  "lst_wedding-catering-150-guests": ["assets/images/photos/wedding-catering-150-guests.webp", null],
  "lst_corporate-lunch-delivery-weekly": ["assets/images/photos/corporate-lunch-delivery-weekly.webp", null],
  "lst_private-chef-for-a-dinner-party": ["assets/images/photos/private-chef-for-a-dinner-party.webp", null],
  "lst_bridal-makeup-and-gele": ["assets/images/photos/bridal-makeup-and-gele.webp", null],
  "lst_knotless-braiding-at-home": ["assets/images/photos/knotless-braiding-at-home.webp", null],
  "lst_office-network-setup-and-cabling": ["assets/images/photos/office-network-setup-and-cabling.webp", null],
  "lst_cctv-install-8-cameras-and-recorder": ["assets/images/photos/cctv-install-8-cameras-and-recorder.webp", null],
  "lst_house-move-within-accra": ["assets/images/photos/house-move-within-accra.webp", null],
  "lst_airport-transfer-one-way": ["assets/images/photos/airport-transfer-one-way.webp", null],
  "lst_full-car-service-and-diagnostics": ["assets/images/photos/full-car-service-and-diagnostics.webp", null],
  "lst_auto-detailing-interior-and-exterior": ["assets/images/photos/auto-detailing-interior-and-exterior.webp", null],
  "lst_wassce-maths-intensive-12-weeks": ["assets/images/photos/wassce-maths-intensive-12-weeks.webp", null],
  "lst_primary-maths-and-english-tutoring": ["assets/images/photos/primary-maths-and-english-tutoring.webp", null],
  "lst_home-nursing-day-shift": ["assets/images/photos/home-nursing-day-shift.webp", null],
  "lst_physiotherapy-follow-up-visit": ["assets/images/photos/physiotherapy-follow-up-visit.webp", null],
  "lst_house-rewiring-with-a-new-distribution-board": ["assets/images/photos/house-rewiring-with-a-new-distribution-board.webp", null],
  "lst_small-chops-and-party-trays-for-50-guests": ["assets/images/photos/small-chops-and-party-trays-for-50-guests.webp", "assets/images/photos/event-drinks.jpg"],
  "lst_cracked-screen-replacement-most-phones-in-40-min": ["assets/images/photos/phone-repairs.jpg", "assets/images/photos/phone-repairs.jpg"],
  "lst_ac-servicing-and-gas-top-up-for-split-units": ["assets/images/photos/ac-servicing-and-gas-top-up-for-split-units.webp", "assets/images/photos/ac-repair.jpg"],
  "lst_weekly-compound-and-lawn-maintenance": ["assets/images/photos/gardening-service.jpg", "assets/images/photos/gardening-service.jpg"],
  "lst_mobile-cocktail-bar-for-weddings-and-launches": ["assets/images/photos/cocktail-service.jpg", "assets/images/photos/cocktail-service.jpg"],
  "lst_chauffeur-driven-car-hire-full-day": ["assets/images/photos/chauffeur-car.jpg", "assets/images/photos/chauffeur-car.jpg"],
  "lst_security-gates-and-railings-measured-and-fitted": ["assets/images/photos/welding-service.jpg", "assets/images/photos/welding-service.jpg"],
  "lst_corporate-shirts-and-kente-outfits-made-to-measu": ["assets/images/photos/seamstress-studio.jpg", "assets/images/photos/seamstress-studio.jpg"],
  "lst_school-desks-and-chairs-supplied-in-bulk": ["assets/images/photos/school-furniture.jpg", "assets/images/photos/school-furniture.jpg"],
  "lst_brand-launch-campaign-for-a-small-business": ["assets/images/photos/agency-team.jpg", "assets/images/photos/agency-team.jpg"],
  "lst_business-website-with-booking-and-mobile-money": ["assets/images/photos/business-website-with-booking-and-mobile-money.webp", null],
  "lst_proofreading-and-editing-for-theses-and-reports": ["assets/images/photos/proofreading-and-editing-for-theses-and-reports.webp", null],
  "lst_primary-maths-and-english-tutoring-twice-weekly": ["assets/images/photos/primary-maths-and-english-tutoring-twice-weekly.webp", null],
  "lst_academic-support-and-research-guidance": ["assets/images/photos/academic-support-and-research-guidance.webp", null],
  "lst_popcorn-and-small-chops-for-birthdays": ["assets/images/photos/popcorn-and-small-chops-for-birthdays.webp", null],
  "lst_bulk-sms-setup-with-sender-id": ["assets/images/photos/bulk-sms-setup-with-sender-id.webp", null],
  "lst_tablet-and-phone-screen-repair-in-tema": ["assets/images/photos/tablet-and-phone-screen-repair-in-tema.webp", null],
  "lst_knotless-braids-and-cornrows-at-home": ["assets/images/photos/knotless-braids-and-cornrows-at-home.webp", null],
  "lst_loc-retwist-and-scalp-care": ["assets/images/photos/loc-retwist-and-scalp-care.webp", null],
  "lst_landscaping-and-compound-upkeep-in-takoradi": ["assets/images/photos/landscaping-and-compound-upkeep-in-takoradi.webp", null],
  "lst_personal-driver-for-daily-or-weekly-hire": ["assets/images/photos/personal-driver-for-daily-or-weekly-hire.webp", null],
  "lst_weekly-home-and-office-cleaning": ["assets/images/photos/weekly-home-and-office-cleaning.webp", null],
  "lst_business-development-consulting-for-smes": ["assets/images/photos/consultant-portrait.jpg", "assets/images/photos/consultant-portrait.jpg"],
  "lst_device-accessories-and-phone-sales": ["assets/images/photos/device-accessories-and-phone-sales.webp", "assets/images/photos/phone-repairs.jpg"],
};

// Resolve at the presentation boundary. The raw v3 database stays portable.
export function presentationImages(record) {
  const images = Array.isArray(record?.images) ? record.images : [];
  const pair = photos[record?.id];
  if (!Array.isArray(pair)) return images;
  const [primary, legacy] = pair;
  if (images.length && images[0] !== legacy) return images;
  return [primary, ...images.slice(1)];
}

// Supplemental editorial images appear only alongside their original demo primary.
const gallery = {
  "lst_emergency-leak-repair-pipe-replacement": [
    "assets/images/photos/plumber.webp"
  ],
  "lst_full-house-rewiring-with-load-test": [
    "assets/images/photos/electrician.webp"
  ],
  "lst_split-ac-installation-1-2hp": [
    "assets/images/photos/hero-installer.webp",
    "assets/images/photos/ac-servicing-and-gas-top-up.webp"
  ],
  "lst_ac-servicing-and-gas-top-up": [
    "assets/images/photos/hero-installer.webp",
    "assets/images/photos/split-ac-installation-1-2hp.webp"
  ],
  "lst_wedding-catering-150-guests": [
    "assets/images/photos/chef.webp",
    "assets/images/photos/private-chef-for-a-dinner-party.webp"
  ],
  "lst_private-chef-for-a-dinner-party": [
    "assets/images/photos/chef.webp"
  ],
  "lst_house-rewiring-with-a-new-distribution-board": [
    "assets/images/photos/electrician.webp"
  ],
  "lst_ac-servicing-and-gas-top-up-for-split-units": [
    "assets/images/photos/hero-installer.webp",
    "assets/images/photos/split-ac-installation-1-2hp.webp"
  ],
  "lst_corporate-shirts-and-kente-outfits-made-to-measu": [
    "assets/images/photos/designer.webp"
  ],
  "lst_tablet-and-phone-screen-repair-in-tema": [
    "assets/images/photos/phone-repairs.jpg"
  ],
  "lst_knotless-braids-and-cornrows-at-home": [
    "assets/images/photos/knotless-braiding-at-home.webp"
  ]
};

export function galleryImages(record) {
  const sources = presentationImages(record);
  if (sources.length !== 1 || sources[0] !== photos[record.id]?.[0]) return sources;
  return [...sources, ...(gallery[record.id] || [])];
}
