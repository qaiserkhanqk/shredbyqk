// "You lifted 2 camels today." Real objects with published weights, for the workout-complete screen, the weekly
// report and the share card. Pure data and pure functions (no browser APIs), tested in tests/lift-compare.test.mjs.
//
// Honesty rules (QK, 2026-12-04: comparisons must be engaging AND true):
//  - Every object has a source. Where sources give a range, we use the HEAVY end, so the count can only
//    understate what was lifted, never overstate it.
//  - Counts are rounded DOWN (to the half below 10, to the whole number from 10 up), so "3 camels" always means
//    at least 3 × the object's weight was lifted.
//  - No fractions of landmarks ("1/1000th of the Burj Khalifa"): an object is only used once you have lifted at
//    least one whole one, and only up to 99 of them, so the number stays easy to picture.
//  - Mostly UAE and Pakistan things (region 'ae' / 'pk'), because that is who trains with QK.

export const OBJECTS = [
  { id: 'atta', kg: 20, one: 'a 20 kg sack of atta', many: '20 kg sacks of atta', region: 'pk', emoji: '🌾',
    source: 'Sold by weight: the 20 kg bag is a standard atta pack size in Pakistan.' },
  { id: 'cd70', kg: 90, one: 'a Honda CD 70', many: 'Honda CD 70s', region: 'pk', emoji: '🏍️',
    source: 'Atlas Honda CD 70: 82 kg dry (atlashonda.com.pk spec sheet) plus an 8.5 L tank of petrol, rounded up to 90 kg.' },
  { id: 'whaleHeart', kg: 200, one: "a blue whale's heart", many: "blue whale hearts", region: 'world', emoji: '🐋',
    source: 'Royal Ontario Museum: the preserved blue whale heart weighed about 180 kg; some reports give up to 200 kg. 200 kg used.' },
  { id: 'piano', kg: 500, one: 'a Steinway concert grand piano', many: 'Steinway concert grand pianos', region: 'world', emoji: '🎹',
    source: 'Steinway Model D-274: 480 kg net (Steinway dealer specs); Steinway Europe lists 500 kg. 500 kg used.' },
  { id: 'camel', kg: 600, one: 'a fully grown camel', many: 'fully grown camels', region: 'ae', emoji: '🐪',
    source: 'Adult dromedary camels weigh about 300–600 kg (San Diego Zoo Wildlife Alliance fact sheet). 600 kg used.' },
  { id: 'mehran', kg: 660, one: 'a Suzuki Mehran', many: 'Suzuki Mehrans', region: 'pk', emoji: '🚗',
    source: 'Suzuki Mehran kerb weight 650 kg (PakWheels, VX) to 660 kg (Wikipedia). 660 kg used.' },
  { id: 'f1', kg: 800, one: 'a Formula 1 car, driver included', many: 'Formula 1 cars, drivers included', region: 'ae', emoji: '🏎️',
    source: 'FIA minimum mass with driver: 800 kg in 2025, 768 kg from 2026. The heavier 800 kg used. (Abu Dhabi hosts the season finale.)' },
  { id: 'patrol', kg: 2830, one: 'a Nissan Patrol', many: 'Nissan Patrols', region: 'ae', emoji: '🚙',
    source: 'Nissan Patrol Y62 kerb weight 2,642–2,830 kg depending on version (auto-data.net, automoli.com). 2,830 kg used.' },
  { id: 'elephant', kg: 6900, one: 'a bull African elephant', many: 'bull African elephants', region: 'world', emoji: '🐘',
    source: 'Adult male African bush elephants weigh about 5,200–6,900 kg (Britannica gives up to 6,100 kg). 6,900 kg used.' },
  { id: 'bigBen', kg: 13700, one: "Big Ben's Great Bell", many: "of Big Ben's Great Bell", region: 'world', emoji: '🔔',
    source: 'UK Parliament: the Great Bell (Big Ben) weighs 13.7 tonnes.' },
  { id: 'blueWhale', kg: 181000, one: 'a blue whale', many: 'blue whales', region: 'world', emoji: '🐳',
    source: 'NOAA Fisheries: Antarctic blue whales weigh more than 330,000 lb (150 t); the US National Park Service gives up to 400,000 lb (181 t). 181 t used.' },
  { id: 'aquarium', kg: 245614, one: "the Dubai Aquarium's giant viewing panel", many: "of the Dubai Aquarium's giant viewing panel", region: 'ae', emoji: '🐠',
    source: 'Guinness World Records (2008): the Dubai Aquarium acrylic panel in The Dubai Mall weighs 245,614 kg.' },
  { id: 'a380', kg: 285000, one: 'an empty Emirates A380', many: 'empty Emirates A380s', region: 'ae', emoji: '✈️',
    source: 'Airbus A380-800 operating empty weight about 276–277 t (Flight International); one source gives 285 t. 285 t used.' },
];
// "3 of Big Ben's Great Bell" reads wrong; these use "N × the thing" instead of a plural.
const TIMES = new Set(['bigBen', 'aquarium']);

/** How many whole (or half, below 10) objects fit in kg, rounded DOWN. 0 when not even one. */
export function countOf(kg, obj) {
  const n = kg / obj.kg;
  if (!(n >= 1)) return 0;
  return n < 10 ? Math.floor(n * 2) / 2 : Math.floor(n);
}
export const MAX_COUNT = 99;

/** The words for count × object. */
export function phrase(count, obj) {
  if (count === 1) return obj.one;
  if (TIMES.has(obj.id)) return `${count} × ${obj.one}`;
  return `${count} ${obj.many}`;
}

/** Every object that fits kg honestly (at least one, at most 99). */
export function candidates(kg) {
  return OBJECTS.map(o => ({ obj: o, count: countOf(kg, o) })).filter(c => c.count >= 1 && c.count <= MAX_COUNT);
}

function result(c) { return { id: c.obj.id, thing: c.obj, count: c.count, kg: c.obj.kg, emoji: c.obj.emoji, text: phrase(c.count, c.obj) }; }

/** The biggest object they lifted at least once (the old "equivalent"). */
export function biggest(kg) {
  const c = candidates(kg); return c.length ? result(c[c.length - 1]) : null;
}

/**
 * A comparison that changes from workout to workout. seed: any integer (the workout number works);
 * recent: ids shown lately (skipped when anything else fits); avoid: ids to skip outright (e.g. today's, for the
 * month line). UAE and Pakistan objects get twice the weight in the draw. Deterministic for the same inputs.
 */
export function pick(kg, { seed = 0, recent = [], avoid = [] } = {}) {
  let c = candidates(kg).filter(x => !avoid.includes(x.obj.id));
  if (!c.length) return null;
  const fresh = c.filter(x => !recent.includes(x.obj.id));
  if (fresh.length) c = fresh;
  const bag = c.flatMap(x => (x.obj.region === 'world' ? [x] : [x, x]));
  const i = ((Math.imul(seed + 1, 2654435761) >>> 0) % bag.length);
  return result(bag[i]);
}

/** Remember what was shown so the next workout picks something else. Keeps the last 5 ids. */
export function remember(recent = [], id) { return [...recent.filter(x => x !== id), id].slice(-5); }
