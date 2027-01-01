// The whole flow, one change at a time (QK, 31 Dec 2026: "if someone has a poor skin, what happens to their diet, what
// happens to their workouts"). Made-up members only. Each has two steady weeks behind them and then ONE thing changes.
// Every answer comes from the app's real modules; nothing about a member is worked out here.
//
//   node tools/member-flow.mjs            a table: what changed at once, and the next day
//   node tools/member-flow.mjs --json     the same as JSON (the flow map is drawn from it)
//   import { MEMBERS, runAll } from './tools/member-flow.mjs'   (tests/member-flow.test.mjs)
import * as BT from '../js/brain-today.js';
import { bloodsForBrain, cycleForBrain, normBloods } from '../js/brain-signals.js';
import { todayHooks } from '../js/brain-hooks.js';
import { activityGate } from '../js/activity-gate.js';
import { setUrgent } from '../js/exercise-safety.js';
import { runAdjust } from '../js/run-guard.js';
import { painAreas, conditionGuards, conditionAdjust, rehabAdjust } from '../js/train-guard.js';
import { guardsOf } from '../js/nutrition-conditions.js';
import { foodTips } from '../js/food-tips.js';
import { targets } from '../js/nutrition.js';
import * as N from '../js/nutrition.js';
import * as BP from '../js/bloodsplan.js';
import { ferritin } from '../js/connections.js';
import { latestAll } from '../js/bloods.js';
import { gather as focusGather, focus } from '../js/beauty/focus.js';
import * as SR from '../js/skinroutine.js';
import * as H from '../js/hair.js';
import { lifeStage } from '../js/lifestage.js';
import { careDue } from '../js/mood.js';
import { verdicts } from '../js/dept-verdicts.js';
import { supervise } from '../js/twin-supervise.js';
import { combine } from '../js/personal.js';
import * as D from '../js/decision.js';
import * as WL from '../js/weaklinks.js';
import { LIB } from '../js/library.js';
import { setExtra, sayIll } from '../js/brain-checkin.js';
import { bloodsMinor } from '../js/bloods-age.js';
import { addDays, healthSignals } from '../js/health.js';
import { dayKey, recommendToday } from '../js/load.js';
import { ZONES } from '../js/skincheck.js';
import { COND } from '../js/rehab.js';
import { setFuelHold } from '../js/nutrition-targets.js';
import { fuelCheck, setSnapshot, clearSnapshot, foodHook } from '../js/cycle-care.js';

const DAY = 864e5;
export const NOW = new Date(2026, 11, 10, 8, 0).getTime();
const at = (key, h = 8) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, h).getTime(); };
const HARD_RUN = [{ kind: 'run', band: 'tempo', type: 'tempo' }];

