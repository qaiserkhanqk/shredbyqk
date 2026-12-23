// Codex regression brief, 23 Dec 2026, Phase 10: Performance Lab replay when the 3D skeleton asset is missing.
// js/coach-perflab.js loaded the asset first and built the angle frames after it, inside one try. A missing, damaged
// or offline asset left the coach with "The 3D skeleton could not be loaded." and no numbers, although the angles
// were already in the report. Now the frames are prepared independently (js/replay-pose.js prepareReplay) and the
// same time-indexed table used without WebGL2 is shown. Angles the report withholds stay withheld in the table.
// Production functions only. Run: node tests/codex-p10-replay-fallback.test.mjs   (TZ=Asia/Dubai and TZ=Asia/Karachi)
import { readFileSync } from 'node:fs';
import * as RP from '../js/replay-pose.js';
import * as K from '../js/skeleton3d.js';
import * as U from '../js/move-ui.js';

let fails = 0, n = 0;
const ok = (name, pass, detail) => { n++; if (!pass) fails++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${!pass && detail !== undefined ? '  — ' + JSON.stringify(detail)?.slice(0, 400) : ''}`); };
const curves = { t: [0, 0.1, 0.2, 0.3], kneeL: [10, 20, 30, 40], kneeR: [11, 21, 31, 41], hipL: [5, 6, 77, 8], hipR: [9, 9, 9, 9] };
const report = { curves, deep: { hidden: ['hipL'] } };
const makeFrames = () => K.angleFrames(report.curves, report.deep.hidden);
const missing = async () => { throw new Error('Skeleton files missing.'); };

ok('P10-01 the replay preparation exists', typeof RP.prepareReplay === 'function');
const run = async loadSkeleton => (RP.prepareReplay ? RP.prepareReplay({ makeFrames, loadSkeleton }) : { frames: null, skeleton: null, why: 'no function' });
{
  const r = await run(missing);
  ok('P10-02 asset missing: the angle frames are still prepared', Array.isArray(r.frames) && r.frames.length === 4 && r.skeleton === null, { frames: r.frames?.length, why: r.why });
  ok('P10-03 asset missing: the reason is given, not an exception', r.why === 'missing' || r.why === 'offline', r.why);
  const table = r.frames ? U.anglesTable(r.frames, { dtype: 'angles' }) : null;
  ok('P10-04 the numbers are available as a table with a caption and headed columns', !!table && /<caption>/.test(table) && /scope="col"/.test(table) && /about 40°/.test(table), String(table).slice(0, 200));
  ok('P10-05 an angle the report withholds (left hip) is not in the table', !!table && !/Left hip/.test(table) && !/77/.test(table));
  ok('P10-06 the table says where the angles came from and that nothing is filled in', !!table && /angles sent by the server/.test(table) && /nothing is filled in/i.test(table));
}
{
  const r = await run(async () => null);
  ok('P10-07 a loader that returns nothing (damaged or unsupported asset) is treated as missing', r.skeleton === null && r.why === 'missing' && r.frames?.length === 4, r.why);
  const good = await run(async () => ({ glb: {}, manifest: {}, lod: 'high' }));
  ok('P10-08 asset present: frames and skeleton are both returned, no reason', good.frames?.length === 4 && !!good.skeleton && good.why === null, good.why);
  let order = []; await RP.prepareReplay?.({ makeFrames: () => { order.push('frames'); return makeFrames(); }, loadSkeleton: async () => { order.push('asset'); throw new Error('x'); } });
  ok('P10-09 the frames are built before the asset is asked for, so a slow or failed download cannot hold them', order.join() === 'frames,asset', order);
  const bad = RP.prepareReplay ? await RP.prepareReplay({ makeFrames: () => { throw new Error('bad curves'); }, loadSkeleton: missing }) : null;
  ok('P10-10 unreadable curves and a missing asset: empty frames and a reason, still no exception', !!bad && bad.frames.length === 0 && bad.skeleton === null);
  ok('P10-11 with no usable frames there is no table (the screen says so instead of showing an empty grid)', U.anglesTable([], { dtype: 'angles' }) === null);
}
{
  const src = readFileSync(new URL('../js/coach-perflab.js', import.meta.url), 'utf8');
  ok('P10-12 the coach\'s replay uses that preparation', /RP\.prepareReplay\(/.test(src));
  ok('P10-13 and shows the table with an accessible name when the asset is missing', /if \(!skeleton\) \{[\s\S]{0,900}The 3D skeleton could not be loaded[\s\S]{0,300}listed over time[\s\S]{0,200}aria-label="Angles over time"/.test(src));
}
console.log(`\ncodex-p10-replay-fallback: ${n - fails} PASS, ${fails} FAIL`);
if (fails) process.exit(1);
