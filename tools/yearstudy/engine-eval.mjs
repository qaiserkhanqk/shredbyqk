// Year-study comparison: A the app's current pattern finder (host flags recorded by the QK-Year-Study replay),
// B a simple fixed rule (all history, equal weight, no forgetting) and C the new personal model (js/personal-model.js).
// Input: a folder of PKxxxx.json.gz day files from QK-Year-Study (invented people; never committed to this repo).
//   node tools/yearstudy/engine-eval.mjs <work-dir> [out.json]
// ANSWER=0.6 (env): only that share of missed days is told to the model (the person tapped "Skipping today"); the rest
// stay silent (no label), as on the phone. Predictions are still scored against what really happened. Default 1.
// Every prediction is made before that day's outcome is read. IDs alternate in blocks of four (each block holds all four sleep groups): blocks 1, 3, 5... = development, 2, 4, 6... = evaluation.
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { performance } from 'node:perf_hooks';
import * as PM from '../../js/personal-model.js';

const [dir, out] = process.argv.slice(2);
if (!dir) { console.error('usage: engine-eval.mjs <work-dir> [out.json]'); process.exit(2); }
const COL = { sleep: 1, energy: 2, mood: 3, steps: 6, protein: 7, effort: 8, slot: 11, walk: 12, sleepLink: 16 };
// 14 Dec 2026 5/5 work (learning): the invented people also log mood, steps, protein and session effort, with NO planted
// link between them, so every other link the model finds here is a false one (OTHER below: false-link people and days).
const OTHER = PM.LINKS.map(d => d.id).filter(id => id !== 'sleep-energy');
const START = Date.UTC(2025, 11, 13), key = t => new Date(START + t * 864e5).toISOString().slice(0, 10);
const CHECK = [1, 7, 14, 30, 60, 90, 180, 270, 365], SWITCH = 182; // zero-based day 182 = day 183
const ANSWER = Math.min(1, Math.max(0, +(process.env.ANSWER ?? 1)));
const told = (id, t) => { let h = (id * 2654435761 + t * 40503) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return (h % 10000) / 10000 < ANSWER; }; // same days for every run
const files = fs.readdirSync(dir).filter(f => /^PK\d{4}\.json\.gz$/.test(f)).sort();

// B: one fixed rule over all history, equal weight, same thresholds as the study's simple memory (src/memory.mjs).
function fixedLink(c) { const [a, b, x, d] = c; return b >= 7 && d >= 12 && a / b >= 0.6 && a / b - x / d >= 0.25; }

const rows = [];
let ms = 0, bytes = 0;
for (const f of files) {
  const p = JSON.parse(gunzipSync(fs.readFileSync(path.join(dir, f))));
  const id = +p.id.slice(2), M = PM.newModel(null), c = [0, 0, 0, 0];
  const fz = { am: [0, 0], pm: [0, 0] }, full = { am: [0, 0], pm: [0, 0] };
  const r = { other: Object.fromEntries(OTHER.map(id => [id, 0])), id: p.id, cohort: Math.floor((id - 1) / 4) % 2 ? 'eval' : 'dev', group: p.group, walkGroup: p.walkGroup, age: p.age, sex: p.sex, device: p.device, A: [], B: [], C: [], brier: { n: 0, C: 0, frozen: 0, full: 0 }, bins: Array.from({ length: 5 }, () => [0, 0, 0]) };
  const t0 = performance.now();
  for (let t = 0; t < p.days.length; t++) {
    const d = p.days[t], day = key(t), slot = d[COL.slot], walk = d[COL.walk];
    // predict BEFORE reading today's walk
    if ((walk === 0 || walk === 1) && t >= 30) {
      const pc = PM.chance(M, day, slot), pr = ([y, n]) => (y + 2) / (n + 4);
      r.brier.n++; r.brier.C += (pc - walk) ** 2; r.brier.frozen += (pr(fz[slot]) - walk) ** 2; r.brier.full += (pr(full[slot]) - walk) ** 2;
      const b = r.bins[Math.min(4, Math.floor(pc * 5))]; b[0]++; b[1] += pc; b[2] += walk;
    }
    PM.observe(M, day, { sleep: d[COL.sleep], energy: d[COL.energy], mood: d[COL.mood], steps: d[COL.steps], protein: d[COL.protein], rpe: d[COL.effort], slot, done: walk === 0 && !told(id, t) ? undefined : walk });
    for (const k of OTHER) if (M.links[k]?.status === 'active') r.other[k]++;
    if (walk === 0 || walk === 1) { full[slot][0] += walk; full[slot][1]++; if (t < 30) { fz[slot][0] += walk; fz[slot][1]++; } }
    if (d[COL.sleep] != null && d[COL.energy] != null) { const i = d[COL.sleep] < 6 ? 0 : 2; c[i] += +(d[COL.energy] === 1); c[i + 1]++; }
    r.A.push(d[COL.sleepLink] ? 1 : 0); r.B.push(t >= 41 && fixedLink(c) ? 1 : 0); r.C.push(M.links['sleep-energy']?.status === 'active' ? 1 : 0);
  }
  ms += performance.now() - t0; bytes += JSON.stringify(M).length;
  r.retiredC = (M.links['sleep-energy']?.history || []).filter(h => h.to === 'retired').length;
  rows.push(r);
}

