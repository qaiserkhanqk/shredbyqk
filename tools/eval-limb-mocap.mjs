#!/usr/bin/env node
// Phone-on-limb sensor vs lab motion capture, using the SAME-Limb dataset (CC BY 4.0, Tang, Shih, Ren, Liao, Shao; doi 10.57967/hf/9950).
// It runs the dataset's thigh and shin accelerometer readings through Shred's OWN code in js/limb.js (steadyReading,
// sensorResult, tiltFromVertical) and compares the result with the mocap angles recorded at the same time.
//
//   node tools/eval-limb-mocap.mjs <reduced-dir>            table (Markdown)
//   node tools/eval-limb-mocap.mjs <reduced-dir> --json out.json
//
// <reduced-dir> holds one JSON per trial made by tools/samelimb/fetch.sh + reduce.py:
// { t_acc:[s], acc:{RF1..RF4,TA1..TA4:[[x,y,z] m/s²]}, t_mo:[s], angles:[[rKnee,lKnee,rAnkle,lAnkle]], markers:{...} }.
// RF = accelerometer on rectus femoris (front of thigh), TA = tibialis anterior (front of shin), left leg, 100 Hz.
//
// What this is NOT: a test of a phone. These are small accelerometers stuck on muscle bellies, not a phone lying flat on
// the limb, and the person held both at once instead of moving one phone between thigh and shin.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { steadyReading, signedKneeBend, tiltFromVertical, sensorResult, angleBetween } from '../js/limb.js';

const DEG = 180 / Math.PI;
const PAIRS = [1, 2, 3, 4]; // RFk paired with TAk
const STEP_MS = 1000; // one steady window per second, non-overlapping, so readings are not counted twice

export const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, a.length - 1)); };

/** Bland–Altman style summary of errors (sensor − mocap). */
export function agreement(err) {
  const e = err.filter(Number.isFinite);
  if (!e.length) return { n: 0 };
  const b = mean(e), s = sd(e);
  return { n: e.length, mae: mean(e.map(Math.abs)), bias: b, sd: s, lo: b - 1.96 * s, hi: b + 1.96 * s };
}

/** Shin lean from vertical from the knee and ankle markers (mocap Z is up). */
export function shinTiltMocap(knee, ankle) {
  if (![...(knee ?? []), ...(ankle ?? [])].every(Number.isFinite) || knee?.length !== 3 || ankle?.length !== 3) return NaN;
  const v = [knee[0] - ankle[0], knee[1] - ankle[1], knee[2] - ankle[2]];
  const l = Math.hypot(...v);
  return l ? Math.acos(Math.min(1, Math.abs(v[2]) / l)) * DEG : NaN;
}

/**
 * Walk one trial in 1-s windows. For each window where Shred's steadyReading accepts BOTH the thigh and the shin
 * reading, record the sensor knee bend (raw signed), shin tilt, and the mocap median knee angle and shin tilt.
 */
export function steadyWindows(trial, pair) {
  const th = trial.acc['RF' + pair], sh = trial.acc['TA' + pair], t = trial.t_acc;
  const mk = trial.markers, tmo = trial.t_mo;
  const out = [];
  const tEnd = t[t.length - 1] * 1000;
  let i0 = 0, j0 = 0;
  for (let end = t[0] * 1000 + STEP_MS; end <= tEnd; end += STEP_MS) {
    // the last ~1.2 s of samples, as the app keeps a rolling buffer
    while (i0 < t.length && t[i0] * 1000 < end - 1200) i0++;
    const thS = [], shS = [];
    for (let i = i0; i < t.length && t[i] * 1000 <= end; i++) {
      const ms = t[i] * 1000;
      thS.push({ t: ms, x: th[i][0], y: th[i][1], z: th[i][2] });
      shS.push({ t: ms, x: sh[i][0], y: sh[i][1], z: sh[i][2] });
    }
    const a = steadyReading(thS), b = steadyReading(shS);
    if (!a || !b) continue;
    while (j0 < tmo.length && tmo[j0] * 1000 < end - 1000) j0++;
    const kneeMo = [], tiltMo = [];
    for (let j = j0; j < tmo.length && tmo[j] * 1000 <= end; j++) {
      kneeMo.push(trial.angles[j][1]); // left knee flexion
      tiltMo.push(shinTiltMocap(mk['L.Knee'][j], mk['L.Ankle'][j]));
    }
    const km = median(kneeMo);
    if (!Number.isFinite(km)) continue;
    out.push({ end, kneeRaw: signedKneeBend(a, b), tilt: tiltFromVertical(b), kneeMo: km, tiltMo: median(tiltMo), thigh: a, shin: b });
  }
  return out;
}