/* ---------- A steady member: 90 nights, regular meals, regular training, calm check-ins ---------- */
const WEEK_FOOD = [['roti', 45], ['daal', 18], ['chicken', 40], ['rice', 60]];
function member({ sex = 'female', age = 32, profile = {}, watch = true } = {}) {
  const today = dayKey(NOW), S = { profile: { sex, age, heightCm: sex === 'male' ? 176 : 163, weightKg: sex === 'male' ? 80 : 64, goal: 'health', activity: 'moderate', days: 3, ...profile }, sessions: [], loads: [], readiness: [], moodLog: [], food: { log: [], water: {}, prefs: {} }, health: { data: { nights: {}, nightly: { hrv_sdnn: {}, skin_temp: {} }, daily: { resting_hr: {} } } } };
  const h = S.health.data;
  for (let i = 1; i <= 90; i++) {
    const k = addDays(today, -i), w = (i % 3) - 1;
    if (watch) { h.nights[k] = { asleepMin: (7.5 + w * 0.3) * 60, start: at(k, 23), end: at(addDays(k, 1), 7), source: 'w', sourceName: 'Watch' }; h.nightly.hrv_sdnn[k] = { value: 60 + w * 4, source: 'w' }; h.nightly.skin_temp[k] = { value: 34 + w * 0.1, source: 'w' }; h.daily.resting_hr[addDays(k, 1)] = { value: 55 + w, source: 'w' }; }
    S.readiness.push({ at: at(k), sleepQ: 3, fatigue: 3, stress: 2, soreness: 3 + (w > 0 ? 1 : 0) });
    S.moodLog.push({ day: k, at: at(k), mood: 4 });
    S.food.water[k] = 8;
  }
  const t = targets(S.profile);
  for (let i = 1; i <= 14; i++) for (const [name, hr] of [['breakfast', 9], ['lunch', 13], ['dinner', 20]]) S.food.log.push({ id: `${name}${i}`, at: at(addDays(today, -i), hr), kcal: Math.round(t.kcal / 3), protein: Math.round(t.protein / 3), carbs: 60, fat: 15, name });
  for (let i = 1; i <= 28; i += 2) S.loads.push({ at: at(addDays(today, -i), 18), rpe: 6, minutes: 50, load: 300 });
  return S;
}
const ck = (S, x = {}, now = NOW) => { S.readiness.push({ at: now - 60e3, sleepQ: 3, fatigue: 3, stress: 2, soreness: 3, ...x }); return S; };
const night = (S, x, k = addDays(dayKey(NOW), -1)) => { const d = S.health.data; if (x.h) d.nights[k].asleepMin = x.h * 60; if (x.hrv) d.nightly.hrv_sdnn[k].value = x.hrv; if (x.temp) d.nightly.skin_temp[k].value = x.temp; if (x.rhr) d.daily.resting_hr[addDays(k, 1)].value = x.rhr; return S; };
const blood = (S, id, value, unit, lo, hi) => { ((S.longevity ||= {}).bloods ||= []).push({ id, value, unit, si: value, at: NOW - 2 * DAY, confirmed: true, ...(lo != null ? { lo } : {}), ...(hi != null ? { hi } : {}), lab: 'Made-up lab', src: 'typed', created: NOW - DAY }); return S; };
const skinTold = (S, concerns, x = {}) => { (S.beauty ||= {}).skin = { routine: { at: NOW - 40 * DAY, answers: { type: 'normal', sensitive: 'no', concerns, preg: 'no', rx: ['none'], ...x } } }; };
const spots = (S, n) => { const today = dayKey(NOW); (S.skin ||= {}).feel ||= {}; for (let i = 0; i < 14; i++) S.skin.feel[addDays(today, -i)] = { tags: i < n ? ['spots'] : ['calm'] }; skinTold(S, ['breakouts']); return S; };
const sweet = (S, k = 2.2) => { const today = dayKey(NOW); S.food.log = []; const ids = ['naan', 'jalebi', 'gulabJamun', 'mithai', 'cake']; const dish = ids.find(x => N.DISH[x]) || N.DISHES.find(x => /naan|jalebi|gulab/i.test(x.name))?.id, plain = N.DISHES.find(x => /daal|lentil/i.test(x.name))?.id;
  for (let i = 1; i <= 20; i++) for (let m = 0; m < 3; m++) { const id = i <= 3 || m === 0 ? dish : plain, n = i <= 3 ? k : m === 0 ? 1 : 1.5, e = N.estimate({ t: 'dish', id }, { n }); S.food.log.push({ id: `s${i}${m}`, at: at(addDays(today, -i), 9 + m * 5), ref: { t: 'dish', id }, opts: { n }, ...e, kcal: Math.round(targets(S.profile).kcal / 3), protein: Math.round(targets(S.profile).protein / 3) }); } return S; };
const check = (x, daysAgo, extra = {}) => ({ id: `c${daysAgo}`, at: NOW - daysAgo * DAY, lightOk: true, quality: 'good', zones: Object.fromEntries(ZONES.map(z => z.id).map(z => [z, { scores: { tone: 20, redness: 20, shine: 20, texture: 20, spots: 20, ...x }, counts: { breakouts: 0 } }])), ...extra });
const faces = (S, x, concerns = [], profile = {}) => { (S.skinCheck ||= {}).checks = [check(x, 4), check(x, 0)]; skinTold(S, concerns, profile); return S; };
const comb = (S, n) => { (S.beauty ||= {}).hair = { concerns: ['shedding'], counts: Array.from({ length: 12 }, (_, i) => ({ at: NOW - (11 - i) * 7 * DAY, n: i < 4 ? 40 : n })) }; return S; };
const cycle = (status, x = {}) => ({ status, label: status, phase: null, evidence: null, starts: [], paused: false, ...x });

