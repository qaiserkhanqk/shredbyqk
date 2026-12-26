// Fitness Age: one sum, two screens, one history, one upgrade (26 Dec 2026, Longevity brief section 07). Seeded made-up
// people go through js/lg-history.js, the code both screens use. The expected value, group and activity answer are worked
// out HERE from the published formula and table, never read back from the app. It shows the software does what was
// specified on these inputs. It says nothing about real people.
// Usage: TZ=Asia/Dubai node tools/lg-history-sim.mjs [--n 100000] [--seed 20261226] [--out <file.json>]
import { writeFileSync } from 'node:fs';
import * as H from '../js/lg-history.js';
import { lgModel } from '../js/lg-model.js';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const N = +arg('--n', 100000), SEED = +arg('--seed', 20261226), OUT = arg('--out', ''), t0 = Date.now();
let s = SEED >>> 0; const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = a => a[int(0, a.length - 1)], DAY = 864e5, NOW = Date.parse('2026-12-26T06:00:00Z');
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone, DAYF = new Intl.DateTimeFormat('en-CA', { timeZone: tz }), dayOf = t => DAYF.format(t);

// Written separately: Nauman 2017 equations; Loe 2013 Table 2 averages.
const vo2 = (p, active) => p.sex === 'male' ? 105.91 - 0.334 * p.age - 0.402 * p.waistCm - 0.144 * p.rhr + (active ? 3.102 : 0) : 78 - 0.297 * p.age - 0.27 * p.waistCm - 0.11 * p.rhr + (active ? 2.674 : 0);
const MEANS = { male: [54.4, 49.1, 47.2, 42.6, 39.2, 35.3], female: [43, 40, 38.4, 34.4, 31.1, 28.3] }, NAMES = ['20–29', '30–39', '40–49', '50–59', '60–69', '70+'];
const groupOf = (v, sex) => { const m = MEANS[sex]; if (v > m[0]) return 'above'; if (v < m[5]) return 'below'; const best = Math.min(...m.map(x => Math.abs(x - v))); return NAMES.filter((_, i) => Math.abs(Math.abs(m[i] - v) - best) < 1e-9).join('+'); };
const enough = (d, m, minD, minM, total) => d >= minD && m >= minM && d * m >= total;
const active = a => a.pick === 'moderate' || a.pick === 'vigorous' ? true : a.pick === 'neither' ? false : enough(a.modDays, a.modMinPerDay, 5, 30, 150) || enough(a.vigDays, a.vigMinPerDay, 3, 20, 75);

const count = {}, failed = {}, skipped = {}, examples = [];
const check = (name, ok, info) => { count[name] = (count[name] || 0) + 1; if (!ok) { failed[name] = (failed[name] || 0) + 1; if (examples.length < 10) examples.push({ name, info }); } };
const near = (a, b) => Number.isFinite(a) && Math.abs(a - b) < 1e-9;
const activity = () => { const r = rnd(); if (r < 0.45) return { q: 'usual-year-v1', pick: pick(['moderate', 'vigorous', 'neither']) };
  const md = int(0, 7), vd = int(0, 7); return { modDays: md, modMinPerDay: md ? pick([15, 29, 30, 32, 40, 60, int(1, 180)]) : 0, vigDays: vd, vigMinPerDay: vd ? pick([10, 19, 20, 25, int(1, 120)]) : 0, window: 'usual-year' }; };
const groupSeen = r => { const b = r?.detail?.band; return !b ? null : b.kind === 'above-highest' ? 'above' : b.kind === 'below-lowest' ? 'below' : [...b.bands].join('+'); };
const copy = x => JSON.parse(JSON.stringify(x));

