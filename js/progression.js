// Progressive overload: QK picks the next weight from what you actually did last time.
// Pure functions, no browser APIs, so they are unit tested. Weights are stored in kg; the app
// converts for people who train in pounds.
//
// The method (evidence in SCIENCE.md, "Progression"):
//  - Beginners progress session to session (linear). Varying the week doesn't help untrained lifters
//    (Moesgaard et al. 2022, Sports Med).
//  - Once a lift stalls (missed twice), it moves to a weekly wave: heavy (5 reps), medium (8) and light
//    (12) days in rotation. Undulating beats linear for 1RM in trained lifters (Moesgaard 2022).
//  - Dumbbell, machine, cable and isolation lifts use double progression: add reps within a range, then
//    the smallest weight step. Adding reps works as well as adding load (Plotkin et al. 2022, PeerJ).
//  - The jump is autoregulated: it depends on last time's reps, how much the reps slowed (camera speed
//    loss tracks reps left in reserve; González-Badillo 2017, Rodríguez-Rosell 2020) and form. Autoregulated
//    loading matches or beats fixed percentages (Hickmott 2022; Zhang 2021).
//  - No weight is added to a lift that was only finished with form faults.
//  - Two misses in a row: back off 10% and build up again.
//  - Light weeks cut sets by a third and keep the weight (a full week off cost strength in Coleman 2024).
import { formCoverage } from './formscore.js';

export const KG_PER_LB = 0.45359237;
export const toUnit = (kg, unit) => (unit === 'lb' ? kg / KG_PER_LB : kg);
export const fromUnit = (v, unit) => (unit === 'lb' ? v * KG_PER_LB : v);
/** A body weight: one decimal, never rounded to plate sizes. */
export const fmtBody = (kg, unit = 'kg') => (kg == null || !(kg >= 0) ? '' : `${Math.round(toUnit(kg, unit) * 10) / 10} ${unit}`);
export function fmtW(kg, unit = 'kg') {
  if (kg == null || !(kg > 0)) return '';
  const v = toUnit(kg, unit), r = Math.round(v * 4) / 4;
  return `${Number.isInteger(r) ? r : r.toFixed(r * 2 % 1 ? 2 : 1)} ${unit}`;
}

const SMALL = ['curl', 'triExt', 'raise', 'calf', 'fly', 'kneeExt', 'kneeFlex', 'shrug', 'facePull'];
const LOWER = ['squat', 'rdl', 'hipThrust', 'lunge'];
const BAR = ['Barbell', 'EZ bar'];

/** big-lower | big-upper | mid (dumbbell/machine/cable compound) | small (isolation) | null (not loaded) */
export function liftClass(item) {
  if (!item) return null;
  const eq = item.equipment;
  if (!['Barbell', 'EZ bar', 'Dumbbells', 'Dumbbell', 'Machine', 'Cable', 'Kettlebell', 'Kettlebells', 'Plate', 'Sandbag'].includes(eq)) return null;
  if (SMALL.includes(item.pattern)) return 'small';
  if (BAR.includes(eq)) return LOWER.includes(item.pattern) ? 'big-lower' : 'big-upper';
  return 'mid';
}

