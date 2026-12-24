// What each prescriptive training rule DOES once a clinician has signed it (build 2, 23 Dec 2026).
//
// js/train-guard.js holds seven prescriptive rules. Until now a signature only swapped one sentence for another.
// This file is the rest of each rule: the weekly target the member sees, this week's count against it, and what the
// plan builder changes. Nothing here acts for a rule until js/train-guard.js ruleApproved(id) is true, which needs a
// named reviewer in its REVIEWED register. That register is empty and this file never writes to it.
// tests/train-rx.test.mjs proves each rule end to end with a test-only stub passed in as `approved`.
//
// Numbers: every figure below is the registered rule's own figure (js/train-guard.js GUARDS[].rule, sources there),
// or marked [J]. Where the rule gives no figure, the app shows none and counts what was logged.
// According to PubMed: Pescatello 2004 (PMID 15076798, doi 10.1249/01.mss.0000115224.88514.3a) gives, for high blood
// pressure, most or all days, moderate (40 to under 60% of reserve), 30 minutes or more a day, endurance first with
// resistance added. Brooke-Wavell 2022 (PMID 35577538, doi 10.1136/bjsports-2021-104634): resistance and impact
// exercise, strength and balance, and after a spine fracture impact only up to brisk walking. Power sets at 30 to 70%
// of the best lift moved fast: ACSM 2026 (PMID 41843416, doi 10.1249/MSS.0000000000003897).
// The app never sets a carbohydrate or insulin amount: rule 'diabetes.carb-plan' shows the amounts the member's own
// diabetes team gave her, which she types in. Pure: no DOM, no storage, no clock (pass `now`).
import { conditionGuards, ruleApproved, GUARDS, MIN_REPS } from './train-guard.js';
import { hasFlag } from './health-profile.js';

const DAY = 864e5;
export const RX_IDS = Object.freeze(GUARDS.filter(g => g.tier === 'prescriptive').map(g => g.id)); // the seven dose rules and 'pregnancy.by-week'
/** [J] where marked; the rest are the registered rule's own figures. */
export const RX = Object.freeze({
  BP_MIN_DAY: 30,            // minutes a day (PMID 15076798)
  CARDIAC_STRENGTH_DAYS: 2,  // days a week (registered rule, AHA statement PMID 17638929 as read in full by the rule's author)
  PREGNANCY_MIN_WEEK: 150,   // minutes a week (registered rule, ACOG 804 PMID 32217980)
  BONE_STRENGTH_DAYS: [2, 3],// days a week (registered rule, PMID 35577538)
  POWER_PCT: [30, 70],       // % of best lift for a fast set (PMID 41843416)
  FIRST_TRIMESTER_END: 14,   // weeks: the app's own trimester line (js/cycle/pregnancy.js); used by 'pregnancy.by-week' [J]
});

const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** What was logged in the last 7 days (today and the 6 before). Only what the member logged: nothing is guessed. */
export function weekFacts(S, now) {
  const from = new Date(now); from.setHours(0, 0, 0, 0); const start = from.getTime() - 6 * DAY;
  const mins = {}, strength = new Set(), balance = new Set(), aerobic = new Set();
  for (const s of S?.sessions || []) {
    if (!(s.at >= start && s.at <= now) || s.demo) continue;
    const k = dayKey(s.at), m = +s.mins || (s.secs && !s.reps ? s.secs / 60 : 0);
    if (m > 0) { mins[k] = (mins[k] || 0) + m; aerobic.add(k); }
    if (+s.reps > 0 && s.kg != null) strength.add(k);
    if (/balance|single-leg stand|tandem/i.test(s.name || '')) balance.add(k);
  }
  for (const r of S?.runs || []) { if (!(r.at >= start && r.at <= now)) continue; const k = dayKey(r.at), m = +r.mins || (+r.secs ? r.secs / 60 : 0); if (m > 0) { mins[k] = (mins[k] || 0) + m; aerobic.add(k); } }
  const total = Math.round(Object.values(mins).reduce((a, b) => a + b, 0));
  return { minutes: total, minutesByDay: mins, daysWith30: Object.values(mins).filter(m => m >= RX.BP_MIN_DAY).length, strengthDays: strength.size, balanceDays: balance.size, aerobicDays: aerobic.size };
}

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
/**
 * The signed rules that apply to this member, each with its target, this week's count and what the builder changes.
 * @param S     app state
 * @param opts  { now, approved(id) (default: the real register), pregnancyWeek (from Cycle, or null), age, lifeStage }
 * @returns { acting: [{ id, title, lines, progress, builder }], waiting: [ids that apply but are not signed], builder }
 */
