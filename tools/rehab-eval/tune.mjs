// Tunes the rehab shoulder raise's own rules (EXERCISES.rehabRaise) on the labelled lab reps, the fair way: each
// person is scored with numbers chosen WITHOUT that person (leave-one-person-out, nested), then one final set is chosen
// on everyone for the app. The held-out score is the honest estimate; the final in-app check is run by eval.mjs on the
// real engine. Rules are emulated here per rep from the same projected per-frame signals the engine sees.
// Run: REHAB_SERIES=1 node tools/rehab-eval/tune.mjs [--dir <data>] [--cache <file.json>]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { TASKS, buildRows, FPS } from './eval.mjs';

const args = process.argv.slice(2);
const argv = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const KEYS = ['uiprmd-abd-rehab', 'uiprmd-scap-rehab', 'irds-flex-rehab', 'irds-abd-rehab'];
const cache = argv('--cache');

// ---------- per-rep summaries ----------
const med = a => { const v = a.filter(Number.isFinite).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : NaN; };
const smooth = a => a.map((_, i) => med(a.slice(Math.max(0, i - 4), i + 1))); // the engine's median of the last 5 frames
function summarise(sig) {
  const sh = smooth(sig.shoulder), rest = med(sh.slice(0, 5)), peak = Math.max(...sh.filter(Number.isFinite));
  const first = k => med(sig[k].slice(0, 5));
  const up = sh.map(v => v > rest + 20); // the arm clearly lifted
  const maxDev = (k, sign = 0) => { const b = first(k); let m = 0; sig[k].forEach((v, i) => { if (up[i] && Number.isFinite(v)) m = Math.max(m, sign ? sign * (b - v) : Math.abs(v - b)); }); return m; };
  let elbowMin = 180; sig.elbow.forEach((v, i) => { if (Number.isFinite(v) && sh[i] > 60) elbowMin = Math.min(elbowMin, v); });
  let leanAbs = 0; sig.lean.forEach(v => { if (Number.isFinite(v)) leanAbs = Math.max(leanAbs, v); });
  const lastRest = med(sh.slice(-5));
  return { rest, peak, rise: peak - rest, back: peak - lastRest, dur: sig.shoulder.length / FPS, leanD: maxDev('lean'), tiltD: maxDev('sideTilt'),
    swayD: maxDev('hipXn'), shrugD: maxDev('shrug', 1), elbowMin, leanAbs };
}

let data;
if (cache && existsSync(cache)) data = JSON.parse(readFileSync(cache, 'utf8'));
else {
  process.env.REHAB_SERIES = '1';
  data = [];
  for (const key of KEYS) {
    const task = TASKS.find(t => t.key === key);
    for (const r of buildRows(task)) data.push({ task: key, view: task.view, subj: `${task.ds}:${r.subj}`, pos: r.pos, truth: r.truth, s: summarise(r.sig), shredNow: r.shred.strictClean ? 0 : 1 });
  }
  if (cache) writeFileSync(cache, JSON.stringify(data));
}

// The person's measured range, stood in for by their best lift of this movement in the data (the app measures it with
// the range test before the plan starts). --personal turns it on; without it the default line alone is used.
const PERSONAL = args.includes('--personal');
{ const best = {}; for (const r of data) { const k = `${r.subj}|${r.task}`; best[k] = Math.max(best[k] ?? -1, r.s.peak); } for (const r of data) r.ownMax = best[`${r.subj}|${r.task}`]; }

