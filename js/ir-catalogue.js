// Injury & Recovery brief §06 and §05 E (QK, 25 Dec 2026), care helper: the proposal catalogue's rules.
// Pure: no DOM, no storage, no network. Data: js/ir-routes-data.js. Tests: tests/ir-catalogue.test.mjs.
//
// THE 200 ROUTES ARE A BACKLOG, NOT CARE. Every one is enabled:false with no sign-off, and this file has no function
// that can switch one on by itself: activation needs a complete clinical record, signed by a named reviewer with a
// stated profession and scope, in date, for a listed jurisdiction, AND the irRoutes switch (js/launch-flags.js, off).
// No such record exists, so resolve() answers 'assessment' or 'safety' for every route today.
//
// Routing rules:
//   emergency / urgent            → the app's existing safety route (js/rehab.js triage and flag advice). Never a programme.
//   anything else, not activated  → assessment only. The existing programme ids next to a route are listed for the
//                                   human reviewer (`adjacent`); code never starts one of them from a route.
//   nothing matched               → QKR-200 "Unknown or unlisted presentation": assessment. Never the nearest keyword.
// The app's 60 existing programmes are not touched by this file; they keep their own, already signed-off, entry rules.
import { ROUTES, READING, ROUTE_TYPES } from './ir-routes-data.js';
import { COND } from './rehab.js';

export { ROUTES, READING, ROUTE_TYPES };
export const UNKNOWN_ROUTE = 'QKR-200';
const byId = new Map(ROUTES.map(r => [r.id, r]));
export const routeById = id => byId.get(id) || null;

/** The blank clinical record, exactly as the brief gives it. A fresh deep copy each call; nothing can be inferred from its nulls. */
export const draftTemplate = () => JSON.parse(TEMPLATE_JSON);
const TEMPLATE_JSON = "{\"templateVersion\":\"0.1\",\"enabled\":false,\"reviewState\":\"DRAFT\",\"intendedUse\":null,\"pathwayId\":null,\"linkedProposalIds\":[],\"clinicalOwner\":null,\"intendedPopulation\":null,\"permittedJurisdictions\":[],\"providerFacility\":null,\"inclusion\":[],\"exclusion\":[],\"requiredDiagnosisSource\":null,\"emergencyTriggers\":[],\"urgentTriggers\":[],\"reviewFirstTriggers\":[],\"newSymptomPolicy\":null,\"coexistingConditions\":[],\"operativeOrders\":{\"procedureIds\":[],\"laterality\":null,\"surgeryDate\":null,\"brace\":null,\"weightBearing\":null,\"rangeLimits\":[],\"impactPermission\":null,\"pivotPermission\":null,\"resistedMovement\":[],\"graft\":null,\"reviewedBy\":null,\"validThrough\":null},\"outcomeMeasures\":[],\"phases\":[{\"purpose\":null,\"entryCriteria\":[],\"minimumTimeSource\":null,\"requiredEvidence\":[],\"permittedExerciseVariants\":[{\"exerciseId\":null,\"laterality\":null,\"permittedRange\":null,\"position\":null,\"support\":null,\"movementType\":null,\"dose\":{\"sets\":null,\"repsOrDuration\":null,\"load\":null,\"intensity\":null,\"rest\":null,\"frequency\":null,\"tempo\":null},\"stopWhen\":[],\"regression\":null,\"progression\":null,\"source\":null}],\"responseMonitoring\":{\"before\":null,\"during\":null,\"after\":null,\"nextMorning\":null,\"missingData\":null,\"flare\":null,\"clinicalEscalation\":null},\"exitCriteria\":[],\"clinicalClearanceRequired\":true}],\"sportMilestones\":[],\"testMethodsAndQualityLimits\":[],\"dischargeAndRecurrence\":null,\"references\":[],\"clinicalReview\":{\"reviewer\":null,\"profession\":null,\"verifiedScope\":null,\"version\":null,\"signedAt\":null,\"reviewDue\":null,\"localisationApproval\":null},\"warning\":\"Blank clinical template. No permissions or live treatment can be inferred from nulls, examples or empty collections.\"}";

/* ---------- The validator: refuses anything incomplete, unsigned or out of date ---------- */
const has = v => (Array.isArray(v) ? v.length > 0 : v != null && String(v).trim() !== '');
const time = v => (Number.isFinite(v) ? v : typeof v === 'string' && v.trim() ? Date.parse(v) : NaN);
const REQUIRED = Object.freeze(['intendedUse', 'pathwayId', 'linkedProposalIds', 'clinicalOwner', 'intendedPopulation', 'permittedJurisdictions', 'inclusion', 'exclusion', 'requiredDiagnosisSource', 'emergencyTriggers', 'urgentTriggers', 'reviewFirstTriggers', 'newSymptomPolicy', 'outcomeMeasures', 'dischargeAndRecurrence', 'references']);
const REVIEW = Object.freeze(['reviewer', 'profession', 'verifiedScope', 'version', 'signedAt', 'reviewDue', 'localisationApproval']);
const DOSE = Object.freeze(['sets', 'repsOrDuration', 'frequency']);
const MONITOR = Object.freeze(['before', 'during', 'after', 'nextMorning', 'missingData', 'flare', 'clinicalEscalation']);
/**
 * May this clinical record be switched on? → { ok, errors: [..] }. ok only when EVERY check passes:
 * complete fields, at least one phase with real exercises, doses, stop rules, sources and monitoring, a full signature
 * block, signed in the past, review date in the future, reviewState 'APPROVED', linked to real proposal ids, a listed
 * jurisdiction, and exercise ids that exist. `enabled: true` typed into a record proves nothing and is ignored.
 * opts.jurisdiction: where it would run; opts.verify(reviewer) → true only when the reviewer's identity is verified
 * (js/ir-service.js). With no verify function the record is refused: a typed name is not a signature.
 */
