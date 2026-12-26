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
function refineBeats(x, peaks, fs) {
  const pre = Math.round(fs * 0.25), post = Math.round(fs * 0.45), L = pre + post + 1, maxLag = Math.round(fs * 0.12);
  const ok = peaks.filter(p => p - pre - maxLag - 1 >= 0 && p + post + maxLag + 1 < x.length);
  if (ok.length < 4) { const a = peaks.map(i => i); a.timingSd = NaN; return a; }
  const tpl = new Float64Array(L);
  for (const p of ok) for (let k = 0; k < L; k++) tpl[k] += x[p - pre + k] / ok.length;
  const tm = tpl.reduce((a, v) => a + v, 0) / L; for (let k = 0; k < L; k++) tpl[k] -= tm;
  const score = (c) => { let m = 0; for (let k = 0; k < L; k++) m += x[c - pre + k]; m /= L; let s = 0; for (let k = 0; k < L; k++) s += (x[c - pre + k] - m) * tpl[k]; return s; };
  let slope = 0; for (let k = 1; k < L - 1; k++) slope += ((tpl[k + 1] - tpl[k - 1]) / 2) ** 2;
  let res = 0, rn = 0;
  for (const p of ok) { let m = 0; for (let k = 0; k < L; k++) m += x[p - pre + k]; m /= L; for (let k = 0; k < L; k++) { res += (x[p - pre + k] - m - tpl[k]) ** 2; rn++; } }
  const out = peaks.map(p => {
    if (!ok.includes(p)) return p;
    let best = p, bs = -Infinity;
    for (let c = p - maxLag; c <= p + maxLag; c++) { const v = score(c); if (v > bs) { bs = v; best = c; } }
    const a = score(best - 1), b = bs, c2 = score(best + 1), d = a - 2 * b + c2;
    return best + (d < 0 ? 0.5 * (a - c2) / d : 0);
  });
  out.timingSd = slope > 0 && rn ? Math.sqrt(res / rn / slope) / fs * 1000 : NaN;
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
export function ppgHeartRate(samples, { fs = frameRate(samples), minBeats = 8 } = {}) {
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
  const at = refineBeats(detr, peaks, fs);
  const ibi = at.slice(1).map((p, i) => (p - at[i]) * 1000 / fs);
  const c = cleanRR(ibi);
  if (c.rr.length < minBeats) return { ok: false, reason: `No clear pulse. Cover ${FINGER_SPOT} completely, and press gently.` };
  const quality = 1 - c.pctRemoved;
  if (quality < 0.75) return { ok: false, reason: 'The signal was too noisy. Keep your hand still and try again.' };
  return { ok: true, bpm: Math.round(60000 / median(c.rr)), beats: c.rr.length, quality: Math.round(quality * 100) / 100, rr: c.rr, timingSd: Number.isFinite(at.timingSd) ? Math.round(at.timingSd * 100) / 100 : null };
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
  const r = ppgHeartRate(samples, opts);
  if (!r.ok) return r;
  const hrOnly = (why, extra = {}) => ({ ok: false, hrOnly: true, bpm: r.bpm, beats: r.beats, quality: r.quality, ...extra,
    reason: `Heart rate about ${r.bpm} bpm (an estimate). HRV not shown: ${why}` });
  const fps = measuredRate(samples), secs = samples.at(-1).t - samples[0].t;
  if (fps < HRV_MIN_FPS && !opts.allowLowFps) return hrOnly(`it needs the camera at 60 frames a second, and it ran at ${Math.round(fps)} here, which would make HRV read too high. Heart rate is fine at this speed.`, { lowFps: true, fps: Math.round(fps) });
  if (secs + 1 < HRV_MIN_SECS) return hrOnly(`HRV needs a full minute of steady signal, and this reading had ${Math.round(secs)} seconds.`, { secs: Math.round(secs) });
  const h = hrvReading(r.rr, { minBeats: 40, maxArtefacts: 0.1 });
  if (!h.ok || r.quality < 0.9) return hrOnly('the signal wasn\'t steady enough for the whole minute. Rest your hand on a table and try again.');
  return { ...h, bpm: r.bpm, ...hrvConfidence(h.rmssd, r.timingSd, fps) };
}

// good / fair / poor for one HRV reading (14 Dec 2026 5/5 work (measurement)). Timing noise on each beat adds to RMSSD:
// the successive difference of beat gaps carries the noise of 3 beat times (weights 1, −2, 1), so a timing spread of
// s ms adds about √6·s ms "on top" (floorMs). When that floor is a large share of the reading, the reading is mostly
// camera noise: fair from a quarter, poor from a half. Below 100 fps a reading is at best fair (frame timing).
// The floor only labels the reading; the number itself is not adjusted.
export const HRV_FLOOR_SHARE = { fair: 0.25, poor: 0.5 };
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
  const ok = cands.filter(c => c.res.ok);
  if (!ok.length) {
    // HRV refused on both channels: still give the heart rate from the cleaner one.
    const hr = cands.filter(c => c.res.hrOnly).sort((a, b) => (b.res.quality ?? 0) - (a.res.quality ?? 0))[0];
    return hr ? { ...hr.res, channel: hr.ch } : cands[0]?.res || { ok: false, reason: 'No clear pulse.' };
  }
  const score = c => (c.res.quality ?? 1) * 100 + (c.res.beats ?? 0) / 10 - (c.res.artefacts ?? 0);
  const best = ok.sort((a, b) => score(b) - score(a))[0];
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
  const r = ppgHeartRate(win, { minBeats: 3 });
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
