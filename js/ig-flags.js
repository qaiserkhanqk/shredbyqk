// Switches for "From Instagram" (QK brief 02, 25 Dec 2026). Every one is OFF. With them off the app behaves as it did
// before this work: no entry in Nutrition, no network call, no stored state. How to roll back: docs/brief-02/SETUP.md.
//
//   fromInstagram   the "From Instagram" entry in Nutrition, pairing and the list of shares. Needs a server that has
//                   been set up by QK (docs/brief-02/SETUP.md). Off: nothing is shown and nothing is fetched.
//   directShare     taking shares sent to QK's Instagram inbox. Locally tested with signed fixtures only. It may be
//                   switched on for a market only after Meta has approved the app and a real account has been tried.
//   bulkTransfer    old saves by Meta's own "transfer a copy of your information" route. Awaiting Meta approval and a
//                   check per market. Off AND hidden: the app never mentions it until the server says it is available.
//   videoReading    reading speech or on-screen text from a Reel. Not built: Meta's webhook does not hand over a
//                   licensed video file for this use. Always off in this build.
//
// The week plan has its own switch (WEEK_FLAGS.weekPlan in js/weekplan.js), so it can be tried without Instagram.
export const IG_FLAGS = Object.freeze({ fromInstagram: false, directShare: false, bulkTransfer: false, videoReading: false });
export const IG_FLAG_NAMES = Object.freeze(Object.keys(IG_FLAGS));
/** Per-device override (owner testing only, never synced). */
export const IG_KEY = 'shred_ig_flags_v1';
const saved = storage => { try { return JSON.parse(storage?.getItem(IG_KEY) || '{}') || {}; } catch { return {}; } };
export function igFlag(name, storage = globalThis.localStorage) {
  if (!(name in IG_FLAGS) || name === 'videoReading') return false;             // videoReading cannot be switched on here
  const v = saved(storage)[name];
  const on = typeof v === 'boolean' ? v : IG_FLAGS[name];
  return name === 'fromInstagram' ? on : on && igFlag('fromInstagram', storage); // the parts depend on the whole
}
export function setIgFlag(name, on, storage = globalThis.localStorage) {
  if (!IG_FLAG_NAMES.includes(name)) throw new Error('unknown switch');
  if (name === 'videoReading' && on) throw new Error('videoReading is not built');
  const f = saved(storage); f[name] = !!on;
  try { storage.setItem(IG_KEY, JSON.stringify(f)); } catch {}
  return f;
}
export const igFlagState = (storage = globalThis.localStorage) => Object.fromEntries(IG_FLAG_NAMES.map(n => [n, igFlag(n, storage)]));

/** Where the server is. Empty: the feature has no server and stays quiet even if the switch is on. No secrets here. */
export const IG_CONFIG = { endpoint: '', getToken: () => null, getUid: () => null, market: () => null, timeoutMs: 8000 };

/**
 * What each market really has today, in the words the report uses. Nothing here is "working with Instagram":
 * no real account has been connected from this code.
 * status: 'locally-tested' | 'awaiting-external-approval' | 'verified-real-account' | 'unavailable'
 */
export const MARKET_CAPABILITY = Object.freeze({
  PK: { directShare: 'locally-tested', bulkTransfer: 'awaiting-external-approval', videoReading: 'unavailable', weekPlan: 'locally-tested' },
  AE: { directShare: 'locally-tested', bulkTransfer: 'awaiting-external-approval', videoReading: 'unavailable', weekPlan: 'locally-tested' },
});
/** May the app offer old-saves transfer? Only when the switch is on AND the server reports it available for this market. */
export const transferOffered = (serverCapability, storage = globalThis.localStorage) => igFlag('bulkTransfer', storage) && serverCapability?.transfer?.available === true;