// Weight steps, in the lifter's own unit: what's actually loadable in a gym.
const STEP = {
  kg: { 'big-lower': 5, 'big-upper': 2.5, mid: 2.5, small: 1 },
  lb: { 'big-lower': 10, 'big-upper': 5, mid: 5, small: 2.5 },
};
// Rounding grain: barbells load in 2.5 kg / 5 lb (two smallest plates); others in 0.5 kg / 2.5 lb.
const GRAIN = { kg: { bar: 2.5, other: 0.5 }, lb: { bar: 5, other: 2.5 } };
// Micro plates (0.5 kg / 1.25 lb each side): smaller barbell jumps for lighter lifters. Dumbbells keep their steps.
const MICRO = { kg: { 'big-lower': 2.5, 'big-upper': 1, grain: 1 }, lb: { 'big-lower': 5, 'big-upper': 2.5, grain: 2.5 } };
// One ordinary step up may not be more than this share of the last load for an experienced adult [J] (nextFor, last check).
export const STEP_CAP = 0.25;
// The dumbbell versions a beginner starts on (js/beginnerstart.js). The next dumbbell up from 4 kg is 25% more, so the 10%
// line keeps them on it for good (28 Dec 2026). An ADULT beginner goes up one dumbbell (1 kg, or 2 kg from 10 kg) after every
// set reached the top of the range on two sessions running, or once with 4 or more reps left. Never above STEP_CAP. [J]
// ON since 28 Dec 2026, QK: "yes, let beginners go up one dumbbell at a time". An exception to the beginners' 10% line for
// these lifts only (Digital Twin brief 13, tests/tw-loading.test.mjs); under-18s keep the 10% line everywhere.
// o.ease must be exactly true: the app gives it only with no pain, hold, rehab, pregnancy or restricted day (app.js mayAdd).
export const EASE = { on: true };
export const EASE_IN = Object.freeze(['gobletSquat', 'dbBench', 'inclinePress', 'dbShoulderPress', 'dbRow', 'xStiffLeggedDumbbellDeadlift']);
const nextBell = (kg, unit) => { const u = toUnit(kg, unit); return fromUnit(u + (unit === 'lb' ? (u < 22 ? 2.5 : 5) : u < 10 ? 1 : 2), unit); };
/** The next weight up on this equipment: one pair of the smallest plates, one dumbbell, one kettlebell or one step on the stack. */
export function nextUp(kg, { item = null, cls, unit = 'kg', micro = false } = {}) {
  const eq = item?.equipment || (cls?.startsWith('big') ? 'Barbell' : ''), u = toUnit(kg, unit), lb = unit === 'lb', on = g => fromUnit((Math.floor(u / g + 1e-9) + 1) * g, unit);
  if (/Dumbbell/.test(eq)) return on(lb ? (u < 22 ? 2.5 : 5) : u < 10 ? 1 : 2); // the same dumbbells as nextBell
  if (/Kettlebell/.test(eq)) return on(lb ? 5 : 2);
  if (/Barbell|EZ bar/.test(eq)) return on(micro && cls?.startsWith('big') ? MICRO[unit].grain : GRAIN[unit].bar);
  return kg + stepKg(cls, unit); // machine, cable, plate, sandbag
}
export const stepKg = (cls, unit = 'kg', micro = false) => fromUnit((micro && MICRO[unit][cls]) || STEP[unit][cls] || STEP[unit].mid, unit);
export function roundLoad(kg, cls, unit = 'kg', micro = false) {
  const g = micro && cls?.startsWith('big') ? MICRO[unit].grain : GRAIN[unit][cls?.startsWith('big') ? 'bar' : 'other'];
  return fromUnit(Math.max(g, Math.round(toUnit(kg, unit) / g) * g), unit);
}

/** Like roundLoad, but never above the target: % of max targets round down to the plates. */
export function floorLoad(kg, cls, unit = 'kg', micro = false) {
  const g = micro && cls?.startsWith('big') ? MICRO[unit].grain : GRAIN[unit][cls?.startsWith('big') ? 'bar' : 'other'];
  return fromUnit(Math.max(g, Math.floor(toUnit(kg, unit) / g + 1e-9) * g), unit);
}

// Rep targets.
export const WAVE = { heavy: { reps: 5, sets: 4, f: 1.1 }, medium: { reps: 8, sets: 3, f: 1 }, light: { reps: 12, sets: 3, f: 0.85 } };
const ORDER = ['heavy', 'medium', 'light'];
export const RANGE = { lo: 8, hi: 12, sets: 3 };
const LINEAR = { reps: 8, sets: 3 };

// Thresholds.
const CLEAN_OK = 0.8;   // at least 80% of reps clean
const GRIND = 0.3;      // reps slowed by 30%+: about 1–2 left in reserve, close to failure

const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

/**
 * The days a max may be worked out from: an old workout logged after a newer one never moves today's weight (29 Dec 2026). An old
 * 130 kg day took planned sets from 85 to 110 kg. late: true or false is saved with the set (js/pastlog.js). Sets saved before
 * that have only past: true, so nobody can tell; they count only while they are the newest day.
 */
export const onTime = days => (days || []).map((d, i, l) => d.filter(s => !s.late && !(s.past && s.late === undefined && i < l.length - 1))).filter(d => d.length);

/** Sets of one exercise grouped by training day, oldest first. Only real, weighted sets.
 *  Sorted by the time each set was performed and de-duplicated by its stable id (or time, weight and reps when there
 *  is no id), so a re-imported or out-of-order log gives the same decision (13 Dec 2026 review, training.md T02:
 *  reversing two records changed 20 kg to 33 kg). */
