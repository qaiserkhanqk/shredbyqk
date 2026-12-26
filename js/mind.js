import { visibleTests, memberGroup } from './fitnessage.js';
// Mind check: when sleep or stress has been poor for a few days, QK asks how they're doing, and answers with
// reassurance built from their own numbers. Pure, unit tested. Research: SCIENCE.md "Mind check".
import { crisisLine } from './safety.js';
const DAY = 864e5;
const dayKey = t => new Date(t).toDateString();

/** Poor days in the last 4: morning check with sleep quality or stress 5+ on the Hooper 1–7 scale (or a "rough"
 *  one-tap answer), or the readiness question answered "slept badly". One answer per day. */
export function poorDays(S, now = Date.now()) {
  const days = new Set();
  for (const r of S.readiness || []) if (now - r.at < 4 * DAY && ((r.sleepQ ?? 0) >= 5 || (r.stress ?? 0) >= 5 || r.feel === 'rough')) days.add(dayKey(r.at));
  // The old start-sheet check-in (moved into S.readiness by js/readyone.js; S.checkinLog only on data not yet moved).
  for (const c of [...(S.readiness || []), ...(S.checkinLog || [])]) if (now - c.at < 4 * DAY && c.sleep === 'bad') days.add(dayKey(c.at));
  return days.size;
}

/** Ask when 2+ of the last 4 days were poor, at most once every 5 days, and not again for a week after "struggling"
 *  (they get the support card instead). */
export function mindDue(S, now = Date.now()) {
  const last = (S.mind || []).slice(-1)[0];
  if (last && now - last.at < 5 * DAY) return false;
  return poorDays(S, now) >= 2;
}

/** Reassurance from their own numbers: things that are going well, most convincing first. */
export function goodNews(S, now = Date.now()) {
  const out = [], real = (S.sessions || []).filter(s => !s.demo);
  const days = n => new Set(real.filter(s => now - s.at < n * DAY).map(s => dayKey(s.at))).size;
  const d14 = days(14), d30 = days(30);
  if (d14 >= 4) out.push(`You've still trained ${d14} days in the last two weeks. That consistency doesn't disappear after a few bad nights.`);
  else if (d30 >= 4) out.push(`You've trained ${d30} days this month. The work you've put in is still in your body.`);
  const hr = (S.vitals || []).filter(v => v.bpm).sort((a, b) => a.at - b.at);
  const recent = hr.filter(v => now - v.at < 7 * DAY).map(v => v.bpm), before = hr.filter(v => now - v.at >= 7 * DAY && now - v.at < 37 * DAY).map(v => v.bpm);
  if (recent.length && before.length) {
    const r = Math.min(...recent), b = Math.min(...before);
    if (r <= b + 3) out.push(`Your resting heart rate is ${Math.round(r)}, right where it usually is. Your body is coping fine.`);
  }
  const fa = visibleTests(S,now).at(-1);
  const fg = fa ? memberGroup(fa) : null;
  if (fg?.younger) out.push(`Your last fitness estimate was similar to the ${fg.group} age group. A rough patch doesn't change that.`);
  const calm = (S.calm || []).filter(c => now - c.at < 30 * DAY).length;
  if (calm) out.push(`You've done ${calm} calm session${calm > 1 ? 's' : ''} this month. You already know how to bring your stress down.`);
  if (!out.length) out.push('A few bad nights happen to everyone. Sleep and mood bounce back, especially with a routine like the one you are building.');
  return out.slice(0, 3);
}

/** What QK says back for each answer. 'struggling' always includes reaching out to a person. */
export function reply(answer, S, now = Date.now()) {
  const news = goodNews(S, now);
  if (answer === 'good') return { title: 'Glad to hear it', text: `${news[0]} Tonight: same bedtime, screens away 30 minutes before, and no tea or coffee in the 9 hours before bed.`, light: false };
  if (answer === 'low') return { title: 'Thanks for telling me', text: `${news.join(' ')} Today I've made your session a little lighter. A 10-minute calm session before bed may help you sleep too.`, light: true };
  return {
    title: "I'm really glad you told me", light: true, support: true,
    text: `${news[0]} But how you feel matters more than any number. Please talk to someone today: a friend, family, or a doctor. If you ever feel unsafe, call your local emergency number now (${crisisLine('en')}).`,
  };
}

