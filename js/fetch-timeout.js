// A fetch that gives up (reliability, 22 Dec 2026: docs/roadmap/reliability.md).
// The browser's own fetch has no time limit: on a connection that stops answering, a look-up waits for minutes and
// the screen that asked for it shows "searching" for as long. timed() wraps a fetch so it fails after `ms` with a
// TimeoutError; every caller already handles a failed request (no signal), so a hung one is now handled the same way.
// Coach-server requests have their own limit in js/sync.js (Cloud.req).
// [J] the limits are judgement, not measured: long enough for a slow 3G answer, short enough that a person is still there.
export const LIMITS = Object.freeze({ lookup: 15000, weather: 12000, voice: 20000 });

/** timed(fetchFn?, ms?) → a fetch with the same arguments that rejects with a TimeoutError after ms. */
export function timed(fetchFn, ms = LIMITS.lookup) {
  return (url, opts = {}) => {
    const f = fetchFn || globalThis.fetch, ctl = new AbortController(), outer = opts.signal;
    let late = false;
    const timer = setTimeout(() => { late = true; ctl.abort(); }, ms);
    if (outer) { if (outer.aborted) ctl.abort(); else outer.addEventListener('abort', () => ctl.abort(), { once: true }); }
    const fail = () => Object.assign(new Error(`No answer after ${Math.round(ms / 1000)} s`), { name: 'TimeoutError', timeout: true });
    // The race also covers a fetch that ignores the signal (time-out or the caller's own cancel).
    const stopped = () => (late ? fail() : Object.assign(new Error('The request was cancelled'), { name: 'AbortError' }));
    const limit = new Promise((_, rej) => { if (ctl.signal.aborted) rej(stopped()); else ctl.signal.addEventListener('abort', () => rej(stopped()), { once: true }); });
    return Promise.race([Promise.resolve().then(() => f(url, { ...opts, signal: ctl.signal })), limit])
      .catch(e => { throw late ? fail() : e; })
      .finally(() => clearTimeout(timer));
  };
}
