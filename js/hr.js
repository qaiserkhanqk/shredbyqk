// Heart rate, HRV and alertness maths. Pure functions with no browser APIs, so every one is unit tested.
// Accuracy notes and sources: SCIENCE.md §11.

import * as AL from './alertness.js';
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, a.length - 1)); };
export const median = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

// Remove artefacts (missed or extra beats): outside 300–2000 ms, or more than 20% away from the recent median.
export function cleanRR(rr) {
  const inRange = rr.filter(x => x >= 300 && x <= 2000), start = median(inRange);
  const out = []; let removed = rr.length - inRange.length;
  for (const x of inRange) {
    const ref = out.length >= 3 ? median(out.slice(-5)) : start;
    if (Math.abs(x - ref) / ref > 0.2) { removed++; continue; }
    out.push(x);
  }
  return { rr: out, removed, pctRemoved: rr.length ? removed / rr.length : 1 };
}

// RMSSD: the standard short-recording HRV measure, mainly reflecting the rest-and-digest (vagal) system.
export function rmssd(rr) {
  if (rr.length < 2) return NaN;
  let s = 0; for (let i = 1; i < rr.length; i++) s += (rr[i] - rr[i - 1]) ** 2;
  return Math.sqrt(s / (rr.length - 1));
}

// A usable HRV reading needs enough clean beats and few artefacts; otherwise the client is asked to repeat it.
export function hrvReading(rawRR, { minBeats = 40, maxArtefacts = 0.1 } = {}) {
  const c = cleanRR(rawRR);
  if (c.rr.length < minBeats) return { ok: false, reason: 'Not enough clear beats. Keep your fingertip still on the camera for the whole minute.' };
  if (c.pctRemoved > maxArtefacts) return { ok: false, reason: 'Too many irregular beats in this reading. Sit still and try again.' };
  const v = rmssd(c.rr);
  return { ok: true, rmssd: Math.round(v * 10) / 10, ln: Math.log(v), bpm: Math.round(60000 / mean(c.rr)), beats: c.rr.length, artefacts: c.removed };
}

/* ---------- Phone camera (fingertip photoplethysmography) ---------- */
// The fingertip covers the camera and flash; each heartbeat briefly darkens the image.
// Red clearly dominant. Without a flash (iPhone browsers can't switch it on) room light through a fingertip is dim.
// torch: the flash is on. wasOn: a fingertip was seen on the last frame, so small changes (pressure, breathing) don't
// drop it.
// iPhone 12 (QK, 2026-12-09, "doesn't register my finger at all"): with the flash on, red sits at or near 255 and the
// camera's automatic exposure and white balance pull green and blue up as they chase a "normal" picture, e.g. red 255,
// green 212, blue 188. The old rule wanted red at least 1.3 times green, so that frame was never a fingertip; and
// because exposure is only frozen once a fingertip is seen, the camera never settled and no reading ever started.
// A fingertip lit by the flash still has red highest, then green, then blue, well apart; a burnt-out picture
// (light getting round the finger) has all three near 255.
export function fingerOn({ r, g, b }, { torch = false, wasOn = false } = {}) {
  if (!(r > (wasOn ? 15 : 20))) return false;
  const k = wasOn ? 1.15 : 1.3;
  if (r > k * g && r > k * b) return true;
  return (torch || wasOn) && r >= 200 && g <= (wasOn ? 0.95 : 0.92) * r && b <= 0.85 * r && r - b >= 40;
}

// The iPhone part says for itself whether a fingertip covers the lens, and acts on it (it looks at the other cameras when it
// sees none). So its answer is used where there is one: two different answers left QK waiting on the wrong camera (27 Dec 2026).
export const fingerSeen = (rgb, covered, opts) => covered ?? fingerOn(rgb, opts);

// How well the fingertip sits over the right lens, 0–1, for the live "find the spot" bar (QK's iPhone 12 Pro Max,
// 2026-12-10: three lenses, didn't know which one; the phone's log showed red 41 of 255, i.e. the finger was on a lens
// away from the flash). Only one lens is used. Over it, with the flash under the same fingertip, the picture is bright
// and clearly red; over another lens it is dim red; with light getting round the finger it is pale or white.
export function placementScore({ r, g, b }, { torch = false } = {}) {
  if (!(r > 15)) return 0;
  const clamp = x => Math.max(0, Math.min(1, x));
  const redness = clamp((r / Math.max(1, g) - 1.05) / 0.35) * clamp((r - b) / 60);
  const lit = torch ? (r < 150 ? clamp((r - 15) / 135) : r <= 248 ? 1 : 0.75) : clamp((r - 15) / 80);
  return Math.round(redness * lit * 100) / 100;
}

// Where the fingertip goes, said the same way everywhere (index.html #mGuide, js/vitals.js): only one lens is used,
// the main one, and it sits beside the flash on every iPhone.
export const FINGER_SPOT = 'the flash and the lens beside it';
export const fingerSpot = torch => torch ? FINGER_SPOT : 'the whole lens of the back camera';

// The lit fingertip is burnt out: red pinned at the top of the scale for most of the last second, so the small
// darkening of each heartbeat can't show in it. js/vitals.js then dims the torch a little (native app only).
// Likely, not proven, cause of failed readings on QK's iPhone: needs trying on the phone.
export function torchSaturated(frames, { minSecs = 1 } = {}) {
  if (frames.length < 10 || frames.at(-1).t - frames[0].t < minSecs) return false;
  return frames.filter(f => f.r >= 250).length / frames.length >= 0.9;
}

// What one frame shows when it isn't a fingertip.
function frameKind({ r, g, b }) {
  if (r < 20) return 'dark';
  if ((r > 230 && g > 0.77 * r) || Math.min(r, g, b) > 200) return 'bright';
  return 'ambient';
}

// Is a fingertip on the camera over the last second or so of frames, and if not, why not and what to do.
// why: 'finger' | 'dark' | 'bright' | 'moving' | 'ambient' (camera uncovered).
export function fingerCheck(frames, torch) {
  const cover = fingerSpot(torch);
  if (!frames.length) return { on: false, why: 'ambient', text: `Looking for your fingertip. Cover ${cover}.` };
  let was = false; const on = frames.map(f => (was = fingerOn(f, { torch, wasOn: was })));
  const share = on.filter(Boolean).length / frames.length;
  if (share >= 0.9) return { on: true, why: 'finger', text: 'Finger detected. Keep it there and stay still.' };
  const br = frames.map(f => f.r + f.g + f.b), m = mean(br), cv = sd(br) / Math.max(30, m);
  if ((share > 0.1 && share < 0.9) || cv > 0.15)
    return { on: false, why: 'moving', text: `Your finger is moving. Rest your hand and the phone on a table, lay your fingertip lightly over ${cover} and keep still.` };
  const mid = { r: median(frames.map(f => f.r)), g: median(frames.map(f => f.g)), b: median(frames.map(f => f.b)) }, why = frameKind(mid);
  const text = {
    dark: torch ? 'Too dark: your finger is on a lens the app doesn\'t use, or isn\'t over the flash. Slide it slowly across the lenses until the bar fills and your fingertip glows red.'
      : 'Too dark. Face a bright lamp or window so light shines through your fingertip.',
    bright: `Too bright: light is getting round your fingertip. Cover ${cover} completely, rest your finger lightly (don't press hard) and hold still.`,
    ambient: `No fingertip found. Cover ${cover} with the pad of one finger.`,
  }[why];
  return { on: false, why, text };
}
// One frame only (kept for older callers): the same words as fingerCheck.
export const noFingerTip = (rgb, torch) => fingerCheck([rgb], torch).text;

