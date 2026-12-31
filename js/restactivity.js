// Lock-screen and Dynamic Island rest timer on iPhone (ActivityKit Live Activity, iOS 16.2+), like Hevy and Strong.
// The native side is ios/App/App/RestActivityPlugin.swift and the RestTimer widget extension; the app's own on-screen
// timer and the "Rest over" notification (restAlert in app.js) are unchanged.
// start when a rest starts, update when +15 s moves the end, end when the rest is skipped, runs out, or the workout
// ends. Calls go out one at a time, in order, so an end can never overtake the start before it. In the browser, on
// Android and on older iPhones there is no plugin and every call does nothing.

import { previewOn } from './ownerpreview.js'; // 31 Dec 2026: no lock-screen timer while viewing as someone else
let fake = null, chain = Promise.resolve(), on = false;
/** Tests: a stand-in plugin (null puts the real lookup back). */
export function _setPlugin(p) { fake = p; on = false; chain = Promise.resolve(); }
const plugin = () => fake || (!previewOn() && globalThis.Capacitor?.isNativePlatform?.() && globalThis.Capacitor.Plugins?.RestActivity) || null;
export const supported = () => !!plugin();

function queue(fn) {
  const P = plugin(); if (!P) return Promise.resolve(false);
  chain = chain.then(() => fn(P)).catch(e => { console.warn('rest activity', e); return false; });
  return chain;
}

/** "Next: set 3 · 60 kg × 8", "Next: Squat · 100 kg × 5", or "" when the workout's sets are all done. */
export function nextSetText(next, unit = 'kg') {
  if (!next) return '';
  const load = next.kg > 0 ? `${+(+next.kg).toFixed(2)} ${unit} × ${next.reps}` : next.reps ? `${next.reps} reps` : '';
  const what = next.sameExercise ? `set ${next.n}` : next.name;
  return ['Next: ' + what, load].filter(Boolean).join(' · ');
}

/** Rest of secs seconds starts now. */
export function startRest(secs, { exercise = 'Rest', next = '', now = Date.now() } = {}) {
  if (!(secs > 0)) return endRest();
  return queue(async P => { const r = await P.start({ endsAt: now + secs * 1000, exerciseName: exercise, nextSetText: next }); on = !!r?.started; return on; });
}

/** The rest now ends secsLeft seconds from now (after +15 s). Nothing showing: nothing to move. */
export function updateRest(secsLeft, { next, now = Date.now() } = {}) {
  return queue(async P => { if (!on) return false; await P.update({ endsAt: now + Math.max(0, secsLeft) * 1000, ...(next != null ? { nextSetText: next } : {}) }); return true; });
}

/** Off the lock screen. Safe to call any time; it only reaches the plugin if a rest was showing. */
export function endRest() {
  return queue(async P => { if (!on) return false; on = false; await P.end(); return true; });
}
