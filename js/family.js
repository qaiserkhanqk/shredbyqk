// Family health history (Longevity → Know your biology → Family history). QK, 12 Dec 2026; design from the
// QK-Year-Study reference (tools/yearstudy/sim/family.mjs).
//
// What it is: an optional, skippable note of conditions in close blood relatives, used for ONE thing only: a private
// "worth mentioning to your doctor" list on this phone.
// What it is not: it never changes a workout, a meal plan, the daily brain or any score; it never says the person
// has, will get or carries anything; no genes or DNA are inferred; it is never sent to the coach, analytics or AI.
// Relatives are stored as roles (mother, brother...), never names. Adults only.
// State S.family = { status, rows: [{ k, who, side?, type?, ageAt? }], at, kept }. Pure; tests/family.test.mjs.

export const CONDITIONS = Object.freeze([
  { k: 'diabetes', label: 'Diabetes' },
  { k: 'bp', label: 'High blood pressure' },
  { k: 'heart', label: 'Heart attack, stroke or heart disease' },
  { k: 'cancer', label: 'Cancer' },
  { k: 'thal', label: 'Thalassaemia (including carrier)' },
  { k: 'pcos', label: 'PCOS' },
  { k: 'thyroid', label: 'Thyroid condition' },
]);
export const ROLES = Object.freeze([['mother', 'Mother'], ['father', 'Father'], ['sister', 'Sister'], ['brother', 'Brother'], ['child', 'Child'], ['grandparent', 'Grandparent'], ['other', 'Other relative'], ['unknown', 'Not sure who']]);
export const SUBTYPES = Object.freeze({
  diabetes: [['type1', 'Type 1'], ['type2', 'Type 2'], ['other', 'Other'], ['unknown', 'Not sure']],
  cancer: [['breast', 'Breast'], ['ovarian', 'Ovarian'], ['colorectal', 'Bowel'], ['prostate', 'Prostate'], ['other', 'Other'], ['unknown', 'Not sure']],
  thal: [['carrier', 'Carrier (trait)'], ['diagnosis', 'Has thalassaemia'], ['unknown', 'Not sure']],
});
export const AGE_ASKED = Object.freeze(['heart', 'cancer']);
export const SIDES = Object.freeze([['maternal', "Mother's side"], ['paternal', "Father's side"], ['unknown', 'Not sure']]);
/** Answers that are kept apart: nothing known is not the same as not knowing, skipping, or not wanting to say. */
export const STATUS = Object.freeze({ unanswered: 'Not answered yet', skipped: 'Skipped for now', none: 'None that you know of', unknown: "You don't know your family history", private: 'You preferred not to say', reported: 'Saved on this phone' });

const pick = (v, list) => (list.some(x => (Array.isArray(x) ? x[0] : x) === v) ? v : 'unknown');
export const isAdult = S => +S?.profile?.age >= 18;

/** One row with only the fields this feature knows (13 Dec 2026 review, skin-genetics.md P1 family): a name, a note or any
 *  other field is never stored. null when the condition isn't on the list. */
export function cleanRow(r) {
  if (!CONDITIONS.some(c => c.k === r?.k)) return null;
  const o = { k: r.k, who: pick(r.who, ROLES) };
  if (['other', 'grandparent'].includes(o.who)) o.side = pick(r.side, SIDES);
  if (SUBTYPES[r.k]) o.type = pick(r.type, SUBTYPES[r.k]);
  if (AGE_ASKED.includes(r.k)) o.ageAt = ['before50', '50plus'].includes(r.ageAt) ? r.ageAt : 'unknown';
  return o;
}
/** The cleaned, current history. Anything malformed is dropped; nothing for under-18s. */
export function history(S) {
  const f = S?.family;
  if (!isAdult(S) || !f) return { status: 'unanswered', rows: [] };
  if (['skipped', 'none', 'unknown', 'private'].includes(f.status)) return { status: f.status, rows: [], at: f.at || null };
  if (f.status !== 'reported' || !Array.isArray(f.rows) || f.kept !== true) return { status: 'unanswered', rows: [] };
  const rows = [];
  for (const r of f.rows) { const o = cleanRow(r); if (o) rows.push(o); } // two relatives with the same condition stay two rows
  return rows.length ? { status: 'reported', rows, at: f.at || null } : { status: 'unanswered', rows: [] };
}

/** Save an answer. `rows` only with status 'reported', and only when the person ticked "keep this on my phone". */
export function save(S, status, rows = [], { now = Date.now(), kept = false } = {}) {
  if (!isAdult(S)) return null;
  if (status === 'reported') { const clean = (rows || []).map(cleanRow).filter(Boolean); if (!kept || !clean.length) return null; S.family = { status, rows: clean, at: now, kept: true }; }
  else if (['skipped', 'none', 'unknown', 'private'].includes(status)) S.family = { status, rows: [], at: now };
  else return null;
  return history(S);
}
/** Delete everything about family history from this phone. */
export function forget(S) { delete S.family; return true; }

