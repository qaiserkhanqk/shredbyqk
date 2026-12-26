// Twin brief, requirement 10 (25 Dec 2026): exercise and age.
//   • an exertional-symptom hold removes hard intervals, "an hour of activity" and step advice from the Brain plan,
//     the Brain score line, the Longevity lever, the step and training score lines, the food check-in and the week
//     report, by asking the one activity gate (js/activity-gate.js), for an adult of 24 and a member of 16
//   • guidance for under-18s is not justified with a trial in older adults
//   • sleep by age: 8 to 10 hours at 16, and 7 hours does not earn full credit there
// Synthetic records only. Same result in TZ=Asia/Dubai and TZ=Asia/Karachi.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as BC from '../js/braincheck.js';
import * as Brain from '../js/brain.js';
import * as LG from '../js/longevity.js';
import * as Plan from '../js/longevity-plan.js';
import { activityGate } from '../js/activity-gate.js';
import { sleepNeed } from '../js/health.js';
import { allScores } from '../js/scores.js';
import { weekReport } from '../js/weekly.js';
import { evaluate } from '../js/adapt.js';

let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const eq = (a, b, m) => { n++; assert.deepEqual(a, b, m); };
const now = new Date(2026, 11, 25, 12).valueOf(), D = 864e5;
const src = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const HARD = /breathing hard|intervals|hour of activity|cardio|train or do|more steps|7,000 steps|walk \d|sport, play/i;

// The brief's two people: an adult of 24 with a fitness-age estimate of 40, and a member of 16, both with the hold.
const held = (age, extra = {}) => ({ profile: { age, ...(age < 18 ? { ageBand: 'under18' } : {}), exSafety: { exertional: true } }, lg: { exertionalSymptom: true }, fitage: [{ at: now - D, fitnessAge: 40 }], ...extra });
const free = age => ({ profile: { age, ...(age < 18 ? { ageBand: 'under18' } : {}) } });

/* ---------- 1. the gate itself (lead-owned; read here, never copied) ---------- */
for (const age of [24, 16]) { const g = activityGate(held(age), { now });
  eq([g.exercise, g.steps, g.reason], [false, false, 'doctor'], `age ${age}: the gate says no exercise and no step challenge`);
  ok(g.text.length > 20, 'and gives its own words'); }
eq([activityGate(free(24), { now }).exercise, activityGate(free(16), { now }).exercise], [true, true], 'positive control: no hold, exercise allowed');

