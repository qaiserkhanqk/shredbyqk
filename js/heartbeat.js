// Beating-heart illustration for the camera pulse screen (prototype, flag `heartIllustration`, OFF by default).
// QK, 17 Dec 2026: "when we check HRV or heart rate, along with the line we get, maybe show visuals of heart pumping".
//
// What it is, and what it is not:
// - It is a drawn heart (our own SVG, no third-party artwork, so no licence to carry) that contracts ONCE for each
//   pulse beat the camera picks up from the fingertip, while the reading is running. If no clear rhythm is found,
//   it stays still: it never beats on a timer.
// - It is NOT a picture of the person's heart. The camera sees blood volume changing in the fingertip
//   (photoplethysmography, PPG); it cannot see the heart's chambers, valves or rhythm type. The label under it says so.
//   Allen 2007, Physiol Meas 28:R1, doi:10.1088/0967-3334/28/3/R01 (what fingertip PPG measures).
// - The pulse reaches the fingertip a little after the heart contracts (pulse arrival time, roughly 0.2–0.3 s at
//   rest), and the live beat finder adds a short delay of its own, so the drawing trails the real heartbeat slightly.
//   Mukkamala et al. 2015, IEEE Trans Biomed Eng 62:1879, doi:10.1109/TBME.2015.2441951 (pulse arrival/transit time).
//
// The final heart-rate and HRV numbers still come only from js/hr.js (whole-recording analysis). The live beat finder
// here only drives the drawing and is never saved or shown as a number.

export const HEART_LABEL = 'Illustration timed to your measured pulse beats. It is not an image of your heart.';

const median = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

// Live (sample-by-sample) beat finder for the fingertip signal. Each heartbeat darkens the image, so the signal is
// inverted and its slow drift removed; a beat is the top of each rise that clears an adaptive threshold.
// - No two beats closer than 0.3 s (200 bpm), the same ceiling js/hr.js uses.
// - Beats are only passed on ("emitted") once a steady rhythm is found: the last `confirm` gaps between beats must each
//   be within 30% of their median and in the 30–200 bpm range. Until then, and whenever the rhythm is lost, the heart
//   stays still. That 30% tolerance mirrors the 20% artefact rule in js/hr.js cleanRR, loosened because this runs live
//   on a few beats rather than a whole minute (judgement, for the drawing only).
export function createBeatFinder({ baselineSecs = 1.5, refractory = 0.3, confirm = 3, tolerance = 0.3, minSnr = 5 } = {}) {
  const buf = [];            // {t, v} within the baseline window
  let sum = 0;
  let prev = null, prev2 = null; // last two detrended points, to find a local top
  let env = 0;               // slowly decaying peak envelope (for the adaptive threshold)
  let lastPeak = -Infinity, envT = null;
  const steps = [], recent = []; // steps: |sample-to-sample change| over the last 3 s; recent: detrended points in the last 0.5 s
  const peaks = [];          // raw peak times (s)
  let binT0 = 0, binSum = 0, binN = 0, binT = 0; // current averaging bin
  return {
    // Feed one sample: t in seconds, v = colour value (darker = more blood). Returns the beat time if this sample
    // completes a confirmed beat, otherwise null.
    // Faster cameras (the native app reads up to 240 fps) are averaged down to at most 60 points a second first, so the
    // noise test below behaves the same at every frame rate (more points in the window would widen pure noise's range).
    push(t, v) {
      if (binN && t - binT0 < 1 / 60) { binSum += v; binN++; binT += t; return null; }
      const out = binN ? core(binT / binN, binSum / binN) : null;
      binT0 = t; binSum = v; binN = 1; binT = t;
      return out;
    },
    get rhythm() { return steady(peaks, confirm, tolerance); },
  };
  function core(t, v) {
    buf.push({ t, v }); sum += v;
    while (buf.length && buf[0].t < t - baselineSecs) sum -= buf.shift().v;
    if (buf.length < 5) return null;
    const d = sum / buf.length - v; // invert: a beat (darker) becomes a peak
    let beat = null;
    if (prev) { steps.push({ t, s: Math.abs(d - prev.d) }); while (steps[0].t < t - 3) steps.shift(); }
    recent.push({ t, d }); while (recent[0].t < t - 0.5) recent.shift();
    if (prev && prev2 && prev.d >= prev2.d && prev.d > d) {
      // A beat must rise well clear of the sensor noise: its height above the lowest point in the last 0.5 s must be at least
      // minSnr x the noise spread. Sigma comes from the MEDIAN sample-to-sample step over 3 s (median |step| = 0.954 x sigma
      // for Gaussian noise); the median ignores the few steep frames of each real beat. Pure noise
      // fails this, so the drawing stays still when the camera sees no pulse (judgement threshold, tested on
      // synthetic signals in tests/heartbeat.test.mjs).
      const rise = prev.d - Math.min(...recent.map(p => p.d)), sigma = median(steps.map(x => x.s)) / 0.954;
      if (rise < minSnr * sigma) { prev2 = prev; prev = { t, d }; return null; }
      // prev is a local top. Decay the envelope by time, not by sample count, so frame rate does not matter.
      const dt = envT == null ? 0 : prev.t - envT; envT = prev.t;
      env = Math.max(prev.d, env * Math.exp(-dt / 2));
      if (prev.d > 0.45 * env && prev.d > 0 && prev.t - lastPeak >= refractory) {
        lastPeak = prev.t; peaks.push(prev.t); if (peaks.length > 12) peaks.shift();
        if (steady(peaks, confirm, tolerance)) beat = prev.t;
      }
    }
    prev2 = prev; prev = { t, d };
    return beat;
  }
}

