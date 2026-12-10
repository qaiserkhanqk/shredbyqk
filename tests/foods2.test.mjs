// City street food and restaurant chains (pk-foods PK-STREET + CHAINS research, 2026-12-10), and voice over the whole
// food database. Run: node tests/foods2.test.mjs
import * as N from '../js/nutrition.js';
import { CHAINS, CHAIN_ITEMS } from '../js/food-chains.js';
import { MISHEAR, AMBIGUOUS } from '../js/food-mishear.js';
import { tierText, loadMishears } from '../js/voicetier.js';
import { buildVocab, MAX_PHRASES, MAX_HINTS } from '../js/voicevocab.js';
import { generate } from '../tools/voice-gen-phrases.mjs';
import { genScore } from '../tools/eval-voicetier.mjs';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };

const STREET = ['papri_chaat', 'dahi_puri', 'bhel_puri', 'dahi_phulki', 'daal_kachori_aloo_tarkari', 'fruit_cream_chaat', 'makai_chanay', 'khattay_aloo', 'fish_katakat', 'daal_bun_kebab', 'chicken_bun_kebab', 'aloo_bun_kebab', 'kaleji_bun_kebab', 'hunter_beef_bun', 'seekh_kebab_roll', 'malai_boti_roll', 'malai_garlic_roll', 'kabab_paratha', 'arabian_paratha', 'dhaga_kebab', 'bhaiyya_kebab', 'kali_mirch_karahi', 'tawa_fish', 'baam_fish_fry', 'anda_chanay', 'anda_paratha_chola', 'khashkhash_naan', 'doli_roti', 'pulao_kebab', 'jaljeera', 'falsa_sharbat', 'tukh_malanga_sharbat', 'moong_daal_halwa', 'bengali_rasgulla', 'kaddu_halwa', 'akhrot_gur_patti', 'patti_samosa', 'mirchi_pakora', 'palak_pakora'];

// ---------- dishes ----------
check(`all ${STREET.length} street dishes are in the food list`, STREET.every(id => N.DISH[id]), STREET.filter(id => !N.DISH[id]).join(', '));
const ids = [...N.DISHES.map(d => d.id), ...N.CHAIN_DISHES.map(d => d.id)];
check('no duplicate ids across dishes and chain items', new Set(ids).size === ids.length, ids.filter((id, i) => ids.indexOf(id) !== i).join(', '));
check('chicken crispy roll is merged into the zinger paratha roll, not a second dish',
  !N.DISH.chicken_crispy_roll && / crispy roll /.test(` ${N.DISH.zinger_paratha_roll.alias} `));
const low = ['dahi_puri', 'doli_roti', 'tukh_malanga_sharbat', 'moong_daal_halwa', 'bengali_rasgulla'];
check('thin-source dishes carry conf: low', low.every(id => N.DISH[id].conf === 'low') && STREET.filter(id => N.DISH[id].conf === 'low').length === low.length);
const badK = [];
for (const id of STREET) for (const style of ['home', 'restaurant', 'shaadi']) { const k = N.estimateDish(N.DISH[id], { style }).kcal; if (!(k >= 15 && k <= 1600)) badK.push(`${id} ${style} ${Math.round(k)}`); }
check('street dishes: 15-1600 kcal a serving', !badK.length, badK.join('; '));
const unfound = STREET.filter(id => !N.search(N.DISH[id].name.replace(/\(.*?\)/g, ''), 3).some(h => h.ref.id === id));
check('every street dish is found by its name (top 3)', !unfound.length, unfound.join(', '));
check('alias sets reached existing dishes (anda bun kabab, nursery bun kabab)', N.search('nursery bun kabab', 3).some(h => h.ref.id === 'bun_kebab'));

// ---------- chain items ----------
check(`${CHAIN_ITEMS.length} chain items, all made into dishes`, CHAIN_ITEMS.length === 353 && N.CHAIN_DISHES.length === 353);
const BASES = new Set(['official', 'official_abroad', 'third_party', 'estimate']);
check('every chain item has a basis and a source', N.CHAIN_DISHES.every(d => BASES.has(d.basis) && d.src), N.CHAIN_DISHES.filter(d => !BASES.has(d.basis) || !d.src).map(d => d.id).join(', '));
check('every chain item links to a generic dish', N.CHAIN_DISHES.every(d => N.DISH[d.generic] && !N.DISH[d.generic].chain));
const badC = N.CHAIN_DISHES.filter(d => { const f = d.fixed; return !(f.kcal >= 30 && f.kcal <= 4500) || [f.protein, f.carbs, f.fat].some(v => !(v >= 0)) || Math.abs(f.protein * 4 + f.carbs * 4 + f.fat * 9 - f.kcal) > Math.max(60, f.kcal * 0.3); });
check('chain items: 30-4500 kcal, macros present and roughly add up to the calories', !badC.length, badC.map(d => `${d.id} ${Math.round(d.fixed.kcal)}`).join('; '));
const scaled = N.CHAIN_DISHES.filter(d => d.scaled);
check('calories-only items are filled from the generic dish and marked scaled', scaled.length > 0 && scaled.every(d => d.fixed.protein > 0 || d.fixed.kcal < 150) && N.basisHint(scaled[0]).includes('estimated') || N.basisHint(scaled[0]).includes('generic'));
const pop = N.DISH.popeyes_ae_signature_breast;
check('Popeyes breast: the unverified 620 kcal is not used (generic fried chicken scaled, said so)', pop && Math.round(pop.fixed.kcal) !== 620 && pop.scaled === 'all' && /unverified/.test(pop.note));
check('the hint says whose numbers they are', N.basisHint(N.DISH.the_halal_guys_us_chicken_platter_regular).startsWith('official values') && N.basisHint(N.DISH.mcdonald_s_ae_big_mac).startsWith('published values'));
check('a chain item\'s estimate has a range and parts from its generic dish', (() => { const e = N.estimate({ t: 'dish', id: 'kfc_ae_zinger' }); return e.low < e.kcal && e.high > e.kcal && N.ingredientsOf({ t: 'dish', id: 'kfc_ae_zinger' }).length > 0; })());
check('chain items are searchable by chain and item', N.search('kfc zinger', 5).some(h => h.ref.id.startsWith('kfc_')) && N.search('nandos butterfly', 5).some(h => h.ref.id === 'nandos_gb_butterfly_chicken'));
check('every chain has a name to say or is listed as unsafe to say alone', CHAINS.every(c => Array.isArray(c.say)));