export function validateTemplate(t, { now = Date.now(), jurisdiction = null, verify = null, exerciseExists = () => false } = {}) {
  const e = [];
  if (!t || typeof t !== 'object') return { ok: false, errors: ['no-record'] };
  if (t.reviewState !== 'APPROVED') e.push('reviewState-not-APPROVED');
  for (const k of REQUIRED) if (!has(t[k])) e.push('missing:' + k);
  for (const id of t.linkedProposalIds || []) if (!byId.has(id)) e.push('unknown-proposal:' + id);
  if (!Array.isArray(t.phases) || !t.phases.length) e.push('missing:phases');
  (t.phases || []).forEach((ph, i) => {
    const at = `phase${i + 1}`;
    if (!has(ph?.purpose)) e.push(`missing:${at}.purpose`);
    if (!has(ph?.entryCriteria)) e.push(`missing:${at}.entryCriteria`);
    if (!has(ph?.exitCriteria)) e.push(`missing:${at}.exitCriteria`);
    if (!has(ph?.requiredEvidence)) e.push(`missing:${at}.requiredEvidence`);
    if (typeof ph?.clinicalClearanceRequired !== 'boolean') e.push(`missing:${at}.clinicalClearanceRequired`);
    for (const k of MONITOR) if (!has(ph?.responseMonitoring?.[k])) e.push(`missing:${at}.responseMonitoring.${k}`);
    const vs = ph?.permittedExerciseVariants || [];
    if (!vs.length) e.push(`missing:${at}.permittedExerciseVariants`);
    vs.forEach((v, j) => {
      const va = `${at}.variant${j + 1}`;
      if (!has(v?.exerciseId)) e.push(`missing:${va}.exerciseId`); else if (!exerciseExists(v.exerciseId)) e.push(`unknown-exercise:${v.exerciseId}`);
      for (const k of DOSE) if (!has(v?.dose?.[k])) e.push(`missing:${va}.dose.${k}`);
      if (!has(v?.stopWhen)) e.push(`missing:${va}.stopWhen`);
      if (!has(v?.source)) e.push(`missing:${va}.source`);
    });
  });
  const r = t.clinicalReview || {};
  for (const k of REVIEW) if (!has(r[k])) e.push('unsigned:' + k);
  const signed = time(r.signedAt), due = time(r.reviewDue);
  if (has(r.signedAt) && !(signed <= now)) e.push('signature-date-invalid');
  if (has(r.reviewDue) && !(due > now)) e.push('expired');
  if (has(r.signedAt) && has(r.reviewDue) && !(due > signed)) e.push('review-date-before-signature');
  if (!jurisdiction) e.push('no-jurisdiction');
  else if (!(t.permittedJurisdictions || []).includes(jurisdiction)) e.push('jurisdiction-not-permitted');
  if (typeof verify !== 'function') e.push('reviewer-not-verified');
  else if (has(r.reviewer) && verify(r.reviewer, r) !== true) e.push('reviewer-not-verified');
  return { ok: e.length === 0, errors: e };
}
/** Activation = a valid record AND the switch. Returns a NEW route object; the shipped list is frozen and never changes. */
export function activate(routeId, record, opts = {}) {
  const r = byId.get(routeId); if (!r) return { ok: false, errors: ['unknown-route'] };
  if (opts.switchOn !== true) return { ok: false, errors: ['switch-off'] };
  if (r.type === 'emergency' || r.type === 'urgent') return { ok: false, errors: ['safety-route-is-never-a-programme'] };
  if (!(record?.linkedProposalIds || []).includes(routeId)) return { ok: false, errors: ['record-not-linked-to-route'] };
  const v = validateTemplate(record, opts); if (!v.ok) return v;
  return { ok: true, errors: [], route: { ...r, enabled: true, signOff: { ...record.clinicalReview }, pathwayId: record.pathwayId } };
}

/* ---------- Where a route goes today ---------- */
/**
 * → { route, target: 'safety' | 'assessment', level?, adjacent, why }.
 * adjacent = existing programme ids beside the topic that this build really has (for the reviewer). Never started here.
 */
export function resolve(routeId) {
  const r = byId.get(routeId) || byId.get(UNKNOWN_ROUTE);
  const adjacent = r.legacy.filter(id => !!COND[id]);
  if (r.type === 'emergency' || r.type === 'urgent') return { route: r.id, target: 'safety', level: r.type, adjacent: [], why: 'safety-first' };
  return { route: r.id, target: 'assessment', adjacent, why: byId.has(routeId) ? (r.enabled ? 'enabled' : 'not-activated') : 'unknown-route' };
}

