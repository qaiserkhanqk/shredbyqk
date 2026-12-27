// Bloods plan (js/bloodsplan.js + js/bloods-rules.js): bands per marker, doctor-only markers, the urgent hold, Undo,
// retest removal, coach edits, food preferences into the diet plan, training into sessions, the sign-up reminder
// (day 7, weekly, snooze 4 weeks, stop; no cap since 10 Dec 2026) and the wording rules. Run: node tests/bloodsplan.test.mjs
// 27 Dec 2026, deliberate: blood results may now change the plan (js/bloods-switch.js). This file keeps testing the switched-off
// app through tests/helpers/bloods-off.mjs, with every assertion unchanged. The switched-on app: tests/bloods-switch.test.mjs.
import * as BP from './helpers/bloods-off.mjs';
import * as B from '../js/bloods.js';
import { RULES, RULE, dishFits } from '../js/bloods-rules.js';
import { LIB } from '../js/library.js';
import { DISH } from '../js/nutrition.js';
import * as N from '../js/nutrition.js';

let fails = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) { fails++; console.log(`FAIL ${name}${got !== undefined ? ` — ${JSON.stringify(got).slice(0, 300)}` : ''}`); } else console.log(`ok   ${name}`); };
// 22 Dec 2026 (QK one-phone brief §4): expected behaviour changed. No blood rule has a recorded clinical review, so in
// the app an accepted suggestion is a note and changes nothing (checked at the end of this file). The mechanics below
// (what a change does once its rule IS reviewed) are exercised with REVIEWED, which stands in for a recorded review.
const REVIEWED = () => true;
// 22 Dec 2026: 09:00 and noon on the machine's own clock (were UTC). The weekly nudge is held per phone day; 09:00 UTC
// is 23:00 at UTC+14, so "an hour later, the same day" was the next phone day there and the check failed.
const DAY = 864e5, NOW = new Date(2026, 11, 10, 9).getTime(), MARCH = new Date(2026, 2, 15, 12).getTime();
const e = (id, si, ago = 3, x = {}) => ({ id, si, unit: B.marker(id).units[0], at: NOW - ago * DAY, ...x });
const S0 = (bloods, sex = 'female') => ({ profile: { sex }, longevity: { bloods } });
const band = (rule, entry, sex = 'female') => BP.band(RULE[rule], entry, sex).band;
// 18 Dec 2026 (department finding L1): new changes are proposed in one plan preview and apply only once the person
// accepts them. The blocks below test the plan's effects, so they accept the preview first (accept = BP.decide).
const accept = (S, t) => BP.decide(S, 'accept', null, {}, t);

