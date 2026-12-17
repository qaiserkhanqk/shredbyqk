// "I ate this from that place": the place decides the portion, the oil and (for chains) the official numbers.
import { parseMeal } from '../js/foodtext.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`); if (!ok) fails++; };
const show = r => JSON.stringify(r.items.map(i => [i.name, i.opts.servings, i.opts.style, !!i.official]));
const cases = [
  ['big mac from mcdonalds', r => r.items[0].name === "McDonald's · Big Mac" && r.items[0].official, 'a chain item uses its official values'],
  ['kfc ka mighty zinger aur fries', r => r.items.length === 2 && r.items.every(i => i.name.startsWith('KFC · ')), 'Urdu "ka": both items come from KFC'],
  ['nagina se anda shami burger khaya', r => r.items[0].name === 'Nagina Burger Point · Anda shami burger', 'Urdu "se" with a local place'],
  ['ravi restaurant se chicken karahi aur 2 naan', r => r.items.length === 2 && r.items.every(i => i.name.startsWith('Ravi Restaurant · ')) && r.items[1].opts.servings === 2, 'every dish in the sentence is from that place'],
  ['burger from nagina', r => r.items[0].name === 'Nagina Burger Point · Anda shami burger', 'a generic "burger" becomes the place\'s burger'],
  ['zinger burger from burger hub', r => r.items[0].ref.id === 'zinger_burger' && r.items[0].opts.style === 'restaurant' && r.items[0].name.startsWith('Burger Hub · '), 'a specific dish the place doesn\'t list: restaurant-style, keeps the place'],
  ['ate a beef burger at johnny rockets', r => r.items[0].ref.id === 'beef_burger' && r.items[0].opts.style === 'restaurant' && r.place === 'Johnny Rockets', 'a place not in the database: restaurant-style, name kept'],
  ['chicken karahi from some dhaba', r => r.items[0].opts.style === 'shaadi', 'a dhaba means the oilier style'],
  ['karahi at home', r => r.items[0].opts.style === 'home', '"at home" means home cooking'],
  ['ghar ka daal chawal', r => r.items.length === 2 && r.items.every(i => i.opts.style === 'home'), '"ghar ka" means home cooking'],
  ['aloo ka paratha aur chai', r => r.items[0].ref.id === 'aloo_paratha' && !r.place, '"aloo ka paratha" is not a place'],
  ['do roti aur karahi', r => r.items.length === 2 && !r.place, 'no place said: unchanged'],
  ['ek plate chicken mandi aur karak chai from bait al mandi', r => r.items[0].name.startsWith('Bait Al Mandi · '), 'UAE place'],
  // 2026-12-05 (QK: "connect spoken meals with the directory")
  ['KFC zinger aur fries', r => r.items.length === 2 && r.items.every(i => i.name.startsWith('KFC · ')) && r.items[1].name === 'KFC · Fries (regular)', 'a chain named with no "from" or "se"'],
  ['large fries aur zinger KFC', r => r.items[0].name === 'KFC · Fries (large)', 'the chain at the end, and the size said picks that size'],
  ['ek big mac aur medium fries from McDonalds', r => r.items[1].name === "McDonald's · Fries (medium)" && r.items[1].official, '"medium fries" is the medium size, with its official values'],
  ['krunch burger from KFC', r => r.items[0].name === 'KFC · Krunch Burger', 'the item the words name (Krunch), not the first burger (Zinger)'],
  ['2 hot shots from KFC', r => r.items[0].name === 'KFC · Hot Shots (bite-size chicken)' && r.items[0].opts.servings === 2, 'a menu-only name ("hot shots") is that item, not an espresso shot'],
  ['subway se 6 inch chicken tikka sub', r => r.items.length === 1 && r.items[0].name === 'Subway · Chicken Tikka 6-inch' && r.items[0].opts.servings === (r.items[0].opts.menuBase || 1) && !r.unknown.length, '"6 inch" is one 6-inch sub, not six'],
  ['ek footlong chicken tikka from subway', r => r.items[0].name === 'Subway · Chicken Tikka Footlong', '"footlong" picks the footlong'],
  ['smash burger aur fries', r => !r.items.some(i => i.name.includes(' · ')), 'a food word is never read as a chain'],
];
for (const [t, ok, what] of cases) { const r = parseMeal(t); check(`${what}: "${t}"`, !!ok(r), show(r)); }
console.log(fails ? `\n${fails} failed` : '\nall place-meal checks pass');
process.exit(fails ? 1 : 0);
