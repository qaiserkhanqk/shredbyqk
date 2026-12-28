// Skin rule register (js/skin-rules.js), the ranked summary (js/skin-summary.js) and the paid-placement gate.
// Run: node tests/skin-rules.test.mjs
import fs from 'node:fs';
import * as SR from '../js/skin-rules.js';
import * as SS from '../js/skin-summary.js';
import * as R from '../js/skinroutine.js';
import * as A from '../js/skinactives.js';
import * as C from '../js/skincare.js';
import * as H from '../js/hair.js';
import * as E from '../js/beauty/evidence.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const DAY = 864e5, NOW = new Date(2026, 11, 23, 9).getTime();
const MED = /benzoyl|adapalene|azelaic|tretinoin|hydroquinone|minoxidil|ketoconazole|coal tar/i;
const BANNED = /\b(accurate|validated|diagnose[sd]?|treat(s|ed|ment)?|cure[sd]?|unlock|elevate|revolutionise|game-changer)\b/i;

// ---- The register ----
check('register: no rule is reviewed (only a named dermatologist may fill it)', SR.SKIN_RULES.every(r => !SR.ruleApproved(r.id) && SR.RULE_REVIEW[r.id].status === 'not-reviewed' && SR.RULE_REVIEW[r.id].by === null));
check('register: every rule has an id, wording, when, a basis P or J and a source', SR.SKIN_RULES.every(r => r.id && r.wording && r.when && ['P', 'J'].includes(r.basis) && r.source) && new Set(SR.SKIN_RULES.map(r => r.id)).size === SR.SKIN_RULES.length);
check('register: no rule wording names a medicine or uses a banned word', SR.SKIN_RULES.every(r => !MED.test(r.wording) && !BANNED.test(r.wording)), SR.SKIN_RULES.filter(r => MED.test(r.wording) || BANNED.test(r.wording)).map(r => r.id).join());
check('register: source code holds an empty REVIEWED map', /const REVIEWED = Object\.freeze\(\{\}\);/.test(fs.readFileSync(new URL('../js/skin-rules.js', import.meta.url), 'utf8')));
check('medicines: every UAE medicine ingredient is recognised', E.MEDICINE_INGREDIENTS.every(SR.isMedicine) && !SR.isMedicine('niacinamide') && !SR.isMedicine('retinoid'));
check('ask lines start "A pharmacist or dermatologist can advise on"', /^A pharmacist or dermatologist can advise on/.test(SR.ASK.breakouts) && /^A pharmacist or dermatologist can advise on/.test(SR.ASK.pigment));

// ---- Declared conditions hold leave-on actives until reviewed ----
check('no declared condition → nothing held', SR.heldActives(new Set()).size === 0 && SR.heldActives(new Set(['veg', 'lowSun'])).size === 0);
const held = SR.heldActives(new Set(['meds']));
check('a regular medicine or a condition → retinol, vitamin C and acids held', ['retinoid', 'vitc', 'bha', 'aha'].every(x => held.has(x)) && SR.heldActives(new Set(['kidney'])).has('retinoid') && SR.heldActives(new Set(['thyroid'])).has('bha'));
check('a reviewed rule is released', !SR.heldActives(new Set(['meds']), id => id === 'skin.retinol').has('retinoid') && SR.heldActives(new Set(['meds']), id => id === 'skin.retinol').has('bha'));
const A1 = { type: 'oily', sensitive: 'no', concerns: ['breakouts', 'pores', 'lines', 'pigment'], preg: 'no', rx: ['none'] };
const free = R.buildRoutine(A1, { now: NOW }), hr = R.buildRoutine(A1, { now: NOW, held });
check('without a condition the routine has cosmetic retinol and an acid', free.pm.some(s => s.id === 'retinoid') && free.nights.acid > 0 && free.held.length === 0);
check('with a declared condition: no retinol, acids or vitamin C; basics and niacinamide stay', !hr.pm.some(s => ['retinoid', 'bha', 'aha'].includes(s.id)) && !hr.am.some(s => s.id === 'vitc') && hr.am.some(s => s.id === 'spf') && hr.am.some(s => s.id === 'niacinamide') && hr.nights.retinoid === 0 && hr.nights.acid === 0);
check('with a declared condition: one line says which actives to ask about', hr.ask.some(x => /You told us about a health condition or a regular medicine\. A pharmacist or dermatologist can advise on whether these suit you: /.test(x) && /retinol/.test(x) && /salicylic acid/.test(x)), hr.ask.join(' | '));
check('a hold never removes the pregnancy rule or the prescription rule', R.buildRoutine({ ...A1, preg: 'pregnant' }, { now: NOW, held }).left.some(l => /Retinoids are left out/.test(l)) && R.buildRoutine({ ...A1, rx: ['retinoid'] }, { now: NOW, held }).pm.some(s => s.id === 'rx'));

