// The uploaded clip with its skeleton (js/test-replay.js): which moment is drawn, and nothing across a hole.
import { indexAt } from '../js/test-replay.js';
import { analyse } from '../js/bodyscan.js';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : '  ' + d}`); if (!ok) fails++; };
const F = [0, 33, 66, 100, 900, 933].map(t => ({ t, px: [] }));
check('the picture on screen gets the frame at or just before it', indexAt(F, 0) === 0 && indexAt(F, 70) === 2 && indexAt(F, 933) === 5);
check('nothing is drawn across a hole or after the end', indexAt(F, 600) === -1 && indexAt(F, 2000) === -1 && indexAt([], 5) === -1 && indexAt(F, -1) === -1);
const P = Array.from({ length: 33 }, () => ({ x: 100, y: 100, visibility: 1 })), put = (i, x, y) => { P[i] = { x, y, visibility: 1 }; };
put(0, 100, 20); put(11, 125, 60); put(12, 75, 60); put(23, 115, 160); put(24, 85, 160); put(25, 129, 230); put(26, 71, 230); put(27, 115, 300); put(28, 85, 300); put(29, 115, 306); put(30, 85, 306); put(31, 118, 312); put(32, 82, 312); put(13, 130, 100); put(14, 70, 100); put(15, 130, 140); put(16, 70, 140);
const r = analyse(P, 'front'), f = r.findings?.find(x => /outward/.test(x.title));
check('knees sitting outward are said, with a physio and no exercises', !!f && /physio/.test(f.why) && !f.physio && !f.fix.length && !r.findings.some(x => /Nothing stood out/.test(x.title)), JSON.stringify(r.findings?.map(x => x.title)));
// Toes turned out (30 Dec 2026): a photo where heel and toes are seen.
{ const at = (dx, v = 1) => { const Q = P.map(p => ({ ...p, v: 1 })); Q[31] = { ...Q[31], x: Q[29].x + dx, v }; Q[32] = { ...Q[32], x: Q[30].x - dx, v }; return analyse(Q, 'front').findings.find(x => /Toes turned out/.test(x.title)); };
  const wide = at(30), some = at(12), hid = at(30, 0.3), inn = at(-30);
  check('feet well turned out: said for both, no exercises, a physio if it is new or hurts', !!wide && /left & right/.test(wide.title) && !wide.fix.length && !wide.physio && /physio/.test(wide.why), JSON.stringify(wide));
  check('a usual foot angle, toes out of sight, or toes in: not said', !some && !hid && !inn); }
console.log(fails ? `${fails} failed` : 'test replay: all pass'); process.exit(fails ? 1 : 0);
