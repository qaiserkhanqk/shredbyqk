// Weekly check-ins (MacroFactor-style, QK 2026-12-05; were every two weeks): the scale decides what changes next, the client chooses how.
//
// Bodies adapt. As someone gets lighter they burn less, so a target that worked for a month stops working.
// Every 7 days the app asks for a morning weigh-in, reads the trend of the last 2–3 weeks (never one week: water
// swings hide the real change), and offers a small next step. After a change, the next week only lets it settle,
// so the body gets two weeks to show what a change did before another one is offered:
//   - weight held steady while cutting → first, gently, more movement (steps); eating less is the second option
//   - losing at a healthy pace → "keep going as you are", or a small nudge: 100 kcal less or 1,500 more steps
//   - losing too fast (over 1% of body weight a week) → eat a little more, to keep muscle
//   - bulking too slowly or too fast, or maintenance drifting → ±100–150 kcal
// Changes are small (100–150 kcal, 1,500–2,000 steps) and never go below the safety floor in targets().
// During rehab it never suggests eating less.
//
// Energy balance (14 Dec 2026 5/5 work (food)): when the food log and weigh-ins pass js/energy.js's quality gate, the app
// knows roughly what the person really burns. A calorie offer then sets the target from that burn ± the goal's rate
// (the plan's own deficit or surplus), instead of only a fixed ±100–150 step, and says so in plain words. Every hold
// and safeguard below still runs first and still wins: settle week, typo jumps, unusual week, Ramadan, pre-period,
// rough week, rehab/minors (no cut), the 7-of-14 logged days rule before "eat less", the safety floor and the ±600 cap.
// The scale still decides the direction; the burn estimate only sizes the step. Nothing changes until the person taps.
import { weightTrend, dayKey } from './weekly.js';
import { estimateExpenditure, energyLine } from './energy.js';
import * as N from './nutrition.js';
import { toMaintenance } from './diet-phase.js';
import { isUnusual, holdLine, currentNote } from './weeknote.js';

const DAY = 864e5;
export const CHECKIN_DAYS = 7;
export const SETTLE_DAYS = 13; // after a calorie or step change, wait this long before offering another
const r1 = v => Math.round(v * 10) / 10;
const fmt = v => Math.round(v).toLocaleString('en');

/** All weigh-ins, oldest first (the food log's weigh-ins plus body-scan weights). */
export const allWeights = S => [...(S.food?.weights || []), ...(S.scans || []).filter(s => +s.weight > 0).map(s => ({ at: s.at, kg: +s.weight }))]
  .filter(w => w.kg > 0).sort((a, b) => a.at - b.at);

// The client can pick a check-in weekday (adapt.checkinDow, 0 = Sunday … 6 = Saturday). Without one, a check-in is due
// 7 days after the last. With one, it falls on that weekday, at least 4 days after the last check-in.
export const MIN_GAP_DAYS = 4;
const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
/** When the next check-in falls due (ms), or null when there's nothing to count from (due now). */
export function nextCheckinAt(weights, adapt = {}, now = Date.now()) {
  const from = adapt.lastAt || (weights.length ? weights[0].at : null);
  if (from == null) return null;
  const dow = adapt.checkinDow;
  if (dow == null || dow === '' || !(+dow >= 0 && +dow <= 6)) return from + (CHECKIN_DAYS - 0.5) * DAY;
  const d = new Date(dayStart(from + MIN_GAP_DAYS * DAY));
  while (d.getDay() !== +dow) d.setDate(d.getDate() + 1);
  return d.getTime();
}
/** Is a check-in due? On the chosen weekday (or 7 days after the last one), or now if they never weighed in. */
export function checkinDue(weights, adapt = {}, now = Date.now()) {
  const at = nextCheckinAt(weights, adapt, now);
  return at == null || now >= at;
}
/** Days until the next check-in (0 when due). */
export function daysToCheckin(weights, adapt = {}, now = Date.now()) {
  const at = nextCheckinAt(weights, adapt, now);
  if (at == null || now >= at) return 0;
  return adapt.checkinDow == null || adapt.checkinDow === '' ? Math.max(0, Math.ceil((at + 0.5 * DAY - now) / DAY)) : Math.max(1, Math.round((dayStart(at) - dayStart(now)) / DAY));
}

/** The step goal now: the one chosen at a check-in, or what they already walk (at least 6,000). */
export function stepGoal(adapt = {}, avgSteps = 0) {
  if (adapt.stepGoal) return adapt.stepGoal;
  return Math.max(8000, Math.ceil((avgSteps || 0) / 500) * 500); // 8,000 a day until a check-in sets one (same as the Activity score)
}

/**
 * Read the last two to three weeks and decide what to offer.
 * o: { stage (maternalStage: pregnant, breastfeeding, after a birth, or null), noLess (under 18 or underweight: gaining is never answered with less food or more walking), weights, goal: 'lose'|'maintain'|'gain', target (from targets()), adapt, avgSteps, rehab, now, signals (js/signals.js), female, note (js/weeknote.js),
 *      log + incomplete (S.food.log, S.food.incomplete: for the burn estimate, js/energy.js) or energy (already worked out) }
 * Returns { kind, title, message, change: { kg, days } | null, choices: [{ id, label, delta?, steps?, fromEnergy? }], energy? }.
 */