/* ---------- Bands per marker (lab range wins; defaults otherwise) ---------- */
ok('ferritin 18 with lab range 30–400 → out (low)', band('ferritin', e('ferritin', 18, 3, { lo: 30, hi: 400 })) === 'out');
ok('ferritin 40 (in lab range, under 50) → inside lab interval', band('ferritin', e('ferritin', 40, 3, { lo: 30, hi: 400 })) === 'optimal');
ok('ferritin 80 → optimal', band('ferritin', e('ferritin', 80, 3, { lo: 30, hi: 400 })) === 'optimal');
ok('ferritin: the lab\'s own range is used (lab low 10: 18 is optimal, not out)', band('ferritin', e('ferritin', 18, 3, { lo: 10, hi: 300 })) === 'optimal');
ok('haemoglobin 95 g/L → urgent', band('hb', e('hb', 95, 3, { lo: 120, hi: 155 })) === 'urgent');
// Changed 12 Dec 2026 (review): inside the lab's own printed range the app's preferred target is a preference, not a lab
// flag. It is 'preferred' (no automatic plan change). Without a lab range, 'borderline' and its actions are unchanged (below).
ok('haemoglobin 125 inside lab range 120–155 → preferred (was borderline)', band('hb', e('hb', 125, 3, { lo: 120, hi: 155 })) === 'preferred');
ok('haemoglobin 140 → optimal', band('hb', e('hb', 140, 3, { lo: 120, hi: 155 })) === 'optimal');
// 13 Dec 2026 review (clinical.md missing range): with no range printed on the report a result is 'none' (needs its lab
// range); the app's typical range no longer bands it 'out' or 'borderline' or drives any action. The band checks below
// now carry the lab range (the same numbers the defaults used), and inside it the app's target is 'preferred' (no action).
const L = (id, si, lo, hi, x = {}) => e(id, si, 3, { ...(lo != null ? { lo } : {}), ...(hi != null ? { hi } : {}), ...x });
ok('vitamin D 40 nmol/L (no lab range) → none (needs its lab range); 60 and 90 too', ['40', '60', '90'].every(v => band('vitd', e('vitd', +v)) === 'none'));
ok('vitamin D, lab range 50–250: 40 → out; 60 → preferred; 90 → optimal', band('vitd', L('vitd', 40, 50, 250)) === 'out' && band('vitd', L('vitd', 60, 50, 250)) === 'preferred' && band('vitd', L('vitd', 90, 50, 250)) === 'optimal');
ok('B12 lab range 148–664: 120 → out; 180 → preferred; 300 → optimal', band('b12', L('b12', 120, 148, 664)) === 'out' && band('b12', L('b12', 180, 148, 664)) === 'preferred' && band('b12', L('b12', 300, 148, 664)) === 'optimal');
ok('HbA1c lab up to 6.4: 5.4 → optimal; 6.0 → preferred; 6.8 → out; 9.5 → urgent (urgent needs no lab range)', band('hba1c', L('hba1c', 5.4, null, 6.4)) === 'optimal' && band('hba1c', L('hba1c', 6.0, null, 6.4)) === 'preferred' && band('hba1c', L('hba1c', 6.8, null, 6.4)) === 'out' && band('hba1c', e('hba1c', 9.5)) === 'urgent');
ok('fasting glucose lab 3.9–6.9: 5.0 → optimal; 6.2 → preferred; 7.5 → out', band('glucose', L('glucose', 5.0, 3.9, 6.9)) === 'optimal' && band('glucose', L('glucose', 6.2, 3.9, 6.9)) === 'preferred' && band('glucose', L('glucose', 7.5, 3.9, 6.9)) === 'out');
ok('LDL lab up to 3.4: 2.5 → optimal; 3.2 → preferred; 4.2 → out', band('ldl', L('ldl', 2.5, null, 3.4)) === 'optimal' && band('ldl', L('ldl', 3.2, null, 3.4)) === 'preferred' && band('ldl', L('ldl', 4.2, null, 3.4)) === 'out');
ok('triglycerides lab up to 1.7: 1.2 → optimal; 1.6 → preferred', band('tg', L('tg', 1.2, null, 1.7)) === 'optimal' && band('tg', L('tg', 1.6, null, 1.7)) === 'preferred');
ok('hs-CRP lab up to 3: 0.6 → optimal; 2 → preferred; 5 → out; 12 → urgent', band('crp', L('hscrp', 0.6, null, 3)) === 'optimal' && band('crp', L('hscrp', 2, null, 3)) === 'preferred' && band('crp', L('hscrp', 5, null, 3)) === 'out' && band('crp', e('hscrp', 12)) === 'urgent');
ok('omega-3 index lab 4 and above: 3% → out; 6% → preferred; 9% → optimal', band('omega3', L('omega3', 3, 4)) === 'out' && band('omega3', L('omega3', 6, 4)) === 'preferred' && band('omega3', L('omega3', 9, 4)) === 'optimal');
ok('HDL inside the lab low (men 1.1 / lo 1.0, women 1.3 / lo 1.2) → preferred (was borderline)', band('hdl', e('hdl', 1.1, 3, { lo: 1.0 }), 'male') === 'preferred' && band('hdl', e('hdl', 1.3, 3, { lo: 1.2 }), 'female') === 'preferred');
ok('HDL with no lab range: men 1.1 → none (was borderline; 13 Dec 2026 review)', band('hdl', e('hdl', 1.1), 'male') === 'none');
ok('every required marker has a rule', ['ferritin', 'hb', 'vitd', 'b12', 'hba1c', 'glucose', 'ldl', 'hdl', 'tg', 'hscrp', 'tsh', 'alt', 'ast', 'creat', 'egfr', 'testo', 'omega3'].every(id => RULES.some(r => r.markers.includes(id))));

