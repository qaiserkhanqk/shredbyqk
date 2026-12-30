// "Healthy knees": a short optional plan for adults with no knee pain (29 Dec 2026). The rules; the screen is
// js/prehab-ui.js. Drafted 29 Dec 2026 and approved that day by the owner (strength and conditioning coach, NASM
// Corrective Exercise Specialist) as one decision. A registered physiotherapist has not reviewed it.
//
// Evidence, so nobody words this too strongly:
//   • Young athletes: programmes like this went with about half the ACL tears (Watson 2026, doi 10.1177/03635465251376670).
//   • Everyone else: two army trials disagree. Coppack 2011 (doi 10.1177/0363546510393269) cut new knee pain with supervised
//     work seven times a week; Brushøj 2008 (doi 10.1177/0363546508315469), 15 minutes three times a week, found no benefit.
//   • No study tested this exact set. The exercises, sets, 30 s rest and the 4-week step are judgement [J].
// So no screen may say it stops injuries. Nothing here leaves the phone and nothing here counts as a gym workout.
import { impactIds } from './heavier.js';

const DAY = 864e5;
export const PER_WEEK = 3, STEP_DAYS = 28, STEP_SESSIONS = 12, REST_SECS = 30; // [J]
const LANDING = ['jumpSquat', 'dropStick'];

// own: said differently from the library (a low step, no weights), so the library's drawing is not shown either.
const STEPS = Object.freeze([
  [['xBodyweightSquat', '2×10'], ['gluteBridge', '2×10'], ['sideLyingAbd', '2×10 each side'],
    ['stepUp', '2×8 each leg', { name: 'Step-up on a low step', guide: 'Use a low step, no weights. Whole foot on it. Push through that heel to stand up tall, then step down slowly.' }],
    ['singleLegBalance', '2×30 s each leg'], ['sidePlank', '2×20 s each side']],
  [['reverseLunge', '2×8 each leg', { name: 'Reverse lunge, no weights', guide: 'No weights. Step back, lower until your back knee nearly touches the floor, then push through the front foot to stand.' }],
    ['singleLegBridge', '2×8 each leg'], ['jumpSquat', '2×6'],
    ['dropStick', '2×5 each leg', { name: 'Step off and land on one leg', guide: 'Step off a low step. Land softly on one leg, knee over your toes, and hold for 2 seconds.' }],
    ['singleLegBalance', '2×30 s each leg'], ['sidePlank', '2×30 s each side']],
]);

/**
 * What this person's health answers leave out. guards: js/train-guard.js conditionGuards. Low bone density is added here:
 * those guards do not take jumping out for it, and the approved plan does. So is a recent birth, even once running is approved.
 */
export function limitsOf(S, guards, lib) {
  const act = guards?.active || [];
  return { avoid: [...guards.avoid(lib), ...impactIds(lib, S?.profile)], noImpact: guards.noImpact !== false || act.includes('postpartum.safer'), bone: act.includes('osteoporosis.no-flexion') };
}
/** Today's exercises, in order. Landing work only stays when every limit was read and none rules it out. */
export function rowsFor(step, { lib, avoid = [], noImpact, bone } = {}) {
  const out = new Set(avoid), land = noImpact === false && bone === false;
  return (STEPS[step] || STEPS[0]).filter(([id]) => lib[id] && !out.has(id) && (land || !LANDING.includes(id)))
    .map(([id, dose, own]) => ({ id, dose, name: own?.name || lib[id].name, guide: own?.guide || lib[id].guide, ...(own ? { variant: true } : {}) }));
}

/** 'ok' | 'pain' (the knee questions instead) | 'no' (not shown: under 18, age unknown, on a rehab programme, or careful). careful:
 * pregnant, the older unclear tick, recovering after a birth, or on such a plan. Those plans take in only their own short
 * list of moves (js/mommyplans.js), and these exercises are not on it (30 Dec 2026, joining). */
