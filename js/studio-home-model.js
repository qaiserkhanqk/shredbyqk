// QK Studio: Home, Nutrition and Train, the decisions behind the screens (20 Dec 2026, QK Wellness Lab brief §04-§06).
// Pure: no DOM, storage or clock reads. Every input is a stored record the classic app already keeps (the plan's day
// statuses from js/opportunity.js, sessions, the food log, the sleep resolver, Fitness Age); nothing is invented, and a
// missing record stays a visible gap, never a zero. Tested by tests/studio-home.test.mjs.

import { memberGroup } from './fitnessage.js'; // 26 Dec 2026: the age group, never a whole-year age
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WD_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const keyAt = k => new Date(k + 'T12:00');
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** The words each state is read out with: the strip never relies on colour alone (brief §04). */
export const DAY_WORDS = Object.freeze({ done: 'done', upcoming: 'upcoming', rest: 'rest', moved: 'rescheduled', missed: 'missed', none: 'no plan' });

/**
 * One day's state from the plan's own statuses (js/opportunity.js range) and the sessions logged that day.
 * entry: the range row for the day or null; trained: sets or a session logged that day (any plan); hasPlan: the person
 * has training weekdays; today/past from the key. Unknown never becomes "missed" silently: a past planned day with
 * nothing logged and no answer is read as "missed" with the plain reason "planned, not logged".
 */
export function dayState({ entry = null, trained = 0, hasPlan = false, isPast = false } = {}) {
  if (trained > 0 || entry && (entry.status === 'completed' || entry.status === 'partial')) return { state: 'done', note: trained > 1 ? `${trained} sessions` : entry?.status === 'partial' ? 'partly done' : '' };
  if (entry?.adjustment?.kind === 'moved-in') return { state: 'moved', note: 'moved here' };
  if (entry?.status === 'deferred') return { state: 'moved', note: 'moved to another day' };
  if (entry?.status === 'rest' || entry?.status === 'held') return { state: 'rest', note: entry.status === 'held' ? 'held for safety' : 'rest you chose' };
  if (entry?.status === 'void') return { state: 'none', note: '' };
  if (entry?.status === 'missed') return { state: 'missed', note: 'you said you missed it' };
  if (entry && isPast) return { state: 'missed', note: 'planned, not logged' };
  if (entry) return { state: 'upcoming', note: '' };
  return hasPlan ? { state: 'rest', note: '' } : { state: 'none', note: '' };
}

/**
 * Monday-to-Sunday strip for the week holding `today` (YYYY-MM-DD). rows: { [key]: range row }; trained: { [key]: n
 * sessions }. selected: the key the person tapped (defaults to today). Each cell carries its words for screen readers.
 */
export function weekStrip({ today, rows = {}, trained = {}, hasPlan = false, selected = null } = {}) {
  const t = keyAt(today), mon = new Date(t); mon.setDate(t.getDate() - ((t.getDay() + 6) % 7));
  const out = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(mon); d.setDate(mon.getDate() + i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const s = dayState({ entry: rows[key] || null, trained: trained[key] || 0, hasPlan, isPast: key < today });
    const isToday = key === today;
    out.push({ key, day: d.getDate(), weekday: WD[d.getDay()], long: WD_LONG[d.getDay()], today: isToday, past: key < today,
      selected: key === (selected || today), ...s, word: DAY_WORDS[s.state],
      label: `${isToday ? 'Today, ' : ''}${WD_LONG[d.getDay()]} ${d.getDate()}: ${DAY_WORDS[s.state]}${s.note ? `, ${s.note}` : ''}` });
  }
  return out;
}

const SAFETY = new Set(['safety-stop', 'medical', 'warning']);
/**
 * Home's ONE prominent action, in the brief's order: safety escalation > active task > agreed follow-up > next
 * scheduled. Each tier returns the classic route it opens (act), never a new flow.
 *   urgent: a note today that sounded unsafe (js/urgent-note.js); gate: js/activity-gate.js result;
 *   inProgress: { done, total } sets of today's started workout; rehabDue: a rehab session is today's step;
 *   followUp: { title, label, act } an agreed check (rehab morning check-in); next: the classic Today card's own
 *   decision { eyebrow, line, label } (js/todaycard.js), proxied so the behaviour stays the classic one.
 */