/* ---------- Update: low hb → changes, with a Why line ---------- */
{
  const S = S0([e('hb', 142, 0, { at: MARCH }), e('hb', 110, 3, { lo: 120, hi: 155 })]);
  const card = BP.update(S, NOW), ch = S.bloodPlan.changes; accept(S, NOW);
  ok('low hb: iron-rich food, a lighter day, watch tiredness, see the doctor', ['hb:ironFoods', 'hb:lighterDay', 'hb:watchFatigue', 'hb:seeDoctor'].every(k => ch[k]), Object.keys(ch));
  ok('one card per upload lists the changes', card && card.added.length >= 4);
  ok('"Why" line: value, the lab range and the previous value', /^Haemoglobin 110 g\/L \(lab range 120–155\), down from 142 in March$/.test(ch['hb:ironFoods'].why), ch['hb:ironFoods'].why);
  ok('running update again changes nothing (one card per upload)', BP.update(S, NOW + 1000) === null);
  ok('retest date set 8–12 weeks out', S.bloodPlan.markers.hb.retestAt - (NOW - 3 * DAY) >= 8 * 7 * DAY && S.bloodPlan.markers.hb.retestAt - (NOW - 3 * DAY) <= 12 * 7 * DAY);
  // Undo
  ok('Undo takes a change out', BP.undo(S, 'hb:lighterDay') && !S.bloodPlan.changes['hb:lighterDay']);
  BP.update(S, NOW + DAY);
  ok('…and the same result never adds it back', !S.bloodPlan.changes['hb:lighterDay']);
  // Food into the diet plan
  const bias = BP.foodBias(S, { has: id => !!DISH[id], approved: REVIEWED });
  ok('food: dishes from the DISHES list (kaleji, cholay, palak gosht)', ['kaleji', 'cholay', 'palak_gosht'].every(d => bias.dishes.includes(d)) && bias.dishes.every(d => DISH[d]), bias.dishes);
  ok('food: chai away from meals, lemon with palak and daal', bias.tips.some(t => /chai/.test(t)) && bias.tips.some(t => /lemon/.test(t)));
  const veg = BP.foodBias(S, { diet: 'veg', has: id => !!DISH[id], approved: REVIEWED });
  ok('food: a vegetarian never gets kaleji or palak gosht', !veg.dishes.includes('kaleji') && !veg.dishes.includes('palak_gosht') && veg.dishes.includes('cholay'));
  const plan = { meals: [{ name: 'Lunch', options: [{ items: [{ id: 'chicken' }] }, { items: [{ id: 'qeema' }] }] }] };
  ok('diet plan: options with iron-rich food come first (amounts unchanged)', BP.rankPlan(plan, bias).meals[0].options[0].items[0].id === 'qeema');
  // Retest: back in range → removed, user told
  S.longevity.bloods.push(e('hb', 145, 0, { lo: 120, hi: 155, at: NOW + 70 * DAY }));
  const c2 = BP.update(S, NOW + 70 * DAY);
  ok('retest: back in the optimal band → its changes come out', !Object.keys(S.bloodPlan.changes).some(k => k.startsWith('hb:')));
  ok('…and the card says so ("back in range")', c2.removed.some(r => r.rule === 'hb' && r.back));
}

/* ---------- Doctor-only markers make no plan change ---------- */
{
  const S = S0([e('tsh', 6, 3, { lo: 0.4, hi: 4 }), e('alt', 80, 3, { lo: 7, hi: 56 }), e('egfr', 50, 3, { lo: 90 }), e('creat', 140, 3, { lo: 45, hi: 90 }), e('testo', 5, 3, { lo: 8.6, hi: 29 })], 'male');
  const card = BP.update(S, NOW);
  ok('thyroid, liver, kidney and testosterone out of range: no plan change', Object.keys(S.bloodPlan.changes).length === 0, Object.keys(S.bloodPlan.changes));
  ok('…only "please see your doctor" for each', card.doctor.map(d => d.rule).sort().join() === 'alt,creat,egfr,testo,tsh', card.doctor);
  const W = S0([e('testo', 0.1, 3, { lo: 0.3, hi: 2.4 })], 'female');
  ok('testosterone rule is for men only', BP.update(W, NOW) === null);
}

/* ---------- Hormones: track and trend only ---------- */
{
  const S = S0([e('progesterone', 2, 3, { lo: 16, hi: 60, phase: 'luteal' }), e('cortisol', 900, 3, { lo: 140, hi: 500, time: 'morning' }), e('prolactin', 900, 3, { lo: 102, hi: 496 }), e('insulin', 30, 3, { hi: 25 })]);
  ok('hormones out of range: no plan change at all', BP.update(S, NOW) === null && !Object.keys(S.bloodPlan?.changes || {}).length);
  ok('hormones out of range say "Talk to your doctor about this result."', B.assess(S.longevity.bloods[1], 'female').text.endsWith('Talk to your doctor about this result.'));
}