export function evaluate(o) {
  const now = o.now ?? Date.now();
  // Weigh-ins in date order whatever order they arrive in (late imports, a reversed list), with exact repeats dropped:
  // the same weigh-ins must always give the same decision (13 Dec 2026 review, food.md F5).
  o = { ...o, weights: sortWeights(o.weights) };
  const energy = energyFor(o, now);
  let d = decide(o, energy);
  // Under 18 the body is still growing, and an underweight adult is meant to go up (js/nutrition.js deficitHeld): weight
  // going up is not drift there, so "eat less" and "walk more" are never offered (29 Dec 2026, safety: only removes [J]).
  if (o.noLess && d.choices.some(c => c.delta < 0 || c.steps)) d = { kind: 'settle', coachSteady: true, change: null, title: 'Thanks for weighing in', message: 'Keep everything as it is.', choices: [{ id: 'keep', label: 'OK' }] };
  if (!energy?.known) return d;
  // The burn estimate goes with every decision (the history keeps it); the sentence only where calories are discussed.
  const quiet = ['weigh', 'more', 'settle', 'check', 'unusual', 'ramadan', 'cycle', 'rough-week', 'goal-reached', 'stepup', 'stepup-hold', 'stepup-done', 'gain-review'];
  return { ...d, energy, ...(quiet.includes(d.kind) ? {} : { message: `${d.message} ${energyLine(energy)}` }) };
}
/** The energy-balance estimate for a check-in: passed in (o.energy), or worked out from o.log when the app passes the log. */
export function energyFor(o, now = o.now ?? Date.now()) {
  if (o.energy && typeof o.energy === 'object' && 'known' in o.energy) return o.energy;
  if (!Array.isArray(o.log)) return null;
  return estimateExpenditure({ log: o.log, incomplete: o.incomplete || {}, weights: o.weights || [], formulaTdee: +o.target?.tdee || null, now, targetFor: o.targetFor });
}
/** Biggest single calorie change an energy-based offer makes in one check-in (the ±600 total cap still applies). */
export const ENERGY_MAX_STEP = 300;
/**
 * The calorie target the burn estimate points to: burn minus the plan's deficit (lose), plus its surplus (gain), or the
 * burn itself (maintain). The deficit/surplus is the plan's own (pace, dated goal, or the usual 20% / 10%), read from
 * targets() before check-in adjustments, so a change of method never changes how fast the person chose to go.
 * less: for a step down, the higher of today's figure and the one it is easing to (js/energy.js), so a cut is never too big.
 */
export function energyTarget(energy, target, goal, less = false) {
  if (!energy?.known || !target || !(+target.tdee > 0)) return null;
  const E = less ? Math.max(energy.kcal, +energy.settled || 0) : energy.kcal, base = (+target.kcal || 0) - (+target.adjust || 0), tdee = +target.tdee;
  let want = E;
  if (goal === 'lose') want = E - Math.min(0.3 * E, base < tdee ? tdee - base : 0.2 * tdee);
  else if (goal === 'gain') want = E + Math.min(0.15 * E, base > tdee ? base - tdee : 0.1 * tdee);
  return Math.max(+target.floor || 1200, Math.round(want / 10) * 10);
}
/**
 * The weekly change this person chose, as a share of body weight (always positive), or null: a dated goal first, then the
 * pace of loss or the rate of gain. The check-in reads the scale against it (26 Dec 2026); null = the general range.
 */
export function aimPct(p = {}, goal = N.effectiveGoal(p)) {
  if (goal === 'lose') {
    const g = p.goalPlan; if (g?.deficit > 0) return +g.perWeekKg > 0 && +p.weightKg > 0 ? +g.perWeekKg / +p.weightKg * 100 : null;
    return N.PACES.find(x => x.id === p.pace)?.pct ?? null;
  }
  return goal === 'gain' ? N.GAIN_PACES.find(x => x.id === p.gainPace)?.pct ?? null : null;
}
/**
 * The one weekly pace, for the goal page and the check-in alike (29 Dec 2026: they used two, 0.1 and 0.44 kg for the same
 * person). The rate the plan aims for (the pace picked, a dated goal, her own calories, or the usual cut), and never more
 * than the food can bring about: down to the safety floor, inside the check-in's own ±600, against the measured burn when
 * it is known. → { kg, pct (of body weight), picked (she chose a rate), limited (the food leaves less room than the plan) } or null.
 */
