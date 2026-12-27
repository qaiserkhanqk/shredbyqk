// "What's up to date?" (six-month Twin brief, section 1, 27 Dec 2026). Pure: no DOM, no storage, no clock of its own.
// For each area the member allowed in joined-up planning (js/twin-consent.js) it gives the latest dated record, where
// it came from, and at most one useful thing to add. It never:
//   • gives a total, a percentage or a "complete" mark, or treats a missing optional record as a fault;
//   • names an area the member did not allow, or cycle, blood results, Longevity, genes, skin or supplements;
//   • gives a record a newer date than the day it was made. Opening this list changes nothing.
import * as DIN from './daily-inputs.js';
import { STALE_DAYS } from './twin/core.js'; // the existing limit after which a daily reading is called out of date

const key = at => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const KEY = /^\d{4}-\d{2}-\d{2}$/;
const lastAt = (xs, now, ok = () => true) => (Array.isArray(xs) ? xs : []).reduce((m, x) => (x && !x.demo && !x.deleted && Number.isFinite(x.at) && x.at <= now && x.at > m && ok(x) ? x.at : m), 0) || null;
const SAID = { recorded: 'Watch or phone', corrected: 'Corrected by you', reported: 'Entered by you' };

/** The areas shown here, the screen that adds to each, and the button's words. */
export const AREAS = Object.freeze([
  { id: 'sleep', name: 'Sleep', add: { go: 'sleep', label: 'Add last night' }, daily: true },
  { id: 'checkin', name: 'Check-in', add: { see: '#readyCard', label: 'Check in' }, daily: true },
  { id: 'training', name: 'Training', add: null, daily: false }, // a rest day is not a gap: never asked for here
  { id: 'rehab', name: 'Rehab', add: null, daily: false },
  { id: 'food', name: 'Food', add: { go: 'food', label: 'Log food' }, daily: true },
  { id: 'mind', name: 'Mood', add: { go: 'brain', label: 'Rate mood' }, daily: true },
]);

/** The latest record of one area: { day, source } or null. */
export function latestOf(S, id, now) {
  const at = t => (t ? { day: key(t), source: 'Entered by you' } : null);
  if (id === 'sleep') { const x = DIN.sleepByWakeDay(S, { now }).days.filter(d => d.h != null && KEY.test(d.day)).at(-1); return x ? { day: x.day, source: SAID[x.src] || SAID.reported } : null; }
  if (id === 'mind') { const x = DIN.moodByDay(S?.moodLog, { now }).moods.map(m => m.day).sort().at(-1); return x ? { day: x, source: SAID.reported } : null; }
  if (id === 'checkin') return at(lastAt(S?.readiness, now, r => !r.derived));
  if (id === 'training') { const t = lastAt(S?.sessions, now); return t ? { day: key(t), source: 'Saved workout' } : null; }
  if (id === 'rehab') { const t = lastAt(S?.rehab?.active?.checkins, now); return t ? { day: key(t), source: 'Saved in Rehab' } : null; }
  if (id === 'food') return at(lastAt(S?.food?.log, now));
  return null;
}

/**
 * The rows. permission: js/twin-consent.js permission(S). Each row: { id, name, day, source, state, add }.
 * state: 'today', 'recent', 'old' (older than the app's existing 14-day limit) or 'none'.
 */
export function freshRows(S, { now, permission } = {}) {
  if (!permission?.on) return [];
  const today = key(now), out = [];
  for (const a of AREAS) {
    if (permission.cats?.[a.id] !== true) continue;
    if (a.id === 'rehab' && !S?.rehab?.active) continue; // no rehab plan: nothing to be up to date with
    let x = null; try { x = latestOf(S, a.id, now); } catch { x = null; }
    const old = x ? gap(x.day, today) : null;
    const state = !x || old < 0 ? 'none' : old === 0 ? 'today' : old > STALE_DAYS ? 'old' : 'recent';
    out.push(Object.freeze({ id: a.id, name: a.name, day: state === 'none' ? null : x.day, source: state === 'none' ? null : x.source, state, add: a.add && a.daily && state !== 'today' ? a.add : null }));
  }
  return out;
}
