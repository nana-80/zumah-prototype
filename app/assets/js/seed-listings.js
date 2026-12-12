/* --- Listings table ------------------------------------------------------ */

/**
 * Compact row format: [title, categorySlug, subcategory, providerId,
 * locationSlug, priceType, price, featured?]
 * priceType: 'from' | 'fixed' | 'hourly' | 'quote' | 'per_head' | 'per_day'
 */
const LISTING_SEED = [
  ['Emergency leak repair & pipe replacement', 'plumbing', 'Leak repair', 'prov_antwi', 'accra', 'from', 350, true],
  ['Water tank installation and servicing', 'plumbing', 'Water tanks', 'prov_antwi', 'accra', 'from', 900],
  ['Blocked drain clearing, same day', 'plumbing', 'Drain unblocking', 'prov_antwi', 'east-legon', 'fixed', 280],
  ['Deep clean for 3-bedroom homes', 'home-cleaning', 'Deep cleaning', 'prov_kente', 'east-legon', 'from', 650, true],
  ['Move-out clean with checklist report', 'home-cleaning', 'Move-out cleaning', 'prov_kente', 'osu', 'from', 780],
  ['Post-construction site cleaning', 'home-cleaning', 'Post-construction', 'prov_kente', 'spintex', 'quote', 0],
  ['Full house rewiring with load test', 'electrical', 'Rewiring', 'prov_volta', 'spintex', 'quote', 0, true],
  ['Generator changeover and servicing', 'electrical', 'Generator servicing', 'prov_volta', 'tema', 'from', 1200],
  ['Lighting installation and fault finding', 'electrical', 'Lighting installation', 'prov_volta', 'accra', 'hourly', 180],
  ['Split AC installation (1–2HP)', 'ac-refrigeration', 'AC installation', 'prov_sahara', 'tema', 'fixed', 950, true],
  ['AC servicing and gas top-up', 'ac-refrigeration', 'AC servicing', 'prov_sahara', 'east-legon', 'from', 420],
  ['Cold room repair and maintenance', 'ac-refrigeration', 'Cold room repair', 'prov_sahara', 'tema', 'quote', 0],
  ['Built-in wardrobe, made to measure', 'carpentry', 'Wardrobes', 'prov_osu', 'osu', 'from', 4200, true],
  ['Hardwood doors supplied and fitted', 'carpentry', 'Doors & windows', 'prov_osu', 'accra', 'from', 1800],
  ['Furniture repair and refinishing', 'carpentry', 'Furniture repair', 'prov_osu', 'osu', 'hourly', 150],
  ['Interior repaint, per room', 'painting', 'Interior painting', 'prov_brush', 'madina', 'from', 550],
  ['Exterior painting and weatherproofing', 'painting', 'Exterior painting', 'prov_brush', 'adenta', 'quote', 0],
  ['POP ceiling and plaster finishing', 'painting', 'POP & plaster', 'prov_brush', 'madina', 'from', 780],
  ['Bathroom tiling and waterproofing', 'construction', 'Tiling', 'prov_akoben', 'adenta', 'from', 1600],
  ['Roof repair and gutter replacement', 'construction', 'Roofing', 'prov_akoben', 'tema', 'quote', 0],
  ['Wedding catering, 150 guests', 'catering-events', 'Wedding catering', 'prov_adesi', 'accra', 'per_head', 180, true],
  ['Corporate lunch delivery, weekly', 'catering-events', 'Corporate lunches', 'prov_adesi', 'accra', 'per_head', 65],
  ['Private chef for a dinner party', 'catering-events', 'Private chef', 'prov_adesi', 'east-legon', 'per_day', 900],
  ['Bridal makeup and gele', 'beauty-wellness', 'Makeup artist', 'prov_glow', 'east-legon', 'from', 700, true],
  ['Knotless braiding at home', 'beauty-wellness', 'Braiding', 'prov_glow', 'osu', 'from', 320],
  ['Office network setup and cabling', 'technology-it', 'Networking', 'prov_byte', 'accra', 'quote', 0, true],
  ['CCTV install, 8 cameras and recorder', 'technology-it', 'CCTV & access control', 'prov_byte', 'accra', 'from', 3400],
  ['House move within Accra', 'transport-logistics', 'Moving & haulage', 'prov_movo', 'accra', 'from', 1100],
  ['Airport transfer, one way', 'transport-logistics', 'Airport transfers', 'prov_movo', 'tema', 'fixed', 350],
  ['Full car service and diagnostics', 'automobile', 'Diagnostics', 'prov_axle', 'asokwa', 'from', 480],
  ['Auto detailing, interior and exterior', 'automobile', 'Auto detailing', 'prov_axle', 'kumasi', 'from', 260],
  ['WASSCE maths intensive, 12 weeks', 'education-tutoring', 'WASSCE prep', 'prov_scholar', 'kumasi', 'fixed', 1200],
  ['Primary maths and English tutoring', 'education-tutoring', 'Primary tutoring', 'prov_scholar', 'kumasi', 'from', 180],
  ['Home nursing, day shift', 'health-care', 'Home nursing', 'prov_care', 'accra', 'per_day', 420, true],
  ['Physiotherapy follow-up visit', 'health-care', 'Physiotherapy', 'prov_care', 'accra', 'fixed', 300],
];

export { LISTING_SEED };
