// Tracker test (js/trackertest.js): both trackers beside a reference that is not a tracker. Synthetic skeletons check
// the sums only; they say nothing about how well either tracker reads a real person. Run: node tests/trackertest.test.mjs
import { SideCount, fair, heldAngle, record, results, lineOf, load, save, ENOUGH } from '../js/trackertest.js';
import { CompareLog } from '../js/arlive.js';
import { TRACKER_TABLE } from '../js/tracker-table.js';
import { exFor } from '../js/library.js';
import { SquatDemo } from '../js/demo.js';
import { readFileSync } from 'node:fs';
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${d ? ' — ' + d : ''}`); if (!ok) fails++; };
// The same made-up squatter through both counters: same points, same answer.
const run = dt => { const c = new SideCount(exFor('squat')), d = new SquatDemo(); for (let t = 0; t < 60000 && !d.done; t += dt) { const px = d.frame(t); if (px) c.push(t, px); } return c; };
{ const a = run(33), b = run(42), slow = run(125), x = a.answers(), y = b.answers();
  check('a set is counted', x.reps === 8, JSON.stringify(x)); check('24 pictures a second (what the test asks the phone for): the same count', y.reps === x.reps, JSON.stringify(y));
  check('8 a second, the old recorder: reps are lost, so it is refused as unfair', slow.answers().reps < x.reps && !fair({ arkit: a, standard: slow }) && fair({ arkit: a, standard: b }) && !fair(null));
  check('answers have the clip-review shape', Object.entries(x).every(([k, v]) => (k === 'reps' ? Number.isInteger(v) : k.startsWith('fault:') && v === true))); }
{ const c = { arkit: { push() { this.n = (this.n || 0) + 1; } }, standard: { push() { this.n = (this.n || 0) + 1; } } }, log = new CompareLog({}, c), px = Array.from({ length: 33 }, () => ({ x: 1, y: 1, v: 1 }));
  log.pushAr(0, px); log.pushAr(33, px); log.pushStd(1, px); check('the comparison log feeds each counter its own tracker', c.arkit.n === 2 && c.standard.n === 1); }
// Held angle
const pairs = f => Array.from({ length: 150 }, (_, i) => { const t = i * 40, [a, s] = f(t); return { t, arkit3d: { kneeL: a }, standard2d: { kneeL: s } }; });
{ const h = heldAngle(pairs(t => (t < 2500 ? [170 - t / 40, 170 - t / 40] : [100 + (t % 3), 92 + (t % 2)])), 'knee', 'L');
  check('held angle: read from the still part, as a bend', h && Math.abs(h.arkit - 79) <= 1 && Math.abs(h.standard - 87) <= 1, JSON.stringify(h));
  check('never still: no reading', heldAngle(pairs(t => [170 - t / 40, 170 - t / 40]), 'knee', 'L') === null);
  check('joint not seen: no reading', heldAngle(pairs(() => [null, 90]), 'knee', 'L') === null && heldAngle(pairs(() => [90, 90]), 'hip', 'L') === null); }
// Records need a reference
const counts = { arkit: { reps: 5, 'fault:x': true }, standard: { reps: 4 } }, base = { ex: 'squat', name: 'Back squat', person: 1, kind: 'reps', at: 1, counts };
check('no reference, no record', !record({ ...base }) && !record({ ...base, ref: { reps: NaN } }) && !record({ ...base, ref: { reps: 4.5 } }) && !record({ ...base, kind: 'hold', joint: 'knee', side: 'L', held: null, ref: { angle: 80 } }) && !record({ ...base, kind: 'hold', joint: 'knee', side: 'L', held: { arkit: 1, standard: 1 }, ref: { angle: NaN } }));
const one = record({ ...base, ref: { reps: 5 } });
check('record keeps both readings and the person\'s count', one.ref.reps === 5 && one.readings.length === 2 && one.readings[0].model === 'arkit' && one.readings[0].answers['fault:x'] === true);
check('no name, picture or video in a record', !/video|image|data:|landmark|px/i.test(JSON.stringify(one)));
{ const r = results([one, record({ ...base, person: 2, ref: { reps: 4 } })])[0];
  check('results: each tracker against the count, agreement is not used', r.sets === 2 && r.people === 2 && r.by.arkit.exact === 1 && r.by.standard.exact === 1 && r.by.arkit.lean === 0.5 && lineOf(r, 'arkit') === '1 of 2 counts right');
  check(`under ${ENOUGH} sets is too few to say`, !r.enough && results(Array(ENOUGH).fill(one))[0].enough); }
{ const h = record({ ...base, kind: 'hold', joint: 'knee', side: 'L', held: { arkit: 95, standard: 84 }, ref: { angle: 90, how: 'goniometer' } }), r = results([h])[0]; check('held angles: distance from the goniometer', r.by.arkit.off === 5 && r.by.standard.off === 6 && r.by.standard.lean === -6); }
{ const m = {}, st = { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; for (let i = 0; i < 305; i++) save({ ...one, at: i }, st); check('kept on the phone, the last 300', load(st).length === 300 && load(st)[0].at === 5); m.qk_trackertest = '{bad'; check('a broken store is an empty list', load(st).length === 0); }
{ const sw = readFileSync(new URL('../ios/App/App/ARBodyLivePlugin.swift', import.meta.url), 'utf8'), app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'); check('the phone is asked for 24 pictures a second and obeys', /imageRate: me\.ttest \? 24/.test(app) && /imageRate/.test(sw) && /lastImage >= imageGap/.test(sw)); }
{ const src = readFileSync(new URL('../js/trackertest.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/trackertest-ui.js', import.meta.url), 'utf8');
  check('it never edits the tracker table or the training log', !/TRACKER_TABLE|S\.sessions|persist\(/.test(src) && TRACKER_TABLE['pattern:squat'] === 'arkit'); }
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