export function weekAim(p = {}, { burn = null, target = N.targets(p) } = {}) {
  const goal = N.effectiveGoal(p), m = N.maintenance(p), kg = +p.weightKg; if (!['lose', 'gain'].includes(goal) || !m || !target?.kcal || target.trackOnly || !(kg > 0)) return null;
  const lose = goal === 'lose', base = N.baseKcal(p, m.tdee), plan = Math.max(0, lose ? m.tdee - base : base - m.tdee), adj = +target.adjust || 0;
  const B = +burn > 0 ? +burn : +target.tdee + (lose && target.held ? 0 : adj), fixed = target.held || target.condWhy;
  const end = fixed ? target.kcal : lose ? Math.max(+target.floor || 1200, target.kcal - Math.max(0, 600 + adj)) : target.kcal + Math.max(0, 600 - adj);
  const gap = Math.max(0, Math.min(plan, lose ? B - end : end - B)), out = gap * 7 / 7700;
  return { kg: out, pct: out / kg * 100, picked: aimPct(p, goal) != null, limited: gap < plan - 1 };
}
/** The same pace as evaluate() takes it. */
export function aimFor(p, o) { const a = weekAim(p, o); return a ? { aimPct: a.picked ? a.pct : null, planPct: a.pct, aimLimited: a.limited } : {}; }
/** [J] How far from the chosen rate still counts as on it (the trend's own "flat" line), and how far past it on a cut before the app says so. */
export const AIM_NEAR = 0.15, AIM_AHEAD = 0.25;
/** The goal weight for this goal, or null. A target set for losing is never read as one for gaining. */
export function goalWeightFor(p = {}, goal = N.effectiveGoal(p)) {
  if (goal === 'lose' && +p.goalPlan?.targetKg > 0) return +p.goalPlan.targetKg;
  return ['lose', 'gain'].includes(goal) && (p.goalKgFor || p.goal) === goal && +p.goalKg > 0 ? +p.goalKg : null;
}
function decide(o, energy) {
  const now = o.now ?? Date.now(), adapt = o.adapt || {}, goal = o.goal || 'maintain';
  // Weigh-ins on days the client marked before a period (w.cyc, js/signals.js cycleTag) can read high: the trend skips
  // them when the other weigh-ins still show two weeks or more, and they can never be the reason targets go down.
  const untagged = (o.weights || []).filter(w => !w.cyc), tagged7 = (o.weights || []).some(w => w.cyc && w.at > now - 7 * DAY && w.at <= now);
  const t0 = weightTrend(untagged, now, 21);
  const trend = t0 && t0.spanDays >= 10 ? t0 : weightTrend(o.weights || [], now, 21);
  const latest = (o.weights || []).filter(w => w.at <= now).slice(-1)[0];
  const steps = stepGoal(adapt, o.avgSteps), keep = { id: 'keep', label: 'Keep everything as it is' };
  if (!latest || latest.at < now - 2 * DAY) return { kind: 'weigh', title: 'Check-in day', message: 'Weigh yourself in the morning, after the toilet and before breakfast, and enter it here. The app reads your last two weeks and suggests your next step.', change: null, choices: [] };
  // Pregnant, breastfeeding or recovering after a birth (js/nutrition-targets.js maternalStage, 29 Dec 2026): a change in
  // weight is not drift, a stall or a typo, so nothing is read from it and nothing is offered. What to say about the
  // weight itself is a clinician's question (docs/clinical-review), so the app says nothing about it.
  if (o.stage) return { kind: 'settle', coachSteady: true, change: null, title: 'Thanks for weighing in', message: 'Your plan stays as it is.', choices: [{ id: 'keep', label: 'OK' }] };
  if (!trend || trend.spanDays < 10) return { kind: 'more', title: 'Thanks for weighing in', message: 'The app needs about two weeks of weigh-ins to see a trend through the day-to-day ups and downs (water, salt, a big dinner). Weigh in once or twice a week and the app will check in again.', change: null, choices: [] };

  const kg = trend.perWeek * 2, pct = trend.perWeek / trend.latest * 100;
  // Weekly check-ins, but a change needs about two weeks to show on the scale: the week after one, just let it settle.
  const lastChange = [...(adapt.history || [])].reverse().find(h => (h.delta && !h.stepUp) || h.choice === 'steps');
  if (lastChange && now - lastChange.at < SETTLE_DAYS * DAY && !o.ramadan && Math.abs(pct) <= 1) return { kind: 'settle', change: { kg: r1(kg), days: 14 }, title: 'Letting last week\'s change settle',
    message: `Last week you chose to ${lastChange.delta ? `eat ${Math.abs(lastChange.delta)} kcal ${lastChange.delta < 0 ? 'less' : 'more'} a day` : 'walk more'}. The scale often takes about two weeks to reflect a change, so the app keeps everything as it is this week.`,
    choices: [{ id: 'keep', label: 'Keep going' }] };
  // More than 2% of body weight a week is almost always a typo (or pounds typed as kg), not the body: no advice on it.
  if (Math.abs(pct) > 2) return { kind: 'check', change: { kg: r1(kg), days: 14 }, title: 'One weigh-in looks off',
    message: 'Your weigh-ins jump more than a body really changes in two weeks, so one of them is probably a typo (or pounds typed as kg). If it was the last one, delete it here; then weigh in again tomorrow morning.', choices: [{ id: 'undo', label: 'Delete my last weigh-in' }, { id: 'keep', label: 'It\'s right, keep it' }] };
  const change = { kg: r1(kg), days: 14 };
  // The client marked this week as not normal (sick, travelling, a shaadi, injury, Ramadan, period week…: js/weeknote.js).
  // A week like that says little about the plan, so nothing changes; the next normal week is read as usual.
  if (o.note && isUnusual(o.note)) return { kind: 'unusual', change, title: 'An unusual week',
    message: `${kg <= -0.05 ? `You're down ${r1(-kg)} kg over the last two weeks` : kg >= 0.05 ? `You're up ${r1(kg)} kg over the last two weeks` : 'Your weight has held steady over the last two weeks'}. ${holdLine(o.note)}`,
    choices: [{ id: 'keep', label: 'Keep everything as it is' }] };
  // Ramadan: weight usually dips 1–1.5 kg (mostly water and less food in the gut) and comes back within weeks of Eid
  // (Sadeghirad 2014; Fernando 2019). Don't read it as progress, and never offer a cut while fasting.
  if (o.ramadan) return { kind: 'ramadan', change, title: 'Ramadan check-in',
    message: `${kg <= -0.05 ? `You're down ${r1(-kg)} kg` : kg >= 0.05 ? `You're up ${r1(kg)} kg` : 'Your weight is steady'}. In Ramadan the scale moves with water and meal timing, and most of a Ramadan drop comes back after Eid, so the app won't change your calories now. Protein at sehri and iftar, water between iftar and sehri, and keep training light. The app checks in properly after Eid.`,
    choices: [keep] };
  const said = kg <= -0.05 ? `You're down ${r1(-kg)} kg over the last two weeks` : kg >= 0.05 ? `You're up ${r1(kg)} kg over the last two weeks` : 'Your weight has held steady over the last two weeks';
  const lower = d => {
    if (o.rehab && d < 0) return null;
    // Eating less is only offered when enough days are in the food log to tell a real stall from meals that never got
    // logged. Silence is not poor adherence, and a quiet log is not a reason to cut (13 Dec 2026 review, food.md F5).
    if (d < 0 && !enoughLogs) return null;
    // An unfinished estimate is never a reason to eat less (15 Dec 2026 audit of v257: with every meal's amount
    // unconfirmed the burn estimate said "unsure", yet a fixed −150 kcal step was still offered). Check the amounts first.
    if (d < 0 && unsure) return null;
    const e = energySized(d);
    if (e) return e;
    // The check-in adjustment is capped at ±600 kcal (applyChoice): past the cap the button would do nothing.
    if (o.target && Math.abs((+o.target.adjust || 0) + d) > 600 && Math.sign(d) === Math.sign(+o.target.adjust || 0)) return null;
    return o.target && d < 0 && o.target.kcal + d < (o.target.floor || 1200) ? null : { id: 'kcal', label: `Eat ${Math.abs(d)} kcal ${d < 0 ? 'less' : 'more'} a day`, delta: d };
  };
  // With a known burn, the step is sized from it (14 Dec 2026 5/5 work (food)): the scale picks the direction (d's sign),
  // the burn picks how far, up to ENERGY_MAX_STEP, inside the ±600 cap and above the floor. When the burn disagrees with
  // the scale's direction, or says the change would be under 50 kcal, the usual small step is offered instead.
  function energySized(d) {
    const want = energyTarget(energy, o.target, goal, d < 0); if (want == null) return null;
    let x = want - o.target.kcal;
    if (Math.sign(x) !== Math.sign(d)) return null;
    x = Math.sign(x) * Math.min(Math.abs(x), ENERGY_MAX_STEP);
    const adj = +o.target.adjust || 0; x = Math.max(-600 - adj, Math.min(600 - adj, x));
    if (x < 0) x = Math.max(x, (o.target.floor || 1200) - o.target.kcal);
    x = Math.round(x / 10) * 10;
    if (Math.abs(x) < 50 || Math.sign(x) !== Math.sign(d)) return null;
    return { id: 'kcal', label: `Eat ${fmt(Math.abs(x))} kcal ${x < 0 ? 'less' : 'more'} a day (about ${fmt(o.target.kcal + x)} kcal in total, based on your burn)`, delta: x, fromEnergy: true };
  }
  // No step increase past 15,000 a day, and none during rehab (the physio sets activity then).
  const moreSteps = add => o.rehab || o.noSteps /* the activity gate sets no step challenge (twin brief 10, 25 Dec 2026) */ || steps >= 15000 ? null : ({ id: 'steps', label: `Walk ${fmt(Math.min(15000, steps + add) - steps)} more steps a day (goal ${fmt(Math.min(15000, steps + add))})`, steps: Math.min(15000, steps + add) });
  const pick = (...xs) => xs.filter(Boolean);
  // The small signals (js/signals.js) come first: they explain a fortnight better than the scale alone.
  const sig = o.signals || {}, cyc = sig.cycle, well = sig.wellbeing, str = sig.strength, eng = sig.engagement;
  // Full days when the app counts them (js/food.js, 29 Dec 2026): a breakfast-only day is not a day logged.
  const dayN = eng?.fullDays14 ?? eng?.foodDays14, loggedDays = dayN != null && Number.isFinite(+dayN) ? +dayN : null, ate14 = `You ${eng?.fullDays14 != null ? 'fully ' : ''}logged food on ${loggedDays} of the last 14 days`;
  const enoughLogs = loggedDays == null || loggedDays >= MIN_LOG_DAYS_FOR_CUT;
  const flat = pct > -0.15;
  const unsure = energy?.reason === 'unsure';
  // With unchecked meal amounts, "Keep my plan" and "Check meal amounts" lead, and the message says why (same audit).
  const portions = { id: 'portions', label: 'Check meal amounts', why: 'unsure' };
  const unsureMsg = unsure ? ' Some meals from the last two weeks still need their amount checked, so the app won\'t suggest eating less until they are.' : '';
  // Food is held at her everyday level (js/cycle/foodhold.js): nothing is offered either way. Same kind as below, so her coach never sees it (js/foodsync.js).
  if (cyc?.held) return { kind: 'cycle', change, title: 'No change this week', message: `${said}. Your cut is paused for a few days, so the app keeps your targets as they are.`, choices: [{ id: 'keep', label: 'Keep everything as it is' }] };
  if ((cyc?.inWindow || tagged7) && (goal === 'lose' ? flat : pct > 0)) return { kind: 'cycle', change, title: 'Days before your period',
    message: `${said}. ${tagged7 ? 'Some of this week\'s weigh-ins fall on the days before your period, and the' : 'The'} scale can read higher on these days. The app keeps your targets as they are; weigh in again next week.`,
    choices: [{ id: 'keep', label: 'Keep everything as it is' }] };
  // After the goal: step calories up gently toward the estimated burn instead of jumping to maintenance (Carbon's reverse
  // diet, without the "metabolism" claims). Each week while the trend holds, about +150 kcal; stop when the trend climbs.
  const su = stepUpDecision({ o: energy?.known ? { ...o, burn: energy.kcal } : o, adapt, goal, pct, change, said, now });
  if (su) return su;
  const gr = gainReview({ o, adapt, goal, change, said, now });
  if (gr) return gr;
  if (goal === 'lose' && flat && well?.poor) return { kind: 'rough-week', change, ...(well.poorTyped === false ? { deviceSleep: true } : {}), title: 'A tough week',
    message: `${said}. ${well.sleepH != null && well.sleepH < 6 ? `You slept about ${well.sleepH} hours a night` : 'Your mornings felt rough'} this week. Short sleep and stress can make you hold water and feel hungrier. That can hide progress on the scale for a week or so. Keep your food the same and protect your sleep; the app checks again next week.`,
    choices: pick({ id: 'keep', label: 'Keep everything as it is' }, moreSteps(1000)) };
  if (goal === 'lose' && !flat && str?.change != null && str.change <= -5) return { kind: 'strength-drop', change, title: 'Your lifts are dipping',
    message: `${said}, but your strength is down about ${Math.abs(str.change)}% over the same weeks. That's a sign the cut is a bit steep. A little more food keeps the muscle you're working for.`,
    choices: pick(lower(100), { id: 'keep', label: 'Keep everything as it is' }) };
  const fewLogs = loggedDays != null && loggedDays < 4 ? ` (${ate14}, so the app is reading the scale more than your meals. A photo a day makes this sharper.)`
    : !enoughLogs ? ` (${ate14}. The app suggests eating less only once about half the days are in the log, so it can tell a real pause from meals that weren't logged.)` : '';

  // What the log shows against the target (15 Dec 2026, 100k study: fat loss barely beat a fixed plan; changes were
  // offered in the wrong direction 38% of the time because the scale reflects what was eaten, not the target). When
  // the burn estimate knows the person's logged intake, a stall from eating above the target is named, and the target
  // is NOT cut again (a deeper cut makes overeating more likely); a fast loss from eating under it is named too, and
  // the target stays. Feedback on one's own logged eating is the core of self-monitoring, which is consistently linked
  // with weight loss (Burke LE et al. J Am Diet Assoc 2011;111:92, PMID 21185970, doi:10.1016/j.jada.2010.10.008;
  // evidence quality weak). The 10% and 15% margins are our judgement [J].
  const ate = energy?.known && +energy.intake > 0 && +o.target?.kcal > 0 ? +energy.intake : null, offBy = ate != null ? ate - o.target.kcal : 0, offPct = ate != null ? offBy / o.target.kcal : 0;
  const overT = ate != null && offPct > 0.10, underT = ate != null && offPct < -0.15;
  // The target itself was higher on some of these days (js/food-target.js pastTargetShift): eating to it is not eating
  // over it, and a flat scale is no reason to cut. 5% of the target is our judgement [J].
  if (goal === 'lose' && pct > -0.15 && +o.pastShift > 0 && +o.pastShift >= 0.05 * +o.target?.kcal) return { kind: 'settle', coachSteady: true, change, title: 'Keep your plan',
    message: `${said}. Your target was higher on some of these days, so that is expected. Keep your food as it is; the app checks again next week.`,
    choices: [{ id: 'keep', label: 'Keep everything as it is' }] };
  const aboveMsg = ate == null ? said : `${said}. Your food log shows about ${fmt(Math.round(Math.abs(offBy) / 10) * 10)} kcal a day ${offBy > 0 ? 'above' : 'below'} your target of ${fmt(o.target.kcal)}.`;
  if (goal === 'lose' && overT && pct > -0.15) return { kind: 'over-target', change, title: 'Your log looks above plan',
    message: `${aboveMsg} Is anything missing or estimated? If the log is right, that gap would explain the pause, so the app keeps your target rather than cutting it again. Portions of rice or roti, oil, sweet chai and snacks are the usual places to look.`,
    choices: pick({ id: 'keep', label: 'Keep my target and aim for it this week' }, unsure ? portions : { id: 'portions', label: 'Check my log' }, moreSteps(1500)) };
  if (goal === 'lose' && underT && pct < -1) return { kind: 'under-target', change, title: 'You\'re eating under your target',
    message: `${aboveMsg} That's why you're losing faster than planned. Eat up to your target: it protects your muscle, your training and your energy, and it is easier to keep going.`,
    choices: [{ id: 'keep', label: 'Keep my target and eat up to it' }] };
  // The rate of gain they chose, never looser than the general 0.6% line.
  const gAim = goal === 'gain' && +o.aimPct > 0 ? +o.aimPct : null, gLo = gAim ? gAim - AIM_NEAR : 0.1, gHi = gAim ? Math.min(0.6, gAim + AIM_NEAR) : 0.6;
  if (goal === 'gain' && underT && pct < gLo) return { kind: 'under-target', change, title: 'You\'re eating under your target',
    message: `${aboveMsg} That's why the scale isn't climbing yet. Eating up to your target is the step; the target can stay.`,
    choices: [{ id: 'keep', label: 'Keep my target and eat up to it' }] };
  if (goal === 'gain' && overT && pct > gHi) return { kind: 'over-target', change, title: 'Gaining a bit fast',
    message: `${aboveMsg} Coming back to your target keeps the gain lean; the target can stay.`,
    choices: [{ id: 'keep', label: 'Keep my target and aim for it' }] };
  // On plan and still stalled, with a known burn: the burn-based calorie step comes first (it is the measured answer).
  const planFirst = c => (c[1]?.fromEnergy ? [c[1], c[0], ...c.slice(2)] : c);

  if (goal === 'lose') {
    if (pct > 0.25) return { kind: 'gaining', change, title: 'The scale went up',
      message: `${said}. On a cut that usually means some meals aren't in the log (chai, a few bites, weekend dinners, oil in shared salan) or extra water from salty food. Log every meal for one week so the app can see the full picture, or take a small step now.${fewLogs}${unsureMsg}`,
      choices: pick({ id: 'keep', label: 'Log every meal this week, then check again' }, unsure ? portions : null, lower(-150), moreSteps(2000)) };
    if (pct > -0.15) return { kind: 'stalled', change, title: 'Your weight has paused',
      message: `${said}. That's normal: your body gets used to a routine, and water and salt can hide fat loss for a while. The kindest next step is a little more movement. Your food can stay the same.${fewLogs}${unsureMsg}`,
      choices: unsure ? pick({ id: 'keep', label: 'Keep my plan' }, portions, moreSteps(2000), o.female ? { id: 'period', label: 'It\'s my period week', why: 'cycle' } : null)
        : planFirst(pick(moreSteps(2000), lower(-150), { id: 'keep', label: 'Give it two more weeks as it is' }, o.female ? { id: 'period', label: 'It\'s my period week', why: 'cycle' } : null)) };
    if (pct < -1) return { kind: 'fast', change, title: 'You\'re losing quickly',
      message: `${said}, more than 1% of your weight a week. Going this fast can cost muscle and energy. A little more food keeps the progress and protects your training.`,
      choices: pick(lower(150), keep) };
    // 26 Dec 2026: read against the pace they chose. Someone who picked a slow pace and is losing much faster was told it
    // was within the app's pace and offered less food.
    const aim = +o.aimPct > 0 ? +o.aimPct : null;
    if (aim && -pct > aim + AIM_AHEAD) return { kind: 'ahead', change, title: 'Faster than you chose',
      message: `${said}. That is faster than the pace you picked. You can eat a little more, or carry on if you feel good.`,
      choices: pick(keep, lower(100)) };
    if (aim) { const behind = -pct < aim - AIM_NEAR;
      return { kind: 'progress', change, title: behind ? 'Moving, a little slowly' : 'On your pace',
        message: behind ? `${said}. That is slower than the pace you picked. Take one small step, or keep going.` : o.aimLimited ? `${said}. Keep going.` : `${said}. That is the pace you picked.`,
        choices: behind ? pick(keep, moreSteps(1500), lower(-100)) : [keep] }; }
    // No rate picked: read against the plan's own. On it or ahead of it, there is nothing to change (29 Dec 2026).
    if (o.planPct != null && -pct >= +o.planPct - AIM_NEAR) return { kind: 'progress', change, title: 'Great progress', message: `${said}. Keep going.`, choices: [keep] };
    return { kind: 'progress', change, title: 'Great progress',
      message: `${said}. That's within the pace the app aims for. As you get lighter, you burn a little less each day. You can take one small step now, or keep everything the same for another week.`,
      choices: pick(keep, moreSteps(1500), lower(-100)) };
  }
  if (goal === 'gain') {
    if (pct < gLo) return { kind: 'slow', change, title: 'Time for a little more food',
      message: `${said}. To build muscle the scale needs to climb slowly, about ${gAim ? `${gAim}%` : '0.25–0.5%'} a week. A small extra snack does it.`,
      choices: pick(lower(150), keep) };
    if (pct > gHi) return { kind: 'fast', change, title: 'Gaining a bit fast',
      message: gAim && pct <= 0.6 ? `${said}. That is faster than the rate you picked. A little less food brings it back.` : `${said}. Faster than about 0.5% a week is mostly fat, not muscle. A little less food keeps the gains lean.`,
      choices: pick(lower(-100), keep) };
    return { kind: 'progress', change, title: 'Right on track', message: `${said}: a lean, steady gain. Keep training hard and eating the same.`, choices: [keep] };
  }
  // Slow creep: each fortnight can look steady while the weight moves a kilo or more over two months.
  // An 8-week look-back catches that (found by the one-year simulation, tools/year.mjs).
  const long = weightTrend(o.weights || [], now, 56), creep = long && long.spanDays >= 42 ? long.perWeek * 8 : 0;
  if (Math.abs(pct) <= 0.3 && Math.abs(creep) >= 0.75) return { kind: creep > 0 ? 'drift-up' : 'drift-down', change, title: creep > 0 ? 'Creeping up slowly' : 'Creeping down slowly',
    message: `Each fortnight has looked steady, but over the last 8 weeks you are ${creep > 0 ? 'up' : 'down'} about ${r1(Math.abs(creep))} kg. A small change now is easier than a big one later.`,
    choices: pick(lower(creep > 0 ? -100 : 100), creep > 0 ? moreSteps(1500) : null, keep) };
  if (Math.abs(pct) <= 0.3) return { kind: 'steady', change, title: 'Steady, as planned', message: `${said}. Your calories are right for staying where you are.`, choices: [keep] };
  return { kind: pct > 0 ? 'drift-up' : 'drift-down', change, title: pct > 0 ? 'Drifting up a little' : 'Drifting down a little',
    message: `${said}. A small change brings it back to steady.`,
    choices: pick(lower(pct > 0 ? -100 : 100), pct > 0 ? moreSteps(1500) : null, keep) };
}