export function primaryAction({ urgent = false, gate = null, inProgress = null, rehabDue = false, followUp = null, next = null } = {}) {
  if (urgent) return { tier: 'safety', eyebrow: 'Help comes first today', title: 'Something you wrote today sounded hard. Support is one tap away.', label: 'Get help now', act: 'help' };
  // 23 Dec 2026: the pre-exercise safety check's hold (js/exercise-safety.js) opens the Health profile, not Rehab.
  if (gate && gate.reason === 'doctor') return { tier: 'safety', eyebrow: 'Safety first', title: gate.text || 'Please see a doctor before training.', label: 'Open health profile', act: 'health' };
  if (gate && SAFETY.has(gate.reason)) return { tier: 'safety', eyebrow: 'Safety first', title: gate.text || 'Your rehab programme is paused. See your physio or doctor before doing more.', label: 'Open rehab', act: 'rehab' };
  if (inProgress) return { tier: 'active', eyebrow: 'In progress', title: `Today's workout: ${inProgress.done} of ${plural(inProgress.total, 'set')} logged.`, label: 'Resume workout', act: 'resume' };
  if (rehabDue) return { tier: 'active', eyebrow: 'Rehab today', title: 'Your rehab session is today\'s plan.', label: 'Open rehab', act: 'rehab' };
  if (followUp) return { tier: 'followup', eyebrow: 'Agreed check', title: followUp.title, label: followUp.label, act: followUp.act };
  if (next?.label) return { tier: 'next', eyebrow: next.eyebrow || 'Today', title: next.line || '', label: next.label, act: 'classic' };
  return { tier: 'none', eyebrow: 'Today', title: 'Nothing is scheduled right now.', label: '', act: '' };
}

/**
 * Today's commitments with their exact denominator. Only what the person agreed to today counts: a planned training
 * session (not on a rest, held or paused day), today's rehab, and habits they chose for today. Unplanned extras are
 * never counted as losses. items: [{ id, label, done, go }].
 */
export function commitments({ training = null, rehab = null, habits = [] } = {}) {
  const items = [];
  if (training && !['rest', 'held', 'void'].includes(training.status)) items.push({ id: 'training', label: training.name ? `Training: ${training.name}` : 'Today\'s training', done: training.status === 'completed' || training.status === 'partial', go: 'train' });
  if (rehab) items.push({ id: 'rehab', label: 'Rehab session', done: !!rehab.done, go: 'rehab' });
  for (const h of habits) if (h?.id && h.label) items.push({ id: 'habit:' + h.id, label: h.label, done: !!h.done, go: h.go || 'today' });
  const done = items.filter(x => x.done).length;
  return { items, done, total: items.length, text: items.length ? `${done} of ${items.length} done` : 'Nothing agreed for today', frac: items.length ? done / items.length : 0 };
}

