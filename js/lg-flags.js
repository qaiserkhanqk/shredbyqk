// QK Longevity preview switches (21 Dec 2026, QK Longevity master brief §1). Every switch ships OFF. They are
// independent and reversible: with them off the Longevity screen is exactly as before. A local preview is turned on
// per device in Owner preview, or for one load with ?lgPreview=1. Nothing here is a production activation.
export const LG_FLAGS = Object.freeze({
  overview: false,   // the four results on Longevity / My Health
  specialist: false, // "DNA and specialist reports" (synthetic demo only: no sensitive persistence)
  recoveryShadow: false, // Recovery Health v1 alongside the legacy weekly recovery (shadow comparison in the report)
});
export const LG_KEY = 'shred_lg_flags_v1';
export function readLgFlags(storage = globalThis.localStorage, search = globalThis.location?.search || '') {
  let saved = {}; try { saved = JSON.parse(storage?.getItem(LG_KEY) || '{}') || {}; } catch { saved = {}; }
  let once = false; try { once = new URLSearchParams(search).get('lgPreview') === '1'; } catch { once = false; }
  return Object.fromEntries(Object.keys(LG_FLAGS).map(k => [k, once || (typeof saved[k] === 'boolean' ? saved[k] : LG_FLAGS[k])]));
}
export function setLgFlag(name, on, storage = globalThis.localStorage) {
  if (!(name in LG_FLAGS)) throw new Error('Unknown flag: ' + name);
  let saved = {}; try { saved = JSON.parse(storage?.getItem(LG_KEY) || '{}') || {}; } catch { saved = {}; }
  saved[name] = !!on; try { storage.setItem(LG_KEY, JSON.stringify(saved)); } catch { /* storage blocked */ }
  return readLgFlags(storage, '');
}
