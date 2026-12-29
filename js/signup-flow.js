// One main goal, then what else is true (QK approved the flow, 27 Dec 2026). Pure: no DOM, no storage; js/app.js and
// js/flow-ui.js show it. Rule: main goal → add-ons → one week → one thing today. Add-ons change the plan, they never
// replace the goal. The plans themselves come from the engines the app already has (js/programs.js, js/hybrid.js,
// js/athletes.js): this file only decides which one, and with what.
import { raceTiming, RACES, planLength, planLevelFor, halfFirst, HALF_FIRST_LINE } from './run-adapter.js';

export { MAIN, MORE } from './signup-draft.js'; // kept in that small file: the Welcome screen draws them before the app has arrived
import { MAIN, MORE } from './signup-draft.js';
export const mainLabel = id => [...MAIN, ...MORE].find(x => x.id === id)?.label || '';
export const SPORT_PICK = Object.freeze([{ id: 'hyrox', label: 'HYROX' }, { id: 'running', label: 'Running' }, { id: 'football', label: 'Football' }, { id: 'more', label: 'More sports' }]);
export const DIVISIONS = Object.freeze([['open', 'Open'], ['pro', 'Pro'], ['doubles', 'Doubles'], ['relay', 'Relay'], ['unsure', 'Not sure']]);
export const ADDS = Object.freeze([['hurts', 'Something hurts'], ['play', 'I also play a sport'], ['fat', 'I also want to lose fat'], ['gym', 'I want more gym']]);
export const MAX_OTHER_SPORTS = 2; // [J] QK approved

const RUNS = ['hyrox', 'running'];
export const isRace = f => f.main === 'sport' && RUNS.includes(f.sport);
/** The add-ons that make sense for this goal; the others are not shown. */
export function addsFor(f) {
  if (f.main === 'well') return ADDS.filter(([k]) => k === 'hurts');
  return ADDS.filter(([k]) => k === 'hurts' || k === 'play' || (k === 'fat' && !['lose', 'recomp'].includes(f.main)) || (k === 'gym' && isRace(f)));
}
export const has = (f, k) => (f.adds || []).includes(k) && addsFor(f).some(([x]) => x === k);

/** What the choices mean in the words the rest of the app uses. dietGoal null = follow the goal. */
export function resolve(f) {
  const fat = has(f, 'fat');
  if (f.main === 'rehab' || f.rehabOnly) return { route: 'rehab', goal: null, dietGoal: null };
  if (f.main === 'well') return { route: 'wellbeing', goal: null, dietGoal: null };
  if (isRace(f)) return { route: 'hybrid', goal: 'hybrid', dietGoal: fat ? 'lose' : 'maintain' };
  if (f.main === 'sport') return { route: 'sport', goal: 'athlete', dietGoal: fat ? 'lose' : 'maintain' };
  if (f.main === 'muscle' && fat) return { route: 'physical', goal: 'recomp', dietGoal: null }; // muscle and fat loss together is body recomposition
  return { route: 'physical', goal: f.main, dietGoal: fat ? 'lose' : null };
}

/** HYROX loads follow the division and, where the person gave one, their sex; unknown takes the lighter loads. [J] */
export function divisionKey(d, gender) {
  if (d === 'doubles' || d === 'relay') return 'doubles';
  return (gender === 'man' ? 'men' : 'women') + (d === 'pro' ? 'Pro' : '');
}

/** Runs and lifts for a race week of `total` sessions. HYROX plan weeks already hold a stations session. [J] */
export function raceSplit(sport, total, moreGym) {
  const n = Math.max(3, Math.min(6, total || 4));
  if (sport === 'hyrox') { const gym = moreGym ? (n >= 5 ? 2 : 1) : n > 5 ? 1 : 0; return { run: n - gym, gym }; }
  const gym = moreGym ? Math.floor(n / 2) : n >= 4 ? 1 : 0; return { run: n - gym, gym };
}

