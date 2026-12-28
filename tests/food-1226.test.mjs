// Pakistani food data round of 26 Dec 2026: corrected figures, new dishes, who owns each spoken name, food groups, allergy and diet tags.
// Run: node tests/food-1226.test.mjs
import * as N from '../js/nutrition.js';
import { parseMeal } from '../js/foodtext.js';
import { dayStats } from '../js/weekly.js';
import { tagsOfRef, tagsOfIngredients, refAllowed, AVOID } from '../js/dietplan.js';
import { allergiesIn } from '../js/dietvoice.js';
import { nonHalal, wordIn, reviewed } from '../js/halal.js';
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !detail ? '' : '  — ' + JSON.stringify(detail)}`); if (!ok) fails++; };
const ref = id => ({ t: 'dish', id }), tags = id => tagsOfRef(ref(id)) || [];
const said = q => { const r = parseMeal(q); return r.items.map(i => i.ref.id).join('+') + (r.unknown.length ? ' ?' + r.unknown.join('|') : ''); };

/* ---------- 1. corrected figures ---------- */
// kcal and protein per 100 g cooked, home style, and the main source: COFID = McCance and Widdowson CoFID (UK),
// PFCT = Food Composition Table for Pakistan, KHAN = Khan 2019 doi 10.23751/pn.v21i2.6928; the others are named on the dish's line.
const REF = {
  mooli_paratha: [171, 5.9, 'COFID'],
  peshawari_naan: [251, 7.6, 'COFID'],
  guava: [50, 0.9, 'PFCT'],
  qurut: [265, 31.6, 'BISH'],
  bhuna_gosht: [260, 21.4, 'MILI'],
  daal_chana: [229, 7.9, 'KHAN'],
  makki_roti: [203, 5.4, 'PFCT'],
  anda_curry: [169, 10, 'MONDOL'],
  mutton_karahi: [242, null, 'KHAN'],
  bhutta: [105, 3.4, 'BISH'],
  paratha: [364, 8.6, 'PFCT'],
  matar_pulao: [124, 3.1, 'MONDOL'],
  chicken_qorma: [194, 14.6, 'KHAN'],
  anda_fry: [200, 14.7, 'COFID'],
  nimko: [503, 18.8, 'COFID'],
  puri: [330, 7.9, 'COFID'],
  chicken_salan: [145, 11.7, 'COFID'],
  daal_masoor: [155, 6.8, 'KHAN'],
  mix_sabzi: [142, 3.5, 'KHAN'],
  roti: [231, 8.1, 'PFCT'],
  chicken_karahi: [197, 16, 'KHAN'],
  mithai: [292, 11.6, 'COFID'],
};
// Known to stay further off, because closing the gap needs an unreal recipe (each is explained on the dish's line): the limit in %.
const WIDER = { mooli_paratha: { kcal: 20 }, guava: { kcal: 17 }, anda_curry: { protein: 21 }, paratha: { protein: 22 }, mix_sabzi: { protein: 22 }, mithai: { protein: 21 } };
for (const [id, [kcal, protein, src]] of Object.entries(REF)) {
  const e = N.estimateDish(N.DISH[id], { style: 'home', servings: 1 }), k = e.kcal / e.grams * 100, p = e.protein / e.grams * 100;
  const dk = Math.abs(k / kcal - 1) * 100, dp = protein === null ? 0 : Math.abs(p / protein - 1) * 100;
  check(`${id}: energy near ${kcal} kcal per 100 g (${src})`, dk <= (WIDER[id]?.kcal ?? 15), [Math.round(k), Math.round(dk) + '%']);
  if (protein !== null) check(`${id}: protein near ${protein} g per 100 g`, dp <= (WIDER[id]?.protein ?? 15), [p.toFixed(1), Math.round(dp) + '%']);
}
check('ingredient rows hold the table figures', JSON.stringify(['atta', 'suji', 'guava', 'paneer', 'watermelon'].map(id => N.ING[id].slice(1))) === JSON.stringify([
  [343, 10.3, 75.1, 1.9, 7.9], [358, 10.6, 77.9, 1.6, 2.9], [58, 1, 15.3, 0.4, 5.6], [337, 24.2, 2.5, 25.6, 0], [29, 0.5, 6.4, 0.2, 0.3]]));

/* ---------- 2. every new dish, by its main spoken name ---------- */
const NEW = {
  methi_paratha: 'methi paratha', dahi_paratha: 'dahi paratha', khameeri_roti: 'khameeri roti', meetha_pooda: 'meetha pooda', seviyan_doodh: 'doodh seviyan',
  meetha_dalia: 'meetha dalia', qeema_bhurji: 'qeema anda bhurji', malai_balai: 'malai', gahrar: 'gahrar', buffalo_milk: 'buffalo milk', aloo_gajar: 'aloo gajar',
  aloo_baingan: 'aloo baingan', aloo_methi: 'aloo methi', aloo_palak: 'aloo palak', aloo_mongray: 'aloo mongray', aloo_shimla_mirch: 'aloo shimla mirch',
  band_gobhi_aloo: 'band gobhi aloo', gobhi_gosht: 'gobhi gosht', karelay_pyaz: 'karelay pyaz', bharay_karelay: 'qeema bharay karelay', tori_sabzi: 'tori ki sabzi',
  lauki_sabzi: 'ghiya', arvi_bhujia: 'arvi bhujia', methi_gosht: 'methi gosht', kulfa_gosht: 'kulfa gosht', chicken_saag: 'chicken saag', bathua_saag: 'bathua saag',
  lobia_masala: 'lobia masala', mix_daal: 'mix daal tarka', daal_palak: 'daal palak', aloo_qeema: 'aloo qeema', qeema_shimla_mirch: 'qeema shimla mirch',
  shaljam_bhujia: 'shaljam bhujia', tarka_chawal: 'tarkay walay chawal', chana_pulao: 'chana pulao', mutton_pulao: 'mutton pulao', moong_pulao: 'moong daal pulao',
  veg_biryani: 'vegetable biryani', rumali_roti: 'rumali roti', pyaz_pakora: 'pyaz pakora', gobhi_pakora: 'gobhi pakora', baingan_pakora: 'baingan pakora',
  ublay_chanay: 'ublay chanay', aam_achar: 'aam ka achar', nimbu_achar: 'nimbu ka achar', aam_chutney: 'aam ki meethi chutney', besan_halwa: 'besan ka halwa',
  badam_kheer: 'badam kheer', rao_ki_kheer: 'rao ki kheer', shooshia: 'shooshia', mungi_dabra: 'mungi dabra', besan_dabra: 'besan dabra', alsi_pinni: 'alsi ki pinni',
  kachi_lassi: 'kachi lassi', gajar_juice: 'gajar ka juice', tarbooz_juice: 'tarbooz ka sharbat', kharbooza: 'kharbooza', tarbooz: 'tarbooz', jamun: 'jamun',
  phalsa: 'phalsa', loquat: 'loquat', shahtoot: 'shahtoot', lychee: 'lychee', strawberry: 'strawberry', ber: 'ber', mitha: 'sweet lime', chakotra: 'chakotra',
  sharifa: 'sharifa', moongphali: 'moongphali', sindhi_kheerni: 'sindhi kheerni', chawal_roti: 'chawran ji mani', jowar_roti: 'jowar ki roti',
  sindhi_matar_gajar_pulao: 'sindhi matar gajar pulao', sindhi_masoor_khichdi: 'sindhi masoor khichdi', qeema_pulao: 'qeema pulao', ublay_lobia: 'ublay lobia',
  batakh_anda: 'batakh ka anda', dokay: 'dokay', chuhara: 'chuhara', papeeta: 'papeeta', chikoo: 'chikoo', khopra: 'taza nariyal', ananas: 'ananas', kaju: 'kaju',
  ruz_bukhari: 'afghani biryani', palak_methi_gosht: 'kp sabzi gosht', chicken_chapli: 'chicken chapli kebab', chicken_hareesa: 'chicken hareesa',
  peshawari_aloo_chapati: 'peshawari stuffed chapati', khargosh_karahi: 'khargosh karahi', aaru: 'aaru', aloo_bukhara_taza: 'aloo bukhara', japani_phal: 'japani phal',
  nashpati: 'nashpati', anjeer_taza: 'taza anjeer', jangli_toot: 'karwara', akhrot: 'akhrot', balochi_biryani: 'balochi biryani',
  dampukht_chicken: 'balochi dampukht chicken', balochi_tikka: 'balochi tikka', bakri_doodh: 'bakri ka doodh', angoor: 'angoor', anar: 'anar', cherry: 'cherry',
  sarda: 'sarda', badam: 'badam', pista: 'pista', shinay: 'shinay', chilgoza: 'chilgoza', kishmish: 'kishmish', anjeer_khushk: 'khushk anjeer',
  aloo_bukhara_khushk: 'sukha aloo bukhara', kaddu_beej: 'kaddu ke beej', suraj_mukhi_beej: 'suraj mukhi ke beej', magaz: 'char magaz', apricot_gosht: 'khubani gosht',
  chicken_chapshuro: 'chicken chapshuro', buckwheat_phitti: 'buckwheat phitti', khubani_taza: 'taza khubani', khubani_khushk: 'sukhi khubani',
  toot_khushk: 'dried mulberries', rogan_josh: 'rogan josh', tabak_maaz: 'tabak maaz', shab_deg: 'shab deg', haak_saag: 'haak', nadru_yakhni: 'nadru yakhni',
  kashmiri_pulao: 'kashmiri sweet pulao', kashmiri_naan: 'kashmiri naan', shufta: 'shufta',
};
const newIds = Object.keys(NEW);
check('129 new dishes', newIds.length === 129 && newIds.every(id => N.DISH[id]), newIds.filter(id => !N.DISH[id]));
{ const bad = newIds.filter(id => said(NEW[id]) !== id).map(id => [NEW[id], said(NEW[id])]); check('each new dish is what its spoken name logs', !bad.length, bad); }
{ const bad = newIds.filter(id => !N.search(NEW[id]).slice(0, 3).some(h => h.ref.id === id)).map(id => NEW[id]); check('each new dish is in the first three search results for its name', !bad.length, bad); }
check('no two dishes share an id', new Set(N.DISHES.map(d => d.id)).size === N.DISHES.length);
{ const src = N.DISHES.filter(d => /apricot kernel|khubani giri|khubani ki giri|badami giri/i.test(d.name + ' ' + d.alias)).map(d => d.id); check('apricot kernels are not in the list (cyanide risk)', !N.DISH.khubani_giri && !N.ING.apricotKernel && !src.length, src); }
{ const ing = Object.keys(N.ING), bad = newIds.flatMap(id => (N.ingredientsOf(ref(id), { servings: 1, style: 'home' }) || [['none']]).map(x => x[0]).filter(x => !ing.includes(x)).map(x => id + ':' + x)); check('every new dish is built from known ingredients', !bad.length, bad); }

/* ---------- 3. each spoken name has one owner ---------- */
const OWNER = {
  'aloo qeema': 'aloo_qeema', tori: 'tori_sabzi', ghiya: 'lauki_sabzi', lauki: 'lauki_sabzi', shaljam: 'shaljam_bhujia', 'rogan josh': 'rogan_josh', 'kashmiri naan': 'kashmiri_naan',
  'balochi tikka': 'balochi_tikka', 'qeema pulao': 'qeema_pulao', 'chana pulao': 'chana_pulao', lobia: 'lobia_masala', 'safed lobia': 'lobia_masala', 'lal lobia': 'rajma', rajma: 'rajma',
  tarbooz: 'tarbooz', 'tarbooz ka sharbat': 'tarbooz_juice', 'nimbu achar': 'nimbu_achar', 'char magaz': 'magaz', 'peshawari naan': 'peshawari_naan', 'gulab jamun': 'gulab_jamun', jamun: 'jamun',
};
for (const [q, id] of Object.entries(OWNER)) check(`"${q}" is ${id}`, said(q) === id, said(q));
check('searching "sarda" opens with the melon, not sardai', N.search('sarda')[0]?.ref.id === 'sarda' && N.search('sardai')[0]?.ref.id === 'thandai');
// "mitha" (sweet lime) and "malai" (clotted cream) are everyday words too.
for (const q of ['kuch meetha khaya', 'kuch mitha khaya', 'meethi lassi', 'chicken malai boti', 'malai kofta', 'malai karahi', 'ras malai', 'meetha paan', 'chai mein mitha kam'])
  check(`"${q}" does not log sweet lime or a bowl of malai`, !/(^|\+)(mitha|malai_balai)(\+|$| )/.test(said(q)), said(q));
check('"malai" on its own is malai', said('malai') === 'malai_balai', said('malai'));
for (const q of ['doston ke saath bahar gaye the', 'ghar walon ke saath bahar gaye the', 'mere bhai ke saath gym gaya']) check(`"${q}" is talk, not a meal`, parseMeal(q).items.length === 0, said(q));
for (const [q, id] of [['aloo gobhi', 'aloo_gobi'], ['aloo gobi', 'aloo_gobi'], ['band gobhi', 'band_gobhi_aloo'], ['dam ka qeema', 'qeema']]) check(`"${q}" is ${id}`, said(q) === id, said(q));
// A flavour is not a serving of the fruit or nut.
for (const [q, id, no] of [['strawberry ice cream', 'ice_cream', 'strawberry'], ['anar juice', 'fresh_juice', 'anar'], ['badam ka halwa', 'suji_halwa', 'badam']]) { const s = parseMeal(q); check(`"${q}" logs ${id} once and says it did not catch the flavour`, s.items.length === 1 && s.items[0].ref.id === id && s.unknown.includes(no), said(q)); }
{ const it = parseMeal('10 badam').items[0], g = it && N.estimateDish(N.DISH.badam, it.opts).grams; check('"10 badam" is about 12 g of almonds, not ten handfuls', it?.ref.id === 'badam' && g > 8 && g < 16, g); }

/* ---------- 4. food groups ---------- */
const day = id => { const e = N.estimateDish(N.DISH[id], { servings: 1, style: 'home' }); return dayStats([{ ref: ref(id), opts: { servings: 1, style: 'home' }, kcal: e.kcal, protein: e.protein, meal: 'Snack' }]); };
{ const fresh = newIds.filter(id => N.DISH[id].kind === 'fruit'), bad = fresh.filter(id => !(day(id).fruit > 0) || day(id).veg > 0); check(`fruit counts as fruit in the weekly groups (${fresh.length} new fruits)`, fresh.length >= 20 && !bad.length, bad); }
for (const id of ['guava', 'orange']) check(`${id} counts as fruit`, day(id).fruit > 0);
for (const id of ['tori_sabzi', 'lauki_sabzi', 'haak_saag', 'shaljam_bhujia']) check(`${id} counts as vegetables`, day(id).veg > 50, day(id).veg);
check('lobia counts as a legume', day('lobia_masala').legumes > 0);
for (const id of ['buffalo_milk', 'bakri_doodh']) check(`${id} counts as dairy`, day(id).dairy > 0);

/* ---------- 5. allergy tags. Fail closed: these foods are kept out of suggestions and plans ---------- */
const mustTag = {
  nuts: ['badam', 'akhrot', 'pista', 'kaju', 'chilgoza', 'shinay', 'moongphali', 'kashmiri_naan', 'shufta', 'badam_kheer', 'besan_halwa', 'sindhi_kheerni', 'mungi_dabra', 'besan_dabra', 'alsi_pinni', 'ruz_bukhari', 'buckwheat_phitti', 'shab_deg', 'kashmiri_pulao', 'peshawari_naan', 'gajak', 'nimko', 'mithai'],
  peanut: ['moongphali', 'mungi_dabra', 'besan_dabra', 'alsi_pinni', 'gajak', 'nimko'],
  dairy: ['bakri_doodh', 'malai_balai', 'buffalo_milk', 'gahrar', 'kachi_lassi', 'seviyan_doodh', 'meetha_dalia', 'badam_kheer', 'kashmiri_naan', 'shufta', 'rogan_josh', 'tabak_maaz', 'nadru_yakhni', 'mithai'],
  egg: ['batakh_anda', 'qeema_bhurji', 'chicken_chapli'],
  gluten: ['methi_paratha', 'dahi_paratha', 'khameeri_roti', 'meetha_pooda', 'seviyan_doodh', 'meetha_dalia', 'rumali_roti', 'sindhi_kheerni', 'chicken_hareesa', 'peshawari_aloo_chapati', 'chicken_chapshuro', 'kashmiri_naan', 'mungi_dabra', 'besan_dabra', 'alsi_pinni'],
  sesame: ['gajak'],
};
for (const [tag, ids] of Object.entries(mustTag)) {
  const bad = ids.filter(id => !tags(id).includes(tag) || refAllowed(ref(id), { avoid: [tag] })); check(`${tag} allergy: ${ids.length} foods that hold it are kept out`, !bad.length, bad);
}
for (const [key, tag] of Object.entries({ almond: 'nuts', walnut: 'nuts', pistachio: 'nuts', cashew: 'nuts', chilgoza: 'nuts', peanuts: 'peanut', goatMilk: 'dairy', buffaloMilk: 'dairy', balai: 'dairy', khoya: 'dairy', seviyanMilk: 'dairy', duckEgg: 'egg', atta: 'gluten', maida: 'gluten', suji: 'gluten', sesame: 'sesame', fish: 'fish', shrimp: 'shellfish', rabbit: 'meat' }))
  check(`${key} carries the ${tag} tag`, tagsOfIngredients([key]).includes(tag) && (tag === 'meat' || AVOID.some(a => a.id === tag)));
// A new dish whose own name says it holds one of these has the tag. Named exceptions: no such food in the recipe.
const SAYS = { nuts: /badam|almond|akhrot|walnut|\bpista|kaju|cashew|chilgoz|shinay|\bnuts?\b|peanut|moongphali/i, sesame: /\btil\b|sesame/i, egg: /\begg|\banda\b/i, fish: /\bfish|machh?li/i, shellfish: /prawn|shrimp|jhinga/i, dairy: /milk|doodh|malai|balai|khoya|lassi|dahi|yogurt|paneer|makhan|cheese|kheer/i, gluten: /naan|paratha|\bwheat|chapati|seviyan|dalia/i };
const NAME_ONLY = new Set(['rao_ki_kheer:dairy']); // rice in cane juice, no milk
{ const bad = newIds.flatMap(id => Object.entries(SAYS).filter(([t, re]) => re.test(N.DISH[id].name) && !tags(id).includes(t) && !NAME_ONLY.has(id + ':' + t)).map(([t]) => id + ':' + t)); check('no new dish names an allergen it is not tagged with', !bad.length, bad); }
for (const [q, tag] of [['mujhe kajoo se allergy hai', 'nuts'], ['allergic to pistachio', 'nuts'], ['akhroot se allergy hai', 'nuts'], ['chilgoza allergy', 'nuts'], ['allergic to walnuts', 'nuts']]) check(`"${q}" is heard as a ${tag} allergy`, allergiesIn(q).includes(tag), allergiesIn(q));

/* ---------- 6. diets, halal, coeliac ---------- */
const meaty = newIds.filter(id => /gosht|qeema|chicken|mutton|biryani|josh|tikka|tabak|shab_deg|chapshuro|bukhari|khargosh|hareesa/.test(id) && !['veg_biryani'].includes(id));
{ const bad = meaty.filter(id => refAllowed(ref(id), { diet: 'veg' }) || refAllowed(ref(id), { diet: 'vegan' }) || refAllowed(ref(id), { diet: 'eggetarian' })); check(`${meaty.length} new meat dishes are never vegetarian or vegan`, meaty.length >= 15 && !bad.length, bad); }
for (const id of ['malai_balai', 'bakri_doodh', 'buffalo_milk', 'badam_kheer', 'kashmiri_naan']) check(`${id} is vegetarian but not vegan`, refAllowed(ref(id), { diet: 'veg' }) && !refAllowed(ref(id), { diet: 'vegan' }));
check('duck egg is not for a vegetarian who leaves out eggs', !refAllowed(ref('batakh_anda'), { diet: 'veg' }) && refAllowed(ref('batakh_anda'), { diet: 'eggetarian' }));
for (const id of ['angoor', 'badam', 'tori_sabzi', 'aloo_gajar']) check(`${id} is vegan`, refAllowed(ref(id), { diet: 'vegan' }));
{ const bad = newIds.filter(id => nonHalal(N.DISH[id].name, ref(id)) || (wordIn(N.DISH[id].name) && !reviewed(N.DISH[id].name, ref(id)))); check('no new dish is hidden or left unreviewed by the halal check', !bad.length, bad); }
for (const id of ['chawal_roti', 'jowar_roti']) check(`${id} has no wheat`, !tags(id).includes('gluten'));
{ const bad = newIds.filter(id => !tagsOfRef(ref(id))); check('every new dish has known ingredients, so its tags are known', !bad.length, bad); }

/* ---------- 7. sources and words ---------- */
{ const keys = Object.keys(N.ING).filter(k => ['almond', 'walnut', 'chilgoza', 'goatMilk', 'balai', 'tori', 'peach', 'lobia'].includes(k)), bad = keys.filter(k => !(N.sourceOf({ t: 'ing', id: k })?.src || '').length); check('new ingredients name their source', keys.length === 8 && !bad.length, [keys.length, bad]); }
{ const bad = newIds.filter(id => /accurate|validated|diagnos|treat|\bcure|unlock|elevate|revolutionis/i.test(N.DISH[id].name)); check('no word we never use in a dish name', !bad.length, bad); }

console.log(fails ? `food-1226: ${fails} of ${n} FAILED` : `food-1226: all ${n} pass`);
process.exitCode = fails ? 1 : 0;