/* ---------- Urgent: only "see your doctor soon", and no intensity increase that week ---------- */
{
  const S = S0([e('hb', 90, 1, { lo: 120, hi: 155 })]);
  const card = BP.update(S, NOW);
  ok('urgent haemoglobin: no plan changes, "see your doctor soon"', card.urgent.length === 1 && !Object.keys(S.bloodPlan.changes).length);
  // 13 Dec 2026 review (clinical.md aging): an urgent hold is no longer lost after a week; it stays until resolved.
  ok('urgent: the hold stays on past a week, until the person says it was seen to', BP.holdActive(S.bloodPlan, NOW + 6 * DAY) && BP.holdActive(S.bloodPlan, NOW + 8 * DAY));
  const adj = BP.adjust({ level: 'normal', load: 1, setDelta: 1, note: '' }, S.bloodPlan, NOW + DAY);
  ok('urgent: no added sets that week', adj.setDelta <= 0 && /No increase this week/.test(adj.note));
  ok('urgent: adjust leaves a lighter day lighter', BP.adjust({ load: 0.9, setDelta: -1 }, S.bloodPlan, NOW + DAY).setDelta === -1);
  ok('no hold: adjust changes nothing', BP.adjust({ setDelta: 1 }, BP.blank(), NOW).setDelta === 1);
  ok('resolved: "I\'ve seen a doctor" ends the hold', BP.resolveUrgent(S, null, NOW + 8 * DAY) && !BP.holdActive(S.bloodPlan, NOW + 8 * DAY) && BP.update(S, NOW + 9 * DAY) === null && !BP.holdActive(S.bloodPlan, NOW + 9 * DAY));
}

/* ---------- Training into upcoming sessions ---------- */
{
  // 13 Dec 2026 review: plan actions need the lab's range, so these results carry one (HbA1c lab up to 5.6).
  const S = S0([e('hba1c', 6.0, 3, { hi: 5.6 })]); BP.update(S, NOW); accept(S, NOW);
  const items = [['squat', 3, 8, 90], ['rdl', 3, 8, 90], ['lunge', 3, 10, 60], ['plank', 3, '30s', 45]];
  const days = [0, 1, 2, 3].map(d => BP.forSession(items, S.bloodPlan, LIB, { approved: REVIEWED, dayIndex: d, planLen: 4, have: ['bodyweight', 'dumbbell', 'barbell'] }));
  ok('high HbA1c: easy cardio added on 2 of 4 days', days.filter(r => r.cardio).length === 2, days.map(r => r.cardio));
  ok('…not for a rehab programme', !BP.forSession(items, S.bloodPlan, LIB, { approved: REVIEWED, dayIndex: 1, planLen: 4, rehabProgramme: true }).cardio);
  ok('…and nothing while rehab is paused', BP.forSession(items, S.bloodPlan, LIB, { approved: REVIEWED, dayIndex: 1, planLen: 4, rehabPaused: true }).items.length === items.length);
  ok('high HbA1c: a 10-minute walk after meals', BP.todayNotes(S.bloodPlan, REVIEWED).some(t => /10-minute walk after/.test(t)));
  const L = S0([e('hb', 112, 3, { lo: 120, hi: 155 })]); BP.update(L, NOW); accept(L, NOW);
  const r = BP.forSession(items, L.bloodPlan, LIB, { approved: REVIEWED, dayIndex: 0, planLen: 4 });
  ok('low haemoglobin: one lighter day a week, main lifts keep their sets', r.lighter && r.items[0][1] === 3 && r.items[1][1] === 3 && r.items[2][1] === 2);
  const F = S0([e('ferritin', 18, 3, { lo: 30, hi: 400 })]); BP.update(F, NOW);
  const rf = BP.forSession(items, F.bloodPlan, LIB, { approved: REVIEWED, dayIndex: 0, planLen: 4 });
  ok('isolated ferritin flag leaves training unchanged', !rf.lighter && rf.items.every((item,i)=>item[1]===items[i][1]));
  ok('…the other days are not lighter', [1, 2, 3].every(d => !BP.forSession(items, L.bloodPlan, LIB, { approved: REVIEWED, dayIndex: d, planLen: 4 }).lighter));
  const C = S0([e('hscrp', 5, 3, { hi: 3 })]); BP.update(C, NOW);
  ok('raised CRP: deload check and sleep target up', C.bloodPlan.changes['crp:deloadCheck'] && C.bloodPlan.changes['crp:sleepUp']);
}

