// Home around one decision (UX & retention brief P0 §2, 16 Dec 2026). Pure; js/app.js and js/ux-fold.js apply it;
// tests/homeplan.test.mjs and tests/home-first-screen.cjs check it.
//
// Before: two primary cards could show at once (the quick-start card #qkToday and the Today card #todayCard, each with
// its own Start button), the first-day tour sat above both, and #laterQ and #weekMoment were not in the fold's list, so
// on some days a tour, a question and a weekly report all stacked above or around the one thing to do.
// Now one card is primary, chosen in this order (brief): a safety hold, then work in progress, then the agreed action
// or rest, then optional suggestions. Exactly one compact secondary update sits under the score card; the rest wait in
// "More for today", where nothing is lost.

/** Which of the two "what now" cards leads. f = { qkShown, kind, recovery, restricted } (kind: today.js step kind;
 *  recovery and restricted: js/homecontext.js homeContext flags for today; easyMove: today's quick-start choice is an easy
 *  walk or stretch, which starts no workout; painHeld: a warning sign was already reported). */
export function primaryCard({ qkShown = false, kind = '', recovery = false, restricted = false, easyMove = false, painHeld = false } = {}) {
  const k = String(kind || '');
  // The open safety questions come before a workout (every workout start asks them). An easy walk someone just chose is
  // not one: it keeps its card, which already says to go easy on the sore area. Never after a warning sign.
  if (k === 'pain-check' && easyMove && !painHeld && qkShown && !recovery && !restricted) return 'qkToday';
  // Safety, a workout in progress and rehab always beat the quick-start choice: they say what to do (or not do) now.
  if (k === 'hold' || k === 'continue' || k === 'pain-check' || k === 'add-gym' || k.startsWith('rehab')) return 'todayCard';
  // 19 Dec 2026 (QK final brief §4): a recovery day (a check-in that says recover, a chosen rest day) or an activity
  // restriction (js/activity-gate.js) also beats it. Before, the quick-start card led and, knowing only about a hold,
  // offered "Strength … Start workout" on a recovery day (tests/home-order.test.mjs 5a–5b, tests/home-final-ui.cjs).
  if (recovery || restricted) return 'todayCard';
  return qkShown ? 'qkToday' : 'todayCard';
}

// Secondary updates, most important first, in QK's order (2026-12-04: scores, then how you feel, lead Home). The
// score card is not here: it always shows under the primary card (brief: the visible score and daily progress).
// Low-mood care, the tour and the Cycle card are never folded (js/ux-fold.js ALWAYS). QK's "one question a day"
// (#laterQ, 13 Dec 2026) is not folded either: it sits under the action, not above it (owner decision O7).
export const SECONDARY = Object.freeze([
  'readyCard',   // how do you feel today
  'moodHome',    // evening mood check-in
  'chatCard',    // QK's check-in ("How's the hip today?")
  'bpHome',      // new blood results to confirm
  'homeWeigh',   // weigh-in day
  'homeFood', 'weekMoment', 'ramadanHome', 'healthNudge', 'habitsCard', 'assignCard', 'worryDue',
  'bloodDue', 'recoverCard', 'memCard', 'backupNudge', 'wlHome', 'lifeCards',
]);
export const HOME_ORDER = Object.freeze(['scoreCard', ...SECONDARY]);
/** The order for this hour (17 Dec 2026). From 18:00 to 04:00 the evening mood check-in comes before the morning
 *  "How do you feel today?", so the one secondary slot holds the question that fits the time. Before, the morning
 *  card always won and the evening check-in was folded away every evening (tests/mood-ui.cjs failed). */
export function homeOrder(hour = new Date().getHours()) {
  if (!(hour >= 18 || hour < 4)) return HOME_ORDER.slice();
  const rest = HOME_ORDER.filter(id => id !== 'moodHome');
  rest.splice(rest.indexOf('readyCard'), 0, 'moodHome');
  return rest;
}
/** The secondary cards allowed on the first screen, given which ones have something to show. At most `keep`. */
export function secondaryShown(visible = [], keep = 1) {
  return SECONDARY.filter(id => visible.includes(id)).slice(0, keep);
}

/** The order of the cards waiting for Home's ONE extra place (js/ux-fold.js). list: [{ id, warn, early }], already in Home's order.
 *  2 Jan 2027: on a day the early illness offer shows, it is first in line, so it never waits behind "Show another"; help and
 *  warnings still come before it. On every other day the order is left exactly as it was. */