export function whoCan(S, { painAreas, careful = false }) {
  if (careful) return 'no';
  const p = S?.profile || {}, age = +p.age;
  if (p.ageBand === 'under18' || (age > 0 ? age < 18 : p.ageBand !== '18+')) return 'no';
  if (S.rehab?.active) return 'no';
  return painAreas(S).includes('knee') ? 'pain' : 'ok';
}

/* ---------- the week and the record: S.prehab ---------- */
// { step, stepAt, done: [ms], checked: ms of the last session whose next day is known, sess, paused, ended, past: [] }
const dayOf = at => new Date(at).setHours(0, 0, 0, 0);
const daysBetween = (a, b) => Math.round((dayOf(b) - dayOf(a)) / DAY); // whole days, also across a clock change
const mondayOf = at => { const d = new Date(dayOf(at)); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };
const last = p => p.done[p.done.length - 1];

export function start(now, prev = null) {
  const past = prev ? [...(prev.past || []), { from: prev.from, to: prev.paused || prev.ended || now, step: prev.step, sessions: prev.total ?? prev.done.length, hurt: !!prev.paused }] : [];
  return { step: 0, from: now, stepAt: now, done: [], checked: 0, total: 0, past };
}
export const weekCount = (p, now) => p.done.filter(at => at >= mondayOf(now) && at <= now).length;
export const active = p => !!p && !p.ended;
/** 'ready' | 'done' (today) | 'week' (three this week) | 'paused' (it hurt) | 'ended'. */
export function today(p, now) {
  if (p.paused) return 'paused';
  if (p.ended) return 'ended';
  if (p.done.length && dayOf(last(p)) === dayOf(now)) return 'done';
  return weekCount(p, now) >= PER_WEEK ? 'week' : 'ready';
}
/** why: 'knee' | 'other' (somewhere else hurt), so that help asks about the right place. */
export function pause(p, now, why = 'knee') { const { sess, ...rest } = p; return { ...rest, paused: now, why }; }
/**
 * Knee pain or a rehab programme anywhere in the app since this plan began pauses it, even when it was marked and cleared
 * without this card on screen. Returns p itself when nothing changed.
 */
export function noticed(p, S, now, { painAreas }) {
  if (!active(p)) return p;
  const f = S.profile || {}, k = f.painCheck?.Knee || {}, r = S.rehab || {};
  const times = [f.painSince?.knee, f.painCleared?.knee, k.at, k.dueAt, k.held?.at, r.active?.startedAt, ...(r.history || []).map(h => h?.endedAt)].filter(t => t > p.from && t <= now);
  if (!p.paused && !times.length && (r.active || painAreas(S).includes('knee'))) times.push(now); // known, but not when
  const at = Math.max(0, ...times);
  return at > (p.paused || 0) ? pause(p, at) : p;
}
export const canRestart = (p, now) => !!p.paused && daysBetween(p.paused, now) >= 1;
/** A session is over. One that hurt is not counted: it pauses the plan. */
export function finish(p, { now, hurt = false }) {
  if (hurt) return pause(p, now);
  const { sess, ...rest } = p;
  return p.done.length && dayOf(last(p)) === dayOf(now) ? rest : { ...rest, done: [...p.done, now], total: p.total + 1 };
}
/** Asked before the next session: how the knee has been. Also after a session left without an answer. */
export function askMorning(p, now) {
  if (p.paused || p.ended) return false;
  if (p.sess && dayOf(p.sess.startedAt) < dayOf(now)) return true;
  return p.done.length > 0 && last(p) > p.checked && dayOf(last(p)) < dayOf(now);
}
export function morning(p, hurt, now) {
  if (hurt) return pause(p, now);
  const { sess, ...rest } = p, unsaved = sess?.end === 'finished' && !p.done.some(at => dayOf(at) === dayOf(sess.startedAt)); // finished, sheet closed before the answer
  const done = unsaved ? [...p.done, sess.startedAt] : p.done;
  return { ...rest, done, total: p.total + (unsaved ? 1 : 0), checked: done.length ? done[done.length - 1] : 0 };
}
/** Four weeks and twelve sessions, each with its next day known, none that hurt [J]. The balance question decides the rest. */
export const canMoveOn = (p, now) => p.step === 0 && !p.paused && !p.ended && p.total >= STEP_SESSIONS && daysBetween(p.stepAt, now) >= STEP_DAYS && last(p) <= p.checked;
export const moveOn = p => { const { sess, ...rest } = p; return { ...rest, step: 1, stepAt: last(p) }; };
export const end = (p, now) => { const { sess, ...rest } = p; return { ...rest, ended: now }; };