/* ---------- Coach edit ---------- */
{
  const S = S0([e('hba1c', 6.0, 3, { hi: 5.6 })]); BP.update(S, NOW);
  const got = BP.applyCoachEdits(S, { at: new Date(NOW + DAY).toISOString(), edits: { 'hba1c:easyCardio': { perWeek: 3, note: 'Walk with your kids' }, 'hba1c:lessSugar': { remove: true } } }, NOW + DAY);
  ok('coach: change times a week and add a note', S.bloodPlan.changes['hba1c:easyCardio'].perWeek === 3 && /Your coach: Walk with your kids/.test(BP.changeText(S.bloodPlan.changes['hba1c:easyCardio'])));
  ok('coach: remove a change (out of the plan, not re-added)', !BP.active(S.bloodPlan).some(c => c.key === 'hba1c:lessSugar') && got.includes('hba1c:lessSugar'));
  ok('coach: the same edit version is applied once', BP.applyCoachEdits(S, { at: new Date(NOW + DAY).toISOString(), edits: { 'hba1c:easyCardio': { perWeek: 1 } } }).length === 0);
  ok('coach: a card tells the client', BP.openCard(S.bloodPlan).coach?.length === 2);
  // QK 13 Dec 2026: a linked coach sees blood results; the client can switch it off (shareBloods: false).
  ok('sync switched off: private (no results, changes or hold)', JSON.stringify(BP.forSync({ ...S, profile: { ...S.profile, shareBloods: false } })) === JSON.stringify({ status: 'private', results: [], changes: [], hold: null }));
  // 22 Dec 2026 (QK one-phone brief §4): expected behaviour changed. Sharing is off until the client switches it on
  // (was on by default, 13 Dec). The shape of what is shared, once on, is unchanged.
  ok('sync with no choice made: private', BP.forSync(S).status === 'private' && BP.forSync(S).results.length === 0);
  const sync = BP.forSync({ ...S, profile: { ...S.profile, shareBloods: true } });
  ok('sync once switched on: results with band and changes with removed flag', sync.results[0].band === 'out' && sync.changes.find(c => c.key === 'hba1c:lessSugar').removed);
}

