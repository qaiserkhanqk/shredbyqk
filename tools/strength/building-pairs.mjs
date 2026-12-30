// Pairs of meets for lifters below the "intermediate" line of js/strengthforecast.js, with names dropped. Rules: docs/strength-forecast.md.
//   unzip -p openpowerlifting-latest.zip '*.csv' | node tools/strength/building-pairs.mjs <half A file> <half B file>
import { createInterface } from 'node:readline'; import { writeFileSync } from 'node:fs';
import { levelOf, LIFTS } from '../../js/strengthforecast.js';
const COL = ['Best3SquatKg', 'Best3BenchKg', 'Best3DeadliftKg'], people = new Map(), out = [[], []]; let H, person = 0;
const cells = l => (l.includes('"') ? l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(x => x.replace(/,$/, '')) : l.split(','));
const hash = s => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
for await (const l of createInterface({ input: process.stdin })) {
  if (!H) { H = Object.fromEntries(l.split(',').map((h, i) => [h, i])); continue; }
  if (!l.includes(',SBD,Raw,') || !l.includes(',Yes,')) continue; const c = cells(l), g = k => c[H[k]];
  if (g('Event') !== 'SBD' || g('Equipment') !== 'Raw' || g('Tested') !== 'Yes' || !['M', 'F'].includes(g('Sex')) || !(+g('Age') >= 18) || !(+g('BodyweightKg') > 0)) continue;
  const k = COL.map(x => +g(x)); if (k.some(v => !(v > 0))) continue; const id = g('Name') + '|' + g('Sex'), r = [Date.parse(g('Date')) / 864e5, +g('Age'), +g('BodyweightKg'), ...k];
  if (people.has(id)) people.get(id).push(r); else people.set(id, [r]);
}
for (const [id, m] of people) { m.sort((a, b) => a[0] - b[0]); const pairs = []; for (let i = 1; i < m.length; i++) { const gap = m[i][0] - m[i - 1][0]; if (gap >= 56 && gap <= 140) pairs.push([m[i - 1], m[i], gap / 7]); }
  if (!pairs.length) continue; const [a, b, w] = pairs[hash(id) % pairs.length], sex = id.endsWith('M') ? 'male' : 'female', half = (hash('split' + id) >>> 9) & 1; person++;
  LIFTS.forEach((lift, i) => { if (levelOf(lift, a[3 + i], { sex, weightKg: a[2] }) === 'building') out[half].push([person, lift, sex, a[1], a[2], a[3 + i], b[3 + i], w.toFixed(2)].join(',')); }); }
out.forEach((o, i) => writeFileSync(process.argv[2 + i], 'person,lift,sex,age,bw,now,next,weeks\n' + o.join('\n') + '\n')); console.log(`half A ${out[0].length} lifts, half B ${out[1].length} lifts`);