function steady(peaks, confirm, tolerance) {
  if (peaks.length < confirm + 1) return false;
  const last = peaks.slice(-confirm - 1), gaps = last.slice(1).map((p, i) => p - last[i]);
  const m = median(gaps);
  if (!(m >= 0.3 && m <= 2)) return false; // 30–200 bpm
  return gaps.every(g => Math.abs(g - m) <= tolerance * m);
}

// Shape of one contraction, as a fraction of the squeeze (0 = relaxed, 1 = fully squeezed), `ms` after the beat.
// A quick squeeze then a slower relax, scaled to the current beat gap so it never overlaps the next beat.
// Ejection lasts about 0.31 s at 60 bpm (Weissler et al. 1968, Circulation 37:149, doi:10.1161/01.CIR.37.2.149:
// LVET = 413 - 1.7 x HR ms in men), so about a third of the cycle at rest. The 320 ms cap and the shape of the relax
// phase are drawing choices (judgement), not measurements.
export function squeeze(ms, gapMs = 1000) {
  const sys = Math.min(0.33 * gapMs, 320), rel = Math.min(0.66 * gapMs, 640);
  if (ms < 0 || ms >= sys + rel) return 0;
  return ms < sys * 0.4 ? ms / (sys * 0.4) : ms < sys ? 1 : 1 - (ms - sys) / rel;
}

// Our own simple heart outline (not anatomical artwork), drawn for this feature.
const HEART_SVG = `<svg viewBox="0 0 120 110" role="img" aria-label="Drawn heart that moves with each pulse beat">
  <defs><radialGradient id="hbFill" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#ff7a8a"/><stop offset="1" stop-color="#c81e3a"/></radialGradient></defs>
  <g class="hb-heart">
    <path d="M60 102 C20 74 4 52 8 32 C12 12 34 4 48 14 C54 18 58 24 60 28 C62 24 66 18 72 14 C86 4 108 12 112 32 C116 52 100 74 60 102 Z" fill="url(#hbFill)"/>
    <path d="M44 22 C40 30 40 44 50 54" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="4" stroke-linecap="round"/>
  </g></svg>`;

// Mounts the drawing in `el` (a container that is already in the page). Returns { beat(gapMs), stop() }.
// Uses the Web Animations API on one transform, which the browser runs off the main thread: no per-frame JavaScript.
export function mountHeart(el, { reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches } = {}) {
  if (!el) return { beat() {}, stop() {} };
  el.innerHTML = `${HEART_SVG}<p class="hb-label muted small">${HEART_LABEL}</p>`;
  el.hidden = false;
  const g = el.querySelector('.hb-heart');
  g.style.transformOrigin = '60px 58px'; g.style.transformBox = 'view-box';
  let last = 0;
  return {
    beat(gapMs = 1000) {
      const now = performance.now(); if (now - last < 250) return; last = now;
      const sys = Math.min(0.33 * gapMs, 320), rel = Math.min(0.66 * gapMs, 640);
      // Reduced motion: a brief brightness change instead of a size change.
      const frames = reducedMotion
        ? [{ opacity: 1 }, { opacity: 0.7, offset: sys / (sys + rel) }, { opacity: 1 }]
        : [{ transform: 'scale(1)' }, { transform: 'scale(0.86)', offset: (sys * 0.4) / (sys + rel) }, { transform: 'scale(0.86)', offset: sys / (sys + rel) }, { transform: 'scale(1)' }];
      g.animate?.(frames, { duration: sys + rel, easing: 'ease-out' });
    },
    stop() { el.hidden = true; el.innerHTML = ''; },
  };
}