// ---------- the rules, as numbers ----------
// counted: the arm rose relRise° above where it started and came back down at least half way.
// rr_low: peak below lowFwd (side-on forward raise), lowSide (facing, side raise) or lowScap (facing, scaption raise).
// rr_lean / rr_tilt / rr_body: trunk lean, trunk side-bend or hips moved from the start of the rep by more than the line.
// rr_elbow: elbow bent below elbowMin with the arm past 60°. rr_shrug: shoulder rose towards the ear by more than shrugD.
export const START = { margin: 99, relRise: 25, lowFwd: 90, lowSide: 90, lowScap: 90, leanD: 15, tiltD: 99, swayD: 0.15, elbowMin: 140, shrugD: 99 };
const GRID = {
  margin: [10, 15, 20, 25, 30, 99],
  relRise: [15, 20, 25, 30, 40],
  lowFwd: [80, 90, 100, 110, 120, 130, 140, 150, 160],
  lowSide: [80, 90, 100, 110, 120, 130, 140, 150],
  lowScap: [70, 80, 90, 100, 110, 120],
  leanD: [6, 8, 10, 12, 15, 20, 99],
  tiltD: [5, 8, 10, 15, 20, 99],
  swayD: [0.08, 0.1, 0.15, 0.2, 0.3, 99],
  elbowMin: [0, 110, 120, 130, 140, 150],
  shrugD: [0.04, 0.06, 0.08, 0.1, 0.15, 99],
};
export function flag(r, P) {
  const s = r.s;
  if (!(s.rise >= P.relRise && s.back >= 0.5 * s.rise)) return 1; // not counted
  const line = r.task.includes('scap') ? P.lowScap : r.view === 'side' ? P.lowFwd : P.lowSide;
  // Personal line (bodymap.js): with the person's measured range, their own range less a margin when that is lower.
  if (s.peak < (PERSONAL && r.ownMax != null ? Math.min(line, r.ownMax - P.margin) : line)) return 1;
  if (s.leanD > P.leanD || s.tiltD > P.tiltD || s.swayD > P.swayD || s.shrugD > P.shrugD) return 1;
  if (s.elbowMin < P.elbowMin) return 1;
  return 0;
}
const ba = (rows, pred) => {
  let tp = 0, fn = 0, tn = 0, fp = 0;
  rows.forEach((r, i) => { if (r.truth) pred[i] ? tp++ : fn++; else pred[i] ? fp++ : tn++; });
  return { ba: (tp / (tp + fn || 1) + tn / (tn + fp || 1)) / 2, sens: tp / (tp + fn || 1), spec: tn / (tn + fp || 1), tp, fn, tn, fp };
};
// Objective: the mean balanced accuracy over the four movements (each counts the same, whatever its size).
function score(rows, P) {
  let t = 0, n = 0;
  for (const k of KEYS) { const rs = rows.filter(r => r.task === k); if (!rs.length || new Set(rs.map(r => r.truth)).size < 2) continue; t += ba(rs, rs.map(r => flag(r, P))).ba; n++; }
  return n ? t / n : 0;
}
// Coordinate descent from START: one number at a time, best value on these rows, until nothing improves.
function tune(rows) {
  const P = { ...START }; let best = score(rows, P);
  for (let pass = 0; pass < 6; pass++) {
    let moved = false;
    for (const k of Object.keys(GRID)) for (const v of GRID[k]) {
      const Q = { ...P, [k]: v }, sc = score(rows, Q);
      if (sc > best + 1e-9) { best = sc; P[k] = v; moved = true; }
    }
    if (!moved) break;
  }
  return { P, best };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const people = [...new Set(data.map(r => r.subj))];
  const held = new Array(data.length).fill(0), chosen = [];
  for (const p of people) {
    const { P } = tune(data.filter(r => r.subj !== p)); chosen.push(P);
    data.forEach((r, i) => { if (r.subj === p) held[i] = flag(r, P); });
  }
  const final = tune(data);
  const f = x => `${(100 * x).toFixed(0)}%`;
  console.log('Final numbers (chosen on everyone):', JSON.stringify(final.P));
  console.log('Spread of each number across the held-out folds:');
  for (const k of Object.keys(GRID)) { const v = chosen.map(P => P[k]).sort((a, b) => a - b); console.log(`  ${k.padEnd(9)} ${v[0]}–${v[v.length - 1]} (median ${v[v.length >> 1]})`); }
  const groups = [...KEYS.map(k => [k, r => r.task === k]), ['irds-flex-rehab, patients only', r => r.task === 'irds-flex-rehab' && /:2/.test(r.subj)], ['irds-abd-rehab, patients only', r => r.task === 'irds-abd-rehab' && /:2/.test(r.subj)]];
  console.log('\nBalanced accuracy (held-out = each person scored with numbers chosen without them):');
  for (const [name, sel] of groups) {
    const idx = data.map((r, i) => [r, i]).filter(([r]) => sel(r)), rs = idx.map(([r]) => r);
    const now = ba(rs, rs.map(r => r.shredNow)), h = ba(rs, idx.map(([, i]) => held[i])), fin = ba(rs, rs.map(r => flag(r, final.P)));
    console.log(`  ${name.padEnd(32)} before ${f(now.ba)}  held-out ${f(h.ba)} (sens ${f(h.sens)}, spec ${f(h.spec)})  final-in-sample ${f(fin.ba)}`);
  }
}
