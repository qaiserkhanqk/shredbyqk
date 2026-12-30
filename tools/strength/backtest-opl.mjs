// Tests js/strengthforecast.js on real competition results it has never seen. Pass marks: docs/strength-forecast.md, fixed
// before the first run (29 Dec 2026). Reads the CSV from standard input, prints totals only, keeps no names.
//   unzip -p openpowerlifting-latest.zip '*.csv' | node tools/strength/backtest-opl.mjs
// Who: adults, raw, drug-tested meets, full squat-bench-deadlift, two meets 8 to 20 weeks apart. One pair per lifter, picked
// by a fixed rule. It tests the group rates and the range, not the personal updating (there is no training log here).
import { createInterface } from 'node:readline';
import { forecast, LIFTS } from '../../js/strengthforecast.js';
const COL = { squat: 'Best3SquatKg', benchPress: 'Best3BenchKg', deadlift: 'Best3DeadliftKg' }, DAY = 864e5; let H, rows = 0; const people = new Map();
const cells = l => (l.includes('"') ? l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(x => x.replace(/,$/, '')) : l.split(','));
for await (const l of createInterface({ input: process.stdin })) {
  if (!H) { H = Object.fromEntries(l.split(',').map((h, i) => [h, i])); for (const c of ['Name', 'Sex', 'Event', 'Equipment', 'Age', 'BodyweightKg', 'Tested', 'Date', ...Object.values(COL)]) if (!(c in H)) throw new Error('missing column ' + c); continue; }
  rows++; if (!l.includes(',SBD,Raw,') || !l.includes(',Yes,')) continue; const c = cells(l), g = k => c[H[k]];
  if (g('Event') !== 'SBD' || g('Equipment') !== 'Raw' || g('Tested') !== 'Yes' || !['M', 'F'].includes(g('Sex')) || !(+g('Age') >= 18) || !(+g('BodyweightKg') > 0)) continue;
  const k = LIFTS.map(x => +g(COL[x])); if (k.some(v => !(v > 0))) continue;
  const id = g('Name') + '|' + g('Sex'), a = people.get(id); const r = [Date.parse(g('Date')) / DAY, +g('Age'), +g('BodyweightKg'), ...k]; if (a) a.push(r); else people.set(id, [r]);
}
const out = [], hash = s => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
for (const [id, m] of people) { if (m.length < 2) continue; m.sort((a, b) => a[0] - b[0]); const pairs = []; for (let i = 1; i < m.length; i++) { const gap = m[i][0] - m[i - 1][0]; if (gap >= 56 && gap <= 140) pairs.push([m[i - 1], m[i], gap / 7]); }
  if (!pairs.length) continue; const [a, b, w] = pairs[hash(id) % pairs.length], sex = id.endsWith('M') ? 'male' : 'female';
  LIFTS.forEach((lift, i) => { const now = a[0] * DAY, f = forecast({ lift, sex, age: a[1], weightKg: a[2], typed: { kg: a[3 + i], reps: 1, at: now }, now, weeksAhead: [w] }); if (!f.ok) return; const p = f.points[0], real = b[3 + i];
    out.push({ lift, sex, level: f.level, age: a[1] >= 50 ? '50+' : a[1] >= 35 ? '35-49' : '18-34', e: Math.log(real / p.mid), z: Math.log(real / a[3 + i]), lo: real < p.low, hi: real > p.high, w }); }); }
people.clear(); const med = a => { const s = Float64Array.from(a).sort(); return s[s.length >> 1]; }, pc = (v, d = 1) => (v * 100).toFixed(d);
const line = (name, a) => { const n = a.length, inside = a.filter(r => !r.lo && !r.hi).length / n, miss = a.reduce((t, r) => t + Math.abs(r.e), 0) / n, flat = a.reduce((t, r) => t + Math.abs(r.z), 0) / n;
  console.log(`${name.padEnd(26)} n ${String(n).padStart(6)} | inside ${pc(inside)}% below ${pc(a.filter(r => r.lo).length / n)}% above ${pc(a.filter(r => r.hi).length / n)}% | median error ${pc(med(a.map(r => r.e)), 2)}% | real change ${pc(med(a.map(r => r.z)), 2)}% | miss ${pc(miss, 2)}% v no change ${pc(flat, 2)}% (${pc(1 - miss / flat)}% closer)`); };
console.log(`${rows} rows read, ${out.length / 3 | 0} lifters`); line('all', out);
for (const key of ['level', 'lift', 'sex', 'age']) for (const v of [...new Set(out.map(r => r[key]))]) line(v, out.filter(r => r[key] === v));
for (const v of ['building', 'intermediate', 'advanced']) for (const s of ['male', 'female']) for (const l of LIFTS) { const a = out.filter(r => r.level === v && r.sex === s && r.lift === l); if (a.length > 50) line(`${v} ${s} ${l}`, a); }
