// Train small models from the marked clips, and check them on people they never saw. 31 Dec 2026 (QK: "train our models
// with our models … for everything", then "build everything").
// Usage: 1. node tools/clip-mark-import.mjs <clips-to-train-….json>      2. node tools/learn-train.mjs [~/shred-eval-data/learn]
//
// What it learns:
//  - angles:  how far off the camera is, per test, against a measuring tool. The phone-on-limb reading may teach too, at
//             half weight; it is never used to mark the result.
//  - faults:  per exercise and fault, from how the joints moved in each rep, against what the coach marked.
// How it is kept honest:
//  - a person is wholly in train/ or test/ (js/clip-mark.js sideOf); choices are made inside train/ by leaving out one
//    person at a time; test/ is only read after that. Every run reads it again, so the count of runs is kept and shown:
//    many tries on the same few people will find a "better" by luck. New people settle it;
//  - each person counts the same, however many clips they have, and most of them must gain. Angles: nobody clearly worse. Faults: no more than a third of people worse;
//  - the same human marked on two phones gets two codes and could sit on both sides: mark each person on one phone;
//  - "can't tell", clips whose reps the app miscounted, and answers judged by eye where a tool is needed are left out;
//  - too little data gives "not enough yet", never a model;
//  - it writes a report and a file beside the clips. It NEVER changes the app: a better model ships only as reviewed code.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { framesFromSession } from '../js/diagnostics.js';
import { exFor } from '../js/library.js';
import { sideOf } from '../js/clip-mark.js';
import { isScan, groups } from '../js/clip-scan.js';
import { runSet } from './lib/motion-run.mjs';

/** [J] The least data worth reading anything into. A few people in one gym: a start, not proof. */
export const NEED = Object.freeze({ trainPeople: 5, testPeople: 3, trainAngles: 15, testAngles: 10, trainEach: 20, testEach: 8, gainDeg: 1, gainF1: 0.05, mostPeople: 2 / 3, worseDeg: 2 });
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, ppl = rows => [...new Set(rows.map(r => r.person))];
const r2 = v => Math.round(v * 100) / 100, fin = Number.isFinite;