function movAvg(x, w) {
  const out = new Float64Array(x.length), h = w >> 1; let s = 0, lo = 0, hi = -1;
  for (let i = 0; i < x.length; i++) {
    const a = Math.max(0, i - h), b = Math.min(x.length - 1, i + h);
    while (hi < b) s += x[++hi];
    while (lo < a) s -= x[lo++];
    out[i] = s / (hi - lo + 1);
  }
  return out;
}

// Time each beat precisely. A single peak sample is noisy (camera noise is a large fraction of the pulse), so:
// 1) average all beats into one template, 2) slide the template over each beat and take the best match,
// 3) refine between frames with a parabola through the match scores. This uses the whole beat shape, not one point.
// 4) estimate how precisely each beat could be timed (14 Dec 2026 5/5 work (measurement)): the noise left after the
// template is taken away, over the template's steepness (the standard limit for timing a known shape in white noise).
// Stored as `timingSd` (ms). It is used for the quality label only, never to change the HRV number: the estimate
// depends on a noise model that has not been checked against a chest strap.
const TPL_SMOOTH = 0.05; // seconds [J]
// close (28 Dec 2026): the finer steps below are for HRV only, so heart rate reads exactly as it did.
function refineBeats(x, peaks, fs, close = false) {
  // The window follows the beat (28 Dec 2026): at 120 a minute 0.7 s also held the next beat, which moves on its own.
  const every = close ? median(peaks.slice(1).map((p, i) => p - peaks[i])) / fs || 1 : 1;
  const pre = Math.round(fs * Math.min(0.25, 0.3 * every)), post = Math.round(fs * Math.min(0.45, 0.6 * every)), L = pre + post + 1, maxLag = Math.round(fs * 0.12);
  const ok = peaks.filter(p => p - pre - maxLag - 1 >= 0 && p + post + maxLag + 1 < x.length);
  if (ok.length < 4) { const a = peaks.map(i => i); a.timingSd = NaN; return a; }
  // The average beat, smoothed over a few frames, so the camera noise left in it does not pass for steepness below (28 Dec 2026).
  const average = at => {
    const w = close ? Math.max(1, Math.round(fs * TPL_SMOOTH)) : 1, a = new Float64Array(L + 2 * w); for (const p of at) for (let k = 0; k < a.length; k++) a[k] += x[Math.max(0, Math.min(x.length - 1, p - pre - w + k))] / at.length;
    const t = movAvg(a, w).slice(w, w + L), m = t.reduce((q, v) => q + v, 0) / L; return t.map(v => v - m);
  };
  // A bumped beat (over 3 times the usual height [J]) stays out of the average, or it bends every other beat's timing.
  const tall = ok.map(p => { let lo = Infinity, hi = -Infinity; for (let k = p - pre; k <= p + post; k++) { lo = Math.min(lo, x[k]); hi = Math.max(hi, x[k]); } return hi - lo; }), most = 3 * median(tall), usual = close ? ok.filter((_, i) => tall[i] <= most) : ok;
  const tpl = average(usual);
  const score = (c) => { let m = 0; for (let k = 0; k < L; k++) m += x[c - pre + k]; m /= L; let s = 0; for (let k = 0; k < L; k++) s += (x[c - pre + k] - m) * tpl[k]; return s; };
  const bestOf = p => { let best = p, bs = -Infinity; for (let c = p - maxLag; c <= p + maxLag; c++) { const v = score(c); if (v > bs) { bs = v; best = c; } } return best; };
  // Its steepness, from two halves of the beats multiplied together: noise is not shared between them, so it can't look steep.
  const halves = [0, 1].map(h => average(usual.filter((_, i) => i % 2 === h)));
  let slope = 0; for (let k = 1; k < L - 1; k++) slope += (halves[0][k + 1] - halves[0][k - 1]) * (halves[1][k + 1] - halves[1][k - 1]) / 4;
  let res = 0, rn = 0;
  for (const p of usual) { let m = 0; for (let k = 0; k < L; k++) m += x[p - pre + k]; m /= L; for (let k = 0; k < L; k++) { res += (x[p - pre + k] - m - tpl[k]) ** 2; rn++; } }
  const out = peaks.map(p => {
    if (!ok.includes(p)) return p;
    const best = bestOf(p), a = score(best - 1), b = score(best), c2 = score(best + 1), d = a - 2 * b + c2;
    return best + (d < 0 ? 0.5 * (a - c2) / d : 0);
  });
  // 28 Dec 2026: that limit is for white noise only. A tremor is not white: 0.3% of shake turned a true 10 ms HRV into 33 and
  // the limit saw nothing. So the leftover of each beat is also slid along the template's steepness, at three places away from the
  // beat itself (where it is 0 by design); how much that varies is the timing error this very noise makes. The larger one counts.
  let push = 0, pn = 0;
  if (slope > 0) for (const [i, p] of peaks.entries()) {
    if (!usual.includes(p)) continue;
    const at = Math.round(out[i]) - pre, e = new Float64Array(L); let m = 0; for (let k = 0; k < L; k++) m += x[at + k]; m /= L;
    let big = 0; for (let k = 0; k < L; k++) { e[k] = x[at + k] - m - tpl[k]; big += e[k] ** 2; }
    if (big > tpl.reduce((a, v) => a + v * v, 0)) continue; // a bump: that beat is left out below, so it must not count here
    for (const sh of [L >> 2, L >> 1, 3 * L >> 2]) { let v = 0; for (let k = 1; k < L - 1; k++) v += e[(k + sh) % L] * (tpl[k + 1] - tpl[k - 1]) / 2; push += (v / slope) ** 2; pn++; }
  }
  const white = slope > 0 && rn ? Math.sqrt(res / rn / slope) : NaN;
  out.timingSd = (pn ? Math.sqrt(push / pn) : white) / fs * 1000;
  // How far each beat is from the person's own average beat (28 Dec 2026), as a share of that beat's size. Smoothed over 1/30 s
  // first, so camera noise counts for little. null = a beat at the very start or end, which could not be timed closely.
  const soft = movAvg(x, Math.max(1, Math.round(fs / 30))), size = Math.sqrt(tpl.reduce((a, v) => a + v * v, 0) / L) || 1;
  out.misfit = out.map((c, i) => {
    if (!ok.includes(peaks[i])) return null;
    const at = Math.round(c) - pre; let m = 0, e = 0; for (let k = 0; k < L; k++) m += soft[at + k]; m /= L;
    for (let k = 0; k < L; k++) e += (soft[at + k] - m - tpl[k]) ** 2;
    return Math.sqrt(e / L) / size;
  });
  return out;
}

