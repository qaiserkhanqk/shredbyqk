// Vitamins and minerals from the food log (js/micros.js, js/microdata.js). 22 Dec 2026, five-star roadmap: nutrition.
// Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/micros.test.mjs
// The rules pinned here: every figure has a named USDA row; an unknown is never a zero; reference amounts match the
// published tables; nothing on screen gives a verdict or names a supplement.
import { readFileSync } from 'node:fs';
import * as M from '../js/micros.js';
import { MICRO_ING, MICRO_KEYS } from '../js/microdata.js';
import { ING, DISH, estimateDish } from '../js/nutrition.js';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !detail ? '' : '  — ' + JSON.stringify(detail)}`); if (!ok) fails++; };
const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;
const dish = (id, servings = 1, extra = {}) => { const opts = { servings, style: 'home' }, e = estimateDish(DISH[id], opts); return { ref: { t: 'dish', id }, opts, name: DISH[id].name, kcal: e.kcal, protein: e.protein, meal: 'Lunch', ...extra }; };
const ing = (id, grams, extra = {}) => ({ ref: { t: 'ing', id }, opts: { grams }, name: ING[id][0], kcal: ING[id][1] * grams / 100, protein: ING[id][2] * grams / 100, meal: 'Snack', ...extra });

/* ---------- the data file ---------- */
const ids = Object.keys(MICRO_ING);
check('the data file holds at least 70 ingredients', ids.length >= 70, ids.length);
check('every row is one of the app\'s ingredients', ids.every(id => ING[id]), ids.filter(id => !ING[id]));
check('every row names a USDA food: an FDC ID and its description', ids.every(id => Number.isInteger(MICRO_ING[id].fdc) && MICRO_ING[id].fdc > 160000 && MICRO_ING[id].desc.length > 3));
check('every row has one value per nutrient, a number or null', ids.every(id => MICRO_ING[id].n.length === MICRO_KEYS.length && MICRO_ING[id].n.every(v => v === null || (typeof v === 'number' && v >= 0))));
// 26 Dec 2026: guava's energy now comes from the Food Composition Table for Pakistan and CoFID (UK) 14-118 (58 kcal), not USDA (68 kcal). Same fruit, so it has its own limit of 10 kcal.
const OWN_TABLE = { guava: 10 };
const energyGap = id => Math.abs(MICRO_ING[id].kcal - ING[id][1]) > (OWN_TABLE[id] ?? Math.max(8, ING[id][1] * 0.06));
check('the USDA food is the same food as the app\'s row (energy within 6% or 8 kcal)', !ids.some(energyGap), ids.filter(energyGap));
check('no FDC ID is used twice', new Set(ids.map(id => MICRO_ING[id].fdc)).size === ids.length);
// Spot checks against the USDA SR Legacy rows (values read from FoodData Central on 22 Dec 2026).
const v = (id, k) => M.ingMicro(id).n[k];
check('lentils, raw (FDC 172420): iron 6.51 mg, folate 479 µg', MICRO_ING.masoor.fdc === 172420 && v('masoor', 'fe') === 6.51 && v('masoor', 'fol') === 479);
check('spinach, raw (FDC 168462): iron 2.71 mg, calcium 99 mg, vitamin K 483 µg', v('spinach', 'fe') === 2.71 && v('spinach', 'ca') === 99 && v('spinach', 'vitK') === 483);
check('egg, whole, raw (FDC 171287): vitamin D 2 µg, selenium 30.7 µg', v('egg', 'vitD') === 2 && v('egg', 'se') === 30.7);
check('whole-wheat flour (FDC 168893): iron 3.6 mg, selenium 61.8 µg', v('atta', 'fe') === 3.6 && v('atta', 'se') === 61.8);
// Unknown stays unknown.
check('goat meat: USDA lists no vitamin D, E or K, so they are null and not 0', v('mutton', 'vitD') === null && v('mutton', 'vitE') === null && v('mutton', 'vitK') === null && v('mutton', 'fe') === 2.83);
check('cooking oil: vitamins E and K left out on purpose (they differ between oils)', v('oil', 'vitE') === null && v('oil', 'vitK') === null && /differ/.test(M.ingMicro('oil').note));
check('low-fat milk: the USDA row has vitamins added, so A and D are left out', v('milkLow', 'vitA') === null && v('milkLow', 'vitD') === null && v('milkLow', 'ca') === 125);
check('whole milk uses the row with no vitamins added', MICRO_ING.milk.fdc === 172217 && v('milk', 'vitD') === 0.1);
check('an ingredient with no table row returns null, not zeros', M.ingMicro('spices') === null && M.ingMicro('fish') === null && M.ingMicro('nope') === null);
check('the 10 older rows in js/nutrition.js still work (watermelon, FDC 167765)', M.ingMicro('watermelon')?.fdc === 167765 && M.ingMicro('watermelon').n.vitC === 8.1 && M.ingMicro('watermelon').n.p === null);
{ const c = M.coverage(); check('coverage counts held and missing ingredients', c.held === ids.length + 10 && c.of === Object.keys(ING).length && c.missing.includes('spices') && !c.missing.includes('atta'), c.held); }
// 25 Dec 2026 (second round): six more rows, each read from its USDA SR Legacy row on that day. Only ingredients whose
// own calories, protein and fat match one USDA row were added; a blend (liver, kidney, cheese, berries) has no single row.
check('six rows added on 25 Dec: each names its USDA food', ['evapMilk', 'peanutButter', 'tortillaChips', 'chocSauce', 'frozenYogurt', 'boneMarrow'].every(id => MICRO_ING[id]) && MICRO_ING.evapMilk.fdc === 171276 && MICRO_ING.peanutButter.fdc === 174265 && MICRO_ING.tortillaChips.fdc === 173143 && MICRO_ING.chocSauce.fdc === 174117 && MICRO_ING.frozenYogurt.fdc === 168815 && MICRO_ING.boneMarrow.fdc === 169800);
check('evaporated milk (FDC 171276): calcium 261 mg; the row has vitamin D added, so vitamin D is left out', v('evapMilk', 'ca') === 261 && v('evapMilk', 'vitD') === null && /vitamin D added/.test(M.ingMicro('evapMilk').note));
check('peanut butter (FDC 174265): magnesium 160 mg, folate 92 µg, and the note about salt', v('peanutButter', 'mg') === 160 && v('peanutButter', 'fol') === 92 && /sodium/.test(M.ingMicro('peanutButter').note));
check('bone marrow (FDC 169800, caribou): USDA lists iron and little else, so the rest is null, not 0', v('boneMarrow', 'fe') === 4.5 && v('boneMarrow', 'ca') === null && v('boneMarrow', 'b12') === null && /caribou/.test(M.ingMicro('boneMarrow').note));
check('blends still have no row (liver is the mean of two USDA rows, so it has no single one)', ['liver', 'kidney', 'cheese', 'berries', 'paneer', 'bajra'].every(id => M.ingMicro(id) === null));
// 26 Dec 2026 (five-star roadmap): cornflakes and whey powder were looked up in USDA SR Legacy. No row agrees with the
// app's own calories, protein and fat (cornflakes: only RALSTON Corn Flakes, FDC 174648, 384 kcal, 5.9 g, 0.91 g against
// 357, 7.5, 0.4; whey: FDC 173180, 173177 and 173167 against 400, 80, 6), so the build rule leaves both without a row.
check('cornflakes and whey powder have no row (no USDA SR Legacy food agrees with the app\'s own figures)', ['cornflakes', 'whey'].every(id => M.ingMicro(id) === null && M.coverage().missing.includes(id)));
// The generated file matches its pick list (nobody edited one without the other).
{ const pick = JSON.parse(readFileSync(new URL('../tools/microdata-pick.json', import.meta.url), 'utf8'));
  check('js/microdata.js matches tools/microdata-pick.json', Object.keys(pick).length === ids.length && ids.every(id => pick[id] && pick[id][0] === MICRO_ING[id].fdc && (pick[id][2] || []).every(k => v(id, k) === null))); }

/* ---------- one entry ---------- */
{ const e = ing('masoor', 50), m = M.entryMicros(e);
  check('50 g lentils: iron 3.26 mg, folate 239.5 µg', near(m.n.fe, 3.255) && near(m.n.fol, 239.5), m.n);
  check('a plain ingredient with a row is fully read', near(m.held, m.kcal) && m.missing.length === 0); }
{ const m = M.entryMicros(dish('roti', 2)), parts = DISH.roti.base;
  check('2 roti: iron is the flour\'s iron (USDA 3.6 mg per 100 g)', near(m.n.fe, parts.find(p => p[0] === 'atta')[1] * 2 * 3.6 / 100, 0.02), m.n.fe); }
{ const m = M.entryMicros(dish('chicken_karahi'));
  check('a dish names the ingredients it could not read', m.missing.length > 0 && m.missing.every(x => x.name && x.kcal >= 0) && m.held < m.kcal && m.held > m.kcal * 0.8, m.missing);
  check('a dish cooked in oil: vitamin E covers less of the dish than iron does', m.kn.vitE < m.kn.fe);
  check('the masala is named as what it is, not by its first word', m.missing.some(x => x.name === 'spices and masala') && !m.missing.some(x => x.name === 'Ginger'), m.missing); }
{ const m = M.entryMicros({ ref: { t: 'indb', id: 'ASC001' }, opts: { servings: 1 }, name: 'Hot tea', kcal: 34 });
  check('a databank recipe adds nothing and is listed as not read', Object.keys(m.n).length === 0 && m.kcal === 34 && m.held === 0 && m.missing[0].name === 'Hot tea'); }
{ const m = M.entryMicros({ ref: { t: 'bc', id: '123' }, opts: { servings: 1 }, name: 'Biscuits', kcal: 150 });
  check('a packaged food adds nothing and is listed as not read', Object.keys(m.n).length === 0 && m.missing[0].name === 'Biscuits' && m.missing[0].kcal === 150); }
{ const m = M.entryMicros({ ...dish('roti'), official: { kcal: 300 }, kcal: 300 });
  check('a restaurant\'s own numbers are not broken into our recipe', Object.keys(m.n).length === 0 && m.held === 0 && m.kcal === 300); }
check('nothing in, nothing out', M.entryMicros(null).kcal === 0 && M.entryMicros({}).missing.length === 0);
check('sodium is never added up', !('na' in M.entryMicros(dish('roti', 2)).n) && M.NOT_HELD[0].key === 'na' && !M.NUTRIENTS.some(x => x.key === 'na'));

/* ---------- a day ---------- */
const DAY = [dish('roti', 2), dish('chicken_karahi'), ing('dahi', 200), ing('egg', 100)];
{ const d = M.dayMicros(DAY);
  check('a home-cooked day is mostly read', d.share > 0.85 && d.share <= 1, d.share);
  check('the day\'s iron is the sum of its entries', near(d.n.fe.amount, DAY.reduce((a, e) => a + (M.entryMicros(e).n.fe || 0), 0), 1e-6));
  check('every shown nutrient has a number and a share', M.NUTRIENTS.every(x => d.n[x.key] && Number.isFinite(d.n[x.key].amount) && d.n[x.key].share >= 0 && d.n[x.key].share <= 1.0001));
  check('top sources are named, biggest first', d.top.ca[0].name === ING.dahi[0] && d.top.ca.length <= 3 && d.top.ca.every((x, i, a) => !i || a[i - 1].amount >= x.amount), d.top.ca);
  const r = M.rows(d, M.referenceFor({ sex: 'female', age: 28 }));
  check('rows: one per nutrient, each with a label, unit and text', r.length === M.NUTRIENTS.length && r.every(x => x.label && x.unit && x.text));
  const fe = r.find(x => x.key === 'fe');
  check('iron row: amount, the reference (18 mg, women 19–30) and a percentage', fe.state === 'shown' && fe.ref === 18 && fe.pct === Math.round(d.n.fe.amount / 18 * 100) && /of 18 mg/.test(fe.text), fe);
  check('vitamin C, thiamin and folate are marked "before cooking"', ['vitC', 'b1', 'fol'].every(k => /before cooking/.test(r.find(x => x.key === k).text)) && !/before cooking/.test(fe.text));
  check('potassium and vitamin K are marked as Adequate Intake, the rest RDA', r.find(x => x.key === 'k').kind === 'AI' && r.find(x => x.key === 'vitK').kind === 'AI' && fe.kind === 'RDA');
  check('the share line says how much was read and names the gaps', /cover about \d+% of what you logged, by energy/.test(M.shareLine(d)) && /Not in our data: /.test(M.shareLine(d)), M.shareLine(d)); }
{ // Mostly unreadable food: no numbers at all, never a small misleading one.
  const d = M.dayMicros([{ ref: { t: 'indb', id: 'ASC001' }, opts: {}, name: 'Databank thali', kcal: 900 }, { ref: { t: 'bc', id: '1' }, opts: {}, name: 'Crisps', kcal: 300 }, ing('egg', 50)]);
  const r = M.rows(d, M.referenceFor({ sex: 'male', age: 30 }));
  check('a day of foods we cannot read: every row says "not in our data"', d.share < 0.1 && r.every(x => x.state === 'gap' && x.amount === null && x.pct === null && x.text === 'not in our data'), d.share);
  check('…and the gaps are named, biggest first', d.missing[0].name === 'Databank thali' && d.missing[1].name === 'Crisps'); }
{ // A nutrient-level gap: goat has no vitamin D figure, so a goat-only day shows iron but not vitamin D.
  const d = M.dayMicros([ing('mutton', 300)]), r = M.rows(d, M.referenceFor({ sex: 'male', age: 30 }));
  check('a nutrient the table lacks for that food is a gap while the others show', r.find(x => x.key === 'vitD').state === 'gap' && r.find(x => x.key === 'fe').state === 'shown' && near(r.find(x => x.key === 'fe').amount, 8.49)); }
check('the 60% rule is labelled and exact at the edge', M.MIN_SHARE === 0.6 && M.rows({ n: { fe: { amount: 5, share: 0.6, shown: true } } }, null)[0].state === 'shown' && M.rows({ n: { fe: { amount: 5, share: 0.59, shown: false } } }, null)[0].state === 'gap');
check('a partly read nutrient says "at least"', /at least/.test(M.rows({ n: { fe: { amount: 5, share: 0.7, shown: true } } }, null)[0].text) && !/at least/.test(M.rows({ n: { fe: { amount: 5, share: 0.95, shown: true } } }, null)[0].text));
check('an empty day: nothing to read, no rows shown', M.shareLine(M.dayMicros([])) === 'Nothing logged to read yet.' && M.rows(M.dayMicros([]), null).every(x => x.state === 'gap'));

/* ---------- reference amounts (Dietary Reference Intakes) ---------- */
const R = p => M.referenceFor(p);
check('iron: women 19–50 18 mg, men 8 mg, women 51+ 8 mg, girls 14–18 15 mg, boys 11 mg', R({ sex: 'female', age: 30 }).ref.fe === 18 && R({ sex: 'female', age: 45 }).ref.fe === 18 && R({ sex: 'male', age: 30 }).ref.fe === 8 && R({ sex: 'female', age: 55 }).ref.fe === 8 && R({ sex: 'female', age: 16 }).ref.fe === 15 && R({ sex: 'male', age: 16 }).ref.fe === 11);
check('calcium: 1,000 mg adults, 1,300 mg at 14–18, 1,200 mg women 51+ and everyone 71+', R({ sex: 'male', age: 40 }).ref.ca === 1000 && R({ sex: 'male', age: 15 }).ref.ca === 1300 && R({ sex: 'female', age: 60 }).ref.ca === 1200 && R({ sex: 'male', age: 60 }).ref.ca === 1000 && R({ sex: 'male', age: 75 }).ref.ca === 1200);
check('magnesium: men 400 then 420, women 310 then 320', R({ sex: 'male', age: 25 }).ref.mg === 400 && R({ sex: 'male', age: 35 }).ref.mg === 420 && R({ sex: 'female', age: 25 }).ref.mg === 310 && R({ sex: 'female', age: 35 }).ref.mg === 320);
check('vitamin D 15 µg, 20 µg from 71; B12 2.4 µg; folate 400 µg; vitamin C 90/75 mg; zinc 11/8 mg', R({ sex: 'male', age: 30 }).ref.vitD === 15 && R({ sex: 'male', age: 72 }).ref.vitD === 20 && R({ sex: 'female', age: 30 }).ref.b12 === 2.4 && R({ sex: 'female', age: 30 }).ref.fol === 400 && R({ sex: 'male', age: 30 }).ref.vitC === 90 && R({ sex: 'female', age: 30 }).ref.vitC === 75 && R({ sex: 'male', age: 30 }).ref.zn === 11 && R({ sex: 'female', age: 30 }).ref.zn === 8);
check('potassium (2019 AI): men 3,400 mg, women 2,600 mg', R({ sex: 'male', age: 30 }).ref.k === 3400 && R({ sex: 'female', age: 30 }).ref.k === 2600);
check('B6 rises from 51: men 1.7 mg, women 1.5 mg', R({ sex: 'male', age: 55 }).ref.b6 === 1.7 && R({ sex: 'female', age: 55 }).ref.b6 === 1.5 && R({ sex: 'male', age: 40 }).ref.b6 === 1.3);
check('pregnancy: iron 27 mg, folate 600 µg; the basis says so and points to the doctor or midwife', R({ sex: 'female', age: 30, healthFlags: ['pregnant'] }).ref.fe === 27 && R({ sex: 'female', age: 30, pregnant: true }).ref.fol === 600 && /pregnancy/.test(R({ sex: 'female', age: 30, pregnant: true }).basis) && /doctor or midwife/.test(R({ sex: 'female', age: 30, pregnant: true }).note));
check('breastfeeding: iron 9 mg, vitamin A 1,300 µg, vitamin C 120 mg', (r => r.fe === 9 && r.vitA === 1300 && r.vitC === 120)(R({ sex: 'female', age: 30, breastfeeding: true }).ref));
check('pregnancy said on another screen counts (lifeStageFrom)', R({ sex: 'female', age: 30, lifeStageFrom: { cycle: { pregnant: true } } }).ref.fe === 27);
check('pregnancy magnesium: 350 mg to 30, 360 mg from 31', R({ sex: 'female', age: 28, pregnant: true }).ref.mg === 350 && R({ sex: 'female', age: 35, pregnant: true }).ref.mg === 360);
check('a pregnancy flag on a male profile changes nothing', R({ sex: 'male', age: 30, pregnant: true }).ref.fe === 8);
check('pregnant under 19: no table is held, the doctor or midwife sets it', R({ sex: 'female', age: 17, pregnant: true }).ref === null && /doctor or midwife/.test(R({ sex: 'female', age: 17, pregnant: true }).why));
check('under 14: no reference amounts', R({ sex: 'male', age: 12 }).ref === null && /14/.test(R({ sex: 'male', age: 12 }).why));
check('no age saved: adult 19–30 figures and the basis says so', R({ sex: 'female' }).ref.fe === 18 && /no age saved/.test(R({ sex: 'female' }).basis) && R({}).ref.fe === 8);
check('no sex saved: the men\'s figures, and the basis says so', /men \(no sex saved\) 19–30 \(no age saved\)/.test(R({}).basis) && R({ sex: 'male', age: 40 }).basis === 'men 31–50' && R({ sex: 'female', age: 72 }).basis === 'women 71+');
check('the source of the reference amounts is named', /Dietary Reference Intakes/.test(M.REF_SOURCE) && /National Academies/.test(M.REF_SOURCE));
check('rows with no reference amounts still show the amount', (r => r.state === 'shown' && r.ref === null && r.pct === null && !/ of /.test(r.text))(M.rows(M.dayMicros(DAY), R({ age: 12 })).find(x => x.key === 'fe')));

/* ---------- the last 7 days ---------- */
{ const NOW = new Date(2026, 11, 22, 21, 0).getTime(), D = 864e5;
  const dayOf = (ago, list) => list.map((e, i) => ({ ...e, at: new Date(NOW - ago * D).setHours(9 + i * 4, 0, 0, 0), meal: ['Breakfast', 'Lunch', 'Dinner', 'Snack'][i % 4] }));
  const full = [dish('roti', 3), dish('chicken_karahi', 2), ing('dahi', 300), ing('egg', 100)]; // well over 45% of 2,000 kcal
  const log = [...dayOf(0, full), ...dayOf(1, full), ...dayOf(2, full), ...dayOf(3, [ing('egg', 50)])];
  const w = M.weekMicros(log, { now: NOW, target: 2000 });
  check('week: averages the complete days only (3 of 4 logged days)', w.enough && w.days === 3, w.days);
  check('week: the average of three identical days is one day', near(w.n.fe.amount, M.dayMicros(full).n.fe.amount, 1e-6) && near(w.share, M.dayMicros(full).share, 1e-6));
  const key = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const w2 = M.weekMicros(log, { now: NOW, target: 2000, incomplete: { [key(NOW - D)]: true } });
  check('week: a day marked "I didn\'t log everything" is left out, and 2 days are too few', w2.enough === false && w2.days === 2);
  check('week: fewer than 3 complete days gives no numbers', M.weekMicros([], { now: NOW }).enough === false && M.WEEK_MIN_DAYS === 3 && M.rows(M.weekMicros([], { now: NOW }), null).every(x => x.state === 'gap'));
  check('week: a deleted entry is not counted', near(M.weekMicros([...log, ...dayOf(0, [ing('masoor', 500)]).map(e => ({ ...e, deleted: true }))], { now: NOW, target: 2000 }).n.fe.amount, w.n.fe.amount, 1e-6)); }

/* ---------- foods in the app with the most of a nutrient ---------- */
{ const fe = M.richIn('fe'), b12 = M.richIn('b12', { max: 8 });
  check('richIn: up to 5 dishes, most first, each with an amount', fe.length === 5 && fe.every((x, i, a) => x.amount > 0 && DISH[x.id] && (!i || a[i - 1].amount >= x.amount)), fe);
  check('richIn: max is respected', b12.length === 8);
  check('richIn: chain items are never ranked', [...fe, ...b12].every(x => !DISH[x.id].fixed));
  check('richIn: the person\'s food rules are applied', M.richIn('fe', { allow: id => id !== fe[0].id })[0].id !== fe[0].id);
  check('richIn: sodium and unknown keys give nothing', M.richIn('na').length === 0 && M.richIn('zzz').length === 0);
  const top = M.richIn('vitE', { max: 50 });
  check('richIn: a dish is not ranked on a nutrient most of its recipe has no figure for', top.every(x => { const m = M.entryMicros({ ref: { t: 'dish', id: x.id }, opts: { servings: 1, style: 'home' } }); return m.kn.vitE / m.kcal >= M.RICH_MIN_SHARE; })); }

/* ---------- pregnancy: liver is not suggested ---------- */
{ const preg = M.offerRule({ sex: 'female', age: 30, pregnant: true }), other = M.offerRule({ sex: 'female', age: 30 });
  check('liver dishes are known from their recipes (kaleji, takatak, patta tikka, kaleji bun kebab)', ['kaleji', 'takatak', 'patta_tikka', 'kaleji_bun_kebab'].every(M.hasLiver) && !M.hasLiver('roti') && !M.hasLiver('chicken_karahi'));
  check('pregnant: liver dishes are not offered, and the note names the NHS advice', !preg.allow('kaleji') && preg.allow('roti') && /NHS advice on vitamin A/.test(preg.note));
  check('said on another screen (lifeStageFrom, healthFlags) counts too', !M.offerRule({ sex: 'female', lifeStageFrom: { skin: { pregnant: true } } }).allow('kaleji') && !M.offerRule({ sex: 'female', healthFlags: ['pregnant'] }).allow('takatak'));
  check('not pregnant: nothing is held back and there is no note', other.allow('kaleji') && other.note === '' && M.offerRule({ sex: 'female', breastfeeding: true }).allow('kaleji') && M.offerRule({}).allow('kaleji'));
  check('with the rule applied, no liver dish is in any nutrient\'s list', M.NUTRIENTS.every(nu => M.richIn(nu.key, { max: 20, allow: preg.allow }).every(x => !M.hasLiver(x.id)))); }

/* ---------- the portion sheet line ---------- */
{ const l = M.portionLine(dish('roti', 2));
  check('portion line for a dish: named as from the raw ingredients, with amounts', /^From the recipe's raw ingredients: iron [\d.]+ mg, calcium [\d.]+ mg/.test(l) && /vitamin B12 0 µg/.test(l), l);
  check('portion line for a plain ingredient', /^In this amount, raw: iron 3\.26 mg/.test(M.portionLine(ing('masoor', 50))), M.portionLine(ing('masoor', 50)));
  check('portion line: nothing for a food we cannot read, or with no amount', M.portionLine({ ref: { t: 'indb', id: 'ASC001' }, opts: {}, name: 'Tea', kcal: 30 }) === '' && M.portionLine(ing('spices', 5)) === '' && M.portionLine(null) === '');
  check('portion line: a nutrient the food has no figure for is left out, not 0', !/vitamin D/.test(M.portionLine(ing('mutton', 100))) && !/sodium/i.test(l));
  check('portion line never mentions calories', !/kcal|calorie/i.test(l + M.shareLine(M.dayMicros(DAY)))); }

/* ---------- words ---------- */
{ const src = readFileSync(new URL('../js/micros.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/microdata.js', import.meta.url), 'utf8');
  // The one allowed use: the name of the source, the NIH "Office of Dietary Supplements".
  const strings = (src.match(/(['"`])(?:\\.|(?!\1).)*\1/g) || []).join('\n').replace(/Office of Dietary Supplements/g, '');
  check('no word we never use in any text', !/\b(accurate|accurately|validated|diagnos\w*|treat\w*|cure[sd]?|unlock\w*|elevate\w*|revolutionis\w*|game-changer|deficien\w*|supplement\w*|burn)\b/i.test(strings), strings.match(/\b(accurate|accurately|validated|diagnos\w*|treat\w*|cure[sd]?|unlock\w*|elevate\w*|revolutionis\w*|game-changer|deficien\w*|supplement\w*|burn)\b/i)); }

console.log(fails ? `micros: ${fails} of ${n} FAILED` : `micros: all ${n} pass`);
process.exitCode = fails ? 1 : 0;
