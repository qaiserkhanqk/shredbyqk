// One list of what somebody did, each real session once (2 Jan 2027). Its own file: js/loadone.js cannot read js/acts.js, which
// (through js/evidence.js and js/load.js) reads js/loadone.js. Pure: pass `now`. Tested in tests/whoop-join.test.mjs.
import { activities, sameWalk } from './acts.js';
import { ACTIVITIES } from './outside.js';
import { real, recorded, otherTicks } from './loadone.js';

/** When they trained, from every place a session can be saved: sets, recorded runs, ticked plan runs, classes, and activities from
 *  the watch or added by hand. 1 Jan 2027: the energy check read sets and recorded runs only. Callers count days, so a copy changes
 *  nothing. A massage, physio or breathing session is not training. */
export const trainingTimes = (S, now = Date.now()) => [S?.sessions, S?.runs, S?.run?.log, S?.classes, activities(S || {}, { now }).filter(w => !ACTIVITIES[w?.activity]?.rest).map(w => ({ ...w, at: +w?.start }))].flatMap(l => (Array.isArray(l) ? l : []).filter(x => real(x, now)).map(x => +x.at));
/** Every activity and run outside the gym sets, each real one once (2 Jan 2027): the watch's, added by hand, recorded and ticked. */
export function workouts(S, now = Date.now()) {
  const acts = activities(S || {}, { now }), run = acts.filter(w => w.activity === 'running').map(w => ({ ...w })), extra = [];
  for (const r of recorded(S, now)) { const w = run.find(x => !x.km && sameWalk(x, r)); if (w) w.km = r.km; else extra.push(r); }
  return [...acts, ...extra, ...otherTicks(S, [...run, ...extra], now)];
}
