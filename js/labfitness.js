// Lab-measured fitness reports the member already has (QK one-phone brief §6, 22 Dec 2026): "optional import of
// external metabolic reports (date, method, source, unit)", kept apart from anything the phone estimates.
// Pure. Stored in S.longevity.tests beside the other saved tests, each with measured:true, method, source and unit.
// Nothing here estimates, converts between tests or feeds a score: a lab figure is shown as the lab reported it.
export const KINDS = Object.freeze({
  vo2max: { id: 'vo2max-lab', name: 'VO₂ max', units: ['mL/kg/min'], methods: ['treadmill', 'bike', 'other'] },
  rmr: { id: 'rmr-lab', name: 'Resting metabolic rate', units: ['kcal/day'], methods: ['calorimetry', 'other'] },
});
export const METHODS = Object.freeze({ treadmill: 'Treadmill test with a breathing mask (gas analysis)', bike: 'Bike test with a breathing mask (gas analysis)', calorimetry: 'Resting test with a hood or mask (indirect calorimetry)', other: 'Other, or not stated on the report' });
// [J] Entry checks only, to catch a typing slip (a missing decimal point, the wrong box). They are not health limits and
// the person is never told a value is good or bad: outside them the app asks "check this against your report".
export const PLAUSIBLE = Object.freeze({ vo2max: [5, 100], rmr: [500, 5000], label: '[J]' });
const DAY = 864e5, fin = v => typeof v === 'number' && Number.isFinite(v);

/** Check one entry. @returns { ok, problems: [string], entry } — entry is what would be saved (nothing is saved here). */
export function check({ kind, value, unit, date, method, source }, now = Date.now()) {
  const K = KINDS[kind], problems = [];
  if (!K) return { ok: false, problems: ['Choose which test this report is for.'], entry: null };
  const v = typeof value === 'string' ? parseFloat(value.replace(',', '.')) : value;
  if (!fin(v)) problems.push('Type the number printed on your report.');
  else if (v < PLAUSIBLE[kind][0] || v > PLAUSIBLE[kind][1]) problems.push(`Check this number against your report: ${K.name} is printed in ${K.units[0]}.`);
  const u = unit || K.units[0];
  if (!K.units.includes(u)) problems.push(`This report must be in ${K.units[0]}. If yours uses another unit, type the ${K.units[0]} figure from it, or leave it out.`);
  const at = date ? new Date(`${date}T12:00:00`).getTime() : NaN;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !fin(at)) problems.push('Add the date of the test from your report.');
  else if (at > now + DAY) problems.push('The test date is in the future. Check it against your report.');
  if (!K.methods.includes(method)) problems.push('Choose how the test was done, or "not stated".');
  const src = String(source || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (src.length < 2) problems.push('Add the name of the lab or clinic on the report.');
  const entry = problems.length ? null : { id: K.id, kind, value: Math.round(v * 10) / 10, unit: u, at, method, source: src, via: 'typed', measured: true, addedAt: now };
  return { ok: !problems.length, problems, entry };
}
const live = t => t && t.measured === true && !t.deletedAt && Object.values(KINDS).some(k => k.id === t.id);
/** Saved lab reports, newest test date first. */
export const list = S => (S?.longevity?.tests || []).filter(live).sort((a, b) => b.at - a.at);
/** Add one. The same test, date, value and lab twice is saved once (a double tap or a second import). */
export function add(S, input, now = Date.now()) {
  const c = check(input, now); if (!c.ok) return { ok: false, problems: c.problems, added: false };
  const tests = ((S.longevity ||= {}).tests ||= []);
  if (tests.some(t => live(t) && t.id === c.entry.id && t.at === c.entry.at && t.value === c.entry.value && t.source.toLowerCase() === c.entry.source.toLowerCase())) return { ok: true, problems: [], added: false, same: true };
  tests.push(c.entry); return { ok: true, problems: [], added: true, entry: c.entry };
}
/** Remove one (kept, marked removed, so Undo can bring it back). */
export function remove(S, entry, now = Date.now()) { const t = (S?.longevity?.tests || []).find(x => x === entry || (live(x) && x.id === entry?.id && x.at === entry?.at && x.addedAt === entry?.addedAt)); if (!t) return false; t.deletedAt = now; return true; }
export function restore(S, entry) { const t = (S?.longevity?.tests || []).find(x => x.deletedAt && x.id === entry?.id && x.at === entry?.at && x.addedAt === entry?.addedAt); if (!t) return false; delete t.deletedAt; return true; }
/**
 * What the screen shows: the lab figures and the phone's estimate on separate lines, never combined, averaged or
 * converted into each other. `estimate` is whatever the phone estimated (or null); it is only labelled here.
 */
export function view(S, { estimate = null } = {}) {
  const rows = list(S).map(t => ({ ...t, name: KINDS[t.kind]?.name || t.id, methodText: METHODS[t.method] || METHODS.other, label: 'Measured in a lab' }));
  return { measured: rows, estimate: estimate ? { ...estimate, label: 'Estimated on this phone' } : null, combined: null,
    note: rows.length && estimate ? 'A lab measurement and a phone estimate are different things. They are shown separately and never combined.' : rows.length ? 'Measured in a lab, as printed on your report.' : 'No lab report added. That is fine: nothing here needs one.' };
}