function testCase(i, forced = null) {
  const p = { sex: pick(['male', 'female']), age: int(20, 90), waistCm: int(55, 150), rhr: int(40, 110), rhrProtocol: 'seated-rest', ...forced?.p }, act = forced?.act || activity(), inputs = { ...p, activity: act };
  const v = vo2(p, active(act)), g = groupOf(v, p.sex); if (v <= 10) { skipped['the made-up body gives under 10 mL/kg/min'] = (skipped['the made-up body gives under 10 mL/kg/min'] || 0) + 1; return; }
  const at = forced?.at ?? NOW - int(0, 300) * DAY, mk = () => ({ profile: { sex: p.sex, age: p.age }, fitage: [] }), info = { i, ...p, act }, now = NOW;
  const A = mk(), B = mk(); H.saveFit(A, inputs, { now: at, tz }); const sb = H.saveShared(B, inputs, { now: at, tz });
  if (!sb) { check('both screens accept the same answers', false, info); return; }
  const a = H.currentFit(A, { now, tz }), b = H.currentFit(B, { now, tz }), m = lgModel(B, { now, tz }).fit;
  check('private screen: the published sum', near(a.result.value, v), info); check('standalone screen: the published sum', near(b.result.value, v), info); check('the tile after a standalone save: never "no data"', m.status === 'ready' && near(m.value, v), info);
  check('the same age group on both screens', groupSeen(a.result) === g && groupSeen(b.result) === g, { ...info, want: g, a: groupSeen(a.result), b: groupSeen(b.result) });
  check('a private check is not in the shared list', A.fitage.length === 0, info); check('the day is the member\'s own', a.record.day === dayOf(at), info);
  // A second date from either screen, then an older one typed last.
  const S = rnd() < 0.5 ? A : B, later = at + int(1, 40) * DAY, use = later < NOW ? later : at - int(1, 40) * DAY, act2 = activity(), in2 = { ...inputs, waistCm: Math.min(150, p.waistCm + int(1, 5)), activity: act2 };
  (rnd() < 0.5 ? H.saveFit : H.saveShared)(S, in2, { now: use, tz }); const h = H.fitHistory(S, { now, tz }); check('two dates both survive', h.length === 2 && new Set(h.map(r => r.day)).size === 2, info);
  check('the newest date is current, whichever was typed last', near(H.currentFit(S, { now, tz }).result.value, use > at ? vo2(in2, active(act2)) : v), info);
  // Double tap and correction.
  H.saveFit(A, inputs, { now: at + 800, tz }); check('a double tap adds nothing', H.fitHistory(A, { now, tz }).filter(r => r.day === dayOf(at)).length === 1, info);
  const id = H.fitHistory(B, { now, tz }).find(r => r.day === dayOf(at)).id; H.correctFit(B, id, { ...inputs, rhr: p.rhr + 1 }, { now, tz }); const fixed = H.fitHistory(B, { now, tz }).find(r => r.id === id); check('a correction keeps its date', fixed?.day === dayOf(at) && fixed.inputs.rhr === p.rhr + 1, info);
  // The upgrade: an older phone's data, run twice, then delete, then an old backup.
  const O = mk(), nOld = int(0, 4), used = new Set(); for (let k = 0; k < nOld; k++) { const t = NOW - int(2, 400) * DAY; if (used.has(dayOf(t))) continue; used.add(dayOf(t)); O.fitage.push({ at: t, activityConfirmed: true, active: rnd() < 0.5, vo2: +v.toFixed(1), fitnessAge: 40, diff: 0, age: p.age, sex: p.sex, waist: p.waistCm, rhr: p.rhr, rhrSource: 'manual' }); }
  O.fitage.sort((x, y) => x.at - y.at); const snap = rnd() < 0.7; if (snap) { const { sex, ...rest } = inputs; O.lg = { fit: { ...rest, date: dayOf(NOW - DAY) } }; }
  const before = JSON.stringify([O.fitage, O.lg?.fit]), want = O.fitage.length + (snap ? 1 : 0), old = copy(O); H.migrate(O, { now, tz }); const once = JSON.stringify(O); H.migrate(O, { now: now + 5e8, tz });
  check('the upgrade run twice changes nothing', JSON.stringify(O) === once, info); check('the upgrade loses nothing', H.fitHistory(O, { now, tz }).length === want && JSON.stringify([O.fitage, O.lg?.fit]) === before, { ...info, want });
  const c = H.currentFit(O, { now, tz }); check('an old Yes is never today\'s result; a detailed one still is', snap ? near(c.result.value, v) : c.result.status === (want ? 'previous' : 'no-data'), { ...info, status: c.result.status });
  if (want) { const gone = pick(H.fitHistory(O, { now, tz })); H.deleteFit(O, gone.id, { now, tz }); const back = H.keepRemovals(O, old); H.migrate(back, { now, tz }); check('a deleted check stays deleted after an old backup', !H.fitHistory(back, { now, tz }).some(r => r.day === gone.day) && H.fitHistory(back, { now, tz }).length === want - 1, { ...info, gone: gone.day }); }
  // A phone from the build of 25 Dec 2026: short rows beside the last answers.
  const R = mk(), r1 = x => Math.round(x * 10) / 10, d0 = NOW - int(40, 200) * DAY, d1 = NOW - int(1, 30) * DAY, w0 = p.waistCm + 3, a0 = rnd() < 0.5, v0 = vo2({ ...p, waistCm: w0 }, a0), bp = d => ({ date: dayOf(d), dated: rnd() < 0.8, sys: int(95, 210), dia: int(50, 92), setting: pick(['clinic', 'home-protocol', null]) });
  const { sex: _s, ...ans } = inputs; R.lg = { fit: { ...ans, date: dayOf(d1) }, fitHistory: [{ date: dayOf(d0), ecrf: r1(v0), band: 'x', age: p.age, waistCm: w0, rhr: p.rhr, version: 'v1' }, { date: dayOf(d1), ecrf: r1(v), band: 'x', age: p.age, waistCm: p.waistCm, rhr: p.rhr, version: 'v1' }], bpHistory: [bp(d0), bp(d1)] };
  if (v0 > 10) {
    const oldR = copy(R); H.migrate(R, { now, tz }); const onceR = JSON.stringify(R); H.migrate(R, { now, tz }); const hr = H.fitHistory(R, { now, tz }), br = H.bpHistory(R, { now, tz });
    check('short rows: each check and reading is there once', hr.length === 2 && br.length === 2 && JSON.stringify(R) === onceR && !R.lg.fitHistory && !R.lg.bpHistory, { ...info, n: hr.length, b: br.length });
    check('short rows: the older result is the one shown that day', hr[0]?.result.status === 'ready' && near(hr[0].result.value, v0), { ...info, status: hr[0]?.result.status, w0, a0 });
    if (rnd() < 0.5) H.correctFit(R, hr[1].id, { ...inputs, rhr: p.rhr + 1 }, { now, tz }); for (const r of hr) H.deleteFit(R, r.id, { now, tz }); for (const r of br) H.deleteMetab(R, r.id, { now, tz });
    const bk = H.keepRemovals(R, oldR); H.migrate(bk, { now, tz }); check('short rows: deleted stays deleted after that build\'s backup', !H.fitHistory(bk, { now, tz }).length && !H.bpHistory(bk, { now, tz }).length, info);
  }
  // Hide from either side.
  H.setFitHidden(B, true); check('hidden on both', H.currentFit(B, { now, tz }).result.status === 'hidden' && lgModel(B, { now, tz }).fit.status === 'hidden', info);
}

