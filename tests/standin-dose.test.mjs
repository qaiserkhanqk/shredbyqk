// What replaces a move for a sore area (user test, 30 Dec 2026): a sore back was given "Leg Extension 3 × 20m", and a sore
// groin was given 45 and 90 degree cuts. Run: node tests/standin-dose.test.mjs
import { LIB } from '../js/library.js';
import * as P from '../js/personal.js';
import * as A from '../js/athletes.js';
import { PROGRAMS } from '../js/programs.js';
import { isSpringy } from '../js/train-guard.js';
const LEG = ['knee', 'ankle', 'shin', 'calf', 'hamstring', 'groin', 'hip', 'back'], metres = r => /\d\s*m\b/.test(String(r)), far = x => ['run', 'cardio'].includes(x.kind) || /carry|sled|^row(ing)?\b|skierg|lunge|shuffle|sprint|burpee|acceleration start|bound|walk/i.test(x.name);
const days = [...PROGRAMS.flatMap(p => p.plan || []), ...A.SPORTS.flatMap(s => s.roles.flatMap(r => ['off', 'pre', 'in'].flatMap(ph => A.buildProgram(s.id, r.id, ph, LIB).plan || [])))];
const dose = new Set(), hard = new Set(); let n = 0, empty = 0;
for (const have of [undefined, ['none'], ['dumbbells']]) for (const d of days) for (const a of Object.keys(P.PAIN)) {
  const r = P.personalDay(d.items, LIB, { pain: [a], have }); if (!r.items.length) empty++;
  for (const s of r.swaps) { if (!s.to) continue; n++; const it = r.items.find(x => x[0] === s.to), x = LIB[s.to]; if (!it) continue;
    if (metres(it[2]) && !far(x)) dose.add(`${x.name} ${it[2]} (${a})`);
    if (LEG.includes(a) && isSpringy(x)) hard.add(`${LIB[s.from].name} → ${x.name} (${a})`); }
}
let fail = 0; const check = (t, ok, x) => { if (!ok) { fail++; console.log('FAIL', t, x); } };
check('nothing is measured in metres that does not travel', !dose.size, `${dose.size}: ${[...dose].slice(0, 5).join('; ')}`);
check('a sore leg or back is never given a jump, sprint or cut instead', !hard.size, `${hard.size}: ${[...hard].slice(0, 5).join('; ')}`);
check('no day is left empty', !empty, empty);
// Ankle instability, last phase at 65+: three hop drills, all left out. The phase before is kept, so the page is never empty.
{ const { readFileSync } = await import('node:fs'), R = await import('../js/rehab.js'), app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const f = app.match(/const phaseRows = \(c, ph, \.\.\.a\) => \{[\s\S]*?return l; \};/)?.[0];
  const make = (low, preg) => new Function('phaseExercises', 'pregRows', 'lowNow', 'pregNow', `${f} return phaseRows;`)(R.phaseExercises, l => (low ? l.filter(([id]) => !isSpringy(LIB[id])) : l), () => low, () => preg);
  const bad = []; for (const c of R.CONDITIONS) for (let k = 0; k < c.phases.length; k++) { const raw = R.phaseExercises(c, k, {}); if (raw.length && !make(true, false)(c, k, {}).length) bad.push(`${c.id} ${k}`); if (make(false, false)(c, k, {}).length !== raw.length) bad.push(`changed ${c.id} ${k}`); }
  check('no rehab phase is empty at 65+, and nothing changes for anyone else', f && !bad.length, bad.join()); }
console.log(fail ? `${fail} FAILED` : `standin-dose: ${n} stand-ins checked`); process.exit(fail ? 1 : 0);
