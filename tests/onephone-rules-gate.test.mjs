// One-phone brief §4 (QK, 22 Dec 2026): "Review all coaching rules including the 17 unreviewed. Unapproved rules must
// not change training, calories, supplements, treatment or rehab. Preserve practitioner restrictions. Provide reason,
// choice and undo. Never show a clinician signature or reviewed status without genuine review."
// Run: TZ=Asia/Dubai node tests/onephone-rules-gate.test.mjs
// 27 Dec 2026, deliberate: blood results may now change the plan (js/bloods-switch.js). This file keeps testing the switched-off
// app through tests/helpers/bloods-off.mjs, with every assertion unchanged. The switched-on app: tests/bloods-switch.test.mjs.
import * as BP from './helpers/bloods-off.mjs';
import * as B from '../js/bloods.js';
import { RULES, RULE_REVIEW, RULES_REVIEW, ruleApproved } from '../js/bloods-rules.js';
import { LIB } from '../js/library.js';
import { readFileSync } from 'node:fs';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; if (!c) console.log(`FAIL ${n}${d !== '' ? '  — ' + JSON.stringify(d).slice(0, 400) : ''}`); };
const NOW = Date.UTC(2026, 11, 22, 8), DAY = 864e5;
const e = (id, si, x = {}) => ({ id, si, unit: B.marker(id).units[0], value: si, at: NOW - 3 * DAY, via: 'typed', ...x });
const person = bloods => ({ profile: { sex: 'male', age: 40 }, longevity: { bloods } });
const metabolic = () => person([e('hba1c', 6.8, { hi: 6.4 }), e('glucose', 7.5, { lo: 3.9, hi: 6.9 }), e('tg', 2.6, { hi: 1.7 }), e('hscrp', 5, { hi: 3 }), e('hb', 11, { lo: 13, hi: 17 })]);
const items = [['squat', 3, 8, 90], ['rdl', 3, 8, 90], ['lunge', 3, 10, 60], ['plank', 3, '30s', 45]];
const sessions = (S, x = {}) => [0, 1, 2, 3].map(d => BP.forSession(items, S.bloodPlan, LIB, { dayIndex: d, planLen: 4, have: ['bodyweight', 'dumbbell', 'barbell'], ...x }));

/* 1. The review record */
ok('there are 17 blood coaching rules and each has a review record', RULES.length === 17 && RULES.every(r => RULE_REVIEW[r.id]), RULES.length);
ok('none is recorded as reviewed (no clinician has signed any of them)', RULES.every(r => RULE_REVIEW[r.id].status === 'not-reviewed' && RULE_REVIEW[r.id].by === null && !ruleApproved(r.id)), RULES.filter(r => ruleApproved(r.id)).map(r => r.id));
ok('a record can only say approved when it names who and when', Object.values(RULE_REVIEW).every(r => r.status !== 'approved' || (r.by && r.on)));
ok('an unknown rule is never treated as approved', !ruleApproved('nope') && !ruleApproved(undefined));
ok('the overall status shown to the person is still "not reviewed"', RULES_REVIEW.status === 'not-reviewed');