/* ---------- Search (for finding a route; it never chooses care) ---------- */
// Roman Urdu words people type, mapped to plain English search words. Body parts and everyday words only: no symptom
// that could change urgency is translated here, so a search can never soften or hide a warning sign. Needs native review.
export const ROMAN_URDU = Object.freeze({
  kamar: 'back', 'kamar dard': 'back pain', peeth: 'back', gardan: 'neck', kandha: 'shoulder', kandhay: 'shoulder', kohni: 'elbow', kalai: 'wrist',
  haath: 'hand', hath: 'hand', ungli: 'finger', angutha: 'thumb', kulha: 'hip', koolha: 'hip', ghutna: 'knee', ghutnay: 'knee', ghutne: 'knee',
  raan: 'thigh', pindli: 'calf', takhna: 'ankle', takhnay: 'ankle', paon: 'foot', pair: 'foot', air: 'heel', airi: 'heel', dard: 'pain', moch: 'sprain', sujan: 'swelling',
});
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();
export function expandQuery(q) {
  let s = ' ' + norm(q) + ' ';
  for (const [ur, en] of Object.entries(ROMAN_URDU).sort((a, b) => b[0].length - a[0].length)) s = s.replace(new RegExp(` ${ur} `, 'g'), ` ${en} `);
  return s.trim();
}
const STOP = new Set(['the', 'a', 'an', 'of', 'and', 'or', 'with', 'in', 'my', 'i', 'have', 'pain', 'after', 'during', 'on', 'to', 'is', 'it']);
/**
 * Routes whose topic holds EVERY meaningful word of the query (whole words). Urgent and emergency matches come first.
 * No fuzzy matching and no "closest" result: nothing matched → [] and the caller uses routeFor's assessment answer.
 */
export function searchRoutes(q, { limit = 10 } = {}) {
  const words = expandQuery(q).split(' ').filter(w => w && !STOP.has(w));
  if (!words.length) return [];
  const rank = t => (t === 'emergency' ? 0 : t === 'urgent' ? 1 : 2);
  return ROUTES.filter(r => { const t = ' ' + norm(r.topic).replace(/-/g, ' ') + ' '; return words.every(w => t.includes(' ' + w + ' ') || t.includes(' ' + w + 's ')); })
    .sort((a, b) => rank(a.type) - rank(b.type) || a.id.localeCompare(b.id)).slice(0, limit);
}
/**
 * What the app may do with free text someone typed about their problem: only ever 'safety' or 'assessment'.
 * Exactly one match → that route's answer (an urgent or emergency topic → the safety route; anything else is still
 * assessment unless activated). Several or none → assessment under QKR-200 with the matches listed for the person to
 * pick from; `safetyAmong` says an urgent or emergency topic is among them, so the caller asks the safety questions
 * first (the assessment always starts with them). A bare body-part word never sends anyone to an emergency screen,
 * and a keyword never chooses a programme.
 */
export function routeFor(text) {
  const hits = searchRoutes(text, { limit: 8 });
  if (hits.length === 1) return { ...resolve(hits[0].id), matches: [hits[0].id], safetyAmong: hits[0].type === 'emergency' || hits[0].type === 'urgent' };
  return { ...resolve(UNKNOWN_ROUTE), why: hits.length ? 'several-matches' : 'no-match', matches: hits.map(r => r.id), safetyAmong: hits.some(r => r.type === 'emergency' || r.type === 'urgent') };
}

/* ---------- Coverage, counted from the data ---------- */
export function coverage() {
  const by = t => ROUTES.filter(r => r.type === t).length;
  const withCode = ROUTES.filter(r => r.legacy.length && r.legacy.every(id => !!COND[id]));
  const missingIds = [...new Set(ROUTES.flatMap(r => r.legacy).filter(id => !COND[id]))];
  const groups = {};
  for (const r of ROUTES) { const g = (groups[r.group] ||= { routes: 0, adjacentCode: 0, safety: 0, enabled: 0 }); g.routes++; if (r.legacy.length) g.adjacentCode++; if (r.type === 'urgent' || r.type === 'emergency') g.safety++; if (r.enabled) g.enabled++; }
  return {
    routes: ROUTES.length, readings: READING.length, readingsChecked: READING.filter(b => b.checked).length,
    byType: Object.fromEntries(ROUTE_TYPES.map(t => [t, by(t)])),
    adjacentCode: withCode.length, noAdjacentCode: ROUTES.length - withCode.length, missingLegacyIds: missingIds,
    safetyRoute: by('urgent') + by('emergency'), assessmentOnly: ROUTES.length - by('urgent') - by('emergency'),
    clinicianReviewed: ROUTES.filter(r => r.signOff).length, enabled: ROUTES.filter(r => r.enabled).length,
    deferred: ROUTES.filter(r => !r.enabled).length, programmesUsed: [...new Set(withCode.flatMap(r => r.legacy))].length, programmesInApp: Object.keys(COND).length, groups,
  };
}