// The camera's real frame rate, rounded to a common rate (30, 60, 120, 240). Timing is resampled at this rate,
// so a 60 fps camera keeps its finer timing instead of being thrown back to 30.
export function frameRate(samples) {
  if (samples.length < 2) return 30;
  const r = (samples.length - 1) / (samples.at(-1).t - samples[0].t);
  return [30, 60, 120, 240].reduce((a, b) => Math.abs(b - r) < Math.abs(a - r) ? b : a);
}

// samples: [{t: seconds, v: mean red brightness}] at the camera's (irregular) frame rate.
// The whole recording read as one piece: every beat timed. One hand movement can spoil it (see steadyRate below).
function strictRate(samples, { fs = frameRate(samples), minBeats = 8, close = false } = {}) {
  if (samples.length < fs * 4) return { ok: false, reason: 'Recording too short.' };
  const t0 = samples[0].t, n = Math.floor((samples.at(-1).t - t0) * fs);
  const x = new Float64Array(n); let j = 0;
  for (let k = 0; k < n; k++) {        // resample to an even rate
    const t = t0 + k / fs;
    while (j < samples.length - 2 && samples[j + 1].t < t) j++;
    const a = samples[j], b = samples[j + 1], f = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0;
    x[k] = a.v + (b.v - a.v) * f;
  }
  const trend = movAvg(x, Math.round(fs * 1.5)), detr = x.map((v, i) => trend[i] - v); // remove drift; invert so beats are peaks
  const y = movAvg(detr, Math.max(3, Math.round(fs / 6))), s = sd([...y]); // ~170 ms smoothing at any frame rate
  // A flat signal (e.g. red maxed out by the flash) has no pulse in it; without this every sample would count as a beat.
  if (!(s > 1e-3)) return { ok: false, reason: `No clear pulse. Cover ${FINGER_SPOT} completely, and press gently.` };
  const gap = Math.round(fs * 60 / 200), peaks = [];  // no two beats closer than 200 bpm
  for (let i = gap; i < n - gap; i++) {
    if (y[i] < 0.3 * s) continue;
    let top = true;
    for (let k = i - gap; k <= i + gap && top; k++) if (y[k] > y[i]) top = false;
    if (top && (!peaks.length || i - peaks.at(-1) >= gap)) peaks.push(i);
  }
  const at = refineBeats(detr, peaks, fs, close);
  const ibi = at.slice(1).map((p, i) => (p - at[i]) * 1000 / fs);
  const c = cleanRR(ibi);
  if (c.rr.length < minBeats) return { ok: false, reason: `No clear pulse. Cover ${FINGER_SPOT} completely, and press gently.` };
  const quality = 1 - c.pctRemoved;
  if (quality < 0.75) return { ok: false, reason: 'The signal was too noisy. Keep your hand still and try again.' };
  return { ok: true, bpm: Math.round(60000 / median(c.rr)), beats: c.rr.length, quality: Math.round(quality * 100) / 100, rr: c.rr, timingSd: Number.isFinite(at.timingSd) ? Math.round(at.timingSd * 100) / 100 : null, gaps: ibi, misfit: at.misfit };
}

/* ---------- Heart rate that survives small movements ---------- */
// QK, 27 Dec 2026: ill, heart rate high, three HRV checks and a heart rate check gave no number. Reproduced with
// synthetic signals: strictRate looks for beats above a share of the spread of the WHOLE recording, so one bump raised
// that bar over every real beat, worst when the pulse is faint or fast. steadyRate judges short stretches on their own:
// a bump spoils only the stretch it is in. How each stretch repeats itself (autocorrelation) is put together, by its
// middle value, to find the one beat length, then at least half of ALL the stretches must show that same beat; otherwise there is still
// no number. (Letting each stretch choose for itself gave a number for a drifting picture with no pulse in it.)
// All limits here are [J] judgement, set on synthetic signals (tests/pulse-steady.test.mjs), not on people.
export const STEADY = { win: 6, step: 1, grid: 30, strength: 0.5, agree: 0.1, share: 0.5, minSecs: 10, gap: 0.5 };

// Pieces of a recording with the finger on throughout (a gap in the samples = the finger was off, or frames were lost).
export function pulsePieces(samples, gap = STEADY.gap) {
  const out = []; let from = 0;
  for (let i = 1; i <= samples.length; i++) if (i === samples.length || samples[i].t - samples[i - 1].t > gap) { out.push(samples.slice(from, i)); from = i; }
  return out;
}

// Shaky hands (QK, 27 Dec 2026: "someone who is old and their hand moves a lot"). A tremor shakes the picture about 4 to 12
// times a second; the fastest pulse read through a shake is about 3 a second. A sharp cut between the two takes the shake out. Without it
// two shakes together passed for a fast pulse (a true 118 read 148). Weights of a windowed low-pass, 1.5 s either side [J].
const CUT = 3.1, HALF = 1.5 * STEADY.grid, SMOOTH = Float64Array.from({ length: 2 * HALF + 1 }, (_, i) => { const k = i - HALF, a = 2 * CUT / STEADY.grid; return (k ? Math.sin(Math.PI * a * k) / (Math.PI * k) : a) * (0.54 + 0.46 * Math.cos(Math.PI * k / HALF)); });
function unshake(y) {
  const out = new Float64Array(y.length);
  for (let i = 0; i < y.length; i++) { let v = 0, w = 0; for (let k = -HALF; k <= HALF; k++) if (i + k >= 0 && i + k < y.length) { v += SMOOTH[k + HALF] * y[i + k]; w += SMOOTH[k + HALF]; } out[i] = v / w; }
  return out;
}

// Drift (pressure, breathing, a sliding finger) is taken off over 1.5 s, which keeps a slow pulse, and over 0.8 s, which
// clears more drift from a quicker one. Both are looked at (bothRates) [J].
const SLOW = 1.5, QUICK = 0.8;

