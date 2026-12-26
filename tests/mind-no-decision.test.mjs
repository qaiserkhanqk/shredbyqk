// 26 Dec 2026 (Mind and Digital Twin brief, item 10): no brain task, alertness check or focus rating changes what the app
// decides for the day. The same person is decided twice, with and without extreme results. Synthetic data only.
// Run: TZ=Asia/Dubai node tests/mind-no-decision.test.mjs
import assert from 'node:assert/strict';
import * as BT from '../js/brain-today.js';
import { activityGate } from '../js/activity-gate.js';
import { allScores } from '../js/scores.js';
import { localDay, addDay } from '../js/daily-inputs.js';
let n = 0, bad = 0; const t = (name, f) => { try { f(); n++; console.log('ok  ', name); } catch (e) { bad++; console.log('FAIL', name, '—', String(e.message).slice(0, 400)); } };
const DAY = 864e5, now = new Date(2026, 11, 26, 8).getTime(), today = localDay(now);
const person = (o = {}) => { const nights = {}, daily = { resting_hr: {} };
  for (let i = 1; i <= 28; i++) { const wake = addDay(today, -i + 1), label = addDay(wake, -1), end = new Date(`${wake}T07:00:00`).getTime(); nights[label] = { asleepMin: i === 1 ? o.sleepMin ?? 450 : 450 + (i % 3) * 10, start: end - 8 * 36e5, end, source: 'w' }; daily.resting_hr[wake] = { value: 55 + i % 3, source: 'w' }; }
  return { profile: { sex: 'male', age: 32, goal: 'muscle' }, sessions: [], loads: [], readiness: [], moodLog: [{ day: today, at: now - 6e5, mood: o.mood ?? 4 }], health: { data: { nights, nightly: {}, daily } } }; };
/** The worst results a person could have, today and for a fortnight, in every place a result is kept. */
const withResults = S => { const at = i => now - i * DAY - 36e5, all = [...Array(14).keys()].reverse();
  S.brain = { games: all.flatMap(i => [{ game: 'pvt', at: at(i), median: i ? 250 : 900, n: 20, attempted: 20, missed: i ? 0 : 15, slow: i ? 0 : 20, lapses: 20, score: 10, secs: 180, protocol: 'mind-alertness.2', day: localDay(at(i)) }, { game: 'stroop', at: at(i), score: i ? 900 : 1 }]) };
  S.brainCheck = { mood: [], speed: all.map(i => ({ at: at(i), day: localDay(at(i)), symbol: i ? 60 : 1, wrong: i ? 0 : 40, v: 2 })), focus: all.map(i => ({ day: localDay(at(i)), at: at(i), v: i ? 10 : 0 })) };
  S.vitals = all.map(i => ({ kind: 'pvt', at: at(i), median: i ? 250 : 900, n: 20, lapses: 20, missed: 15, secs: 60, protocol: 'vitals-alertness.2', source: 'touch' })); return S; };
const answer = S => { const d = BT.decideToday(S, { now }); return JSON.parse(JSON.stringify({ changes: d.changes, fired: d.fired, cards: d.cards, adjust: BT.planAdjust(d), coach: BT.forSync(S, d), gate: activityGate(S, { now }), load: d.bodyLoad ?? null, scores: allScores(S, now) })); };
for (const [name, o] of [['an ordinary day', {}], ['a short night', { sleepMin: 200 }], ['a very low mood', { mood: 1 }], ['both', { sleepMin: 200, mood: 1 }]])
  t(`${name}: the decision is the same with the worst possible results`, () => assert.deepEqual(answer(withResults(person(o))), answer(person(o))));
t('control: the comparison can see a difference when a real signal changes', () => assert.notDeepEqual(answer(person({ sleepMin: 200 })), answer(person())));
console.log(`mind-no-decision: ${n} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