/* ---------- Weekly reminders (blood tests are part of coaching) ---------- */
{
  const SIGN = NOW, W = 7 * DAY;
  const fresh = (sex = 'female') => ({ profile: { sex }, longevity: { signup: { at: SIGN, choice: 'later' } } });
  const S = fresh();
  ok('nothing for the first 6 days', !BP.nudgeDue(S, SIGN + 6 * DAY));
  const n1 = BP.nudgeDue(S, SIGN + 7 * DAY);
  ok('day 7: the first reminder, tied to what bloods unlock for a woman', n1?.kind === 'first' && /We can link your cycle, cramps, mood and energy to your results/.test(n1.text), n1);
  // 23 Dec 2026 (female brief, Layer 2): the reminder no longer lists tests. There is no default panel and no list by sex
  // (prolactin for women, testosterone and SHBG for men are withdrawn). It says testing is optional.
  ok('…and no test list by sex: testing is optional (no panel, no prolactin)', /Blood tests are optional/.test(n1.text) && !/CBC|Ferritin|Prolactin|TSH|Ask the lab for/.test(n1.text), n1.text);
  const M1 = BP.nudgeDue(fresh('male'), SIGN + 7 * DAY);
  // 23 Dec 2026 (female brief, Layer 2): same change for men: the wording line stays, the default testosterone and SHBG list is gone.
  ok('men: "We can read your energy, recovery and hormones better", with no default testosterone or SHBG list', /We can read your energy, recovery and hormones better/.test(M1.text) && !/Total Testosterone|SHBG|Prolactin|Ask the lab for/.test(M1.text) && /Blood tests are optional/.test(M1.text));
  // Weekly cadence and the one-a-week cap
  BP.markAsked(S, 'first', SIGN + 7 * DAY);
  ok('one a week: nothing on days 8–13', [8, 10, 13].every(d => !BP.nudgeDue(S, SIGN + d * DAY)));
  ok('…the same day it was shown, it stays (no second one)', BP.nudgeDue(S, SIGN + 7 * DAY + 3600e3)?.id === n1.id && !BP.markAsked(S, 'first', SIGN + 7 * DAY + 3600e3));
  const n2 = BP.nudgeDue(S, SIGN + 14 * DAY);
  ok('weekly: back on day 14, with different wording', !!n2 && n2.text !== n1.text, [n1.text, n2?.text]);
  BP.markAsked(S, 'first', SIGN + 14 * DAY);
  ok('…and day 21, and so on (no cap of 3)', !!BP.nudgeDue(S, SIGN + 21 * DAY) && (BP.markAsked(S, 'first', SIGN + 21 * DAY), BP.markAsked(S, 'first', SIGN + 28 * DAY), !!BP.nudgeDue(S, SIGN + 35 * DAY)));
  // 4-week snooze
  const Z = fresh(); BP.markAsked(Z, 'first', SIGN + 7 * DAY); BP.answerAsk(Z, 'later', SIGN + 7 * DAY);
  ok('"Remind me next month": nothing for 4 weeks', [8, 14, 21, 34].every(d => !BP.nudgeDue(Z, SIGN + d * DAY)));
  ok('…back after 4 weeks, then weekly again', !!BP.nudgeDue(Z, SIGN + 35 * DAY) && (BP.markAsked(Z, 'first', SIGN + 35 * DAY), !BP.nudgeDue(Z, SIGN + 40 * DAY) && !!BP.nudgeDue(Z, SIGN + 42 * DAY)));
  // Stop and re-enable
  const X = fresh(); BP.answerAsk(X, 'stop', SIGN + 7 * DAY);
  ok('"Stop these reminders": none, ever, while off', [8, 30, 90, 365].every(d => !BP.nudgeDue(X, SIGN + d * DAY)) && !BP.nudgePlan(X, SIGN).length);
  BP.answerAsk(X, 'resume', SIGN + 90 * DAY);
  ok('turned back on in Settings: weekly again', !!BP.nudgeDue(X, SIGN + 90 * DAY) && BP.nudgePlan(X, SIGN + 90 * DAY).length === 1);
  // Never on a doctor-flag day
  const D = { profile: { sex: 'male' }, longevity: { signup: { at: SIGN - 30 * DAY } } };
  ok('a reminder would be due today…', !!BP.nudgeDue(D, SIGN));
  D.cycleFlag = { irregular: true, at: new Date(SIGN).toISOString() };
  ok('…but not on a day a doctor-flag card is shown', !BP.nudgeDue(D, SIGN) && !!BP.nudgeDue(D, SIGN + DAY));
  const U = { profile: { sex: 'male' }, longevity: { signup: { at: SIGN - 30 * DAY }, bloods: [e('tsh', 6, 0, { lo: 0.4, hi: 4, at: SIGN })] } };
  BP.update(U, SIGN);
  ok('…including a blood result for the doctor that day', !BP.nudgeDue(U, SIGN));
  // Results uploaded → no "get tested" reminder; retest due → weekly until uploaded
  const R = { profile: { sex: 'female' }, longevity: { signup: { at: SIGN }, bloods: [e('hb', 110, 0, { lo: 120, hi: 155, at: SIGN })] } };
  BP.update(R, SIGN);
  ok('results uploaded: no "get tested" reminder', !BP.nudgeDue(R, SIGN + 7 * DAY) && !BP.nudgeDue(R, SIGN + 30 * DAY));
  const due = R.bloodPlan.markers.hb.retestAt, statusAtDue = BP.bloodsStatus(R, due);
  const r1 = BP.nudgeDue(R, due);
  // 23 Dec 2026 (female brief, Layer 2): the reminder still names the marker, but it is a point to discuss, not an instruction to
  // retest on a date: her clinician decides if and when. It lists no tests to ask for.
  ok('retest date reached: a weekly reminder naming the marker, as a point to discuss', r1?.kind === 'retest' && /a repeat of Haemoglobin/.test(r1.text) && /clinician/.test(r1.text) && !/Retest due|Ask the lab for/.test(r1.text), r1);
  BP.markAsked(R, 'retest', due);
  ok('…one a week until it is uploaded', !BP.nudgeDue(R, due + 3 * DAY) && !!BP.nudgeDue(R, due + W));
  R.longevity.bloods.push(e('hb', 145, 0, { lo: 120, hi: 155, at: due + W + DAY })); BP.update(R, due + W + DAY);
  ok('…and stops once the new result is in', !BP.nudgeDue(R, due + 3 * W));
  ok('older accounts with no sign-up date: the weekly count starts the first time the app looks', (() => { const O = { profile: {} }; BP.startClock(O, SIGN); return !BP.nudgeDue(O, SIGN + 6 * DAY) && !!BP.nudgeDue(O, SIGN + 7 * DAY); })());
  const plan = BP.nudgePlan(fresh(), SIGN);
  ok('notification planned for day 7 at 10:00', plan.length === 1 && new Date(plan[0].at).getHours() === 10 && plan[0].at - SIGN >= 6 * DAY && plan[0].at - SIGN <= 8 * DAY, plan);
  // What to test
  const wm = BP.whatToTest('male'), ww = BP.whatToTest('female');
  // 23 Dec 2026 (female brief, Layer 2): there is no default core panel any more (reviewed with the sex-based lists).
  ok('what to test: no default core panel for anyone', wm.core.length === 0 && ww.core.length === 0 && BP.CORE_TESTS.length === 0);
  // 23 Dec 2026 (female brief, Layer 2): no testosterone or SHBG by default for men, no prolactin for women, and no timed
  // progesterone ("about 7 days before your period") offered to every woman.
  ok('…no test added by sex, and no timed progesterone offered', wm.add.length === 0 && ww.add.length === 0 && wm.optional.length === 0 && ww.optional.length === 0);
  // Coach status
  ok('coach status: private when switched off; never uploaded / retest due / up to date', BP.forSync({ ...fresh(), profile: { sex: 'female', shareBloods: false } }).status === 'private' && BP.forSync(fresh()).status === 'private' && BP.forSync({ ...fresh(), profile: { sex: 'female', shareBloods: true } }).status === 'never' && BP.bloodsStatus(R, due + W) === 'current' && statusAtDue === 'retest');
}

