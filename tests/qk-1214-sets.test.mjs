// Set rules from QK's phone session, 14 Dec 2026 (js/worklog.js): the default warm-up set, what the last working set
// should be (docs/research/sets-warmup-failure-2026-12-14.md), removing a set with undo, and that warm-up sets and the
// new `last` flag leave progression alone. Run: node tests/qk-1214-sets.test.mjs
import * as WL from '../js/worklog.js';
import { sessionsOf } from '../js/progression.js';
import { LIB } from '../js/library.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail !== '' ? '  — ' + detail : ''}`); if (!ok) fails++; };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// --- default warm-up set
check('warm-up: about half the working weight, rounded down to the plates, reps capped at 8', eq(WL.warmFirst(25, 12), { kg: 12.5, reps: 8 }) && eq(WL.warmFirst(100, 5), { kg: 50, reps: 5 }), JSON.stringify([WL.warmFirst(25, 12), WL.warmFirst(100, 5)]));
check('warm-up: never as heavy as the working set', [5, 7.5, 20, 22.5, 60, 142.5].every(kg => { const w = WL.warmFirst(kg, 10); return !w || w.kg < kg; }));
check('warm-up: none without a working weight, or when it cannot be made lighter', WL.warmFirst(0, 10) === null && WL.warmFirst(null, 10) === null && WL.warmFirst(2.5, 10) === null);
check('warm-up: the labelled names exist for every set type', WL.SET_TYPES.every(t => WL.SET_TYPE_LABEL[t]) && WL.SET_TYPE_LABEL.W === 'Warm-up' && WL.SET_TYPE_LABEL[''] === 'Working set');

// --- last working set
const adult = {}, R = (k, who) => WL.lastSetRule(LIB[k], who);
check('last set, low-risk exercise (goblet squat, leg press, lateral raise, push-up): as many good reps as possible, 0-1 left', ['gobletSquat', 'legPress', 'lateralRaise', 'pushUp'].every(k => R(k, adult).mode === 'near' && R(k, adult).left === '0-1' && R(k, adult).failureOk), JSON.stringify(R('gobletSquat', adult)));
check('…and the words never tell anyone to go to failure', !/failure/i.test(R('gobletSquat', adult).text) && /form changes/.test(R('gobletSquat', adult).text));
check('last set, heavy barbell lifts (squat, deadlift, bench, press, clean): stop with 2 left', ['squat', 'deadlift', 'benchPress', 'press', 'yPowerClean'].every(k => R(k, adult).mode === 'reserve' && R(k, adult).left === '2'), ['squat', 'deadlift', 'benchPress', 'press', 'yPowerClean'].map(k => R(k, adult).mode).join());
check('…an experienced adult may still choose a failure set on them; a beginner may not', R('squat', adult).failureOk === true && R('squat', { beginner: true }).failureOk === false);
check('beginner on a low-risk exercise: 2 left by default, failure still selectable by hand', R('legPress', { beginner: true }).mode === 'reserve' && R('legPress', { beginner: true }).failureOk === true);
for (const [who, name] of [[{ minor: true }, 'under 18'], [{ rehab: true }, 'rehab'], [{ pregnant: true }, 'pregnancy'], [{ hold: true }, 'a lighter or rest day'], [{ pain: true }, 'a sore area']])
  check(`${name}: 2 left and no failure sets, even on a machine`, R('legPress', who).mode === 'reserve' && R('legPress', who).failureOk === false && R('lateralRaise', who).failureOk === false, JSON.stringify(R('legPress', who)));
check('a safety hold wins over everything else', R('legPress', { hold: true, beginner: false }).why === 'today is a lighter or rest day');
check('unknown exercise: treated as low-risk only when the person has no flag', WL.lastSetRule(null, {}).mode === 'near' && WL.lastSetRule(null, { minor: true }).mode === 'reserve');

// --- removing a set, and undo
const types = { 1: 'W', 3: 'D', 4: 'F' };
check('remove row 3: rows above move down one', eq(WL.removeRow(types, 3), { 1: 'W', 3: 'F' }), JSON.stringify(WL.removeRow(types, 3)));
check('remove row 1 (the warm-up): the rest move down', eq(WL.removeRow(types, 1), { 2: 'D', 3: 'F' }));
check('insert puts it back: remove then insert is the original', eq(WL.insertRow(WL.removeRow(types, 3), 3, 'D'), types) && eq(WL.insertRow(WL.removeRow(types, 1), 1, 'W'), types));
check('remove and insert do not change the map they are given', eq(types, { 1: 'W', 3: 'D', 4: 'F' }));
check('empty maps are fine', eq(WL.removeRow(undefined, 2), {}) && eq(WL.insertRow(null, 1, 'W'), { 1: 'W' }));

// --- rows: warm-up first, working sets keep their numbers
{
  const e = WL.exerciseRows([], 'gobletSquat', { sets: 3, kg: 25, reps: 12 }, { extra: 1, types: { 1: 'W' } });
  check('rows: W first, then working sets numbered 1, 2, 3', eq(e.rows.map(r => [r.type, r.wn]), [['W', null], ['', 1], ['', 2], ['', 3]]), JSON.stringify(e.rows.map(r => [r.type, r.wn])));
}

// --- progression is untouched by warm-ups and by the `last` flag
{
  const at = Date.UTC(2026, 11, 14, 8);
  const work = [0, 1, 2].map(i => ({ at: at + i * 60000 + 60000, ex: 'gobletSquat', reps: 12, kg: 25, rir: 2.5 }));
  const withNew = [{ at, ex: 'gobletSquat', reps: 8, kg: 12.5, type: 'W' }, ...work.map((s, i) => (i === 2 ? { ...s, last: 'near' } : s))];
  const a = sessionsOf(work, 'gobletSquat'), b = sessionsOf(withNew, 'gobletSquat');
  const strip = x => JSON.parse(JSON.stringify(x, (k, v) => (k === 'last' ? undefined : v)));
  check('progression reads the same sessions with a warm-up set and a last-set flag added', eq(strip(a), strip(b)), `${JSON.stringify(a).length} vs ${JSON.stringify(b).length}`);
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