// ---------- country first ----------
N.setHomeCountry('ae');
check('UAE: "zinger" search puts KFC Zinger (UAE) first', N.search('zinger', 3)[0].ref.id === 'kfc_ae_zinger');
N.setHomeCountry('pk');
check('Pakistan: "zinger" search puts KFC Zinger (Pakistan) first', N.search('zinger', 3)[0].ref.id.startsWith('kfc_pk_zinger'));
check('Pakistan: "big mac" search puts the Pakistan Big Mac above the UAE one', (() => { const r = N.search('big mac', 6).map(h => h.ref.id); return r.indexOf('mcdonalds_pk_big_mac') < r.indexOf('mcdonald_s_ae_big_mac'); })());
N.setHomeCountry(null);
check('no country: the generic dishes first, every version listed after', (() => { const r = N.search('zinger', 10).map(h => h.ref.id); return !r[0].includes('kfc') && r.includes('kfc_ae_zinger') && r.includes('kfc_pk_zinger'); })());
check('chain versions in Did-you-mean', N.chainVersions('zinger', { cc: 'PK' })[0].country === 'PK' && N.chainVersions('zinger', { cc: null }).length >= 2);

// ---------- voice ----------
await loadMishears();
const said = (t, cc) => { N.setHomeCountry(cc); const r = tierText(t); N.setHomeCountry(null); return r; };
const sureIds = r => r.sure.map(i => i.ref.id);
check('UAE: "kfc zinger" is SURE KFC Zinger (UAE)', sureIds(said('kfc zinger', 'ae')).join() === 'kfc_ae_zinger');
check('no country: "kfc zinger" asks between the versions', said('kfc zinger', null).unsure[0]?.choices.map(c => c.ref.id).includes('kfc_pk_zinger'));
check('"zinger" alone never decides a chain (asks, home version first)', !said('zinger', 'ae').sure.length && said('zinger', 'ae').unsure[0].choices[0].ref.id === 'kfc_ae_zinger');
check('"2 zinger burgers" → 2 servings', said('2 zinger burgers', null).sure[0]?.opts.servings === 2);
check('"ek mighty zinger aur fries" → two foods', sureIds(said('ek mighty zinger aur fries', null)).join() === 'mighty_zinger,fries');
check('"half chicken over rice" → half a serving', (() => { const s = said('half chicken over rice', null).sure[0]; return s?.ref.id === 'chicken_over_rice' && s.opts.servings === 0.5; })());
check('"zinger from kfc" in Pakistan → KFC Zinger (Pakistan)', sureIds(said('zinger from kfc', 'pk'))[0]?.startsWith('kfc_pk_zinger'));
check('misheard chain name: "hollow guys chicken platter" offers The Halal Guys', said('hollow guys chicken platter', null).unsure[0]?.choices.some(c => c.ref.id.startsWith('the_halal_guys')));
check('"ginger" asks about zinger, never decides', AMBIGUOUS.some(a => a.heard === 'ginger') && !MISHEAR.ginger);
check('every MISHEAR value is a dish or an ingredient', Object.values(MISHEAR).every(v => N.DISH[v] || v.startsWith('ing:')));
check('AMBIGUOUS: at least two candidates, never also decided', AMBIGUOUS.every(a => a.candidates.length >= 2 && !MISHEAR[a.heard]));

// iOS vocabulary: the whole database, within the limits.
const v = buildVocab();
check(`vocabulary: chain items in, phrases <= ${MAX_PHRASES}, hints <= ${MAX_HINTS}`, v.phrases.length <= MAX_PHRASES && v.hints.length <= MAX_HINTS && v.phrases.some(p => p.text === 'kfc zinger') && v.phrases.some(p => p.text === 'papri chaat'));

// Regression: a generated set (smaller than tools/eval-voicetier.mjs --gen) holds SURE-but-wrong at 0.
const rows = generate({ seed: 11, generic: 70, chain: 90, mishear: 50, multi: 40 });
for (const cc of [null, 'AE', 'PK']) {
  const t = await genScore(rows, { cc });
  check(`generated voice set (${cc || 'no country'}): SURE-but-wrong 0, sure >= 60%, one tap >= 85%`,
    t.wrong === 0 && t.sure / t.of >= 0.6 && t.tap / t.of >= 0.85, `wrong ${t.wrong} sure ${(100 * t.sure / t.of).toFixed(1)}% tap ${(100 * t.tap / t.of).toFixed(1)}% ${t.list.slice(0, 4).join(' | ')}`);
}

console.log(fails ? `\n${fails} failed` : '\nall passed');
process.exit(fails ? 1 : 0);
