// Personal skin routine (js/skinroutine.js) and the clash checker (js/skinactives.js). Run: node tests/skinroutine.test.mjs
import * as R from '../js/skinroutine.js';
import * as A from '../js/skinactives.js';
import fs from 'fs';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const DAY = 864e5, NOW = new Date(2026, 11, 10, 9).getTime();
const ids = xs => xs.map(s => s.id);
const base = { sensitive: 'no', concerns: [], preg: 'no', rx: ['none'] };

// ---- Routine building ----
const oily = R.buildRoutine({ ...base, type: 'oily', concerns: ['breakouts'] }, { now: NOW });
// 23 Dec 2026: deliberate change (audit 04, fixes 3 and 4). Benzoyl peroxide, adapalene and azelaic acid are medicines in
// the UAE (js/beauty/evidence.js), so the routine no longer suggests them: it says "a pharmacist or dermatologist can
// advise on ...". The checks below now assert that.
check('oily + breakouts: morning is gentle cleanse → treat → moisturise → SPF, in that order; no medicine wash', ids(oily.am).join() === 'cleanse,niacinamide,moisturise,spf', ids(oily.am).join());
check('oily + breakouts: a pharmacist or dermatologist line replaces the medicine', oily.ask.some(x => /^A pharmacist or dermatologist can advise on .*breakouts/.test(x)));
check('no routine names a medicine, for any answers', ['oily', 'dry', 'combination', 'normal'].every(type => ['no', 'yes'].every(sensitive => ['no', 'pregnant'].every(preg => { const r = R.buildRoutine({ type, sensitive, preg, rx: ['none'], concerns: ['breakouts', 'pigment', 'oil', 'pores', 'lines', 'dullness', 'redness'] }, { now: NOW }); return !/benzoyl|adapalene|azelaic|tretinoin|hydroquinone|minoxidil|ketoconazole/i.test(JSON.stringify([r.am, r.pm, r.guide, r.notes, r.left])); }))));
check('oily + breakouts: evening has cosmetic retinol 3 nights a week to start (never adapalene)', oily.pm.some(s => s.id === 'retinoid' && /retinol/.test(s.title) && !/adapalene/i.test(s.title) && s.freq.per === 3 && /to start/.test(s.freq.text)));
check('oily + breakouts: oil-free, non-comedogenic moisturiser; light sunscreen', /oil-free/.test(oily.am.find(s => s.id === 'moisturise').line) && /non-comedogenic/.test(oily.am.find(s => s.id === 'moisturise').line) && /fluid or gel/.test(oily.am.find(s => s.id === 'spf').line));
check('evening order: cleanse first, moisturise last', oily.pm[0].id === 'cleanse' && oily.pm[oily.pm.length - 1].id === 'moisturise');
check('sunscreen step: SPF 30+, two finger-lengths, reapply every 2 hours, Dubai SPF 50 outside', /SPF 30/.test(oily.am.at(-1).title) && /Two finger-lengths/.test(oily.am.at(-1).line) && /2 hours/.test(oily.am.at(-1).freq.text) && /SPF 50.*Dubai/.test(oily.am.at(-1).line));
check('week: 3 retinoid evenings, never two acids/retinoid on one night', oily.week.filter(w => w.active === 'retinoid').length === 3);
const oilyPores = R.buildRoutine({ ...base, type: 'oily', concerns: ['pores', 'lines'] }, { now: NOW });
check('oily + pores + lines: retinol and salicylic acid on different evenings, at least one rest evening', oilyPores.nights.retinoid === 3 && oilyPores.nights.acid === 2 && oilyPores.week.filter(w => !w.active).length >= 1 && oilyPores.week.every(w => !(w.pm.includes('retinoid') && w.pm.includes('bha'))), JSON.stringify(oilyPores.week.map(w => w.active)));