// ---- No medicine anywhere in what the app suggests ----
const all = [];
for (const type of ['oily', 'dry', 'combination', 'normal']) for (const sensitive of ['no', 'yes']) for (const preg of ['no', 'pregnant', 'breastfeeding']) for (const minor of [false, true]) {
  const r = R.buildRoutine({ type, sensitive, preg, rx: ['none'], concerns: ['breakouts', 'pigment', 'oil', 'pores', 'lines', 'dullness', 'redness'] }, { now: NOW, minor, adjust: [{ rule: 'breakouts' }, { rule: 'pigment' }, { rule: 'tzoneOil' }] });
  all.push(JSON.stringify([r.am, r.pm, r.notes, r.left, r.guide]));
}
check('routine: no medicine in any step, note or guide, including old saved adjustments', all.every(t => !MED.test(t)), all.find(t => MED.test(t))?.slice(0, 200));
check('routine guide ids never point at a medicine entry', ['oily', 'dry'].every(type => R.buildRoutine({ type, sensitive: 'no', preg: 'no', rx: ['none'], concerns: ['breakouts', 'pigment'] }, { now: NOW }).guide.every(g => !A.GUIDE[g]?.medicine)));
check('how-to guide: medicine entries are marked, cosmetic entries name no medicine', A.GUIDE.bpo.medicine && A.GUIDE.azelaic.medicine && !/adapalene/i.test(A.GUIDE.retinoid.name));
check('offer and accepted wording names no medicine', Object.values({ ...R.ADJUST_TEXT, ...R.ACCEPTED_TEXT }).every(t => !MED.test(t)));
const rec = C.recommend({ type: 'oily', sensitive: false, typeWhy: ['x'], concerns: { tone: 'uneven tone', spots: 'dark spots', breakouts: 'small red spots', pores: 'dots', shine: 'shine', texture: 't', redness: 'r', underEye: 'u' } });
check('skin check advice: no medicine ingredient; pharmacist lines present', !rec.ingredients.some(i => MED.test(`${i.id} ${i.title} ${i.body}`)) && rec.notes.filter(n => /A pharmacist or dermatologist can advise on/.test(n)).length === 2);
check('skin check advice: under-eye line says the camera cannot tell the cause', rec.notes.some(n => /The camera cannot tell which/.test(n)));
const hp = H.plan({ concerns: ['flaking'], styling: [], other: [], recent: [] }, { region: 'gulf' });
const flakes = hp.find(c => c.id === 'flakes');
check('hair: flakes card says "an anti-dandruff shampoo from a pharmacy" and names no ingredient', !!flakes && /anti-dandruff shampoo from a pharmacy/.test(flakes.text || flakes.body) && !/zinc pyrithione|selenium|ketoconazole/i.test(JSON.stringify(flakes)), JSON.stringify(flakes)?.slice(0, 200));

// ---- Paid placement ----
check('paid placement: off in effect (no catalogue, no approval record)', E.SPONSORED_ON === false && E.PRODUCTS.length === 0 && E.SPONSORED_APPROVAL.ref === null);

