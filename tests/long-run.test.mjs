// The long run is the longest run of its week, at every distance (user test, 30 Dec 2026: a half marathon opened with a 5.8 km
// "long run" and a 6.7 km "easy run"; the marathon had this fixed on 28 Dec). Run: node tests/long-run.test.mjs
import * as R from '../js/running.js';
let n = 0; const bad = {};
for (const id of ['general', 'base', 'k5', 'k10', 'half', 'marathon']) for (const days of [3, 4, 5]) for (const weeklyKm of [null, 5, 10, 15, 25, 40, 60]) for (const longest30Km of [null, 3, 6, 12, 20]) for (const slower of [false, true]) {
  let p; try { p = R.plan(id, { days, weeklyKm, longest30Km, slower }); } catch { continue; } if (!p?.weeks) continue;
  for (const w of p.weeks) { const l = w.sessions.find(s => s.type === 'long'); if (!l) continue; const e = Math.max(0, ...w.sessions.filter(s => s.type === 'easy').map(s => s.km)); n++; if (e > Math.max(l.km, 3)) (bad[id] ||= []).push(`${days}d ${weeklyKm}/${longest30Km} wk${w.n ?? '?'} ${e}>${l.km}`); }
}
if (process.env.SHOW) for (const [k, v] of Object.entries(bad)) console.log(k, v.length, v.slice(0, 3).join(' | '));
const c = Object.values(bad).reduce((a, v) => a + v.length, 0);
if (c || !n) { console.log(`long-run: ${c} of ${n} weeks FAILED`); process.exit(1); } console.log(`long-run: ${n} weeks checked`);
