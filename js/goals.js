import { realGames } from './alertness.js'; // a game with nothing tapped is not a tick (26 Dec 2026)
import { eatenEntries } from './fooddays.js'; // the one list of food eaten (26 Dec 2026, audit J11)
import { painAreas } from './train-guard.js';
import { returnHold, gateOf } from './motivate.js';
import { safetyHold } from './activity-gate.js';
import { rehabOn, rehabClosed } from './evidence.js';
import { localDay } from './local-day.js'; // the phone's own calendar day, not the UTC day (25 Dec 2026)
// More than one goal. A client has one MAIN goal (it picks the training programme and the food target, as before) and
// up to three things they are "also working on". Each extra goal adds one small thing to do today and says how it
// fits with the main plan. Examples the product owner asked about (2026-11-29): injured but wants to keep training
// the rest of the body; physical health and mental health together.
// Why one main goal: two programmes at once is two half-plans. The extras ride on top of the one plan.
// Pure; tested by tests/goals.test.mjs.
const DAY = 864e5, dayOf = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

export const ALSO = Object.freeze([
  { id: 'mind', label: 'A calmer mind and better sleep', title: '5 minutes of calm', sub: 'Breathing, or three good things from today.', go: 'calm' },
  { id: 'rehab', label: 'Recovering from an injury', title: 'Today\'s rehab', sub: 'Your rehab exercises, at your pain limit.', go: 'rehab' },
  { id: 'brain', label: 'Sharper focus and reactions', title: 'One brain drill', sub: 'Two minutes: reaction or memory.', go: 'brain' },
  { id: 'fitness', label: 'Heart and lungs', title: '20 minutes easy', sub: 'A brisk walk or easy run you could chat through.', go: null, tab: 'train' },
  { id: 'lose', label: 'Losing some fat', title: 'Log your meals', sub: 'Three meals logged keeps your food on track.', go: null, tab: 'food' },
  { id: 'mobility', label: 'Moving more freely', title: '10 minutes of mobility', sub: 'A short stretch or Pilates session.', go: null, tab: 'train' },
  // Any client can reach the Performance lab (QK, 2026-12-06): picking this shows the sport tools on Training.
  { id: 'sport', label: 'Train for a sport', title: 'Performance lab', sub: 'One test or one sport session: speed, power, agility.', go: 'combine' },
]);
export const MAX_ALSO = 3;
const BY = Object.fromEntries(ALSO.map(a => [a.id, a]));

/** Clean a list of extra goals: known ids only, no repeats, not the same as the main goal, at most three. */
export function clean(also = [], main = '') {
  const same = { lose: ['lose'], recomp: ['lose'] }[main] || [];
  return [...new Set(also)].filter(id => BY[id] && !same.includes(id)).slice(0, MAX_ALSO);
}
export const toggle = (also = [], id, main = '') => clean(also.includes(id) ? also.filter(x => x !== id) : [...also, id], main);

/** Is this extra goal's small task done today? */
function doneToday(id, S, now) {
  const today = dayOf(now), on = list => (list || []).some(x => x && x.at && dayOf(x.at) === today);
  if (id === 'mind') return on((S.calm || []).filter(c => !c?.aborted)) || /* a stopped timer is not a tick (17 Dec 2026) */ (S.reflect?.gratitude || []).some(g => g.day === localDay(now) || (g.at && dayOf(g.at) === today));
  if (id === 'rehab') return rehabOn(S, localDay(now), { now }) === 'completed'; // 29 Dec 2026: it read two lists no programme has, so it never ticked
  if (id === 'brain') return on(realGames(S.brain?.games)) || on(S.brain?.drills);
  if (id === 'fitness') return on(S.classes) || on(S.run?.log) || on((S.runs || []).filter(r => !r?.internal)) || on((S.sessions || []).filter(x => !x.demo));
  if (id === 'lose') return eatenEntries(S.food?.log, now).filter(x => dayOf(x.at) === today).length >= 3;
  if (id === 'sport') { const c = S.combine || {}; return Object.values(c.history || {}).some(h => on(h)) || Object.values(c.results || {}).some(r => r && r.at && dayOf(r.at) === today) || (!!S.program?.id?.startsWith?.('ath-') && on(S.program.log)); }
  if (id === 'mobility') return (S.classes || []).some(x => x.at && dayOf(x.at) === today && /pilates|mobility|stretch|yoga/i.test(`${x.name} ${x.routine}`));
  return false;
}