/**
 * Live knee angle vs mocap, every 0.1 s. The app's live number is unsigned angleBetween (thigh reading vs the shin now);
 * here both sensors are live, smoothed over 0.5 s. Not used for any result in the app.
 */
export function continuousError(trial, pair) {
  const th = trial.acc['RF' + pair], sh = trial.acc['TA' + pair], t = trial.t_acc, tmo = trial.t_mo;
  const W = 50, err = [];
  const avg = (arr, i) => { const s = [0, 0, 0]; const a = Math.max(0, i - W + 1); for (let k = a; k <= i; k++) { s[0] += arr[k][0]; s[1] += arr[k][1]; s[2] += arr[k][2]; } const n = i - a + 1; return { x: s[0] / n, y: s[1] / n, z: s[2] / n }; };
  let j = 0;
  for (let i = W; i < t.length; i += 10) {
    while (j < tmo.length - 1 && tmo[j + 1] <= t[i]) j++;
    const mo = trial.angles[j][1];
    if (!Number.isFinite(mo)) continue;
    err.push(angleBetween(avg(th, i), avg(sh, i)) - mo);
  }
  return err;
}

function load(dir) {
  const trials = [];
  for (const f of readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
    const m = f.match(/^(user\d+)_(.+)_(A\d)\.json$/);
    if (!m) continue;
    trials.push({ subject: m[1], cond: m[2], rep: m[3], ...JSON.parse(readFileSync(join(dir, f), 'utf8').replace(/\bNaN\b/g, 'null')) }); // mocap gaps are written as NaN
  }
  return trials;
}

/** Three tries from a list of steady windows, at about a quarter, half and three quarters of the way through. */
export function threeTries(ws) {
  if (ws.length < 3) return ws.slice();
  return [0.25, 0.5, 0.75].map(f => ws[Math.min(ws.length - 1, Math.floor(f * ws.length))]);
}

export function evaluate(trials) {
  const conds = [...new Set(trials.map(t => t.cond))];
  const subjects = [...new Set(trials.map(t => t.subject))];
  const res = { conds, subjects: subjects.length, pairs: {} };
  for (const p of PAIRS) {
    const per = {};
    for (const c of conds) {
      // Straight-leg standing is the knee-straightening test; every other task is scored as the knee-bend test.
      const kneeTest = c === 'quiet_stand' ? 'kneeExtension' : 'kneeFlexion';
      const knee = [], tilt = [], accepted = [], cont = [], past = [], spreadFlag = [], rows = [];
      for (const s of subjects) {
        const tr = trials.find(t => t.subject === s && t.cond === c); if (!tr) continue;
        const ws = steadyWindows(tr, p);
        const total = Math.floor((tr.t_acc.at(-1) - tr.t_acc[0]) * 1000 / STEP_MS);
        accepted.push(ws.length / Math.max(1, total));
        if (!ws.length) continue;
        const tries = threeTries(ws);
        // The app's own result: sign decided across the tries, median kept, past-straight reported as 0 + pastStraight.
        const r = sensorResult(kneeTest, tries.map(w => [w.thigh, w.shin]));
        const mo = median(tries.map(w => w.kneeMo));
        if (r.ok) {
          knee.push(r.value - mo); past.push(r.pastStraight > 0); spreadFlag.push(r.issues.length > 0);
          rows.push({ subject: s, app: r.value, pastStraight: r.pastStraight, mocap: Math.round(mo * 10) / 10 });
          cont.push(...continuousError(tr, p));
        }
        const a = sensorResult('ankleDorsiflexion', tries.map(w => [w.shin]));
        if (a.ok) tilt.push(a.value - median(tries.map(w => w.tiltMo)));
      }
      per[c] = {
        kneeTest, knee: agreement(knee), shinTilt: agreement(tilt), continuous: agreement(cont),
        acceptedShare: accepted.length ? mean(accepted) : NaN,
        pastStraightShare: past.length ? past.filter(Boolean).length / past.length : NaN,
        spreadFlagShare: spreadFlag.length ? spreadFlag.filter(Boolean).length / spreadFlag.length : NaN,
        mocapKnee: median(rows.map(r => r.mocap)), people: rows,
      };
    }
    res.pairs[p] = per;
  }
  // All four sensor pairs pooled (each person counted once per pair): the headline numbers.
  res.pooled = {};
  for (const c of conds) {
    const k = [], t = [];
    for (const p of PAIRS) {
      const r = res.pairs[p][c];
      for (const row of r.people) k.push(row.app - row.mocap);
    }
    res.pooled[c] = { knee: agreement(k), shinTilt: { mae: mean(PAIRS.map(p => res.pairs[p][c].shinTilt.mae)), bias: mean(PAIRS.map(p => res.pairs[p][c].shinTilt.bias)) } };
  }
  return res;
}

