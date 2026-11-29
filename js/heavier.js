// Clients carrying a lot of extra weight (BMI 30 and over). They are at more health risk and have the most to gain,
// but the plan has to be one they can keep: joints first, hunger listened to, and breaks planned into a long diet.
// What changes for them (product owner, 2026-11-29: "they need to lose fast but sustainability and their hunger
// hormones should be kept in mind"):
//   1. Training: jumping and other high-impact moves are swapped out, and month one starts with fewer sets
//      (the same reason the running plan starts gentler at BMI 30+: the joints carry more load).
//   2. A note to see their doctor before starting at BMI 35+, or at 30+ with medication or a health condition.
//   3. A weekly hunger question (asked of everyone who is losing weight). Two hungry weeks in a row: the app offers
//      100 kcal more a day. It never offers less food because someone is not hungry.
//   4. After 12 weeks of dieting, a planned 2-week break at maintenance is offered.
// The pace limits themselves (1.0% of body weight a week, never over 1.5 kg) live in js/goalweight.js.
// PROVISIONAL until the doctor reviews it: the BMI lines (30 / 35), the 12-week and 2-week numbers and the 100 kcal
// step are sensible defaults, not figures taken from a guideline. Diet-break trials disagree on whether a break
// speeds up fat loss, so the app only says it makes a long diet easier to keep.
// Pure; tested by tests/heavier.test.mjs.
const DAY = 864e5;
export const bmiOf = p => { const h = +p?.heightCm / 100, w = +p?.weightKg; return h > 0 && w > 0 ? w / (h * h) : null; };
/** null | 'higher' (30 to 34.9) | 'high' (35 to 39.9) | 'veryHigh' (40+) */
export function tier(p) { const b = bmiOf(p); return b == null || b < 30 ? null : b < 35 ? 'higher' : b < 40 ? 'high' : 'veryHigh'; }

/* ---------- 1. Training that is kind to the joints ---------- */
const IMPACT = /\b(jump|jumps|jumping|bound|bounds|bounding|burpee|burpees|hop|hops|hopping|skater|skaters|sprint|sprints|tuck|plyo|depth drop|box jump)\b/i;
/** On unless they switch it off in settings (profile.lowImpact === false), or their weight comes under BMI 30. */
export const lowImpactOn = p => tier(p) != null && p?.lowImpact !== false;
export const isImpact = x => !!x && (x.kind === 'plyo' || IMPACT.test(x.name || ''));
/** The exercise ids to swap out for this client ([] when low-impact is off). */
export function impactIds(lib, p) { return lowImpactOn(p) ? Object.values(lib).filter(isImpact).map(x => x.id) : []; }
export const TRAIN_NOTE = 'Jumps and other high-impact moves are swapped for joint-friendly ones, and your first month starts with fewer sets. You can change this in Me.';

/* ---------- 2. See your doctor first ---------- */
export function doctorNote(p) {
  const t = tier(p), flags = new Set(p?.flags || []), risk = flags.has('meds') || flags.has('kidney') || flags.has('diabetes') || flags.has('heart') || flags.has('bp');
  if (!t || p?.doctorAck) return null;
  if (t === 'higher' && !risk) return null;
  return { title: 'Before you start', text: `${t === 'higher' ? 'With your medication or health condition' : 'At your current weight'}, see your doctor before you begin and show them this plan. If you take weight-loss or diabetes medicine, they decide how fast you lose and what you eat: the app's food targets may not suit you.`, ack: 'I have spoken to my doctor', later: 'I will' };
}

/* ---------- 3. Hunger ---------- */
export const HUNGER = Object.freeze({ ask: 'How hungry have you been this week?', choices: [{ level: 1, label: 'Not hungry' }, { level: 2, label: 'A little' }, { level: 3, label: 'Hungry before meals' }, { level: 4, label: 'Hungry most of the day' }, { level: 5, label: 'Hungry all the time' }] });
export const HUNGER_STEP = 100, HUNGER_MAX = 200; // kcal a day added back per offer, and in total
/** Ask once a week while they are losing weight. log: [{ at, level }] */
export const hungerDue = (log = [], { goal, now = Date.now() } = {}) => goal === 'lose' && !(log.length && now - log[log.length - 1].at < 7 * DAY);
/**
 * What to do with the latest answer.
 * @returns { kind: 'ease'|'tips'|'fine', text, delta?: kcal to add }  (ease only when the last two answers were 4 or 5)
 */
export function hungerAdvice(log = [], { eased = 0 } = {}) {
  const last = log[log.length - 1], prev = log[log.length - 2];
  if (!last) return null;
  if (last.level >= 4 && prev && prev.level >= 4 && last.at - prev.at <= 21 * DAY) {
    if (eased >= HUNGER_MAX) return { kind: 'tips', text: 'Still very hungry, and your food has already gone up. This is one to talk through with QK: message him from the chat.' };
    return { kind: 'ease', delta: HUNGER_STEP, text: `Two hungry weeks in a row. A plan you can keep beats a faster one you can't. Add ${HUNGER_STEP} kcal a day? You will lose a little slower.` };
  }
  if (last.level >= 4) return { kind: 'tips', text: 'That is a hard week. Three things that help most: protein at every meal, vegetables or salad first, and 7 hours of sleep. If next week is the same, I will offer more food.' };
  return { kind: 'fine', text: last.level <= 2 ? 'Good. That is the sign of a pace you can keep.' : 'Hungry before meals is normal while losing weight. Keep going.' };
}

/* ---------- 4. A planned break in a long diet ---------- */
export const BREAK_AFTER_WEEKS = 12, BREAK_WEEKS = 2, BREAK_SNOOZE_WEEKS = 4;
/** @param o { since: when this stretch of dieting began, lastBreakEnd, snoozedAt, onBreakUntil, now } */
export function breakDue({ since, lastBreakEnd = 0, snoozedAt = 0, onBreakUntil = 0, now = Date.now() } = {}) {
  if (!since || onBreakUntil > now) return null;
  const from = Math.max(since, lastBreakEnd), weeks = Math.floor((now - from) / (7 * DAY));
  if (weeks < BREAK_AFTER_WEEKS || (snoozedAt && now - snoozedAt < BREAK_SNOOZE_WEEKS * 7 * DAY)) return null;
  return { weeks, title: `${weeks} weeks of dieting`, text: `You have been eating under your needs for ${weeks} weeks. Take ${BREAK_WEEKS} weeks at maintenance? You eat more, hold your weight, then carry on. A break does not undo your progress; it makes a long diet easier to keep.`, yes: `Start a ${BREAK_WEEKS}-week break`, no: 'Not now' };
}
export const breakUntil = (now = Date.now()) => now + BREAK_WEEKS * 7 * DAY;
export const onBreak = (p, now = Date.now()) => +p?.dietBreak?.until > now;
export const breakLine = (p, now = Date.now()) => (onBreak(p, now) ? `Diet break: eating at maintenance until ${new Date(p.dietBreak.until).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}. Your weight should hold steady.` : '');
