// Faults found by using the app (30 Dec 2026): the swap list, mat-sport warm-ups, the length of a sport session.
import * as P from '../js/personal.js';
import * as A from '../js/athletes.js';
import * as refresh from '../js/refresh.js';
import * as cap from '../js/sessioncap.js';
import * as warm from '../js/warmup.js';
import * as prog from '../js/progression.js';
import { LIB } from '../js/library.js';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : '  ' + d}`); if (!ok) fails++; };
const jumps = ['burpee', 'jumpingJacks'];
check('sore back: burpees and jumping jacks are not offered by hand', jumps.every(id => P.notForSwap(LIB, id, ['back'])));
check('nothing sore, or a sore elbow: they still are', jumps.every(id => !P.notForSwap(LIB, id, []) && !P.notForSwap(LIB, id, ['elbow'])));
check('whatever hurts is never offered', Object.keys(P.PAIN).every(a => Object.keys(LIB).every(id => !P.hurts(LIB, id, [a]) || P.notForSwap(LIB, id, [a]))));
check('a jump that is not filed as one is caught too', ['jumpSquat', 'cutDrill'].every(id => P.notForSwap(LIB, id, ['ankle'])));
const bad = [], long = [], lost = [], warmCount = items => items.reduce((a, it) => a + ((prog.liftClass(LIB[it[0]]) || '').startsWith('big') ? 3 : prog.liftClass(LIB[it[0]]) === 'mid' ? 1 : 0), 0);
for (const s of A.SPORTS) for (const r of s.roles) for (const ph of ['off', 'pre', 'in', 'rtp']) for (const tier of ['dev', 'am', 'pro']) {
  const p = A.buildProgram(s.id, r.id, ph, LIB, null, { tier }); if (!p) continue;
  for (const d of p.plan) {
    if (['wrestling', 'bjj', 'mma', 'boxing', 'taekwondo', 'muayThai'].includes(s.id) && d.items.some(i => ['cutDrill', 'decelDrill'].includes(i[0]))) bad.push(`${s.id} ${ph} ${d.name}`);
    if (d.kind !== 'gym') continue;
    const f = cap.fitDay(d.items, 75, LIB, { warm: warmCount }), m = Math.max(...cap.sessionsOf(f.items).map(x => warm.dayMinutes(x, warmCount(x), LIB)));
    if (m > 80) long.push(`${s.id} ${r.id} ${ph} ${d.name} ${m}`);
    const big = d.items.filter(i => (prog.liftClass(LIB[i[0]]) || '').startsWith('big')).map(i => i[0]); if (big.some(b => !f.items.some(i => i[0] === b))) lost.push(`${s.id} ${d.name}`);
  }
}
check('no running cuts in a mat or ring sport', !bad.length, bad.slice(0, 4).join('; '));
check('a sport gym day fits about 75 minutes when no time was given', !long.length, `${long.length}: ${long.slice(0, 5).join('; ')}`);
check('and no main lift is lost to make it fit', !lost.length, lost.slice(0, 4).join('; '));
console.log(fails ? `${fails} failed` : 'faults 350: all pass'); process.exit(fails ? 1 : 0);