const dry = R.buildRoutine({ ...base, type: 'dry', sensitive: 'yes', concerns: ['lines', 'dullness'] }, { now: NOW });
check('dry + sensitive: cream or non-foaming cleanser, fragrance-free rich moisturiser', /cream or non-foaming/.test(dry.am[0].title) && /fragrance-free/.test(dry.am.find(s => s.id === 'moisturise').title) && /ceramides/.test(dry.am.find(s => s.id === 'moisturise').line));
check('dry + sensitive: no vitamin C, no benzoyl peroxide, retinoid only 2 nights a week', !ids(dry.am).includes('vitc') && !ids(dry.am).includes('bpo') && dry.nights.retinoid === 2);
check('dry + sensitive: the moisturiser sandwich on retinoid nights; patch-test note', /sandwich/.test(dry.pm.at(-1).line) && dry.notes.some(n => /patch-test/.test(n)));
check('dry + sensitive + dullness: at most one gentle AHA evening', dry.nights.acid <= 1 && (!dry.nights.acid || /Lactic or mandelic/.test(dry.pm.find(s => s.id === 'aha').title)));

for (const p of ['pregnant', 'trying', 'breastfeeding']) {
  const r = R.buildRoutine({ ...base, type: 'combination', concerns: ['breakouts', 'pigment', 'lines'], preg: p }, { now: NOW });
  check(`${p}: no retinoid anywhere, and it says why`, ![...r.am, ...r.pm].some(s => s.id === 'retinoid' || /retin|adapalene/i.test(s.title)) && r.nights.retinoid === 0 && r.left.some(l => /Retinoids are left out/.test(l)));
  // 23 Dec 2026: azelaic acid is no longer offered (a medicine); she is pointed to her doctor or pharmacist instead.
  check(`${p}: no azelaic acid, no leave-on salicylic acid; "ask your doctor or pharmacist" line`, !ids(r.am).includes('azelaic') && !ids(r.pm).includes('bha') && r.ask.some(x => /Pregnant, trying or breastfeeding: ask your doctor or pharmacist/.test(x)));
}
const minor = R.buildRoutine({ ...base, type: 'oily', concerns: ['breakouts', 'lines', 'dullness'] }, { minor: true, now: NOW });
check('under 18: no retinoid, no AHA', !ids(minor.pm).includes('retinoid') && !ids(minor.pm).includes('aha') && minor.notes.some(n => /parent or carer/.test(n)));
const rx = R.buildRoutine({ ...base, type: 'oily', concerns: ['breakouts'], rx: ['retinoid'] }, { now: NOW });
check('prescription retinoid: their own product in its place; nothing else active added', ids(rx.pm).includes('rx') && !ids(rx.pm).includes('retinoid') && !ids(rx.pm).includes('bha') && !ids(rx.am).includes('bpo'));
const tabs = R.buildRoutine({ ...base, type: 'oily', concerns: ['breakouts', 'pores'], rx: ['tablets'] }, { now: NOW });
check('tablets: gentle basics only and "prescriber first"', !tabs.nights.retinoid && !tabs.nights.acid && !ids(tabs.am).includes('bpo') && tabs.notes.some(n => /prescriber/.test(n)));
const basics = R.buildRoutine({ ...base, type: 'normal', concerns: ['none'] }, { now: NOW });
check('just the basics: cleanse, moisturise, SPF in the morning; cleanse and moisturise at night', ids(basics.am).join() === 'cleanse,moisturise,spf' && ids(basics.pm).join() === 'cleanse,moisturise');

// Retinoid build-up
check('build-up: 3 → 4 nights after 2 weeks, 5 after 4 weeks, capped at 7', R.retinoidNights(3, NOW - 15 * DAY, null, NOW) === 4 && R.retinoidNights(3, NOW - 29 * DAY, null, NOW) === 5 && R.retinoidNights(3, NOW - 200 * DAY, null, NOW) === 7);
check('build-up: a red or stinging day in the last week steps back one night (never below 1)', R.retinoidNights(3, NOW - 15 * DAY, NOW - 2 * DAY, NOW) === 3 && R.retinoidNights(1, null, NOW - DAY, NOW) === 1);
check('sensitive skin builds up to 4 nights at most', R.buildRoutine({ ...base, type: 'normal', sensitive: 'yes', concerns: ['lines'] }, { retinoidStart: NOW - 300 * DAY, now: NOW }).nights.retinoid === 4);
const late = R.buildRoutine({ ...base, type: 'oily', concerns: ['pores', 'lines'] }, { retinoidStart: NOW - 200 * DAY, now: NOW });
check('retinoid every night → the acid is dropped (and it says so)', late.nights.retinoid === 7 && late.nights.acid === 0 && late.notes.some(n => /too much/.test(n)));

