// The member's best days beside their worst days, from their own gut notes and food diary (27 Dec 2026). Pure.
// It only counts: "logged more often on". A diary cannot say one thing led to another, so no line here may say so.
//   • A best day: every note that day says comfortable, with no more than mild bloating. A worst day: any note says
//     uncomfortable or moderate bloating or worse (the same line as js/gut.js observation). Other days are in neither.
//   • Only days that also have food or a day tag logged count; an empty diary is a gap, not "did not eat it".
//   • Shown only from CLEARER_RECORD noted days (the gut check's own minimum) and MIN_EACH of each kind.
// Tests: tests/gut-days.test.mjs.
import { keyOf, addDays, eatenFood } from './evidence.js';
import { CLEARER_RECORD, LATE_MEAL_HOUR, warningCheck, gutContext } from './gut.js';
import { tagInfo } from './daytags.js';
import * as NOCAL from './nocal.js';

export const WINDOW_DAYS = 90;  // [J] as the day tags' own patterns (js/daytags.js)
export const MIN_EACH = 3;      // [J] best and worst days each, as js/gut.js asks for its late-meal line
export const MIN_SEEN = 3;      // [J] the item was logged on at least this many of the compared days
export const MIN_GAP = 0.4;     // [J] logged on at least 40 points more of one kind of day: a small gap is chance with this few days
export const SHOW_MAX = 4;      // [J] lines on each side

/**
 * @returns null when there is nothing to show yet, else { best, worst, days: { best: [key], worst: [key] },
 *   onBest: [{ label, best, worst }], onWorst: [...] } where best / worst are the days it was logged on.
 */
export function bestWorst(S = {}, { now = Date.now(), tz } = {}) {
  // Warning signs come first: with one ticked the page shows only the see-a-doctor card. Under-18s get no food lists, and nor does
  // anyone who asked for no calorie numbers: foods beside "worst days" can add food pressure [J].
  if (warningCheck(Object.fromEntries((S.gut?.warn || []).map(id => [id, true]))).stop || gutContext(S).minor || NOCAL.on(S)) return null;
  const today = keyOf(now, tz), from = addDays(today, -(WINDOW_DAYS - 1)), inside = k => k >= from && k <= today;
  const notes = new Map();
  for (const e of S.gut?.log || []) { if (!Number.isFinite(e?.at) || e.at > now || (e.comfort == null && e.bloating == null)) continue; const k = keyOf(e.at, tz); if (inside(k)) notes.set(k, [...(notes.get(k) || []), e]); }
  if (notes.size < CLEARER_RECORD) return null;
  const logged = new Map(), put = (k, id, label) => { if (!logged.has(k)) logged.set(k, new Map()); logged.get(k).set(id, label); };
  const hour = t => Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: tz }).format(t));
  for (const e of eatenFood(S.food?.log, now)) {
    const name = String(e.name || '').replace(/\s+/g, ' ').trim(); if (!Number.isFinite(e.at) || !name) continue;
    const k = keyOf(e.at, tz); if (!inside(k)) continue;
    put(k, `f:${name.toLowerCase()}`, name); if (hour(e.at) >= LATE_MEAL_HOUR) put(k, 'late', 'A meal after 9pm');
  }
  for (const [k, ids] of Object.entries(S.food?.dayTags || {})) if (inside(k)) for (const id of ids || []) put(k, `t:${id}`, tagInfo(id, S.food?.customTags || []).label);
  const best = [], worst = [];
  for (const [k, es] of notes) {
    if (!logged.has(k)) continue;
    if (es.some(e => e.comfort >= 2 || e.bloating >= 2)) worst.push(k);
    else if (es.some(e => e.comfort === 0) && es.every(e => (e.comfort ?? 0) === 0 && (e.bloating ?? 0) <= 1)) best.push(k);
  }
  if (best.length < MIN_EACH || worst.length < MIN_EACH) return null;
  const items = new Map();
  for (const [kind, ks] of [['best', best], ['worst', worst]]) for (const k of ks) for (const [id, label] of logged.get(k)) { const x = items.get(id) || { label, best: 0, worst: 0 }; x[kind]++; items.set(id, x); }
  const gap = x => x.best / best.length - x.worst / worst.length;
  const seen = [...items.values()].filter(x => x.best + x.worst >= MIN_SEEN && Math.abs(gap(x)) >= MIN_GAP - 1e-9).sort((a, b) => Math.abs(gap(b)) - Math.abs(gap(a)) || a.label.localeCompare(b.label));
  return { best: best.length, worst: worst.length, days: { best: best.sort(), worst: worst.sort() }, onBest: seen.filter(x => gap(x) > 0).slice(0, SHOW_MAX), onWorst: seen.filter(x => gap(x) < 0).slice(0, SHOW_MAX) };
}
