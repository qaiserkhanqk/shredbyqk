// Quick start (QK intelligence brief, 12 Dec 2026, section 01): the first screen asks "What would you like help with
// today?" and the first choice changes the plan straight away. No survey, account, wearable, report or network first.
// Pure logic, tested in tests/quickstart.test.mjs; js/quickstart-ui.js draws it.
//
// What the person says is used in three different ways, kept apart:
//   • the current request ("20 minutes", "a quiet break") changes today only and expires at midnight;
//   • a stated preference is saved only if they switched "Remember my choices on this phone" on;
//   • nothing here is a prediction: no history is invented, nothing is inferred from a silent launch.
import { raceBlocked } from './race-gate.js'; // 29 Dec 2026: no new race plan in pregnancy, by any route
export const INTENTS = Object.freeze({
  strength: { label: 'Strength', line: 'Strength' },
  quiet: { label: 'A quiet break', line: 'A quiet break' },
  move: { label: 'A walk or easy movement', line: 'Easy movement' },
});
export const MINUTES = Object.freeze([5, 10, 20, 30]);
const WORDS = { five: 5, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty five': 45, sixty: 60, an: 60,
  paanch: 5, panch: 5, das: 10, pandrah: 15, bees: 20, tees: 30, chalees: 40 }; // Roman Urdu numbers people type
const URDU_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** Read a typed or spoken sentence (English, Roman Urdu, Urdu digits). Returns only what it found; nothing is guessed.
 *  { mins, scope:'today'|null, beforeWork, intent } — every field may be null. The words themselves are not kept. */