/** Steps against the goal. steps null = no data (never 0). */
export function stepsLine(steps, goal) {
  if (steps == null) return { value: null, text: 'No step data for today yet', gap: true };
  const g = +goal > 0 ? Math.round(+goal) : null;
  return { value: Math.round(steps), goal: g, text: g ? `${fmtN(steps)} of ${fmtN(g)} steps` : `${fmtN(steps)} steps`, gap: false };
}
/** The remaining meal budget. Goal-neutral (calorie-free) mode: no calorie figure and no pressure, only meals logged. */
export function budgetLine({ left = null, target = null, meals = 0, eaten = null, noCal = false } = {}) {
  if (noCal) return { value: null, text: meals ? `${plural(meals, 'meal')} logged today` : 'No meals logged yet today', neutral: true };
  if (!(target > 0) || left == null) return { value: null, text: meals ? `${eaten != null ? `${fmtN(eaten)} kcal logged` : plural(meals, 'meal') + ' logged'} · no calorie target set` : 'No meals logged yet today', gap: !meals };
  const l = Math.round(left);
  return { value: Math.abs(l), unit: 'kcal', text: l >= 0 ? `${fmtN(l)} kcal left of ${fmtN(target)}` : `${fmtN(-l)} kcal above today's ${fmtN(target)}`, above: l < 0 };
}
/** Last night's sleep from the shared resolver (js/daily-inputs.js sleepRecent rows: { day, h, src }). */
export function sleepLine(rows = []) {
  const list = Array.isArray(rows) ? rows : Array.isArray(rows?.rows) ? rows.rows : []; // sleepRecent returns { rows }
  const r = [...list].filter(x => x && Number.isFinite(+x.h) && +x.h > 0).sort((a, b) => (a.day < b.day ? 1 : -1))[0];
  if (!r) return { value: null, text: 'No sleep recorded for last night', gap: true };
  const mins = Math.round(+r.h * 60), src = { recorded: 'from your watch or phone', reported: 'you told the app', corrected: 'your correction' }[r.src] || '';
  return { value: `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, '0')} min`, day: r.day, src: r.src, text: `${Math.floor(mins / 60)} h ${mins % 60} min${src ? ` · ${src}` : ''}` };
}
/** Fitness Age only when an estimate exists (js/fitnessage.js liveFitAge on visible, valid tests). */
export function fitAgeLine(res) {
  const g = res ? memberGroup(res) : null; if (!g || !(Number.isFinite(+res.fitnessAge) && +res.fitnessAge > 0)) return null;
  return { value: g.group, text: `${g.previous ? 'Previous Fitness Age estimate' : 'Fitness Age estimate'}: ${g.group} group${res.needsUpdate ? ' · a new check is due' : ''}`, estimate: true};
}
/**
 * One genuine small win: the first of today's recorded wins (js/wins.js dayWins). celebrate is true only for a win not
 * yet celebrated (toCelebrate result passed in), so it is celebrated once; afterwards it stays as a quiet fact. Undoing
 * the action removes the record, so the win disappears on the next paint.
 */
export function smallWin(wins = [], fresh = null) {
  const w = fresh || wins.find(x => !x.ack); if (!w) return null;
  return { id: w.id, title: w.title, why: w.why || '', celebrate: !!fresh && fresh.id === w.id };
}

/**
 * Train: the first exercise still needing a set, with its current set, last successful load, proposed load, reps
 * and rest. items: plan rows [id, sets, reps, rest]; done: { [id]: working sets logged today }; plan(id) →
 * { kg, reps, cls }; last(id) → { kg, reps, at } (last working set before today) or null; pain: true when a sore
 * area affects this lift or today is restricted. Never proposes more than last time when pain is reported.
 */
export function trainNext({ items = [], done = {}, plan = () => null, last = () => null, pain = () => false, name = id => id } = {}) {
  const row = (items || []).find(r => r && (done[r[0]] || 0) < (+r[1] || 0));
  if (!row) return items?.length ? { complete: true } : null;
  const [id, sets, reps, rest] = row, p = plan(id) || {}, l = last(id), why = pain(id), hurt = !!why; // why: a reason string, or true (pain)
  let kg = p.cls && p.kg > 0 ? p.kg : null, held = false;
  if (hurt && kg != null && l?.kg > 0 && (kg > l.kg || p.held)) { kg = l.kg; held = true; } // p.held: the plan is already held at last time's weight
  return { id, name: name(id), set: (done[id] || 0) + 1, sets: +sets || 0, reps: p.reps ?? reps ?? null, rest: +rest > 0 ? +rest : 90,
    last: l?.kg > 0 ? { kg: l.kg, reps: l.reps ?? null, at: l.at ?? null } : null, kg, weighted: !!p.cls, held,
    why: held ? (typeof why === 'string' ? why : 'No increase today: you reported pain. Same as last time.') : kg == null && p.cls ? 'First time: start light and the app finds your working weight.' : '' };
}
/**
 * 26 Dec 2026 (audit U03): Studio Training's card asks ONE decision for its title, details, label and action. It used to
 * draw today's exercises whatever the day was, so a rest or held day showed a load, sets and "Start and log sets", and the
 * button then opened the calm session. step: Training's own step (js/app.js stepNow, the Classic card's). may: today's
 * decision for a start (js/decision-ui.js mayDo), hard: the reasons that stop a start. Not readable = held.
 *   → { kind: 'sets' }                                        today's sets may be shown
 *     { kind: 'rest'|'held', eyebrow, title, sub, label, act, alt }   no load, no sets; the label says what act opens
 */