export function prescriptions(S, opts = {}) {
  const approved = opts.approved || ruleApproved, now = opts.now ?? 0, g = opts.guards || conditionGuards(S, opts);
  const applies = new Set(g.info || []), w = weekFacts(S, now), rx = S?.trainRx || {}, p = S?.profile || {};
  const cleared = hasFlag(S, 'exerciseCleared') || p.exerciseCleared === true; // 24 Dec 2026: through the shared reader
  const wk = Number.isFinite(+opts.pregnancyWeek) && opts.pregnancyWeek != null ? +opts.pregnancyWeek : null;
  const acting = [], waiting = [];
  const add = (id, o) => { if (!applies.has(id)) return; if (!approved(id)) { waiting.push(id); return; } acting.push({ id, builder: {}, progress: null, ...o }); };

  add('bp.aerobic-dose', { title: 'Blood pressure: your weekly plan',
    lines: [`Aim for ${RX.BP_MIN_DAY} minutes of moderate activity on most days. Brisk walking counts.`, 'Strength work is the extra, not the main part.'],
    progress: { done: w.daysWith30, of: 7, text: `${plural(w.daysWith30, 'day')} with ${RX.BP_MIN_DAY} minutes or more logged, in the last 7.` } });

  add('cardiac.resistance-dose', cleared
    ? { title: 'Heart: your strength plan', lines: [`Strength work on ${RX.CARDIAC_STRENGTH_DAYS} days a week, at light to moderate effort.`, `Sets stay at ${MIN_REPS} reps or more, and the app adds no extra sets.`, 'Breathe out as you lift. Do not hold your breath.'],
      progress: { done: w.strengthDays, of: RX.CARDIAC_STRENGTH_DAYS, text: `${plural(w.strengthDays, 'strength day')} logged in the last 7. Your plan is ${RX.CARDIAC_STRENGTH_DAYS}.`, over: w.strengthDays > RX.CARDIAC_STRENGTH_DAYS },
      builder: { minReps: MIN_REPS, noAdd: true, noMax: true, strengthDaysMax: RX.CARDIAC_STRENGTH_DAYS } }
    : { title: 'Heart: waiting for your cardiologist', lines: ['This plan starts when you tell the app your cardiologist has cleared you to exercise.', 'Until then the app keeps lifts moderate.'], builder: {} });

  { const d = rx.diabetes || {}, has = !!(d.before || d.during);
    add('diabetes.carb-plan', { title: 'Diabetes: your team\'s plan for exercise', needsInput: !has,
      lines: has ? [d.before ? `Before exercise: ${d.before}` : null, d.during ? `During exercise: ${d.during}` : null, 'These are the amounts your diabetes team gave you. The app does not set them.'].filter(Boolean)
        : ['Add the amounts your diabetes team gave you for exercise. The app will show them before each session.', 'The app never sets carbohydrate or insulin amounts.'] }); }

  add('pregnancy.weekly-dose', { title: wk != null ? `Pregnancy, week ${wk}: your weekly plan` : 'Pregnancy: your weekly plan',
    lines: [`Aim for about ${RX.PREGNANCY_MIN_WEEK} minutes of moderate activity a week, spread over the week.`, 'Keep some strength work in. The app keeps it moderate.', 'If anything worries you, stop and call your midwife or doctor.'],
    progress: { done: Math.min(w.minutes, RX.PREGNANCY_MIN_WEEK), of: RX.PREGNANCY_MIN_WEEK, text: `${w.minutes} of about ${RX.PREGNANCY_MIN_WEEK} minutes logged in the last 7 days.` } });

  { const fx = rx.spineFracture; // true, false, or not answered (treated as true: the stricter reading)
    add('osteoporosis.loading', { title: 'Bone health: your weekly plan', needsInput: fx == null,
      lines: [`Strength work on ${RX.BONE_STRENGTH_DAYS[0]} to ${RX.BONE_STRENGTH_DAYS[1]} days a week, building up slowly.`, 'Balance work each week.',
        fx === false ? 'Impact, such as jogging or low jumps, only as your doctor or physio has agreed.' : 'After a spine fracture, keep impact to brisk walking. The app leaves out jumping and running.',
        fx == null ? 'Tell the app if you have had a spine fracture. Until then it takes the careful option.' : null].filter(Boolean),
      progress: { done: w.strengthDays, of: RX.BONE_STRENGTH_DAYS[0], text: `${plural(w.strengthDays, 'strength day')} and ${plural(w.balanceDays, 'balance day')} logged in the last 7.` },
      builder: { addBalance: true, noImpact: fx !== false } }); }

  add('arthritis.dose', { title: 'Arthritis: your weekly plan',
    lines: ['Both kinds each week: some aerobic activity and some strength work.', 'Ask your doctor or physio how to pace it.'],
    progress: { done: (w.aerobicDays ? 1 : 0) + (w.strengthDays ? 1 : 0), of: 2, text: `${plural(w.aerobicDays, 'aerobic day')} and ${plural(w.strengthDays, 'strength day')} logged in the last 7.` } });

  add('older.power-balance', { title: 'Strength and balance for your age',
    lines: ['Balance work is added to your week.', `On your first lift, add one lighter set moved fast: ${RX.POWER_PCT[0]} to ${RX.POWER_PCT[1]}% of your best, quick up, slow down.`],
    progress: { done: w.balanceDays, of: 1, text: `${plural(w.balanceDays, 'balance day')} logged in the last 7.` },
    builder: { addBalance: true, powerSet: true } });

  // 'pregnancy.by-week' is its own rule in js/train-guard.js GUARDS: it would RELAX the lying-on-the-back swap before week 14.
  const byWeek = approved('pregnancy.by-week') && (g.active || []).includes('pregnancy.safer') && wk != null && wk < RX.FIRST_TRIMESTER_END;
  const builder = acting.reduce((b, a) => ({ minReps: Math.max(b.minReps, a.builder.minReps || 0), noAdd: b.noAdd || !!a.builder.noAdd, noMax: b.noMax || !!a.builder.noMax,
    addBalance: b.addBalance || !!a.builder.addBalance, powerSet: b.powerSet || !!a.builder.powerSet, noImpact: b.noImpact || !!a.builder.noImpact,
    strengthDaysMax: a.builder.strengthDaysMax ? Math.min(b.strengthDaysMax ?? 7, a.builder.strengthDaysMax) : b.strengthDaysMax }),
  { minReps: 0, noAdd: false, noMax: false, addBalance: false, powerSet: false, noImpact: false, strengthDaysMax: null });
  return { acting, waiting, builder: { ...builder, supineOk: byWeek }, pregnancyWeek: wk };
}

