// QK, 31 Dec 2026: "set the gym session limit to 75 minutes". A 5-day muscle plan had grown to 102 minutes by month two.
// Later the same day: "the workout limit is for strength training, so keep cardio aside; at the end I want a minimum of 15 to
// 20 minutes cardio every session". So 75 is the lifting, and the cardio goes on top. No heavy lift is left out; runs stay.
import * as SC from '../js/sessioncap.js';
import * as W from '../js/warmup.js';
import * as P from '../js/progression.js';
import * as F from '../js/frequency.js';
import { nextBlock } from '../js/refresh.js';
import { PROGRAMS } from '../js/programs.js';
import { BIG3, isOpener } from '../js/corework.js';
import { LIB } from '../js/library.js';
import fs from 'node:fs';
let fail = 0, n = 0; const check = (name, ok, extra = '') => { n++; if (!ok) { fail++; console.log('FAIL', name, extra); } };
const cls = id => P.liftClass(LIB[id]) || '', warm = l => l.reduce((a, it) => a + (cls(it[0]).startsWith('big') ? 3 : cls(it[0]) === 'mid' ? 1 : 0), 0), mins = l => W.dayMinutes(l, warm(l), LIB);
const big = l => l.filter(it => cls(it[0]).startsWith('big')).map(it => it[0]);
check('the limit is 75 minutes', SC.GYM_MAX_MIN === 75);
const over = [], heavy = [], main = [], same = [], ran = []; let days = 0, trimmed = 0;
for (const p of PROGRAMS) for (const wk of [3, 4, 5]) {
  if (wk !== p.days && !F.canAdapt(p, wk)) continue;
  const w = wk === p.days ? p : F.adapt(p, wk, LIB); let plan = w.plan;
  for (let b = 1; b <= 3; b++) {
    if (b > 1) plan = nextBlock(w, { block: b - 1, plan }, { lib: LIB, compliance: 1, clean: 1 }).plan;
    for (const d of plan) for (const cardio of [0, 20]) {
      const raw = d.items.some(isOpener) || d.kind ? d.items : [...BIG3.map(x => x.slice()), ...d.items], end = l => (cardio && !d.kind ? [...l, [`cardio${cardio}`, 1, `${cardio} min`, 0]] : l);
      const id = `${p.id} ${wk}d month ${b} ${d.name} +${cardio}`, cap = SC.gymCap(raw, LIB, { warm, extra: 0 }); days++;
      if (SC.isRunDay(raw, LIB)) { if (cap != null) ran.push(id); continue; }
      if (mins(raw) <= 75) { if (cap != null) same.push(id); continue; }
      trimmed++; const f = SC.fitDay(raw, cap, LIB, { warm, heavyStay: true }), m = mins(SC.liftingOnly(end(f.items), LIB)), lost = big(raw).filter(x => !big(f.items).includes(x));
      if (lost.length) heavy.push(`${id}: ${lost}`);
      const must = new Set([...W.mainTwo(raw), ...big(raw)]); if (m > 75 && (m > 80 || f.items.some(it => !must.has(it[0]) && !isOpener(it)))) over.push(`${id} ${mins(end(raw))}→${m}`);
      for (const x of W.mainTwo(raw)) if (!f.items.some(it => it[0] === x)) main.push(`${id}: ${x}`);
    }
  }
}
check('the lifting is never over 75 minutes, unless only its heavy lifts are left (then 80 at most)', !over.length, `${over.length}: ${[...new Set(over)].sort((a, b) => b.split('→')[1] - a.split('→')[1]).slice(0, 14).join(' | ')}`);
check('no heavy lift is ever left out', !heavy.length, heavy.slice(0, 5).join(' | '));
check('the two main lifts always stay', !main.length, main.slice(0, 5).join(' | '));
check('a session already inside 75 minutes is not touched', !same.length, same.slice(0, 5).join(' | '));
check('run and race days are left alone: a long run is never shortened by this', !ran.length, ran.slice(0, 5).join(' | '));
check('the sweep really trimmed something', trimmed > 100, String(trimmed));
check('what joins after the trim is worked out once, not for every trim (it froze a long history)', !/finish/.test(SC.gymCap.toString()));
const day = [['squat', 3, '5', 180], ['benchPress', 3, '5', 180]], closer = (g, l = day) => SC.closerFor(l, g, LIB);
check('every gym goal closes with cardio: 20 minutes for fat loss, 15 for the rest', closer('lose') === 'cardio20' && ['muscle', 'recomp', 'strength', 'gain', 'maintain', undefined].every(g => closer(g) === 'cardio15'));
check('never less than 15 minutes in any gym plan', PROGRAMS.every(p => p.plan.every(d => SC.isRunDay(d.items, LIB) || ['lose', 'muscle', 'strength'].every(g => closer(g, d.items) || d.items.reduce((a, it) => a + W.itemSecs(it, LIB), 0) >= 15 * 60))));
check('a 10-minute closer is not enough, a 15 or 20 is not doubled', closer('muscle', [...day, ['cardio10', 1, '10 min', 0]]) === 'cardio15' && !closer('muscle', [...day, ['cardio20', 1, '20 min', 0]]) && !closer('lose', [...day, ['cardio15', 1, '15 min', 0]]));
check('a day that is already 30 minutes of walking or cycling gets no second one', !closer('lose', [['walk', 1, '30 min', 0]]) && !closer('recomp', [['bikeEasy', 1, '30 min', 0]]));
check('sport, HYROX and running plans keep their own conditioning', ['athlete', 'hyrox', 'hybrid', 'marathon', 'speed'].every(g => !closer(g)));
check('the cardio is told apart from the lifting', SC.cardioMinutes([...day, ['cardio15', 1, '15 min', 0]], LIB) === 15 && SC.liftingOnly([...day, ['cardio15', 1, '15 min', 0]], LIB).length === 2);
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
check('Home and Training are drawn with today\'s plan worked out once (a long history took seconds)', /drawing\(\(\) => m\.paint\(id, studioApi\(\)\)\)/.test(app));
check('the app uses it for today\'s workout', /fitToday\(raw, capFor\(raw\)\)/.test(app));
check('her own time for the day still comes first', /const capFor = raw => capToday\(\) \|\| /.test(app));
console.log(fail ? `${fail} of ${n} FAILED` : `gym-limit: ${n} checks passed (${days} days, ${trimmed} trimmed)`); process.exit(fail ? 1 : 0);
