// How Home words its one primary card (QK client-journey brief §2 steps 4 and 7, "Home examples to implement as
// fixtures", 19 Dec 2026). Pure. The DECISION (which action, and whether it may be offered) stays with the existing
// selectors: js/today.js nextStep, js/todaycard.js pick, js/homeplan.js primaryCard and js/quickstart.js card. This
// file only turns that decision into the short line and button the brief asks for, from facts the client can check:
//   • a workout in progress          "Continue set 3 of 4" · Resume        (sets logged today / sets planned)
//   • an accepted rest day           "Rest today. Your next session is Friday." · Undo   (Friday only from the plan)
//   • today's plan done              "Your plan for today is complete." · View progress (the verified count stays as
//                                    the one win, js/todaycard.js doneLine)
//   • a quick-start choice           "10-minute strength session" · Start · Change, "5 minutes of calm" · Start
// A hold, rehab or anything else keeps the selector's own reviewed wording unchanged.

/** Today card. c = todaycard.pick(); kind = the step kind; facts = { inProgress: {done,total}|null,
 *  rest: { accepted: true, next: 'Friday'|null }|null }. Returns { line, cta, act, win } (act as todaycard, plus 'undo-rest'). */
export function todayView(c = {}, kind = '', facts = {}) {
  const k = String(kind || ''), ip = facts.inProgress;
  if (k === 'hold' || k.startsWith('rehab')) return { line: c.line, cta: c.cta, act: c.act, win: null };
  if (k === 'continue' && ip && +ip.total > 0 && +ip.done >= 0) {
    const next = Math.min(+ip.done + 1, +ip.total);
    return { line: `Continue set ${next} of ${+ip.total}`, cta: 'Resume', act: 'start', win: null };
  }
  // The client's own accepted rest day (js/plan-change.js) is shown as rest whatever the day's plan said; only a hold,
  // rehab or a workout already in progress (above) keep their own wording.
  if (facts.rest?.accepted && k !== 'continue') {
    return { line: `Rest today.${facts.rest.next ? ` Your next session is ${facts.rest.next}.` : ''}`, cta: 'Undo', act: 'undo-rest', win: null };
  }
  if (c.eyebrow === 'Session stopped') return { line: c.line, cta: c.cta, act: c.act, win: null }; // rest, not "complete" (29 Dec 2026)
  if (c.act === 'week') {
    return { line: 'Your plan for today is complete.', cta: 'View progress', act: 'week', win: c.done || null };
  }
  return { line: c.line, cta: c.cta, act: c.act, win: c.done || null };
}

/** Quick-start card. q = quickstart.card(); choice = { intent, mins }. Returns { line } (everything else as q). */
export function quickLine(q = {}, choice = {}) {
  if (!choice?.intent || q.eyebrow === 'Rest day') return q.line;
  const m = +q.minutes || +choice.mins || 0;
  if (choice.intent === 'quiet' && m) return `${m} minutes of calm`;
  if (choice.intent === 'move' && m) return `${m}-minute walk or stretch`;
  // Strength: only when the session fits the minutes chosen. When it does not, the honest "won't fit" line stays
  // (js/quickstart.js keeps the warm-up and main lifts, so a session is never cut below its safe length).
  if (choice.intent === 'strength' && choice.mins && !/won't fit/.test(q.line || '')) return `${choice.mins}-minute strength session`;
  return q.line;
}

/** Training's card on a rest day (QK, 1 Jan 2027: simple, "just write rest day"). One heading, one line: the next workout and
 *  its day, or, after a low check-in, the reason, which used to be replaced by the next workout. Starting stays open: a
 *  rest day never blocks a workout. Safety holds are not rest steps and never come here. */
export function restCard(step = {}, { name = '', day = null } = {}) {
  return { ...step, kind: 'restTrain', title: step.recover ? 'Rest day' : step.title || 'Rest day', cta: 'Train anyway', secondary: 'Calm now',
    sub: step.recover ? 'Your check-in says rest today.' : name ? `Next: ${name}${day ? `, ${day}` : ''}.` : '' };
}

/** "Your next session is <day>": only a weekday the client's own plan lists, after today, within a week. */
export function nextPlannedDay(days = [], weekday = 0, name = d => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d]) {
  const set = new Set((days || []).filter(d => Number.isInteger(d) && d >= 0 && d <= 6));
  for (let i = 1; i <= 7; i++) { const d = (weekday + i) % 7; if (set.has(d)) return i === 1 ? 'tomorrow' : name(d); }
  return null;
}
