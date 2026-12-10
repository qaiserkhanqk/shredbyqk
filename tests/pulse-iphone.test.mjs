// Fingertip pulse on an iPhone 12 with the flash on (QK, 2026-12-09: "it doesn't register my finger at all").
// Synthetic camera frames shaped like what the native plugin sends (average colour of the frame centre, camera clock),
// fed through the same finger check and beat finding the app uses (js/hr.js, gated as js/vitals.js does).
// The iPhone case: the flash shines through the fingertip so red is at or near the top of the scale (255), and automatic
// exposure and white balance pull green and blue up while they chase a "normal" picture. The old rule wanted red to be
// 1.3 times green, so this frame was never called a fingertip, exposure was never frozen, and no reading ever started.
// Run: node tests/pulse-iphone.test.mjs
import { fingerOn, fingerCheck, noFingerTip, ppgBest, ppgHeartRate, ppgHrv, HRV_MIN_SECS } from '../js/hr.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
let seed = 11; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());
const clip = v => Math.max(0, Math.min(255, v));

// One camera frame every 1/fps s (with a little timing jitter), starting at an iPhone-style clock (seconds since boot).
// look(t, pulse) gives the colour; pulse is 0..1, highest just after each beat (when the fingertip is darkest).
function frames(secs, look, { fps = 60, hz = 1.2, t0 = 80321.5, rrJitter = 0 } = {}) {
  const beats = []; let tb = 0.3; while (tb < secs + 1) { beats.push(tb); tb += (1 / hz) * (1 + rrJitter * gauss()); }
  const out = []; let t = 0;
  while (t < secs) {
    let p = 0; for (const b of beats) { const d = t - b; if (d > -0.2 && d < 0.7) p += Math.exp(-((d - 0.1) ** 2) / 0.004) + 0.4 * Math.exp(-((d - 0.35) ** 2) / 0.01); }
    out.push({ t: t0 + t, ...look(t, p) }); t += (1 / fps) * (0.95 + 0.1 * rand());
  }
  return out;
}
// Frames as the iPhone 12 plugin can send them with the flash on: red pinned near 255, green and blue pulled up.
const iphone12 = (t, p) => ({ r: clip(262 - 4 * p + 0.4 * gauss()), g: clip(212 - 6 * p + 0.4 * gauss()), b: clip(188 - 2 * p + 0.4 * gauss()) });
// Same fingertip once exposure is turned down and white balance is fixed for the flash (the plugin now does this).
const lockedTorch = (t, p) => ({ r: 190 - 5 * p + 0.4 * gauss(), g: 34 - 1.5 * p + 0.3 * gauss(), b: 22 + 0.3 * gauss() });
const dark = () => ({ r: 6 + 0.5 * gauss(), g: 3, b: 3 });
const room = () => ({ r: 120 + gauss(), g: 118 + gauss(), b: 110 + gauss() });
const burnt = () => ({ r: 255, g: 252, b: 246 });
// Finger sliding on and off the lens: half the time a fingertip, half the time the room, changing every ~0.3 s.
const moving = (t, p) => (Math.floor(t / 0.3) % 2 ? room() : lockedTorch(t, p));

// The app's gate (js/vitals.js): a frame counts only while a fingertip is seen; measuring starts after 3 s of fingertip.
function gate(fr, torch, secs) {
  let since = null, on = false; const samples = [];
  for (const f of fr) {
    on = fingerOn(f, { torch, wasOn: on });
    if (!on) { since = null; continue; }
    since ??= f.t;
    if (f.t - since >= 3) samples.push({ t: f.t, r: f.r, g: f.g });
    if (samples.length && samples.at(-1).t - samples[0].t >= secs) break;
  }
  return samples;
}