// The words. [English, Urdu draft for a native speaker to check].
export const TEXT = Object.freeze({
  title: ['Healthy knees', 'صحت مند گھٹنے'],
  what: ['15 minutes, 3 times a week. Strength, balance and soft landings.', '15 منٹ، ہفتے میں 3 بار۔ طاقت، توازن اور نرمی سے اترنا۔'],
  whatEasy: ['15 minutes, 3 times a week. Strength and balance.', '15 منٹ، ہفتے میں 3 بار۔ طاقت اور توازن۔'],
  week: ['{0} of 3 this week', 'اس ہفتے 3 میں سے {0}'],
  step: ['Step {0} of 2', 'مرحلہ {0}، کل 2'],
  start: ['Start', 'شروع کریں'], cont: ['Continue', 'جاری رکھیں'], check: ['Finish', 'مکمل کریں'], again: ['Start again', 'دوبارہ شروع کریں'], end: ['End plan', 'پلان ختم کریں'],
  doneToday: ['Done for today', 'آج کا کام مکمل'], doneWeek: ['Done for this week', 'اس ہفتے کا کام مکمل'],
  paused: ['Paused because it hurt.', 'درد کی وجہ سے روکا گیا۔'], sore: ['Paused while your knee hurts.', 'جب تک آپ کے گھٹنے میں درد ہے، یہ رکا ہوا ہے۔'], help: ['Get help', 'مدد لیں'],
  limit: ['Stop if your knee hurts.', 'اگر آپ کے گھٹنے میں درد ہو تو رک جائیں۔'],
  yes: ['Yes', 'جی ہاں'], no: ['No', 'نہیں'], ok: ['OK', 'ٹھیک ہے'], keep: ['Keep it', 'جاری رہنے دیں'],
  askNow: ['Any knee trouble now?', 'کیا اس وقت گھٹنے میں کوئی تکلیف ہے؟'], askNowSub: ['Pain, swelling, locking or giving way.', 'درد، سوجن، گھٹنے کا اٹک جانا یا جواب دے جانا۔'],
  askPast: ['Ever had an ACL injury or a knee operation?', 'کیا کبھی گھٹنے کے ACL کی چوٹ یا آپریشن ہوا ہے؟'],
  askPro: ['Ask your doctor or physio first', 'پہلے اپنے ڈاکٹر یا فزیو سے پوچھیں'], agreed: ['They said yes', 'انہوں نے اجازت دی ہے'],
  askSince: ['Any knee trouble since last time?', 'کیا پچھلی بار کے بعد گھٹنے میں کوئی تکلیف ہوئی؟'],
  askEnd: ['Did your knee hurt?', 'کیا آپ کے گھٹنے میں درد ہوا؟'],
  askBalance: ['Can you balance 30 seconds on each leg?', 'کیا آپ ہر ٹانگ پر 30 سیکنڈ توازن رکھ سکتے ہیں؟'], notYet: ['Not yet', 'ابھی نہیں'],
  askStop: ['Why are you stopping?', 'آپ کیوں رک رہے ہیں؟'], stopKnee: ['My knee hurts', 'میرے گھٹنے میں درد ہے'], stopOther: ['Something else hurts', 'کہیں اور درد ہے'], stopDone: ['Just stopping', 'بس روکنا ہے'],
  askEndPlan: ['End this plan?', 'یہ پلان ختم کریں؟'],
});
