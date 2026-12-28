// Adds the city street-food research's mishearings to js/food-mishear.js (pk-foods PK-STREET, 10 Dec 2026).
// Run: node tools/add-food-mishear.mjs <path to PK-STREET.json>
// Rules (so a mishearing never logs the wrong food):
//   - a phrase not already known, with no other food word in it → MISHEAR (heard → dish id)
//   - one plain English word ("dairy"), a phrase already mapped to another dish, or a phrase holding another dish's
//     name ("dairy puri": puri is a dish) → AMBIGUOUS with every candidate, so the app asks
//   - sound-alike English words of a new dish's own name (same sound key as js/foodvoicematch.js) → AMBIGUOUS
// Chain-item mishearings stay in js/food-chains.js (js/voicechain.js reads them, by chain and country).
import fs from 'node:fs';
import { MISHEAR, AMBIGUOUS } from '../js/food-mishear.js';
import { DISH, DISHES, search } from '../js/nutrition.js';
import { key as soundKey } from '../js/foodvoicematch.js';

const file = process.argv[2];
if (!file) { console.error('usage: node tools/add-food-mishear.mjs <PK-STREET.json>'); process.exit(1); }
const S = JSON.parse(fs.readFileSync(file, 'utf8'));
const MERGED = { chicken_crispy_roll: 'zinger_paratha_roll' };
const norm = s => String(s).toLowerCase().replace(/[’']/g, '').replace(/[^a-z]+/g, ' ').trim();
const DICT = new Set(fs.readFileSync('/usr/share/dict/words', 'utf8').split('\n').map(w => w.toLowerCase()));
const FOODWORD = new Map(); // a word that is a dish's whole name or its first alias word → that dish
for (const d of DISHES) for (const w of norm(d.name.replace(/\(.*?\)/g, ' ')).split(' ')) if (w.length > 3 && !FOODWORD.has(w)) FOODWORD.set(w, d.id);
const map = { ...MISHEAR }, amb = new Map(AMBIGUOUS.map(a => [a.heard, [...a.candidates]]));
const ambAdd = (h, ids) => { const c = [...new Set([...(amb.get(h) || []), ...ids])].filter(i => i.includes(':') || DISH[i]); if (c.length >= 2) { amb.set(h, c); delete map[h]; return true; } return false; };
const added = { mishear: 0, ambiguous: 0, skipped: [] };
const otherDish = (h, id) => { for (const w of h.split(' ')) { const o = FOODWORD.get(w); if (o && o !== id) return o; } const hit = (search(h, 3) || []).find(x => x.ref.t === 'dish' && x.ref.id !== id && x.tier <= 2); return hit?.ref.id || null; };
const pairs = [
  ...S.new_dishes.flatMap(d => d.mishearings.map(h => [h, MERGED[d.id] || d.id])),
  ...S.aliases_for_existing.flatMap(a => (a.mishearings || []).map(h => [h, a.existing_id])),
  ['ginger burger', 'zinger_burger'], ['ginger roll', 'zinger_paratha_roll'],
];
for (const [raw, id] of pairs) {
  const h = norm(raw); if (!h || !DISH[id]) { added.skipped.push(raw); continue; }
  if (map[h] === id || amb.get(h)?.includes(id)) continue;
  if (map[h] && map[h] !== id) { if (ambAdd(h, [map[h], id])) added.ambiguous++; continue; }
  const words = h.split(' '), other = otherDish(h, id);
  if (other) { if (ambAdd(h, [id, other])) added.ambiguous++; else added.skipped.push(raw); continue; }
  if (words.length === 1 && DICT.has(h)) { added.skipped.push(raw); continue; } // a plain English word with nothing to ask between
  map[h] = id; added.mishear++;
}
// "zinger" is often heard as "ginger" (no ginger dish in the app): ask between the zinger foods.
if (ambAdd('ginger', ['zinger_burger', 'zinger_paratha_roll', 'mighty_zinger'])) added.ambiguous++;
// Sound-alike English words of each new dish's own name word ("phulki" ~ "fluky"): suggest, never decide.
const NEW = S.new_dishes.map(d => MERGED[d.id] || d.id).filter(id => DISH[id]);
const byKey = new Map();
for (const w of DICT) if (/^[a-z]{4,}$/.test(w)) { const k = soundKey(w); (byKey.get(k) || byKey.set(k, []).get(k)).push(w); }
let neighbours = 0;
for (const id of NEW) for (const w of norm(DISH[id].name.replace(/\(.*?\)/g, ' ')).split(' ')) {
  if (w.length < 5 || DICT.has(w) || FOODWORD.get(w) !== id) continue;
  for (const e of (byKey.get(soundKey(w)) || []).filter(e => Math.abs(e.length - w.length) <= 2 && e !== w)) {
    if (map[e] || FOODWORD.has(e)) continue;
    const other = otherDish(e, id);
    if (other && ambAdd(e, [id, other])) neighbours++;
  }
}
const keys = Object.keys(map).sort();
const head = fs.readFileSync(new URL('../js/food-mishear.js', import.meta.url), 'utf8').split('\nexport const MISHEAR')[0]
  .replace(/\/\/ Generated from .*\n?$/, '');
const out = `${head}// Generated from docs/research/pk-regional-foods-2026-12-10.md inputs, plus the city street-food research
// (tools/add-food-mishear.mjs, PK-STREET 2026-12-10); ${keys.length} entries, ${amb.size} ambiguous.
export const MISHEAR = Object.freeze({
${keys.map(k => `  ${JSON.stringify(k)}: ${JSON.stringify(map[k])}`).join(',\n')}
});

export const AMBIGUOUS = Object.freeze(${JSON.stringify([...amb].sort((a, b) => a[0].localeCompare(b[0])).map(([heard, candidates]) => ({ heard, candidates })))}.map(Object.freeze));
`;
fs.writeFileSync(new URL('../js/food-mishear.js', import.meta.url), out);
console.log(`MISHEAR ${keys.length} (+${added.mishear}), AMBIGUOUS ${amb.size} (+${added.ambiguous} research, +${neighbours} sound-alikes); skipped ${added.skipped.length}:`, added.skipped.join(', '));