// 28 Dec 2026 (QK: "training is just for training"): no calm session on this page; calm is in Mind. A held day has a button only
// when there is something to open: the blood result that holds it.
const seeResult = step => (step.go === 'bloods' ? { label: 'See my result', act: 'bloods' } : { label: '', act: '' });
export function trainCard({ step = null, may = null, hard = [] } = {}) {
  if (!step || !may || (!may.ok && (may.reason === 'unknown' || may.reason === 'unchecked'))) return { kind: 'held', eyebrow: 'Safety check', title: 'Today\'s check could not be read', sub: 'No workout is offered until it can. Logging and your history are open. Close and reopen the app.', label: '', act: '', alt: null };
  if (!may.ok && hard.includes(may.reason)) return { kind: 'held', eyebrow: 'Recovery day', title: 'Rest today', sub: may.text || step.sub || 'Training is off today.', ...seeResult(step), alt: null };
  if (step.kind === 'hold') return { kind: 'held', eyebrow: step.eyebrow || 'Recovery day', title: step.title || 'Rest today', sub: step.sub || '', ...seeResult(step), alt: null };
  if (step.kind === 'restTrain') return { kind: 'rest', eyebrow: step.eyebrow || 'Rest day', title: step.title || 'Rest is part of the plan', sub: step.sub || '', label: 'Train anyway', act: 'train', alt: null };
  return { kind: 'sets' };
}
/** The same card? Asked at the tap: a hold or a rest day that arrived after the card was drawn must not start the old one. */
export const sameTrainCard = (a, b) => !!a && !!b && a.kind === b.kind && (a.act || '') === (b.act || '');
/** Kilograms in the person's unit (kg or lb), rounded for display. */
export function inUnit(kg, unit = 'kg') {
  if (kg == null || !Number.isFinite(+kg)) return null;
  const v = unit === 'lb' ? +kg * 2.2046226218 : +kg;
  return Math.round(v * (unit === 'lb' ? 1 : 2)) / (unit === 'lb' ? 1 : 2);
}

/** Nutrition's one value: what is left, or what was logged (calorie-free mode or no target). */
export function foodHeadline({ totals = null, left = null, target = null, noCal = false } = {}) {
  const meals = totals?.items ?? 0;
  if (noCal) return { kind: 'meals', value: meals, unit: meals === 1 ? 'meal logged' : 'meals logged' };
  if (target > 0 && left != null) return { kind: left >= 0 ? 'left' : 'above', value: Math.abs(Math.round(left)), unit: left >= 0 ? 'kcal left' : 'kcal above target' };
  return { kind: 'logged', value: Math.round(totals?.kcal || 0), unit: 'kcal logged' };
}
/** Protein, carbs and fat logged today, in grams, from the same day totals as the classic screen. */
export function macroRows(totals = null) {
  if (!totals) return [];
  return [['Protein', totals.protein], ['Carbs', totals.carbs], ['Fat', totals.fat]].map(([label, g]) => ({ label, g: Number.isFinite(+g) ? Math.round(+g) : null }));
}

function fmtN(n) { return Math.round(+n).toLocaleString('en-GB'); }
