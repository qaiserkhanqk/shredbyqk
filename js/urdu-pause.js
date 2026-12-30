// Urdu screens are paused. QK, 30 Dec 2026: "Yes, pause Urdu" (the Urdu is only partly done and no native reader has read it).
// While switch urduScreens (js/proto-flags.js) is off, every screen and the coaching voice are in English and no language
// choice is offered. Nothing is deleted: a phone that had Urdu on keeps that choice aside, and gets it back when the switch
// is on again. NOT covered, on purpose: Muhammad still understands and answers Urdu and Roman Urdu, safety replies included
// (js/chatbot.js, js/muhammad-safety.js), and the Urdu line on the help page stays.
import { readProtoFlags } from './proto-flags.js';

export const urduOn = storage => readProtoFlags(storage).urduScreens === true;

/** Run at start-up, before anything is drawn. Returns true when it changed the record. */
export function settleUrdu(S, on = urduOn()) {
  let changed = false;
  for (const [o, k] of [[S?.food, 'lang'], [S?.profile, 'coachLang']]) {
    if (!o) continue;
    const kept = k + 'Paused';
    if (!on && o[k] === 'ur') { o[kept] = 'ur'; o[k] = 'en'; changed = true; }
    else if (on && o[kept]) { o[k] = o[kept]; delete o[kept]; changed = true; }
  }
  return changed;
}