/** The condition guards with the signed rules folded in. Signed rules can only ADD limits here (a higher rep floor,
 *  no added sets, no maximal tests); the one relaxation ('pregnancy.by-week') is applied in avoidWith() below. */
export function guardsWith(g, pr) {
  const b = pr?.builder; if (!g || !b) return g;
  return { ...g, minReps: Math.max(g.minReps || 0, b.minReps || 0), noAdd: !!(g.noAdd || b.noAdd), noMax: !!(g.noMax || b.noMax), rx: pr };
}
const IMPACT = x => (x.kind === 'plyo' || x.kind === 'run' || /jump|burpee|sprint|jogging|running|skipping/i.test(x.name || ''));
const SUPINE = /\b(bench press|floor press|chest press|chest fly|dumbbell fly|skull|pullover|glute bridge|hip thrust|dead bug|leg raise|flutter|lying)\b/i, NOT_SUPINE = /side-lying|incline|standing|seated|hanging|prone|machine/i;
/** The avoid list with the signed rules: more for bone health with no "no fracture" answer; fewer only under 'pregnancy.by-week'. */
export function avoidWith(avoidIds, lib, pr) {
  const b = pr?.builder; if (!b) return avoidIds;
  let out = new Set(avoidIds);
  if (b.noImpact) for (const x of Object.values(lib || {})) if (IMPACT(x)) out.add(x.id);
  if (b.supineOk) for (const x of Object.values(lib || {})) if (out.has(x.id) && ((SUPINE.test(x.name || '') && !NOT_SUPINE.test(x.name || '')) || x.pattern === 'bench') && x.kind !== 'plyo' && x.kind !== 'olympic' && !IMPACT(x)) out.delete(x.id);
  return [...out];
}
/** A balance exercise to add to a day, if the library has one and the day has none. Returns the day's items. */
export function addBalance(items, lib, pr) {
  if (!pr?.builder?.addBalance || !Array.isArray(items) || !items.length) return items;
  const isBal = x => x && /balance|single-leg stand|tandem/i.test(x.name || '');
  if (items.some(it => isBal(lib?.[it[0]]))) return items;
  const pick = Object.values(lib || {}).find(x => isBal(x) && !IMPACT(x) && (x.level || 'beginner') === 'beginner') || Object.values(lib || {}).find(x => isBal(x) && !IMPACT(x));
  return pick ? [...items, [pick.id, 2, pick.reps ? String(pick.reps) : '30s']] : items;
}
/** The fast, lighter set line for the first loaded lift, or ''. */
export const powerLine = pr => (pr?.builder?.powerSet ? `Add one lighter, fast set first: ${RX.POWER_PCT[0]} to ${RX.POWER_PCT[1]}% of your best.` : '');

/** The card's HTML-free view: [{ id, title, lines, progress }] for the Train screen. Empty until something is signed. */
export const rxCards = pr => (pr?.acting || []).map(a => ({ id: a.id, title: a.title, lines: a.lines, progress: a.progress?.text || '', needsInput: !!a.needsInput }));

/** Pregnancy week, read from Cycle in memory: the safer rule's note says the week it knows. Never stored by training. */
export const weekNote = wk => (Number.isFinite(+wk) && wk != null ? `Cycle says week ${+wk}. The careful version stays on for the whole pregnancy.` : '');
