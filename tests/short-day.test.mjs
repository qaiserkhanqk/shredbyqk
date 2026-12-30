// "Short on time?" uses the time it is given (user test, 30 Dec 2026): a 101-minute tennis session cut to 30 minutes kept two
// exercises and 21 minutes, dropped the heavy lift, and said four skipped extras were paired. Run: node tests/short-day.test.mjs
import * as A from '../js/athletes.js';
import * as SC from '../js/sessioncap.js';
import * as W from '../js/warmup.js';
import * as P from '../js/progression.js';
import { PROGRAMS } from '../js/programs.js';
import { LIB } from '../js/library.js';
let fail = 0, n = 0; const check = (name, ok, extra = '') => { n++; if (!ok) { fail++; console.log('FAIL', name, extra); } };
const cls = id => P.liftClass(LIB[id]) || '', warm = items => items.reduce((a, it) => a + (cls(it[0]).startsWith('big') ? 3 : cls(it[0]) === 'mid' ? 1 : 0), 0), mins = l => W.dayMinutes(l, warm(l), LIB);
const plans = [...A.SPORTS.flatMap(s => s.roles.flatMap(r => ['off', 'pre'].map(ph => A.buildProgram(s.id, r.id, ph, LIB)))), ...PROGRAMS];
for (const cap of [30, 45, 60]) {
  const over = [], thin = [], pairs = [], more = [];
  for (const p of plans) for (const d of p.plan || []) {
    if (mins(d.items) <= cap || SC.sessionsOf(d.items).length > 1 || d.items.some(it => ['timed', 'interval', 'hyroxRun', 'station'].includes(SC.partOf(it, LIB)))) continue;
    const f = SC.fitDay(d.items, cap, LIB, { warm }), m = mins(f.items), id = `${p.name}/${d.name} ${mins(d.items)}→${m}`;
    if (m > cap && f.items.length > 2) over.push(id);
    const left = d.items.filter(it => !f.items.some(x => x[0] === it[0])).map(it => mins([...f.items, [it[0], Math.min(it[1], 2), it[2], it[3]]])); // the quickest thing still left out
    if (left.length && Math.min(...left) <= cap - 1) thin.push(id);
    const by = {}; for (const it of f.items) if (it[5]) by[it[5]] = (by[it[5]] || 0) + 1;
    if (f.paired > Object.values(by).filter(k => k >= 2).length) pairs.push(id);
    if (f.items.some(it => it[1] > d.items.find(x => x[0] === it[0])[1])) more.push(id);
  }
  check(`${cap} min: never over the time`, !over.length, over.slice(0, 4).join(' | '));
  check(`${cap} min: nothing is left out that would still have fitted`, !thin.length, `${thin.length}: ${thin.slice(0, 4).join(' | ')}`);
  check(`${cap} min: says "paired" only for pairs that are still there`, !pairs.length, pairs.slice(0, 4).join(' | '));
  check(`${cap} min: no exercise gets more sets than written`, !more.length, more.slice(0, 4).join(' | '));
}
const ten = A.buildProgram('tennis', A.SPORTS.find(s => s.id === 'tennis').roles[1].id, 'pre', LIB).plan[0], f30 = SC.fitDay(ten.items, 30, LIB, { warm });
check('tennis Power A in 30 minutes keeps a heavy lift', f30.items.some(it => cls(it[0]).startsWith('big')), f30.items.map(i => i.slice(0, 3).join(' ')).join('; ')); console.log('tennis, 30 min:', f30.items.map(i => `${LIB[i[0]].name} ${i[1]}×${i[2]}`).join(', '), mins(f30.items));
console.log(fail ? `${fail} of ${n} FAILED` : `short-day: ${n} checks passed`); process.exit(fail ? 1 : 0);
