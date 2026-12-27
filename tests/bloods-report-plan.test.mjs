// "Your plan from this report" (js/bloods-report-plan.js, js/bloods-guards.js) and the sign-off pack
// (docs/clinical-review/bloods.md). Run: TZ=Asia/Dubai node tests/bloods-report-plan.test.mjs
// 27 Dec 2026, deliberate: blood results may now change the plan (js/bloods-switch.js). This file keeps testing the switched-off
// app through tests/helpers/bloods-off.mjs, with every assertion unchanged. The switched-on app: tests/bloods-switch.test.mjs.
import fs from 'node:fs';
import { RPOFF as RP } from './helpers/bloods-off.mjs';
import * as G from '../js/bloods-guards.js';
import * as BP from './helpers/bloods-off.mjs';
import * as B from '../js/bloods.js';
import { RULES, RULE_REVIEW, ruleApproved } from '../js/bloods-rules.js';
import { reportPlanHTML } from '../js/bloods-report-plan-ui.js';

let fails = 0; const ok = (n, c, got) => { if (!c) { fails++; console.log(`FAIL ${n}${got !== undefined ? ' — ' + JSON.stringify(got).slice(0, 400) : ''}`); } else console.log(`ok   ${n}`); };
const DAY = 864e5, NOW = new Date(2026, 11, 20, 9).getTime();
const e = (id, si, x = {}, ago = 5) => ({ id, si, value: si, unit: B.marker(id).units[0], at: NOW - ago * DAY, ...x });
const S0 = (bloods, profile = {}) => ({ profile: { sex: 'female', ...profile }, longevity: { bloods } });
const BANNED = /\b(accurate|validated|diagnose[sd]?|treat(s|ed|ment)?|cure[sd]?|unlock|elevate|revolutionise|game-changer)\b/i;

/* ---- the gate stays shut ---- */
ok('no rule has a recorded review (the register is never filled from code)', Object.values(RULE_REVIEW).every(r => r.status === 'not-reviewed' && r.by === null));

/* ---- one joined-up plan ---- */
const S = S0([e('hba1c', 6.1, { lo: 4, hi: 5.6 }), e('vitd', 30, { lo: 50, hi: 125 }), e('hb', 105, { lo: 120, hi: 150 }), e('tsh', 6, { lo: 0.4, hi: 4 }), e('ldl', 3.9), e('glucose', 12, { lo: 3.9, hi: 5.5 })]);
const P = RP.reportPlan(S, NOW), by = Object.fromEntries(P.items.map(i => [i.rule, i]));
ok('every out-of-range marker is in the plan', ['hba1c', 'vitd', 'hb', 'tsh', 'glucose'].every(r => by[r]), P.items.map(i => i.rule));
ok('urgent first, then doctor-only, then suggestions', P.items[0].kind === 'urgent' && P.items.findIndex(i => i.kind === 'doctor') < P.items.findIndex(i => i.kind === 'plan'), P.items.map(i => i.kind));
ok('HbA1c: all four levers considered; food and movement filled', by.hba1c.levers.food.length === 2 && by.hba1c.levers.movement.length === 2 && Array.isArray(by.hba1c.levers.training) && Array.isArray(by.hba1c.levers.recovery), by.hba1c.levers);
ok('haemoglobin low: food, training and recovery', by.hb.levers.food.length === 1 && by.hb.levers.training.length === 1 && by.hb.levers.recovery.length === 1);
ok('each suggestion has why, a source and a status', P.items.flatMap(i => Object.values(i.levers).flat()).every(x => x.why && x.source && ['J', 'P'].includes(x.basis) && x.status === 'note'));
ok('unreviewed → "Waiting for clinical review"; nothing is "in plan"', P.items.every(i => !i.review.approved && /Waiting for clinical review/.test(i.review.text)));
ok('the one plain review line', /join your plan once a clinician has reviewed the rules/.test(P.reviewLine) && !P.allReviewed);
ok('doctor-only marker (TSH): doctor line, no lever', by.tsh.kind === 'doctor' && Object.values(by.tsh.levers).flat().length === 0 && /see your doctor/.test(by.tsh.doctor[0]));
ok('urgent marker (glucose 12): doctor soon, no lever', by.glucose.kind === 'urgent' && Object.values(by.glucose.levers).flat().length === 0 && /soon/.test(by.glucose.doctor[0]));
ok('a result with no lab range gets no suggestion; it waits for the range', !by.ldl && P.waiting.some(x => x.rule === 'ldl' && x.reason === 'range'));
ok('each item says what to re-test and when', P.items.every(i => i.retest.weeks >= 8 && i.retest.weeks <= 12 && /Re-test/.test(i.retest.text) && i.retest.at >= NOW + 14 * DAY));
ok('ferritin never appears (private review only)', !RP.reportPlan(S0([e('ferritin', 8, { lo: 15, hi: 150 })]), NOW).items.length);
ok('a result over a year old waits for a new test', RP.reportPlan(S0([e('vitd', 30, { lo: 50, hi: 125 }, 400)]), NOW).waiting[0]?.reason === 'old');
ok('testosterone rule is for men only', !RP.reportPlan(S0([e('testo', 0.1, { lo: 0.3, hi: 2.4 })]), NOW).items.length);
ok('nothing to show → empty', RP.reportPlan(S0([e('vitd', 90, { lo: 50, hi: 125 })]), NOW).empty && reportPlanHTML(S0([]), NOW) === '');
ok('lever counts', RP.leverCounts(P).food >= 3 && RP.leverCounts(P).movement >= 2);
ok('building the view changes nothing in the saved plan', !S.bloodPlan);