export function sessionsOf(sets, ex) {
  const seen = new Set(), rows = [];
  for (const s of sets || []) {
    if (!s || s.ex !== ex || s.demo || s.guided || s.type === 'W' || !(s.kg > 0) || !s.reps) continue;
    const id = s.id != null ? 'id:' + s.id : `${s.at}|${s.kg}|${s.reps}`;
    if (seen.has(id)) continue; seen.add(id); rows.push(s);
  }
  rows.sort((a, b) => (a.at || 0) - (b.at || 0)); // Array.prototype.sort is stable: same-time sets keep their order
  const days = new Map();
  // One session per workout (19 Dec 2026, journey brief check 08): a set's durable workout id (js/worklog.js identity, or
  // the phone workout a watch set names), else its day as before, so a morning and an evening session stay two.
  for (const s of rows) { const k = s.sameWorkoutAs || s.workoutId || dayKey(s.at); if (!days.has(k)) days.set(k, []); days.get(k).push(s); }
  return [...days.values()];
}

/** How a training day went, against its target. */
export function judge(day, target) {
  const work = day.filter(s => s.kg >= Math.max(...day.map(x => x.kg)) * 0.95); // working sets, not warm-ups
  const reps = work.map(s => s.reps), kg = Math.max(...work.map(s => s.kg));
  const tReps = target?.reps ?? day[0].target ?? LINEAR.reps;
  // Form quality only from sets that measured it (camera). A set logged by hand has no quality: it stays unknown,
  // never "clean" (13 Dec 2026 review, training.md T02). Unknown doesn't block progress (logging without a camera is
  // the person's choice), but the reason never claims clean reps.
  // 19 Dec 2026 (journey brief, Strength row and check 09): reps the camera counted but could not judge (s.unsure) are
  // unknown, not faults. Clean share is of JUDGED reps, and only when enough were judged (js/formscore.js FORM_COVERAGE);
  // otherwise it is unknown and does not hold the weight back. Reproduced: 2 of 8 reps judged (both clean) said
  // "form slipped. Same weight" (tests/journey-training.test.mjs).
  const rated = work.filter(s => s.good != null), fc = formCoverage(rated);
  const clean = fc.adequate ? fc.clean / fc.assessed : null;
  const quality = !rated.length ? 'unknown' : rated.length < work.length || !fc.adequate || fc.assessed < fc.counted ? 'partial' : 'measured';
  // Sets planned that day, when the app stored it (after time and readiness changes): the agreed count, not the template's.
  const planSets = Math.max(0, ...work.map(s => +s.planSets || 0)) || null;
  const slow = Math.max(0, ...work.map(s => s.vl || 0));
  // Logged by hand: two sets with nothing left ("Max") count as a grind, like slow bar speed on camera. Since
  // 2026-12-04 the set list asks only after a lift's first and last set, so "Max" on the last set counts too.
  const maxed = work.filter(s => s.rir === 0).length >= 2 || work[work.length - 1]?.rir === 0;
  return { kg, reps, tReps, hit: reps.length > 0 && Math.min(...reps) >= tReps, clean, grind: slow >= GRIND || maxed, cleanOk: clean == null || clean >= CLEAN_OK, quality, planSets, best: Math.max(...reps), worst: Math.min(...reps), sets: work.length };
}

/**
 * The next prescription for one exercise.
 * @param item library item, @param sets all logged sets, @param o { unit, light, now, beginner: true, or 'lift' when only this lift is new }
 * @returns { kg, reps, sets, day?, mode, action, why } or null when there's no weighted history yet.
 */
