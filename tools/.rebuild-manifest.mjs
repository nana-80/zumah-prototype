/* One-off: restore docs/assets-stock.json from the recorded attribution data and
   the bytes actually on disk (an earlier duplicate run overwrote it with `[]`). */
import { readFileSync, statSync, writeFileSync } from 'node:fs';

const SOURCES = [
  ['ac-repair.jpg', 'Huascar Sena Success Story Apartment Technician HVAC-14', 'waketechcc', 'https://www.flickr.com/photos/42853072@N07/54600154736', 'air conditioner repair'],
  ['agency-team.jpg', 'Team Meeting', 'Startup Stock Photos', 'https://stocksnap.io/photo/team-meeting-VQXYE2ZEHC', 'business team meeting'],
  ['auth-team.jpg', 'Team Meeting', 'Startup Stock Photos', 'https://stocksnap.io/photo/team-meeting-JBW2PXDOL6', 'team meeting office'],
  ['chauffeur-car.jpg', 'Retro Car', 'Candace McDaniel', 'https://stocksnap.io/photo/retro-car-NWAMHZBODR', 'car driver interior'],
  ['cocktail-service.jpg', 'Free bartender serving cocktail bar', null, 'https://www.rawpixel.com/image/5917705/image-public-domain-person-glass', 'cocktail bartender'],
  ['consultant-portrait.jpg', 'Business Woman', 'Direct Media', 'https://stocksnap.io/photo/business-woman-FPQIEQBMPA', 'business professional portrait'],
  ['event-drinks.jpg', 'Food Catering', 'donterase', 'https://stocksnap.io/photo/food-catering-GD3RFDBLXX', 'catering buffet'],
  ['gardening-service.jpg', 'Rosie, holding Bam-Bam toy in her mouth, assists in construction, carpenter, standing triangle, holding measuring tape, standing on plywood, wood, roses in the background', 'Wonderlane', 'https://www.flickr.com/photos/71401718@N00/11087870864', 'gardener'],
  ['hero-ac-repair.jpg', 'Huascar Sena Success Story Apartment Technician HVAC-16', 'waketechcc', 'https://www.flickr.com/photos/42853072@N07/54600351249', 'hvac technician'],
  ['hero-gardening.jpg', 'Flowers Garden', 'Wanda Bowers', 'https://stocksnap.io/photo/flowers-garden-TZFYQJ18EK', 'gardening'],
  ['hero-welding.jpg', 'Fire Flame', 'waqed walid', 'https://stocksnap.io/photo/fire-flame-B1QW38H9VW', 'welding metal'],
  ['school-furniture.jpg', 'Student School', 'Tamarcus Brown', 'https://stocksnap.io/photo/student-school-1KOT8HDPAX', 'school desk classroom'],
  ['seamstress-studio.jpg', 'Free seamstress sewing fabric image', null, 'https://www.rawpixel.com/image/5921283/photo-image-public-domain-hands-person', 'seamstress sewing'],
  ['welding-service.jpg', 'Dark Night', 'Darius Anton', 'https://stocksnap.io/photo/dark-night-MO2OUO1MD5', 'welder'],
];

/** Read width/height from the first SOF marker of a baseline/progressive JPEG. */
function jpegSize(buffer) {
  let offset = 2;
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buffer[offset + 1];
    const length = buffer.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  throw new Error('no SOF marker found');
}

const manifest = SOURCES.map(([name, title, creator, sourceUrl, query]) => {
  const file = `app/assets/images/photos/${name}`;
  const buffer = readFileSync(file);
  const { width, height } = jpegSize(buffer);
  return {
    file,
    title,
    creator,
    license: 'cc0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    sourceUrl,
    width,
    height,
    bytes: statSync(file).size,
    query,
  };
}).sort((a, b) => a.file.localeCompare(b.file));

writeFileSync('docs/assets-stock.json', `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`wrote ${manifest.length} entries`);
