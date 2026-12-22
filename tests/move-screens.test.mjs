// Pure parts of the in-app movement screens (15 Dec 2026): the set's pose buffer (bounded, permitted data only),
// the rehab results data from a real movement check, and the athlete receipt redaction. Synthetic data only.
// Run: node tests/move-screens.test.mjs
import assert from 'node:assert/strict';
import { newPoseBuffer, pushPose, POSE_KEEP, trimLeadGap } from '../js/move-contract.js';
import { rehabResultsData, rehabResultsCard, athleteReceiptHtml, romInspect as romInspect0, romInspectWhy } from '../js/move-ui.js';
import { athletePayload, REVIEWING } from '../js/pair-session.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

// Rehab checks in 3D: the joint to isolate draws the check's own number; nothing else is offered or invented.
// 17 Dec 2026 (brief §6): a deliberate change. romInspect now also needs units, a recording-quality level, a camera
// recording and its frames. The cases below give a complete record (REC) so they keep testing what they tested.
const FR = [{ t: 0, px: [] }, { t: 67, px: [] }], REC = { units: '°', level: 'good', method: 'camera' };
const romInspect = (test, rec, ctx = { frames: FR }) => romInspect0(test, rec && typeof rec === 'object' ? { ...REC, ...rec } : rec, ctx);
{ // Checks before any conversion: a genuine 0° is kept; everything else that is not a real angle is refused.
  ok(romInspect('kneeExtension', { value: 0, side: 'R' })?.lo === 180, 'rehab 3D: a genuine 0° is kept (fully straight)');
  for (const bad of [null, '', ' ', '  \t', true, false, '112', '0', NaN, Infinity, -Infinity, -1, 181, undefined, {}, []])
    ok(romInspect('kneeFlexion', { value: bad, side: 'L' }) === null, `rehab 3D: value ${JSON.stringify(bad)} refused`);
  ok(romInspectWhy('kneeFlexion', { ...REC, value: '' }, { frames: FR }) === 'no measured angle' && romInspectWhy('kneeFlexion', { ...REC, value: false }, { frames: FR }) === 'no measured angle', 'rehab 3D: empty text and booleans are not read as 0°');
  ok(romInspect('kneeFlexion', { value: 90, side: 'L', units: 'cm' }) === null && romInspect('kneeFlexion', { value: 90, side: 'L', units: undefined }) === null, 'rehab 3D: units must be degrees');
  ok(romInspect('kneeExtension', { value: 7, side: 'L', units: '° short of straight' }) !== null, 'rehab 3D: "° short of straight" is degrees');
  ok(romInspect('kneeFlexion', { value: 90, side: 'L', level: 'poor' }) === null && romInspect('kneeFlexion', { value: 90, side: 'L', level: undefined }) === null && romInspect('kneeFlexion', { value: 90, side: 'L', level: undefined, quality: 30 }) === null, 'rehab 3D: poor or unknown recording quality draws nothing');
  ok(romInspect('kneeFlexion', { value: 90, side: 'L', level: undefined, quality: 85 }) !== null, 'rehab 3D: a good 0–100 quality score is accepted');
  ok(romInspect('kneeFlexion', { value: 90, side: 'L', method: 'sensor' }) === null, 'rehab 3D: a phone-on-limb number is not drawn on a camera replay');
  ok(romInspect('kneeFlexion', { value: 90, side: 'L' }, { frames: [] }) === null && romInspect('kneeFlexion', { value: 90, side: 'L' }, {}) === null, 'rehab 3D: no recording, nothing drawn');
  ok(romInspect('kneeFlexion', { value: 90, side: 'L', test: 'hipFlexion' }) === null, 'rehab 3D: the record must be for this test');
  ok(romInspect('kneeFlexion', { value: 90, side: 'L' }).requireSide === true && romInspect('kneeFlexion', { value: 90 }).side === undefined, 'rehab 3D: the side is never guessed (the viewer withholds the line)');
}
{ const k = romInspect('kneeFlexion', { value: 112, side: 'L' });
  // 17 Dec 2026, QK master brief rev 3: the measurement is off until asked for (no arc in any default state), and one
  // wording everywhere: bend from straight, "Knee bend: about 112° (0° = straight)".
  ok(k.joint === 'knee' && k.side === 'L' && k.lo === 68 && k.hi === 180 && !k.startOn, 'rehab 3D: knee bend 112° measured at 68° joint angle (180 = straight), off until asked');
  ok(k.label === 'Knee bend: about 112° (0° = straight)', 'rehab 3D: the one label wording');
  ok(/Knee bend this check: about 112° \(0° = straight\)/.test(k.text) && /estimates, not clinical measurements/.test(k.text) && !/diagnos|accurate|validated|treat|cure/i.test(k.text), 'rehab 3D: knee bend words');
  const e = romInspect('kneeExtension', { value: 7, side: 'R' });
  ok(e.joint === 'knee' && e.lo === 173 && e.hi === 180 && /Knee bend at its straightest: about 7° \(0° = straight\)/.test(e.text) && /short of straight/.test(e.text), 'rehab 3D: knee straightening draws the gap to straight');
  ok(romInspect('hipFlexion', { value: 95, side: 'L' }).joint === 'hip', 'rehab 3D: hip forward lift isolates the hip');
  ok(['shoulderFlexion', 'ankleDorsiflexion', 'trunkFlexion', 'chairStand30'].every(t => romInspect(t, { value: 40 }) === null), 'rehab 3D: joints the view cannot isolate get the plain replay');
  ok(romInspect('kneeFlexion', { value: NaN }) === null && romInspect('kneeFlexion', { L: 100, R: 110 }) === null && romInspect('kneeFlexion', { value: 200 }) === null, 'rehab 3D: no number, no arc');
  ok(romInspect('kneeFlexion', { value: 90, side: 'left' }).side === undefined, 'rehab 3D: unknown side left for the viewer to pick');
  const d = rehabResultsData({ results: [{ test: 'kneeFlexion', side: 'L', value: 112 }, { test: 'kneeFlexion', side: 'R', skipped: true, reason: 'pain' }], has3d: ['kneeFlexion|L', 'kneeFlexion|R'] });
  ok(d.checks[0].view3d === 'kneeFlexion|L' && !d.checks[1].view3d, 'rehab 3D: "View in 3D" only for a measured check that has frames');
  ok(/data-view3d="kneeFlexion\|L"/.test(rehabResultsCard(d)) && !/data-view3d/.test(rehabResultsCard(rehabResultsData({ results: [{ test: 'kneeFlexion', side: 'L', value: 112 }] }))), 'rehab 3D: no frames, no button');
}