export function nextFor(item, sets, o = {}) {
  if (o.planned) return o.planned; // a main lift on the weekly build-up (js/loadplan.js)
  const r = plainNext(item, sets, o); // capKg: someone kept off the build-up never gets more than its lightest week
  return r && o.capKg > 0 && r.kg > o.capKg ? { ...r, kg: o.capKg, action: r.action === 'light' ? 'light' : 'same', why: 'Kept lighter for now, with reps to spare.' } : r;
}
function plainNext(item, sets, o) {
  const unit = o.unit || 'kg', cls = liftClass(item);
  if (!cls) return null;
  const days = sessionsOf(sets, item.id);
  if (!days.length) return null;
  const step = stepKg(cls, unit, o.micro), round = kg => roundLoad(kg, cls, unit, o.micro);
  // 29 Dec 2026: a workout logged on another day carries no target. A plan with fixed reps is its target; the 8 used before called two full
  // 5 x 5 days missed and took 10% off, every time, for someone who always logs later.
  const aim = d => d[0].target ?? (d[0].past && o.scheme && o.scheme.lo === o.scheme.hi ? o.scheme.lo : undefined);
  const last = days[days.length - 1], j = judge(last, { reps: aim(last) });
  const lastDay = last[0].wave;

  // Count consecutive misses, newest first.
  let misses = 0; for (let i = days.length - 1; i >= 0; i--) { const d = judge(days[i], { reps: aim(days[i]) }); if (d.hit) break; misses++; }

  // A program can set the rep target: a fixed number (e.g. 10 × 10) or a range (double progression).
  const sc = o.scheme;
  const dbl = sc ? sc.hi > sc.lo : cls === 'small' || cls === 'mid';
  const R = sc && sc.hi > sc.lo ? { lo: sc.lo, hi: sc.hi, sets: sc.sets } : RANGE;
  const mode = dbl ? 'reps' : sc ? 'linear' : days.some(d => d[0].mode === 'wave') || stalledBefore(days) ? 'wave' : 'linear';
  let base = j.kg / (lastDay && !sc ? WAVE[lastDay].f : 1), action, why, reps, nSets, day;

  // Weight goes up only when every planned set was logged and hit the target (13 Dec 2026 review, training.md T02: one
  // 12 × 12 set out of three gave 13 kg and "Every set hit 12 clean reps"). Planned = the count stored with the sets
  // (the day's agreed number after time or readiness changes), else the scheme's. Fewer sets logged: same weight.
  // The scheme's count only describes that day if its rep target was in force then (a changed programme, e.g. 3 × 8 to
  // 5 × 5, says nothing about how many sets were planned last time).
  const tgt = last[0].target, scThen = sc && (tgt == null || (tgt >= sc.lo && tgt <= sc.hi));
  const planned = j.planSets || (scThen ? sc.sets : dbl ? RANGE.sets : lastDay ? WAVE[lastDay].sets : LINEAR.sets);
  // 28 Dec 2026 (QK, rule 3): a beginner who went up during the workout took the step that day. The next day is not a second one.
  const wentUp = d => (d || []).some(s => s.up === true || (s.nextLoad?.action !== 'keep' && s.nextLoad?.kg > s.kg + 1e-9)), rose = wentUp(last), stepped = !!o.beginner && rose; // up: the set they went up from was undone or corrected (app.js keepRise)
  const allSets = j.sets >= planned && !stepped;
  const setsNote = j.planSets && j.planSets < (sc?.sets || (dbl ? RANGE.sets : LINEAR.sets)) ? ` (${j.planSets} ${j.planSets === 1 ? 'set' : 'sets'} planned that day)` : '';
  const handNote = j.quality === 'measured' ? '' : ' Form wasn\'t checked by the camera on every set.';
  const shortWhy = rose ? 'You went up during your last workout. Same weight today.' : `Only ${j.sets} of ${planned} sets logged last time. Same weight: log all ${planned} to move up.`;
  // How easy the working sets were (15 Dec 2026, QK + 100k study: 41% of sets ended with 6+ reps left, because one
  // small step a session is far too slow for a strong person). The person's own "how many more" answers (2.5 = "good",
  // not a number) and reps well past the target both say how much is left; the hardest set counts. Auto-regulated
  // loading beat fixed loading for maximum strength (Zhang X et al. Front Physiol 2021;12:651112, PMID 33776802,
  // doi:10.3389/fphys.2021.651112). The jump caps (20% a session, 10% for beginners) are our judgement [J].
  const prevT = Number.isFinite(+tgt) && +tgt > 0 ? +tgt : null;
  const rirs = last.filter(s => s.kg >= j.kg * 0.95 && s.rir != null && s.rir !== 2.5).map(s => +s.rir);
  const left = rirs.length ? Math.min(...rirs) : 0, extra = j.worst - (dbl ? R.hi : prevT ?? j.tReps);
  // QK, 31 Dec 2026: "hold the weight when only one rep was left". The hardest rated set decides ("Hard" = 1, "Max" = 0). The
  // same weight comes back until it feels good; then it goes up as before. No answer, or "Good", changes nothing.
  const hardSet = rirs.length > 0 && left <= 1, hardWhy = 'All reps done, with about one rep left. Same weight until it feels easier.';
  const jumpTo = toReps => {
    if (left < 3 && extra < 3) return null;
    const want = Math.max(rirKgEst(j.kg, j.worst, left, toReps), left >= 4 ? Math.max(j.kg * 1.1, j.kg + 2 * step) : 0), cap = j.kg * (o.beginner ? 1.1 : 1.2);
    const kg = floorLoad(Math.min(want, cap), cls, unit, o.micro);
    return kg > j.kg + step + 1e-9 ? kg : null;
  };
  const jumpWhy = kg => `${left >= 3 ? `You had about ${left >= 4 ? '4 or more' : left} reps left` : `You did ${j.worst} reps against a target of ${dbl ? R.hi : prevT ?? j.tReps}`}, so this weight is too light for you. Up to ${fmtW(kg, unit)}.`;

  if (dbl) {
    nSets = R.sets;
    if (misses >= 2 && j.worst < R.lo) { base = round(j.kg * 0.9); reps = R.lo; action = 'reset'; why = `Missed ${R.lo} reps twice. Back off 10% and build up again.`; }
    else if (j.worst >= R.hi && j.cleanOk && !j.grind && !allSets) { base = j.kg; reps = R.hi; action = 'same'; why = shortWhy; }
    else if (j.worst >= R.hi && j.cleanOk && !j.grind && hardSet) { base = j.kg; reps = R.hi; action = 'same'; why = hardWhy; }
    else if (j.worst >= R.hi && j.cleanOk && !j.grind) { const jt = jumpTo(R.lo); base = jt ?? round(j.kg + step); reps = R.lo; action = 'add'; why = jt ? jumpWhy(jt) : j.quality === 'measured' ? `Every set hit ${R.hi} clean reps${setsNote}. Time for more weight.` : `Every set hit ${R.hi} reps${setsNote}. Time for more weight.${handNote}`; }
    else {
      // The target never drops below last time's while the weight stays the same: 12, 12 and a hard 9 means "12 on
      // every set" again, not 10 (15 Dec 2026, QK: "the reps were fine, but you gave me fewer reps").
      const keep = prevT != null && prevT >= R.lo && prevT <= R.hi ? prevT : R.lo;
      base = j.kg; reps = Math.min(R.hi, Math.max(keep, j.worst + 1)); action = 'reps';
      why = !j.cleanOk ? 'Same weight and reps: tidy up the form before adding reps.' : j.grind ? `Same weight, aim for ${reps} reps: the last reps slowed down a lot.` : `Same weight, aim for ${reps} reps on every set.`;
      if (!j.cleanOk) { reps = keep; action = 'same'; }
    }
    day = undefined;
  } else {
    const sw = !sc && mode === 'wave' && !days.some(d => d[0].mode === 'wave');
    if (misses >= 2) { base = round(base * 0.9); action = 'reset'; why = 'Missed the target twice. Back off 10% and build up again.'; }
    else if (j.hit && j.cleanOk && !j.grind && !allSets) { action = 'same'; why = shortWhy; }
    else if (j.hit && j.cleanOk && !j.grind && hardSet) { action = 'same'; why = hardWhy; }
    else if (j.hit && j.cleanOk && !j.grind) {
      const toReps = sc ? sc.lo : mode === 'linear' ? LINEAR.reps : WAVE.medium.reps, jt = jumpTo(toReps);
      if (jt) { base = base * (jt / j.kg); action = 'add'; why = jumpWhy(round(jt)); }
      else { base = base + step; action = 'add'; why = j.quality === 'measured' ? `All reps clean and the bar speed held up${setsNote}. Add ${fmtW(step, unit)}.` : `All reps done${setsNote}. Add ${fmtW(step, unit)}.${handNote}`; }
    }
    else if (j.hit) { action = 'same'; why = !j.cleanOk ? 'Reps done, but form slipped. Same weight until every rep is clean.' : 'Reps done, but they slowed down a lot. Same weight until it moves faster.'; }
    else { action = 'same'; why = `Missed ${j.tReps} reps once. Same weight, one more go.`; }
    if (sc) { reps = sc.lo; nSets = sc.sets; }
    else if (mode === 'linear') { reps = LINEAR.reps; nSets = LINEAR.sets; }
    else {
      day = lastDay ? ORDER[(ORDER.indexOf(lastDay) + 1) % 3] : 'medium'; // start the wave on the medium day
      reps = WAVE[day].reps; nSets = WAVE[day].sets;
      if (sw) why = 'You stalled on steady jumps, so this lift now rotates heavy, medium and light days. ' + why;
    }
  }
  let kg = round(day ? base * WAVE[day].f : base);
  if (o.light) { kg = round(day ? (j.kg / (lastDay ? WAVE[lastDay].f : 1)) * WAVE[day].f : j.kg); nSets = Math.max(1, Math.round(nSets * 2 / 3)); why = 'Light week: same weight, fewer sets, so you recover and come back stronger.'; action = 'light'; }
  // Strength programmes: a weekly wave in % of the estimated max (o.pct, e.g. 0.75 → 0.825 → 0.9, then a deload),
  // for the barbell lifts with a fixed rep target. Capped so the target reps still leave a rep in the tank, because
  // the estimate comes from a formula, not a tested max. (QK, 2026-12-04)
  if (o.pct && !dbl && !day && cls.startsWith('big')) {
    const best = steadyMax(days, aim);
    if (best) {
      const cap = best / (1 + (reps + 1) / 30), want = best * o.pct;
      kg = floorLoad(Math.min(want, cap), cls, unit, o.micro); base = kg;
      why = `${o.light ? 'Deload week: fewer sets, ' : `Week ${o.week || 1}: `}about ${Math.round(o.pct * 100)}% of your estimated max (${fmtW(round(best), unit)})${cap < want ? `, kept so ${reps} reps leave one in the tank` : ''}.`;
      if (!o.light) action = 'pct';
    }
  }
  // Under 18 (js/youth.js), applied LAST so no formula, % wave or light week can get past it (13 Dec 2026 review, T01:
  // the week-3 90% option gave 30 kg against a 22 kg cap). Never more than 10% up from the last weight. Micro plates first; if even those jump
  // more, keep the weight and add a rep instead [J] (domain training, 10 Dec 2026).
  // Beginners get the same final 10% check (15 Dec 2026 audit of v257: on light loads ONE ordinary step broke the cap,
  // 10 → 12.5 kg). Their reference is the comparable last load, so a planned heavy/medium/light wave day isn't read as a
  // jump; under-18s keep the stricter plain last weight. The 10% is a product rule [J], not a clinical finding.
  //
  // 25 Dec 2026 (Digital Twin brief, requirement 13): the limit is enforced on the FINAL number, after every rounding.
  // Reproduced: 9 kg, 3 x 8, two reps in reserve gave 10 kg (+11%) to a beginner and an under-18 with the words "same
  // weight, 9 reps", because "same weight" was rounded to the barbell's 2.5 kg grain (9 → 10; 8 → 7.5, a silent drop).
  // A weight the person logged is loadable by definition, so "same weight" is now that exact weight. Everyone else had
  // no limit at all on one ordinary step, so a light load could jump by half (dumbbell row 5 → 7.5 kg, +50%). Added
  // weight is now checked here for them too, at 25% [J]: the easy-set jump above keeps its own 20% (several steps at
  // once), and 25% is the line that still lets the reviewed ordinary steps through (20 → 25 kg squat, 10 → 12.5 kg
  // dumbbells; tests/domaintrain-training.test.mjs) while stopping 5 → 7.5 and 7.5 → 10.
  // If the next equipment step breaks the cap: the largest ordinary load inside it, else a micro-plate step inside it,
  // else the same load with one more rep, inside the programme's rep range when there is one. The explanation is built
  // from the final number, so the words and the weight cannot disagree. Resistance-training progression follows the
  // ACSM position stand (PubMed 41843416, sources.csv 21), which gives small relative increases and no fixed per-session
  // percentage; the 10%, 20% and 25% lines are product rules [J], not clinical findings. A planned % wave ('pct'), a reset
  // and a light week are not "added weight" for the 25% line; under-18s and beginners are checked whatever the action.
  const waveRef = day && lastDay ? j.kg / WAVE[lastDay].f * WAVE[day].f : j.kg;
  const ref = o.youth ? j.kg : waveRef, strict = !!(o.youth || o.beginner), capPct = strict ? 0.1 : STEP_CAP;
  const sameKg = ref === j.kg ? j.kg : floorLoad(ref, cls, unit, o.micro); // never above the comparable last load
  const over = x => x > ref && (x - ref) / ref > capPct + 1e-9;
  const easeIn = () => {
    if (!EASE.on || o.ease !== true || !o.beginner || o.youth || day || action !== 'add' || !EASE_IN.includes(item.id) || (nextBell(ref, unit) - ref) / ref > STEP_CAP + 1e-9) return false;
    const hi = sc?.hi ?? R?.hi, done = d => d && d.worst >= hi && d.cleanOk && !d.grind && Math.abs(d.kg - j.kg) < 0.01, prev = days[days.length - 2];
    return hi > 0 && done(j) && (left >= 4 || !wentUp(prev) && done(prev && judge(prev, { reps: prev[0].target })));
  };
  if (ref > 0 && over(kg) && (strict || action === 'add')) {
    const who = o.youth ? 'Under 18: ' : o.beginner === 'lift' ? 'New lift: ' : o.beginner ? 'New to lifting: ' : '', pc = Math.round(capPct * 100), big = cls.startsWith('big'), lim = ref * (1 + capPct);
    // Candidates, in order. Each must be heavier than the reference and inside the cap AFTER its own rounding.
    //  plain: the largest load on this equipment's own grain inside the cap (not for under-18s and beginners, who keep
    //         the smallest possible step); small: the smallest step up (micro plates on a barbell); fit: the largest
    //         micro-plate load inside the cap (barbell only).
    const cands = [];
    if (!strict) cands.push(['plain', floorLoad(lim, cls, unit, o.micro)]);
    cands.push(['small', roundLoad(ref + stepKg(cls, unit, true), cls, unit, true)]);
    if (big) cands.push(['small', floorLoad(lim, cls, unit, true)]);
    const pick = cands.find(([, x]) => x > ref + 1e-9 && !over(x));
    if (pick) {
      kg = pick[1]; base = day ? kg / WAVE[day].f : kg;
      why = pick[0] === 'plain' ? `Up to ${fmtW(kg, unit)}: never more than ${pc}% heavier than last time.${big ? '' : ` If you don't have that weight, stay at ${fmtW(sameKg, unit)} and add a rep.`}`
        : `${who}${who ? 'a' : 'A'} small jump to ${fmtW(kg, unit)}${big ? ' (micro plates)' : ''}, never more than ${pc}% at a time.`;
    } else if (easeIn()) {
      kg = nextBell(ref, unit); base = kg; action = 'add'; why = `Every set reached the top. Next dumbbell up: ${fmtW(kg, unit)}.`;
    } else {
      kg = sameKg; base = day ? kg / WAVE[day].f : kg; action = 'reps';
      const top = sc ? sc.hi : dbl ? R.hi : null; // stay inside the permitted rep range when there is one
      reps = Math.max(reps || 0, j.best) + 1; if (top) reps = Math.min(reps, top);
      why = reps > j.best ? `${who}${who ? 'same' : 'Same'} weight, ${reps} reps. The weight goes up when the next jump is ${pc}% or less.`
        : `${who}${who ? 'same' : 'Same'} weight and reps. The next weight up is more than ${pc}% heavier, so it waits.`;
    }
  }
  // "Same weight" means the weight that was lifted, not the nearest plate step to it (8 kg was becoming 7.5 kg).
  if (!day && !o.light && (action === 'same' || action === 'reps') && base === j.kg && kg !== j.kg && !over(j.kg)) kg = j.kg;
  return { kg, base: kg === j.kg && base === j.kg ? j.kg : round(base), reps, sets: nSets, day, mode: dbl ? 'reps' : mode, action, why, cls };
}