// One unbroken piece → an even 30-a-second signal with slow drift (pressure, breathing, sway) taken off twice. A bump is
// cut out first: seconds over twice the usual size [J] are bridged, the drift worked out again, and the bump left at 0.
function pulseWave(piece, trend = SLOW) {
  const fs = STEADY.grid, t0 = piece[0].t, n = Math.floor((piece.at(-1).t - t0) * fs), sum = new Float64Array(n + 1), cnt = new Float64Array(n + 1);
  for (const s of piece) { const k = Math.min(n, Math.floor((s.t - t0) * fs)); sum[k] += s.v; cnt[k]++; }
  let last = piece[0].v; const raw = sum.map((v, i) => (last = cnt[i] ? v / cnt[i] : last)); // slow cameras skip a slot
  const flat = x => { for (let k = 0; k < 2; k++) { const tr = movAvg(x, Math.round(fs * trend)); x = x.map((v, i) => v - tr[i]); } return x; };
  let y = flat(raw), out = new Uint8Array(n + 1);
  for (let pass = 0; pass < 2; pass++) {
    const tops = []; for (let i = 0; i < y.length; i += fs) { let m = 0; for (let k = i; k < Math.min(y.length, i + fs); k++) if (!out[k]) m = Math.max(m, Math.abs(y[k])); if (m) tops.push(m); }
    const lim = 2 * median(tops), pad = Math.round(fs * 0.15); if (!pass) out.fill(0);
    for (let i = 0; i < y.length; i++) if (Math.abs(y[i]) > lim) out.fill(1, Math.max(0, i - pad), i + pad + 1);
    if (!out.includes(1)) break;
    const x = raw.slice(); for (let i = 0; i <= n; i++) if (out[i]) { let e = i; while (e <= n && out[e]) e++; const p = i ? raw[i - 1] : raw[Math.min(n, e)], q = e <= n ? raw[e] : p; for (let k = i; k < e; k++) x[k] = p + (q - p) * (k - i + 1) / (e - i + 1); i = e; }
    y = flat(x);
  }
  y = y.map((v, i) => (out[i] ? 0 : v));
  const calm = unshake(y), rest = y.map((v, i) => v - calm[i]);
  calm.shake = sd([...calm]) > 1e-9 ? sd([...rest]) / sd([...calm]) : 0; // how much of the movement is too fast to be a pulse
  return calm;
}

// How strongly a stretch repeats itself at each beat length from 0.3 to 1.6 s (200 to 38 a minute).
const FIRST = Math.floor(0.3 * STEADY.grid), LAG0 = Math.floor(0.1 * STEADY.grid), LAG1 = Math.ceil(1.6 * STEADY.grid) + 1;
function repeats(y) {
  const c = new Float64Array(LAG1 - LAG0 + 1); if (!(sd([...y]) > 1e-3)) return c;
  for (let L = LAG0; L <= LAG1; L++) { let ab = 0, aa = 0, bb = 0; for (let i = 0; i + L < y.length; i++) { ab += y[i] * y[i + L]; aa += y[i] ** 2; bb += y[i + L] ** 2; } c[L - LAG0] = ab / Math.sqrt(aa * bb || 1); }
  return c;
}
// A beat is a rise after a clear dip: a slow sway with noise on it also has little tops, but no dip before them [J].
const DIP = 0.25, HALFWAY = 0.12;
const topsOf = c => { const t = []; for (let i = Math.max(1, FIRST - LAG0), low = Math.min(...c.slice(0, i)); i < c.length - 1; i++) { low = Math.min(low, c[i]); if (c[i] >= c[i - 1] && c[i] > c[i + 1] && c[i] - low >= DIP) t.push(i); } return t; };
const lagAt = (c, i) => { const d = c[i - 1] - 2 * c[i] + c[i + 1]; return LAG0 + i + (d < 0 ? 0.5 * (c[i - 1] - c[i + 1]) / d : 0); };

// Stretches [{ c, from, to }] → the one heart rate at least half of them show, and which ones show it; or null.
function oneRate(ws, key = 'c', share = STEADY.share) {
  if (!ws.length) return null;
  const avg = Array.from({ length: LAG1 - LAG0 + 1 }, (_, i) => median(ws.map(w => w[key][i]))); // middle value: a bump in a few stretches can't tilt it
  const tops = topsOf(avg); if (!tops.length) return null;
  const max = Math.max(...tops.map(i => avg[i])), lag = lagAt(avg, tops.find(i => avg[i] >= 0.5 * max)); // two beats together also repeat, so take the shortest clear one; half a beat never does (it comes out negative)
  // Two beats read as one: a sliding hand can blur the single beat until only every second one stands out. Then there is a
  // clear rise half way as well, so there is no number yet [J].
  const h = lag / 2 - LAG0, q = lag / 4, at = i => avg[Math.max(0, Math.min(avg.length - 1, Math.round(i)))];
  if (lag / 2 >= FIRST) for (let k = h * 0.93 - 0.5; k <= h * 1.07 + 0.5; k++) if (at(k) - (at(k - q) + at(k + q)) / 2 > HALFWAY) return null;
  // Three beats read as one (27 Dec 2026: a true 140, shaking and sliding, read 47). A third of a real beat after a beat the light
  // is on its other side, so both thirds come out negative; if both are positive there are beats there, so no number yet.
  if (lag / 3 >= FIRST && at(lag / 3 - LAG0) > 0 && at(2 * lag / 3 - LAG0) > 0) return null;
  const ok = [], bpms = [], st = [];
  for (const w of ws) { const i = topsOf(w[key]).filter(k => Math.abs(LAG0 + k - lag) <= Math.max(1, STEADY.agree * lag)).sort((a, b) => w[key][b] - w[key][a])[0];
    if (i != null && w[key][i] >= STEADY.strength) { ok.push(w); bpms.push(60 * STEADY.grid / lagAt(w[key], i)); st.push(w[key][i]); } }
  return ok.length / ws.length < share ? null : { bpm: median(bpms), ok, strength: mean(st) };
}
// One rate from both ways of taking the drift off. They must agree. If only one finds a pulse it counts only where that way
// works best (slow under 75, quick over 75), and then three quarters of the stretches must show it [J].
function bothRates(ws) {
  const a = oneRate(ws), b = oneRate(ws, 'd');
  if (a && b) return Math.abs(a.bpm - b.bpm) <= Math.max(4, 0.06 * a.bpm) ? (a.bpm < 75 ? a : b) : null;
  if (a) return a.bpm < 75 ? a : null;
  return b && b.bpm >= 75 ? oneRate(ws, 'd', 0.75) : null;
}
const covered = ws => { let secs = 0, end = -Infinity; for (const w of ws) { secs += Math.max(0, w.to - Math.max(end, w.from)); end = Math.max(end, w.to); } return secs; };

const CLEAR = 0.7; // how alike the beats in a stretch are, 0 to 1 [J]

