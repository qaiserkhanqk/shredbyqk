// The "must update" switch (build 2, backend, 23 Dec 2026). Built and tested; OFF until QK turns it on.
//
// Why it exists: if a build ever ships with a wrong safety rule, a data fault or a security hole, waiting for every
// phone to pick up the fix by itself is not good enough. With the switch on, every older build stops at one screen
// with one button, "Update now", until it has the fixed build. Nothing on the phone is deleted or changed.
//
// How it works: the site serves a tiny file, app-status.json: { "minBuild": N }. N is the number in the build name
// (sw.js CACHE 'shred-qk-vNNN', js/build.js). The app reads the file from the network on each start (never from the
// installed copy: sw.js leaves it alone) and when it comes back to the front. If this build's number is lower than N,
// the screen shows. minBuild 0, a missing file, a file that cannot be read, no signal, or a build with no number: the
// app carries on as normal. [J] Failing open is deliberate: a member with no signal could not update anyway, and
// locking them out of their own records would help nobody.
// Old builds (before 23 Dec 2026) do not read the file: the switch only binds builds from this one on.
export const STATUS_URL = 'app-status.json';

/** 322 from the build name (the cache name in sw.js, which ends in v322); null when there is no number. */
export function buildNumber(id) { const m = /v(\d+)$/.exec(String(id ?? '')); return m ? Number(m[1]) : null; }

/** The minimum build in a status file, or 0 (off) for anything else. */
export function minBuildOf(status) {
  const n = status && typeof status === 'object' ? status.minBuild : 0;
  return Number.isInteger(n) && n > 0 && n < 1e7 ? n : 0;
}

/** true only when this build has a number and it is below a real minimum. */
export function mustUpdate(build, status) {
  const have = buildNumber(build), need = minBuildOf(status);
  return have != null && need > 0 && have < need;
}

/** Reads the status from the network. Never throws; null when it could not be read. */
export async function readStatus({ fetchFn = globalThis.fetch, url = STATUS_URL, timeoutMs = 4000 } = {}) {
  if (typeof fetchFn !== 'function') return null;
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const t = setTimeout(() => ac?.abort(), timeoutMs);
  try {
    const r = await fetchFn(url, { cache: 'no-store', credentials: 'omit', ...(ac ? { signal: ac.signal } : {}) });
    if (!r?.ok) return null;
    const text = await r.text(); if (text.length > 4000) return null;
    const o = JSON.parse(text); return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
  } catch { return null; } finally { clearTimeout(t); }
}

const WORDS = {
  title: 'Update needed',
  web: 'This version of the app is out of date and can no longer be used. Your records on this phone are safe and stay as they are. Updating takes a moment.',
  native: 'This version of the app is out of date and can no longer be used. Your records on this phone are safe and stay as they are. Update Shred from the App Store, then open it again.',
  button: 'Update now', busy: 'Updating…',
  failed: 'The update could not be fetched. Check your signal and try again.',
};
export const words = () => ({ ...WORDS });

/** Fetches the new build and reloads. Website only. Returns false when it could not.
 *  26 Dec 2026 (launch audit A08): it reloads only when there is something new to load. A failed check with no new build
 *  already on the phone, an install that fails, or one that does not finish in time leaves the page as it is and says
 *  so; before this it reloaded into the same old build. One reload per tap, never a loop. */
const reaches = (w, states, ms) => new Promise(res => {
  if (states.includes(w.state)) return res(w.state);
  const on = () => { if (!states.includes(w.state)) return; clearTimeout(t); w.removeEventListener?.('statechange', on); res(w.state); };
  const t = setTimeout(() => { w.removeEventListener?.('statechange', on); res(null); }, ms);
  w.addEventListener?.('statechange', on);
});
export async function updateNow({ nav = globalThis.navigator, win = globalThis, cachesApi = globalThis.caches, waitMs = 20000 } = {}) {
  try {
    const reg = await nav?.serviceWorker?.getRegistration?.();
    if (reg) {
      const before = reg.active; let checked = true;
      try { await reg.update(); } catch { checked = false; }
      let w = reg.waiting || reg.installing;
      if (!w && !checked && reg.active === before) return false; // nothing new came and nothing new is here
      if (w) {
        if (w !== reg.waiting) { const s = await reaches(w, ['installed', 'activating', 'activated', 'redundant'], waitMs); if (!s || s === 'redundant') return false; }
        w = reg.waiting || w; w.postMessage?.('skipWaiting'); // js/reliability.js also reloads on controllerchange
        // Taking over can be slow (another tab is open). Wait for it: reloading before it would load the old build again.
        if (await reaches(w, ['activated', 'redundant'], waitMs) !== 'activated' && reg.active !== w) return false;
      }
    }
    win.location.reload();
    return true;
  } catch { return false; }
}

let shown = false;
/** Puts the screen up. Outside .app, above everything, nothing behind it can be used. */
export function show({ doc = globalThis.document, native = false, onUpdate = updateNow } = {}) {
  if (shown || !doc?.body) return null; shown = true;
  const wrap = doc.createElement('div');
  wrap.className = 'sheet-wrap must-update'; wrap.id = 'mustUpdate';
  wrap.innerHTML = `<div class="sheet stack" role="alertdialog" aria-modal="true" aria-labelledby="muTitle" aria-describedby="muText">
    <h2 class="display h2" id="muTitle"></h2><p id="muText" style="margin:0"></p>
    ${native ? '' : '<button class="cta" type="button" id="muBtn"></button>'}<p class="small" id="muErr" role="alert" hidden></p></div>`;
  wrap.querySelector('#muTitle').textContent = WORDS.title;
  wrap.querySelector('#muText').textContent = native ? WORDS.native : WORDS.web;
  doc.body.appendChild(wrap);
  for (const el of doc.querySelectorAll('body > .app, body > .tabs, #chatFab, #welcome')) { try { el.inert = true; el.setAttribute('aria-hidden', 'true'); } catch {} }
  const btn = wrap.querySelector('#muBtn');
  if (btn) { btn.textContent = WORDS.button; btn.onclick = async () => { btn.disabled = true; btn.textContent = WORDS.busy; const okay = await onUpdate(); if (!okay) { btn.disabled = false; btn.textContent = WORDS.button; const e = wrap.querySelector('#muErr'); e.textContent = WORDS.failed; e.hidden = false; } }; btn.focus?.(); }
  return wrap;
}

/** Checks now, and again each time the app comes back to the front (at most every 10 minutes). */
export function watch({ build, doc = globalThis.document, native = false, fetchFn = globalThis.fetch, every = 10 * 60e3, now = () => Date.now() } = {}) {
  let last = -Infinity, busy = false;
  const check = async () => {
    if (shown || busy || now() - last < every) return false; busy = true; last = now();
    try { const st = await readStatus({ fetchFn }); if (mustUpdate(typeof build === 'function' ? build() : build, st)) { show({ doc, native }); return true; } return false; }
    finally { busy = false; }
  };
  doc?.addEventListener?.('visibilitychange', () => { if (!doc.hidden) check(); });
  return check();
}
/** Tests only. */
export function _reset() { shown = false; }