/* ---------- The members: one starting change each ---------- */
// from: the department where the change is entered. day2: what is entered the next morning (nothing = no new entry).
export const MEMBERS = Object.freeze([
  { id: 'steady', from: 'none', say: 'Nothing changes', make: () => ck(member()) },
  { id: 'spots-few', from: 'skin', say: 'Spots on 4 of 14 days', make: () => spots(ck(member()), 4) },
  { id: 'spots-most', from: 'skin', say: 'Spots on 12 of 14 days', make: () => spots(ck(member()), 12) },
  { id: 'spots-severe', from: 'skin', say: 'Rates breakouts very bad', make: () => { const S = spots(ck(member({ sex: 'male', age: 22 })), 6); S.skin.ratings = [{ at: NOW - DAY, r: { breakouts: 4 } }]; return S; } },
  { id: 'spots-sweet', from: 'skin', say: 'Spots, and more sweet food than usual', make: () => sweet(spots(ck(member({ sex: 'male', age: 23 })), 8)) },
  { id: 'sweet-only', from: 'food', say: 'More sweet food than usual, clear skin', make: () => sweet(ck(member({ sex: 'male', age: 23 }))) },
  { id: 'spots-teen', from: 'skin', say: 'Age 16, spots and more sweet food', make: () => sweet(spots(ck(member({ sex: 'male', age: 16 })), 8)) },
  { id: 'dry-light', from: 'skin', say: 'Dry skin, lighter tone', make: () => faces(ck(member()), {}, ['dryness'], { type: 'dry', tone: 'fair' }) },
  { id: 'dry-deep', from: 'skin', say: 'Dry skin, deeper tone', make: () => faces(ck(member()), {}, ['dryness'], { type: 'dry', tone: 'deep' }) },
  { id: 'red-light', from: 'skin', say: 'Red cheeks on two checks, lighter tone', make: () => faces(ck(member()), { redness: 70 }, ['redness'], { type: 'normal', tone: 'fair' }) },
  { id: 'red-deep', from: 'skin', say: 'Red cheeks on two checks, deeper tone', make: () => faces(ck(member()), { redness: 70 }, ['redness'], { type: 'normal', tone: 'deep' }) },
  { id: 'dark-marks', from: 'skin', say: 'Dark marks on two checks, deeper tone', make: () => faces(ck(member()), { spots: 70, tone: 70 }, ['pigmentation'], { type: 'normal', tone: 'deep' }) },
  { id: 'shed', from: 'hair', say: 'Hair shedding up for 8 weeks', make: () => comb(ck(member()), 90) },
  { id: 'shed-lowprotein', from: 'hair', say: 'Shedding, and little protein', make: () => { const S = comb(ck(member()), 90); for (const e of S.food.log) e.protein = Math.round(e.protein * 0.5); return S; } },
  { id: 'shed-ferritin', from: 'hair', say: 'Shedding, and low iron stores', make: () => { const S = blood(comb(ck(member()), 90), 'ferritin', 8, 'µg/L', 15, 150); S.reported = { items: { shedding: { at: NOW }, tired: { at: NOW } }, none: null }; return S; } },
  { id: 'ferritin-low', from: 'bloods', say: 'New result: low iron stores', make: () => blood(ck(member()), 'ferritin', 8, 'µg/L', 15, 150) },
  { id: 'hb-low', from: 'bloods', say: 'New result: low haemoglobin', make: () => blood(ck(member()), 'hb', 105, 'g/L', 120, 150) },
  { id: 'vitd-low', from: 'bloods', say: 'New result: low vitamin D', make: () => blood(ck(member()), 'vitd', 30, 'nmol/L', 50, 125) },
  { id: 'b12-low', from: 'bloods', say: 'New result: low B12', make: () => blood(ck(member()), 'b12', 100, 'pmol/L', 150, 650) },
  { id: 'ldl-high', from: 'bloods', say: 'New result: high LDL cholesterol', make: () => blood(ck(member({ sex: 'male', age: 45 })), 'ldl', 4.4, 'mmol/L', null, 3.4) },
  { id: 'tsh-high', from: 'bloods', say: 'New result: thyroid (TSH) high', make: () => blood(ck(member()), 'tsh', 8, 'mIU/L', 0.4, 4) },
  { id: 'glucose-urgent', from: 'bloods', say: 'New result: very high blood sugar', make: () => { const S = blood(ck(member({ sex: 'male', age: 45 })), 'glucose', 18, 'mmol/L', 3.9, 5.5); return S; } },
  { id: 'sleep-6', from: 'sleep', say: 'One short night (5 h 30)', make: () => night(ck(member()), { h: 5.5 }) },
  { id: 'sleep-4', from: 'sleep', say: 'One very short night (4 h)', make: () => night(ck(member(), { sleepQ: 6 }), { h: 4 }) },
  { id: 'sleep-nowatch', from: 'sleep', say: 'Very short night typed in, no watch', make: () => ck(member({ watch: false }), { sleepH: 4, sleepQ: 6 }) },
  { id: 'hrv-low', from: 'recovery', say: 'HRV well down for a week', make: () => { const S = ck(member()); for (let i = 1; i <= 7; i++) night(S, { hrv: 38 }, addDays(dayKey(NOW), -i)); return S; } },
  { id: 'poor-checkin', from: 'recovery', say: 'Poor morning check-in, no watch', make: () => ck(member({ watch: false }), { sleepQ: 6, fatigue: 6, stress: 5, soreness: 6 }) },
  { id: 'sore', from: 'recovery', say: 'Very sore today', make: () => ck(member(), { soreness: 7 }) },
  { id: 'stress-high', from: 'mind', say: 'High stress in the check-in', make: () => ck(member(), { stress: 7 }) },
  { id: 'mood-low', from: 'mind', say: 'Low mood for two weeks', make: () => { const S = ck(member()); for (const e of S.moodLog) if (e.at > NOW - 14 * DAY) e.mood = 2; S.moodLog.push({ day: dayKey(NOW), at: NOW, mood: 2 }); return S; } },
  { id: 'load-spike', from: 'training', say: 'Training load doubled this week', make: () => { const S = ck(member()); for (let i = 1; i <= 6; i++) S.loads.push({ at: NOW - i * DAY, rpe: 9, minutes: 90, load: 810 }); return S; } },
  { id: 'eat-low', from: 'food', say: 'Eating far under target while training', make: () => { const S = ck(member({ profile: { bodyFat: 24 } })); for (const e of S.food.log) { e.kcal = Math.round(e.kcal * 0.5); } return S; } },
  { id: 'protein-low', from: 'food', say: 'Protein well under target', make: () => { const S = ck(member()); for (const e of S.food.log) e.protein = Math.round(e.protein * 0.5); return S; } },
  { id: 'knee', from: 'rehab', say: 'Sore knee noted', make: () => ck(member({ profile: { pain: ['knee'] } })) },
  { id: 'back', from: 'rehab', say: 'Sore lower back noted', make: () => ck(member({ profile: { pain: ['back'] } })) },
  { id: 'rehab-on', from: 'rehab', say: 'Knee rehab programme started', make: () => { const S = ck(member()); S.rehab = { active: { cond: 'pfp', start: NOW - DAY, checkins: [] } }; return S; } },
  { id: 'rehab-stop', from: 'rehab', say: 'Warning sign in a rehab session', make: () => { const S = ck(member()); S.rehab = { active: { cond: 'pfp', start: NOW - 9 * DAY, checkins: [], paused: { at: NOW - 3600e3, where: 'Warning sign' } } }; return S; } },
  { id: 'jump-gap', from: 'perflab', say: 'Single-leg jump test: one leg 20% behind', make: () => { const S = ck(member()); S.combine = { results: { slHop: { L: 30, R: 24, at: NOW - 3600e3 } } }; return S; } },
  { id: 'knee-in', from: 'perflab', say: 'Camera knee check: the knee moves inwards', make: () => { const S = ck(member()); S.knees = [{ at: NOW - 3600e3, L: 14, R: 6, quality: 80 }]; return S; } },
  { id: 'ill', from: 'recovery', say: 'Says "I\'m ill today"', make: () => { const S = ck(member()); sayIll(S, dayKey(NOW), true); return S; } },
  { id: 'ill-watch', from: 'recovery', say: 'Watch: warmer and faster pulse', make: () => night(ck(member()), { temp: 35, rhr: 65 }) },
  { id: 'period-late', from: 'cycle', say: 'Period three weeks late', make: () => ck(member()), cycle: () => cycle('natural', { starts: ['2026-09-26', '2026-10-24'], nextStart: '2026-11-21', lastPeriod: '2026-10-24' }) },
  { id: 'period-gone', from: 'cycle', say: 'No period for 100 days, in a calorie deficit', make: () => { const S = ck(member({ profile: { goal: 'lose' } })); return S; }, cycle: () => cycle('natural', { starts: ['2026-09-01'], lastPeriod: '2026-09-01' }), fuel: { noPeriodDays: 100, deficit: true } },
  { id: 'cramps', from: 'cycle', say: 'First day of a period, strong cramps', make: () => { const S = ck(member()); S.moodLog.push({ day: dayKey(NOW), at: NOW, mood: 3 }); S.moodLog = setExtra(S.moodLog, dayKey(NOW), 'cramps', 3); return S; }, cycle: () => cycle('natural', { phase: { status: 'observed', label: 'Period' }, starts: ['2026-11-12', '2026-12-10'], lastPeriod: '2026-12-10' }) },
  { id: 'pregnant', from: 'cycle', say: 'Says she is pregnant', make: () => ck(member({ profile: { goal: 'lose', pregnant: true } })), cycle: () => cycle('pregnant') },
  { id: 'breastfeeding', from: 'cycle', say: 'Breastfeeding', make: () => ck(member({ profile: { goal: 'lose', breastfeeding: true } })) },
  { id: 'menopause', from: 'cycle', say: 'Says menopause', make: () => ck(member({ age: 53 })), cycle: () => cycle('menopause') },
  { id: 'bp-urgent', from: 'longevity', say: 'Very high blood pressure reading', make: () => { const S = ck(member({ sex: 'male', age: 50 })); setUrgent(S, 'bp', { now: NOW - 60e3 }); return S; } },
  { id: 'bp-known', from: 'longevity', say: 'Adds high blood pressure to the profile', make: () => ck(member({ sex: 'male', age: 50, profile: { healthFlags: ['bp'] } })) },
  { id: 'heat', from: 'training', say: 'Outdoor session in extreme heat', make: () => { const S = ck(member()); S.dayBrainPrefs = { outdoor: { [dayKey(NOW)]: 'very-hot' } }; return S; } },
]);

