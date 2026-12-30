// The one test of the building level on lifters it has never seen. Rules and result: docs/strength-forecast.md.
//   node tools/strength/test-building.mjs <half file>
import { readFileSync } from 'node:fs'; import { forecast } from '../../js/strengthforecast.js';
const R = readFileSync(process.argv[2], 'utf8').trim().split('\n').slice(1).map(l => { const c = l.split(','); return { lift: c[1], sex: c[2], age: +c[3], bw: +c[4], now: +c[5], next: +c[6], w: +c[7] }; }), at = 2e12, out = []; let under = {};
for (const r of R) { const f = forecast({ lift: r.lift, sex: r.sex, age: r.age, weightKg: r.bw, typed: { kg: r.now, reps: 1, at }, now: at, weeksAhead: [r.w] }); if (!f.ok) { under[r.lift] = (under[r.lift] || 0) + 1; continue; } const p = f.points[0]; out.push({ ...r, e: Math.log(r.next / p.mid), z: Math.log(r.next / r.now), lo: r.next < p.low, hi: r.next > p.high }); }
const med = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return (s[(n - 1) >> 1] + s[n >> 1]) / 2; }, pc = v => (100 * v).toFixed(1), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const line = (name, a) => { const lo = mean(a.map(r => +r.lo)), hi = mean(a.map(r => +r.hi)), i = 1 - lo - hi, m = med(a.map(r => r.e)), c = 1 - mean(a.map(r => Math.abs(r.e))) / mean(a.map(r => Math.abs(r.z)));
  console.log(`${name.padEnd(20)} n ${String(a.length).padStart(4)} inside ${pc(i)} below ${pc(lo)} above ${pc(hi)} median error ${pc(m)} closer ${pc(c)} | ${i >= .75 && i <= .85 && Math.abs(m) <= .015 && lo <= .12 && c >= .03 ? 'PASS' : 'FAIL'}`); };
for (const l of ['squat', 'benchPress', 'deadlift']) { line(l, out.filter(r => r.lift === l)); for (const s of ['male', 'female']) line(`  ${s}`, out.filter(r => r.lift === l && r.sex === s)); }
console.log('under the floor, no line:', JSON.stringify(under));