/** How each extra goal fits with the main one: one honest line each (never a promise). */
export function fit(main, id, profile = {}, S = null) {
  // 23 Dec 2026: also true for the sign-up limit and an active rehab programme (js/train-guard.js painAreas), so the line below is kept.
  const pain = painAreas({ ...(S || {}), profile }).length;
  if (id === 'rehab') return pain ? 'Training carries on around the sore area: exercises that load it are swapped out, and the rest of your body still trains.' : 'Tell the app where it hurts (Me → sore areas) and your workouts will avoid it while the rest of you trains.';
  if (id === 'mind') return 'Short and daily works better than long and rare. It also helps recovery between sessions.';
  if (id === 'lose' && ['muscle', 'mass', 'strength', 'powerbuild', 'powerlifting'].includes(main)) return 'Losing fat and gaining at the same time pull in opposite directions. Expect strength to hold rather than climb while you lose.';
  if (id === 'fitness' && ['strength', 'powerlifting', 'mass'].includes(main)) return 'Keep it easy and away from heavy leg days, so it adds fitness without costing strength.';
  if (id === 'brain') return 'Best done fresh: before training or in the morning.';
  if (id === 'sport') return 'The sport tools now sit on Training: the Athlete Combine tests you, and "Train for your sport" builds a programme for your position. Your main plan stays as it is until you start one.';
  if (id === 'mobility') return 'Do it on rest days or after training, not before heavy lifts.';
  return '';
}

/**
 * Today's extras.
 * @returns { also: [{ id, label }], today: [{ id, title, sub, go, tab, done, fit }], left: number not yet done }
 */
// "No games before work" (QK intelligence brief, area 06): a standing instruction that applies at once. Only the
// suggestion waits until work starts; games stay one tap away on Mind whenever the person wants them.
export const workStart = S => (/^\d{1,2}:\d{2}$/.test(S?.profile?.workStart || '') ? S.profile.workStart : '09:00');
export function beforeWork(S = {}, now = Date.now()) {
  const d = new Date(now), days = S.profile?.workDays || [1, 2, 3, 4, 5];
  const [h, m] = workStart(S).split(':').map(Number);
  return days.includes(d.getDay()) && d.getHours() * 60 + d.getMinutes() < h * 60 + m;
}
// 28 Dec 2026: the extras that are exercise are not listed while nothing may invite them to train (js/motivate.js returnHold);
// rehab waits only for a safety hold. What is already done today stays ticked, and the choice of goals is kept.
const MOVES = ['fitness', 'mobility', 'sport'];
function waits(S, now) {
  const gate = gateOf(S, now), stop = safetyHold(gate), off = !!returnHold(S, now, { gate });
  return id => (off && MOVES.includes(id)) || (!!stop && id === 'rehab');
}
export function plan(profile = {}, S = {}, now = Date.now()) {
  const also = clean(profile.also || [], profile.goal), wait = also.some(id => id === 'rehab' || MOVES.includes(id)) ? waits(S, now) : () => false, closed = id => id === 'rehab' && !doneToday(id, S, now) && rehabClosed(S, localDay(now), { now }) /* stopped and checked in: neither ticked nor offered */, today = also.filter(id => !closed(id) && (!wait(id) || doneToday(id, S, now))).map(id => (id === 'brain' && S.prefs?.noGamesBeforeWork && beforeWork(S, now) && !doneToday(id, S, now)
    ? { id, title: BY[id].title, sub: `Not before work, as you asked. It comes back after ${workStart(S)}; games are still on Mind if you want one now.`, go: null, tab: null, done: false, deferred: true, fit: fit(profile.goal, id, profile, S) }
    : { id, title: BY[id].title, sub: BY[id].sub, go: BY[id].go, tab: BY[id].tab || null, done: doneToday(id, S, now), fit: fit(profile.goal, id, profile, S) }));
  return { also: also.map(id => ({ id, label: BY[id].label })), today, left: today.filter(t => !t.done).length };
}
/** Ask once, a few days after sign-up, whether they are working on anything else. */
export const askDue = (profile = {}, now = Date.now()) => !profile.alsoAsked && !!profile.startedAt && now - profile.startedAt >= 1 * DAY; // stays open while they pick, until they tap Done
export const ASK = 'Working on anything else as well? Pick up to three. Your main plan stays the same; each one adds a small daily step.';
