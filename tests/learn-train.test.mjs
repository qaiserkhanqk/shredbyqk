// The training step for marked clips (tools/learn-train.mjs): it must learn what is there, and refuse what is not. 31 Dec 2026.
// The numbers here are made up to test the arithmetic. They say nothing about how well the camera reads people.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../tools/learn-train.mjs';
let n = 0; const t = (name, f) => { f(); n++; console.log('ok  ', name); };
let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, jit = k => (rnd() - 0.5) * 2 * k;
const angles = (people, per, off, truth = true) => people.flatMap(p => Array.from({ length: per }, () => { const y = 60 + rnd() * 70; return { test: 'kneeFlexion', person: p, x: off(y) + jit(2), y, w: truth ? 1 : 0.5, truth }; }));
const P = (a, k) => Array.from({ length: k }, (_, i) => a + i);

t('a camera that always reads 12° low is put right on people it never saw', () => { const r = T.trainAngle(angles(P('a', 6), 5, y => y - 12), angles(P('b', 4), 5, y => y - 12)); assert.equal(r.verdict, 'better'); assert.ok(r.after < 3 && r.before > 10, JSON.stringify(r)); });
t('a camera that is already right is left alone', () => { const r = T.trainAngle(angles(P('a', 6), 5, y => y), angles(P('b', 4), 5, y => y)); assert.equal(r.verdict, 'no better'); });
t('a fix that only suits the training people is refused', () => { const r = T.trainAngle(angles(P('a', 6), 5, y => y - 12), angles(P('b', 4), 5, y => y + 6)); assert.equal(r.verdict, 'no better'); assert.ok(r.after > r.before); });
t('too few people or readings gives no model', () => { for (const [a, b] of [[angles(P('a', 4), 9, y => y - 12), angles(P('b', 4), 5, y => y)], [angles(P('a', 6), 2, y => y), angles(P('b', 4), 5, y => y)], [angles(P('a', 6), 5, y => y), angles(P('b', 2), 9, y => y)], [[], []]]) { const r = T.trainAngle(a, b); assert.equal(r.verdict, 'not enough yet'); assert.equal(r.model, undefined); } });
t('phone readings alone never count as proof', () => { const r = T.trainAngle(angles(P('a', 9), 9, y => y - 12, false), angles(P('b', 9), 9, y => y - 12, false)); assert.equal(r.verdict, 'not enough yet'); assert.equal(r.have.trainMeasured, 0); assert.equal(r.have.taughtByPhone, 81); });
t('phone readings do not change how the result is marked', () => { const tr = angles(P('a', 6), 5, y => y - 12), te = angles(P('b', 4), 5, y => y - 12); assert.equal(T.trainAngle(tr, [...te, ...angles(P('c', 5), 9, y => y + 40, false)]).before, T.trainAngle(tr, te).before); });
// The independent review's case, 31 Dec 2026: one person with many readings must not speak for two others.
t('a fix that helps one person with many clips and hurts two others is refused', () => { const r = T.trainAngle(angles(P('a', 6), 5, y => y - 12), [...angles(['b0'], 8, y => y - 12), ...angles(['b1', 'b2'], 1, y => y)]); assert.equal(r.verdict, 'no better', JSON.stringify(r)); assert.equal(r.peopleWorse, 2); });
const clip = (o = {}) => ({ person: 'P01', answers: [{ key: 'kneeFlexion:L', type: 'measure', unit: '°', value: 100 }], truths: [{ key: 'kneeFlexion:L', verdict: 'wrong', value: 112, how: 'tool' }], readings: [{ model: 'camera', answers: { 'kneeFlexion:L': 100 } }, { model: 'phone on limb', answers: { 'kneeFlexion:L': 110 } }], ...o });
t('a tool value beats the phone; "can\'t tell" and by-eye fall back to the phone; neither gives nothing', () => {
  assert.deepEqual(T.angleRows([clip()]).map(r => [r.test, r.x, r.y, r.truth]), [['kneeFlexion', 100, 112, true]]);
  for (const x of [{ verdict: 'cant-tell', value: null, how: 'eye' }, { verdict: 'wrong', value: 112, how: 'eye' }]) assert.deepEqual(T.angleRows([clip({ truths: [{ key: 'kneeFlexion:L', ...x }] })]).map(r => [r.y, r.truth, r.w]), [[110, false, 0.5]]);
  assert.equal(T.angleRows([clip({ truths: [], readings: [] })]).length, 0); });

t('a landing knee and a single-leg squat knee are not trained together', () => { const c = kind => clip({ kind, answers: [{ key: 'kneeL', type: 'measure', unit: '°', value: 10 }], truths: [{ key: 'kneeL', verdict: 'wrong', value: 14, how: 'tool' }] }); assert.deepEqual(T.angleRows([c('land'), c('sls'), clip({ kind: 'rom' })]).map(r => r.test), ['land kneeL', 'sls kneeL', 'kneeFlexion']); });