/* ---------- 2. the Brain plan ---------- */
for (const age of [24, 16]) {
  const S = held(age), gate = activityGate(S, { now }), p = BC.brainPlan({}, {}, { minor: age < 18, age, gate }), html = Plan.planHTML(p);
  ok(!p.moves.some(m => m.id === 'exerciseB'), `age ${age}: the exercise card is gone under the hold`);
  ok(!/hour of activity|Exercise most days|45 to 60 minutes|brisk/i.test(html), `age ${age}: no activity advice is rendered`);
  eq(p.moves[0].id, 'activityHold', 'the gate\'s own card is shown in its place');
  eq(p.moves[0].body, gate.text, 'with the gate\'s own words, not a second rule');
  ok(html.includes('Activity is on hold') && html.includes('Please see a doctor before training.'), 'and it is rendered (a card with no source would be dropped)');
  ok(/preparticipation screening/.test(p.moves[0].sources[0].text), 'with the screening guidance as its source');
  ok(p.moves.some(m => m.id === 'breathB'), 'slow breathing stays');
}
{ const adult = BC.brainPlan({}, {}, { age: 24, gate: activityGate(free(24), { now }) }), teen = BC.brainPlan({}, {}, { minor: true, age: 16, gate: activityGate(free(16), { now }) });
  eq(adult.moves[0].title, 'Exercise most days: cardio and strength', 'positive control: an adult without a hold keeps the exercise card');
  eq(teen.moves[0].title, 'An hour of activity a day', 'positive control: a teen without a hold keeps the activity card');
  // the teen card is not justified with a trial in adults over 50
  const txt = JSON.stringify(teen);
  ok(!/Northey|over 50|older adults|Watson|Park 2014/.test(JSON.stringify([teen.moves, teen.habits.find(h => h.id === 'sleepB')])), 'teen activity and sleep cards cite no older-adult study');
  ok(/ages 5 to 17/.test(teen.moves[0].sources[0].text) && /WHO 2020/.test(teen.moves[0].sources[0].text), 'the teen activity card cites guidance for ages 5 to 17');
  ok(!/trial/i.test(teen.moves[0].why.join(' ')) && teen.moves[0].level === 'guidance', 'and claims no trial result');
  ok(/Northey/.test(adult.moves[0].sources[0].text), 'the adult card keeps its adult source');
  ok(txt.length > 100, 'plan built');
  // the probe's own call: minor with no age and no gate
  const probe = BC.brainPlan({}, {}, { minor: true });
  ok(!probe.moves.some(m => m.id === 'exerciseB') && !/hour of activity/.test(Plan.planHTML(probe)), 'called without a gate answer, no activity card is shown: no answer is not permission');
  ok(!BC.brainPlan({}).moves.some(m => m.id === 'exerciseB'), 'the same for an adult');
  eq(probe.habits[0].title, 'Sleep 8 to 10 hours', 'a minor of unknown age gets the teen band, never "7 hours or more"');
  ok(/CDC/.test(probe.habits[0].sources[0].text) && !/Watson/.test(probe.habits[0].sources[0].text), 'cited to the CDC table by age');
  eq(BC.brainPlan({}, {}, { minor: true, age: 16 }).habits[0].title, 'Sleep 8 to 10 hours', '8 to 10 hours at 16');
  eq(BC.brainPlan({}, {}, { minor: true, age: 11 }).habits[0].title, 'Sleep 9 to 12 hours', '9 to 12 hours at 11');
  eq(BC.brainPlan({}, {}, { age: 16 }).habits[0].title, 'Sleep 8 to 10 hours', 'age 16 alone is enough: the age band flag is not needed');
  eq(BC.brainPlan({}, {}, { age: 24 }).habits[0].title, 'Sleep 7 hours or more', 'adults keep 7 hours or more');
  eq(BC.brainPlan({}).habits[0].title, 'Sleep 7 hours or more', 'no age given and not a minor: the adult line');
  // a gate that could not be read (the screen passes exercise:false with no words): no exercise card at all
  ok(!BC.brainPlan({}, {}, { age: 24, gate: { exercise: false, text: '' } }).moves.some(m => /exercise|activity/i.test(m.id)), 'an unreadable gate shows no exercise card');
}
ok(/activityGate\(X\.S/.test(src('braincheck-ui.js')) && /age: \+X\.S\.profile\?\.age/.test(src('braincheck-ui.js')), 'the Brain check screen passes the gate and the age');

/* ---------- 3. sleep by age and the sleep pillar ---------- */
{ const teen = sleepNeed(16), child = sleepNeed(11), adult = sleepNeed(24);
  eq([teen.minH, teen.maxH, teen.text], [8, 10, '8 to 10 hours'], 'CDC: 13 to 17 years, 8 to 10 hours');
  eq([child.minH, child.maxH], [9, 12], 'CDC: 6 to 12 years, 9 to 12 hours');
  eq([sleepNeed(17).minH, sleepNeed(18).minH, sleepNeed(13).minH, sleepNeed(12).minH], [8, 7, 8, 9], 'band edges at 13 and 18');
  eq(Brain.sleepPoints(7, teen), 60, '7 hours at 16 does not earn full credit');
  ok(Brain.sleepPoints(7.9, teen) < 100 && Brain.sleepPoints(8, teen) === 100 && Brain.sleepPoints(10, teen) === 100 && Brain.sleepPoints(10.5, teen) === 100 && Brain.sleepPoints(10.6, teen) === 80, 'full credit from 8 to 10 hours (and the same half hour above)');
  ok(Brain.sleepPoints(8, child) < 100 && Brain.sleepPoints(9, child) === 100, 'under 13: full credit starts at 9 hours');
  eq([Brain.sleepPoints(7), Brain.sleepPoints(7, adult), Brain.sleepPoints(9.5, adult), Brain.sleepPoints(9.6, adult), Brain.sleepPoints(5, adult), Brain.sleepPoints(null, teen)], [100, 100, 100, 80, 20, null], 'adults unchanged; no hours is no score');
  // through the whole score, from typed hours
  const nights = h => ({ readiness: Array.from({ length: 5 }, (_, i) => ({ at: now - i * D, sleepH: h })), brain: { drills: [{ at: now - D, kind: 'speed' }] } });
  const t7 = Brain.brainScore({ ...free(16), ...nights(7) }, now), a7 = Brain.brainScore({ ...free(24), ...nights(7) }, now), t9 = Brain.brainScore({ ...free(16), ...nights(9) }, now);
  if (t7.detail.sleepH != null) {
    eq([t7.pillars.sleep, a7.pillars.sleep, t9.pillars.sleep], [60, 100, 100], 'Brain score: 7 hours is 60 at 16, 100 at 24; 9 hours is 100 at 16');
    eq(t7.sleepNeed, '8 to 10 hours', 'and the score carries the band it used');
  } else ok(false, 'fixture: typed sleep hours were not read');
  const minorNoAge = Brain.brainScore({ profile: { ageBand: 'under18' }, ...nights(7) }, now);
  eq(minorNoAge.pillars.sleep, 60, 'an under-18 with no exact age is scored on the teen band');
  const lowSleep = Brain.brainScore({ ...free(16), ...nights(6), sessions: [1, 2, 3].map(i => ({ at: now - i * D })), calm: [1, 2, 3].map(i => ({ at: now - i * D })), brain: { drills: [1, 2, 3].map(i => ({ at: now - i * D, kind: 'speed' })), reviews: [1, 2, 3].map(i => ({ at: now - i * D })) } }, now);
  eq(lowSleep.fix, 'Aim for 8 to 10 hours with a fixed wake-up time.', 'the advice line uses the teen band');
  ok(!/7–9/.test(lowSleep.fix), 'never "7–9 hours" for a teen');
}

/* ---------- 4. the Brain score line under the hold ---------- */
for (const age of [24, 16]) {
  const base = { brain: { drills: [1, 2, 3].map(i => ({ at: now - i * D, kind: 'speed' })), reviews: [1, 2, 3].map(i => ({ at: now - i * D })) }, calm: [1, 2, 3].map(i => ({ at: now - i * D })), readiness: Array.from({ length: 5 }, (_, i) => ({ at: now - i * D, sleepH: 9 })) };
  const on = Brain.brainScore(held(age, base), now), off = Brain.brainScore({ ...free(age), ...base }, now);
  eq(off.fix, 'Train or do cardio three times this week. Exercise does the most for your brain.', `age ${age}, positive control: with no hold the weakest pillar (Move) asks for training`);
  eq(on.fix, activityGate(held(age), { now }).text, `age ${age}: under the hold the line is the gate's own words`);
  ok(!HARD.test(on.fix) && on.activityHeld === true && off.activityHeld === false, 'and never "train" or "cardio"');
  eq(on.pillars, off.pillars, 'the pillar figures (what was done) are unchanged');
}

/* ---------- 5. Longevity: what matters most ---------- */
{ const d = { age: 24, fitnessAge: 40 };
  const freeLever = LG.weakestLever(d).lever;
  ok(freeLever?.id === 'fitness' && /breathing hard/.test(freeLever.text) && /intervals/.test(freeLever.text), 'positive control: with no hold the lever is "breathing hard … intervals"');
  for (const age of [24, 16]) { const g = activityGate(held(age), { now }), w = LG.weakestLever({ ...d, age, steps: 3000 }, { hold: g.exercise === false, noSteps: g.steps === false });
    eq(w.lever, null, `age ${age}: under the gate's hold no training or step lever is suggested`);
    ok(/safety hold/i.test(w.why) && !HARD.test(w.why), 'and it says a hold is on'); }
  const stepsOnly = LG.weakestLever({ age: 40, sex: 'male', heightCm: 180, steps: 3000 });
  eq(stepsOnly.lever?.id, 'steps', 'positive control: with no hold low steps is the lever');
  eq(LG.weakestLever({ age: 40, sex: 'male', heightCm: 180, steps: 3000 }, { noSteps: true }).lever, null, 'no step lever while the gate sets no step challenge');
  const waist = LG.weakestLever({ age: 40, sex: 'male', heightCm: 180, steps: 3000, waist: 110 }, { hold: true, noSteps: true });
  eq(waist.lever?.id, 'waist', 'a lever that is not activity can still be shown');
  // the older "next action" helper takes the same two answers
  const dom = { cardio: 30, strength: 40, balance: 50, movement: 35, shape: 60, recovery: 70 };
  ok(/breathing hard/.test(LG.nextAction(dom).text), 'positive control: next action is cardio with no hold');
  eq(LG.nextAction(dom, { hold: true, noSteps: true }).domain, 'shape', 'under the hold it skips cardio, strength, balance and steps');
  const ui = src('longevity-ui.js');
  // 26 Dec 2026, deliberate (QK: extremely simple screens): the lever card is gone. The only activity goal left on the page is the steps bar.
  ok(/activityGate\(S, \{ now \}\)\.steps !== false/.test(ui), 'the steps bar asks the gate');
  { const t = Date.now(), key = i => { const d = new Date(t - i * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const S = { profile: { sex: 'male', age: 43, exSafety: { answeredAt: 1 } }, food: { steps: Object.fromEntries([1, 2, 3, 4].map(i => [key(i), 4000])) }, sessions: [], readiness: [] }, { weekBars } = await import('../js/longevity-ui.js');
    const b = weekBars(S, t); eq(b.map(x => x.id).join(), 'steps', 'only what was logged gets a bar'); eq(b[0].pct, 50, '4,000 of the usual 8,000');
    S.profile.exSafety.exertional = true; S.profile.exSafety.doctorHold = { at: t }; const held = (await import('../js/activity-gate.js')).activityGate(S, { now: t }); eq(weekBars(S, t).length, held.steps === false ? 0 : 1, 'no steps goal while steps are closed'); }
}

/* ---------- 6. step targets, scores and the food check-in ---------- */
for (const age of [24, 16]) {
  const steps = Object.fromEntries(Array.from({ length: 5 }, (_, i) => { const d = new Date(now - i * D); return [`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, 3000]; }));
  const extra = { food: { steps, log: [] }, sessions: [{ at: now - 2 * D, reps: 10, good: 10 }] };
  const on = allScores(held(age, extra), now), off = allScores({ ...free(age), ...extra }, now), g = activityGate(held(age), { now });
  ok(/more steps/.test(off.activity.fix) && /Train \d more day/.test(off.workout.fix), `age ${age}, positive control: with no hold the lines ask for steps and training`);
  eq([on.activity.fix, on.workout.fix], [g.text, g.text], `age ${age}: under the hold both lines are the gate's words`);
  eq([on.activity.score, on.workout.score], [off.activity.score, off.workout.score], 'the figures are unchanged');
}
{ const ref = { t: 'dish', id: 'chicken_karahi' }, log = [];
  for (let d = 1; d <= 7; d++) for (const meal of ['Breakfast', 'Lunch', 'Dinner']) log.push({ at: now - d * D, meal, ref, kcal: 600, protein: 45, opts: { style: 'home' } });
  const key = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const stepsBy = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [key(now - (i + 1) * D), 2500]));
  const o = { log, steps: stepsBy, water: {}, weights: [], sessions: [], profile: { sex: 'female', age: 24, heightCm: 165, weightKg: 60, goal: 'lose', activity: 'mid' }, now, incomplete: {} };
  const walk = r => /15-minute walk/.test(JSON.stringify(r.focus || []));
  ok(walk(weekReport(o)), 'positive control: the week report suggests a walk at 2,500 steps');
  ok(!walk(weekReport({ ...o, noSteps: true })), 'no walk suggestion while the gate sets no step challenge');
  const src2 = src('adapt.js');
  ok(/o\.rehab \|\| o\.noSteps/.test(src2), 'the food check-in offers no "walk more steps" choice either');
  ok(/noSteps: stepsOff\(\)/.test(src('food.js')) && (src('food.js').match(/noSteps: stepsOff\(\)/g) || []).length === 2 && /activityGate\(ctx\.S/.test(src('food.js')), 'Food passes the gate\'s answer to both');
  ok(/noSteps:/.test(src('foodsync.js')), 'and so does the week summary');
  const wts = Array.from({ length: 22 }, (_, i) => ({ at: now - i * D, kg: 70 }));
  const base = { weights: wts, goal: 'lose', target: { kcal: 1800 }, adapt: {}, avgSteps: 6000, now };
  const labels = r => (r?.choices || []).map(c => c.label).join(' | ');
  ok(/Walk 2,000 more steps a day/.test(labels(evaluate(base))), 'positive control: a stalled check-in offers "walk more steps"');
  const heldChoices = labels(evaluate({ ...base, noSteps: true }));
  ok(!/steps/i.test(heldChoices) && /Give it two more weeks/.test(heldChoices), 'check-in: the steps choice is removed under the hold, the others stay');
}

/* ---------- 7. one gate, no second rule ---------- */
for (const f of ['braincheck.js', 'brain.js', 'longevity.js', 'longevity-ui.js', 'braincheck-ui.js', 'weekly.js', 'adapt.js'])
  ok(!/exSafety|exertional|doctorHold|S\.lg\b/.test(src(f)), `${f} reads no symptom itself: it asks the gate`);

console.log(`tw-exercise-age: all ${n} pass`);