/* ---------- Angles ---------- */
/** One row per measured angle: x = what the camera said, y = the tool's value (truth) or the phone's (teacher). */
export function angleRows(clips) {
  const out = [];
  for (const c of clips) for (const a of c.answers || []) {
    if (a.type !== 'measure' || a.unit !== '°' || !fin(a.value)) continue;
    const t = (c.truths || []).find(x => x.key === a.key), base = a.key.split(':')[0], test = !c.kind || c.kind === 'rom' ? base : `${c.kind} ${base}`; // a landing knee and a single-leg squat knee are two tests
    if (t && t.verdict !== 'cant-tell' && t.how === 'tool' && fin(t.value)) { out.push({ test, person: c.person, x: a.value, y: t.value, w: 1, truth: true }); continue; }
    const s = (c.readings || []).find(r => r.model === 'phone on limb')?.answers?.[a.key];
    if (fin(s)) out.push({ test, person: c.person, x: a.value, y: s, w: 0.5, truth: false });
  }
  return out;
}
const W = rows => rows.reduce((s, r) => s + r.w, 0), wm = (rows, f) => rows.reduce((s, r) => s + r.w * f(r), 0) / W(rows);
export const FITS = {
  none: () => ({ a: 0, b: 1 }),
  shift: rows => ({ a: wm(rows, r => r.y - r.x), b: 1 }),
  // The slope is pulled towards 1 (no change), so a few odd readings cannot bend it.
  line: rows => { const mx = wm(rows, r => r.x), my = wm(rows, r => r.y), sxx = rows.reduce((s, r) => s + r.w * (r.x - mx) ** 2, 0), sxy = rows.reduce((s, r) => s + r.w * (r.x - mx) * (r.y - my), 0), k = 100 * W(rows) / rows.length; const b = (sxy + k) / (sxx + k); return { a: my - b * mx, b }; },
};
const errs = (rows, m) => rows.map(r => Math.abs(m.a + m.b * r.x - r.y));
/** Average error of each person, so one person with many clips cannot speak for everyone. */
const each = (rows, m) => ppl(rows).map(p => mean(errs(rows.filter(r => r.person === p), m)));
export function trainAngle(train, test) {
  const people = ppl(train), truthTrain = train.filter(r => r.truth), mark = test.filter(r => r.truth);
  const have = { trainPeople: ppl(truthTrain).length, trainMeasured: truthTrain.length, taughtByPhone: train.length - truthTrain.length, testPeople: ppl(mark).length, testMeasured: mark.length };
  if (have.trainPeople < NEED.trainPeople || truthTrain.length < NEED.trainAngles || have.testPeople < NEED.testPeople || mark.length < NEED.testAngles) return { verdict: 'not enough yet', have };
  const score = {};
  for (const [id, fit] of Object.entries(FITS)) score[id] = mean(people.flatMap(p => { const held = truthTrain.filter(r => r.person === p), rest = train.filter(r => r.person !== p); return held.length ? [mean(errs(held, fit(rest)))] : []; }));
  const pick = Object.keys(FITS).reduce((a, b) => (score[b] < score[a] - 0.25 ? b : a)); // [J] a bigger model must earn it
  const m = FITS[pick](train), before = each(mark, FITS.none()), after = each(mark, m), gained = after.filter((v, i) => v < before[i]).length, worse = after.filter((v, i) => v > before[i] + NEED.worseDeg).length;
  const better = pick !== 'none' && mean(before) - mean(after) >= NEED.gainDeg && gained >= NEED.mostPeople * after.length && !worse && Math.max(...after) <= Math.max(...before);
  return { verdict: better ? 'better' : 'no better', pick, model: { a: r2(m.a), b: r2(m.b) }, before: r2(mean(before)), after: r2(mean(after)), worstBefore: r2(Math.max(...before)), worstAfter: r2(Math.max(...after)), peopleBetter: gained, peopleWorse: worse, have };
}