/* ---- conditions and medicines ---- */
const hold = (profile, rule, action, extra = {}) => { const s = S0([e('hba1c', 6.1, { lo: 4, hi: 5.6 }), e('hb', 105, { lo: 120, hi: 150 }), e('vitd', 30, { lo: 50, hi: 125 })], profile); Object.assign(s, extra); const p = RP.reportPlan(s, NOW); return { p, x: Object.values(p.items.find(i => i.rule === rule).levers).flat().find(x => x.id === action), i: p.items.find(i => i.rule === rule) }; };
ok('kidney condition holds food suggestions behind "ask first"', hold({ healthFlags: ['kidney'] }, 'hba1c', 'lessSugar').x.status === 'ask' && /kidney doctor or dietitian/.test(hold({ healthFlags: ['kidney'] }, 'hba1c', 'lessSugar').x.ask));
ok('kidney condition leaves movement as it was', hold({ healthFlags: ['kidney'] }, 'hba1c', 'walkAfterMeals').x.status === 'note');
ok('regular medicine holds sugar-related food and movement', hold({ meds: ['metformin'] }, 'hba1c', 'lessSugar').x.status === 'ask' && hold({ meds: ['metformin'] }, 'hba1c', 'easyCardio').x.status === 'ask');
ok('regular medicine: "never stop or change a medicine" caution', hold({ meds: ['x'] }, 'vitd', 'vitDFoods').i.cautions.some(c => /Never stop or change a medicine/.test(c)) && hold({ meds: ['x'] }, 'vitd', 'vitDFoods').x.status === 'note');
ok('pregnancy holds every lever, and kaleji is called out', (() => { const h = hold({ healthFlags: ['pregnant'] }, 'hb', 'ironFoods'); return Object.values(h.i.levers).flat().every(x => x.status === 'ask') && h.i.cautions.some(c => /kaleji/.test(c)); })());
ok('heart or BP condition holds new cardio only', hold({ health: { bpMeds: true } }, 'hba1c', 'easyCardio').x.status === 'ask' && hold({ healthFlags: ['heart'] }, 'hba1c', 'walkAfterMeals').x.status === 'note');
ok('vegetarian: a caution, not a hold', hold({}, 'hb', 'ironFoods', { food: { supp: { flags: ['veg'] } } }).x.status === 'note' && hold({}, 'hb', 'ironFoods', { food: { supp: { flags: ['veg'] } } }).i.cautions.some(c => /vegetarian/.test(c)));
ok('declared conditions are named; none declared says so', hold({ healthFlags: ['kidney'] }, 'hb', 'ironFoods').p.declared.includes('Kidney disease') && hold({}, 'hb', 'ironFoods').p.answered === false);
ok('a guard only holds or cautions: every guard has text and levers', G.GUARDS.every(g => g.text && g.levers.length && typeof g.hold === 'boolean'));

/* ---- a held change never reaches the plan, even after review; lifting the flag releases it ---- */
{
  const s = S0([e('hba1c', 6.1, { lo: 4, hi: 5.6 })], { healthFlags: ['kidney'] });
  BP.update(s, NOW); BP.decide(s, 'accept', null, {}, NOW);
  const all = () => true;
  ok('kidney: accepted food changes are held out of the plan with a stand-in review', BP.applied(s.bloodPlan, all).every(c => c.area !== 'food') && BP.applied(s.bloodPlan, all).some(c => c.action === 'walkAfterMeals'), BP.applied(s.bloodPlan, all).map(c => c.key));
  ok('held changes are listed with the notes', BP.notesOnly(s.bloodPlan, all).some(c => c.held === 'g-kidney'));
  s.profile.healthFlags = []; BP.update(s, NOW + 1000);
  ok('flag removed → the hold lifts (reversible)', BP.applied(s.bloodPlan, all).some(c => c.area === 'food') && Object.values(s.bloodPlan.changes).every(c => !c.held));
  ok('in the app nothing is applied (no review recorded)', BP.applied(s.bloodPlan).filter(c => c.area !== 'nudge').length === 0);
}
/* ---- safer-by-default behaviour stays live ---- */
{
  const s = S0([e('glucose', 12, { lo: 3.9, hi: 5.5 })]); BP.update(s, NOW);
  ok('urgent hold is on, and the view shows it', BP.holdActive(s.bloodPlan, NOW) && RP.reportPlan(s, NOW).hold === true && /No increase in training/.test(reportPlanHTML(s, NOW)));
}

