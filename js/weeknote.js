// A note on the weekly check-in (like Carbon): quick reasons plus free text, for a week that wasn't normal.
//
// Stored on the check-in state, S.food.adapt.note = { reasons: ['travel', …], text: '…', at }. When the check-in is
// answered, js/adapt.js applyChoice moves it onto that check-in's history entry (history[i].note) and clears it.
// A note with any reason below makes the week "unusual": js/adapt.js evaluate then keeps the targets the same instead
// of reading a sick or travelling week as a normal one. Free text alone is context only (it changes nothing).
// The coach sees the note (js/foodsync.js); a "period week" reason stays on the phone, like the other cycle data.

const DAY = 864e5;
export const REASONS = [
  { id: 'sick', label: 'Sick', said: 'sick' },
  { id: 'travel', label: 'Travelling', said: 'travelling' },
  { id: 'family', label: 'Family event / shaadi', said: 'a family event' },
  { id: 'injury', label: 'Injury or pain', said: 'injury or pain' },
  { id: 'ramadan', label: 'Ramadan', said: 'Ramadan' },
  { id: 'period', label: 'Period week', said: 'period week', female: true },
  { id: 'other', label: 'Other', said: 'unusual' },
];
const BY_ID = Object.fromEntries(REASONS.map(r => [r.id, r]));
export const MAX_TEXT = 280;

/** Reasons shown to this person (period week only when they've said they're female, and never in pregnancy: js/nutrition-targets.js maternalStage). */
export const reasonsFor = (profile = {}, stage = null) => REASONS.filter(r => !r.female || (profile.sex === 'female' && !['pregnant', 'unclear'].includes(stage)));

/** A clean note, or null when there's nothing in it. */
export function cleanNote(n) {
  if (!n || typeof n !== 'object') return null;
  const reasons = [...new Set((Array.isArray(n.reasons) ? n.reasons : []).filter(id => BY_ID[id]))];
  const text = String(n.text || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
  if (!reasons.length && !text) return null;
  return { reasons, text, at: +n.at || Date.now() };
}

/** The note for the check-in that's coming: written since the last check-in, and in the last 10 days. */
export function currentNote(adapt = {}, now = Date.now()) {
  const n = cleanNote(adapt?.note);
  if (!n) return null;
  if (adapt.lastAt && n.at <= adapt.lastAt) return null;
  return n.at > now - 10 * DAY && n.at <= now + 60e3 ? n : null;
}

/** Does this note make the week non-normal (so targets are held)? */
export const isUnusual = n => !!cleanNote(n)?.reasons.length;

/** "travelling", "sick and travelling", "sick, travelling and a family event". */
export function reasonWords(n) {
  const w = (cleanNote(n)?.reasons || []).map(id => BY_ID[id].said);
  return w.length <= 1 ? (w[0] || '') : `${w.slice(0, -1).join(', ')} and ${w[w.length - 1]}`;
}

/** The one line the client sees: "This week was marked travelling, so the app kept your targets the same." */
export const holdLine = n => `This week was marked ${reasonWords(n)}, so the app kept your targets the same.`;

/** The note as the coach sees it: no period reason; null when nothing is left. */
export function coachNote(n) {
  const c = cleanNote(n); if (!c) return null;
  const reasons = c.reasons.filter(id => id !== 'period');
  if (!reasons.length && !c.text) return null;
  return { reasons, labels: reasons.map(id => BY_ID[id].label), text: c.text, at: new Date(c.at).toISOString() };
}

/** Toggle a reason on the pending note (mutates adapt). */
export function toggleReason(adapt, id, now = Date.now()) {
  if (!BY_ID[id]) return currentNote(adapt, now);
  const n = currentNote(adapt, now) || { reasons: [], text: '' };
  const set = new Set(n.reasons); set.has(id) ? set.delete(id) : set.add(id);
  return setNote(adapt, { reasons: [...set], text: n.text }, now);
}
/** Set the free text on the pending note (mutates adapt). */
export function setText(adapt, text, now = Date.now()) {
  const n = currentNote(adapt, now) || { reasons: [] };
  return setNote(adapt, { reasons: n.reasons, text }, now);
}
function setNote(adapt, n, now) {
  const c = cleanNote({ ...n, at: now });
  if (c) adapt.note = c; else delete adapt.note;
  return c;
}
