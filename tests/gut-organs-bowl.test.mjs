// Switched-off pieces (Connected coaching brief: Gut Health, organ views, §7 My Bowl), 17 Dec 2026.
// Run: NODE_PATH=... TZ=Asia/Dubai node tests/gut-organs-bowl.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import * as G from '../js/gut.js';
import * as O from '../js/organs.js';
import * as B from '../js/bowl.js';
import { MARKERS, readResult } from '../js/bloods.js';

let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const tz = 'Asia/Dubai', at = s => Date.parse(s), NOW = at('2026-12-17T21:00:00+04:00');
const BANNED = /\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock\w*|elevate\w*|intoleran\w*)\b/i;

// ---- All three ship switched off, and nothing in the app turns them on or calls them yet.
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"). Was: off by default.
check('digestion view is on', G.GUT_FLAGS.digestionView === true);
// 18 Dec 2026 (QK: "turn it on"): organ views are switched on; the digestion log and My Bowl stay off.
check('organ views are on (QK, 18 Dec 2026)', O.ORGAN_FLAGS.organViews === true);
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"). Was: off by default.
check('My Bowl switch is on', B.BOWL_FLAGS.myBowl === true);
const JS = new URL('../js/', import.meta.url);
const users = readdirSync(JS).filter(f => f.endsWith('.js') && !['gut.js', 'organs.js', 'bowl.js'].includes(f) && /from '\.\/(gut|organs|bowl)\.js'/.test(readFileSync(new URL(f, JS), 'utf8')));
// 18 Dec 2026 (merge of wins-anatomy and integrate): both branches' users, each held to its own rule.
// - anatomy-viewer-ui.js: organs.js only (ORGAN_FLAGS, ORGAN_ASSETS for the organ switch).
// - gutguide.js: gut.js only, for the warning signs and the condition check; never the digestion log.
// - fooddepth.js: bowl.js only (fillVolume for a saved, calibrated bowl); My Bowl itself stays off.
// - gut-ui.js and lghome.js (QK: build the gut check and plan): read GUT_FLAGS.digestionView first, no organs or bowl.
const src = f => readFileSync(new URL(f, JS), 'utf8');
const rule = {
  'anatomy-viewer-ui.js': s => !/from '\.\/(gut|bowl)\.js'/.test(s),
  'gutguide.js': s => !/from '\.\/(organs|bowl)\.js'/.test(s) && !/logComfort|observation\(|oneChange|startChange/.test(s),
  'fooddepth.js': s => !/from '\.\/(gut|organs)\.js'/.test(s),
  // 18 Dec 2026 (QK: "build the My Bowl screen"): the screen reads BOWL_FLAGS.myBowl and uses bowl.js only.
  // 27 Dec 2026, deliberate addition (six-month Twin brief, section 2): the text list of saved blood results by organ. It may
  // read organs.js only, and must not write to the member's records.
  'organ-results.js': s => !/from '\.\/(gut|bowl)\.js'/.test(s) && !/persist|localStorage/.test(s),
  'bowl-ui.js': s => /BOWL_FLAGS\.myBowl/.test(s) && !/from '\.\/(gut|organs)\.js'/.test(s),
  'gut-ui.js': s => /GUT_FLAGS\.digestionView/.test(s) && !/from '\.\/(organs|bowl)\.js'/.test(s),
  // 27 Dec 2026, deliberate addition: best days beside worst days, a pure count drawn only by gut-ui.js. It reads the notes and never
  // writes, suggests a change, or touches organs or bowl; warning signs and under-18s are checked first.
  'gut-days.js': s => !/from '\.\/(organs|bowl)\.js'/.test(s) && !/logComfort|editComfort|deleteComfort|oneChange|startChange|persist|localStorage|document\./.test(s) && /warningCheck\(/.test(s) && /gutContext\(S\)\.minor/.test(s),
  'lghome.js': s => /GUT_FLAGS\.digestionView/.test(s) && !/from '\.\/(organs|bowl)\.js'/.test(s),
};
const bad = users.filter(f => !(rule[f] && rule[f](src(f))));
check('only the listed screens import gut, organs or bowl, each for its own purpose', bad.length === 0, bad);
check('the flags are frozen', Object.isFrozen(G.GUT_FLAGS) && Object.isFrozen(O.ORGAN_FLAGS) && Object.isFrozen(B.BOWL_FLAGS));

// ---- Gut: logging.
let S = { food: { log: [] } };
const day = d => at(`2026-12-${String(d).padStart(2, '0')}T21:30:00+04:00`);
const e1 = G.logComfort(S, { at: day(10), comfort: 2, bloating: 2, stool: 'normal' }, NOW);
check('an entry is saved', S.gut.log.length === 1 && e1.comfort === 2);
check('a future time is refused', (() => { try { G.logComfort(S, { at: NOW + 3600e3 }, NOW); return false; } catch (e) { return /future/.test(e.message); } })());
check('an unknown stool pattern is refused', (() => { try { G.logComfort(S, { at: day(10), stool: 'purple' }, NOW); return false; } catch { return true; } })());
check('everything but the time is optional', !!G.logComfort(S, { at: day(11) }, NOW));
check('editing marks it edited', G.editComfort(S, e1.id, { bloating: 1 }).edited === true && S.gut.log.find(x => x.id === e1.id).bloating === 1);
check('delete removes it', G.deleteComfort(S, e1.id) && !S.gut.log.some(x => x.id === e1.id));
G.forgetGut(S); check('forget clears the log', !S.gut);

// ---- Gut: observation needs five days, counts only, "link" language.
S = { food: { log: [] } };
for (const d of [12, 14]) G.logComfort(S, { at: day(d), comfort: 2, bloating: 2 }, NOW);
let obs = G.observation(S, { now: NOW, tz });
check('two days: not ready, no trends', !obs.ready && obs.recorded === 2);
check('no suggestion while observing', G.oneChange(S, obs, { now: NOW, tz }).reason === 'observing');
check('no win before five days', G.recordWin(obs) === null);
for (const d of [13, 15, 16]) G.logComfort(S, { at: day(d), comfort: 2, bloating: 2 }, NOW);
for (const d of [11, 12, 13, 14, 15]) S.food.log.push({ meal: 'Dinner', at: at(`2026-12-${d}T21:45:00+04:00`) });
obs = G.observation(S, { now: NOW, tz });
check('five days: ready', obs.ready && obs.recorded === 5);
check('the brief\'s five-day line', G.recordWin(obs)?.title === 'You tracked how you felt after meals for five days. We have a clearer record now.', G.recordWin(obs));
check('late meals are linked, worded as a link not a cause', obs.late?.linked && /link in your notes, not proof/.test(obs.note), obs);
let ch = G.oneChange(S, obs, { now: NOW, tz });
check('one change, the earlier dinner one', ch.reason === 'suggest' && ch.change.id === 'earlier-dinner', ch);
check('the change carries a follow-up a week on and its review status', ch.followUp === '2026-12-24' && ch.review === 'pending clinical review');
G.startChange(S, 'earlier-dinner', { now: NOW, tz });
check('while trying, the same change is shown until the follow-up', G.oneChange(S, obs, { now: NOW + 864e5, tz }).reason === 'trying');
check('only ever one change at a time', Object.keys(G.oneChange(S, obs, { now: NOW, tz })).includes('change') && !Array.isArray(G.oneChange(S, obs, { now: NOW, tz }).change));
check('entries older than two weeks are not counted', G.observation({ gut: { log: [{ id: 'x', at: at('2026-11-20T10:00:00+04:00'), comfort: 3 }] } }, { now: NOW, tz }).recorded === 0);

// ---- Gut: warning signs bypass coaching; conditions and minors get no suggestion.
const w = G.warningCheck({ blood: true });
check('blood is urgent and stops coaching', w.stop && w.level === 'urgent' && /today/.test(w.advice));
check('a warning sign means no habit suggestion', G.oneChange(S, obs, { warn: w, now: NOW, tz }).reason === 'warning');
check('weight loss alone: see a doctor soon', G.warningCheck({ weight: true }).level === 'soon');
check('no signs: no stop', !G.warningCheck({}).stop);
check('every warning sign has a source', G.WARNING_SIGNS.every(x => x.src));
check('a declared gut condition: the doctor\'s plan comes first', G.oneChange({ ...S, profile: { conditions: ['Coeliac disease'] } }, obs, { now: NOW + 30 * 864e5, tz }).reason === 'condition');
check('under-18: no suggestion', G.oneChange({ ...S, profile: { age: 16 } }, obs, { now: NOW + 30 * 864e5, tz }).reason === 'minor');
const gtext = JSON.stringify([G.CHANGES.map(c => c.text), G.WARNING_SIGNS.map(x => x.q), G.COMFORT, G.BLOATING, G.STOOL, obs.note]);
check('no elimination diet, fibre push, supplement or microbiome score in the wording', !/eliminat|cut out|more fibre|fiber|supplement|probiotic|microbiome score/i.test(gtext), gtext.match(/eliminat|cut out|more fibre|fiber|supplement|probiotic|microbiome score/i));
check('no banned words in gut text', !BANNED.test(gtext), gtext.match(BANNED));

// ---- Organs: nothing can be shown; results are the person's own, as reported.
// 18 Dec 2026: the switch is on, so "off" is checked by passing it off explicitly.
check('no organ can be shown with the switch off', Object.keys(O.ORGAN_ASSETS).every(k => !O.canShow(k, { organViews: false })));
// 17 Dec 2026 (organ layer): the liver now has a bundled mesh, so the no-mesh case is the thyroid (not in BodyParts3D
// 4.0) and the heart (built on another branch). Off is still off for every organ (check above).
check('even switched on, an organ without a mesh is not shown', !O.canShow('thyroid', { organViews: true }) && !O.canShow('heart', { organViews: true }) && O.canShow('liver', { organViews: true }) && O.canShow('muscle', { organViews: true }));
check('every linked result id is a real blood marker', Object.keys(O.RESULT_LINKS).every(id => MARKERS.some(m => m.id === id)), Object.keys(O.RESULT_LINKS).filter(id => !MARKERS.some(m => m.id === id)));
check('every linked organ is in the asset list', Object.values(O.RESULT_LINKS).every(v => v.organs.every(o => O.ORGAN_ASSETS[o])));
const bloods = [{ id: 'ldl', at: at('2026-10-01T09:00:00+04:00'), value: 3.1, unit: 'mmol/L', source: 'Chughtai Lab report' }, { id: 'ldl', at: at('2026-12-01T09:00:00+04:00'), value: 2.8, unit: 'mmol/L' }, { id: 'creat', at: at('2026-12-01T09:00:00+04:00'), value: 80, unit: 'µmol/L' }];
const art = O.organView('arteries', { bloods });
check('arteries show LDL results newest first, as reported', art.results.length === 2 && art.results[0].value === 2.8 && art.results[1].source === 'Chughtai Lab report', art.results);
check('no computed score, plaque or age in the view', !['score', 'plaque', 'age', 'risk', 'percent'].some(k => k in art) && art.results.every(r => Object.keys(r).sort().join() === 'at,id,source,unit,value,why'));
check('kidneys get creatinine', O.organView('kidneys', { bloods }).results.length === 1);
check('the view says it is reference anatomy and does not estimate damage', /not a picture of your organ/.test(art.limits) && /does not estimate plaque/.test(art.limits));
check('an unknown organ gives null', O.organView('spleen') === null);
check('no banned words in organ text', !BANNED.test(JSON.stringify([O.RESULT_LINKS, art.limits])));

// 20 Dec 2026 (kit patch 01): new checks for the private saved-results fold in the anatomy viewer.
// Only confirmed, stored records can reach the private viewer. The original number, unit and comparator travel together.
{
  const now = +new Date(2026, 11, 17, 8), today = +new Date(2026, 11, 17, 12);
  const result = Object.freeze({ ...readResult({ id: 'ldl', unit: 'mg/dL', value: 118, at: today }).entry, q: '<=', via: 'report', source: 'Test lab' });
  const earlier = Object.freeze({ ...readResult({ id: 'ldl', unit: 'mmol/L', value: 3.2, at: +new Date(2026, 10, 3, 12) }).entry, via: 'typed' });
  const log = Object.freeze([earlier, result]);
  const rows = O.savedOrganResults('liver', log, { now });
  check('newest local sample day first, including a noon sample saved this morning', rows.length === 2 && rows[0].date === '2026-12-17' && rows[1].date === '2026-11-03');
  check('original units, qualifier and provenance kept without any assessment', rows[0].value === 118 && rows[0].unit === 'mg/dL' && rows[0].q === '<=' && rows[0].source === 'Confirmed report · Test lab' && rows[1].value === 3.2 && rows[1].unit === 'mmol/L' && rows[1].source === 'Typed in by you' && rows.every(r => Object.keys(r).sort().join() === 'date,name,q,source,unit,value'));
  check('no links to unrelated organs or unavailable assets', ['kidneys', 'heart', 'stomach', 'thyroid', 'unknown'].every(o => !O.savedOrganResults(o, log, { now }).length));
  check('organ flag off withholds even good measurements', !O.savedOrganResults('liver', log, { now, flags: { organViews: false } }).length);
  const bad = [{ at: 0 }, { at: 1700000000 }, { at: 9e15 }, { at: today + 864e5 }, { at: Infinity }, { at: '2026-11-03' },
    { value: null }, { value: 120 }, { value: '118' }, { value: NaN }, { value: Infinity }, { si: NaN }, { si: undefined },
    { unit: 'U/L' }, { unit: '' }, { unit: undefined }, { lo: 5, hi: 2 }, { via: 'pending' }, { via: undefined }, { confirmed: false },
    { reviewed: false }, { demo: true }, { deleted: true }, { q: '<img>' }, { q: {} }, { id: 'constructor' }];
  check('malformed or unconfirmed saved records are withheld', !O.savedOrganResults('liver', [null, {}, ...bad.map(d => ({ ...result, ...d }))], { now }).length);
  check('missing logs and unusable clocks are safe', !O.savedOrganResults('liver', {}, { now }).length && !O.savedOrganResults('liver', log, { now: NaN }).length);
  check('an edited report is labelled', /edited/.test(O.savedOrganResults('liver', [{ ...result, edited: now }], { now })[0].source));
}


// ---- My Bowl: vessels.
S = {};
const kat = B.saveVessel(S, { nickname: 'Ammi\'s katori', kind: 'katori', marks: [{ heightMm: 20, ml: 60 }, { heightMm: 40, ml: 150 }] }, NOW);
check('a katori with fill marks is saved at rev 1', kat.rev === 1 && kat.marks.length === 2);
check('a nickname is needed', (() => { try { B.saveVessel(S, { kind: 'bowl', capacityMl: 300 }); return false; } catch (e) { return /nickname/.test(e.message); } })());
check('marks that hold less higher up are refused', (() => { try { B.saveVessel(S, { nickname: 'x', marks: [{ heightMm: 10, ml: 90 }, { heightMm: 20, ml: 50 }] }); return false; } catch { return true; } })());
check('nothing to go on is refused', (() => { try { B.saveVessel(S, { nickname: 'x' }); return false; } catch { return true; } })());
const kat2 = B.saveVessel(S, { id: kat.id, nickname: 'Ammi\'s katori', kind: 'katori', marks: [{ heightMm: 20, ml: 65 }, { heightMm: 40, ml: 155 }] }, NOW + 1);
check('a correction bumps the revision', kat2.rev === 2 && S.bowls.vessels.length === 1);

// Synthetic geometry: a cylinder (rim = base) has V = π r² h exactly.
const cyl = { rimMm: 100, baseMm: 100, depthMm: 50 };
check('cylinder volume is π r² h', Math.abs(B.frustumMl(cyl, 50) - Math.PI * 50 * 50 * 50 / 1000) < 1e-9);
check('half full cylinder is half the volume', Math.abs(B.frustumMl(cyl, 25) - B.frustumMl(cyl, 50) / 2) < 1e-9);
const cone = { rimMm: 120, baseMm: 0, depthMm: 60 }; // a cone: V = π R² H / 3
check('a cone (base 0) matches π R² H / 3', Math.abs(B.frustumMl(cone, 60) - Math.PI * 60 * 60 * 60 / 3 / 1000) < 1e-9);
check('a cone half deep holds one eighth', Math.abs(B.frustumMl(cone, 30) - B.frustumMl(cone, 60) / 8) < 1e-9);
check('marks: halfway between marks is halfway in volume', B.marksMl(kat2.marks, 30) === 110);
check('marks: above the top mark says nothing', B.marksMl(kat2.marks, 41) === null);
check('marks: below the first mark runs from empty', B.marksMl(kat2.marks, 10) === 32.5);

// Fill volume, including the brief's capacity rule and heaps.
const capOnly = B.saveVessel(S, { nickname: 'Office mug', kind: 'cup', capacityMl: 350 }, NOW);
check('capacity only: full is fine', B.fillVolume(capOnly, { full: true }).ml === 350);
check('capacity only: a partial fill abstains', B.fillVolume(capOnly, { heightMm: 40 }).ml === null && /Capacity alone/.test(B.fillVolume(capOnly, { heightMm: 40 }).why));
const shaped = B.saveVessel(S, { nickname: 'Steel bowl', dims: { rimMm: 140, baseMm: 80, depthMm: 60 } }, NOW);
check('size only: a rough estimate, labelled rough', B.fillVolume(shaped, { heightMm: 30 }).label === 'rough, from its size');
check('heaped above the rim abstains', B.fillVolume(shaped, { heightMm: 80 }).ml === null && /Heaped/.test(B.fillVolume(shaped, { heightMm: 80 }).why));
check('missing fill level asks for it', B.fillVolume(shaped, {}).ml === null);
check('no vessel abstains', B.fillVolume(null).ml === null);
check('marks win over size when both exist', B.fillVolume(B.saveVessel(S, { nickname: 'Both', marks: [{ heightMm: 50, ml: 200 }], dims: cyl }, NOW), { heightMm: 25 }).method === 'marks');

// Grams: scale wins; no documented density, no grams.
check('a scale weight always wins', B.gramsFrom(300, { scaleG: 212, density: { gPerMl: 0.9, source: 'x' } }).g === 212);
check('no density table yet: abstains', B.gramsFrom(300, {}).g === null && /No documented density/.test(B.gramsFrom(300, {}).why));
check('a density without a source is not used', B.gramsFrom(300, { density: { gPerMl: 0.8 } }).g === null);
check('with a documented density: volume × density', B.gramsFrom(200, { density: { gPerMl: 0.75, source: 'test fixture' } }).g === 150);

// Recipe: oil once; unseen oil unknown.
const pot = [{ name: 'Daal', kcal: 1200 }, { name: 'Onion', kcal: 120 }, { name: 'Oil', kcal: 900, oil: true }];
const rp = B.recipePortion({ ingredients: pot, cookedYieldG: 2000, portionG: 250 });
check('a portion is its share of the whole pot', Math.abs(rp.kcal - 2220 * 0.125) < 1e-9);
check('oil in the recipe is counted once, no unknowns', rp.oilCounted && rp.unknowns.length === 0);
const noOil = B.recipePortion({ ingredients: pot.slice(0, 2), cookedYieldG: 2000, portionG: 250 });
check('oil not listed is reported unknown, not guessed', noOil.unknowns[0] === 'oil or ghee not listed' && noOil.kcal === 1320 * 0.125);
check('no cooked yield: abstains', B.recipePortion({ ingredients: pot, portionG: 250 }).kcal === null);

// Display: rounded, qualitative, biggest uncertainty, synthetic-only label, no invented range.
const shown = B.present({ g: 213, ml: 287, method: 'shape', label: 'rough, from its size' });
check('rounded to the nearest 10', shown.g === 210 && shown.ml === 290);
check('qualitative label, no range without calibration', shown.quality === 'rough estimate' && shown.range === null);
check('says its biggest uncertainty', /shape/.test(shown.biggestUncertainty));
check('labelled synthetic only', shown.validation === B.VALIDATION && /synthetic only/.test(shown.validation));
check('a weighed portion is not labelled synthetic', B.present({ g: 212, method: 'scale' }).validation === null);
check('Edit is always offered', shown.edit === true);

// Cache: a corrected recipe or vessel supersedes the old estimate; a duplicate capture reuses it.
const k1 = B.cacheKey({ uid: 'u1', captureId: 'c1', vessel: kat2, recipe: { id: 'daal', rev: 1 }, portion: 'full' });
B.remember(S, k1, shown);
check('the same capture reuses its estimate (no duplicate)', B.cached(S, B.cacheKey({ uid: 'u1', captureId: 'c1', vessel: kat2, recipe: { id: 'daal', rev: 1 }, portion: 'full' })) === shown);
check('a corrected recipe does not reuse it', B.cached(S, B.cacheKey({ uid: 'u1', captureId: 'c1', vessel: kat2, recipe: { id: 'daal', rev: 2 }, portion: 'full' })) === null);
check('another account does not reuse it', B.cached(S, B.cacheKey({ uid: 'u2', captureId: 'c1', vessel: kat2, recipe: { id: 'daal', rev: 1 }, portion: 'full' })) === null);
check('the model version is in the key', k1.endsWith(B.MODEL_VERSION));
check('deleting a vessel drops its cached estimates', B.deleteVessel(S, kat2.id) && !Object.keys(S.bowls.cache).some(k => k.includes(kat2.id)));
check('no banned words in bowl text', !BANNED.test(JSON.stringify([B.KINDS, B.VALIDATION, shown, B.fillVolume(capOnly, { heightMm: 40 }).why])));

// ---- My Bowl screen (js/bowl-ui.js, 18 Dec 2026): the result line, never grams from volume.
{
  const U = await import('../js/bowl-ui.js');
  const S2 = {};
  const marked = B.saveVessel(S2, { nickname: 'Steel katori', kind: 'katori', marks: [{ heightMm: 20, ml: 60 }, { heightMm: 40, ml: 150 }, { heightMm: 55, ml: 230 }] }, NOW);
  const cap = B.saveVessel(S2, { nickname: 'Mug', kind: 'cup', capacityMl: 300 }, NOW + 1);
  const half = U.estimate(marked, { heightMm: 30 });
  check('UI: a fill height on a marked katori gives rounded ml, a fair estimate, its uncertainty and the validation note', half.ok && half.ml === 110 && half.quality === 'fair estimate' && /how level/.test(half.uncertainty) && /Not yet checked against weighed meals/.test(half.validation), half);
  check('UI: no grams from volume, it points to the scale or a household measure', half.g == null && /weigh it or use a household measure/.test(half.grams));
  const full = U.estimate(cap, { full: true });
  check('UI: a capacity-only cup gives its capacity when full', full.ok && full.ml === 300);
  const part = U.estimate(cap, { heightMm: 40 });
  check('UI: a capacity-only cup cannot do a part fill, and says why', !part.ok && /Capacity alone/.test(part.text));
  const weighed = U.estimate(cap, { heightMm: 40, scaleG: 182 });
  check('UI: a scale weight is shown as weighed, rounded to 10 g', weighed.ok && weighed.g === 180 && weighed.quality === 'weighed' && !weighed.validation, weighed);
  check('UI: what each vessel was measured with, in plain words', U.measuredBy(marked) === 'fill marks (3)' && U.measuredBy(cap) === 'how much it holds (300 ml)');
  check('UI: no banned words in the screen text', !BANNED.test(JSON.stringify([half, full, part, weighed, U.measuredBy(marked)])));
}

console.log(`gut-organs-bowl: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