// Today's steps
const mon = new Date(2026, 11, 7, 9).getTime(), tue = mon + DAY; // Monday 7 Dec 2026
const t1 = R.stepsFor(oily, mon), t2 = R.stepsFor(oily, tue);
check('today: retinoid only on its evenings', t1.pm.some(s => s.id === 'retinoid') !== t2.pm.some(s => s.id === 'retinoid'));
// 23 Dec 2026: there is no every-other-morning medicine wash any more; the morning cleanser is the same gentle one every day.
check('the morning wash is the same gentle cleanser every day', t1.am[0].short === t2.am[0].short && t1.am[0].id === 'cleanse');

// ---- Zones and the weak-link loop ----
const z = (o = {}) => ({ forehead: { scores: { shine: o.tz ?? 20, spots: 10, tone: 10, redness: 10 }, counts: { breakouts: o.chinSpots ? 0 : 0 } }, nose: { scores: { shine: o.tz ?? 20, spots: 10, tone: 10, redness: 10 }, counts: {} },
  cheekL: { scores: { shine: 15, spots: o.pig ?? 10, tone: 10, redness: o.red ?? 10 }, counts: {} }, cheekR: { scores: { shine: 15, spots: 10, tone: 10, redness: o.red ?? 10 }, counts: {} },
  chin: { scores: { shine: 10, spots: 10, tone: 10, redness: 10, breakouts: o.chinSpots ? 60 : 5 }, counts: { breakouts: o.chinSpots || 0 } } });
const chk = (daysAgo, o, lightOk = true) => ({ at: NOW - daysAgo * DAY, lightOk, zones: z(o) });
check('findings: shiny T-zone', R.findings(chk(0, { tz: 70 })).tzoneOil === 'T-zone');
check('findings: 3+ spots on the chin named by zone', R.findings(chk(0, { chinSpots: 4 })).breakouts === 'chin');
// 19 Dec 2026 (QK final brief §5: no breakout diagnosis from red spots, no medicated care from pixels): small red spots
// counted in a photo are an observation only. They never add a "breakouts" concern, a benzoyl peroxide wash or adapalene.
{ const spotsOnly = R.buildRoutine({ ...base, type: 'normal' }, { check: chk(0, { chinSpots: 5 }), now: NOW });
  check('photo red spots alone never add a breakouts concern, benzoyl peroxide or adapalene', !spotsOnly.concerns.breakouts && !spotsOnly.am.some(s => s.id === 'bpo') && !spotsOnly.pm.some(s => /adapalene/i.test(s.title || '')), JSON.stringify(spotsOnly.concerns));
  const spotsTwo = [chk(12, { chinSpots: 5 }), chk(1, { chinSpots: 6 })];
  check('photo red spots on two checks never trigger an automatic benzoyl peroxide adjustment', R.nextAdjustment(spotsTwo, { ...base, type: 'normal' }, {}, NOW).add?.rule !== 'breakouts');
  check('the zone finding still names where red spots were seen (observation only)', R.findings(chk(0, { chinSpots: 4 })).breakouts === 'chin' && /small red spots/.test(R.ZONE_RULES.find(r => r.id === 'breakouts').label)); }