// Are the beats too uneven for one number to be true? Each gap is held against the NEXT one, so a pulse that rises and falls
// with the breath, as it does in fit people, passes. Only said when the beats themselves are clear and much alike; a bump or a
// sliding finger is not called uneven. Set on made-up signals [J]; what else to do is with the clinicians (docs/clinical-review).
const UNEVEN = { step: 0.2, share: 0.25, gaps: 12, alike: 0.18 };
function tooUneven(samples, bpm) {
  const near = Math.round(0.5 * 60 * STEADY.grid / bpm), pieces = pulsePieces(samples); let gaps = 0, far = 0; const tops = [];
  if (pieces.length > 1) return false; // the finger came off: too little is left on each side to say
  for (const p of pieces) {
    if (p.at(-1).t - p[0].t < STEADY.win) continue;
    const y = pulseWave(p).map(v => -v), lim = 0.4 * sd([...y]); let last = null, gap = null;
    const edge = Math.max(near, STEADY.grid); // the first and last second beside a break are bent by it
    for (let i = edge; i < y.length - edge; i++) {
      if (y[i] < lim) continue;
      let top = true; for (let k = i - near; k <= i + near && top; k++) if (y[k] > y[i]) top = false;
      if (!top) continue;
      tops.push(y[i]);
      if (last != null) { const now = i - last; if (gap != null) { gaps++; if (Math.abs(now - gap) > UNEVEN.step * (now + gap) / 2) far++; } gap = now; }
      last = i;
    }
  }
  if (gaps < UNEVEN.gaps || far < UNEVEN.share * gaps) return false;
  const m = median(tops); return median(tops.map(v => Math.abs(v - m))) <= UNEVEN.alike * m;
}
const UNEVEN_SAYS = { ok: false, uneven: true, reason: 'This reading was too uneven to give one number. Sit still, rest your hand on a table and try again.' };

function steadyRate(samples) {
  const { win, step, grid } = STEADY, ws = [];
  for (const piece of pulsePieces(samples)) {
    if (piece.at(-1).t - piece[0].t < win) continue;
    const y = pulseWave(piece), q = pulseWave(piece, QUICK);
    for (let a = 0; a + win * grid <= y.length; a += step * grid) ws.push({ c: repeats(y.subarray(a, a + win * grid)), d: repeats(q.subarray(a, a + win * grid)), from: piece[0].t + a / grid, to: piece[0].t + a / grid + win });
  }
  let g = bothRates(ws);
  // A long bad patch (finger badly placed for part of it) must not hide a good run: any 16 stretches in a row, but then
  // three quarters of them must show the beat [J].
  if (!g) for (let i = 0; i + 16 <= ws.length; i += 4) { const b = bothRates(ws.slice(i, i + 16)); if (b && b.ok.length >= 12 && !(g?.ok.length >= b.ok.length)) g = b; }
  // No pulse at all, 2,602 made-up recordings (27 Dec 2026): 30 still gave a number, every one with under 58% of the stretches
  // agreeing and a likeness of 0.67 or less. So where fewer than 60% agree, what they show has to be clear [J].
  if (g && g.ok.length < 0.6 * ws.length && g.strength < CLEAR) g = null;
  const secs = g ? covered(g.ok) : 0;
  if (secs < STEADY.minSecs) return null;
  // Quality stays under strictRate's lowest passing 0.75, so a reading with every beat timed always wins (ppgBest).
  return { ok: true, steady: true, bpm: Math.round(g.bpm), beats: Math.round(secs * g.bpm / 60), quality: Math.round(0.74 * g.strength * 100) / 100, rr: [], timingSd: null };
}

const SHAKY = 0.6; // fast movement over this share of the slow movement = shaking [J]
const shakeOf = samples => median(pulsePieces(samples).filter(p => p.at(-1).t - p[0].t >= STEADY.win).map(p => pulseWave(p).shake)) || 0;

/** Heart rate from a fingertip recording: every beat timed where that works, otherwise from the steady stretches. */
export function ppgHeartRate(samples, opts = {}) { const r = anyRate(samples, opts); return r.ok && tooUneven(samples, r.bpm) ? { ...UNEVEN_SAYS, quality: r.quality, beats: r.beats } : r; }
function anyRate(samples, opts) {
  const strict = pulsePieces(samples).length === 1 ? strictRate(samples, opts) : null, steady = samples.length > 1 ? steadyRate(samples) : null;
  // Timing every beat can lock on to a shaking hand. It counts only when the calmed stretches show the same rate, or, if
  // they show none, when the picture isn't shaking: a wrong number is worse than none.
  if (strict?.ok && (steady ? Math.abs(strict.bpm - steady.bpm) <= 3 : shakeOf(samples) < SHAKY)) return strict;
  // Over 165 a minute the last of a slow shake can look like a pulse, so there both ways must agree (above) [J].
  return (steady?.bpm > 165 ? null : steady) || (strict?.ok ? { ok: false, reason: 'Your hand is moving too much to read. Rest it on a table or your lap.' } : strict) || { ok: false, reason: 'No steady pulse this time. Rest your hand on a table and try again.' };
}

/** What the bar and the live number show while measuring (js/vitals.js). update(samples) after every frame or batch;
 *  about once a second it looks at the newest stretch. secs = seconds in which a pulse was seen: it never goes back, and
 *  it stops while there is no pulse, so a full bar always means there is a reading. quietFor = seconds since a pulse. */
export function createPulseTracker() {
  const { win, grid } = STEADY, all = { r: [], g: [] }; let nextAt = -Infinity, startAt = null, shown = null, odd = 0, out = { secs: 0, bpm: null, quietFor: 0 };
  return { update(samples) {
    const now = samples.at(-1)?.t; if (now == null) return out;
    startAt ??= now; if (now < nextAt) return out;
    nextAt = now + 1;
    let i = samples.length - 1; while (i > 0 && samples[i - 1].t > now - win - 1.5 && samples[i].t - samples[i - 1].t <= STEADY.gap) i--;
    const tail = samples.slice(i); let best = null, { secs } = out, end = startAt;
    for (const ch of ['r', 'g']) {
      if (now - tail[0].t >= win + 0.1) { const p = tail.map(s => ({ t: s.t, v: s[ch] })), end6 = y => repeats(y.subarray(Math.max(0, y.length - win * grid))); all[ch].push({ c: end6(pulseWave(p)), d: end6(pulseWave(p, QUICK)), from: now - win, to: now }); }
      const g = bothRates(all[ch].slice(-16)); // the last sixteen stretches, more than one bump can touch [J]
      // A weak likeness has to hold for longer: with no pulse in the light, 8 of 60 tries showed a number after five looks [J].
      if (g && g.ok.length >= (g.strength >= CLEAR ? 5 : 10) && g.ok.length >= 0.75 * Math.min(16, all[ch].length)) { // five looks, three quarters agreeing [J]
        for (const w of g.ok) w.seen = true; if (!(best?.strength >= g.strength)) best = g; }
      const seen = all[ch].filter(w => w.seen); if (seen.length) { secs = Math.max(secs, covered(seen)); end = Math.max(end, seen.at(-1).to); }
    }
    const quietFor = now - end; // the number goes away when the pulse has been lost for a while
    // A sudden jump (over 20%) right after a bump is held back until it has outlasted the bump: one stretch's length [J].
    if (!best || quietFor >= win + 2) shown = null;
    else if (shown == null || Math.abs(best.bpm - shown) <= 0.2 * shown || ++odd > win) { shown = best.bpm; odd = 0; }
    out = { secs, quietFor, bpm: shown == null ? null : Math.round(shown) };
    return out;
  } };
}

