// Performance Lab: testing the same way each time (five-star build-out, 22 Dec 2026; docs/roadmap/perflab.md).
//
// A re-test only says something when it was done like the last one. This file holds:
//   - SAME_WAY: the short list shown before a re-test (time of day, surface and shoes, warm-up, tired legs, camera);
//   - a small note per test day: surface, footwear, how the legs felt. Optional, three taps;
//   - conditionsDiff: what differed between two test days, so a change can be read with that in mind.
// The note is a label on the day. It never changes a result, a band or the programme, and nothing is scored from it.
// Basis: general testing practice (keep conditions the same between tests); the wording of each line is [J], our
// judgement, for QK to review. No number in this file is a threshold.
// Stored on S.combine.conditions[day] = { surface?, shoes?, state? }. Pure: no DOM, storage or clock reads.
// Tests: tests/perflab-history.test.mjs.

export const SAME_WAY = Object.freeze([
  'Same time of day as last time, if you can.',
  'Same surface and the same shoes.',
  'Same warm-up, then a practice try or two before the one that counts.',
  'Legs not tired from a hard session: if they are, note it below so the result is read that way.',
  'Same camera set-up: the same distance, height and side, and slow motion each time.',
]);

export const FIELDS = Object.freeze({
  surface: { label: 'Surface', options: [['gym', 'Gym floor'], ['court', 'Court'], ['grass', 'Grass'], ['turf', 'Artificial turf'], ['track', 'Track'], ['other', 'Other']] },
  shoes: { label: 'Footwear', options: [['trainers', 'Trainers'], ['boots', 'Boots or spikes'], ['barefoot', 'Barefoot']] },
  state: { label: 'Legs today', options: [['fresh', 'Fresh'], ['normal', 'Normal'], ['tired', 'Tired']] },
});
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const optionLabel = (field, value) => FIELDS[field]?.options.find(([v]) => v === value)?.[1] || '';

/** The note for one day ({} when none). Unknown fields and values are dropped, never shown. */
export function conditionsFor(c, day) {
  const raw = c?.conditions?.[day], out = {};
  if (raw && typeof raw === 'object') for (const f of Object.keys(FIELDS)) if (optionLabel(f, raw[f])) out[f] = raw[f];
  return out;
}
/** Set one field for one day; the same value again clears it. Returns true when something was stored or cleared. */
export function setCondition(c, day, field, value) {
  if (!c || !DAY_RE.test(String(day)) || !FIELDS[field] || !optionLabel(field, value)) return false;
  const all = (c.conditions && typeof c.conditions === 'object' ? c.conditions : (c.conditions = {})), d = (all[day] ||= {});
  if (d[field] === value) delete d[field]; else d[field] = value;
  if (!Object.keys(d).length) delete all[day];
  return true;
}
/** What differed between two days. Only fields noted on BOTH days are compared: a blank is not a difference. */
export function conditionsDiff(a = {}, b = {}) {
  return Object.keys(FIELDS).filter(f => a[f] && b[f] && a[f] !== b[f]).map(f => ({ field: f, label: FIELDS[f].label, from: optionLabel(f, a[f]), to: optionLabel(f, b[f]) }));
}
/** The difference in one sentence, or '' when nothing noted differs. */
export function diffText(diff) {
  if (!diff?.length) return '';
  return `Tested differently from last time: ${diff.map(d => `${d.label.toLowerCase()} (${d.from.toLowerCase()} then, ${d.to.toLowerCase()} now)`).join('; ')}. Read the change with that in mind.`;
}
/** A day's note as short text for a table or a CSV cell. */
export const conditionsText = n => Object.keys(FIELDS).filter(f => n?.[f]).map(f => optionLabel(f, n[f])).join(', ');
