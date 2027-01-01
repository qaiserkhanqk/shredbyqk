// Home's "Today" card (QK, 2026-12-12; docs/research/ux-benchmark-2026-12-12-nutrition-home.md 3d #1, #4, #8): one
// sentence and one button that answer "what do I do now?". Pure logic; js/app.js draws it.
//   • A session to start, continue or rest from always wins, whatever the time: the button is Home's Start button.
//   • Rehab comes before gym training, as everywhere else in the app.
//   • Otherwise the card follows the clock: how you feel in the morning, the weigh-in on a check-in day, food through
//     the day, winding down at night. Nothing here counts down or scolds; a quiet day reads as a plan.
// ctx = { step: {kind, eyebrow, title, sub}, hour, feelAnswered, weighDue, mealsToday, minutes, name }
// Returns { eyebrow, line, cta, act } where act is one of:
//   'start' (Home's Start button does it) | 'rehab' | 'feel' | 'weigh' | 'food' | 'calm' | 'week'
// Completion is recognised on its own line (brief §3, 15 Dec 2026): the next action changes through the day (the morning
// question, a meal, winding down) but "today's session is done" stays visible until midnight. A hold or a workout in
// progress is never "done". ctx.trainedToday covers a session logged on a rest day.
import { reasonFor } from './homeplan.js';
const chosenCalm = s => s.eyebrow === 'For you today' || !!s.recover; // a calm focus, or a low check-in (js/today.js)
export const DONE_LINE = 'Today\'s session is done. Nice work.';
// 19 Dec 2026 (journey brief §1 check 05, §3 "Render consistently"): the card's action, button, reason and destination
// are ONE decision. pick() now returns the reason (js/homeplan.js reasonFor, given the same facts) and the destination
// (`go`), and js/app.js draws exactly that, so the reason can no longer say "Nothing is logged yet today" under a
// button chosen because a meal was logged, or "It is late" at two in the afternoon.
export const GO = Object.freeze({ paincheck: 'train', addgym: 'train', start: 'train', rehab: 'rehab', feel: 'readyCard', weigh: 'homeWeigh', food: 'food', calm: 'calm', week: 'progress', bloods: 'bloods' });
export function pick(ctx = {}) {
  const c0 = pickAction(ctx), s = ctx.step || {}, kind = String(s.kind || '');
  const c = { ...c0, go: GO[c0.act] || null, why: reasonFor(c0.act, kind, { optional: /^optional/i.test(s.eyebrow || ''), sub: kind === 'hold' ? s.sub || '' : '', recover: !!s.recover, eyebrow: s.eyebrow || '', hour: ctx.hour, mealsToday: ctx.mealsToday }) };
  const done = ['reviewDay', 'done'].includes(kind) || (kind === 'calm' && s.eyebrow === 'Done for today') || !!ctx.trainedToday;
  if (!done || ['hold', 'continue'].includes(kind) || c.act === 'week') return c;
  return { ...c, done: doneLine(ctx.week) };
}
/** After a real completion (UX & retention brief, onboarding): what counted, what remains, when next. Only from an
 *  accepted weekly plan (w.goal); with no plan, or no count, the plain line. Never invents a target. */
