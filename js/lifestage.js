// Inputs the food targets and the food log take from other screens (domaintrain wiring, 11 Dec 2026).
// - Breastfeeding: said in the skin routine ("Breastfeeding") or the cycle set-up ("affects: breastfeeding"). Either one
//   holds the calorie cut (js/nutrition.js reads profile.breastfeeding). Each screen only updates its own answer, so the
//   cycle screen saying nothing doesn't undo what the skin routine said. Kept on this phone: js/dash.js syncs named
//   profile fields only, and this isn't one of them.
// - Fasting times: in Ramadan, with a prayer-times city or location set, Iftar and Sehri logged for an earlier day are
//   stamped from that day's Maghrib and Fajr (js/prayer.js); otherwise js/foodquick.js keeps its 19:00 / 03:30 defaults.
import { fasting } from './prayer.js';

/** Sets one source's answer (true, false; undefined = no answer from it) and profile.breastfeeding. Returns true if it changed. */
export function setBreastfeeding(profile, source, value) {
  if (!profile || !source || value === undefined) return false;
  const from = { ...(profile.breastfeedingFrom || {}), [source]: !!value };
  const now = Object.values(from).some(Boolean), changed = now !== !!profile.breastfeeding || from[source] !== !!profile.breastfeedingFrom?.[source];
  profile.breastfeedingFrom = from; profile.breastfeeding = now;
  return changed;
}
/** The skin routine's answer: preg 'breastfeeding' → true, any other answer → false, nothing answered → undefined. */
export const skinSays = answers => (answers?.preg ? answers.preg === 'breastfeeding' : undefined);
/** The cycle set-up's answer: true when "breastfeeding" is ticked, false otherwise; no set-up → undefined. */
export const cycleSays = setup => (setup ? (setup.affects || []).includes('breastfeeding') : undefined);

const hours = d => (d instanceof Date && !isNaN(d) ? d.getHours() + d.getMinutes() / 60 : NaN);
/** { suhoorEnds, iftar } in local decimal hours for that day, or null (no place set, not Ramadan, or the sums fail). */
export function fastHours(date, opts) {
  if (!opts || !opts.ramadan || !Number.isFinite(opts.lat) || !Number.isFinite(opts.lng)) return null;
  try { const f = fasting(date, opts), x = { suhoorEnds: hours(f.suhoorEnds), iftar: hours(f.iftar) }; return Number.isFinite(x.suhoorEnds) && Number.isFinite(x.iftar) ? x : null; } catch { return null; }
}
