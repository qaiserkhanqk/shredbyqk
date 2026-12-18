// One build identifier (department finding R2, 18 Dec 2026). The only copy is the cache name in sw.js
// (`const CACHE = 'shred-qk-vNNN'`), which the integrator bumps once per release. Nothing else holds the number:
//  • the service worker uses CACHE directly;
//  • the website reads sw.js once at start-up (app code is network-first, so the page and sw.js come from the same
//    deploy) and remembers the last value for offline starts;
//  • the native app has no sw.js (tools/build-native-web.mjs leaves it out), so that tool writes build.json from the
//    same line when it copies the app;
//  • diagnostics, the error report and the 100,000-person study read it from here or from sw.js with buildIdFrom().
// 'unknown' means it could not be read (first start offline, or a test page); it is never guessed.
export const BUILD_KEY = 'shred_build_v1';
export const UNKNOWN = 'unknown';

/** The build ID inside sw.js text, or null. */
export function buildIdFrom(swText) {
  const m = /const CACHE = '([^']+)'/.exec(String(swText ?? ''));
  return m ? m[1] : null;
}

let current = null;
/** The build ID now: read this start-up, else the last one this phone saw, else 'unknown'. */
export function buildId(storage = globalThis.localStorage) {
  if (current) return current;
  try { return storage?.getItem(BUILD_KEY) || UNKNOWN; } catch { return UNKNOWN; }
}

/** Read the build ID once at start-up: sw.js (website), then build.json (native app). Never throws. */
export async function loadBuildId({ fetchFn = globalThis.fetch, storage = globalThis.localStorage } = {}) {
  const tries = [['sw.js', t => buildIdFrom(t)], ['build.json', t => { try { return JSON.parse(t).build || null; } catch { return null; } }]];
  for (const [url, read] of tries) {
    try {
      const r = await fetchFn(url, { cache: 'no-store' });
      const id = r?.ok ? read(await r.text()) : null;
      if (id) { current = id; try { storage?.setItem(BUILD_KEY, id); } catch {} return id; }
    } catch { /* offline or missing: try the next source */ }
  }
  return buildId(storage);
}
/** Tests only: forget the value read this start-up. */
export function _reset() { current = null; }
