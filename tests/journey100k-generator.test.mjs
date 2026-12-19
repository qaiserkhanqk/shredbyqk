// journey100k generator tests (client-journey brief, "Required simulation after the fixes", 19 Dec 2026).
//   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/journey100k-generator.test.mjs
// Proves: a fixed seed gives the same scenarios on every run and in every time zone; 100,000 scenarios are distinct;
// the female share is exactly 70% (by construction, per block of 100); every stratum the brief names is populated;
// the calendar helpers agree with Date; and Node re-reads TZ when it is assigned (the worker relies on it).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as G from '../tools/journey100k/generator.mjs';

let pass = 0, fail = 0;
const ok = (name, fn) => { try { fn(); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '\n   ', String(e.message).split('\n')[0]); } };
const digest = xs => crypto.createHash('sha256').update(xs.map(G.keyOf).join('\n')).digest('hex');

const N = 100000;
const all = [...G.scenarios(N)];

ok('a fixed seed reproduces the same scenarios', () => {
  assert.equal(digest([...G.scenarios(3000)]), digest(all.slice(0, 3000)));
  assert.deepEqual(G.scenario(12345), G.scenario(12345));
  assert.deepEqual(G.scenarioAt(777), all[777]);
});
ok('a different seed gives different scenarios', () => {
  assert.notEqual(digest([...G.scenarios(500, 1)]), digest(all.slice(0, 500)));
});
ok('generation does not depend on the host time zone', () => {
  const before = digest(all.slice(0, 2000)), tz = process.env.TZ;
  process.env.TZ = 'Pacific/Kiritimati';
  const after = digest([...G.scenarios(2000)]);
  process.env.TZ = tz;
  assert.equal(after, before);
});
ok(`${N} scenarios are distinct`, () => {
  assert.equal(all.length, N);
  assert.equal(new Set(all.map(G.keyOf)).size, N);
  assert.equal(new Set(all.map(s => s.id)).size, N);
});
ok('70% female, 28% male, 2% not stated: exact per block of 100', () => {
  for (let b = 0; b < N; b += 100) {
    const xs = all.slice(b, b + 100), f = xs.filter(s => s.persona.sex === 'female').length, m = xs.filter(s => s.persona.sex === 'male').length;
    assert.equal(f, 70, `block ${b}`); assert.equal(m, 28, `block ${b}`);
  }
});
ok('every decision family has an equal share (exact per block)', () => {
  const F = G.FAMILIES.length, full = Math.floor(N / F) * F, c = {};
  for (const s of all.slice(0, full)) c[s.family] = (c[s.family] || 0) + 1;
  assert.deepEqual(Object.keys(c).sort(), [...G.FAMILIES].sort());
  for (const f of G.FAMILIES) assert.equal(c[f], full / F, f);
});
const values = (f) => new Set(all.map(f));
ok('every segment the brief names is populated', () => {
  for (const s of ['new', 'returning', 'older', 'busy', 'lowconn', 'injury', 'athlete', 'private', 'nowearable']) assert.ok(values(s => s.persona.segment).has(s), s);
  assert.ok(all.some(s => s.persona.private && s.persona.segment !== 'private'), 'private mode also outside the private segment');
  assert.ok(all.every(s => s.persona.segment !== 'nowearable' || s.persona.wearable === 'none'), 'wearable-free means no wearable');
  assert.ok(all.every(s => s.persona.segment !== 'older' || s.persona.age >= 60));
});
ok('time zones: Karachi, Dubai and travel between them and beyond', () => {
  const tz = values(s => s.persona.tz), modes = values(s => s.persona.tzMode);
  for (const z of ['Asia/Karachi', 'Asia/Dubai', 'Europe/London', 'Asia/Riyadh']) assert.ok(tz.has(z), z);
  for (const m of ['karachi', 'dubai', 'travel']) assert.ok(modes.has(m), m);
  assert.ok(all.filter(s => s.persona.tzMode === 'travel').every(s => s.persona.tz !== s.persona.home), 'travel means a different zone');
});
ok('languages, devices, wearables, connectivity, diets, restrictions populated', () => {
  for (const [f, xs] of [[s => s.persona.lang, ['en', 'ur', 'roman-ur']], [s => s.persona.device, G.DEVICES.map(x => x[0])], [s => s.persona.wearable, ['none', 'watch', 'ring', 'phone']],
    [s => s.persona.conn, ['online', 'flaky', 'offline']], [s => s.persona.diet, G.DIETS.map(x => x[0])], [s => s.persona.restriction, G.RESTRICTIONS.map(x => x[0])]]) {
    const v = values(f); for (const x of xs) assert.ok(v.has(x), x);
  }
  const av = new Set(all.flatMap(s => s.persona.avoid)); for (const a of G.AVOIDS) assert.ok(av.has(a), a);
});
ok('journey stages: day one, week one, months 1/3/6/12 and three-year histories', () => {
  const st = values(s => s.stage); for (const [s] of G.STAGES) assert.ok(st.has(s), s);
  assert.ok(all.filter(s => s.stage === 'y3').length > 5000);
});
ok('journey events the brief names are all present', () => {
  const ev = values(s => s.event);
  for (const e of ['double-day', 'travel', 'short-sleep', 'declined-tool', 'opt-out', 'goal-reached', 'voluntary-pause', 'account-switch', 'urgent-restriction', 'correction', 'rest-day', 'normal']) assert.ok(ev.has(e), e);
});
ok('data quality strata present (legacy dates, duplicates, invalid, demo, stale, mixed source, offline)', () => {
  const q = values(s => s.quality); for (const x of ['clean', 'legacy-date', 'duplicates', 'invalid-mixed', 'demo-mixed', 'stale', 'mixed-source', 'offline']) assert.ok(q.has(x), x);
});
ok('clock spans month and year boundaries and every hour', () => {
  const months = values(s => `${s.clock.y}-${s.clock.m}`), hours = values(s => s.clock.h);
  assert.ok(months.has('2026-11') && months.has('2026-12') && months.has('2027-1') && months.has('2027-2'));
  for (let h = 0; h < 24; h++) assert.ok(hours.has(h), 'hour ' + h);
  assert.ok(all.some(s => s.clock.m === 12 && s.clock.d === 31) && all.some(s => s.clock.m === 1 && s.clock.d === 1));
});
ok('civil date helpers agree with Date.UTC for three years', () => {
  let c = { y: 2026, m: 1, d: 1 };
  for (let k = 0; k < 1100; k++) {
    const u = new Date(Date.UTC(2026, 0, 1 + k));
    assert.equal(G.iso(c), u.toISOString().slice(0, 10)); assert.equal(G.weekdayOf(c), u.getUTCDay());
    c = G.civilAdd(c, 1);
  }
  assert.deepEqual(G.civilAdd({ y: 2027, m: 1, d: 3 }, -5), { y: 2026, m: 12, d: 29 });
});
ok('Node re-reads TZ when assigned (each worker batch sets its own zone)', () => {
  const t = Date.UTC(2026, 11, 19, 20), keep = process.env.TZ;
  process.env.TZ = 'Asia/Karachi'; const k = new Date(t).getHours();
  process.env.TZ = 'Asia/Dubai'; const d = new Date(t).getHours();
  process.env.TZ = keep;
  assert.equal(k, 1); assert.equal(d, 0);
});

console.log(`journey100k-generator: ${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