const reps = (people, per, app, sign = 1) => people.flatMap(p => Array.from({ length: per }, (_, i) => { const y = i % 2, x = { 'knee.lo': 80 + jit(8), 'gap.hi': sign * (y ? 0.3 : 0.1) + jit(0.05), 'junk.mid': jit(1) }; return { person: p, x, y, app: app(y, i) }; }));
const poor = (y, i) => (i % 5 === 0 ? 1 - y : i % 7 === 0 ? 0 : y);
t('a fault the app often gets wrong is learned and holds on new people', () => { const r = T.trainFault(reps(P('a', 6), 12, poor), reps(P('b', 4), 12, poor)); assert.equal(r.verdict, 'better', JSON.stringify({ ...r, model: 0 })); assert.ok(r.after.f1 >= 0.95); });
t('it is refused when the app is already right, or when new people move differently', () => { assert.equal(T.trainFault(reps(P('a', 6), 12, y => y), reps(P('b', 4), 12, y => y)).verdict, 'no better'); assert.equal(T.trainFault(reps(P('a', 6), 12, poor), reps(P('b', 4), 12, poor, -1)).verdict, 'no better'); });
t('it is refused when marks are random', () => { const mix = rows => rows.map(r => ({ ...r, y: rnd() > 0.5 ? 1 : 0 })); assert.equal(T.trainFault(mix(reps(P('a', 8), 14, poor)), mix(reps(P('b', 5), 14, poor))).verdict, 'no better'); });
t('too few reps with the fault gives no model', () => assert.equal(T.trainFault(reps(P('a', 6), 4, poor), reps(P('b', 4), 12, poor)).verdict, 'not enough yet'));
t('a number the camera could not see leaves the app\'s own answer', () => { const m = T.fitLogit(reps(P('a', 6), 12, poor), 1); assert.equal(T.says(m, { 'knee.lo': 80 }), null); });
t('nothing in the app reads the trained file', () => { for (const f of ['index.html', 'sw.js', 'js/app.js', 'js/clip-mark.js', 'js/clip-mark-ui.js']) assert.equal(/learn-train|trained\.json/.test(readFileSync(f, 'utf8')), false, f); });
// The same path a real clip takes: body points → the live coach's own code → one row per rep.
const { makeSet } = await import('../tools/lib/motion-synth.mjs');
const set = makeSet({ pattern: 'squat', reps: Array.from({ length: 4 }, () => ({})), cam: { yaw: 90, dist: 3 }, seed: 3 });
const film = { person: 'P01', meta: { w: 720, h: 1280, exercise: 'squat' }, frames: set.frames.map(f => ({ t: Math.round(f.t), p: f.px.map(q => [q.x, q.y, q.v]) })) }, lab = { exercise: 'squat', reps: 4, faults: { sq_valgus: [2] }, unsettled: ['sq_heels'], allFaults: true };
t('a clip becomes one row per rep, with its marks on the right rep', () => { const r = T.repRows(film, lab); assert.equal(r.length, 4); assert.deepEqual(r.map(x => x.marked.has('sq_valgus')), [false, true, false, false]); assert.ok(r.every(x => Number.isFinite(x.x['knee.lo']) && x.x['knee.lo'] < x.x['knee.hi'] && x.open.has('sq_heels'))); });
t('a fault nobody spoke about is unknown, unless the coach was asked for everything', () => { const k = (l, c = {}) => T.repRows({ ...film, ...c }, l)[0].known('sq_lean'); assert.equal(k(lab), true); assert.equal(k({ ...lab, allFaults: false }), false); assert.equal(k({ ...lab, allFaults: false }, { truths: [{ key: 'fault:sq_lean', verdict: 'wrong', value: false }] }), true); });
t('a clip whose reps the app counted differently is left out', () => assert.equal(T.repRows(film, { ...lab, reps: 5 }).length, 0));
t('the whole run works on an empty folder and on a thin one', () => { assert.deepEqual(T.trainAll({ clips: [], labels: [] }, { clips: [], labels: [] }), { angles: {}, faults: {}, skipped: 0 }); const o = T.trainAll({ clips: [{ ...film, file: 'a.json' }], labels: [{ ...lab, file: 'a.json', person: 'P01' }] }, { clips: [], labels: [] }); assert.equal(o.faults['squat / sq_valgus'].verdict, 'not enough yet'); assert.equal(o.faults['squat / sq_heels']?.have.trainWithout ?? 0, 0); });
const { rememberRemoved, dropRemoved } = await import('../tools/clip-mark-import.mjs'), { mkdtempSync, writeFileSync, existsSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
t('a removed person stays removed, and what was trained on them goes too', () => { const d = mkdtempSync(join(tmpdir(), 'learn-')); try { writeFileSync(join(d, 'trained.json'), '{}'); assert.ok(rememberRemoved(d, ['P100001']).has('P100001')); assert.equal(existsSync(join(d, 'trained.json')), false); writeFileSync(join(d, 'trained.json'), '{}'); assert.ok(rememberRemoved(d, []).has('P100001'), 'an old export without the list'); assert.equal(existsSync(join(d, 'trained.json')), true); } finally { rmSync(d, { recursive: true }); } });
console.log(`learn-train: ${n} checks pass`);
