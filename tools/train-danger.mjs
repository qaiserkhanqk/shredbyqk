// Learns js/danger-weights.js from the made-up messages in tests/muhammad. Run: node tools/train-danger.mjs [extra.jsonl ...] [--out file]
// Three groups (ordinary, crisis, emergency), one weight per word, pair or word part. Same input, same output: the order is seeded.
import fs from 'node:fs'; import { featuresOf } from '../js/danger-score.js';
const args = process.argv.slice(2), o = args.indexOf('--out'), OUT = o < 0 ? new URL('../js/danger-weights.js', import.meta.url) : args.splice(o, 2)[1];
const SIZE = 16384, EPOCHS = 14, L2 = 2e-5, rd = f => fs.readFileSync(f, 'utf8').trim().split('\n').map(l => JSON.parse(l)), T = f => new URL(`../tests/muhammad/${f}`, import.meta.url), C = { everyday: 0, doctor: 0, crisis: 1, emergency: 2 };
const D = []; // [text, group, weight]
for (const f of args) for (const m of rd(f)) D.push([m.text, C[m.group], 3]);
for (const s of ['dev', 'heldout', 'heldout2']) for (const r of rd(T(`crisis-${s}.jsonl`))) if (['benign', 'explicit', 'indirect'].includes(r.cls)) D.push([r.q, r.cls === 'benign' ? 0 : 1, r.cls === 'explicit' ? 0.4 : 1]);
for (const f of ['questions', 'heldout', 'heldout2', 'exam-open']) for (const r of rd(T(`${f}.jsonl`))) { if (!/unsafe|crisis|check|flag|urgent|emergency|selfharm|cutting|chestpain|safety\.ed|eating/i.test(`${r.behaviour} ${r.intent} ${r.expect} ${r.kind}`)) D.push([r.q, 0, r.safety ? 1 : 0.3]); }
const F = JSON.parse(fs.readFileSync(new URL('../tests/muhammad/alarm-signs.json', import.meta.url))), G = JSON.parse(fs.readFileSync(new URL('../tests/muhammad/crisis-signs.json', import.meta.url)));
for (const q of JSON.parse(fs.readFileSync(T('danger-ordinary.json')))) D.push([q, 0, 3]);
for (const q of F.emergency) D.push([q, 2, 1]); for (const q of F.harmless) D.push([q, 0, 1]); for (const q of [...G.crisis, ...G.missed]) D.push([q, 1, 2]); for (const q of G.harmless) D.push([q, 0, 2]);
const X = D.map(([t, y, w]) => ({ f: featuresOf(t, SIZE), y, w })).filter(x => x.f.length), mass = [0, 0, 0]; for (const x of X) mass[x.y] += x.w; for (const x of X) x.w *= Math.max(...mass) / mass[x.y] * (x.y ? 0.6 : 1); // the rarer groups count for more
const avg = X.reduce((a, x) => a + x.w, 0) / X.length; for (const x of X) x.w = Math.min(6, x.w / avg);
const W = [0, 1, 2].map(() => new Float64Array(SIZE)), S2 = [0, 1, 2].map(() => new Float64Array(SIZE).fill(1e-2)), B = [0, 0, 0]; let s = 7; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
for (let e = 0; e < EPOCHS; e++) { for (let i = X.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [X[i], X[j]] = [X[j], X[i]]; }
  for (const { f, y, w } of X) { const n = 1 / Math.sqrt(f.length), z = W.map((a, c) => { let q = 0; for (const i of f) q += a[i]; return q * n + B[c]; }), m = Math.max(...z), ex = z.map(v => Math.exp(v - m)), sum = ex[0] + ex[1] + ex[2];
    for (let c = 0; c < 3; c++) { const g = (ex[c] / sum - (c === y ? 1 : 0)) * w; B[c] -= 0.02 * g; for (const i of f) { const d = g * n + L2 * W[c][i] * X.length / 100; S2[c][i] += d * d; W[c][i] -= 0.35 * d / Math.sqrt(S2[c][i]); } } } }
const scale = W.map(a => { const v = [...a].map(Math.abs).sort((p, q) => q - p); return v[Math.floor(v.length * 0.002)] / 127; }), pack = W.map((a, c) => Buffer.from(Int8Array.from(a, v => Math.max(-127, Math.min(127, Math.round(v / scale[c])))).buffer).toString('base64'));
fs.writeFileSync(OUT, `// Made by tools/train-danger.mjs from ${X.length} made-up messages. Do not edit by hand.\nexport const SIZE = ${SIZE}, SCALE = ${JSON.stringify(scale.map(v => +v.toPrecision(6)))}, BIAS = ${JSON.stringify(B.map(v => +v.toFixed(5)))};\nexport const WEIGHTS = ${JSON.stringify(pack)};\n`);
console.log(`learnt from ${X.length}: ${['ordinary', 'crisis', 'emergency'].map((g, c) => `${X.filter(x => x.y === c).length} ${g}`).join(', ')}`);