/* ---------- Faults ---------- */
/** One row per rep: how each joint number moved (lowest, highest, middle), the coach's marks and what the app said. */
export function repRows(clip, label) {
  const ex = exFor(label.exercise); if (!ex) return [];
  const track = [], run = runSet(framesFromSession(clip), ex, { w: clip.meta?.w || 720, h: clip.meta?.h || 1280, onFrame: (t, m) => { const o = {}; for (const [k, v] of Object.entries(m)) if (fin(v)) o[k] = v; track.push([t, o]); } });
  if (run.reps.length !== label.reps) return []; // rep numbers would not line up with the coach's
  let from = -Infinity;
  return run.reps.map((r, i) => {
    const part = track.filter(([t]) => t > from && t <= r.t).map(x => x[1]), x = {}; from = r.t;
    for (const k of new Set(part.flatMap(o => Object.keys(o)))) { const v = part.map(o => o[k]).filter(fin).sort((a, b) => a - b); if (v.length < 3) continue; x[k + '.lo'] = v[Math.floor(v.length * 0.05)]; x[k + '.hi'] = v[Math.ceil(v.length * 0.95) - 1]; x[k + '.mid'] = v[v.length >> 1]; }
    return { exercise: label.exercise, person: label.person ?? clip.person, x, app: new Set([...r.faults, ...r.checks]), marked: new Set(Object.entries(label.faults || {}).filter(([, reps]) => reps.includes(i + 1)).map(([id]) => id)), open: new Set(label.unsettled || []),
      // A fault nobody spoke about is "not there" only when the coach was asked for everything the app missed.
      known: id => !!label.allFaults || !!label.faults?.[id] || (clip.truths || []).some(t => t.key === 'fault:' + id && t.verdict !== 'cant-tell') };
  });
}
/** Logistic model: numbers put on one scale from the training rows only, pulled towards zero (lam), both classes equal weight. */
export function fitLogit(rows, lam) {
  const keys = Object.keys(rows[0].x).filter(k => rows.every(r => fin(r.x[k]))), mu = keys.map(k => mean(rows.map(r => r.x[k]))), sd = keys.map((k, j) => Math.sqrt(mean(rows.map(r => (r.x[k] - mu[j]) ** 2))) || 1);
  const X = rows.map(r => keys.map((k, j) => (r.x[k] - mu[j]) / sd[j])), pos = rows.filter(r => r.y).length, cw = [rows.length / (2 * (rows.length - pos)), rows.length / (2 * pos)];
  const w = keys.map(() => 0); let b = 0; const step = 1 / (0.25 * (keys.length + 1) * Math.max(...cw) + lam);
  for (let it = 0; it < 600; it++) {
    const g = keys.map(() => 0); let gb = 0;
    X.forEach((x, i) => { const z = b + x.reduce((s, v, j) => s + v * w[j], 0), e = (1 / (1 + Math.exp(-z)) - rows[i].y) * cw[rows[i].y] / rows.length; gb += e; x.forEach((v, j) => { g[j] += e * v; }); });
    b -= step * gb; for (let j = 0; j < w.length; j++) w[j] -= step * (g[j] + lam * w[j] / rows.length);
  }
  return { keys, mu, sd, w, b };
}
/** null when a number the model needs was not seen: then the app's own rule stands. */
export const says = (m, x) => { let z = m.b; for (let j = 0; j < m.keys.length; j++) { const v = x[m.keys[j]]; if (!fin(v)) return null; z += (v - m.mu[j]) / m.sd[j] * m.w[j]; } return z > 0 ? 1 : 0; };
export function marks(rows, guess) { let tp = 0, fp = 0, fn = 0, tn = 0; for (const r of rows) { const g = guess(r); if (r.y) g ? tp++ : fn++; else g ? fp++ : tn++; } return { f1: tp ? r2(2 * tp / (2 * tp + fp + fn)) : 0, caught: tp, missed: fn, falseAlarms: fp, clean: tn }; }
export function trainFault(train, test) {
  const n = (rows, y) => rows.filter(r => r.y === y).length, have = { trainPeople: ppl(train).length, trainWith: n(train, 1), trainWithout: n(train, 0), testPeople: ppl(test).length, testWith: n(test, 1), testWithout: n(test, 0) };
  if (have.trainPeople < NEED.trainPeople || have.testPeople < NEED.testPeople || Math.min(have.trainWith, have.trainWithout) < NEED.trainEach || Math.min(have.testWith, have.testWithout) < NEED.testEach) return { verdict: 'not enough yet', have };
  const app = r => r.app, guess = m => r => says(m, r.x) ?? r.app;
  const inTrain = lam => { const got = []; for (const p of ppl(train)) { const rest = train.filter(r => r.person !== p); if (new Set(rest.map(r => r.y)).size < 2) return -1; const m = fitLogit(rest, lam); got.push(...train.filter(r => r.person === p).map(r => ({ y: r.y, g: guess(m)(r) }))); } return marks(got, r => r.g).f1; };
  const tried = [1, 10, 100].map(lam => ({ lam, f1: inTrain(lam) })).sort((a, b) => b.f1 - a.f1 || b.lam - a.lam)[0], rules = marks(train, app).f1;
  const m = fitLogit(train, tried.lam), before = marks(test, app), after = marks(test, guess(m));
  const wrong = f => ppl(test).map(p => test.filter(r => r.person === p && f(r) !== r.y).length), w0 = wrong(app), w1 = wrong(guess(m)), worse = w1.filter((v, i) => v > w0[i]).length;
  const better = tried.f1 > rules && after.f1 >= before.f1 + NEED.gainF1 && after.falseAlarms <= before.falseAlarms && after.missed <= before.missed && worse <= (1 - NEED.mostPeople) * w1.length;
  return { verdict: better ? 'better' : 'no better', before, after, peopleWorse: worse, inTrain: tried, model: m, have };
}

