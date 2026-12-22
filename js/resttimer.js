// Rest timer that keeps real time, remembers your rest per exercise, and gives a clear end signal (22 Dec 2026,
// five-star roadmap: strength; like Strong and Hevy).
//
// Why: the workout list counted rest down by taking 1 off a number every second. A phone that locks, or a browser
// that slows timers in a background tab, stops those ticks, so the timer on screen fell behind the real rest (and
// behind the lock-screen timer, which was always right). Here the rest is one fact, the moment it ends, and every
// reading is worked out from the clock. +15 s and −15 s move that moment.
//
// The first part is pure (no DOM, no storage): tested by tests/resttimer.test.mjs. The second part is the end signal
// in the browser: two short beeps and a vibration where the phone supports it.
//
// NUMBERS. The rest a programme prescribes is not changed here (js/programs.js sets it per exercise). Bounds on what a
// lifter can set by hand, 15 s to 10 min in 15 s steps: [J] our judgement, wide enough for both ends of published
// practice (rests of 3 to 5 minutes between heavy sets, and short rests of 30 to 60 s: de Salles et al. 2009, Sports
// Med 39(9):765-777, PMID 19691365; longer rests of about 3 min kept more strength and size than 1 min in Schoenfeld et al. 2016,
// J Strength Cond Res 30(7):1805-1812, PMID 26605807). The beep pitch, length and vibration pattern are [J] (design, not science).

export const LIMITS = Object.freeze({ min: 15, max: 600, step: 15, fallback: 90 });
export const SIGNAL = Object.freeze({ hz: 880, ms: 160, gapMs: 140, beeps: 2, vibrate: Object.freeze([220, 120, 220]) });

const whole = s => Math.round(Number(s) || 0);
/** Keep a hand-set rest inside 15 s to 10 min. */
export const clampRest = s => Math.min(LIMITS.max, Math.max(LIMITS.min, whole(s)));

/** A rest of `secs` seconds starting now: { endsAt, total, startedAt } (null for no rest). */
export function startRest(secs, now = Date.now()) {
  const s = whole(secs); if (!(s > 0)) return null;
  return { startedAt: now, endsAt: now + s * 1000, total: s };
}
/** Whole seconds still to go, from the clock (never below 0). A locked phone or a slowed tab cannot make it drift. */
export const leftOf = (t, now = Date.now()) => (t ? Math.max(0, Math.ceil((t.endsAt - now) / 1000 - 1e-6)) : 0);
/** True once the rest has run out. */
export const isOver = (t, now = Date.now()) => !t || t.endsAt <= now;
/** Move the end by `delta` seconds (+15, −15). The end never moves into the past; total follows, never below 0. */
export function addRest(t, delta, now = Date.now()) {
  if (!t) return null;
  const endsAt = Math.max(now, t.endsAt + whole(delta) * 1000);
  return { ...t, endsAt, total: Math.max(0, t.total + Math.round((endsAt - t.endsAt) / 1000)) };
}
/** The rest ended more than `graceMs` ago (the phone was locked through the end): show "Ready", skip the sound and the
 *  voice line, which would only startle now. 5 s: [J]. The "Rest over" notification already told them at the time. */
export const isLate = (t, now = Date.now(), graceMs = 5000) => !!t && now - t.endsAt > graceMs;
/** How far through, 0 to 1 (for a bar or ring). */
export const fraction = (t, now = Date.now()) => (!t || !(t.total > 0) ? 1 : Math.min(1, Math.max(0, 1 - (t.endsAt - now) / (t.total * 1000))));
/** "1:30", "0:05"; "Ready" at zero. */
export const fmtRest = (left, { ready = 'Ready' } = {}) => (left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : ready);
/** "90 s", "2 min", "2 min 30 s": for the line that says what was remembered. */
export function words(secs) {
  const s = whole(secs), m = Math.floor(s / 60), r = s % 60;
  return s < 120 && r ? `${s} s` : r ? `${m} min ${r} s` : m ? `${m} min` : `${s} s`;
}
/**
 * Which second-by-second events fall in (prevLeft, left]: 'ten' (10 s to go) and 'over'. Worked out from the two
 * readings, so an event is not lost when a slowed timer jumps from 14 s to 8 s, and never fires twice.
 */
export function crossed(prevLeft, left) {
  const out = [];
  if (prevLeft > 10 && left <= 10 && left > 0) out.push('ten');
  if (prevLeft > 0 && left <= 0) out.push('over');
  return out;
}

/* ---------- Your rest per exercise ---------- */
/** The rest to use for exercise k: the lifter's own (prefs.restBy[k]) if they set one, else the programme's, else 90 s. */
export function restFor(k, planned, prefs) {
  const own = prefs?.restBy?.[k];
  if (Number.isFinite(own) && own > 0) return clampRest(own);
  return planned > 0 ? whole(planned) : LIMITS.fallback;
}
/**
 * Remember (or forget) the lifter's rest for exercise k. Same as the programme's: nothing is kept, so a later change
 * to the programme still reaches them. Returns { prefs, kept } with kept = the seconds now stored, or null.
 */
export function rememberRest(prefs, k, secs, planned) {
  const P = prefs || {}, s = clampRest(secs);
  if (!k) return { prefs: P, kept: null };
  if (planned > 0 && s === whole(planned)) { if (P.restBy) { delete P.restBy[k]; if (!Object.keys(P.restBy).length) delete P.restBy; } return { prefs: P, kept: null }; }
  (P.restBy ||= {})[k] = s;
  return { prefs: P, kept: s };
}

/* ---------- End signal (browser) ---------- */
// Two short beeps and, where the phone's browser allows it, a vibration: a signal that does not depend on the coach's
// voice being on. readyBeep() is called from the tap that logs the set (browsers only allow sound that starts from a
// tap); beep() plays when the rest runs out. No audio, or sound blocked: nothing happens and nothing breaks. The voice
// line and the "Rest over" notification (js/app.js restAlert) are unchanged.
let ctx = null;
const AC = () => globalThis.AudioContext || globalThis.webkitAudioContext || null;
/** Make sound possible later: call from a tap. Returns true if this phone can beep. */
export function readyBeep() {
  const A = AC(); if (!A) return false;
  try { ctx ||= new A(); ctx.resume?.(); return true; } catch (e) { console.warn('rest beep', e); return false; }
}
/** Play the end beeps now. Returns how many were started (0 with no audio). */
export function beep() {
  if (!ctx && !readyBeep()) return 0;
  try {
    ctx.resume?.();
    const t0 = ctx.currentTime + 0.02;
    for (let i = 0; i < SIGNAL.beeps; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain(), at = t0 + i * (SIGNAL.ms + SIGNAL.gapMs) / 1000, end = at + SIGNAL.ms / 1000;
      o.type = 'sine'; o.frequency.value = SIGNAL.hz;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.25, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, end);
      o.connect(g); g.connect(ctx.destination); o.start(at); o.stop(end + 0.02);
    }
    return SIGNAL.beeps;
  } catch (e) { console.warn('rest beep', e); return 0; }
}
/** Vibrate at the end, where the phone's browser can (Android; iPhone's browser cannot). */
export function buzz() { try { return !!globalThis.navigator?.vibrate?.([...SIGNAL.vibrate]); } catch { return false; } }
/** Tests: forget the audio context. */
export function _resetAudio() { ctx = null; }