/** Days with food logged (of the last 14) before the app will offer eating less. */
export const MIN_LOG_DAYS_FOR_CUT = 7;
/** Weigh-ins oldest first; exact repeats (same time and weight, e.g. a re-imported entry) kept once. */
export function sortWeights(ws = []) {
  const seen = new Set(), out = [];
  for (const w of [...(ws || [])].filter(w => w && Number.isFinite(+w.at)).sort((a, b) => a.at - b.at || (a.kg - b.kg))) {
    const k = `${w.at}|${w.kg}|${w.cyc ? 1 : 0}`; if (seen.has(k)) continue; seen.add(k); out.push(w);
  }
  return out;
}

export const STEP_UP_KCAL = 150;
/** Has the 7-day average weight reached the goal weight? */
export function goalReached(weights = [], goalKg, now = Date.now()) {
  const near = weights.filter(w => w.at <= now && w.at > now - 7 * DAY && w.kg > 0);
  return !!(goalKg > 0 && near.length && near.reduce((a, w) => a + w.kg, 0) / near.length <= goalKg);
}
/**
 * Gaining never runs on with no end (master brief, 13 Dec 2026; the 3-year simulation saw +34% on the gain goal). At a
 * check-in, once the 7-day average is at a set goal weight, or 5%+ above the first weigh-in of the last year after at
 * least 12 weeks, the person is asked once: keep gaining, or hold this weight. Holding moves calories to maintenance.
 * "Keep gaining" is respected for 12 weeks before it is asked again. Nothing changes without a tap.
 */
