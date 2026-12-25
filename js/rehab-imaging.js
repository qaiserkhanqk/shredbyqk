// Imaging reports in rehab intake (QK, 17 Dec 2026, MedGemma 2 request; recommendation: docs/medgemma2-recommendation.html).
//
// What this is: a place to keep a photo or PDF of a written scan report (X-ray, MRI, CT, ultrasound) next to the
// rehab programme, with the person's own words about what they were told to avoid. It is for the physio or doctor
// to read. What it is NOT: the app does not read the image or the report, and nothing here changes the programme.
// Every item is saved as "needs clinician review"; only a named clinician can mark it reviewed, and even then the
// programme changes only through the clinician's own edits in clinician mode.
//
// Report storage and the programme rules have separate switches. Storage alone never enables a rule.
// Not health data, so the flag lives in plain localStorage under its own key, like JOINT_FLAGS in js/joints.js.
// Pure functions: js/rehab-imaging-ui.js draws the screens and keeps the file on the phone.

// QK, 18 Dec 2026: "switch on each and every feature of the app" (licences for Atlas, Oxford Scores and FRAX confirmed; held-back research and sponsored switches included).
import { signedOff, SCAN_REVIEW } from './rehab-scan-rules.js';

export const IMAGING_FLAGS = Object.freeze({
  // ON 18 Dec 2026, QK: "the image reporting in Rehab, I approve of that. Do it." scanRules below stays off until the form is signed.
  imagingReport: { default: true, label: 'Add an imaging report in rehab intake', note: 'approved by QK (18 Dec 2026)' },
  // The tick-list rules (js/rehab-scan-rules.js) apply to the programme only with this on AND the form signed by QK and
  // the physio (SIGNOFF there). With it off, ticks are still saved and shown to the clinician, but change nothing.
  // 21 Dec 2026, QK: on for review before signing (SCAN_REVIEW in js/rehab-scan-rules.js).
  // 25 Dec 2026 (Injury & Recovery brief, section G): default OFF again while the form is unsigned (was true, 21 Dec).
  // Restrictions the draft rules were applying are kept as the person's own limits (js/rehab-limits.js), not dropped.
  scanRules: { default: false, label: 'Scan tick-list rules change the programme (cautious direction only)', note: 'off until QK and the physio sign docs/scan-rules-evidence.html (25 Dec 2026); earlier holds are kept as limits' },
});
const FLAG_KEY = 'shred_imaging_flags_v1';
export function readImagingFlags(storage = globalThis.localStorage) {
  let saved = {}; try { saved = JSON.parse(storage?.getItem(FLAG_KEY) || '{}') || {}; } catch { saved = {}; }
  return Object.fromEntries(Object.entries(IMAGING_FLAGS).map(([k, d]) => [k, typeof saved[k] === 'boolean' ? saved[k] : d.default]));
}
export function setImagingFlag(name, on, storage = globalThis.localStorage) {
  if (!(name in IMAGING_FLAGS)) throw new Error('Unknown flag: ' + name);
  const f = readImagingFlags(storage); f[name] = !!on;
  try { storage.setItem(FLAG_KEY, JSON.stringify(f)); } catch { /* storage blocked */ }
  return f;
}
export const imagingOn = (storage = globalThis.localStorage) => readImagingFlags(storage).imagingReport;
// Old installations can still have both switches saved as true. They cannot supply clinical approval.
export function scanRulesOn(storage) {
  if (!signedOff() && !SCAN_REVIEW.on) return false; // review mode is off since 25 Dec 2026 (js/rehab-scan-rules.js SCAN_REVIEW)
  const f = readImagingFlags(storage);
  return f.imagingReport && f.scanRules;
}

export const SCAN_KINDS = Object.freeze([['xray', 'X-ray'], ['mri', 'MRI'], ['ct', 'CT scan'], ['ultrasound', 'Ultrasound'], ['other', 'Other']]);
export const STATUS = Object.freeze({ needsReview: 'needs-review', reviewed: 'reviewed' });