// A linear lift stalled earlier if it ever had two misses in a row.
function stalledBefore(days) {
  let run = 0; for (const d of days) { run = judge(d, { reps: d[0].target }).hit ? 0 : run + 1; if (run >= 2) return true; } return false;
}

/** Light week due: every ~7 training weeks, or when 2+ lifts had to back off in the last 3 weeks. */
export function lightWeekDue(sets, { now = Date.now(), lastLight = 0, resets = [], every = 7 } = {}) {
  const W = 7 * 864e5, real = sets.filter(s => !s.demo && !s.guided && s.kg > 0);
  if (now - lastLight < 3 * W) return false;
  const weeks = new Set(real.filter(s => s.at > Math.max(lastLight, now - 12 * W)).map(s => Math.floor(s.at / W)));
  if (weeks.size >= every) return true;
  return new Set(resets.filter(r => now - r.at < 3 * W).map(r => r.ex)).size >= 2;
}

/** Weight for `target` reps with about 2 left, from a set of `reps` at `kg` with `rir` left (same formula as personal.rirKg). */
function rirKgEst(kg, reps, rir, target) { return kg * (1 + (reps + rir) / 30) / (1 + (target + 2) / 30); }

/** Estimated 1-rep max (Epley), trusted up to 12 reps. */
export const e1rm = (kg, reps) => (kg > 0 && reps > 0 && reps <= 12 ? kg * (1 + reps / 30) : null);
/** Best estimated max over some sessions, counting the reps left in the tank when the lifter rated a set (capped at 12). */
export const bestE1 = days => Math.max(0, ...days.flat().map(x => e1rm(x.kg, Math.min(12, (x.reps || 0) + (x.rir == null || x.rir === 2.5 ? 0 : Math.min(4, x.rir)))) || 0)) || null;

