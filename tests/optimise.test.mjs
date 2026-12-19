// Optimise pass 2026-12-10: one readiness store, one jump list, Combine set-up from sign-up, morning HRV, training days.
// Run: node tests/optimise.test.mjs
import { migrateCheckins, fromCheckin, feelEntry, isRough, feelWord } from '../js/readyone.js';
import { addJump, mergeJumps } from '../js/jumps.js';
import { hrvDueThisMorning } from '../js/vitals.js';
import { programDays } from '../js/food.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const DAY = 864e5, t0 = new Date('2026-12-01T08:00:00').getTime(), dayKey = at => new Date(at).toDateString();

// --- one readiness store ---
{
  const S = { readiness: [{ ...feelEntry('great', t0), sleepH: 8 }], checkinLog: [
    { at: t0 + 3600e3, sleep: 'bad', sore: 'yes', energy: 'low', level: 'rest' }, // same day as the Home answer
    { at: t0 + DAY, sleep: 'ok', sore: 'no', energy: 'ok', level: 'normal' },
    { at: t0 + 2 * DAY, sleep: 'bad', sore: 'some', energy: 'low', level: 'easy' }] };
  const n = migrateCheckins(S, dayKey);
  check('migration: old start-sheet list is gone', !('checkinLog' in S));
  check('migration: two new days added, the Home day kept', n === 2 && S.readiness.length === 3);
  check('migration: Home answer wins, gains the old details', S.readiness[0].feel === 'great' && S.readiness[0].sleep === 'bad' && S.readiness[0].level === 'rest');
  check('migration: old levels map to one-tap answers', S.readiness[1].feel === 'ok' && S.readiness[2].feel === 'rough' && S.readiness[2].from === 'workout');
  check('migration: sorted by time', S.readiness.every((r, i, a) => !i || a[i - 1].at <= r.at));
  check('migration: safe to run again', migrateCheckins(S, dayKey) === 0 && S.readiness.length === 3);
  check('rough by either kind of answer', isRough({ feel: 'rough' }) && isRough({ level: 'easy' }) && !isRough({ feel: 'great' }));
  check('fromCheckin keeps sleep/sore/energy', (r => r.sleep === 'ok' && r.energy === 'ok' && r.sleepQ === 4)(fromCheckin({ at: 1, sleep: 'ok', sore: 'no', energy: 'ok', level: 'normal' })));
  check('feelWord: one-tap and detailed', feelWord({ feel: 'ok' }) === 'OK' && feelWord({ sleepQ: 3 }) === 'Morning check-in done' && feelWord(null) === null);
  const E = { checkinLog: [] }; migrateCheckins(E, dayKey); check('empty old list: removed, nothing added', !('checkinLog' in E) && E.readiness.length === 0);
}

// --- one jump list ---
{
  const S = { jumps: [{ at: t0, cm: 40.2, fps: 120 }], combine: { results: { cmj: { value: 38 } }, history: { cmj: [{ at: t0 - DAY, v: 38 }, { at: t0 + DAY, v: 42, lab: true }] } } };
  check('merge: reports a change', mergeJumps(S));
  check('merge: every Combine jump is in the jump list', S.jumps.length === 3 && S.jumps.some(j => j.cm === 38 && j.source === 'combine') && S.jumps.some(j => j.cm === 42 && j.source === 'lab'));
  check('merge: nothing lost from the test list', S.jumps.some(j => j.cm === 40.2 && j.fps === 120));
  check('merge: Combine shows the latest jump', S.combine.results.cmj.value === 42);
  check('merge: Combine history has the test jump', S.combine.history.cmj.some(h => h.v === 40.2));
  check('merge: second run changes nothing', !mergeJumps(S));
  addJump(S, { at: t0 + 2 * DAY, cm: 44.04, source: 'test' }); mergeJumps(S);
  check('a new test jump becomes the Combine result', S.combine.results.cmj.value === 44 && S.combine.results.cmj.at === t0 + 2 * DAY);
  check('addJump: no duplicate within 2 s', addJump(S, { at: t0 + 2 * DAY + 500, cm: 44 }) && S.jumps.length === 4);
  check('addJump: ignores no height', addJump(S, { cm: 0 }) === null);
  const N = { jumps: [] }; check('no Combine yet: nothing to merge', !mergeJumps(N));
}

// --- morning HRV on Home ---
{
  const morning = new Date('2026-12-10T07:30:00'), noon = new Date('2026-12-10T12:30:00');
  check('HRV offered in the morning', hrvDueThisMorning([], morning));
  check('HRV not offered after noon', !hrvDueThisMorning([], noon));
  check('HRV not offered once taken today', !hrvDueThisMorning([{ kind: 'hrv', at: morning.getTime() - 3600e3 }], morning));
  check('a heart-rate reading does not count as HRV', hrvDueThisMorning([{ kind: 'hr', at: morning.getTime() - 3600e3 }], morning));
}

// --- training days from the programme ---
check('training days come from the programme', programDays({ program: { id: 'x' }, plan: { days: [1, 3, 5] } }) === 3);
check('no programme: the field stays editable', programDays({ plan: { days: [1, 3] } }) === 0 && programDays({}) === 0);

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