check('zone findings add a concern the user did not tick', R.buildRoutine({ ...base, type: 'normal' }, { check: chk(0, { tz: 70 }), now: NOW }).concerns.oil === 'zone');
const A0 = { ...base, type: 'combination' };
check('loop: one check with T-zone shine → no change, no offer', R.nextAdjustment([chk(1, { tz: 70 })], A0, {}, NOW).add === null && R.nextAdjustment([chk(1, { tz: 70 })], A0, {}, NOW).offer === null);
// 23 Dec 2026: deliberate change (audit 04 fix 4). A photo reading alone never adds a product. Shine on two checks now
// makes an OFFER; the member's yes (answerOffer) is what changes the routine. Only the calming change applies by itself.
const two = [chk(12, { tz: 70 }), chk(1, { tz: 72 })], first = R.nextAdjustment(two, A0, {}, NOW);
check('loop: 2 checks with T-zone shine → an offer, nothing added', first.add === null && first.offer?.rule === 'tzoneOil' && /^Your last 2 checks showed shine on your T-zone/.test(first.offer.text) && /\?$/.test(first.offer.text), first.offer?.text);
check('loop: until she answers, the routine has no extra salicylic acid', !R.buildRoutine(A0, { check: two[1], adjust: [], now: NOW }).pm.some(s => s.id === 'bha' && s.freq.per === 3));
const state = { adjust: [] }, step = { add: R.answerOffer(state, first.offer, true, NOW) };
check('loop: "Try it" adds the adjustment', state.adjust.length === 1 && step.add.rule === 'tzoneOil' && !step.add.undone);
{ const st = { adjust: [] }; R.answerOffer(st, first.offer, false, NOW);
  check('loop: "Not now" changes nothing and is not offered again for 6 weeks', st.adjust[0].undone && R.nextAdjustment(two, A0, st, NOW + DAY).offer === null && !!R.nextAdjustment([chk(-50, { tz: 70 }), chk(-44, { tz: 70 })], A0, st, NOW + 45 * DAY).offer); }
{ const pg = [chk(12, { pig: 70 }), chk(1, { pig: 70 })], o = R.nextAdjustment(pg, A0, {}, NOW).offer;
  // 1 Jan 2027, deliberate change: dark spots and uneven tone are not shown to anyone (js/skinheld.js), so two scans never make this offer. A member's own answer still does the work (tests/skin-held.test.mjs).
  check('loop: pigmentation readings on 2 checks → no offer', o === null, o?.text);
  check('loop: an offer for an active held for a declared condition is not made', R.nextAdjustment(two, A0, {}, NOW, { held: new Set(['bha']) }).offer === null); }

check('loop: re-check set about 5 weeks later', Math.round((step.add.recheckAt - NOW) / DAY) === 35);
check('loop: shine, then clear, then shine → not 2 in a row → no change', R.nextAdjustment([chk(20, { tz: 70 }), chk(10, { tz: 20 }), chk(1, { tz: 70 })], A0, {}, NOW).offer === null);
check('loop: a check in poor light does not count', R.nextAdjustment([chk(12, { tz: 70 }), chk(1, { tz: 72 }, false)], A0, {}, NOW).offer === null);
check('loop: old checks (latest over 3 weeks ago) → no change', R.nextAdjustment([chk(40, { tz: 70 }), chk(30, { tz: 72 })], A0, {}, NOW).offer === null);

const adjusted = R.buildRoutine(A0, { check: two[1], adjust: state.adjust, now: NOW });
check('adjusted routine: salicylic acid on the T-zone 3 evenings a week', adjusted.pm.some(s => s.id === 'bha' && s.area === 'T-zone' && s.freq.per === 3));
check('loop: an active adjustment is not offered twice', R.nextAdjustment(two, A0, state, NOW + DAY).offer === null);
R.undo(state, step.add.id, NOW + DAY);
check('undo: the routine goes back', !R.buildRoutine(A0, { check: null, adjust: state.adjust, now: NOW }).pm.some(s => s.id === 'bha'));
check('undo: not offered again for 6 weeks, then allowed again', R.nextAdjustment(two, A0, state, NOW + 2 * DAY).offer === null && R.nextAdjustment([chk(-50, { tz: 70 }), chk(-44, { tz: 70 })], A0, state, NOW + 45 * DAY).offer?.rule === 'tzoneOil');
check('loop: never with a prescription', R.nextAdjustment(two, { ...A0, rx: ['cream'] }, {}, NOW).offer === null);
const red = [chk(12, { red: 70, tz: 70 }), chk(1, { red: 70, tz: 70 })], rs = R.nextAdjustment(red, A0, {}, NOW);
check('loop: redness and shine together → calm the routine first (applied at once), no acids offered on top', rs.add?.rule === 'redness' && rs.offer === null && R.nextAdjustment(red, A0, { adjust: [rs.add] }, NOW + DAY).offer === null);
const calm = R.buildRoutine({ ...A0, concerns: ['pores', 'lines'] }, { adjust: [rs.add], now: NOW });
check('calm routine: acids paused, retinoid one night fewer', calm.nights.acid === 0 && calm.nights.retinoid === 2);
check('pregnant + T-zone shine: niacinamide offered, not salicylic acid', /niacinamide/.test(R.nextAdjustment(two, { ...A0, preg: 'pregnant' }, {}, NOW).offer?.text || '') && !/salicylic/.test(R.nextAdjustment(two, { ...A0, preg: 'pregnant' }, {}, NOW).offer?.text || '') && R.nextAdjustment(two, { ...A0, preg: 'pregnant' }, {}, NOW, { has: ['niacinamide'] }).offer === null);
const rv = R.review({ ...step.add, undone: false }, [...two, chk(-36, { tz: 20 })], NOW + 37 * DAY), rvDue = R.review({ ...step.add, undone: false }, two, NOW + 36 * DAY);
check('re-check: due after 5 weeks with no new photo; then "less showing" once a clearer check comes in', rvDue.due && /take a skin photo/.test(rvDue.text) && rv.done && !rv.still);