/* ---------- Worry time and grounding (docs/research/mind-brain-2026-11-29.md §2) ----------
   Worry time (worry postponement): park a worry when it shows up, then look at all of them in one 15-minute slot
   later in the day. A meta-analysis of 7 trials found small effects on how long and how often people worry, with no
   long-term data, so the app says "may help" and nothing stronger. It is a self-help skill, not treatment.
   Grounding (5-4-3-2-1): no trial has tested the technique on its own, so the app makes no outcome claim.
   State lives in S.worry = { slot: 'HH:MM', items: [{ id, at, text, done, how, step }], lastReview } and stays on the
   phone: the cloud sync does not upload it. The screens are in js/brainui.js (openWorryTime, openGrounding). */
export const WORRY = { minutes: 15, slot: '18:00', maxItems: 40, maxLen: 240, keepDays: 30 };
const validSlot = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s || '') ? s : WORRY.slot;
export const worryBlank = () => ({ slot: WORRY.slot, items: [], lastReview: 0 });
const tidy = w => ({ ...worryBlank(), ...(w || {}), slot: validSlot(w?.slot), items: [...(w?.items || [])] });

/** Park a worry for later. Empty text is ignored; long text is cut; the oldest parked ones drop off past the cap. */
export function parkWorry(w, text, now = Date.now()) {
  const out = tidy(w), t = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, WORRY.maxLen);
  if (!t) return out;
  out.items.push({ id: `w${now}-${out.items.length}`, at: now, text: t, done: false });
  const open = out.items.filter(x => !x.done);
  if (open.length > WORRY.maxItems) { const drop = new Set(open.slice(0, open.length - WORRY.maxItems).map(x => x.id)); out.items = out.items.filter(x => !drop.has(x.id)); }
  return out;
}
export const openWorries = w => (w?.items || []).filter(x => !x.done);
export function setWorrySlot(w, slot) { return { ...tidy(w), slot: validSlot(slot) }; }
/** Today's slot as a time. */
export function slotAt(slot, now = Date.now()) {
  const [h, m] = validSlot(slot).split(':').map(Number), d = new Date(now); d.setHours(h, m, 0, 0);
  return d.getTime();
}
/** Where things stand: 'empty' (nothing parked), 'parked' (waiting for the slot), 'due' (the slot has come and they
 *  haven't looked yet today), 'done' (looked today; anything left waits for tomorrow). */
export function worryState(w, now = Date.now()) {
  const s = tidy(w), open = openWorries(s).length, at = slotAt(s.slot, now);
  const reviewedToday = !!s.lastReview && dayKey(s.lastReview) === dayKey(now);
  const phase = !open ? (reviewedToday ? 'done' : 'empty') : reviewedToday ? 'done' : now >= at ? 'due' : 'parked';
  return { slot: s.slot, open, phase, slotAt: at, reviewedToday, minutes: WORRY.minutes };
}
/** During worry time: 'step' = I can do something (keep the next step), 'letgo' = nothing to do about it today,
 *  'keep' = still on my mind, bring it back tomorrow. */
export function resolveWorry(w, id, how, step = '', now = Date.now()) {
  const out = tidy(w);
  out.items = out.items.map(x => x.id !== id ? x : how === 'keep' ? { ...x, kept: (x.kept || 0) + 1 }
    : { ...x, done: true, doneAt: now, how: how === 'step' ? 'step' : 'letgo', step: how === 'step' ? String(step || '').trim().slice(0, WORRY.maxLen) : '' });
  return out;
}
/** End of the slot: note that today's worry time happened and drop finished worries older than 30 days. */
export function finishWorryTime(w, now = Date.now()) {
  const out = tidy(w);
  out.lastReview = now;
  out.items = out.items.filter(x => !x.done || now - (x.doneAt || x.at) < WORRY.keepDays * DAY);
  return out;
}
/** Next steps written in the last 7 days, newest first. */
export const worrySteps = (w, now = Date.now()) => (w?.items || []).filter(x => x.done && x.how === 'step' && x.step && now - x.doneAt < 7 * DAY).sort((a, b) => b.doneAt - a.doneAt);

/** One-minute grounding: 5 things you see, 4 you feel, 3 you hear, 2 you smell, 1 you taste. 12 seconds each. */
export const GROUNDING = { seconds: 60, steps: [
  { n: 5, sense: 'see', text: 'Look around. Name 5 things you can see.' },
  { n: 4, sense: 'feel', text: 'Notice 4 things you can feel: your feet on the floor, your clothes, the air.' },
  { n: 3, sense: 'hear', text: 'Listen. Name 3 things you can hear.' },
  { n: 2, sense: 'smell', text: 'Name 2 things you can smell, or 2 smells you like.' },
  { n: 1, sense: 'taste', text: 'Name 1 thing you can taste, or take a sip of water.' },
] };
export const groundingStepMs = () => Math.round(GROUNDING.seconds * 1000 / GROUNDING.steps.length);