const med = xs => { const s = xs.filter(x => x != null).sort((a, b) => a - b); return s.length ? s[s.length >> 1] : null; };
const firstFrom = (a, from, v) => { for (let t = from; t < a.length; t++) if (a[t] === v) return t - from + 1; return null; };
const run14 = (a, from, v) => { let k = 0; for (let t = from; t < a.length; t++) { k = a[t] === v ? k + 1 : 0; if (k === 14) return t - from + 1; } return null; };
function report(set) {
  const g = n => set.filter(r => r.group === n), o = {};
  for (const S of ['A', 'B', 'C']) {
    const em = g('emerges'), fa = g('fades'), st = g('stable'), ab = g('absent');
    const det = em.map(r => firstFrom(r[S], SWITCH, 1)), sus = em.map(r => run14(r[S], SWITCH, 1));
    const off = fa.map(r => firstFrom(r[S], SWITCH, 0)), offSus = fa.map(r => run14(r[S], SWITCH, 0));
    o[S] = {
      emergesDetected: `${det.filter(x => x != null).length}/${em.length}`, emergesMedianDays: med(det), emergesSustainedMedianDays: med(sus),
      falseFlagPeople: `${ab.filter(r => r[S].some(Boolean)).length}/${ab.length}`, falseFlagDays: ab.reduce((s, r) => s + r[S].filter(Boolean).length, 0),
      stableAtDay365: `${st.filter(r => r[S][364]).length}/${st.length}`, stableFirstMedianDay: med(st.map(r => firstFrom(r[S], 0, 1))),
      fadesOffMedianDays: med(off), fadesOff14MedianDays: med(offSus), fadesStillOnAt365: `${fa.filter(r => r[S][364]).length}/${fa.length}`,
      flaggedAt: Object.fromEntries(CHECK.map(d => [d, set.filter(r => r[S][d - 1]).length])),
    };
  }
  const B = set.reduce((a, r) => ({ n: a.n + r.brier.n, C: a.C + r.brier.C, frozen: a.frozen + r.brier.frozen, full: a.full + r.brier.full }), { n: 0, C: 0, frozen: 0, full: 0 });
  const bins = [0, 1, 2, 3, 4].map(i => { const k = set.reduce((s, r) => s + r.bins[i][0], 0), sp = set.reduce((s, r) => s + r.bins[i][1], 0), sy = set.reduce((s, r) => s + r.bins[i][2], 0); return k ? { n: k, said: +(sp / k).toFixed(3), happened: +(sy / k).toFixed(3) } : { n: 0 }; });
  const byWalk = Object.fromEntries(['stable', 'reverses', 'neutral', 'sparse'].map(w => { const s = set.filter(r => r.walkGroup === w), q = s.reduce((a, r) => ({ n: a.n + r.brier.n, C: a.C + r.brier.C, frozen: a.frozen + r.brier.frozen, full: a.full + r.brier.full }), { n: 0, C: 0, frozen: 0, full: 0 }); return [w, { n: q.n, C: +(q.C / q.n).toFixed(6), frozen: +(q.frozen / q.n).toFixed(6), full: +(q.full / q.n).toFixed(6) }]; }));
  const other = Object.fromEntries(OTHER.map(k => [k, { falseLinkPeople: `${set.filter(r => r.other[k]).length}/${set.length}`, falseLinkDays: set.reduce((s, r) => s + r.other[k], 0) }]));
  return { people: set.length, sleepEnergy: o, otherLinks: other, walk: { scored: B.n, brierC: +(B.C / B.n).toFixed(6), brierFrozen: +(B.frozen / B.n).toFixed(6), brierFull: +(B.full / B.n).toFixed(6), reductionVsFrozen: +((1 - B.C / B.frozen) * 100).toFixed(1), calibration: bins, byWalkGroup: byWalk } };
}
const res = { files: files.length, cost: { msPerPersonYear: +(ms / files.length).toFixed(1), modelBytesPerPerson: Math.round(bytes / files.length) }, dev: report(rows.filter(r => r.cohort === 'dev')), eval: report(rows.filter(r => r.cohort === 'eval')), all: report(rows) };
const txt = JSON.stringify(res, null, 1);
if (out) fs.writeFileSync(out, txt);
console.log(txt);