const mon0 = d => (d + 6) % 7;
/** Every weekday (Sunday 0) another sport already takes. */
export const playDays = f => [...new Set((has(f, 'play') ? f.other || [] : []).flatMap(o => o.days || []))].sort((a, b) => a - b);

/** The combined running week (S.hybrid) for a race goal. today: local 'YYYY-MM-DD'. */
export function raceConfig(f, { total, gender = null, today, now, names = {}, level = 'prepared', gymGoal = 'general', trainingAge = null, weeklyKm = null, longest30Km = null }) {
  const asked = f.sport === 'hyrox' ? 'hyrox' : f.runGoal || 'general', half = halfFirst(asked, { weeklyKm, longest30Km }), goal = half ? 'half' : asked, { run, gym } = raceSplit(f.sport, total, has(f, 'gym')), play = playDays(f);
  const planLevel = planLevelFor(goal, { trainingAge, runs: run, weeklyKm });
  const t = raceTiming(goal, RACES.includes(goal) && !half ? f.raceDate : null, today, { planWeeks: planLength(goal, planLevel) });
  const fixed = (has(f, 'play') ? f.other || [] : []).flatMap(o => o.days.map(d => ({ dow: mon0(d), kind: 'sport', type: 'practice', title: names[o.sport] || 'Sport', legs: 'light', detail: 'Your own sport session.' })))
    .filter((x, i, L) => L.findIndex(y => y.dow === x.dow) === i);
  return { startedAt: now, race: t.weeksToGo ? { date: f.raceDate } : null,
    run: { v2: true, goal, days: run, level, ...(half ? { halfFirst: true } : {}), ...(planLevel ? { planLevel } : {}), ...(goal === 'hyrox' ? { division: divisionKey(f.division, gender) } : {}), planWeeks: t.planWeeks, baseWeeks: t.baseWeeks, skipWeeks: t.skipWeeks },
    side: { kind: 'gym', goal: gymGoal, days: gym }, priority: has(f, 'gym') ? 'balanced' : 'run',
    prefs: { v: 1, activeDays: Math.min(6, run + gym + play.length), fixed, doubles: [] } };
}
/** One line about the race date, or ''. */
export function raceLine(cfg, week = 1) {
  const r = cfg?.run; if (r?.halfFirst && week <= r.planWeeks) return HALF_FIRST_LINE;
  if (!r?.planWeeks || !cfg.race) return '';
  const to = week - (r.baseWeeks || 0) + (r.skipWeeks || 0);
  if (r.skipWeeks) return `Your race is close, so you start at week ${Math.max(1, to)} of ${r.planWeeks}.`;
  if (to < 1) return `Easy weeks first. The ${r.planWeeks}-week plan starts in ${1 - to} week${1 - to === 1 ? '' : 's'}.`;
  return `Week ${Math.min(to, r.planWeeks)} of ${r.planWeeks}.`;
}

/**
 * Training days that leave the other sport's days alone. Free days first; only a very full sport week shares a day.
 * One rest day a week stays free. [J]
 * @returns { days: [Sunday-0 …], tooMuch: bool, fits: the most training days that fit }
 */
export function fitTraining(want, taken = [], usual = []) {
  const t = new Set(taken), fits = Math.max(3, 6 - t.size), tooMuch = want > 3 && want + t.size > 6;
  const order = [...usual.filter(d => !t.has(d)), ...[1, 3, 5, 2, 4, 6, 0].filter(d => !t.has(d) && !usual.includes(d)), ...[1, 3, 5, 2, 4, 6, 0].filter(d => t.has(d))];
  return { days: order.slice(0, want).sort((a, b) => a - b), tooMuch, fits };
}

/** "Working around: lower back", or ''. */
export const aroundLine = area => (area && area !== 'General' ? `Working around: ${area.toLowerCase()}` : '');
/** After clear answers: what training does about it. No promise of swaps where there is no list. */
export const clearLine = area => (area === 'General' ? 'Skip anything that hurts.' : `We swap moves that load your ${area.toLowerCase()}.`);