const f1 = v => (Number.isFinite(v) ? v.toFixed(1) : '–');
const pc = v => (Number.isFinite(v) ? (100 * v).toFixed(0) + '%' : '–');
export function table(res) {
  const rows = [];
  const lim = a => (a.n ? `${f1(a.lo)} to ${f1(a.hi)}` : '–');
  rows.push('### Knee angle: the app\'s result (median of 3 steady tries) minus mocap, one value per person per task\n');
  rows.push('| Task (app test) | Mocap knee, median ° | Sensor pair | People | MAE ° | Bias ° | 95% limits ° | Shown as "past straight" | Tries flagged >6° apart |', '|---|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const c of res.conds) for (const p of PAIRS) {
    const r = res.pairs[p][c];
    rows.push(`| ${c} (${r.kneeTest}) | ${f1(r.mocapKnee)} | ${p} | ${r.knee.n ?? 0} | ${f1(r.knee.mae)} | ${f1(r.knee.bias)} | ${lim(r.knee)} | ${pc(r.pastStraightShare)} | ${pc(r.spreadFlagShare)} |`);
  }
  rows.push('\n### Shin lean (the knee-to-wall ankle formula) minus mocap shin lean from the knee and ankle markers\n');
  rows.push('| Task | Sensor pair | People | MAE ° | Bias ° | 95% limits ° |', '|---|---:|---:|---:|---:|---:|');
  for (const c of res.conds) for (const p of PAIRS) { const a = res.pairs[p][c].shinTilt; rows.push(`| ${c} | ${p} | ${a.n ?? 0} | ${f1(a.mae)} | ${f1(a.bias)} | ${lim(a)} |`); }
  rows.push('\n### Other checks\n');
  rows.push('| Task | Sensor pair | 1-s windows accepted as steady | Live knee angle every 0.1 s: MAE ° | bias ° | 95% limits ° |', '|---|---:|---:|---:|---:|---:|');
  for (const c of res.conds) for (const p of PAIRS) { const r = res.pairs[p][c]; rows.push(`| ${c} | ${p} | ${pc(r.acceptedShare)} | ${f1(r.continuous.mae)} | ${f1(r.continuous.bias)} | ${lim(r.continuous)} |`); }
  rows.push('\n### Pooled over the four sensor pairs\n');
  rows.push('| Task | Knee: readings | MAE ° | Bias ° | 95% limits ° | Shin lean: MAE ° | Bias ° |', '|---|---:|---:|---:|---:|---:|---:|');
  for (const c of res.conds) { const r = res.pooled[c]; rows.push(`| ${c} | ${r.knee.n} | ${f1(r.knee.mae)} | ${f1(r.knee.bias)} | ${lim(r.knee)} | ${f1(r.shinTilt.mae)} | ${f1(r.shinTilt.bias)} |`); }
  return rows.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = process.argv[2];
  if (!dir) { console.error('usage: node tools/eval-limb-mocap.mjs <reduced-dir> [--json out.json]'); process.exit(1); }
  const res = evaluate(load(dir));
  const ji = process.argv.indexOf('--json');
  if (ji > 0) writeFileSync(process.argv[ji + 1], JSON.stringify(res, null, 1));
  console.log(`${res.subjects} people, tasks: ${res.conds.join(', ')}`);
  console.log(table(res));
}