// HRV from camera beats (28 Dec 2026). HRV is made of the small differences between neighbouring gaps, so one beat timed a
// little wrong counts far more than in a heart rate: one bump read a true 10 ms as 52. So a beat that does not look like
// this person's average beat (over 3 times the usual misfit, and over 0.8 of a beat's size [J]) is left out with the gaps on
// both sides, and so is a gap over 20% from its neighbours (as in cleanRR). Only gaps that truly follow each other are
// compared, never across one that was left out. parts: strictRate results, one for each steady piece.
export const ODD_BEAT = { times: 3, size: 0.8 };
const SHAKEN = 0.75;
function beatHrv(parts, { minBeats = 40, maxArtefacts = 0.1 } = {}) {
  let sq = 0, n = 0, out = 0, all = 0; const kept = [];
  for (const { gaps, misfit } of parts) {
    const lim = Math.max(ODD_BEAT.size, ODD_BEAT.times * median(misfit.filter(m => m != null))), start = median(gaps.filter(g => g >= 300 && g <= 2000)); let last = null; const near = [];
    for (const [i, g] of gaps.entries()) {
      if (misfit[i] == null || misfit[i + 1] == null) { last = null; continue; } // the very ends: never timed closely, so not counted at all
      all++; const ref = near.length >= 3 ? median(near.slice(-5)) : start;
      if (misfit[i] > lim || misfit[i + 1] > lim || g < 300 || g > 2000 || Math.abs(g - ref) / ref > 0.2) { out++; last = null; continue; }
      near.push(g); kept.push(g); if (last != null) { sq += (g - last) ** 2; n++; } last = g;
    }
  }
  // Most beats unlike the average one (over 0.75 of its size [J]): the hand is shaking, at any heart rate.
  if (median(parts.flatMap(p => p.misfit.filter(m => m != null))) > SHAKEN) return { ok: false, shaken: true };
  if (kept.length < minBeats || n < minBeats * 0.75 || out > maxArtefacts * all) return { ok: false };
  const v = Math.sqrt(sq / n); return { ok: true, rmssd: Math.round(v * 10) / 10, ln: Math.log(v), beats: kept.length, artefacts: out, bpm: Math.round(60000 / mean(kept)) };
}

// HRV when the recording has a slip or a bump in it: beats timed in each steady piece, and the differences between
// neighbouring beats taken only inside a piece, never across a break. Still a full minute of steady signal in all.
// 10 s is the shortest piece used [J]. Returns null when there isn't enough.
function piecedHrv(samples) {
  const parts = [];
  for (const piece of pulsePieces(samples)) {
    // Seconds that move far more than this piece usually does (over 3 times [J]) are hand movement: cut there.
    const t0 = piece[0].t, bins = []; for (const s of piece) { const b = (bins[Math.floor(s.t - t0)] ||= [Infinity, -Infinity]); b[0] = Math.min(b[0], s.v); b[1] = Math.max(b[1], s.v); }
    const lim = 3 * median(bins.filter(Boolean).map(b => b[1] - b[0])), still = piece.filter(s => { const b = bins[Math.floor(s.t - t0)]; return b[1] - b[0] <= lim; });
    parts.push(...pulsePieces(still).filter(p => p.at(-1).t - p[0].t >= 10));
  }
  const rs = parts.map(p => ({ p, r: strictRate(p, { close: true }) })).filter(x => x.r.ok && x.r.quality >= 0.9), len = p => p.at(-1).t - p[0].t;
  const secs = rs.reduce((a, x) => a + len(x.p), 0), res = beatHrv(rs.map(x => x.r));
  if (secs + 1 < HRV_MIN_SECS || !res.ok) return null;
  const fps = Math.min(...rs.map(x => measuredRate(x.p))), sds = rs.map(x => x.r.timingSd).filter(Number.isFinite);
  return { fps, timingSd: sds.length ? Math.max(...sds) : NaN, res };
}

// HRV estimate from a 60-second fingertip recording. Stricter than heart rate: one wrong beat distorts RMSSD.
// Phone-camera HRV tracks ECG closely but reads high, so it is shown only against the person's own baseline.
// HRV needs 60 frames a second or more (audit B8). A beat can only be timed to the nearest frame: at 30 fps that is
// up to 33 ms, the same size as resting HRV itself, so 30 fps adds false variability (a true 8.3 ms read 10.6 ms in
// tests; 9.8 ms at 60 fps). The rate is MEASURED from the samples, not taken from what the camera claimed. Below it,
// heart rate is still given (it averages many beats, so frame timing cancels out) and HRV is refused with a reason.
export const HRV_MIN_FPS = 55; // a 60 fps camera that drops the odd frame still counts
// HRV only from a full minute of good signal (one second of slack for frame timing). Anything less, or a signal
// that isn't steady enough, gives heart rate only, and says why (QK, 2026-12-09).
export const HRV_MIN_SECS = 60;
export const measuredRate = samples => (samples.length < 2 ? 0 : (samples.length - 1) / (samples.at(-1).t - samples[0].t));
export function ppgHrv(samples, opts = {}) {
  const r = ppgHeartRate(samples, { ...opts, close: true });
  if (!r.ok) return r;
  const hrOnly = (why, extra = {}) => ({ ok: false, hrOnly: true, bpm: r.bpm, beats: r.beats, quality: r.quality, ...extra,
    reason: `Heart rate about ${r.bpm} bpm (an estimate). HRV not shown: ${why}` });
  const pieces = pulsePieces(samples), secs = pieces.reduce((a, p) => a + p.at(-1).t - p[0].t, 0), fps = secs > 0 ? (samples.length - pieces.length) / secs : 0;
  if (fps < HRV_MIN_FPS && !opts.allowLowFps) return hrOnly(`it needs the camera at 60 frames a second, and it ran at ${Math.round(fps)} here, which would make HRV read too high. Heart rate is fine at this speed.`, { lowFps: true, fps: Math.round(fps) });
  if (secs + 1 < HRV_MIN_SECS) return hrOnly(`HRV needs a full minute of steady signal, and this reading had ${Math.round(secs)} seconds.`, { secs: Math.round(secs) });
  // Is the hand shaking? Only asked where the pulse itself is slow enough to tell: above about 93 a minute its own sharp shape
  // moves faster than CUT, and until 28 Dec 2026 a still hand with a fast heart was told it was shaking and got no HRV.
  const shaking = 2 * r.bpm / 60 < CUT && shakeOf(samples) >= SHAKY, shook = 'your hand was shaking, which blurs the tiny gaps HRV is made from. The heart rate is fine.';
  // noWait: the hand or the light is like this all the way through, so carrying on would only keep the person waiting.
  if (shaking) return hrOnly(shook, { noWait: true });
  const p = r.steady ? piecedHrv(samples) : { res: beatHrv([r]), timingSd: r.timingSd, fps }; // steady: a slip or a bump somewhere (27 Dec 2026)
  if (!p) return hrOnly('HRV needs a full steady minute. Rest your hand on a table next time.');
  if (p.res.shaken) return hrOnly(shook, { noWait: true });
  const unsteady = 'the signal wasn\'t steady enough for the whole minute. Rest your hand on a table and try again.';
  if (!p.res.ok || (!r.steady && r.quality < 0.9)) return hrOnly(unsteady);
  const c = hrvConfidence(p.res.rmssd, p.timingSd, p.fps);
  if (!opts.allowLowFps && tooHigh(p.res.rmssd, c.floorMs || 0)) return hrOnly(unsteady, { noWait: true });
  return { ...p.res, bpm: r.steady ? p.res.bpm : r.bpm, quality: r.quality, ...c };
}

