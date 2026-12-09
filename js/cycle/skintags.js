// Which part of her cycle a skin check fell in, from the periods she LOGGED (never from a guessed ovulation day):
//   'period'        the check date is inside a logged period
//   'premenstrual'  a logged period started 1–7 days after the check date (only known afterwards)
//   'other'         any other date covered by her log (after her first logged period, before her last one)
// Dates outside the logged history are left out. Nothing is returned when she has told the app about pregnancy,
// hormonal contraception, perimenopause or another situation where the usual cycle description doesn't apply
// (the same rule as js/cycle/phase.js). Pure; used by js/cycle/ui.js cycleTagsFor() and tested by
// tests/skincheck.test.mjs. Only these labels leave the encrypted cycle store, and only in memory.
import { periodOn } from './model.js';
import { diffDays } from './dates.js';

export function skinCycleTags(s, keys) {
  if (!s || !s.periods?.length) return null;
  if (Object.values(s.situation || {}).some(Boolean) || s.pregnancy) return null;
  const starts = s.periods.map(p => p.start).sort(), first = starts[0], last = starts[starts.length - 1], out = {};
  for (const k of keys) {
    if (k < first || k > last) continue;
    if (periodOn(s, k, k)) { out[k] = 'period'; continue; }
    out[k] = starts.some(st => { const d = diffDays(k, st); return d >= 1 && d <= 7; }) ? 'premenstrual' : 'other';
  }
  return out;
}
