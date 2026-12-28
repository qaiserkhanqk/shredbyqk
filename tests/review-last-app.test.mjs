// 13 Dec 2026 review (movement.md), last two js/app.js items. Source checks: these screens need a browser.
//  1. Treadmill speed is read before the gait analysis and passed in, so the speed-aware lines (js/gait.js) are used.
//  2. Saved rehab answers never skip the safety check on their own: a quick "anything new?" question first; "yes"
//     opens the full safety questions again.
import { readFileSync } from 'node:fs';
import { analyseGait, overstrideLimit } from '../js/gait.js';
import { combine } from '../js/personal.js';
let n = 0, fails = 0;
const ok = (name, cond, detail = '') => { n++; if (!cond) fails++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${!cond && detail ? '  — ' + detail : ''}`); };
const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

const call = src.indexOf('analyseGait(frames, {'), read = src.indexOf("$('#tmSpeed')");
ok('treadmill speed is read before analyseGait is called', read > 0 && call > 0 && read < call, `${read} vs ${call}`);
ok('analyseGait gets the speed in m/s', /analyseGait\(frames, \{ mode: gaitMode, speed: tmKmh > 0 \? tmKmh \/ 3\.6 : null \}\)/.test(src));
ok('a known speed changes the overstride line (so passing it matters)', overstrideLimit(2) !== overstrideLimit(null), `${overstrideLimit(2)} vs ${overstrideLimit(null)}`);
ok('analyseGait accepts a speed option without failing on no frames', (() => { try { analyseGait([], { mode: 'run', speed: 3 }); return true; } catch { return false; } })());

const sc = src.slice(src.indexOf('function startCond('), src.indexOf('function rangeQueue('));
ok('saved answers: a quick safety question comes before the plan', /Quick safety check/.test(sc) && /Anything new since/.test(sc));
ok('…"No, nothing new" goes on to the saved plan', /\$\('#rkNothing'\)\.onclick = go/.test(sc));
ok('…"Yes, something new or worse" opens the full safety questions', /\$\('#rkNew'\)\.onclick = \(\) => openSafety\(c/.test(sc));
ok('…the plan is not shown before the question is answered', !/^\s*showPlan\(COND\[rec\.cond2\], info, rec\.a\);\s*$/m.test(sc));

// 3. Adaptive audit: a lighter day (load < 1, no set change, e.g. low HRV) plus a "push" learner (+1 set) gave both.
const lh = combine({ load: 0.95, note: 'Lighter session.' }, { setDelta: 1, note: 'One more set.' });
ok('lighter weight + "add a set" → no added set', lh.setDelta === 0 && lh.load === 0.95, JSON.stringify(lh));
ok('a hold + "add a set" → no added set', combine({ hold: true }, { setDelta: 1 }).setDelta === 0);
ok('a normal day can still add a set', combine({ setDelta: 1 }, null).setDelta === 1);
ok('fewer sets still wins', combine({ setDelta: -1 }, { setDelta: 1 }).setDelta === -1);

console.log(fails ? `review-last-app: ${fails} of ${n} FAILED` : `review-last-app: all ${n} pass`);
process.exit(fails ? 1 : 0);