// A stray frame before a pause at the start (countdown) is dropped; pauses later in the set stay.
{ const F = [0, 2500, 2567, 2633, 5000, 5067].map(t => ({ t }));
  ok(trimLeadGap(F)[0].t === 2500 && trimLeadGap(F).length === 5, 'replay: lead frame before a 2.5 s pause dropped, later pause kept');
  ok(trimLeadGap([{ t: 0 }, { t: 67 }]).length === 2 && trimLeadGap(null).length === 0, 'replay: nothing trimmed without a lead pause');
}

// Pose buffer
const px = Array.from({ length: 33 }, (_, i) => ({ x: 100 + i + 0.123, y: 200 + i, z: -0.4, visibility: 0.876, presence: 0.9 }));
const b = newPoseBuffer();
ok(pushPose(b, px, 0) && !pushPose(b, px, 20), 'pose: frames closer than 1/15 s are not kept');
ok(pushPose(b, px, 70), 'pose: the next frame after 1/15 s is kept');
const f = b.frames[0].px;
ok([1, 2, 3, 4, 5, 6, 9, 10].every(i => f[i] === null), 'pose: eye and mouth points are never kept');
ok([0, 7, 8, 11, 23, 32].every(i => f[i] && Object.keys(f[i]).sort().join() === 'visibility,x,y'), 'pose: only x, y and visibility; no depth or presence');
ok(f[0].x === 100.1 && f[0].visibility === 0.88, 'pose: rounded to 0.1 px and 0.01');
ok(!pushPose(b, null, 200) && !pushPose(null, px, 300) && !pushPose(b, px, NaN), 'pose: bad input stores nothing');
const big = newPoseBuffer();
for (let i = 0; i < POSE_KEEP.maxFrames + 50; i++) pushPose(big, px, i * 70);
// 17 Dec 2026 (brief §6): a deliberate change. Frames are now dropped from the middle, not the start, so the first rep
// of a long set can still be replayed; the first frame after the dropped stretch is marked as a gap.
// 18 Dec 2026 (V300 audit, phase 5): a deliberate change. A full buffer first thins the frames after the first 20 s
// (about 5 a second, never a step longer than the replay hold), so a 63 s set keeps all of itself with no hole; only a
// set past about 2 minutes 20 s still drops from the middle with one explicit gap. tests/replay-gap.test.mjs covers it.
ok(big.frames.length <= POSE_KEEP.maxFrames && big.dropped === 0 && big.frames[0].t === 0 && big.frames.at(-1).t === (POSE_KEEP.maxFrames + 49) * 70, 'pose: bounded, the start and the newest frames kept');
ok(big.frames.every((f, i) => !i || f.t - big.frames[i - 1].t <= 225) && !big.frames.some(f => f.gapBefore), 'pose: a 63 s set is thinned, not holed');
const huge = newPoseBuffer();
for (let i = 0; i < 2400; i++) pushPose(huge, px, i * 70);
ok(huge.frames.length === POSE_KEEP.maxFrames && huge.dropped > 0 && huge.frames[0].t === 0 && huge.frames.at(-1).t === 2399 * 70, 'pose: a 168 s set: bounded, the start and the newest frames kept');
ok(huge.frames[POSE_KEEP.head].gapBefore === true && huge.frames.filter(f => f.gapBefore).length === 1, 'pose: one explicit gap where the middle was dropped');
ok(POSE_KEEP.maxFrames / POSE_KEEP.hz === 60, 'pose: about one minute kept');

