// When to see someone: the list a clinician still has to word (master brief 23 Dec 2026, section 08 E).
// Pure: no DOM, storage or clock. Tested in tests/skin-entry.test.mjs.
//
// Two tiers, as every medical rule in this app ships (docs/audit/2026-12-22/BUILD-BRIEF.md):
//   - PRESCRIPTIVE, waits for review: the wording, urgency and destination for each concern below. Each entry has
//     wording: null, urgency: null, reviewed: null, and the REVIEWED register is empty. Nobody but a named clinician
//     fills them (docs/clinical-review/skin-hair.md, "Escalation list awaiting clinician wording").
//   - CAUTIOUS, acts now because it only adds care: an inconclusive or low-quality photo never says or implies that
//     nothing is wrong. inconclusiveLine() is the one sentence for that. [J] wording, ours, awaiting the same review.
// No helpline or phone numbers here (QK, 23 Dec 2026).

export const CONCERNS = Object.freeze([
  { id: 'lesion', label: 'A mark, mole or spot that looks worrying or is changing', wording: null, urgency: null, reviewed: null },
  { id: 'bleeding', label: 'Bleeding you did not expect', wording: null, urgency: null, reviewed: null },
  { id: 'suddenHairLoss', label: 'Hair suddenly falling out, or bald patches', wording: null, urgency: null, reviewed: null },
  { id: 'painOrFastChange', label: 'Pain, or something changing fast', wording: null, urgency: null, reviewed: null },
  { id: 'reaction', label: 'A strong reaction to a product or medicine', wording: null, urgency: null, reviewed: null },
  { id: 'severeMenstrual', label: 'Very heavy or very painful periods', wording: null, urgency: null, reviewed: null },
].map(Object.freeze));
/** Concern ids a clinician has signed. Empty until then: never fill this without a signed sheet. */
export const REVIEWED = Object.freeze([]);
export const isReviewed = id => REVIEWED.includes(id);

export const PENDING_LINE = 'A health professional is still checking this list.';
/** What is shown now for every entry: the plain label and one general line. No urgency is claimed. */
export const GENERAL_LINE = 'If any of these is true for you, please see a doctor or dermatologist. This app cannot check it.';
/** The line for one concern: reviewed wording once signed, else the general line. */
export function lineFor(id) {
  const c = CONCERNS.find(x => x.id === id);
  if (!c) return null;
  return { id: c.id, label: c.label, text: isReviewed(id) && c.wording ? c.wording : GENERAL_LINE, urgency: isReviewed(id) ? c.urgency : null, pending: !isReviewed(id) };
}
export const list = () => CONCERNS.map(c => lineFor(c.id));

/** The one sentence for any photo the app could not read. It never reassures. */
export const inconclusiveLine = () => 'I can\'t assess that from this image. This is not a sign that things are fine. If you are worried, see a doctor or dermatologist.';

/** Wording that would reassure. Used to check result text on a poor or unread photo. */
const REASSURING = /nothing (stands|stood) out|none seen|no visible sign|all clear|looks? (fine|healthy|normal|good)|in good shape|nothing to worry|no problem/i;
export const reassures = text => REASSURING.test(String(text ?? ''));
/**
 * The text to show for a capture. A poor, unread or inconclusive capture always gets inconclusiveLine(), and any
 * reassuring sentence in the module's own text is dropped. A readable capture keeps its text unchanged.
 * @param {{ ok?: boolean, inconclusive?: boolean, quality?: string }} capture
 */
export function resultText(capture, text = '') {
  const bad = !capture || capture.ok === false || capture.inconclusive === true || capture.quality === 'poor' || capture.quality === 'low';
  if (!bad) return String(text ?? '');
  const kept = String(text ?? '').split(/(?<=[.!?])\s+/).filter(s => s && !reassures(s)).join(' ');
  return kept ? `${kept} ${inconclusiveLine()}` : inconclusiveLine();
}