/* 2. Accepted suggestions from unreviewed rules change nothing */
{
  const S = metabolic(); BP.update(S, NOW);
  const P = BP.preview(S), all = P.groups.flatMap(g => g.items);
  ok('the preview is marked for information only, every line of it', P.infoOnly === true && all.length > 0 && all.every(i => i.infoOnly), all.map(i => [i.id, i.infoOnly]));
  ok('each line still gives its reason', all.every(i => i.reasons.length && i.reasons.every(Boolean)));
  const before = JSON.stringify(sessions(S).map(r => r.items));
  const acc = BP.decide(S, 'accept', null, {}, NOW);
  ok('the person can still keep them (choice)', acc.accepted.length > 0);
  const days = sessions(S);
  ok('training: no session changes (no cardio added, no lighter day, same sets)', JSON.stringify(days.map(r => r.items)) === before && days.every(r => !r.cardio && !r.lighter && !r.notes.length), days.map(r => [r.cardio, r.lighter]));
  const fb = BP.foodBias(S);
  ok('meals: no dish is preferred or avoided and no tip is added', fb.prefer.size === 0 && fb.less.size === 0 && !fb.dishes.length && !fb.avoid.length && !fb.tips.length, { d: fb.dishes, t: fb.tips });
  const plan = { meals: [{ options: [{ items: [{ id: 'roti', g: 100 }] }, { items: [{ id: 'qeema', g: 150 }] }] }] };
  ok('diet plan: order and amounts unchanged', JSON.stringify(BP.rankPlan(JSON.parse(JSON.stringify(plan)), fb)) === JSON.stringify(plan));
  ok('today: no recovery note is added to the workout', BP.todayNotes(S.bloodPlan).length === 0);
  ok('nothing is listed as applied; everything kept is listed as a note', BP.applied(S.bloodPlan).length === 0 && BP.notesOnly(S.bloodPlan).length === acc.accepted.filter(k => S.bloodPlan.changes[k].area !== 'nudge').length && BP.notesOnly(S.bloodPlan).length > 0);
  const k = BP.notesOnly(S.bloodPlan)[0].key;
  ok('a kept note can be removed again (undo)', BP.undo(S, k) && !BP.active(S.bloodPlan).some(c => c.key === k));
  ok('the same accepted changes DO apply once their rules are reviewed (the gate, not a broken feature)', sessions(S, { approved: () => true }).some(r => r.cardio || r.lighter) && BP.foodBias(S, { approved: () => true }).tips.length + BP.todayNotes(S.bloodPlan, () => true).length > 0);
  ok('a mixed line stays a note when any rule behind it is unreviewed', (() => { const T = metabolic(); BP.update(T, NOW); return BP.preview(T).groups.flatMap(g => g.items).filter(i => i.rules.length > 1).every(i => i.infoOnly); })());
}

/* 3. Safety does not wait for review: the doctor flag and the urgent hold still work */
{
  const S = person([e('k', 7.2, { lo: 3.5, hi: 5.1 }), e('glucose', 22, { lo: 3.9, hi: 6.9 })]); BP.update(S, NOW);
  ok('an urgent result still holds any increase in training', BP.holdActive(S.bloodPlan, NOW + DAY) && BP.adjust({ level: 'normal', load: 1, setDelta: 1, note: '' }, S.bloodPlan, NOW + DAY).setDelta <= 0);
  const T = metabolic(); BP.update(T, NOW);
  ok('"see your doctor" lines are still shown', BP.preview(T).doctor.length > 0 && BP.active(T.bloodPlan).some(c => c.area === 'nudge'));
  ok('a rehab pause or rehab programme is never overridden, reviewed or not', sessions(T, { approved: () => true, rehabPaused: true }).every(r => r.items.length === items.length && !r.cardio) && (BP.decide(T, 'accept', null, {}, NOW), sessions(T, { approved: () => true, rehabProgramme: true }).every(r => !r.cardio)));
}

/* 4. What the person is told */
{
  const ui = readFileSync(new URL('../js/bloodsplan-ui.js', import.meta.url), 'utf8');
  ok('the preview says plainly that these change nothing', /These do not change your training, meals, calories or supplements/.test(ui) && /Keep the ticked notes/.test(ui));
  ok('kept notes are never called plan changes', /These are notes, not plan changes/.test(ui) && /your plan has not changed/.test(ui));
  ok('the screens read applied changes, not every accepted one, for training', /BP\.applied\(w\)\.filter\(c => c\.area === 'training'\)/.test(ui));
  const app = ['js/bloodsplan-ui.js', 'js/bloodsplan.js', 'js/bloods-rules.js', 'js/bloodreport.js', 'js/bloodreport-ui.js', 'js/bloods-ui.js', 'js/bloodalerts-ui.js', 'js/bloodimport-ui.js'].map(f => readFileSync(new URL('../' + f, import.meta.url), 'utf8')).join('\n');
  const strings = app.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  ok('no screen claims a clinician signature or review that has not happened', !/signed off by|clinically reviewed|approved by (a|your) (doctor|clinician)|Reviewed by Dr/i.test(strings));
  ok('"Reviewed" can only be printed for a line whose rules are all approved', /i\.infoOnly \? 'Not reviewed by a clinician: for information, changes nothing' : 'Reviewed'/.test(ui));
}
console.log(`onephone-rules-gate: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
