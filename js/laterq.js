// Questions that used to sit in sign-up and are now asked later, one a day, on Home (QK, 2026-12-12: "make sign-up
// extremely easy"). Sign-up keeps only what the first plan needs; each of these has a safe default until it is answered.
// Pure logic: which question is due today. js/app.js draws the card and saves the answer.
//   st = S.profile.laterQ = { done: { [id]: timestamp }, day: 'YYYY-MM-DD' of the last answer or "not now" }
export const QUESTIONS = Object.freeze([
  { id: 'level', title: 'What level do you play at?', why: 'Sets how hard your sport sessions start.', when: c => c.area === 'performance' && c.athlete && !c.athlete.level },
  { id: 'activity', title: 'How active is a normal day?', why: 'Sharpens your daily calories. Until then the app uses a middle estimate.', when: c => !c.profile.asked?.activity }, // complete brief: never re-ask a topic already answered (sign-up, Settings or here)
  { id: 'sleep', title: 'How well do you sleep?', why: '1 = badly, 10 = great. A starting point for your Mind plan.', when: c => !c.profile.sleepScore },
  { id: 'diet', title: 'How do you like to eat?', why: 'Sets your mix of protein, carbs and fat. Calories stay the same.', when: c => !c.profile.asked?.diet },
  { id: 'stress', title: 'How stressed do you feel most days?', why: '1 = calm, 10 = very stressed.', when: c => !c.profile.stressScore },
  { id: 'posture', title: 'Check how you stand', why: 'Two photos. The app adds a short daily routine from what it sees.', action: true, when: c => !c.postureDone },
  { id: 'style', title: 'What kind of training do you enjoy?', why: 'Adds Pilates sessions next to your strength work if you want them.', when: c => c.area === 'physical' && !c.hybrid },
  { id: 'sport', title: 'Do you play a sport regularly?', why: 'So your week leaves room for it.', when: c => c.area === 'physical' && !c.hybrid && !c.profile.playsSport },
  { id: 'bloods', title: 'Have recent blood results?', why: 'Add them and your plan takes them into account.', action: true, when: c => !c.bloodsDone },
]);

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The one question to show today, or null. At most one a day: answering or "Not now" closes the card until tomorrow. */
export function next(ctx, st = {}, today = dayKey()) {
  if (!ctx?.profile?.signedUp) return null; // only people who came through the short sign-up
  if (st.day === today) return null;
  const done = st.done || {};
  const open = QUESTIONS.filter(q => !done[q.id] && q.when(ctx)), put = st.later || {};
  return open.sort((a, b) => (put[a.id] || 0) - (put[b.id] || 0))[0] || null; // put-off questions wait behind the rest
}

/** Mark a question answered (or put off with skip=true, which asks again another day, after the others). */
export function answered(st = {}, id, { skip = false, today = dayKey(), now = Date.now() } = {}) {
  const out = { done: { ...(st.done || {}) }, later: { ...(st.later || {}) }, day: today };
  if (skip) out.later[id] = (out.later[id] || 0) + 1; else out.done[id] = now;
  if (skip && out.later[id] >= 2) out.done[id] = now; // put off twice: stop asking; it stays in Settings
  return out;
}

/** How many are still open (for the plan screen's "a question a day" line). */
export const remaining = (ctx, st = {}) => QUESTIONS.filter(q => !(st.done || {})[q.id] && q.when(ctx)).length;
