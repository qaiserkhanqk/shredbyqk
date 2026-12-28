// Retry with back-off for the coach sync (reliability, 22 Dec 2026: docs/roadmap/reliability.md).
// A sync that fails (no answer, a time-out, a server error) used to wait for the next five-minute tick or the next time
// the app came to the front. Now it is tried again by itself: after 20 s, then 40 s, 80 s, 160 s, and every five
// minutes from then on, with a small random spread so many phones do not all retry in the same second. A success, a
// sign-out or "Delete all my data" cancels the waiting retry. Only one retry waits at a time: it never hammers.
export function makeRetry({ run, base = 20e3, max = 300e3, jitter = Math.random, setTimer = (f, ms) => setTimeout(f, ms), clearTimer = t => clearTimeout(t) } = {}) {
  let n = 0, timer = null;
  const wait = () => { const w = Math.min(max, base * 2 ** n); return Math.round(Math.min(max * 1.2, w * (1 + 0.2 * jitter()))); };
  return {
    /** The sync just failed: one retry is queued (if none is waiting). */
    failed() { if (timer != null) return; const ms = wait(); n++; timer = setTimer(() => { timer = null; try { run(); } catch (e) { console.warn('sync retry', e); } }, ms); },
    /** The sync just worked: forget the failures. */
    ok() { n = 0; if (timer != null) { clearTimer(timer); timer = null; } },
    /** Signed out or the data was deleted: nothing more to retry. */
    stop() { n = 0; if (timer != null) { clearTimer(timer); timer = null; } },
    attempts: () => n, waiting: () => timer != null,
  };
}