// ---- The ranked summary ----
const z = (o = {}) => Object.fromEntries(['forehead', 'nose', 'cheekL', 'cheekR', 'chin'].map(id => [id, { scores: { shine: ['forehead', 'nose'].includes(id) ? (o.tz ?? 20) : 15, spots: 10, tone: o.tone ?? 10, redness: id.startsWith('cheek') ? (o.red ?? 10) : 10, texture: 10 }, counts: {} }]));
const light = { L: 60, side: 2, warm: 1 };
const chk = (daysAgo, o) => ({ id: daysAgo, at: NOW - daysAgo * DAY, lightOk: true, light, zones: z(o) });
const none = SS.skinSummary({ checks: [], now: NOW });
check('summary: no photo → empty, asks for a first photo', none.empty && none.see.length === 0 && /first skin photo/.test(none.recheck.text) && none.recheck.due);
const inputs = { sleepPoor: true, stress: 'run', glycaemicHigh: true, dairyHigh: null, uv: 9, waterLow: null, cycle: { day: null, daysToNext: 3 } };
const sum = SS.skinSummary({ checks: [chk(40, { tz: 40, red: 60 }), chk(2, { tz: 70, red: 30 })], inputs, answers: { ...A1 }, routine: free, flags: new Set(), now: NOW });
check('summary: "what we see" is at most 3 visible signs, strongest first', sum.see.length >= 1 && sum.see.length <= 3 && sum.see[0].id === 'shine' && /Visible shine/.test(sum.see[0].text), JSON.stringify(sum.see));
check('summary: change since a comparable photo is shown per sign', sum.see.find(s => s.id === 'shine')?.change === 'more visible' && /^Since /.test(sum.since) && /redness less visible/.test(sum.since), `${sum.since} ${JSON.stringify(sum.see)}`);
check('summary: "may be contributing" is ranked, at most 3, each with a source', sum.may.length === 3 && sum.may.every(m => m.source && ['R', 'J'].includes(m.basis)) && sum.may[0].id === 'cycle', sum.may.map(m => m.id).join());
check('summary: every contributing line is hedged, never a cause', sum.may.every(m => !/\bcauses?\b|\bbecause\b|\bis due to\b/i.test(m.text) || /cannot show cause/.test(m.text)));
check('summary: "try for 4 weeks" has at most 3 items, sunscreen first, no medicine', sum.try.length <= 3 && sum.try[0].id === 'spf' && sum.try.every(t => !MED.test(t.text)), JSON.stringify(sum.try));
check('summary: the re-check date is 4 weeks after the last photo', Math.round((sum.recheck.dueAt - (NOW - 2 * DAY)) / DAY) === 28 && !sum.recheck.due && /Next photo/.test(sum.recheck.text));
check('summary: re-check is due after 4 weeks', SS.skinSummary({ checks: [chk(30, {})], now: NOW }).recheck.due);
check('summary: dermatologist lines always present', sum.doctor.length >= 3 && [...sum.doctor, ...sum.doctorMore].some(x => /mole or spot that changes/.test(x)));
check('summary: unknown inputs are listed, never treated as bad', sum.unknown.includes('food') === false && SS.skinSummary({ checks: [chk(2, {})], inputs: {}, now: NOW }).unknown.join() === 'sleep,stress,food,sun' && SS.skinSummary({ checks: [chk(2, {})], inputs: {}, now: NOW }).may.length === 0);
check('summary: with no routine yet it points to the 5 questions', SS.skinSummary({ checks: [chk(2, {})], now: NOW }).try.some(t => t.go === 'skinroutine'));
check('summary: declared PCOS with breakouts → "your doctor can advise", no condition named from the photo', SS.skinSummary({ checks: [chk(2, {})], answers: { concerns: ['breakouts'] }, flags: new Set(['pmos']), now: NOW }).doctor.some(x => /You told us about PCOS/.test(x)) && !SS.skinSummary({ checks: [chk(2, {})], answers: { concerns: ['breakouts'] }, flags: new Set(), now: NOW }).doctor.some(x => /PCOS/.test(x)));
check('summary: a regular medicine → "ask your pharmacist"', SS.skinSummary({ checks: [chk(2, {})], flags: new Set(['meds']), now: NOW }).doctor.some(x => /Ask your pharmacist whether yours can/.test(x)));
check('summary: under-18s get no PCOS or medicine line', !SS.skinSummary({ checks: [chk(2, {})], answers: { concerns: ['breakouts'] }, flags: new Set(['pmos', 'meds']), minor: true, now: NOW }).doctor.some(x => /PCOS|pharmacist whether/.test(x)));
// Learning: what an accepted change did, each reversible
const adj = { id: 'a1', rule: 'tzoneOil', area: 'T-zone', at: NOW - 40 * DAY, recheckAt: NOW - 5 * DAY, undone: false };
const less = SS.skinSummary({ checks: [chk(50, { tz: 70 }), chk(45, { tz: 70 }), chk(3, { tz: 20 })], adjust: [adj], now: NOW });
check('learning: a change followed by less shine is reported and kept, with a way out', less.learned[0]?.result === 'less' && /less shine/.test(less.learned[0].text) && less.learned[0].undo === true, JSON.stringify(less.learned));
const same = SS.skinSummary({ checks: [chk(50, { tz: 70 }), chk(45, { tz: 70 }), chk(3, { tz: 70 })], adjust: [adj], now: NOW });
check('learning: no visible change → said plainly, and a pharmacist or dermatologist line leads the doctor list', same.learned[0]?.result === 'same' && /A pharmacist or dermatologist can advise on what to try next/.test(same.doctor[0]));
check('learning: before the re-check it says when; when due it asks for a photo', SS.skinSummary({ checks: [chk(2, {})], adjust: [{ ...adj, recheckAt: NOW + 9 * DAY }], now: NOW }).learned[0].result === 'waiting' && SS.skinSummary({ checks: [chk(30, { tz: 70 })], adjust: [adj], now: NOW }).learned[0].result === 'due');
check('learning: an undone change is not listed', SS.skinSummary({ checks: [chk(2, {})], adjust: [{ ...adj, undone: true }], now: NOW }).learned.length === 0);
const text = JSON.stringify([sum, less, same, none, SS.MAY_RULES]);
check('summary: no banned word, no medicine, "not a diagnosis" footer', !BANNED.test(text.replace(/not a diagnosis/gi, '')) && !MED.test(text) && /not a diagnosis/.test(sum.footer), (text.match(BANNED) || [])[0]);

// ---- The dermatologist pack matches the code ----
const pack = fs.readFileSync(new URL('../docs/clinical-review/skin-hair.md', import.meta.url), 'utf8');
check('pack: every rule id and its exact wording is in docs/clinical-review/skin-hair.md', SR.SKIN_RULES.every(r => pack.includes(`\`${r.id}\``) && pack.includes(r.wording)), SR.SKIN_RULES.filter(r => !pack.includes(r.wording)).map(r => r.id).join());
check('pack: a blank reviewer line per rule, and none filled in', (pack.match(/Reviewed by: _{10,}/g) || []).length >= SR.SKIN_RULES.length && !/Reviewed by: [A-Za-z]/.test(pack));
check('pack: lists the medicines the app never suggests and the judgement cut-offs', E.MEDICINE_INGREDIENTS.every(m => pack.includes(m)) && /\[J\]/.test(pack));

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