// good / fair / poor for one HRV reading (14 Dec 2026 5/5 work (measurement)). Timing noise on each beat adds to RMSSD:
// the successive difference of beat gaps carries the noise of 3 beat times (weights 1, −2, 1), so a timing spread of
// s ms adds about √6·s ms "on top" (floorMs). When that floor is a large share of the reading, the reading is mostly
// camera noise: fair from a quarter, poor from a half. Below 100 fps a reading is at best fair (frame timing).
// The floor only labels the reading; the number itself is not adjusted.
export const HRV_FLOOR_SHARE = { fair: 0.25, poor: 0.5 };
// Timing error always makes HRV read too high, by about R − √(R² − floor²). Likely over 5 ms, and over a tenth of the reading [J]:
// no HRV, only the heart rate (28 Dec 2026). A slight tremor read a true 10 ms as 33. Against known beats the floor came out
// up to 1.7 times too low once the noise is large (15 ms and up, green light), so from 10 ms it is taken 1.4 times larger [J].
export const HRV_TOO_HIGH = { ms: 5, share: 0.1, margin: 1.4, from: 10 };
const tooHigh = (r, floor) => r - Math.sqrt(Math.max(0, r * r - ((floor >= HRV_TOO_HIGH.from ? HRV_TOO_HIGH.margin : 1) * floor) ** 2)) > Math.max(HRV_TOO_HIGH.ms, HRV_TOO_HIGH.share * r);
export function hrvConfidence(rmssdMs, timingSd, fps) {
  const floorMs = Number.isFinite(timingSd) ? Math.round(Math.sqrt(6) * timingSd * 10) / 10 : null, share = floorMs != null && rmssdMs > 0 ? floorMs / rmssdMs : null;
  const reasons = []; let level = 'good';
  if (share != null && share >= HRV_FLOOR_SHARE.poor) { level = 'poor'; reasons.push('camera timing noise is about half the reading or more'); }
  else if (share != null && share >= HRV_FLOOR_SHARE.fair) { level = 'fair'; reasons.push('camera timing noise is a large part of this reading'); }
  if (fps < 100 && level === 'good') { level = 'fair'; reasons.push(`filmed at ${Math.round(fps)} frames a second; 100+ times each beat more closely`); }
  return { floorMs, confidence: { level, reasons } };
}

/* ---------- Personal baseline ---------- */
// Readings are only compared with the person's own last 30 days (at least 5 readings):
// "normal" = within 1 SD of their average. Phone and strap values are never mixed.
export function vsBaseline(value, history, { now = Date.now(), days = 30, minN = 5 } = {}) {
  const past = history.filter(h => h.at < now && h.at >= now - days * 864e5).map(h => h.value);
  if (past.length < minN) return { status: 'building', need: minN - past.length };
  const m = mean(past), s = Math.max(sd(past), Math.abs(m) * 0.02);
  return { status: value < m - s ? 'low' : value > m + s ? 'high' : 'normal', mean: m, sd: s, pct: Math.round((value / m - 1) * 100) };
}

/* ---------- Alertness: 3-minute psychomotor vigilance test (PVT-B) ---------- */
// PVT-B (Basner et al.): 3 minutes, stimulus every 2–5 s, a lapse is a response of 355 ms or slower,
// a false start is a tap with no stimulus or under 100 ms.
export const PVT = { seconds: 180, isiMin: 2000, isiMax: 5000, lapseMs: 355, falseMs: 100 };
export const nextDelay = (rand = Math.random) => PVT.isiMin + rand() * (PVT.isiMax - PVT.isiMin);

export function pvtScore(trials) {
  // 26 Dec 2026: a cue nobody answered is a miss (js/alertness.js), counted as a lapse and never as a 30-second tap.
  const { taps: rts, ok, attempted, missed, slow, lapses, falseStarts } = AL.tally(trials, AL.VITALS);
  if (!ok) return { ok: false, falseStarts, attempted, missed };
  return {
    ok: true, n: rts.length, attempted, missed, slow, falseStarts,
    meanRT: Math.round(mean(rts)), medianRT: Math.round(median(rts)),
    lapses,
    speed: Math.round(mean(rts.map(r => 1000 / r)) * 100) / 100, // responses per second: the most sensitive PVT measure
  };
}

/** The latest valid alertness result against earlier days of the same check, length and version (one a day).
 *  { last, days, baseline: vsBaseline(...) } or null when there is none. */
export function pvtCompare(vitals = [], now = Date.now()) {
  const all = vitals.filter(v => v.kind === 'pvt' && v.at <= now && AL.isCheck(v)).sort((a, b) => a.at - b.at), last = all.at(-1);
  if (!last) return null;
  const days = AL.perDay(all.filter(v => AL.checkKey(v) === AL.checkKey(last)));
  return { last, days, baseline: vsBaseline(last.speed, days.slice(0, -1).map(v => ({ at: v.at, value: v.speed })), { now: last.at + 1 }) };
}

/* ---------- What today's readings mean, in plain words ---------- */
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
export function vitalNotes(vitals = [], now = Date.now()) {
  const notes = [];
  const latest = kind => [...vitals].reverse().find(v => v.kind === kind && sameDay(v.at, now));
  const hist = (kind, key) => vitals.filter(v => v.kind === kind && !sameDay(v.at, now)).map(v => ({ at: v.at, value: v[key] }));
  const h = latest('hrv');
  if (h) {
    const b = vsBaseline(h.ln, hist('hrv', 'ln'), { now });
    if (b.status === 'low') notes.push({ level: 'adjust', text: `HRV ${Math.round((1 - Math.exp(h.ln - b.mean)) * 100)}% below your normal range: your body may still be recovering.` });
    else if (b.status === 'building') notes.push({ level: 'info', text: `HRV recorded. ${b.need} more morning reading${b.need > 1 ? 's' : ''} until it's compared with your normal.` });
    else notes.push({ level: 'go', text: b.status === 'high' ? 'HRV above your normal range.' : 'HRV in your normal range.' });
  }
  const p = pvtCompare(vitals, now);
  if (p && sameDay(p.last.at, now)) {
    const b = p.baseline;
    if (b.status === 'low') notes.push({ level: 'adjust', text: `Alertness check ${Math.abs(b.pct)}% slower than your usual. Phone checks vary from day to day.` /* no sleep or training advice from a reaction task (13 Dec 2026 review, mind.md M05) */ });
    else if (b.status === 'building') notes.push({ level: 'info', text: `Alertness recorded. ${b.need} more test${b.need > 1 ? 's' : ''} until it's compared with your normal.` });
    else notes.push({ level: 'go', text: 'Alertness in your normal range.' });
  }
  return notes;
}

