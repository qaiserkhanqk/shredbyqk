// One gym or home day exactly as the app puts it together: warm-up drills, the day's lifts, McGill's Big Three and one
// abs exercise, then the closing stretch. Used by tests/goalplans.test.mjs and tools/programmes/pdf.mjs. Pure.
import { LIB } from '../../js/library.js';
import { withCore, ABS } from '../../js/corework.js';
import { warmupFor, stretchFor, MOVES } from '../../js/routines.js';
import { dayMinutes } from '../../js/warmup.js';
import { liftClass } from '../../js/progression.js';

export const EASY_DAYS = new Set(['walk', 'aerobic', 'run', 'conditioning']);
const warmSets = items => items.reduce((a, it) => { const c = LIB[it[0]] ? liftClass(LIB[it[0]]) || '' : ''; return a + (c.startsWith('big') ? 3 : c === 'mid' ? 1 : 0); }, 0);
const moves = r => (r?.blocks || []).flatMap(b => b.moves || []).map(([id, secs]) => ({ id, secs, name: MOVES[id]?.name || id }));
const ABS_IDS = [...ABS.map(a => a[0]), 'reverseCrunch', 'hangingRaise', 'abWheel', 'xOverheadReachCrunch'];

/** { warmup, lifts, core, stretch, minutes: { lifts, core, stretch, total } } */
export function fullSession(day, index = 0) {
  const lifts = day.items, easy = EASY_DAYS.has(day.kind), all = easy ? lifts : withCore(lifts, { dayIndex: index, lib: LIB }), core = all.filter(it => !lifts.includes(it)), ids = lifts.map(it => it[0]);
  const warmup = moves(warmupFor(ids, LIB)), stretch = moves(stretchFor(ids, LIB));
  const a = dayMinutes(lifts, warmSets(lifts), LIB), b = dayMinutes(all, warmSets(all), LIB), s = Math.round(stretch.reduce((t, m) => t + m.secs * (MOVES[m.id]?.sides ? 1 : 1), 0) / 60);
  return { warmup, lifts, core, stretch, abs: all.filter(it => ABS_IDS.includes(it[0])).map(it => it[0]), minutes: { lifts: a, core: b - a, stretch: s, total: b + s } };
}