export function extraOrder(list = []) {
  if (!list.some(c => c.early)) return [...list];
  return [...list.filter(c => c.warn && !c.early), ...list.filter(c => c.early), ...list.filter(c => !c.warn && !c.early)];
}

/** One short reason for the Today card's action (brief: "one next action with time and reason"). */
// 19 Dec 2026 (journey brief check 05): the reason now reads the same facts as the choice (eyebrow, hour, meals logged),
// so a calm focus is never explained as "It is late" in the afternoon, and food after a logged meal never says
// "Nothing is logged yet today". Without those facts the old wording is kept.
export function reasonFor(act, kind = '', { optional = false, sub = '', eyebrow = '', recover = false, hour, mealsToday } = {}) {
  const k = String(kind || '');
  if (act === 'calm' && k === 'calm') {
    if (recover) return 'Your check-in says recover today.';
    const night = Number.isFinite(hour) && (hour >= 21 || hour < 4);
    if (eyebrow === 'Done for today') return Number.isFinite(hour) && !night ? 'Today\'s session is done. Time to wind down.' /* 23 Dec 2026: was an uncited claim ("helps recovery"), audit section 5 */ : 'It is late, and sleep comes next.';
    if (night) return 'It is late, and sleep comes next.'; // the card chose calm for the hour (js/todaycard.js)
    return 'Calm is your focus today.';
  }
  if (act === 'food' && Number.isFinite(mealsToday) && mealsToday > 0) return 'Add each meal when you eat, and today\'s totals stay right.';
  // 20 Dec 2026 (journey integration, found by the 100,000-scenario suite): "Nothing is logged yet today" is a claim about the
  // diary, so it is made only when the meal count is known to be zero; with no count the reason says what to do instead.
  if (act === 'food' && mealsToday !== 0) return 'Add each meal when you eat it.';
  if (eyebrow === 'Session stopped' && act === 'week') return '';
  if (k === 'hold') return sub || 'A health hold is on today, so training waits.';
  if (k === 'continue') return 'You started it and it is not finished yet.';
  if (k === 'pain-check') return sub || 'You said something hurts, so this comes before training.';
  if (k === 'add-gym') return 'Your rehab programme has ended.';
  if (k.startsWith('rehab')) return 'Rehab comes before gym training.';
  if (act === 'start' && (k === 'restTrain' || k === 'rest')) return 'Your plan has rest today.'; // 23 Dec 2026 (ease): the card's own line already says rest is part of the plan; said once now. // 23 Dec 2026: was an uncited claim (audit section 5)
  if (act === 'start') return optional ? 'Not one of your training days, so only if you feel like it.' : 'It is on your plan for today.';
  return {
    feel: 'Your answer adjusts today\'s plan.',
    calm: 'It is late, and sleep comes next.',
    weigh: 'It is your check-in day.',
    food: 'Nothing is logged yet today.',
    week: 'Today\'s session is done.',
    rehab: 'Rehab comes before gym training.',
  }[act] || '';
}

/*
 * Where the app goes once set-up is finished: ONE destination (19 Dec 2026, journey brief, additional paths). Before,
 * up to four delayed screen changes were queued at once (Cycle at 400 ms, then Sport, Rehab or Posture at 600 ms), so
 * the last timer won and could replace a screen the person had already tapped into. Order [J]: an injury's symptom
 * check first (safety), then what the person explicitly chose during set-up (look at Cycle, or Sleep), then the sport
 * set-up their goal needs, then the posture check they asked for, else their home screen (Cycle route or Home).
 */
export function afterSetup({ route = '', area = '', injuryArea = '', athleteGoal = false, hasAthlete = false, planDeferred = false, cycleNext = null, postureNext = false } = {}) {
  if (area === 'rehab' && injuryArea) return { tab: 'rehab', open: 'rehab', area: injuryArea };
  if (cycleNext === 'explore') return { tab: route === 'cycle' ? 'cycle' : 'today', open: 'cycle-explore' };
  if (cycleNext === 'sleep') return { tab: 'brain', open: 'brain' };
  if (athleteGoal && !hasAthlete && !planDeferred) return { tab: 'train', open: 'athlete' };
  if (postureNext && route !== 'cycle') return { tab: 'scan', open: 'scan' };
  return { tab: route === 'cycle' ? 'cycle' : 'today', open: null };
}
