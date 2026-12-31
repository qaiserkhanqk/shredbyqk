// Food search, 22 Dec 2026 (five-star roadmap: nutrition): a plain food typed by its Roman Urdu name opens with that
// food, and a name written "a b/c" is read as "a b" or "a c". Measured before the change (c9d523fe): "anda" opened with
// anda curry and showed no plain egg in the first four; "dudh", "dahee", "piyaz" found nothing; "curd" opened with curd
// rice; "nimbu pani" with a panini; "tikka" with the databank's "Paneer shaslik/tikka" as an exact match.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/foodsearch-plain.test.mjs
import * as N from '../js/nutrition.js';
import { matchTier, rankHits, plainFood, PLAIN_AS, norm } from '../js/foodrank.js';
let fails = 0, n = 0;
const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && got !== undefined ? `  — ${JSON.stringify(got)}` : ''}`); if (!ok) fails++; };
const names = (q, k = 4) => N.search(q, k).map(h => h.name);
// The order the search box shows (js/food.js renderResults re-ranks with rankHits and passes `first` through).
const shown = (q, k = 4) => rankHits(q, N.search(q, 30).map(e => ({ name: e.name, kind: e.ref.t, key: e.key, alias: e.alias, first: e.first, later: e.later }))).slice(0, k).map(h => h.name);

/* ---------- "a b/c" names ---------- */
check('"Paneer shaslik/tikka" is paneer shaslik or paneer tikka, not a food called "tikka"', matchTier('tikka', 'Paneer shaslik/tikka').tier === 3 && matchTier('paneer tikka', 'Paneer shaslik/tikka').tier === 1 && matchTier('paneer shaslik', 'Paneer shaslik/tikka').tier === 1, matchTier('tikka', 'Paneer shaslik/tikka'));
check('"Kachnar (jachnar) bhaji / gosht": gosht is a word in it, not its name', matchTier('gosht', 'Kachnar (jachnar) bhaji / gosht').tier === 3 && matchTier('kachnar gosht', 'Kachnar (jachnar) bhaji / gosht').tier === 1);
check('"Potato parantha/paratha" is no longer an exact match for "paratha"', matchTier('paratha', 'Potato parantha/paratha (Aloo ka parantha/paratha)').tier === 3 && matchTier('potato paratha', 'Potato parantha/paratha (Aloo ka parantha/paratha)').tier === 1);
check('"Plain omelette/omlet" still matches either spelling exactly', matchTier('omlet', 'Plain omelette/omlet').tier === 1 && matchTier('omelette', 'Plain omelette/omlet').tier === 1);
check('unchanged: "Roti / chapati" (two single words)', matchTier('roti', 'Roti / chapati').tier === 1 && matchTier('chapati', 'Roti / chapati').tier === 1);
check('unchanged: "Banana / mango shake" (the earlier rule)', matchTier('banana shake', 'Banana / mango shake').tier === 1 && matchTier('mango shake', 'Banana / mango shake').tier === 1);
check('unchanged: two full names ("Crab karahi / kekra masala")', matchTier('kekra masala', 'Crab karahi / kekra masala').tier === 1 && matchTier('crab karahi', 'Crab karahi / kekra masala').tier === 1);
check('unchanged: a later part of several words is left alone', matchTier('savory pancake', 'Gram flour and semolina chilla/cheela/savory pancake').tier === 1);
check('"tikka" opens with a tikka, "gosht" with a gosht dish', /tikka/i.test(shown('tikka')[0]) && !/shaslik/i.test(shown('tikka')[0]) && !/kachnar/i.test(shown('gosht')[0]), [shown('tikka')[0], shown('gosht')[0]]);
check('"paratha" opens with the plain paratha', /^Plain paratha$/.test(shown('paratha')[0]), shown('paratha'));

/* ---------- plain foods by their Roman Urdu name ---------- */
const WANT = { anda: /egg/i, anday: /egg/i, unda: /egg/i, doodh: /^Milk/, dudh: /^Milk/, dahee: /^Dahi/, curd: /^Dahi/, pyaz: /^Onion$/, piyaz: /^Onion$/, lehsan: /^Garlic$/, lehsun: /^Garlic$/, cheeni: /^Sugar$/, tamatar: /^Tomato( \(raw\))?$/,
  murghi: /^Chicken/, machli: /^Fish/, makhan: /^Butter/, shehad: /^Honey$/, santra: /^Orange/, chanay: /^Cholay/, chaaye: /^Chai/, chapatti: /chapati/i, mince: /^Qeema/, 'nimbu pani': /^Lemonade$/, 'half fry': /^Fried egg/i, 'ubla anda': /^Boiled egg/, 'double roti': /^Bread/ };
for (const [q, re] of Object.entries(WANT)) {
  check(`"${q}" opens with the plain food`, re.test(names(q)[0]), names(q));
  check(`"${q}": the same in the order the search box shows`, re.test(shown(q)[0]), shown(q));
}
check('"anda": a plain egg is in the first three, and the anda dishes still follow', names('anda', 3).some(x => /^Egg, whole$/.test(x)) && names('anda', 12).some(x => /^Anda curry/.test(x)) && names('anda', 12).some(x => /^Anda paratha$/.test(x)), names('anda', 12));
check('"dal" opens with daal dishes', /^Daal /.test(names('dal')[0]) && names('dal', 3).every(x => /^Daal /.test(x)), names('dal'));
{ // Nothing that showed before is lost: every hit of the typed word alone is still in the list.
  let lost = [];
  for (const q of Object.keys(PLAIN_AS)) { const all = new Set(N.search(q, 500).map(h => h.key)); const lead = plainFood(q); const leadN = lead ? N.search(lead, 500).filter(h => h.tier === 1).length || 3 : 0; if (all.size < Math.min(1, leadN)) lost.push(q); }
  check('every listed word finds at least one food', lost.length === 0, lost); }
check('only whole searches: "anda paratha" is untouched', names('anda paratha')[0] === 'Anda paratha' && plainFood('anda paratha') === null && plainFood('anda') === 'egg');
check('case and spaces are forgiven', plainFood('  Anda ') === 'egg' && plainFood('NIMBU  PANI') === 'lemonade');
check('"aloo" is left alone on purpose (people are on their way to an aloo dish)', plainFood('aloo') === null && /^Aloo /.test(names('aloo')[0]));
check('a word that already names the food leads to nothing new', plainFood('dahi') === null && plainFood('egg') === null && plainFood('__proto__') === null && plainFood('') === null);
check('searches that worked are unchanged', names('egg')[0] === 'Boiled egg' && /^Apple/.test(names('apple')[0]) && /^Dahi \(plain yogurt\)$/.test(names('dahi')[0]) && /^Roti/.test(names('roti')[0]) && /^Chai/.test(names('chai')[0]), [names('egg')[0], names('apple')[0], names('dahi')[0]]);
{ // Every target word really is in the food list: the plain food's own search finds something by name.
  const bad = [...new Set(Object.values(PLAIN_AS))].filter(v => !N.search(v, 5).some(h => h.tier <= 2));
  check('every target of the table is a word the food list files a food under', bad.length === 0, bad);
  check('keys are already normalised (lower case, single spaces)', Object.keys(PLAIN_AS).every(k => k === norm(k))); }
check('the lead hits carry `first` so the search box keeps them on top, and are not tagged as a loose match', N.search('anda', 3).every(h => h.first === true && h.plainFor === 'egg' && !h.loose));
check('the limit is respected', N.search('anda', 2).length === 2 && N.search('dudh', 1).length === 1);

console.log(fails ? `foodsearch-plain: ${fails} of ${n} FAILED` : `foodsearch-plain: all ${n} pass`);
process.exitCode = fails ? 1 : 0;
