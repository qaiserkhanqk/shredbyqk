// Is this stored record real? The one rule, with no imports of its own, so any file can read it without a loading loop
// (js/loadone.js is read by js/load.js, which js/evidence.js also needs). Moved here from js/evidence.js unchanged on
// 27 Dec 2026 (safety brief); js/evidence.js still exports isVoid and sessionCheckin, with the date check added.
export const isDeleted = x => !!x.deleted || x.deletedAt != null || x.status === 'deleted';
export const isDraft = x => x.draft === true || x.status === 'draft';
export const isUnconfirmed = x => x.unconfirmed === true || x.confirmed === false || x.status === 'unconfirmed' || x.status === 'pending';
/** Marked as not a real, finished, confirmed record, whatever its date: demo, preview, aborted, deleted, invalid, draft
 *  or unconfirmed. For readers that compare stored sets (js/bests.js) and need no clock. */
export const isVoid = x => !x || !!(x.demo || x.preview || x.aborted || isDeleted(x) || x.invalid || isDraft(x) || isUnconfirmed(x));
export const isNum = v => v != null && v !== '' && Number.isFinite(+v);
/** A rehab check-in made for a session: pain DURING the exercises was answered. A symptom note or a blank is not one. */
export const saysSession = k => !isVoid(k) && k.symptomOnly !== true && isNum(k.during);
