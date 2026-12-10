// A large generated phrase set for the English voice tiers (tools/eval-voicetier.mjs --gen, tests/foods2.test.mjs).
// Built from the whole food database: every dish name, chain items said with their chain, research mishearings,
// English and Roman-Urdu carrier phrases, amounts, and two-food sentences. Seeded, so the same set every run.
// Each phrase: { id, roman, expect: [[ids accepted for food 1], [ids for food 2]] }.
//   A dish said plainly accepts that dish, or a chain's version of it (KFC Zinger for "zinger").
//   A chain item accepts the same chain's item with that name in any country, or its generic dish.
import { DISHES, CHAIN_DISHES, CHAIN_INFO } from '../js/nutrition.js';
import { MISHEAR } from '../js/food-mishear.js';
import { NOT_FOOD } from '../js/foodtext.js';

const clean = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\(.*?\)/g, ' ').toLowerCase().replace(/[’']/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 >>> 0) / 2 ** 32); }
const EN = ['i had <x>', '<x> for lunch', 'i ate <x>', '<x>', 'had <x> for dinner'];
const UR = ['maine <x> khaya', '<x> khaya', 'aaj <x> khaya', 'ek <x>'];
const AMT = [['2 <x>', 2], ['two <x>', 2], ['half <x>', 0.5], ['ek <x>', 1], ['aadha <x>', 0.5]];
const byBase = new Map();
for (const d of CHAIN_DISHES) (byBase.get(d.generic) || byBase.set(d.generic, []).get(d.generic)).push(d.id);
// Dishes that share a spoken name ("Chicken tikka" in two families) are all right answers for that name.
const SAME = new Map();
for (const d of DISHES) { const n = clean(d.name); (SAME.get(n) || SAME.set(n, []).get(n)).push(d.id); }
// A name that only says the family once its brackets are dropped ("Biryani (Sindhi…)" said as "biryani") also accepts
// the family's usual dish: every dish whose own name or alias holds those words.
const holds = (d, x) => ` ${clean(d.name)} ${clean(d.alias)} `.includes(` ${x} `);
const genericOk = id => {
  const d = DISHES.find(o => o.id === id), x = clean(d?.name), same = SAME.get(x) || [id];
  const fam = /\(/.test(d?.name || '') ? DISHES.filter(o => holds(o, x)).map(o => o.id) : [];
  const all = [...new Set([id, ...same, ...fam])];
  return [...new Set([...all, ...all.flatMap(i => byBase.get(i) || [])])];
};
const chainOk = d => [...CHAIN_DISHES.filter(o => o.chain === d.chain && (o.generic === d.generic || o.keys.some(k => d.keys.includes(k)))).map(o => o.id), d.generic]; // same item, any country

export function generate({ seed = 7, generic = 400, chain = 353, mishear = 300, multi = 300 } = {}) {
  const r = rng(seed), pick = a => a[Math.floor(r() * a.length)], out = [];
  const say = (x, amount) => (amount ? pick(AMT)[0] : pick(r() < 0.5 ? EN : UR)).replace('<x>', x);
  // Dishes said by name (a sample when asked for fewer than all).
  const dishes = [...DISHES].sort(() => r() - 0.5).slice(0, generic);
  const one = [];
  for (const d of dishes) { const x = clean(d.name); if (x.split(' ').length > 5) continue; one.push({ x, ok: genericOk(d.id), kind: 'dish' }); }
  // Chain items with their chain: "kfc zinger", "zinger from kfc".
  for (const d of [...CHAIN_DISHES].sort(() => r() - 0.5).slice(0, chain)) {
    const c = (CHAIN_INFO[d.chain]?.say || [])[0], k = d.keys[0];
    if (!c || !k) continue;
    one.push({ x: r() < 0.7 ? `${c} ${k}` : `${k} from ${c}`, ok: chainOk(d), kind: 'chain' });
  }
  // Misheard: the research's mishearings, as the phone writes them.
  for (const [h, id] of Object.entries(MISHEAR).sort(() => r() - 0.5).slice(0, mishear)) if (!id.includes(':') && !h.split(' ').some(w => NOT_FOOD.has(w))) one.push({ x: h, ok: genericOk(id), kind: 'mishear' }); // words the reader drops ("sugar") are a known gap
  one.forEach((o, i) => out.push({ id: `${o.kind}${i}`, kind: o.kind, roman: say(o.x, i % 4 === 0), expect: [o.ok] }));
  // Two foods in one sentence.
  for (let i = 0; i < multi; i++) {
    const a = pick(one), b = pick(one);
    if (a === b) continue;
    out.push({ id: `multi${i}`, kind: 'multi', roman: `${say(a.x, i % 3 === 0)} ${pick(['and', 'aur', 'with'])} ${b.x}`, expect: [a.ok, b.ok] });
  }
  return out;
}