for (let i = 0; i < N; i++) testCase(i);
const random = { cases: N, checks: Object.values(count).reduce((a, b) => a + b, 0), failures: Object.values(failed).reduce((a, b) => a + b, 0), skipped: { ...skipped }, byCheck: Object.fromEntries(Object.entries(count).map(([k, n]) => [k, { checked: n, failed: failed[k] || 0 }])) };
// Exact edges, counted apart from the random people.
for (const o of [count, failed, skipped]) for (const k of Object.keys(o)) delete o[k];
const D = (md, mm, vd, vm) => ({ modDays: md, modMinPerDay: mm, vigDays: vd, vigMinPerDay: vm, window: 'usual-year' }); let edges = 0;
for (const sex of ['male', 'female']) for (const age of [20, 43, 74, 90]) for (const act of [D(4, 40, 0, 0), D(5, 32, 0, 0), D(5, 30, 0, 0), D(5, 29, 0, 0), D(0, 0, 3, 20), D(0, 0, 3, 25), D(4, 60, 2, 60), D(0, 0, 0, 0)])
  for (const at of ['2026-11-30T23:59:59', '2026-12-01T00:00:00', '2026-12-25T23:59:59', '2024-02-29T12:00:00'].map(x => new Date(x).getTime())) { edges++; testCase(`edge ${edges}`, { p: { sex, age, waistCm: 87, rhr: 65 }, act, at }); }
const edge = { cases: edges, checks: Object.values(count).reduce((a, b) => a + b, 0), failures: Object.values(failed).reduce((a, b) => a + b, 0), skipped: { ...skipped } };
const out = { what: 'Made-up people only', seed: SEED, zone: tz, seconds: +((Date.now() - t0) / 1000).toFixed(1), random, edge, examples };
if (OUT) writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify(out, null, 1)); process.exit(random.failures || edge.failures ? 1 : 0);