/**
 * The estimated best single that % weights are worked out from (29 Dec 2026). Before, it was the best of the last three
 * sessions, so planned easy sets logged without an effort answer read as lost strength and every week got lighter
 * (200 kg squatter: 160 kg planned, 72.5 kg given, by week 8). A session done as asked says nothing about the ceiling.
 *   up:   a better estimate; or 1% for a clean session at 80% or more, at most once a week, so about 2% a month [J]
 *   down: 5% a session with missed reps, never below that day's estimate [J]
 *   restart: 21 days without the lift [J], or three sessions in a row under 55% (below any easy week here, so they are choosing lighter weights) [J]
 */
export function steadyMax(all, aim = d => d[0].target) { // aim: the reps that day was meant to reach
  const days = onTime(all);
  let max = null, lastAt = 0, stepAt = 0, low = [];
  for (const d of days || []) {
    const at = d[0]?.at || 0, est = bestE1([d]); if (!est) continue;
    if (lastAt && at - lastAt >= 21 * 864e5) { max = null; low = []; }
    lastAt = at; const j = judge(d, { reps: aim(d) });
    if (!max || est > max) { max = est; stepAt = at; low = []; continue; }
    low = j.kg < max * 0.55 ? [...low, est] : [];
    if (low.length >= 3) { max = Math.max(...low); low = []; }
    else if (!j.hit) max = Math.max(est, max * 0.95);
    else if (j.kg >= max * 0.8 && j.cleanOk && !j.grind && at - stepAt >= 7 * 864e5) { max *= 1.01; stepAt = at; }
  }
  return max;
}

