// One morning flow (23 Dec 2026; audit 2026-12-22 finding 23: a woman on her period could meet three morning forms:
// Home's check-in, the Cycle log and the mood check-in).
// The rules, kept apart from the screen (js/morning-flow-ui.js). Nothing here stores anything: each answer is saved by
// the module that owns it, into the store it always used (S.readiness, S.moodLog, the encrypted Cycle log).
//
//   • Each thing is asked once. A row already answered today, anywhere in the app, shows as answered.
//   • The period rows appear only on a day inside a period she logged herself, and never when she hides Cycle details
//     on Home (someone may be looking at her screen).
//   • A poor answer changes nothing by itself: Home offers an easier session and she chooses (QK, 22 Dec 2026).

/** The date she tapped "Not now" on Home's extra rows: a date only, on this phone. */
export const SHOWN_KEY = 'shred_morning_flow_day';

/** x: { feel, mood, period: null | { flow, pain, painOn }, discreet } → rows in asking order: [{ id, done }]. */
export function rows(x = {}) {
  const out = [{ id: 'feel', done: !!x.feel }, { id: 'mood', done: !!x.mood }];
  if (x.period && !x.discreet) {
    out.push({ id: 'flow', done: !!x.period.flow });
    if (x.period.painOn) out.push({ id: 'pain', done: !!x.period.pain });
  }
  return out;
}
/** Ids of the rows not answered yet. */
export const left = rs => (rs || []).filter(r => !r.done).map(r => r.id);

/** After Home's one tap: do the extra rows show by themselves? Not after "Not now" today, and only when something is open.
 *  A mood she skipped today is not asked again (js/moodui.js skippedToday). */
export function autoOpen({ rows: rs, shownDay, day, moodSkipped = false } = {}) {
  if (!day || shownDay === day) return false;
  return left(rs).some(id => id !== 'feel' && !(id === 'mood' && moodSkipped));
}

/** The small link on Home once the body question is answered: what is still open, in words. '' when nothing is. */
export function moreLabel(rs, { moodSkipped = false } = {}) {
  const l = left(rs).filter(id => id !== 'feel' && !(id === 'mood' && moodSkipped));
  const mood = l.includes('mood'), period = l.includes('flow') || l.includes('pain');
  return mood && period ? 'Add today\'s mood and period' : mood ? 'Add today\'s mood' : period ? 'Add today\'s period' : '';
}
