// QK Longevity switches (21 Dec 2026, QK Longevity master brief §1). They are independent and reversible, and each can
// still be set per device in Owner preview, or for one load with ?lgPreview=1.
// 22 Dec 2026, QK: "I want you to switch on each and every feature of the app." `overview` (the four results) now ships
// ON. `specialist` stays off because it shows made-up sample reports, not a member's own data; `recoveryShadow` stays
// off because it is an internal comparison for the report, not a member feature.
export const LG_FLAGS = Object.freeze({
  overview: true,    // the four results on Longevity / My Health
  specialist: false, // "DNA and specialist reports" (synthetic demo only: no sensitive persistence)
  recoveryShadow: false, // Recovery Health v1 alongside the legacy weekly recovery (shadow comparison in the report)
  organList: true,   // 27 Dec 2026: saved blood results by organ (js/organ-list-ui.js)
  organAges: true,   // 31 Dec 2026: ages on the Organs screen (js/organ-ages.js). QK saw the screens and said "Switch it on". Not yet checked by a clinician (docs/clinical-review/organ-ages.md)
  sixMonths: true,   // 27 Dec 2026: the six-month plan (js/lg-six.js). Off, a saved plan can still be deleted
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