// ---- Clash checker ----
const C = (items, who) => A.checkClashes(items, who).map(c => c.id);
check('retinol + glycolic acid on the same evening → clash', C([{ name: 'Retinol serum', when: 'pm', text: 'retinol' }, { name: 'Toner', when: 'pm', text: 'aqua, glycolic acid' }]).includes('retinoidAcid'));
check('retinol at night + AHA in the morning → no retinoid/acid clash', !C([{ name: 'Retinol serum', when: 'pm', text: 'retinol' }, { name: 'Toner', when: 'am', text: 'lactic acid' }, { name: 'SPF', when: 'am', text: 'SPF 50' }]).length);
check('tretinoin + benzoyl peroxide at the same time → benzoyl peroxide breaks it down', C([{ name: 'Tret', when: 'pm', text: 'tretinoin 0.025%' }, { name: 'BP gel', when: 'pm', text: 'benzoyl peroxide 2.5%' }]).includes('tretBpo'));
check('adapalene + benzoyl peroxide → fine (stable)', A.checkClashes([{ name: 'Gel', when: 'pm', text: 'adapalene' }, { name: 'Wash', when: 'pm', text: 'benzoyl peroxide' }, { name: 'SPF', when: 'am', text: 'zinc oxide' }]).every(c => c.level === 'ok'));
check('salicylic + glycolic same evening → pick one acid', C([{ name: 'A', when: 'pm', text: 'salicylic acid' }, { name: 'B', when: 'pm', text: 'glycolic acid' }]).includes('twoAcids'));
check('vitamin C + benzoyl peroxide in the morning → clash', C([{ name: 'C serum', when: 'am', text: 'l-ascorbic acid' }, { name: 'Wash', when: 'am', text: 'benzoyl peroxide' }]).includes('vitcBpo'));
check('retinoid in the morning → "retinoids go on at night"', C([{ name: 'Retinol', when: 'am', text: 'retinol' }]).includes('retinoidAm'));
check('retinoid without sunscreen → add SPF', C([{ name: 'Retinol', when: 'pm', text: 'retinol' }]).includes('noSpf'));
check('two retinoids → use one', C([{ name: 'A', when: 'pm', text: 'retinol' }, { name: 'B', when: 'pm', text: 'adapalene' }]).includes('twoRetinoids'));
check('one product listing two retinoid forms is not "two retinoids"', !C([{ name: 'A', when: 'pm', text: 'retinol, retinyl palmitate' }, { name: 'SPF', when: 'am', text: 'spf 30' }]).includes('twoRetinoids'));
const preg = A.checkClashes([{ name: 'Night cream', when: 'pm', text: 'aqua, retinol, niacinamide' }], { pregnant: true });
check('pregnant + retinoid → "stop", listed first', preg[0].id === 'pregRetinoid' && preg[0].level === 'stop');
check('tablets + acids → check with prescriber', C([{ name: 'Toner', when: 'pm', text: 'salicylic acid' }], { rx: ['tablets'] }).includes('rxTablets'));
check('vitamin C + niacinamide → fine', A.checkClashes([{ name: 'C', when: 'am', text: 'ascorbic acid' }, { name: 'N', when: 'am', text: 'niacinamide' }]).find(c => c.id === 'vitcNiacinamide')?.level === 'ok');
check('detection: INCI names and plain names', A.groupsOf('Aqua, Sodium Hyaluronate, Hydroxypinacolone Retinoate, Ceramide NP').join() === 'retinoid,ceramides,ha' && A.groupsOf('Vitamin C 15% serum').join() === 'vitc');
check('detection: citric acid (a pH adjuster) is not an AHA; "retinyl" is a retinoid', !A.groupsOf('citric acid').length && A.groupsOf('retinyl palmitate').includes('retinoid'));