export function parse(text = '') {
  const t = String(text).replace(/[۰-۹]/g, d => URDU_DIGITS.indexOf(d)).toLowerCase().replace(/\s+/g, ' ').trim();
  const out = { mins: null, scope: null, beforeWork: false, intent: null, pain: false };
  if (!t) return out;
  const unit = '(?:min(?:ute|utes|s|at|ut)?\\b|منٹ)'; // \b does not work after Urdu letters
  // "Usually 45 minutes, today only 10": the number in the today-clause wins and stays a one-off (master brief, 13 Dec).
  const all = [...t.matchAll(new RegExp(`(\\d{1,3})\\s*-?\\s*${unit}`, 'g'))];
  const todayAt = Math.max(...['today', 'aaj', 'آج', 'only', 'sirf', 'bas', 'just'].map(w => t.lastIndexOf(w)));
  let m = all.length > 1 && todayAt >= 0 ? (all.find(x => x.index > todayAt) || all.at(-1)) : all[0] || null;
  if (!m) { for (const [w, n] of Object.entries(WORDS)) if (new RegExp(`\\b${w}\\s+${unit}`).test(t)) { m = [w, n]; break; } }
  if (!m && /\b(?:half an hour|aadha ghanta|adha ghanta)\b/.test(t)) m = ['', 30];
  if (!m && /\ban hour\b|\bek ghanta\b/.test(t)) m = ['', 60];
  if (m) { const n = +m[1] || WORDS[m[1]] || m[1]; if (n >= 3 && n <= 180) out.mins = +n; }
  if (out.mins && /\b(today|aaj|only|sirf|bas|just)\b/.test(t)) out.scope = 'today';
  if (out.mins) out.scope ||= 'today'; // a time given in passing is about today unless they say "usually"
  const todayClause = all.length > 1 && todayAt >= 0;
  if (/\busually\b|\bevery (?:day|weekday)\b|\bhamesha\b/.test(t) && !todayClause) out.scope = 'standing';
  out.beforeWork = /before (?:work|a meeting|my meeting|office|my shift|class)|kaam se pehle|office se pehle|duty se pehle/.test(t);
  // Pain is never started past: the screen stops and offers the gentle choices instead of committing (master brief).
  out.pain = /\b(pain\w*|hurts?|hurting|injur\w*|dard|sore|ache|aching)\b|درد/.test(t);
  // "No gym", "gym nahi", "without weights": the negated word is not what they want.
  const u = t.replace(/\b(?:no|not|without|skip(?:ping)?|can'?t go to(?: the)?|not going to(?: the)?)\s+(?:the\s+)?(?:gym|weights?|workout|lifting|training|warzish)\b/g, ' ')
    .replace(/\b(?:gym|weights?|workout|warzish)\s+(?:nahi|nahin|nai|na|nhi)\b/g, ' ');
  const walk = /\b(walk(?!\w*\s+to\b)\w*|stretch\w*|mobility|move|chal\w*|chahal\s*qadmi|sair)\b|چہل قدمی|واک|سیر/.test(u);
  if (/\b(strength|weights?|gym|workout|lift\w*|train(?:ing)?|warzish|exercise)\b|ورزش/.test(u) && !walk) out.intent = 'strength';
  else if (walk) out.intent = 'move';
  else if (/\b(quiet|calm|breath\w*|stress|relax|sukoon|break)\b|سکون/.test(u)) out.intent = 'quiet';
  else if (/\b(strength|weights?|gym|workout|lift\w*|train(?:ing)?|warzish|exercise)\b/.test(u)) out.intent = 'strength';
  return out;
}

/** The Home card for today's choice. choice = { intent, mins, prev }; ctx = { hold, session: {name, minutes} | null }.
 *  Returns { eyebrow, line, why, start, change:boolean, undo:boolean, ask:boolean }. */
export function card(choice, ctx = {}) {
  if (ctx.hold) return { eyebrow: 'Recovery day', line: 'Rest today. A walk or gentle mobility is plenty.', why: 'A health hold is on today, so no workout is offered, whatever was chosen.', start: 'calm', change: false, undo: false, ask: false };
  if (!choice?.intent) return { eyebrow: 'Today', line: 'What would you like help with today?', why: '', start: null, change: false, undo: false, ask: true };
  const said = choice.mins ? `you said you have ${choice.mins} minutes` : '';
  if (choice.intent === 'quiet') {
    const m = Math.min(choice.mins || 5, 10);
    // minutes: the session's own length, passed to the breathing timer (17 Dec 2026), never saved as the default.
    return { eyebrow: 'Today', line: `A quiet break: ${m} minutes of slow breathing.`, why: `Because you asked for a quiet break${said ? ` and ${said}` : ''}.`, start: 'calm', minutes: m, change: false, undo: !!choice.prev, ask: false };
  }
  if (choice.intent === 'move') {
    const m = choice.mins || 10;
    return { eyebrow: 'Today', line: `Easy movement: a ${m}-minute walk or stretch.`, why: `Because you asked for easy movement${said ? ` and ${said}` : ''}.`, start: 'walk', minutes: m, change: true, undo: !!choice.prev, ask: false };
  }
  const s = ctx.session;
  // Nothing eligible fits: say so and offer what does, rather than cutting the warm-up or the main lifts to hit the number.
  if (choice.mins && s?.minutes && s.minutes > choice.mins) return {
    eyebrow: 'Today', line: `Strength: the shortest safe version today is about ${s.minutes} min, so it won't fit ${choice.mins} minutes.`,
    why: `Because you said you have ${choice.mins} minutes. The warm-up and main lifts are kept, so this workout can't go below about ${s.minutes} min. Pick a longer time, or do a ${choice.mins}-minute walk or stretch instead.`,
    start: 'workout', change: true, undo: !!choice.prev, ask: false, alt: 'move' };
  const line = choice.mins
    ? `Strength, ${choice.mins} minutes${s?.name ? `: ${s.name}` : ''}${s?.minutes ? `, about ${s.minutes} min` : ''}.`
    : `Strength${s?.name ? `: ${s.name}` : ''}${s?.minutes ? `, about ${s.minutes} min` : ''}.`;
  const why = choice.mins ? `Because ${said}. The main lifts stay; extras are trimmed or paired.` : 'Because you chose strength. Pick a time to fit it to your morning.';
  return { eyebrow: 'Today', line, why, start: s ? 'workout' : null, change: true, undo: !!choice.prev, ask: false };
}

/** What is kept after the first choice. Only with "remember" on; one stated example, never the typed words. */
export function observation(choice, remember, now = Date.now()) {
  if (!remember || !choice?.intent) return null;
  return { at: now, intent: choice.intent, mins: choice.mins || null, kind: 'stated', scope: choice.scope === 'standing' ? 'standing' : 'today', beforeWork: !!choice.beforeWork };
}

/** Days for a quick-start strength plan: today first, then spread out (n days a week). */
export function daysFrom(today, n = 3) { const gap = Math.max(1, Math.floor(7 / n)); return Array.from({ length: n }, (_, i) => (today + i * gap) % 7); }

/* ---------- Strength shortcut: a temporary session, not a plan (UX & retention brief, onboarding, 16 Dec 2026) ----------
 * At baseline the shortcut wrote a programme, training days and a weekly goal before the person had agreed to any
 * plan, so an unaccepted schedule could later count as missed sessions. Now today gets a session; the programme is
 * marked temp with what it replaced; it ends on reopening with Remember off or on the next day (never during a live
 * workout); keeping it as a weekly plan is its own explicit step (acceptTemp). Completed sessions are never touched. */
/** S: app state. o = { id, nd (days a week), today (Date#toDateString), days (weekdays, today first) }. */
export function tempStrength(S, { id, nd, today, days = [] } = {}) {
  if (S.program || !id || raceBlocked(S, 'program', id)) return false; // an existing programme is never replaced
  S.plan ||= {}; S.profile ||= {};
  S.program = { id, start: Date.now(), blockStart: Date.now(), block: 1, log: [], ...(nd ? { days: nd } : {}),
    temp: { day: today, via: 'quickstart', days: days.slice(), prev: { days: (S.plan.days || []).slice(), goal: S.profile.weeklyGoal ?? null } } };
  S.plan.days = days.slice(); // today is a training day for today's session only; restored when it ends
  return true;
}
/** End a temporary programme when it no longer applies. Returns true if something changed. */
export function expireTemp(S, { today, remember = false, live = false } = {}) {
  const t = S.program?.temp; if (!t || live) return false;
  if (remember && t.day === today) return false;
  // Put the old days back only if nobody edited them since (17 Dec 2026, brief §4: never overwrite a later edit).
  S.plan ||= {}; if (JSON.stringify(S.plan.days || []) === JSON.stringify(t.days || [])) S.plan.days = (t.prev?.days || []).slice();
  if (t.prev && t.prev.goal != null) (S.profile ||= {}).weeklyGoal = t.prev.goal;
  S.program = null;
  return true;
}
/** The person chose "Keep this as my weekly plan". Idempotent (double taps, retries). */
export function acceptTemp(S, now = Date.now()) {
  const t = S.program?.temp; if (!t) return false;
  S.profile ||= {}; S.profile.weeklyGoal = (S.plan?.days || t.days || []).length || S.program.days || null;
  S.profile.planAcceptedAt ??= now;
  delete S.program.temp;
  return true;
}

/* ---------- Easy movement: the activity itself (owner's brief, 17 Dec 2026) ----------
 * Before, "Easy movement" only opened the Training tab: the minutes chosen and any limitation were lost on the way.
 * Now the chosen minutes and the person's restrictions travel to a timed walk or stretch. Step counting is optional:
 * when the phone's sensors are declined or not there, the timer is the manual way to do it. A timer stopped before its
 * end records nothing, so it can never earn a win. */
const listWords = xs => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
/** choice: today's quick-start choice. o = { hold, limitation (area label), pain (labels), sensors: 'none'|'ask'|'granted'|'declined' }. */
export function moveSession(choice, { hold = false, limitation = null, pain = [], sensors = 'none' } = {}) {
  const minutes = Number.isFinite(choice?.mins) && choice.mins >= 3 && choice.mins <= 60 ? Math.round(choice.mins) : 10;
  const limits = [...new Set([limitation, ...(pain || [])].filter(Boolean).map(x => String(x).toLowerCase()))];
  const notes = [];
  if (hold) notes.push('A health hold is on today, so keep it gentle: an easy walk or slow stretches.');
  if (limits.length) notes.push(`Go easy on your ${listWords(limits)}: flat ground, short steps, a pace you can talk at. Stop if it hurts more.`);
  const sensorLine = sensors === 'granted' ? 'Steps are counted by your phone. The timer runs as well.'
    : sensors === 'declined' ? 'Step counting is off, so the timer counts your minutes instead.'
    : sensors === 'ask' ? 'You can let your phone count your steps, or just use the timer.'
    : 'The timer counts your minutes.';
  return { minutes, seconds: minutes * 60, limits, notes, sensors, counting: sensors === 'granted' ? 'steps' : 'timer', sensorLine, title: `Easy movement: ${minutes} minutes` };
}
/** The record of a finished easy-movement timer, or null when it was stopped before the end (nothing is counted). */
export function moveRecord(session, { startedAt, endedAt } = {}) {
  if (!session || !(startedAt > 0) || !(endedAt >= startedAt)) return null;
  if (endedAt - startedAt < session.seconds * 1000 - 1000) return null; // stopped early: no record, no win
  return { at: startedAt, minutes: session.minutes, kind: 'easy', via: 'quickstart', counting: session.counting, ...(session.limits.length ? { limits: session.limits.slice() } : {}) };
}