// Files: a photo of the report, or the PDF. 10 MB is a long PDF or a phone photo with room to spare; the file stays
// on the phone (IndexedDB), so the limit is about the phone's storage, not a server. [J]
export const MAX_BYTES = 10 * 1024 * 1024;
const OK_TYPES = ['image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp', 'application/pdf'];
export const ACCEPT = OK_TYPES.join(',');
export function checkFile(f) {
  if (!f) return { ok: true, none: true };
  if (!OK_TYPES.includes(String(f.type || '').toLowerCase())) return { ok: false, why: 'Add a photo (JPG, PNG or HEIC) or a PDF of the written report.' };
  if (!(f.size > 0)) return { ok: false, why: 'That file is empty. Try taking the photo again.' };
  if (f.size > MAX_BYTES) return { ok: false, why: 'That file is over 10 MB. Take a photo of the report page instead.' };
  return { ok: true };
}

/** Today's date on this phone as YYYY-MM-DD (the phone's own time zone), for comparing calendar days. */
export const localDay = t => { const d = new Date(t), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
export const DOC_KINDS = Object.freeze(['report', 'image', 'letter', 'unknown']);
/** Where a file is. Each state needs a real acknowledgement; this build can only reach 'phone'. Never shown as more. */
export const DELIVERY = Object.freeze({ none: 'none', phone: 'phone', pending: 'pending', received: 'received', assigned: 'assigned', reviewed: 'reviewed', planUpdated: 'plan-updated' });
export const DELIVERY_WORDS = Object.freeze({ none: 'No file added', phone: 'On this phone only. No one has received this.', pending: 'Transfer pending', received: 'Received', assigned: 'Assigned', reviewed: 'Reviewed', 'plan-updated': 'Plan updated' });
// The person's own words about what to avoid. Optional since 25 Dec 2026 (the plain chips carry the answer).
export const RESTRICTIONS_MIN = 10;
export const RESTRICTIONS_MAX = 600;

/**
 * Build a new item from the intake fold. Returns { item } or { error }. Nothing is saved here.
 * Required: their own words about what to avoid, and agreement to keep it on the phone. File optional (some people
 * only have what the doctor told them).
 */
export function newImagingItem({ kind = 'other', takenOn = '', restrictions = '', area = null, condId = null, consent = false, file = null, answer = null, docKind = 'unknown', side = null, episode = null } = {}, now = Date.now()) {
  const words = String(restrictions || '').trim().replace(/\s+/g, ' ');
  // 25 Dec 2026 (Injury & Recovery brief, section G). Was: 10 to 600 typed characters were required even with a file,
  // and consent was asked even with no file to keep. Now: typed words are optional (a file, an answer or words, at least
  // one of them); the 600 limit stays; the tick to keep a file is asked only when there is a file.
  if (!file && !words && !answer) return { error: 'Add a file, or tell us what your doctor or physio said. Or skip this step.' };
  if (words.length > RESTRICTIONS_MAX) return { error: `Keep it under ${RESTRICTIONS_MAX} characters: just the things to avoid.` };
  if (file && !consent) return { error: 'Tick the box to keep this file on your phone.' };
  const fc = checkFile(file); if (!fc.ok) return { error: fc.why };
  const date = /^\d{4}-\d{2}-\d{2}$/.test(takenOn) ? takenOn : null;
  // Was: `new Date(date + 'T12:00') > now`, which refused a scan dated TODAY when added before noon. A date is a
  // calendar day: compare it with today's date on this phone (Dubai, Karachi or anywhere), never with a clock time.
  if (date && date > localDay(now)) return { error: 'The scan date is in the future.' };
  const kinds = SCAN_KINDS.map(k => k[0]);
  return { item: {
    id: 'im' + now.toString(36) + Math.random().toString(36).slice(2, 6),
    at: now, kind: kinds.includes(kind) ? kind : 'other', takenOn: date, area, condId,
    restrictions: words, // the person's words, shown as theirs: never rewritten or summarised by the app
    file: file ? { name: String(file.name || 'report').slice(0, 80), type: String(file.type).toLowerCase(), size: file.size } : null,
    // What the person said they were adding (never checked by the app), their answer to "asked to avoid anything?",
    // and where the file is. delivery is 'phone' and nothing else in this build: no one has received it.
    docKind: DOC_KINDS.includes(docKind) ? docKind : 'unknown', answer: ['yes', 'no', 'unsure'].includes(answer) ? answer : null, side, episode, delivery: file ? DELIVERY.phone : DELIVERY.none,
    status: STATUS.needsReview, review: null,
    affectsPlan: false, // fixed: an imaging item never changes the programme by itself
    consent: file ? { at: now, where: 'phone' } : null,
  } };
}

/** Add an item to the person's list (S.rehab.imaging). Returns the list. */
export function addImaging(list, item) { const l = Array.isArray(list) ? list : []; l.push(item); return l; }
/** Remove one item. The UI deletes the file from the phone too. */
export const removeImaging = (list, id) => (Array.isArray(list) ? list.filter(x => x.id !== id) : []);

/**
 * A clinician marks the report read (clinician mode only; not built yet, see the build plan). Needs a name and a
 * role. It records that a person read it; it does not change the programme.
 */
export function markReviewed(item, { name = '', role = '', note = '', clears = false } = {}, now = Date.now()) {
  const n = String(name).trim(), r = String(role).trim();
  if (!n || !r) return { error: 'A clinician\'s name and role are needed to mark a report as read.' };
  // clears: the clinician lifts the tick-list holds that say "until a clinician clears it". Time floors and the
  // doctor's own instructions stay (js/rehab-scan-rules.js decide). It never moves the programme on by itself.
  return { item: { ...item, status: STATUS.reviewed, review: { at: now, name: n.slice(0, 80), role: r.slice(0, 60), note: String(note).trim().slice(0, 600), clears: !!clears }, affectsPlan: false } };
}

/** Save the tick-list answers on an item (ids from js/rehab-scan-rules.js ROWS). Unknown ids are dropped. */
export function setTicks(item, ticks, known) {
  const out = {};
  for (const [id, det] of Object.entries(ticks || {})) if (!known || known.includes(id)) out[id] = { ...(det || {}) };
  return { ...item, ticks: out };
}

const kindName = k => (SCAN_KINDS.find(x => x[0] === k) || SCAN_KINDS[4])[1];
/** Plain words for one item, for the card. */
export function imagingLine(item, fmt = t => new Date(t).toLocaleDateString()) {
  const when = item.takenOn ? `taken ${fmt(new Date(item.takenOn + 'T12:00').getTime())}` : 'date not given';
  return {
    title: item.docKind ? `${{ report: 'Written report', image: 'Scan picture', letter: 'Care instructions', unknown: 'Scan or report' }[item.docKind] || 'Scan or report'} · added ${fmt(item.at)}` : `${kindName(item.kind)} report · ${when}`,
    status: item.status === STATUS.reviewed && item.review ? `Read by ${item.review.name} (${item.review.role}) on ${fmt(item.review.at)}` : 'Needs clinician review',
    words: item.restrictions ? `You wrote: "${item.restrictions}"` : item.answer ? `Asked to avoid anything? You said: ${{ yes: 'yes', no: 'no', unsure: 'not sure' }[item.answer]}` : '',
    file: item.file ? `${item.file.type === 'application/pdf' ? 'PDF' : 'Photo'} kept on this phone` : 'No file added',
    delivery: item.file ? DELIVERY_WORDS.phone : '',
  };
}

/** For the shared physio record and the export: the text only. The file itself never leaves the phone here. */
export const imagingForRecord = list => (Array.isArray(list) ? list : []).map(x => ({
  at: x.at, kind: x.kind, takenOn: x.takenOn, area: x.area, restrictions: x.restrictions, status: x.status,
  review: x.review ? { at: x.review.at, name: x.review.name, role: x.review.role } : null, hasFile: !!x.file,
}));

// 25 Dec 2026: the last sentence said "Adding a report does not change your programme". Still true of the file; the
// limits the person tells us about do pause matching activities, so the sentence now says both.
export const NOTICE = 'Shred does not read scans or reports. Your physio or doctor reads them. A file by itself does not change your programme. Limits you tell us about pause the matching activities.';