/**
 * Strength over time for one exercise.
 * @param range '1M' (each session), '3M' (weekly best), '1Y' (monthly best) or 'ALL' (monthly best)
 * @returns { points: [{t, e1rm, vol, pr}], change } with weights in kg
 */
export function strengthSeries(sets, ex, range = '3M', now = Date.now()) {
  const DAY = 864e5, span = { '1M': 31, '3M': 92, '1Y': 366, ALL: 1e6 }[range] * DAY;
  const bucket = range === '1M' ? t => dayKey(t) : range === '3M' ? t => Math.floor((t - 4 * DAY) / (7 * DAY)) : t => { const d = new Date(t); return d.getFullYear() * 12 + d.getMonth(); };
  const rows = sets.filter(s => s.ex === ex && !s.demo && !s.guided && s.type !== 'W' && s.kg > 0 && s.reps).sort((a, b) => a.at - b.at);
  const map = new Map();
  for (const s of rows) {
    if (s.at < now - span) continue;
    const k = bucket(s.at), b = map.get(k) || { t: s.at, e1rm: 0, vol: 0 };
    b.e1rm = Math.max(b.e1rm, e1rm(s.kg, s.reps) || 0); b.vol += s.kg * s.reps; b.t = Math.max(b.t, s.at); map.set(k, b);
  }
  let best = Math.max(0, ...rows.filter(s => s.at < now - span).map(s => e1rm(s.kg, s.reps) || 0));
  const points = [...map.values()].filter(p => p.e1rm > 0).map(p => { const pr = p.e1rm > best + 0.01; if (pr) best = p.e1rm; return { ...p, pr }; });
  const change = points.length >= 2 ? (points[points.length - 1].e1rm - points[0].e1rm) / points[0].e1rm : null;
  return { points, change };
}