export const GAIN_REVIEW = Object.freeze({ minWeeks: 12, pct: 0.05, quietWeeks: 12 });
function gainReview({ o, adapt, goal, change, said, now }) {
  if (goal !== 'gain' || o.rehab) return null;
  if (adapt.gainAck && now - adapt.gainAck < GAIN_REVIEW.quietWeeks * 7 * DAY) return null;
  const ws = (o.weights || []).filter(w => w.kg > 0 && w.at <= now && w.at > now - 365 * DAY).sort((a, b) => a.at - b.at);
  const near = ws.filter(w => w.at > now - 7 * DAY); if (!ws.length || !near.length) return null;
  const avg = near.reduce((a, w) => a + w.kg, 0) / near.length, first = ws[0];
  const atGoal = o.goalKg > 0 && avg >= o.goalKg;
  const longGain = now - first.at >= GAIN_REVIEW.minWeeks * 7 * DAY && avg >= first.kg * (1 + GAIN_REVIEW.pct);
  if (!atGoal && !longGain) return null;
  const up = Math.round((avg - first.kg) * 10) / 10;
  return { kind: 'gain-review', change, title: atGoal ? 'You reached your goal weight' : 'Time to look at your gain',
    message: `${said}. ${atGoal ? 'Your average weight is at your goal.' : `You are about ${up} kg up since ${new Date(first.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}.`} Do you want to keep gaining, or hold this weight from now on? Holding moves your calories to your everyday (maintenance) amount.`,
    choices: [{ id: 'hold', label: 'Hold this weight from now on', toMaintenance: true }, { id: 'keepgain', label: 'Keep gaining', ackGain: true }] };
}
function stepUpDecision({ o, adapt, goal, pct, change, said, now }) {
  if (o.rehab) return null;
  // A finished step-up belongs to the last cut: a new cut that reaches its goal is offered one again (26 Dec 2026).
  const s = adapt.stepUp?.done && goal === 'lose' ? null : adapt.stepUp, kcal = o.target?.kcal, burn = +o.burn || +o.target?.tdee || 0;
  const roomTo = burn && kcal ? burn - kcal : 0, adj = +o.target?.adjust || 0;
  const step = Math.min(STEP_UP_KCAL, Math.max(0, Math.round(roomTo / 10) * 10));
  const canStep = step >= 50 && Math.abs(adj + step) <= 600;
  const finish = { id: 'stepdone', label: 'Stay at these calories from now on', finish: true };
  if (!s && goal === 'lose' && goalReached(o.weights || [], o.goalKg, now)) {
    if (!canStep) return { kind: 'goal-reached', change, title: 'You reached your goal weight',
      message: `${said}, and your average weight is at your goal. Your calories are already close to your estimated burn, so the app keeps them here as your new everyday amount.`, choices: [finish] };
    // 26 Dec 2026: straight to maintenance is now first. The one controlled comparison of a slow reverse with maintenance
    // found no benefit from going slowly (PMC12381988: 49 people, 15 weeks, p = 0.053, early report). Slowly stays a choice.
    return { kind: 'goal-reached', change, title: 'You reached your goal weight',
      message: `${said}. Well done. Now eat more and hold your weight. The scale may jump a little in the first week. That is water, not fat.`,
      choices: [{ id: 'maint', label: `Eat about ${fmt(Math.round(burn / 10) * 10)} kcal a day`, maintenance: true }, { id: 'stepup', label: `Go up slowly, ${step} kcal each week`, delta: step, stepUp: true }] };
  }
  if (!s || s.done) return null;
  if (pct > 0.15) return { kind: 'stepup-hold', change, title: 'Holding here',
    message: `${said}. Your trend has started to climb, so the app stops stepping up and keeps your calories where they are now. These are your new everyday calories.`, choices: [finish] };
  if (!canStep) return { kind: 'stepup-done', change, title: 'You\'ve reached your estimated burn',
    message: `${said}. Your calories are now about level with your estimated burn, so the step-up is finished. These are your new everyday calories.`, choices: [finish] };
  return { kind: 'stepup', change, title: 'Next step up',
    message: `${said}, so your trend is holding. The app can add another ${step} kcal a day this week, toward your estimated burn of about ${fmt(burn)} kcal.`,
    choices: [{ id: 'stepup', label: `Add ${step} kcal a day`, delta: step, stepUp: true }, { id: 'keep', label: 'Stay at this amount for another week' }, finish] };
}

/** A new goal, pace or plan replaces the member's own calories (the newest choice wins). Own protein stays. Returns true when it did. */
export function clearOwnKcal(profile) { if (!(+profile?.ownTargets?.kcal > 0)) return false; delete profile.ownTargets.kcal; if (!Object.keys(profile.ownTargets).length) delete profile.ownTargets; return true; }
/** Apply the client's choice. Mutates profile (kcalAdjust) and adapt (stepGoal, lastAt, history). */
export function applyChoice({ profile, adapt, decision, choiceId, weight, burn = null, now = Date.now() }) {
  const c = (decision.choices || []).find(x => x.id === choiceId) || { id: 'keep' };
  if (c.delta) {
    const before = N.targets(profile), m = N.maintenance(profile);
    if (before && m) {
      // The adjustment that puts the target exactly `delta` from where it is now, even if it sat on the safety floor.
      // Same base as N.targets (diet break, dated goal plan, held-back cuts), so +100 means +100 (accuracy audit, 2026-12-03).
      profile.kcalAdjust = Math.round(Math.max(-600, Math.min(600, before.kcal + c.delta - N.baseKcal(profile, m.tdee, now))));
    } else profile.kcalAdjust = Math.max(-600, Math.min(600, (+profile.kcalAdjust || 0) + c.delta));
  }
  if (c.steps) adapt.stepGoal = c.steps;
  if (c.ackGain) adapt.gainAck = now;
  if (c.toMaintenance || c.maintenance) { toMaintenance(profile, burn, now); delete adapt.gainAck; }
  if (c.stepUp) adapt.stepUp = { ...(adapt.stepUp && !adapt.stepUp.done ? adapt.stepUp : { since: now }), last: now };
  if (c.finish) {
    // The calories they're on now become their everyday (maintenance) calories: switch the goal, keep the number.
    const before = N.targets(profile), m = N.maintenance(profile);
    profile.dietGoal = 'maintain'; profile.goalPlan = null; delete profile.pace;
    if (before && m) profile.kcalAdjust = Math.round(Math.max(-600, Math.min(600, before.kcal - N.baseKcal(profile, m.tdee, now))));
    adapt.stepUp = { ...(adapt.stepUp || { since: now }), done: now };
  }
  // The week's note (js/weeknote.js) goes with this check-in, so the coach and the history keep it; the next week starts clean.
  const note = currentNote(adapt, now); delete adapt.note;
  adapt.lastAt = now;
  // The log-and-trend burn (js/energy.js), when known, is kept beside the older "burn" so the coach and history can see it.
  const est = decision.energy?.known ? { tdeeEst: decision.energy.kcal, tdeeBand: decision.energy.band } : {};
  (adapt.history ||= []).push({ at: now, day: dayKey(now), kind: decision.kind, ...(decision.deviceSleep ? { deviceSleep: true } : {}), ...(decision.coachSteady ? { coachSteady: true } : {}), choice: c.id, delta: c.delta || 0, stepGoal: adapt.stepGoal || null, kg: weight ?? null, ...(burn ? { burn } : {}), ...est, ...(c.stepUp ? { stepUp: true } : {}), ...(note ? { note } : {}) });
  if (adapt.history.length > 200) adapt.history.splice(0, adapt.history.length - 200);
  return c;
}

/** A repeating weekly calendar reminder to weigh in (works when the app is closed). */
export function weighInIcs(now = Date.now(), url = '', dow = null) {
  const d = new Date(now); d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0);
  const picked = dow != null && dow !== '' && +dow >= 0 && +dow <= 6;
  if (picked) while (d.getDay() !== +dow) d.setDate(d.getDate() + 1); // first chosen weekday from tomorrow
  const p = n => String(n).padStart(2, '0'), dt = x => `${x.getFullYear()}${p(x.getMonth() + 1)}${p(x.getDate())}T${p(x.getHours())}${p(x.getMinutes())}00`;
  const s = new Date(now), stamp = `${s.getUTCFullYear()}${p(s.getUTCMonth() + 1)}${p(s.getUTCDate())}T${p(s.getUTCHours())}${p(s.getUTCMinutes())}00Z`;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Shred by QK//Check-ins//EN', 'BEGIN:VEVENT', 'UID:shred-qk-weigh-in@shredbyqk', `DTSTAMP:${stamp}`,
    `DTSTART:${dt(d)}`, `DTEND:${dt(new Date(d.getTime() + 15 * 60e3))}`, `RRULE:FREQ=WEEKLY;INTERVAL=1${picked ? ';BYDAY=' + ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][+dow] : ''}`, 'SUMMARY:Shred weigh-in',
    `DESCRIPTION:Weigh yourself before breakfast and enter it in Shred by QK. The app reads your last few weeks and suggests your next step.${url ? '\\n' + url : ''}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Check-in day: weigh yourself before breakfast', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
}

/** Points for the weight chart: weigh-ins in the range, plus a 7-day smoothed line through them. */
export const RANGES = [{ id: '1w', label: '1W', days: 7 }, { id: '1m', label: '1M', days: 31 }, { id: '3m', label: '3M', days: 92 }, { id: '6m', label: '6M', days: 183 }, { id: '1y', label: '1Y', days: 366 }, { id: 'all', label: 'All', days: Infinity }];
export function weightSeries(weights, rangeId = '3m', now = Date.now()) {
  const R = RANGES.find(r => r.id === rangeId) || RANGES.find(r => r.id === '3m');
  const pts = weights.filter(w => w.at <= now && (R.days === Infinity || w.at >= now - R.days * DAY));
  const smooth = pts.map(w => {
    const near = weights.filter(x => x.at <= w.at && x.at > w.at - 7 * DAY);
    return { at: w.at, kg: near.reduce((a, x) => a + x.kg, 0) / near.length };
  });
  const first = pts[0], last = pts[pts.length - 1];
  const all = weights.filter(w => w.at <= now);
  return { pts, smooth, change: first && last && last !== first ? r1(last.kg - first.kg) : null, days: first && last ? Math.round((last.at - first.at) / DAY) : 0,
    sinceStart: all.length > 1 ? r1(all[all.length - 1].kg - all[0].kg) : null, startAt: all[0]?.at ?? null };
}
