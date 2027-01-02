// The training guide on the phase strip: the general label (phase-labels.js) or, once she has logged enough, her own
// pattern. Pure: no storage, nothing sent, and nothing here is read by the plan, the weights, the food or any hold.
// Shown only where the phases are (fertile.js): never with hormones, in pregnancy, after a birth, in perimenopause, with
// irregular cycles or under 18.
import { PHASES, cyclesByPhase } from './byphase.js';
import { hasConsent } from './model.js';
import { PHASE_TRAINING } from './phase-labels.js';

export const OWN = Object.freeze({
  MIN_CYCLES: 3,   // [J] finished cycles with enough sessions in that phase
  MIN_SESSIONS: 2, // [J] sessions in that phase in one cycle
  MIN_SHARE: 0.75, // [J] the app's own share for "repeated" (patterns.js PATTERN_PARAMS)
});
const dayOf = at => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const RATED = { easy: 'easier', right: 'usual', good: 'usual', hard: 'harder' };

/** How each training day felt: her rating after a workout, and her Cycle entry ("Training") over it when both are there. */
function felt(s, feels, today) {
  const m = new Map();
  for (const f of feels || []) if (f?.at && RATED[f.rating]) m.set(dayOf(f.at), RATED[f.rating]);
  for (const [d, v] of Object.entries(s.days || {})) if (v.training) m.set(d, v.training);
  for (const d of m.keys()) if (d > today || s.days?.[d]?.unwell) m.delete(d); // an unwell day says nothing about the phase
  return m;
}
/** Her own level in each phase that has enough sessions: harder in most of them → low, easier → high, neither → usual. */
export function ownLevels(s, fertile, feels, today) {
  const m = felt(s, feels, today), out = {}; if (!m.size) return out;
  const cyc = cyclesByPhase(s, fertile?.past || []);
  for (const k of PHASES) {
    const rows = cyc.map(c => c[k].map(d => m.get(d)).filter(Boolean)).filter(v => v.length >= OWN.MIN_SESSIONS); if (rows.length < OWN.MIN_CYCLES) continue;
    const most = w => rows.filter(v => v.filter(x => x === w).length > v.length / 2).length / rows.length >= OWN.MIN_SHARE;
    out[k] = most('harder') ? 'low' : most('easier') ? 'high' : 'usual';
  }
  return out;
}
/** Words for what comes before a High. Never a cause, never advice. */
export const STOP = Object.freeze({ health: 'a health check is open', ill: 'you are unwell', injury: 'your injury plan comes first', pain: 'pain comes first', early: 'two night signs are off your normal', sore: 'you are sore', checkin: 'a low check-in', energy: 'low energy' });

/** @param body { stop, feels, trained } from js/app.js cycleBody, or null. stop: a STOP key, null (all clear) or 'unknown'.
 *  @param part fertile.js partToday()   @param lighter did she choose a lighter day today   @param can is the lighter day available
 *  @returns null | { levels: { [phase]: { level, own } }, today: null | { part, level, stop, offer, undo } }
 *  today.level is null when a stop is on, when High could not be checked, or when she made today lighter on a High day. */
export function phaseTraining(s, fertile, body, today, { part = null, lighter = false, can = false } = {}) {
  if (!s || !hasConsent(s) || !fertile?.current) return null;
  const own = ownLevels(s, fertile, body?.feels, today), levels = Object.fromEntries(PHASES.map(k => [k, { level: own[k] || PHASE_TRAINING[k], own: !!own[k] }]));
  if (!levels[part]) return { levels, today: lighter ? { part: null, level: null, stop: null, offer: false, undo: true } : null }; // "possibly fertile" sits between two parts: no label for today
  const d = s.days?.[today] || {}, known = body && body.stop !== 'unknown' && body.stop !== undefined;
  const stop = (known && body.stop) || (d.unwell ? 'ill' : ['moderate', 'severe'].includes(d.pain) || d.painImpact === 'yes' ? 'pain' : d.energy === 'low' ? 'energy' : null);
  const level = stop || ((!known || lighter) && levels[part].level === 'high') ? null : levels[part].level;
  return { levels, today: { part, level, stop, offer: level === 'low' && can && !lighter && !body?.trained && !s.energyDays?.done?.[today], undo: lighter } };
}
