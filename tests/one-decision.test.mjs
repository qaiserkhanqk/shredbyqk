// One decision, one explanation; one load-spike number; holds that hold; Muhammad's on-phone health context.
// Run: NODE_PATH=... TZ=Asia/Dubai node tests/one-decision.test.mjs
import { readFileSync } from 'node:fs';
import { oneReason, decider } from '../js/one-reason.js';
import { combine } from '../js/personal.js';
import { SPIKE_RATIO, loadSpike } from '../js/load.js';
import { RULE, RULES } from '../js/brain-rules.js';
import { planAdjust, decideToday } from '../js/brain-today.js';
import { coachFacts, NEVER_KEYS } from '../js/coach-context.js';
import { answer } from '../js/assist.js';
import { waterGoal } from '../js/weekly.js';

let fails = 0, n = 0;
const check = (name, ok, extra = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !extra ? '' : ' — ' + extra}`); };

// --- one reason ---
const ready = { load: 0.95, setDelta: -1, note: 'Your morning check says go lighter.' }, brain = { load: 0.95, setDelta: 0, note: "Today's plan was adjusted: lighter session." }, back = { load: 0.8, setDelta: 0, note: 'Welcome back! Session 2 of 4 at 80%.' };
check('one source: its note, unchanged', oneReason([ready, null]) === ready.note);
check('two sources: one reason (the lightest), and a short clause for the other', oneReason([ready, brain, back]).startsWith(back.note) && /2 other signs point the same way/.test(oneReason([ready, brain, back])) && !oneReason([ready, brain, back]).includes(brain.note));
check('a hold decides before any load', decider([back, { hold: true, load: 0.9, note: 'Rest today.' }]).note === 'Rest today.');
check('ties keep the first (her own check-in before the app\'s reading)', decider([ready, { ...brain, setDelta: -1 }]) === ready);
check('nothing eases: the first note stands alone', oneReason([{ setDelta: 1, note: 'One more set.' }]) === 'One more set.');
check('no notes: empty', oneReason([{ load: 1 }, null]) === '');
check('the numbers still come from combine(): lightest load, fewest sets', (c => c.load === 0.8 && c.setDelta === -1)(combine(ready, brain, back)));

// --- one spike number ---
check('load spike: one number, the stricter 1.3', SPIKE_RATIO === 1.3 && RULE['recovery.load-spike'].when.v === SPIKE_RATIO);
{ const DAY = 864e5, now = new Date(2026, 11, 22, 12).getTime(), ss = [];
  for (let w = 1; w <= 3; w++) for (let i = 0; i < 3; i++) ss.push({ at: now - (w * 7 + i) * DAY, rpe: 5, minutes: 40 });
  for (let i = 0; i < 4; i++) ss.push({ at: now - i * DAY, rpe: 5, minutes: 42 });
  const sp = loadSpike(ss, now);
  check('a 40% jump is a spike for the morning recommendation…', sp.ratio === 1.4 && sp.spike === true, JSON.stringify(sp));
  const d = decideToday({ profile: { sex: 'male', age: 30 }, sessions: [], loads: ss, readiness: [], food: { log: [] }, moodLog: [] }, { now });
  check('…and now for the daily brain too (it waited for 50% before)', d.fired.includes('recovery.load-spike'), JSON.stringify(d.fired)); }

// --- holds that hold ---
check('pregnancy and rehab rules are marked as holds', RULE['safety.pregnancy'].blocksIncrease && RULE['rehab.protect'].blocksIncrease && RULES.filter(r => r.tier <= 1).every(r => r.blocksIncrease || r.card));
{ const none = planAdjust({ changes: [], fired: [] }), preg = planAdjust({ changes: [], fired: ['safety.pregnancy'] }), rehab = planAdjust({ changes: [], fired: ['rehab.protect'] });
  check('nothing fired: no adjustment', none === null);
  check('pregnancy or rehab with nothing else to change: a hold on increases, no note, no weight change', preg?.noIncrease && preg.load === 1 && preg.setDelta === 0 && !preg.note && rehab?.noIncrease);
  check('…so a learned "one more set" is not added that day', combine(preg, { setDelta: 1, note: 'One more set.' }).setDelta === 0 && combine(null, { setDelta: 1 }).setDelta === 1);
  check('…and a fewer-sets change still applies', combine(rehab, { setDelta: -1 }).setDelta === -1); }

// --- Muhammad's on-phone health context ---
{ const S = { profile: { healthFlags: ['diabetes', 'endometriosis'], meds: 'metformin, levothyroxine', healthAnswered: true }, moodLog: [{ day: '2026-12-22', mood: 1, note: 'private words' }], bloods: [{ id: 'ferritin', value: 9 }], dna: { genes: ['x'] } };
  const f = coachFacts(S, { adjust: { hold: true, load: 0.9, note: 'Rest today: no weights.' }, brain: { changes: [{ text: 'Rest today: no weights', private: false }, { text: 'Lighter session', private: true }] }, rehab: { name: 'Knee pain', phase: 2, phases: 4 }, cycleHardDay: true });
  const flat = JSON.stringify(f);
  check('conditions by label, medicines as a count only', f.conditions.length === 2 && f.medicines.any && f.medicines.count === 2 && !/metformin|levothyroxine/.test(flat));
  check('rehab, today\'s hold and the public change lines', f.rehab.name === 'Knee pain' && f.today.hold && f.today.changes.length === 1);
  check('never a mood note, a blood value or genetic data', !/private words|ferritin|"genes"|\b9\b/.test(flat) && NEVER_KEYS.every(k => !new RegExp(`"${k}"`).test(flat)));
  check('cycle: one boolean, and nothing at all when she has not allowed it', JSON.stringify(f.cycle) === '{"hardDay":true}' && coachFacts(S, {}).cycle === null);
  const w = { name: 'Push day', items: ['Bench 3x8'], minutes: 40, rest: false, done: false };
  check('Muhammad on a hold day: says rest, lists no session', (r => /rest day for you/.test(r.reply) && !/Bench/.test(r.reply))(answer('workout', { workout: w, health: f })));
  check('…Roman Urdu uses aap', /Aaj aap ke liye aaram/.test(answer('workout', { workout: w, health: f }, 'roman').reply));
  check('a rehab plan gets one line; no health context reads as before', /knee pain plan is active/.test(answer('workout', { workout: w, health: { ...f, today: { hold: false } } }).reply) && /Bench/.test(answer('workout', { workout: w }).reply)); }

// --- a tip is not a plan change ---
{ const { todayHooks, actsOnPlan, OWNER } = await import('../js/brain-hooks.js'); const { SETTINGS } = await import('../js/brain-rules.js');
  const advice = Object.entries(SETTINGS).flatMap(([s, vs]) => Object.keys(vs).map(v => [s, v])).filter(([s, v]) => !actsOnPlan(s, v) && !(s === 'intensity' && v === 'harder') && !(s === 'volume'));
  check('every advice-only setting has an owning screen and a flag', advice.every(([s, v]) => OWNER[`${s}.${v}`]), advice.filter(([s, v]) => !OWNER[`${s}.${v}`]).join(' '));
  check('weight and set changes are plan changes; bed-earlier and eat-enough are not', actsOnPlan('intensity', 'lighter') && actsOnPlan('volume', 'less') && actsOnPlan('session', 'rest-day') && !actsOnPlan('recovery', 'sleep-early') && !actsOnPlan('food', 'eat-enough') && !actsOnPlan('session', 'no-hiit'));
  const h = todayHooks({ changes: [{ setting: 'session', value: 'no-hiit', text: 'No hard intervals today', rule: 'safety.doctor-flag' }, { setting: 'food', value: 'eat-enough', text: 'Eat enough today', rule: 'safety.low-energy' }, { setting: 'recovery', value: 'sleep-early', text: 'x', rule: 'r', undone: true }] });
  check('hooks: Training reads noHardIntervals, Food reads eatEnough; an undone tip is not a flag', h.training.noHardIntervals && h.food.eatEnough && h.sleep.bedEarlier === false && h.tips.length === 2);
  check('hooks: a quiet day has every flag false', (q => Object.values(q.training).concat(Object.values(q.food), Object.values(q.sleep)).every(v => v === false))(todayHooks(null)));
  const ui = readFileSync(new URL('../js/brain-today-ui.js', import.meta.url), 'utf8');
  check('Home: a tips-only day is titled "Worth doing today", not "plan was adjusted"', /tipsOnly \? 'Worth doing today'/.test(ui) && /suggestions, not changes/.test(ui)); }

// --- one water goal ---
{ const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  check('the app has no second copy of the water formula', !/kg \* 35 \/ 250/.test(app) && /waterGoalUnits\(kg\)/.test(app) && waterGoal(70) === 10); }
console.log(fails ? `one-decision: ${fails} of ${n} FAILED` : `one-decision: all ${n} pass`); if (fails) process.exit(1);