/** Weekly tonnage (kg × reps) across all lifts, last n weeks, oldest first. */
export function weeklyVolume(sets, n = 8, now = Date.now()) {
  const W = 7 * 864e5, out = Array(n).fill(0);
  for (const s of sets) {
    if (s.demo || s.guided || !(s.kg > 0) || !s.reps) continue;
    const w = Math.floor((now - s.at) / W); if (w >= 0 && w < n) out[n - 1 - w] += s.kg * s.reps;
  }
  return out;
}

/**
 * Plates for each side of the bar.
 * @returns { bar, side: [plate, ...], text } in the lifter's unit, or null if it can't be loaded exactly.
 * Standard bars: 20 kg / 45 lb. Plates: 25 20 15 10 5 2.5 1.25 kg, or 45 35 25 10 5 2.5 lb.
 */
export function plates(kg, unit = 'kg', bar = unit === 'lb' ? 45 : 20) {
  const total = Math.round(toUnit(kg, unit) * 100) / 100, set = unit === 'lb' ? [45, 35, 25, 10, 5, 2.5, 1.25] : [25, 20, 15, 10, 5, 2.5, 1.25, 0.5];
  if (total < bar) return null;
  let left = Math.round((total - bar) / 2 * 100) / 100; const side = [];
  for (const p of set) while (left >= p - 1e-9) { side.push(p); left = Math.round((left - p) * 100) / 100; }
  if (left > 0.01) return null;
  return { bar, side, text: side.length ? `Bar + ${side.join(' + ')} each side` : 'Just the bar' };
}