/* ---------- What every department shows for this member at this moment ---------- */
export function look(m, S, now) {
  const day = dayKey(now), minor = bloodsMinor(S.profile), sex = S.profile.sex;
  BP.update(S, now);
  const rows = BP.getBloodsSignals(S, now).filter(x => (x.id !== 'ferritin' || x.band === 'urgent') && (!minor || x.band === 'urgent')); // as js/app.js setBrainProviders
  WL.update(S, LIB, { nextIndex: 0, planLen: 4 }, now); // correctives, as js/weaklinks-ui.js after a test
  const fix = WL.forSession([['squat', 3, 8, 120], ['bench', 3, 8, 120]], S.weakLinks, LIB, { dayIndex: 0, planLen: 4 }).added.map(x => LIB[x.id]?.name || x.id);
  const cyc = m.cycle ? m.cycle() : null, bCyc = cyc ? cycleForBrain(cyc) : null;
  clearSnapshot(); if (m.fuel) { const f = fuelCheck(m.fuel); setSnapshot({ day, kinds: [], fuel: !!f }); }
  const c = S.readiness.find(r => dayKey(r.at) === day) || null, level = c ? recommendToday({ check: c, history: S.readiness.filter(r => r !== c), sessions: S.loads, band: healthSignals(S.health.data, day), now }).level : null;
  const d = BT.decideToday(S, { now, bloods: normBloods(bloodsForBrain(rows, sex)), cycle: bCyc });
  const hooks = todayHooks(d), want = BT.planAdjust(d), cond = conditionGuards(S, { now, lifeStage: { cycleStatus: cyc?.status || null, cycle: cyc } }), areas = painAreas(S, { rehabArea: COND[S.rehab?.active?.cond]?.area });
  const adj = combine(want, rehabAdjust(S, { light: null, warning: !!S.rehab?.active?.paused }), conditionAdjust(cond));
  const gate = activityGate(S, { now, hold: adj?.hold ? 'Your check-in or health data says rest today.' : null }); // as js/app.js gateNow
  const run = runAdjust({ gate, guards: cond, areas, level, noHardIntervals: hooks.training.noHardIntervals, dayLighter: !!want && !want.hold && want.load < 1, heat: d.signals.heat?.value || null, rehabLight: null, ramadan: false }, HARD_RUN);
  const hook = foodHook(S, now); setFuelHold(hook.holdDeficit === true); // as js/food.js
  const g = guardsOf(S, { cycleStatus: cyc?.status || null }), t = targets(S.profile, {}), bias = BP.foodBias(S, {});
  const pend = Object.values(BP.ensure(S).changes || {}).filter(x => !x.hold), fe = ferritin(S, now), bl = latestAll(S.longevity?.bloods || [], sex);
  const inputs = focusGather(S, { N, now, bloods: bl }), concerns = [...(S.beauty?.skin?.routine?.answers?.concerns || []), ...(S.beauty?.hair?.concerns || [])];
  const foodLow = hooks.food.eatEnough || (d.signals.protein?.value === 0) || null, routine = S.beauty?.skin?.routine;
  const skin = focus('skin', { ...inputs, minor, acne: concerns.includes('breakouts'), cycle: undefined }).cards.map(x => x.id), hair = focus('hair', { ...inputs, minor, foodLow, losing: concerns.includes('shedding') }).cards.map(x => x.id);
  let offer = null; try { offer = routine ? SR.nextAdjustment(S.skinCheck?.checks || [], routine.answers || {}, routine, now, { has: [], held: new Set() }) : null; offer = offer?.add || offer?.offer || null; } catch { offer = null; }
  const ls = lifeStage(S, { cycleStatus: cyc?.status || null, cycle: cyc }), cards = d.cards.map(x => x.id);
  const allow = { cycle: true, bloods: true, skin: true }, verd = verdicts(d, { allow, has: { recovery: true, training: true, food: true, mind: true, schedule: true, rehab: !!S.rehab?.active }, rev: 1, held: { bloods: !!Object.keys(BP.ensure(S).urgentOpen || {}).length } }).list;
  const sup = supervise({ verdicts: verd, rev: 1, allow, want, flags: hooks, shown: { training: { open: gate.exercise && !adj?.hold, load: adj?.load ?? 1, setDelta: adj?.setDelta ?? 0 }, running: { hard: true, easy: run.easy, stopped: run.hold || run.swap } } });
  const rec = D.decide(S, { now, day, member: 'u1', planRev: '1', gate, brain: d, session: { id: 's1', planned: true, minutes: 60, fullMinutes: 60, exercises: 6 }, step: { act: 'start', label: 'Start today\'s workout', why: 'It is on your plan for today.', go: 'train' }, checkin: c ? { at: c.at, level } : null });
  const open = gate.exercise && !adj?.hold;
  return { raw: { d, rec, gate, sup, hooks, run, skin, hair, offer, fe }, now: {
    training: !open ? `closed: ${gate.exercise ? 'rest' : gate.reason}` : [adj?.load && adj.load < 1 ? `weights ${Math.round((1 - adj.load) * 100)}% lighter` : '', adj?.setDelta < 0 ? 'one set fewer' : '', adj?.noIncrease || adj?.noAdd ? 'nothing added' : '', fix.length ? `corrective added: ${fix.join(', ')}` : '', areas.length ? `works around: ${areas.join(', ')}` : '', cond.active?.filter(x => !/youth|older/.test(x)).join(', ')].filter(Boolean).join('; ') || 'as planned',
    running: run.hold ? 'no run' : run.swap ? 'swapped for low impact' : run.easy ? 'hard run becomes easy' : 'as planned',
    food: [`${t.kcal} kcal`, hook.holdDeficit ? 'deficit paused' : '', ...foodTips(hooks, { guards: g }).map(x => x.key), ...bias.dishes.length ? ['meals re-ordered'] : [], ...pend.filter(x => x.area === 'food').map(x => `offer: ${x.action}`), hooks.food.noCaloriePressure ? 'no "over" mark' : ''].filter(Boolean).join('; '),
    sleep: hooks.sleep.bedEarlier ? 'bed 30 minutes earlier' : 'as usual',
    mind: [careDue(S, now) ? 'support card' : '', cards.includes('mind.support') ? 'support on Home' : '', ...cards.filter(x => /^mind\.(?!support)|stress/.test(x))].filter(Boolean).join('; ') || 'nothing new',
    skin: [...skin, offer ? `routine: ${offer.key || offer.rule}` : '', ...cards.filter(x => x.startsWith('skin.'))].filter(Boolean).join('; ') || 'nothing new',
    hair: [...hair, ...cards.filter(x => x.startsWith('hair.')), H.redFlags(S.beauty?.hair || {}, S.beauty?.hair?.counts || []).length ? 'see a doctor' : ''].filter(Boolean).join('; ') || 'nothing new',
    bloods: [Object.keys(BP.ensure(S).urgentOpen || {}).length ? 'urgent: see a doctor' : '', fe?.flagged ? 'ask your doctor about iron' : '', ...pend.map(x => x.kind === 'doctor' || x.area === 'nudge' ? `ask: ${x.action}` : ''), hooks.training.noHardIntervals ? 'doctor flag' : ''].filter(Boolean).join('; ') || 'nothing new',
    lifeStage: ls.pregnant ? 'pregnant' : ls.breastfeeding ? 'breastfeeding' : ls.postpartum ? 'after a birth' : cyc?.status || 'not set',
    home: rec.restricted ? 'Training is off today' : cards.join('; ') || 'nothing new',
    twin: verd.filter(v => !['no-change', 'cannot-tell'].includes(v.result)).map(v => `${v.dept}: ${v.result}`).join('; ') || 'no change',
    supervisor: sup.ok ? 'all followed' : sup.found.map(f => `${f.dept}: ${f.check}`).join('; '),
    muhammad: D.forTalk(rec).what,
  } };
}
/** The next morning: yesterday's one-day entries are over, nothing new is entered, a normal night was recorded. */
function nextDay(S, now) {
  const last = dayKey(now), t = now + DAY, d = S.health.data;
  if (Object.keys(d.nights).length) { d.nights[last] = { asleepMin: 450, start: at(last, 23), end: at(addDays(last, 1), 7), source: 'w', sourceName: 'Watch' }; d.nightly.hrv_sdnn[last] = { value: 60, source: 'w' }; d.nightly.skin_temp[last] = { value: 34, source: 'w' }; d.daily.resting_hr[addDays(last, 1)] = { value: 55, source: 'w' }; }
  return t;
}
export const DEPTS = Object.freeze(['training', 'running', 'food', 'sleep', 'mind', 'skin', 'hair', 'bloods', 'lifeStage', 'home', 'twin']);
export function runOne(m) {
  const S = m.make(), a = look(m, S, NOW); BT.applyToday(S, a.raw.d, NOW);
  const t = nextDay(S, NOW), b = look(m, S, t); clearSnapshot();
  return { id: m.id, from: m.from, say: m.say, today: a.now, tomorrow: b.now, raw: a.raw, raw2: b.raw };
}
export function runAll() {
  // Compared with the same kind of member (sex, age, watch, goal) on a day when nothing happened.
  const out = MEMBERS.map(runOne), key = m => { const p = m.make().profile; return { sex: p.sex, age: p.age, profile: { goal: p.goal, ...(p.bodyFat ? { bodyFat: p.bodyFat } : {}) } }; };
  return out.map((r, i) => { const quiet = runOne({ id: 'q', from: 'none', say: '', make: () => ck(member(key(MEMBERS[i]))) }), diff = (x, y) => Object.fromEntries(Object.keys(x).filter(k => x[k] !== y[k]).map(k => [k, x[k]])); return { ...r, changed: diff(r.today, quiet.today), changedNext: diff(r.tomorrow, quiet.tomorrow) }; });
}
if (process.argv[1]?.endsWith('member-flow.mjs')) {
  const all = runAll();
  if (process.argv.includes('--json')) console.log(JSON.stringify(all.map(({ raw, raw2, ...r }) => r), null, 1));
  else for (const r of all) { console.log(`\n${r.id}: ${r.say} [${r.from}]`); console.log('  now ', JSON.stringify(r.changed)); console.log('  next', JSON.stringify(r.changedNext)); }
}
