// Long recordings and unrecorded stretches in the movement replay (V300 audit, phase 5, 18 Dec 2026).
// The reported defect: 1,200 frames 70 ms apart; the bounded buffer kept 900 and left a 21.07 s hole; at 30 s the
// playback clock still showed the pose recorded at 20.93 s as if it were the current movement.
// Synthetic data only. Run: node tests/replay-gap.test.mjs
import { newPoseBuffer, pushPose, POSE_KEEP } from '../js/move-contract.js';
import { ReplayClock, traceSvg } from '../js/move-ui.js';
import { coverage, HOLD_MS } from '../js/replay-pose.js';

let n = 0, fails = 0;
const check = (name, ok, extra = '') => { n++; if (!ok) { fails++; console.log('FAIL', name, extra); } else console.log('ok  ', name); };
const px = Array.from({ length: 33 }, (_, i) => ({ x: 100 + i, y: 200 + i, visibility: 0.9 }));
const maxStep = F => F.reduce((m, f, i) => (i ? Math.max(m, f.t - F[i - 1].t) : m), 0);

// The gapped recording exactly as the old buffer left it: frames 0–299 (0–20.93 s), then 600–1199 (42.00–83.93 s).
const gapped = [...Array.from({ length: 300 }, (_, i) => ({ t: i * 70, px })), ...Array.from({ length: 600 }, (_, i) => ({ t: (600 + i) * 70, px, ...(i === 0 ? { gapBefore: true } : {}) }))];
{
  check('fixture: 900 frames, a 21.07 s hole after 20.93 s', gapped.length === 900 && gapped[299].t === 20930 && gapped[300].t - gapped[299].t === 21070);
  const c = new ReplayClock(gapped.map(f => f.t), { breaks: gapped.map(f => !!f.gapBefore) });
  c.seekTime(30000);
  // The clock may only point at a recorded frame, but at 30 s it must say there is no recording rather than present
  // the 20.93 s pose as the current movement.
  const g = c.gap;
  check('at 30 s the clock reports an unrecorded stretch', !!g, JSON.stringify(g));
  check('…with the original times (20.93 s to 42.00 s, 21.07 s)', g && g.from === 20930 && g.to === 42000 && g.ms === 21070, JSON.stringify(g));
  check('…and the clock time stays 30 s (time alignment kept)', c.t === 30000);
  check('skip goes to the next recorded frame (42.00 s), never an invented one', c.skipGap() === 300 && c.t === 42000 && !c.gap);
  c.seekTime(20930 + HOLD_MS); check(`the last pose may be held for at most ${HOLD_MS} ms (the replay hold rule)`, !c.gap);
  c.seekTime(20930 + HOLD_MS + 1); check('…one millisecond later it is a gap', !!c.gap);
  c.seekTime(10000); check('inside a recorded stretch there is no gap', !c.gap);
  c.seekTime(83930); check('the last frame is not a gap', !c.gap && c.i === 899);
  // Playing through the hole keeps real time: 1 s of play moves 1 s of source time, no jump and no frozen pose.
  c.seekTime(20000); c.play(); c.tick(5000); check('playing into the hole: the clock is at 25 s and reports the gap', c.t === 25000 && !!c.gap && c.playing);
  c.tick(17500); check('playing out of the hole lands on recorded frames again', c.t === 42500 && !c.gap && gapped[c.i].t <= 42500 && gapped[c.i].t >= 42000);
  // Stepping frame by frame skips over the hole to the next recorded frame.
  c.seekIndex(299); c.step(1); check('frame step from 20.93 s goes to 42.00 s', c.t === 42000);
  check('segments: two recorded parts, by index', JSON.stringify(c.segments()) === JSON.stringify([[0, 299], [300, 899]]));
  // Timestamp gaps (the person left the frame) are handled the same way, without a gapBefore mark.
  const tg = new ReplayClock([0, 67, 133, 200, 1500, 1567]); tg.seekTime(800);
  check('a 1.3 s timestamp gap (tracking lost) is a gap too', tg.gap?.from === 200 && tg.gap?.to === 1500);
  const ok = new ReplayClock([0, 67, 133, 200]); ok.seekTime(150); check('normal 15 Hz frames: never a gap', !ok.gap);
}
{ // The angle trace shades the unrecorded stretch and never draws a line across it.
  const series = gapped.map((f, i) => ({ t: f.t, v: 40 + 30 * Math.sin(i / 10), ...(f.gapBefore ? { gap: true } : {}) }));
  const tr = traceSvg(series, { gaps: [[20930, 42000]] });
  check('trace: the hole is shaded and labelled "not recorded"', /class="mv-gap"/.test(tr.html) && /Not recorded/.test(tr.html));
  const d = /class="mv-line-path" d="([^"]*)"/.exec(tr.html)[1], moves = (d.match(/M/g) || []).length;
  check('trace: the line breaks at the hole (two separate runs)', moves === 2, moves);
}
{ // Capture: a 1,200-frame set at 70 ms now keeps the whole set, thinned, within the same memory bound.
  const buf = newPoseBuffer();
  for (let i = 0; i < 1200; i++) pushPose(buf, px, i * 70);
  const F = buf.frames, cov = coverage(F);
  check(`capture: still bounded at ${POSE_KEEP.maxFrames} frames`, F.length <= POSE_KEEP.maxFrames, F.length);
  check('capture: the first and the last frame are kept', F[0].t === 0 && F.at(-1).t === 1199 * 70);
  check(`capture: no hole longer than the ${HOLD_MS} ms hold anywhere`, maxStep(F) <= HOLD_MS && !cov.partial && !cov.gaps.length, maxStep(F));
  check('capture: the first 20 s stay at the full rate (first rep replay)', F.slice(0, POSE_KEEP.head).every((f, i) => f.t === i * 70));
  check('capture: thinned frames are marked so the replay can say so', F.some(f => f.every) && cov.thinned, JSON.stringify(cov));
  check('capture: every kept frame is a recorded one (nothing invented or moved)', F.every(f => f.t % 70 === 0));
  // A very long set (6 minutes) still stays bounded; once thinning is used up the middle is dropped as an explicit gap.
  const long = newPoseBuffer(); for (let i = 0; i < 6 * 60 * 15; i++) pushPose(long, px, i * 67);
  const L = long.frames, lc = coverage(L);
  check('6-minute set: bounded, first and newest frames kept', L.length <= POSE_KEEP.maxFrames && L[0].t === 0 && L.at(-1).t === (6 * 60 * 15 - 1) * 67);
  check('6-minute set: one explicit gap, marked partial', lc.partial && L.filter(f => f.gapBefore).length === 1, JSON.stringify({ gaps: lc.gaps.length }));
  check('6-minute set: apart from that one gap, no step longer than the hold', L.every((f, i) => !i || f.gapBefore || f.t - L[i - 1].t <= HOLD_MS));
  const c = new ReplayClock(L.map(f => f.t), { breaks: L.map(f => !!f.gapBefore) }), gi = L.findIndex(f => f.gapBefore);
  c.seekTime((L[gi - 1].t + L[gi].t) / 2); check('6-minute set: the clock reports the dropped stretch', c.gap?.next === gi);
  // Irregular camera timing: thinning never opens a hole longer than the hold even with 100 ms steps.
  const irr = newPoseBuffer(); for (let i = 0; i < 2400; i++) pushPose(irr, px, i * 100);
  check('irregular 10 Hz camera: thinning never opens a hole longer than the hold', irr.frames.every((f, i) => !i || f.gapBefore || f.t - irr.frames[i - 1].t <= HOLD_MS));
}

if (fails) { console.log(`replay-gap: ${fails} of ${n} FAILED`); process.exit(1); }
console.log(`replay-gap: ${n} checks passed`);