/* ---------- Read-only signals for other modules ---------- */
{
  const S = S0([e('ferritin', 42, 0, { at: MARCH }), e('ferritin', 18, 3, { lo: 30, hi: 400 }), e('progesterone', 30, 3, { lo: 16, hi: 60, phase: 'luteal' })]);
  const before = JSON.stringify(S), sig = BP.getBloodsSignals(S, NOW);
  const fe = sig.find(x => x.id === 'ferritin'), pr = sig.find(x => x.id === 'progesterone');
  ok('getBloodsSignals: band, trend and date per marker', fe.band === 'out' && fe.side === 'low' && fe.trend === 'down' && fe.previous.value === 42 && /^\d{4}-\d{2}-\d{2}$/.test(fe.date));
  ok('…hormones: in or out of the lab range only, with the phase', pr.band === 'within' && pr.hormone && pr.phase === 'luteal');
  ok('…read-only: nothing in her data changes', JSON.stringify(S) === before);
  ok('…no mood or prediction fields', sig.every(x => !Object.keys(x).some(k => /mood|predict/i.test(k))));
}

/* ---------- Wording ---------- */
{
  const texts = RULES.flatMap(r => [r.low, r.high].filter(Boolean).flatMap(s => [...(s.borderline || []), ...(s.out || [])]).flatMap(a => [a.text, ...(a.tips || [])]));
  ok('no diagnose / treat / cure / prevent / causes in any action', texts.every(t => !/diagnos|treat|cure|prevent|causes?\b/i.test(t)), texts.filter(t => /diagnos|treat|cure|prevent|causes?\b/i.test(t)));
  ok('supplements are always "talk to your doctor", never a dose', texts.filter(t => /supplement/i.test(t)).every(t => /talk to your doctor/.test(t)) && texts.every(t => !/\b\d+\s?(mg|µg|mcg|iu|IU)\b/.test(t)));
  ok('every dish named in a food action is in the DISHES list', RULES.flatMap(r => [r.low, r.high].filter(Boolean).flatMap(s => [...(s.borderline || []), ...(s.out || [])])).filter(a => a.area === 'food').every(a => a.dishes.every(d => N.DISH[d])));
  ok('dish diets: kaleji is red meat', !dishFits('kaleji', 'whitemeat') && dishFits('cholay', 'veg'));
}

console.log(fails ? `bloodsplan: ${fails} of ${n} FAILED` : `bloodsplan: all ${n} pass`);
process.exit(fails ? 1 : 0);