export function doneLine(w) {
  const n = +w?.done, g = +w?.goal;
  if (!(n >= 1) || !(g >= 1)) return DONE_LINE;
  const head = `Today's session is saved. That's ${Math.min(n, g)} of ${g} this week.`;
  if (n >= g) return `${head} Your planned sessions for the week are done.`;
  return w.next ? `${head} ${w.next} is your next planned session.` : head;
}
function pickAction(ctx = {}) {
  const s = ctx.step || {}, kind = String(s.kind || ''), hour = ctx.hour ?? 12;
  // A safety hold (illness, urgent bloods; js/today.js) beats everything, a half-finished workout included: rest or
  // calm only, never Start or Continue (ChatGPT review 02B, 2026-12-12).
  // 19 Dec 2026 (QK final brief §4): a strict medical hold (s.strict, js/today.js holdStrict) suggests no activity at
  // all, as js/today.js already says; the card used to add "A walk or gentle mobility is plenty." regardless.
  if (kind === 'hold' && s.go === 'bloods') return { eyebrow: 'Rest day', line: 'A blood result needs a doctor first.', cta: 'See my result', act: 'bloods' };
  if (kind === 'hold') return { eyebrow: 'Rest day', line: s.strict ? 'Rest today.' : 'Rest today. A walk or gentle mobility is plenty.', cta: 'Calm now', act: 'calm' };
  if (kind === 'continue') return { eyebrow: 'Today', line: 'You have a workout in progress.', cta: 'Continue workout', act: 'start' };
  if (kind === 'pain-check') return { eyebrow: s.eyebrow, line: `${s.title}.`, cta: s.cta, act: 'paincheck' };
  if (kind === 'add-gym') return { eyebrow: s.eyebrow, line: s.title, cta: s.cta, act: 'addgym' };
  // 29 Dec 2026: a rehab session the person stopped, then checked in. Rest, and never "done". A workout finished today keeps its own line.
  if (kind === 'done' && s.eyebrow === 'Session stopped' && !ctx.trainedToday) return { eyebrow: s.eyebrow, line: 'Rest today. See you tomorrow.', cta: 'See my week', act: 'week' };
  if (kind.startsWith('rehab')) return { eyebrow: 'Today', line: s.then ? `${s.title || 'Your rehab plan'}, then ${s.then}.` : `${s.title || 'Your rehab plan'}. Rehab comes first.`, cta: s.then ? 'Start' : 'Open rehab', act: 'rehab' };
  if (kind === 'workout') {
    const optional = /^optional/i.test(s.eyebrow || '');
    // An optional session (not one of their training days) gives way to the timed asks: the morning question, a
    // check-in day's weigh-in, winding down at night. Training keeps its own line on Home either way.
    if (optional) {
      if (hour < 12 && hour >= 4 && !ctx.feelAnswered) return { eyebrow: 'This morning', line: 'How do you feel today? One tap shapes today\'s plan.', cta: 'Answer', act: 'feel' };
      if (hour >= 21 || hour < 4) return { eyebrow: 'Tonight', line: 'Time to wind down. Slow breathing is here if you want it.', cta: 'Calm now', act: 'calm' };
      if (ctx.weighDue) return { eyebrow: 'Check-in day', line: 'A quick weigh-in keeps your food plan on track.', cta: 'Weigh in', act: 'weigh' };
    }
    return { eyebrow: s.eyebrow || 'Today', line: `${ctx.name || s.title || 'Your session'}${ctx.minutes ? `, about ${ctx.minutes} min${ctx.cardio ? ` + ${ctx.cardio} min cardio` : ''}` : ''}.`, cta: optional ? 'Start optional workout' : s.run ? 'Start today\'s run' : 'Start today\'s workout', act: 'start' };
  }
  if ((kind === 'restTrain' || kind === 'rest') && s.play) return { eyebrow: 'Today', line: `${s.title}.`, cta: 'Calm now', act: 'start' }; // another sport's day, or a switched plan that starts tomorrow (27 Dec 2026)
  if (kind === 'restTrain' || kind === 'rest') return { eyebrow: 'Rest day', line: 'Rest is part of the plan. A short walk or calm session is plenty.', cta: 'Calm now', act: 'start' };
  // No session to start: follow the clock.
  if (hour < 12 && hour >= 4 && !ctx.feelAnswered) return { eyebrow: 'This morning', line: 'How do you feel today? One tap shapes today\'s plan.', cta: 'Answer', act: 'feel' };
  if (hour >= 21 || hour < 4) return { eyebrow: 'Tonight', line: 'Time to wind down. Slow breathing is here if you want it.', cta: 'Calm now', act: 'calm' };
  if (ctx.weighDue) return { eyebrow: 'Check-in day', line: 'A quick weigh-in keeps your food plan on track.', cta: 'Weigh in', act: 'weigh' };
  // The step chose calm on purpose (calm is the person's focus today, or their check-in says recover): once the morning
  // question is answered and before night, that choice beats the meal prompt (journey brief check 05). The morning
  // question, the night wind-down and a check-in day's weigh-in keep their places [J]. A plain quiet day still offers food.
  if (kind === 'calm' && chosenCalm(s)) return { eyebrow: s.eyebrow, line: `${s.title || 'Five minutes of calm'}.`, cta: s.cta || 'Calm now', act: 'calm' };
  if (!ctx.mealsToday) return { eyebrow: 'Today', line: 'Nothing logged yet today. Add what you\'ve eaten.', cta: 'Log a meal', act: 'food' };
  if (kind === 'reviewDay' || kind === 'done') return { eyebrow: 'Done today', line: 'Today\'s session is done. Nice work.', cta: 'See my week', act: 'week' };
  return { eyebrow: 'Today', line: 'You\'re up to date. Log your next meal when you eat.', cta: 'Log a meal', act: 'food' };
}