// ---- Patterns ----
const feel = {}, life = {};
for (let i = 0; i < 16; i++) { const k = R.dayKey(NOW - i * DAY); feel[k] = { v: i % 2 ? 2 : 0 }; life[k] = { sleep: i % 2 ? 6 : 2, water: 6 }; }
const pf = R.feelPatterns(feel, life);
check('patterns: their own days, with counts, never a cause', pf && pf.lines.some(l => l.factor === 'sleep' && /after poorer sleep/.test(l.text)) && /not proof/.test(pf.basis), JSON.stringify(pf));
check('patterns: nothing below 10 rated days', R.feelPatterns(Object.fromEntries(Object.entries(feel).slice(0, 9)), life) === null);

// ---- Wording and sources ----
const SRC = JSON.parse(fs.readFileSync(new URL('../data/skin-routine-sources.json', import.meta.url)));
const used = [...Object.values(A.GUIDE).flatMap(g => g.src), ...A.CLASH_RULES.flatMap(r => r.src)];
check('every source id used exists in data/skin-routine-sources.json', used.every(id => SRC[id]?.url), used.filter(id => !SRC[id]).join());
const doc = fs.readFileSync(new URL('../docs/skin-routines-sources.md', import.meta.url), 'utf8');
check('docs/skin-routines-sources.md lists every clash rule and every ingredient', A.CLASH_RULES.every(r => doc.includes(`\`${r.id}\``)) && Object.keys(A.GUIDE).every(id => doc.includes(`\`${id}\``)));
const all = JSON.stringify([A.GUIDE, A.CLASH_RULES, R.QUESTIONS, R.ADJUST_TEXT, R.RED_FLAGS, oily, dry, rx, tabs, calm]);
check('no medical claims: no treat/cure/heal/prevent/diagnose/guarantee words', !/\b(treat(s|ment)?|cures?|heals?|prevents?|diagnos\w*|guarantee\w*|clinically proven)\b/i.test(all.replace(/Cosmetic guidance, not a diagnosis\./g, '').replace(/"slot":"treat"/g, '')), (all.match(/\b(treat(s|ment)?|cures?|heals?|prevents?|diagnos\w*|guarantee\w*)\b/i) || [])[0]);
check('no evidence labels in the text the app shows', !/evidence|Strong evidence|Moderate evidence/i.test(all));
check('British spelling (moisturise, colour)', !/moisturiz|\bcolor\b/i.test(all.replace(/choose-best-moisturizer/g, '')));
check('no proprietary skin typing system', !/baumann|fitzpatrick/i.test(all));