/* ---------- Best colour channel ---------- */
// samples: [{t, r, g}]. Red usually carries the pulse best, but a strong flash can max it out and some phones
// show it more clearly in green, so both are analysed and the cleaner result is used.
export function ppgBest(samples, fn = ppgHeartRate) {
  const run = ch => ({ ch, res: fn(samples.map(s => ({ t: s.t, v: s[ch] }))) });
  const cands = ['r', 'g'].filter(ch => samples.every(s => Number.isFinite(s[ch]))).map(run);
  const ok = cands.filter(c => c.res.ok || c.res.uneven); // the clearer colour decides, also when it says "too uneven"
  if (!ok.length) {
    // HRV refused on both channels: still give the heart rate from the cleaner one.
    const hr = cands.filter(c => c.res.hrOnly).sort((a, b) => (b.res.quality ?? 0) - (a.res.quality ?? 0))[0];
    return hr ? { ...hr.res, channel: hr.ch } : cands[0]?.res || { ok: false, reason: 'No clear pulse.' };
  }
  const score = c => (c.res.quality ?? 1) * 100 + (c.res.beats ?? 0) / 10 - (c.res.artefacts ?? 0);
  // For HRV the colour that times the beats more closely wins (28 Dec 2026); green often passed as "clear" with 3 times the error.
  const closer = ok.length === 2 && ok.every(c => Number.isFinite(c.res.floorMs)) ? ok.sort((a, b) => a.res.floorMs - b.res.floorMs)[0] : null;
  const best = closer || ok.sort((a, b) => score(b) - score(a))[0];
  return { ...best.res, channel: best.ch };
}

/* ---------- Live signal quality ---------- */
// Judges the last few seconds while the person holds still, so they can fix problems before the reading ends.
// score (0–1) fills the signal-quality bar on the screen.
export function signalQuality(samples, ch = 'r') {
  if (samples.length < 2) return { level: 'finding', score: 0.1, tip: 'Finding your pulse…' };
  const end = samples.at(-1).t, win = samples.filter(s => s.t > end - 5).map(s => ({ t: s.t, v: s[ch] }));
  if (win.length < 30 || end - win[0].t < 4) return { level: 'finding', score: 0.1, tip: 'Finding your pulse…' };
  const vals = win.map(s => s.v), m = mean(vals);
  const jumps = vals.slice(1).map((v, i) => Math.abs(v - vals[i]));
  const swing = (Math.max(...vals) - Math.min(...vals)) / Math.max(1, m);
  if (swing > 0.15 || Math.max(...jumps) > 0.06 * m) return { level: 'noisy', score: 0.25, tip: 'Hold still: rest your hand on something.' };
  // Too faint first: with no real pulse, random noise alone produced a "good" verdict about 15% of the time
  // (found 2026-12-04). The final reading was never fooled; this was the live tip only.
  if (swing < 0.004) return { level: 'weak', score: 0.3, tip: 'Pulse too faint. Press a little lighter, or move closer to a light.' };
  const r = strictRate(win, { minBeats: 3 });
  if (!r.ok) return { level: 'weak', score: 0.45, tip: 'Pulse unclear. Keep your fingertip flat over the flash and the lens beside it.' };
  return { level: 'good', score: Math.min(1, 0.6 + 1.6 * (r.quality - 0.75)), tip: 'Good signal. Keep still…', bpm: r.bpm };
}

/* ---------- 7-day average ---------- */
// Morning HRV is noisy day to day; sports science uses the 7-day rolling average of ln RMSSD as the signal.
export function rollingHrv(vitals, now = Date.now(), days = 7) {
  const lns = vitals.filter(v => v.kind === 'hrv' && v.at <= now && v.at > now - days * 864e5).map(v => v.ln);
  if (lns.length < 3) return null;
  return { rmssd: Math.round(Math.exp(mean(lns)) * 10) / 10, n: lns.length };
}

/* ---------- Correction from chest-strap comparisons ---------- */
// pairs: [{cam, ref}] RMSSD in ms, the phone and a chest strap measured at the same time.
// Fits ln(ref) = a + b·ln(cam) by least squares (HRV errors scale with the value, so logs are used).
export const MIN_PAIRS = 10;
export function fitCorrection(pairs) {
  const p = pairs.filter(x => x.cam > 0 && x.ref > 0);
  if (p.length < MIN_PAIRS) return { ok: false, n: p.length, need: MIN_PAIRS - p.length };
  const X = p.map(x => Math.log(x.cam)), Y = p.map(x => Math.log(x.ref)), mx = mean(X), my = mean(Y);
  const sxx = X.reduce((s, x) => s + (x - mx) ** 2, 0);
  const b = sxx > 1e-9 ? X.reduce((s, x, i) => s + (x - mx) * (Y[i] - my), 0) / sxx : 1, a = my - b * mx;
  const mae = f => mean(p.map(x => Math.abs(f(x.cam) - x.ref)));
  // Audit B7 (14 Dec 2026 5/5 work (measurement)): the error after correction is leave-one-out: each pair is corrected
  // by a fit made WITHOUT it. Before, it was measured on the same pairs the fit was made from, which flatters it.
  // maeFit keeps the old in-sample figure for reference.
  const fit1 = (xs, ys) => { const ux = mean(xs), uy = mean(ys), vxx = xs.reduce((s, x) => s + (x - ux) ** 2, 0); const bb = vxx > 1e-9 ? xs.reduce((s, x, i) => s + (x - ux) * (ys[i] - uy), 0) / vxx : 1; return [uy - bb * ux, bb]; };
  const loo = mean(p.map((x, i) => { const [aa, bb] = fit1(X.filter((_, j) => j !== i), Y.filter((_, j) => j !== i)); return Math.abs(Math.exp(aa + bb * X[i]) - x.ref); }));
  return { ok: true, n: p.length, a, b, maeBefore: Math.round(mae(c => c) * 10) / 10, maeAfter: Math.round(loo * 10) / 10, maeFit: Math.round(mae(c => Math.exp(a + b * Math.log(c))) * 10) / 10, heldOut: true };
}
export const applyCorrection = (rmssd, c) => c?.ok ? Math.round(Math.exp(c.a + c.b * Math.log(rmssd)) * 10) / 10 : rmssd;

// CSV for tools/validate (npm run validate): subject,metric,app,reference
export function validationCsv(pairs) {
  return ['subject,metric,app,reference', ...pairs.map(p => `${p.subject || 'me'},${p.kind === 'hr' ? 'heart_rate_bpm' : 'hrv_rmssd_ms'},${p.cam},${p.ref}`)].join('\n');
}
