// Launch fixes, Team B, 26 Dec 2026: audit J01. Sleep recorded by a watch or phone never reaches a coach field; only
// hours the person typed do. Synthetic records; the real sync runs against a stand-in. Run in both zones.
import assert from 'node:assert/strict';
const now = new Date('2026-12-26T09:00:00').getTime(), H = 36e5, D = 24 * H; Date.now = () => now;
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
const { pushAll } = await import('../js/sync.js'), SG = await import('../js/signals.js'), DIN = await import('../js/daily-inputs.js'), { localClient } = await import('../js/dash.js'), { saveNight } = await import('../js/sleep-core.js'), AD = await import('../js/adapt.js');
const ST = await import('../js/store.js');
let n = 0; const ok = (name, c, info) => { assert.ok(c, `${name} ${JSON.stringify(info ?? '')}`); n++; };
const key = t => DIN.localDay(t), tz = -new Date(now).getTimezoneOffset();
const night = (daysAgo, h) => [key(now - daysAgo * D), { asleepMin: h * 60, end: now - daysAgo * D - 2 * H, tz, sourceName: 'Apple Health' }];
const check = (daysAgo, sleepH, x = {}) => ({ at: now - daysAgo * D - H, sleepH, sleepQ: 3, fatigue: 3, stress: 3, soreness: 3, detailed: true, ...x });
const make = (nights, readiness) => ({ ...ST.blank(), ownerUid: 'synthetic', cloud: { coach: 'synthetic' }, food: { log: [{ id: 'm', at: now - 2 * H, meal: 'Breakfast', kcal: 400, protein: 20, carbs: 40, fat: 10, name: 'Synthetic' }] }, health: { data: { nights: Object.fromEntries(nights) } }, readiness });
async function coach(S) {
  const me = {}, cloud = new Proxy({ uid: 'synthetic', signedIn: true, async upsert() {}, async updateMe(f) { Object.assign(me, structuredClone(f)); } }, { get: (t, k) => (k in t ? t[k] : k === 'then' ? undefined : async () => []) });
  const w = console.warn; console.warn = () => {}; try { await pushAll(cloud, S); } finally { console.warn = w; }
  return me;
}
const seen = m => ({ base: m.sleep?.avg7 ?? null, week: m.food_week?.signals?.sleepH ?? null, perf: (m.perf?.days || []).map(d => d.sh).filter(v => v != null) });
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let r = seen(await coach(make([night(0, 7.25)], [check(0, null)])));
ok('a device night alone reaches no coach field', eq(r, { base: null, week: null, perf: [] }), r);
r = seen(await coach(make([], [check(0, 8)]))); ok('typed hours do (the control)', eq(r, { base: 8, week: 8, perf: [8] }), r);
r = seen(await coach(make([night(0, 7.25)], [check(0, 8)]))); ok('both on one day: the typed figure only', eq(r, { base: 8, week: 8, perf: [8] }), r);
r = seen(await coach(make([night(0, 7.25), night(1, 5)], [check(1, null), check(0, 8)]))); ok('mixed days: only the typed day', eq(r, { base: 8, week: 8, perf: [8] }), r);
const a = await coach(make([night(0, 7.25), night(1, 5)], [check(0, 8), check(1, null)])), b = await coach(make([night(0, 4), night(1, 11)], [check(0, 8), check(1, null)]));
ok('changing only the device sleep changes nothing the coach receives', eq([a.sleep, a.food_week, a.perf, a.brain, a.week_report, a.scores], [b.sleep, b.food_week, b.perf, b.brain, b.week_report, b.scores]));
/* the check-in box is filled from the device: saving it untouched is not typing */
r = seen(await coach(make([night(0, 7.25)], [check(0, 7.5)]))); ok('the prefilled figure saved untouched stays on the phone (older rows, by match)', eq(r, { base: null, week: null, perf: [] }), r);
r = seen(await coach(make([], [check(0, 7.5, { sleepFrom: 'device' })]))); ok('…and after the device is disconnected (new rows, by mark)', eq(r, { base: null, week: null, perf: [] }), r);
r = seen(await coach(make([night(0, 7.25)], [check(0, 7, { sleepFix: { from: 7.5, at: now } })]))); ok('a figure she corrected is hers', eq(r, { base: 7, week: 7, perf: [7] }), r);
{ const S = make([night(0, 7.25)], []); ok('the Sleep screen marks a device figure saved as it was', saveNight(S, key(now), { hours: 7.25 }, { now }).ok && S.sleepLog.nights[key(now)].sleepFrom === 'device' && DIN.typedSleep(S, { now }).length === 0, S.sleepLog);
  ok('…and a changed one is hers', saveNight(S, key(now), { hours: 6 }, { now }).ok && DIN.typedSleep(S, { now })[0].h === 6); }
/* a week judged rough only from device sleep, and the coach's local preview */
{ const S = make([0, 1, 2, 3].map(d => night(d, 5)), [0, 1, 2, 3].map(d => check(d, null))), w = SG.wellbeing(S, now);
  ok('on the phone the short nights still count', w.poor === true && w.sleepH === 5 && w.poorTyped === false && w.typedH === null, w);
  S.profile.name = 'Synthetic';
  S.food.adapt = { history: [{ at: now, day: key(now), kind: 'rough-week', deviceSleep: true, choice: 'keep', delta: 0 }] };
  ok('…the coach sees a plain steady week', (await coach(S)).food_week.checkin.last.kind === 'steady');
  S.food.adapt.history[0].deviceSleep = undefined; ok('a week she called rough herself still reads so', (await coach(S)).food_week.checkin.last.kind === 'rough-week');
  ok('the coach screen on this phone follows the same rule', localClient(S, now).profile.sleep === null); }
console.log(`lf-privacy-sleep: ${n} checks passed (${Intl.DateTimeFormat().resolvedOptions().timeZone})`);
