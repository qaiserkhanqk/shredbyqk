// 26 Dec 2026 (Mind and Digital Twin brief, item 2): a missed cue is a miss, not a tap; no valid tap means no result
// anywhere; only the same check at the same length and version is compared. Synthetic data only.
// Run: TZ=Asia/Dubai node tests/alertness.test.mjs
import assert from 'node:assert/strict';
import * as A from '../js/alertness.js';
import * as B from '../js/brain.js';
import * as H from '../js/hr.js';
import * as L from '../js/lifelog.js';
import { readFileSync } from 'node:fs';
let n = 0, bad = 0; const t = (name, f) => { try { f(); n++; console.log('ok  ', name); } catch (e) { bad++; console.log('FAIL', name, '—', String(e.message).split('\n').slice(0, 4).join(' ')); } };
const DAY = 864e5, now = new Date(2026, 11, 26, 8).getTime(), P = B.PVT.timeoutMs;
const g = (d, median, o = {}) => ({ game: 'pvt', at: now - d * DAY, median, n: 12, lapses: 0, score: 700, secs: 180, protocol: A.MIND.key, ...o });
const v = (d, speed, o = {}) => ({ kind: 'pvt', at: now - d * DAY, speed, n: 30, meanRT: Math.round(1000 / speed), medianRT: Math.round(1000 / speed), secs: 180, protocol: A.VITALS.key, source: 'touch', ...o });