/* ---------- Reading the folder ---------- */
export function readSide(dir, side) {
  const at = join(dir, side); if (!existsSync(at)) return { clips: [], labels: [] };
  const clips = readdirSync(at).filter(f => f.endsWith('.json') && f !== 'labels.json').map(f => ({ file: f, ...JSON.parse(readFileSync(join(at, f), 'utf8')) }));
  for (const c of clips) if (sideOf(c.person) !== side) throw new Error(`${c.file} is in ${side}/ but its person belongs on the other side. Import the clips again.`);
  const l = join(at, 'labels.json'); return { clips, labels: existsSync(l) ? JSON.parse(readFileSync(l, 'utf8')) : [] };
}
export function trainAll(tr, te, people = []) {
  // 1 Jan 2027: posture, face and hair are counted, never trained on, until the fair test has been done and its pass marks set. NEED below is far too few people for a face.
  const held = [...tr.clips, ...te.clips].filter(c => isScan(c.kind)), only = s => ({ ...s, clips: s.clips.filter(c => !isScan(c.kind) && !c.fair) }); // fair: agreed to testing only
  tr = only(tr); te = only(te);
  const out = { angles: {}, faults: {}, skipped: 0, ...(held.length ? { scans: groups(held, people) } : {}) }, A = angleRows(tr.clips), B = angleRows(te.clips);
  for (const id of new Set([...A, ...B].map(r => r.test))) out.angles[id] = trainAngle(A.filter(r => r.test === id), B.filter(r => r.test === id));
  const reps = s => s.labels.flatMap(l => { const c = s.clips.find(x => x.file === l.file), rows = c ? repRows(c, l) : []; if (!rows.length) out.skipped++; return rows; });
  const R = reps(tr), T = reps(te);
  for (const ex of new Set([...R, ...T].map(r => r.exercise))) for (const id of new Set([...R, ...T].filter(r => r.exercise === ex).flatMap(r => [...r.marked, ...r.app]))) {
    const pick = rows => rows.filter(r => r.exercise === ex && !r.open.has(id) && r.known(id)).map(r => ({ person: r.person, x: r.x, y: r.marked.has(id) ? 1 : 0, app: r.app.has(id) ? 1 : 0 }));
    out.faults[`${ex} / ${id}`] = trainFault(pick(R), pick(T));
  }
  return out;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = resolve(process.argv[2] || join(homedir(), 'shred-eval-data/learn')), tr = readSide(dir, 'train'), te = readSide(dir, 'test');
  if (!tr.clips.length && !te.clips.length) { console.log(`No clips in ${dir}. Mark some in the app (Settings > App health > Teach the app), export them, then run tools/clip-mark-import.mjs.`); process.exit(0); }
  const folk = join(dir, 'people.json'), out = trainAll(tr, te, existsSync(folk) ? JSON.parse(readFileSync(folk, 'utf8')) : []), H = o => Object.entries(o || {}).map(([k, v]) => `${k} ${v}`).join(', ');
  for (const [k, g] of Object.entries(out.scans || {})) if (g.scans) console.log(`${k}: ${g.scans} scans from ${g.people} people, ${g.settled} settled. Kept for the fair test, not trained on.`);
  console.table(Object.entries(out.angles).map(([test, r]) => ({ test, result: r.verdict, 'off by, now (°)': r.before ?? '', 'off by, trained (°)': r.after ?? '', data: H(r.have) })));
  console.table(Object.entries(out.faults).map(([fault, r]) => ({ fault, result: r.verdict, 'app now': r.before?.f1 ?? '', trained: r.after?.f1 ?? '', data: H(r.have) })));
  if (out.skipped) console.log(`${out.skipped} lifting clips left out: the app counted a different number of reps from the coach.`);
  const at = join(dir, 'trained.json'), runs = (existsSync(at) ? JSON.parse(readFileSync(at, 'utf8')).runs || 0 : 0) + 1;
  writeFileSync(at, JSON.stringify({ at: new Date().toISOString(), runs, need: NEED, ...out }, null, 1));
  if (runs > 1) console.log(`Run ${runs} on these test people. The more runs, the more a "better" may be luck: check it on new people.`);
  console.log('Saved trained.json beside the clips. The app is unchanged. A few people are a start, not proof.');
}