// Rehab results data
// 22 Dec 2026: Wednesday 16 Dec, 14:00 on the machine's own clock (was 10:00 UTC, 14:00 in Dubai). "A week on" is a date
// on the phone's own calendar; 10:00 UTC is already Thursday 17 Dec at UTC+14, so the date check failed there.
const NOW = new Date(2026, 11, 16, 14).getTime();
const results = [
  { test: 'kneeFlexion', side: 'L', value: 110 }, { test: 'kneeFlexion', side: 'R', value: 135 },
  { test: 'squatDepth', skipped: true, reason: 'pain' }, { test: 'lunge', side: 'L', skipped: true, reason: 'cant' }];
const findings = [{ test: 'kneeFlexion', side: 'L', text: 'Left knee bend: about 110°, less than your right (about 135°).' }, { test: 'squatDepth', skipped: true, text: 'x' }];
const d = rehabResultsData({ results, findings, names: { kneeFlexion: 'Knee bend' }, now: NOW });
ok(d.checks.length === 4, 'rehab: one line per result, nothing added');
ok(d.checks[0].status === 'checked' && /less than your right/.test(d.checks[0].words) && d.checks[0].side === 'left', 'rehab: the finding goes with its side');
ok(d.checks[1].words === 'Recorded. This is your starting point.', 'rehab: a side with no finding is just recorded');
ok(d.checks[2].status === 'not-checked' && d.checks[2].reason === 'Too painful to do today.' && d.checks[2].retry === 'squatDepth|', 'rehab: pain skip with reason and retry');
ok(d.checks[3].reason === 'You couldn’t get into position.' && d.checks[3].retry === 'lunge|L', 'rehab: position skip keeps its side');
ok(d.checks[2].name === 'squatDepth', 'rehab: unknown name falls back to the id, never invented');
ok(/gently/.test(d.next) && /Wednesday 23 December, at your weekly check-in\./.test(d.recheckOn), 'rehab: next step and the date a week on');
const html = rehabResultsCard(d);
ok(/data-retry="lunge\|L"/.test(html) && !/tear|damage|diagnos|cure|treat/i.test(html), 'rehab: card has retry buttons and no clinical claims');
ok(!/gently/.test(rehabResultsData({ results: results.slice(0, 2), findings, now: NOW }).next), 'rehab: all checked → plan set from the checks');

// Athlete receipt
const me = { id: 'ath-me' };
const rep = { testId: 't1', athleteId: 'ath-me', retestAt: NOW + 20 * 864e5, findings: [{ text: 'Left knee bent about 14° less than your right.', matters: 'Even knees share the load.' }, { text: 'Hips stayed level.', matters: null }] };
const r1 = athleteReceiptHtml({ view: { reports: [rep], waiting: 0 }, me, payload: athletePayload, reviewing: REVIEWING, now: NOW });
ok(/Even knees share the load\./.test(r1) && /Hips stayed level\./.test(r1), 'receipt: athlete lines shown');
ok(!/14°|°/.test(r1), 'receipt: a line with a raw angle is dropped');
ok(/Next check:<\/b> 5 January/.test(r1) && !/reviewing/.test(r1), 'receipt: next check date, no reviewing line');
const r2 = athleteReceiptHtml({ view: { reports: [], waiting: 1 }, me, payload: athletePayload, reviewing: REVIEWING, now: NOW });
ok(r2.includes(REVIEWING) && !/Your assessment</.test(r2), 'receipt: before approval only the reviewing line');
const r3 = athleteReceiptHtml({ view: { reports: [rep], waiting: 0 }, me: { id: 'someone-else' }, payload: athletePayload, reviewing: REVIEWING, now: NOW });
ok(/Not available\./.test(r3) && !/Hips/.test(r3), 'receipt: another athlete\'s report is never shown');
const r4 = athleteReceiptHtml({ view: { reports: [{ ...rep, findings: [{ text: 'Knee 12° in.', matters: null }] }], waiting: 0 }, me, payload: athletePayload, reviewing: REVIEWING, now: NOW });
ok(/Your coach’s notes and drills are below\./.test(r4), 'receipt: all lines numeric → points to the notes, nothing invented');
ok(athleteReceiptHtml({ view: { reports: [rep] }, me: null, payload: athletePayload }) === '', 'receipt: no athlete → nothing');
console.log(`move-screens: ${n} checks passed`);