// 29 Dec 2026 (found by the Cycle chat): the Skin page suggested retinol to someone trying for a baby, and its summary built
// a routine from an old "No" after she said she is pregnant on another screen.
{
  globalThis.document ??= { addEventListener() {}, querySelector: () => null }; // the screen file listens for broken pictures as it loads
  const BP = await import('../js/beauty/profile.js'), LS = await import('../js/lifestage.js'), C = await import('../js/skincare.js'), UI = await import('../js/skin-ui.js');
  const scan = { at: NOW, zones: { forehead: { scores: { texture: 62, oil: 70, redness: 70, pigment: 70, breakouts: 70 } }, cheeks: { scores: { texture: 62, redness: 70 } } } };
  const who = (stage, saved = 'no') => { const S = { profile: { sex: 'female', age: 32 } }; if (stage) LS.setLifeStage(S.profile, 'card', { [stage]: true }); BP.beauty(S).skin.routine = { answers: { type: 'oily', sensitive: 'no', concerns: ['lines', 'breakouts'], preg: saved, rx: ['none'] } }; return S; };
  const asks = S => JSON.stringify(UI.useAvoidFor(S, scan).use), avoid = S => UI.useAvoidFor(S, scan).avoid;
  check('nobody planning: the Skin page may suggest retinol (so the tests below mean something)', /retin/i.test(asks(who(null))) && !avoid(who(null)).some(x => /retin/i.test(x)), asks(who(null)));
  for (const st of ['trying', 'pregnant', 'breastfeeding']) {
    const S = who(st);
    check(`${st}: no retinoid under Use, and it is named under Avoid`, !/retin/i.test(asks(S)) && avoid(S).some(x => /retin/i.test(x)), asks(S) + avoid(S));
    check(`${st} said on another screen beats an old "No" in the routine`, BP.routineAnswers(S).preg === st && !R.buildRoutine(BP.routineAnswers(S), { now: NOW }).nights.retinoid && who(st).beauty.skin.routine.answers.preg === 'no');
  }
  check('trying is never called pregnant', !/pregnan/i.test(JSON.stringify(UI.useAvoidFor(who('trying'), scan))));
  const Z = await import('../js/skinzones.js');
  for (const w of [{ pregnant: true }, { planning: true }]) check(`five other warnings never push the retinoid line off (${Object.keys(w)})`, /Retinoids/.test(Z.useAvoid({}, null, { ...w, type: 'oily', sensitive: true }).avoid[0]));
  // Every screen that asks for suggestions, or builds a routine, goes through the shared answers.
  const src = f => fs.readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
  const all = fs.readdirSync(new URL('../js/', import.meta.url)).filter(f => /^skin.*\.js$/.test(f)).map(src).join('\n');
  check('no skin screen calls recommend() without the planning rule', (all.match(/C\.recommend\(/g) || []).length === (all.match(/BP\.forPlanning\(C\.recommend\(/g) || []).length && /BP\.forPlanning\(C\.recommend\(/.test(all));
  check('no skin screen builds from the saved answers alone', !/buildRoutine\([^)]*\.answers/.test(all) && /routineAnswers\(S\)/.test(src('skin-ui.js')) && /routineAnswers\(X\.S\)/.test(src('skinroutine-ui.js')));
}

// 29 Dec 2026: PMOS told only in Cycle counts on the Skin screens; a pregnancy ended elsewhere stays ended.
{
  const BP = await import('../js/beauty/profile.js'), HP = await import('../js/health-profile.js'), SR = await import('../js/skin-rules.js');
  const S = { profile: { sex: 'female', age: 30 } };
  check('nothing declared: no condition', BP.conditions(S).size === 0);
  check('a condition in the health answers is read', BP.conditions({ profile: { healthFlags: ['pmos'] } }).has('pmos'));
  if (HP.setCycleConditions) { // comes with the Cycle branch
    HP.setCycleConditions(['pmos'], () => true);
    check('PMOS told only in Cycle reaches Skin, and holds what a health answer holds', BP.conditions(S).has('pmos') && [...SR.heldActives(BP.conditions(S), () => false)].join() === [...SR.heldActives(new Set(['pmos']), () => false)].join());
    check('...and is not saved, nor in the list that is sent', !/pmos/i.test(JSON.stringify(S)) && !HP.healthFlagsOf(S).has('pmos'));
    HP.setCycleConditions([]);
  }
  const src = f => fs.readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
  check('both skin screens read conditions from one place', ['skin-ui.js', 'skinroutine-ui.js'].every(f => /BP\.conditions\(/.test(src(f)) && !/healthFlagsOf/.test(src(f))));
  const P = { profile: {}, beauty: { skin: { routine: { answers: { type: 'dry', sensitive: 'no', concerns: ['none'], preg: 'pregnant', rx: ['none'] } } } } };
  const d = BP.routineAnswers(P); let told = BP.followPreg(null, undefined, P); told = BP.followPreg(d, told, P); check('open form: unchanged while nothing changed', d.preg === 'pregnant');
  d.preg = 'breastfeeding'; told = BP.followPreg(d, told, P); check('open form: her own new choice is kept', d.preg === 'breastfeeding');
  d.preg = 'pregnant'; P.beauty.skin.routine.answers.preg = 'no'; told = BP.followPreg(d, told, P); check('open form: a pregnancy ended elsewhere is not put back', d.preg === 'no');
  P.profile.lifeStageFrom = { card: { pregnant: true } }; BP.followPreg(d, told, P); check('open form: a pregnancy told elsewhere is picked up', d.preg === 'pregnant');
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
