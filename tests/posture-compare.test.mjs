// Two posture dates side by side (js/posture-compare.js). Run: node tests/posture-compare.test.mjs
import { readFileSync } from 'node:fs';
import * as P from '../js/posture-compare.js';
import { analyse } from '../js/bodyscan.js';
let fails = 0;
const check = (n, ok, d = "") => { if (!ok) fails++; console.log(`${ok ? "ok  " : "FAIL"} ${n}${ok || d === "" ? "" : ` (${typeof d === "string" ? d : JSON.stringify(d)})`}`); };
const src = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const at = (d, h = 9) => new Date(2026, 11, d, h).getTime(), now = at(27, 12);
const row = (r, k) => r.rows.find(x => x.k === k);

/* numbers come from the real scan */
const body = (dl = 0) => { const px = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 1 })), set = (i, x, y) => { px[i] = { x, y, v: 1, visibility: 1 }; };
  set(11, 600, 300 + dl); set(12, 400, 300); set(23, 560, 600); set(24, 440, 600); set(25, 560, 800); set(26, 440, 800); set(27, 560, 1000); set(28, 440, 1000); return px; };
const L = analyse(body(20), 'front'), Rr = analyse(body(-20), 'front'), mL = P.numbersOf(L), mR = P.numbersOf(Rr);
check('the left side lower is plus, the right side lower is minus', mL.sh > 5 && mR.sh === -mL.sh, { mL, mR });
check('every number the front scan prints is kept', P.MEASURES.filter(x => x.view === 'front').every(x => Number.isFinite(mL[x.k])), mL);
{ const labels = new Set(P.MEASURES.map(x => x.label)), printed = [...src('js/bodyscan.js').matchAll(/metrics\.push\(\['([^']+)'/g)].map(x => x[1]); check('every measure the scan prints is known here', printed.length === 12 && printed.every(l => labels.has(l)), printed); }
check('back is minus, forward is plus', (m => m.hd === -4 && m.nk === 12)(P.numbersOf({ metrics: [['Head position', 'back 4% of torso'], ['Neck angle from vertical', '12° forward']] })));
check('a tilt with no side known is not kept', P.numbersOf({ metrics: [['Shoulder tilt', '4.0°']] }) === null);

/* comparing */
const scans = [{ at: at(1), view: 'both', findings: [], m: { sh: 6, hd: 10, kn: 175 } }, { at: at(10), view: 'front', findings: [], m: { sh: 1 } }, { at: at(12), bf: 20, weight: 80 }, { at: at(20), view: 'both', findings: [], m: { sh: -2, hd: 12, kn: 168 } }];
const r = P.compare(scans, null, now);
check('the default earlier date is the previous result', r.from.day === '2026-12-10' && r.to.day === '2026-12-20');
check('body-fat entries are not posture results', P.postureDays(scans, now).length === 3);
check('only what both dates have is compared', r.rows.length === 1 && r.rows[0].k === 'sh');
const r1 = P.compare(scans, '2026-12-01', now);
check('a picked date is used', r1.from.day === '2026-12-01' && r1.rows.length === 3);
check('a tilt that changed sides adds up', row(r1, 'sh').diff === '8.0° difference' && row(r1, 'sh').from === '6.0° left lower' && row(r1, 'sh').to === '2.0° right lower', row(r1, 'sh'));
check('a small difference reads about the same', row(r1, 'hd').diff === 'About the same');
check('exactly at the line is shown as a difference', (() => { const x = P.compare([{ at: at(1), view: 'front', m: { sh: 1 } }, { at: at(2), view: 'front', m: { sh: 4 } }], null, now); return x.rows[0].diff === '3.0° difference'; })());
check('never better or worse', !/better|worse|improv/i.test(JSON.stringify([r, r1])));

/* older results without numbers */
const old = P.compare([{ at: at(1), view: 'front', findings: ['Hip tilt (left hip lower)'] }, { at: at(20), view: 'both', findings: [], m: { hp: 1 } }], null, now);
check('no numbers on one date: the notes are shown, no number is invented', old.rows.length === 0 && old.noted.from[0] === 'Hip tilt (left hip lower)' && old.noted.to.length === 0);
check('one result: nothing to compare', P.compare([scans[0]], null, now) === null && P.compare([], null, now) === null && P.compare(undefined, null, now) === null);
check('a front-only and a side-only day are not put side by side', P.choices([{ at: at(1), view: 'front', m: { sh: 1 } }, { at: at(2), view: 'side', m: { hd: 1 } }], now) === null);
check('a retake the same day replaces the first, and is not its own earlier date', (() => { const d = P.postureDays([{ at: at(1, 9), view: 'front', findings: ['a'], m: { sh: 9 } }, { at: at(1, 10), view: 'front', findings: ['b'], m: { sh: 1 } }, { at: at(1, 11), view: 'side', findings: ['c'], m: { hd: 3 } }], now); return d.length === 1 && d[0].m.sh === 1 && d[0].m.hd === 3 && d[0].noted.join() === 'b,c'; })());
check('a future record is ignored', P.postureDays([{ at: now + 864e5, view: 'front', m: { sh: 1 } }], now).length === 0);

/* wiring */
const app = src('js/app.js');
check('both scan paths keep the numbers, and no picture', /findings: r\.findings\.map\(f => f\.title\), m: POSC\.numbersOf\(r\) \}/.test(app) && /m: POSC\.numbersOf\(f, sd\) \}/.test(app) && !/toDataURL|drawImage|Blob/.test(src('js/posture-compare.js') + src('js/posture-compare-ui.js')));
check('the physio line stays on the screen', /A screen, not a diagnosis\. If something hurts, see a physio\./.test(src('index.html')));
process.exit(fails ? 1 : 0);