// 1) The bug: an iPhone 12 fingertip with the flash on must be recognised, and a heart rate must come out of it.
{
  const fr = frames(40, iphone12);
  const seen = fr.filter(f => fingerOn(f, { torch: true })).length / fr.length;
  check('iPhone 12, flash on, red near 255: the fingertip is recognised', seen > 0.95, `${Math.round(seen * 100)}% of frames`);
  const r = ppgBest(gate(fr, true, 30));
  check('iPhone 12, flash on: heart rate 72 bpm found (within 2)', r.ok && Math.abs(r.bpm - 72) <= 2, JSON.stringify({ ok: r.ok, bpm: r.bpm, ch: r.channel, why: r.reason }));
  check('iPhone 12: red is pinned at the top, so the pulse is read from green', r.channel === 'g', r.channel);
}
// 2) The same fingertip after the plugin's fix (exposure turned down, white balance fixed): classic red fingertip.
{
  const r = ppgBest(gate(frames(40, lockedTorch), true, 30));
  check('fixed exposure: heart rate 72 bpm from red', r.ok && Math.abs(r.bpm - 72) <= 2 && r.channel === 'r', JSON.stringify({ bpm: r.bpm, ch: r.channel }));
}
// 3) No fingertip: never called a fingertip, and the screen says why.
for (const [name, look, want] of [['dark', dark, 'dark'], ['room (lens uncovered)', room, 'ambient'], ['burnt out', burnt, 'bright']]) {
  const fr = frames(12, look);
  check(`${name}: not a fingertip`, fr.every(f => !fingerOn(f, { torch: true })));
  const c = fingerCheck(fr.slice(-60), true);
  check(`${name}: reason is "${want}"`, c.why === want, JSON.stringify(c));
}
check('a warm white wall without the flash is not a fingertip', !fingerOn({ r: 235, g: 205, b: 170 }) && !fingerOn({ r: 235, g: 205, b: 170 }, { torch: false }));
{
  const fr = frames(12, moving), c = fingerCheck(fr.slice(-60), true);
  check('finger sliding on and off: reason is "moving"', c.why === 'moving', JSON.stringify(c));
  check('moving: tells the person to keep still', /still/i.test(c.text), c.text);
}
check('reasons say what to do: dark → finger not over the flash and the lens the app uses', /isn't over the flash/.test(fingerCheck(frames(2, dark), true).text));
check('reasons say what to do: bright → too bright, cover', /too bright/i.test(fingerCheck(frames(2, burnt), true).text) && /cover/i.test(fingerCheck(frames(2, burnt), true).text));
check('reasons say what to do: room → cover the back camera and the flash', /lens/.test(fingerCheck(frames(2, room), true).text) && /flash/.test(fingerCheck(frames(2, room), true).text));
check('noFingerTip (one frame) still answers in the same words', /too bright/i.test(noFingerTip(burnt(), true)) && /lamp or window/.test(noFingerTip(dark(), false)));
// Once on, a fingertip stays on through small changes (pressure, breathing), but not when the room shows through.
check('hysteresis: a slightly paler fingertip stays "on" once found', !fingerOn({ r: 200, g: 165, b: 120 }) && fingerOn({ r: 200, g: 165, b: 120 }, { wasOn: true }));
check('hysteresis: the room is never "on"', !fingerOn(room(), { torch: true, wasOn: true }));

// 4) HRV: given only after a full minute of good signal; otherwise heart rate only, and the screen says so.
{
  const hrv = (secs, look = lockedTorch, j = 0.05) => ppgHrv(gate(frames(secs + 5, look, { fps: 120, hz: 1.1, rrJitter: j }), true, secs).map(s => ({ t: s.t, v: s.r })));
  const full = hrv(62);
  check(`HRV: ${HRV_MIN_SECS}+ s of good signal → RMSSD estimate`, full.ok && full.rmssd > 0, JSON.stringify({ ok: full.ok, rmssd: full.rmssd, why: full.reason }));
  const short = hrv(45);
  check('HRV: only 45 s of signal → heart rate only, with the reason', !short.ok && short.hrOnly && short.bpm > 0 && /minute/.test(short.reason), JSON.stringify(short));
  // Small hand movements every ~1.7 s: each one darkens the picture like an extra beat.
  const jolts = Array.from({ length: 45 }, (_, i) => i * 1.7 + 0.6 * rand());
  const noisyLook = (t, p) => { const f = lockedTorch(t, p); for (const a of jolts) f.r -= 6 * Math.exp(-((t - a) ** 2) / 0.004); return f; };
  const noisy = hrv(62, noisyLook, 0.05);
  check('HRV: a minute with small hand movements → heart rate only (if a heart rate is found), never a doubtful HRV', !noisy.ok && (noisy.hrOnly ? noisy.bpm > 0 : true), JSON.stringify({ ok: noisy.ok, hrOnly: noisy.hrOnly, bpm: noisy.bpm, why: noisy.reason }));
  check('HRV wording: an estimate, nothing medical', /estimate/i.test(short.reason) && !/diagnos|medical-grade|accurate/i.test(short.reason), short.reason);
}
// 5) Heart rate on its own still works from the iPhone 12 frames at 240 fps (HRV now asks for 120; a phone may still give 240).
{
  const r = ppgBest(gate(frames(40, iphone12, { fps: 240 }), true, 30), ppgHeartRate);
  check('iPhone 12 at 240 fps: heart rate found', r.ok && Math.abs(r.bpm - 72) <= 2, JSON.stringify({ bpm: r.bpm, why: r.reason }));
}
// 6) Finding the right lens (QK's iPhone 12 Pro Max, 2026-12-10, phone log): the "find the spot" bar.
{
  const { placementScore } = await import('../js/hr.js');
  const wrongLens = placementScore({ r: 41, g: 26, b: 13 }, { torch: true });   // dim red: finger on a lens away from the flash
  const rightLens = placementScore({ r: 206, g: 150, b: 110 }, { torch: true }); // bright, clearly red
  const uncovered = placementScore({ r: 120, g: 118, b: 115 }, { torch: true }); // room picture
  const leak = placementScore({ r: 255, g: 240, b: 230 }, { torch: true });      // light round the finger
  check('placement bar: low on the wrong lens (red 41)', wrongLens < 0.3, String(wrongLens));
  check('placement bar: full on the right lens and flash', rightLens >= 0.7, String(rightLens));
  check('placement bar: empty with the camera uncovered or light leaking', uncovered < 0.1 && leak < 0.3, `${uncovered} ${leak}`);
}
// 7) One wording for where the finger goes, and the burnt-out (saturated) check that dims the torch (2026-12-10).
{
  const { FINGER_SPOT, fingerSpot, torchSaturated } = await import('../js/hr.js');
  check('finger spot: "the flash and the lens beside it" with the flash on', FINGER_SPOT === 'the flash and the lens beside it' && fingerSpot(true) === FINGER_SPOT);
  const texts = ['dark', 'bright', 'ambient', 'moving'].map(k => fingerCheck(k === 'dark' ? [{ t: 0, r: 5, g: 2, b: 2 }] : k === 'bright' ? [{ t: 0, r: 255, g: 252, b: 250 }] : k === 'ambient' ? [{ t: 0, r: 120, g: 118, b: 110 }] : Array.from({ length: 20 }, (_, i) => ({ t: i / 20, ...(i % 2 ? { r: 120, g: 118, b: 110 } : { r: 200, g: 40, b: 25 }) })), true).text);
  check('no old wording ("back camera and the flash", "camera and flash") with the flash on', texts.every(t => !/back camera and the flash|camera and flash/.test(t)), texts.join(' | '));
  check('bright/ambient/moving advice names the flash and the lens beside it', texts.slice(1).every(t => t.includes(FINGER_SPOT)), texts.join(' | '));
  const pinned = Array.from({ length: 60 }, (_, i) => ({ t: i / 50, r: 255, g: 212, b: 188 }));
  const fine = Array.from({ length: 60 }, (_, i) => ({ t: i / 50, r: 205, g: 60, b: 30 }));
  check('saturated: red pinned at 255 for a second → dim the torch', torchSaturated(pinned));
  check('not saturated: a well-lit fingertip (red 205) keeps full power', !torchSaturated(fine));
  check('not saturated: too short a stretch to judge', !torchSaturated(pinned.slice(0, 20)));
}
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