const NAMES = Object.fromEntries(CONDITIONS.map(c => [c.k, c.label]));
const ROLE = Object.fromEntries(ROLES);
/** One plain line per row: "Mother: Diabetes (Type 2)". */
export function describe(r) {
  const type = r.type && r.type !== 'unknown' ? ` (${Object.fromEntries(SUBTYPES[r.k] || [])[r.type]})` : '';
  const side = r.side && r.side !== 'unknown' ? `, ${Object.fromEntries(SIDES)[r.side].toLowerCase()}` : '';
  const age = r.ageAt === 'before50' ? ', before 50' : r.ageAt === '50plus' ? ', at 50 or older' : '';
  return `${ROLE[r.who] || 'Relative'}${side}: ${NAMES[r.k]}${type}${age}`;
}

/**
 * The private "worth mentioning to your doctor" list. Topics to raise, never a test the app orders, a diagnosis or a
 * risk figure. `bloods`: marker ids already on this phone and confirmed (e.g. ['hba1c','ldl']).
 */
export function doctorList(S, { bloods = [] } = {}) {
  const h = history(S); if (h.status !== 'reported') return [];
  // bloods: ids, or { id, at } for saved results; with a date the line says which result (13 Dec 2026 review).
  const list = (bloods || []).map(x => (typeof x === 'string' ? { id: x } : x)).filter(x => x?.id), b = new Set(list.map(x => x.id));
  const when = (...ids) => { const at = Math.max(...list.filter(x => ids.includes(x.id) && Number.isFinite(+x.at)).map(x => +x.at)); return Number.isFinite(at) && at > 0 ? ` from ${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''; };
  const has = k => h.rows.some(r => r.k === k), out = [];
  if (has('diabetes')) out.push({ id: 'diabetes', text: b.has('hba1c') || b.has('glucose') ? `Diabetes in the family: take your latest HbA1c or glucose result${when('hba1c', 'glucose')} to your next appointment.` : 'Diabetes in the family: ask your doctor whether a blood sugar test (HbA1c or fasting glucose) makes sense for you.' });
  if (has('bp')) out.push({ id: 'bp', text: 'High blood pressure in the family: mention it at your next appointment. Your doctor may suggest a blood pressure check.' });
  if (has('heart')) out.push({ id: 'heart', text: b.has('ldl') ? `Heart disease in the family: take your latest cholesterol result${when('ldl')} to your next appointment, and say at what age your relative was affected.` : 'Heart disease in the family: mention it, and the age your relative was affected. Your doctor may suggest a cholesterol check.' });
  if (has('cancer')) out.push({ id: 'cancer', text: 'Cancer in the family: tell your doctor which relative, which kind and at what age. Screening advice can depend on family history.' });
  if (has('thal')) out.push({ id: 'thal', text: `Thalassaemia in the family: tell your doctor. It matters for family planning${b.has('hba1c') ? ', and it can affect how an HbA1c result is read' : ''}.` });
  if (has('pcos')) out.push({ id: 'pcos', text: 'PCOS in the family: mention it to your doctor.' });
  if (has('thyroid')) out.push({ id: 'thyroid', text: 'Thyroid condition in the family: mention it, especially if you often feel tired, cold or notice weight changes.' });
  return out;
}

/** The Longevity tile. Counts entries (one per relative and condition): one mother with two conditions is 2 entries,
 *  never "2 relatives" (review 12 Dec 2026). */
export function tile(S) {
  // No entry point for under-18s: saving is blocked, so no tile and no "start" prompt (13 Dec 2026 review).
  // Unknown age keeps the tile (the screen asks); only a known age under 18 hides it.
  const age = S?.profile?.age; if (age != null && age !== '' && Number.isFinite(+age) && +age < 18) return null;
  const h = history(S), n = h.rows.length;
  if (h.status === 'reported') return { id: 'family', title: 'Family history', go: 'family', at: h.at, value: `${n}`, unit: n === 1 ? 'entry noted' : 'entries noted', sub: 'Private to you', dir: null };
  if (h.status === 'unanswered') return { id: 'family', title: 'Family history', go: 'family', at: null, value: null, unit: '', sub: null, dir: null };
  // "Not now", "prefer not to say", "don't know" and "none": answered, so never asked again by a re-check timer
  // (at: null keeps it out of js/lgnext.js due checks; answeredAt keeps the date). 13 Dec 2026 review.
  return { id: 'family', title: 'Family history', go: 'family', at: null, answeredAt: h.at, value: 'Answered', unit: '', sub: STATUS[h.status], dir: null };
}