/* ---- screen text ---- */
const html = reportPlanHTML(S, NOW);
ok('the card: title, review line, four lever labels, re-test, not a diagnosis', /Your plan from this report/.test(html) && /id="brpReview"/.test(html) && ['Food', 'Training', 'Movement', 'Recovery and sleep'].every(l => html.includes(`>${l}<`)) && /data-brpretest/.test(html) && /Not a diagnosis/.test(html));
ok('no banned word in the card, the actions or the guards', !BANNED.test(html.replace(/<[^>]+>/g, ' ')) && !Object.values(RP.ACTION_INFO).some(a => BANNED.test(a.why + a.source.text)) && !G.GUARDS.some(g => BANNED.test(g.text)), (html.replace(/<[^>]+>/g, ' ').match(BANNED) || [])[0]);
ok('no medicine or dose is suggested', !/\b\d+\s?(mg|mcg|µg|IU)\b/.test(html.replace(/<details class="more-list">[\s\S]*?<\/details>/g, '')) && !/metformin|statin|tablet/i.test(html));
ok('the card is short: under 1,400 characters of visible text before any fold is opened', html.replace(/<details class="more-list"[\s\S]*?<\/details>/g, '').replace(/<details class="brp-item" (?!.*? open)[\s\S]*?<\/details>/g, m => m.match(/<summary>[\s\S]*?<\/summary>/)[0]).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').length < 1400);

/* ---- sources: every action and every rule number is cited or labelled [J] ---- */
const actionIds = new Set(RULES.flatMap(r => ['low', 'high'].flatMap(s => Object.values(r[s] || {}).flat())).filter(a => a.area !== 'nudge').map(a => a.id));
ok('every action has a lever, a why and a source', [...actionIds].every(id => G.LEVER_OF[id] && RP.ACTION_INFO[id]?.why && RP.ACTION_INFO[id]?.source.text), [...actionIds].filter(id => !G.LEVER_OF[id] || !RP.ACTION_INFO[id]));
ok('every rule has range sources; each [P] names a PMID or DOI', RULES.every(r => RP.MARKER_SOURCES[r.id]?.range) && Object.values(RP.MARKER_SOURCES).flatMap(m => [m.range, m.preferred, m.urgent, m.retest]).filter(Boolean).every(x => x.basis === 'J' || /PMID \d+|doi:/.test(x.ref || '')));
ok('every urgent line in js/bloods.js is on a source list', B.MARKERS.filter(m => m.urgent || m.review).every(m => RP.URGENT_OTHER[m.id] || RULES.some(r => r.markers.includes(m.id) && RP.MARKER_SOURCES[r.id]?.urgent)), B.MARKERS.filter(m => (m.urgent || m.review) && !RP.URGENT_OTHER[m.id] && !RULES.some(r => r.markers.includes(m.id) && RP.MARKER_SOURCES[r.id]?.urgent)).map(m => m.id));

/* ---- the sign-off pack matches the code ---- */
const doc = fs.readFileSync(new URL('../docs/clinical-review/bloods.md', import.meta.url), 'utf8');
const rows = RP.reviewRows();
ok('the pack lists every rule id', rows.every(r => doc.includes('`' + r.id + '`')), rows.filter(r => !doc.includes('`' + r.id + '`')).map(r => r.id));
ok('the pack carries the exact member wording of every suggestion', rows.every(r => r.wording.every(t => doc.includes(t))), rows.flatMap(r => r.wording).filter(t => !doc.includes(t)));
ok('the pack lists every guard with its wording', G.GUARDS.every(g => doc.includes('`' + g.id + '`') && doc.includes(g.text)));
ok('every reviewer line in the pack is blank', !/Reviewed by:\s*\S/.test(doc.replace(/Reviewed by: _+/g, '')) && /Reviewed by: _{5,}/.test(doc));
ok('the pack says the register is empty and where it is', /js\/bloods-rules\.js/.test(doc) && /REVIEWED/.test(doc));
ok('ruleApproved is false for every rule', RULES.every(r => !ruleApproved(r.id)));
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