t('twelve Mind timeouts: no observed taps, no median, no score, twelve misses', () => {
  const s = B.pvtScore(Array(12).fill(P)); assert.equal(s.n, 0); assert.equal(s.median, null); assert.equal(s.mean, null); assert.equal(s.fastest, null); assert.equal(s.score, null); assert.equal(s.missed, 12); assert.equal(s.attempted, 12);
  assert.deepEqual(B.pvtScore(Array(12).fill({ type: 'miss' })), s);
});
t('five Vitals timeouts: no result', () => {
  for (const x of [{ rt: 30000 }, { type: 'miss' }]) { const s = H.pvtScore(Array(5).fill(x)); assert.equal(s.ok, false); assert.equal(s.missed, 5); assert.equal(s.speed, undefined); }
});
t('a miss never moves the mean, the median or the speed, but it is a lapse in both checks', () => {
  const a = H.pvtScore([{ rt: 300 }, { rt: 300 }]), b = H.pvtScore([{ rt: 300 }, { rt: 300 }, { type: 'miss' }]);
  assert.equal(b.meanRT, a.meanRT); assert.equal(b.speed, a.speed); assert.equal(b.lapses, 1); assert.equal(b.slow, 0); assert.equal(b.missed, 1);
  const m = B.pvtScore([300, 300, P]); assert.equal(m.median, 300); assert.equal(m.lapses, 1); assert.equal(m.slow, 0);
});
t('a genuinely slow tap stays a tap', () => { const m = B.pvtScore([300, 4900, 300]); assert.equal(m.n, 3); assert.equal(m.slow, 1); assert.equal(m.missed, 0); });
t('400 ms: no lapse in Mind, one in Vitals. Two named checks, not one', () => {
  assert.equal(B.pvtScore([400]).lapses, 0); assert.equal(H.pvtScore([{ rt: 400 }]).lapses, 1); assert.notEqual(A.MIND.key, A.VITALS.key); assert.match(A.MIND.key, /\.\d+$/); assert.match(A.VITALS.key, /\.\d+$/);
});
t('two 180 s days and a 120 s day give no verdict', () => {
  const r = B.pvtTrend([g(2, 300), g(1, 300), g(0, 420, { secs: 120 })], now); assert.equal(r.verdict, 'baseline'); assert.equal(r.usual, null); assert.equal(r.days.length, 1);
  assert.equal(B.pvtTrend([g(2, 300), g(1, 300), g(0, 420)], now).verdict, 'slower');
});
t('readings saved before this version are kept but never pooled with new ones', () => {
  const old = [3, 2, 1].map(d => g(d, 300, { protocol: undefined })), before = JSON.stringify(old), r = B.pvtTrend([...old, g(0, 420)], now);
  assert.equal(r.verdict, 'baseline'); assert.equal(r.days.length, 1); assert.equal(JSON.stringify(old), before);
});
t('replays on one day do not make extra baseline days (Mind and Vitals)', () => {
  assert.equal(B.pvtTrend([g(1, 300), g(1, 301, { at: now - DAY + 1e5 }), g(1, 302, { at: now - DAY + 2e5 }), g(0, 420)], now).verdict, 'baseline');
  const many = Array.from({ length: 6 }, (_, i) => v(1, 3.5, { at: now - DAY + i * 6e4 })); const c = H.pvtCompare([...many, v(0, 2)], now);
  assert.equal(c.baseline.status, 'building'); assert.equal(c.baseline.need, 4);
});
t('Vitals compares the same length and version only', () => {
  const past = [5, 4, 3, 2, 1].map(d => v(d, 3.5)); assert.equal(H.pvtCompare([...past, v(0, 2)], now).baseline.status, 'low');
  assert.equal(H.pvtCompare([...past, v(0, 2, { secs: 120 })], now).baseline.status, 'building'); assert.equal(H.pvtCompare([...past.map(x => ({ ...x, protocol: undefined })), v(0, 2)], now).baseline.status, 'building');
});
t('an old all-timeouts result is left in the history but is not a result anywhere', () => {
  const dead = g(0, 5000, { n: 12, score: 0, protocol: undefined }), S = { brain: { games: [dead] } };
  assert.equal(B.pvtTrend([dead], now).last, null); assert.equal(B.pvtDue([dead], now), true); assert.equal(A.realGame(dead), false);
  assert.deepEqual(H.vitalNotes([{ kind: 'pvt', at: now, speed: 0.03, n: 5, meanRT: 30000, medianRT: 30000, source: 'camera' }], now), []);
  assert.equal(B.brainNext(S, [], now).first, true); assert.equal(S.brain.games.length, 1);
});
t('a check with no valid tap does not stop the morning suggestion; a valid one does', () => {
  assert.equal(B.pvtDue([g(0, null, { n: 0, score: null })], now), true); assert.equal(B.pvtDue([g(0, 300)], now), false);
});
t('six empty sessions cannot fill the games pillar', () => {
  const empty = [g(0, null, { n: 0 }), g(0, 5000), { game: 'gonogo', at: now, score: 0, meanRT: null, commissions: 0, omissions: 15 }, { game: 'edge', at: now, score: 0, hits: 0, wrong: 0, centrePct: 0 },
    { game: 'timing', at: now, score: 0, meanAbs: B.TTC.lateMs, missed: 10 }, { game: 'nback', at: now, score: 0, hits: 0, falseAlarms: 0 }];
  const sc = B.brainScore({ brain: { games: empty } }, now); assert.equal(sc.pillars.drill, 0); assert.equal(sc.detail.games, 0); assert.equal(sc.score, null);
  assert.equal(B.brainScore({ brain: { games: Array.from({ length: 6 }, () => g(0, 300)) } }, now).pillars.drill, 100);
});
t('a real zero in a played game still counts as playing', () => { assert.equal(A.realGame({ game: 'clash', score: 0 }), true); assert.equal(A.realGame({ game: 'nback', score: 0, hits: 0, falseAlarms: 4 }), true); });
t('the life record: no brain day, first, win or reaction time from an empty check', () => {
  const S = { brain: { games: [g(3, 5000, { score: 0 }), g(0, 300, { score: 700 })] } }; L.keep(S, { now, names: {} });
  assert.equal(S.life.firsts['brain:pvt'].v, 700); assert.ok(!S.life.wins.some(w => /^brain:pvt/.test(w.id)));
  const m = L.monthSummary(S, '2026-12'); assert.equal(m.brainDays, 1); assert.equal(m.reactMs, 300);
});
t('the life record never puts two lengths or versions into one reaction time', () => {
  const S = { brain: { games: [g(5, 300), g(4, 300), g(3, 500, { secs: 120 })] } }; assert.equal(L.monthSummary(S, '2026-12').reactMs, 300);
  const T = { life: { months: { '2026-10': { m: '2026-10', reactMs: 400, reactKey: 'a' }, '2026-11': { m: '2026-11', reactMs: 300, reactKey: 'b' } }, wins: [], firsts: {}, start: null }, brain: { games: [] } };
  assert.ok(!L.story(T, { now, names: {} }).rows.some(r => r.id === 'react'));
});
t('a new best is only called against the same check', () => {
  const S = { brain: { games: [g(3, 400, { score: 500, secs: 180 }), g(1, 300, { score: 700, secs: 120 })] } }; L.keep(S, { now, names: {} }); assert.ok(!S.life.wins.some(w => /^brain:pvt/.test(w.id)));
});
t('what is stored with a check: version, length, local day and offset, never a device mark', () => {
  const s = A.stamp(A.MIND, { secs: 180, at: now }); assert.deepEqual(Object.keys(s).sort(), ['day', 'interrupted', 'protocol', 'secs', 'timing', 'tzMin']); assert.equal(s.day, '2026-12-26'); assert.equal(s.tzMin, -new Date(now).getTimezoneOffset()); assert.equal(s.interrupted, false); assert.equal(s.timing, 'not checked');
});
t('an interrupted check is not a result', () => { assert.equal(A.isCheck(g(0, 300, { interrupted: true })), false); });
t('the Vitals screen saves a touch test as touch and draws no cause from one result', () => {
  const src = readFileSync(new URL('../js/vitals.js', import.meta.url), 'utf8'); assert.match(src, /kind: 'pvt'[^\n]*source: 'touch'/); assert.doesNotMatch(src, /sign of short or poor sleep/); assert.doesNotMatch(src, /rt: 30000/);
});
// 27 Dec 2026: the Longevity redesign (1a08fd8f) took the reaction row off My check-up, so there is no source label to get wrong.
// If a reaction row comes back it must be labelled 'Screen taps'.
t('My check-up does not call a touch test a camera reading', () => { const src = readFileSync(new URL('../js/studio-health.js', import.meta.url), 'utf8'); if (/'pvt'/.test(src)) assert.match(src, /'Screen taps'/); });
console.log(`alertness: ${n} passed, ${bad} failed`); if (bad) process.exit(1);
