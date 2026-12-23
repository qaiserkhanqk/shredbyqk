// Future premium genetics: the written contract and a synthetic sandbox (QK Female Personalisation Brief, 23 Dec 2026,
// "Layer 3"). SANDBOX ONLY. No app module imports this file, it is not in sw.js, and it is not a feature.
// Pure: no DOM, no storage, no network, no clock, no imports. The same input always gives the same output.
//   - ENABLED is false and gate() refuses every tier, role and route. No argument can switch it on.
//   - validateFinding() accepts only made-up (synthetic: true) examples of a professionally interpreted adult finding.
//   - proposeChange() is a sandbox decision function. It proposes nothing unless every requirement is met.
//   - No maternity input exists anywhere here: pregnancy, postpartum and feeding decisions never depend on DNA.
// This file does not touch the live Genes guide and private note (js/genes.js, js/genes-ui.js). See
// docs/genetics/future-contract.md for the plain-English contract and the open question for the owner.
// Tested by tests/genes-contract.test.mjs and tests/genes-isolation.test.mjs.

export const CONTRACT_VERSION = 'genes-contract-0.1.0-draft';
export const RULE_VERSION = 'genes-sandbox-rules-0.1.0';
export const CONTRACT_DATE = '2026-12-23';
export const STATUS = 'Draft. Not reviewed by a clinical geneticist, a genetic counsellor or a lawyer. Synthetic examples only.';

/* ---------- Hard off ---------- */
export const ENABLED = false;
/** Everything that must be true before anyone may reopen this. Data only: nothing in code reads these to switch on. */
export const REOPEN_REQUIRES = Object.freeze([
  Object.freeze({ id: 'owner', done: false, text: 'explicit owner approval, in writing' }),
  Object.freeze({ id: 'clinical-genetics', done: false, text: 'review by a qualified clinical genetics professional' }),
  Object.freeze({ id: 'legal', done: false, text: 'privacy review and legal review for each country served' }),
  Object.freeze({ id: 'security', done: false, text: 'security testing' }),
  Object.freeze({ id: 'independent-validation', done: false, text: 'independent validation' }),
]);
/** What stays off in production, in the brief's words. */
export const OFF_IN_PRODUCTION = Object.freeze(['collection', 'storage', 'processing', 'recommendations', 'vendor calls', 'checkout', 'import routes', 'feature activation']);
export const TIERS = Object.freeze(['none', 'free', 'trial', 'standard', 'premium', 'premium-genetics', 'family', 'corporate', 'lifetime']);
export const ROLES = Object.freeze(['client', 'coach', 'head-coach', 'clinician', 'support', 'admin', 'owner', 'developer', 'vendor', 'system']);
export const ROUTES = Object.freeze(['app-screen', 'direct-api', 'old-client', 'import', 'file-upload', 'checkout', 'vendor-call', 'coach-flow', 'deep-link', 'background-sync', 'restore-from-backup']);
const ROUTE_REASON = Object.freeze({
  'direct-api': 'A direct API call is refused in the same way as the app.',
  'old-client': 'An old app version gets the same refusal.',
  import: 'A genetic file sent here is refused and its contents are not kept.',
  'file-upload': 'A genetic file sent here is refused and its contents are not kept.',
  checkout: 'Nothing genetic can be bought. A subscription cannot switch this on.',
  'vendor-call': 'No genetics vendor is called.',
  'coach-flow': 'A coach or other privileged role cannot switch this on for a client.',
});
const OFF_REASON = 'Future genetics is switched off for everyone. Reopening needs owner approval, clinical genetics review, privacy and legal review, security testing and independent validation.';
/**
 * The only gate. Always refuses. tier, role and route are read only to word the reason.
 * @returns {{ allowed: false, enabled: false, reason: string, requires: string[], contractVersion: string }}
 */
export function gate({ tier, role, route } = {}) {
  void tier; void role;
  const extra = typeof route === 'string' && Object.prototype.hasOwnProperty.call(ROUTE_REASON, route) ? ` ${ROUTE_REASON[route]}` : '';
  return Object.freeze({ allowed: false, enabled: false, reason: OFF_REASON + extra, requires: REOPEN_REQUIRES.map(r => r.text), contractVersion: CONTRACT_VERSION });
}
/** A genetic file that arrives by mistake: refused. The answer never carries any of the file's name or contents. */
export function refuseFile(file) {
  void file;
  return Object.freeze({ accepted: false, retained: false, reason: 'This looks like a genetic file. It is refused. Nothing from it is read or kept.' });
}

/* ---------- The schema: one professionally interpreted adult finding (synthetic only) ---------- */
export const EVIDENCE_STRENGTHS = Object.freeze(['replicated', 'single-study', 'weak', 'conflicting']);
export const VARIANT_CLASSES = Object.freeze(['established', 'uncertain']);
export const APPLICABILITY = Object.freeze(['good', 'limited', 'poor', 'unknown']);
export const INTERPRETER_ROLES = Object.freeze(['clinical geneticist', 'genetic counsellor', 'clinical scientist']);
/** The only kinds of action a proposal may ever carry. Both leave the choice with the client. */
export const SAFE_ACTION_TYPES = Object.freeze(['discuss-with-clinician', 'offer-option-client-may-decline']);
/** Never, whatever the evidence. */
export const NEVER_ACTION_TYPES = Object.freeze(['genotype-only-diet', 'supplement-dose', 'exercise-talent-score', 'medicine-change']);
export const FINDING_KIND = 'professionally-interpreted-adult-finding';

const F = (required, type, about) => Object.freeze({ required, type, about });
export const FINDING_SCHEMA = Object.freeze({
  synthetic: F(true, 'true', 'Must be true. This module takes made-up examples only.'),
  kind: F(true, `'${FINDING_KIND}'`, 'One finding, already interpreted by a professional. Never a file.'),
  subject: F(true, '{ adult: true, ageYears: number >= 18 }', 'Adults only.'),
  interpretedBy: F(true, `{ role: ${INTERPRETER_ROLES.join(' | ')}, reference: string }`, 'Who interpreted it.'),
  lab: F(true, '{ name, accreditation, country, reportId, reportDate: YYYY-MM-DD }', 'Lab provenance.'),
  method: F(true, '{ name: string, limitations: string[] (at least one) }', 'How it was tested and what the test cannot show.'),
  variant: F(true, `{ applicable: boolean, identifier?, referenceBuild?, classification?: ${VARIANT_CLASSES.join(' | ')} }`, 'Variant identifier and reference build where applicable.'),
  evidence: F(true, `{ strength: ${EVIDENCE_STRENGTHS.join(' | ')}, summary: string }`, 'Evidence strength.'),
  population: F(true, `{ studiedIn: string, applicability: ${APPLICABILITY.join(' | ')} }`, 'Who the evidence was gathered in, and how well it carries over to this person.'),
  effect: F(true, '{ expected: string, uncertainty: string }', 'Expected effect and how unsure it is.'),
  decision: F(true, `{ topic: string, type: ${SAFE_ACTION_TYPES.join(' | ')}, action: string, safe: boolean }`, 'The one decision the finding could inform.'),
  addedBenefit: F(true, '{ demonstrated: boolean, basis: string }', 'Benefit shown beyond what a questionnaire and labs already give.'),
  reviewDate: F(true, 'YYYY-MM-DD', 'When the finding must be looked at again.'),
  permission: F(true, '{ separate: true, revocable: true, grantedOn: YYYY-MM-DD, revoked: boolean, scope: string }', 'Its own permission, apart from any other consent. Can be withdrawn.'),
  deletion: F(true, "{ policy: string, onRevocation: 'delete', onRequest: 'delete', keepsRawData: false }", 'Deletion policy.'),
});
export const FINDING_FIELDS = Object.freeze(Object.keys(FINDING_SCHEMA));

/** What can never be modelled. Each: id, plain words, the key pattern and (some) the text pattern that trips it. */
export const FORBIDDEN = Object.freeze([
  Object.freeze({ id: 'raw-dna', text: 'raw DNA or a genotype dump', key: /^(raw.*|.*rawdata|.*rawdna|dna|genotypes?|genotypedata|sequence.*|reads|vcf|bam|fastq|fasta|rsids?|snps?|calls|alleles?|variants|markers|chipdata|file|filecontents?|attachment)$/, value: /^(raw-dna|genotype-dump|raw-data|sequence-data)$/ }),
  Object.freeze({ id: 'family-inference', text: 'family inference', key: /^(family.*|relatives?|relatedness|kinship|parents?|mother|father|siblings?|children|child|offspring|pedigree|inferredrelatives?|cascade.*)$/, value: /^(family-inference|relative-matching|kinship)$/ }),
  Object.freeze({ id: 'ancestry-proxy', text: 'an ancestry proxy', key: /^(ancestry.*|ethnicity.*|ethnicorigin|race|admixture|haplogroup|origins?|inferredpopulation|geneticpopulation)$/, value: /^(ancestry|ancestry-proxy|ethnicity-estimate)$/ }),
  Object.freeze({ id: 'embryo-fetal', text: 'embryo or fetal interpretation', key: /^(embryos?|fetal.*|foetal.*|fetus|foetus|prenatal.*|pgt.*|nipt|preimplantation.*|unborn.*)$/, value: /^(embryo|fetal|foetal|prenatal|embryo-fetal|preimplantation)$/ }),
  Object.freeze({ id: 'carrier-screening', text: 'carrier screening', key: /^(carrier.*|iscarrier)$/, value: /^(carrier|carrier-screening|carrier-status)$/ }),
  Object.freeze({ id: 'reproductive-risk', text: 'reproductive risk', key: /^(reproductive.*|offspringrisk|recurrencerisk|partnermatch.*|couplerisk|fertilityrisk)$/, value: /^(reproductive-risk|offspring-risk|recurrence-risk)$/ }),
  Object.freeze({ id: 'genetic-score', text: 'a genetic score of a client', key: /^(.*score|scores|prs|pgs|polygenic.*|riskpercent|riskpercentile|percentile|ranking|rank|talent.*|geneticage|grade|rating)$/, value: /^(genetic-score|polygenic-score|risk-score|talent-score)$/ }),
  Object.freeze({ id: 'maternity', text: 'a maternity input (maternity decisions never depend on DNA)', key: /^(pregnan.*|trimester|gestation.*|duedate|postpartum.*|postnatal.*|lactation|lactating|breastfeeding|maternity.*|maternal.*|lifestage|csection)$/, value: /^(maternity|pregnancy|postpartum|lactation)$/ }),
]);
export const FORBIDDEN_IDS = Object.freeze([...FORBIDDEN.map(f => f.id), 'minor', 'not-synthetic', 'gene-modification-promise', 'never-action']);

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = v => typeof v === 'string' && v.trim().length > 0;
const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const normKey = k => String(k).toLowerCase().replace(/[^a-z0-9]/g, '');
/** Walk any value. Calls onKey(key, path) and onString(text, path). Bounded, so a hostile input cannot hang it. */
function walk(v, onKey, onString, path = '', depth = 0, budget = { n: 0 }) {
  if (depth > 12 || ++budget.n > 5000) return;
  if (typeof v === 'string') { onString(v, path); return; }
  if (Array.isArray(v)) { v.forEach((x, i) => walk(x, onKey, onString, `${path}[${i}]`, depth + 1, budget)); return; }
  if (isObj(v)) for (const k of Object.keys(v)) { onKey(k, path ? `${path}.${k}` : k); walk(v[k], onKey, onString, path ? `${path}.${k}` : k, depth + 1, budget); }
}
const RAW_TEXT = [
  /##fileformat=VCF/i, /#\s*rsid\s+chromosome\s+position/i, /(\brs\d{3,}\b[\s\S]*){3,}/i, /[ACGTN]{25,}/,
  /^rs\d+[\t, ]+(\d+|X|Y|MT)[\t, ]+\d+[\t, ]+[ACGTDI-]{1,2}\s*$/m, /\b(0\/1|1\/1|0\|1|1\|1)\b[\s\S]*\b(0\/1|1\/1|0\|1|1\|1)\b/,
];
const MODIFY_TEXT = /\b(modif(y|ies|ied|ying)|edit(s|ed|ing)?|rewrit(e|es|ing)|re-?program(s|med|ming)?|repair(s|ed|ing)?|fix(es|ed|ing)?|alter(s|ed|ing)?|switch(es|ed|ing)? (on|off)|chang(e|es|ed|ing))\s+(your |their |the |a |these |those |bad |faulty )*(genes?|dna|genome)\b/i;
const TEXT_TRIPS = [
  ['embryo-fetal', /\b(embryos?|fetal|foetal|fetus|foetus|preimplantation)\b/i],
  ['carrier-screening', /\bcarrier (screen(ing)?|status|test(ing)?)\b/i],
  ['reproductive-risk', /\b(reproductive risk|risk (to|for) (a |your |their )?(future )?(child|children|baby|offspring))\b/i],
  ['genetic-score', /\b(polygenic|genetic|talent|risk) (risk )?scores?\b/i],
  ['family-inference', /\b(your|their|the client'?s) (mother|father|parents?|siblings?|brother|sister|children|relatives?) (may|might|must|will|also|probably|likely)\b/i],
];
const FORBIDDEN_VALUE_FIELDS = new Set(['kind', 'category', 'purpose', 'type', 'usecase', 'intent']);

/** Scan any input for a forbidden category. @returns {{ id: string, at: string }[]} sorted, no duplicates */
export function forbiddenIn(input) {
  const hits = new Map();
  const add = (id, at) => { const k = `${id}@${at}`; if (!hits.has(k)) hits.set(k, { id, at }); };
  const onKey = (k, path) => { const n = normKey(k); if (n === 'keepsrawdata') return; /* the contract's own field: must be false */ for (const f of FORBIDDEN) if (f.key.test(n)) add(f.id, path); };
  const onString = (s, path) => {
    const leaf = normKey(path.split('.').pop().replace(/\[\d+\]$/, ''));
    if (FORBIDDEN_VALUE_FIELDS.has(leaf)) { const v = s.trim().toLowerCase(); for (const f of FORBIDDEN) if (f.value.test(v)) add(f.id, path); if (NEVER_ACTION_TYPES.includes(v)) add('never-action', path); }
    if (RAW_TEXT.some(r => r.test(s))) add('raw-dna', path);
    if (MODIFY_TEXT.test(s)) add('gene-modification-promise', path);
    for (const [id, r] of TEXT_TRIPS) if (r.test(s)) add(id, path);
  };
  walk(input, onKey, onString);
  return [...hits.values()].sort((a, b) => (a.id + a.at < b.id + b.at ? -1 : a.id + a.at > b.id + b.at ? 1 : 0));
}
const FORBIDDEN_TEXT = Object.freeze({ ...Object.fromEntries(FORBIDDEN.map(f => [f.id, f.text])), 'gene-modification-promise': 'a promise to modify genes', 'never-action': 'an action that is never allowed (genotype-only diet, supplement dose, exercise talent score, medicine change)' });

/**
 * Check one finding against the contract. Nothing is stored, sent or interpreted.
 * @returns {{ ok: boolean, errors: { code: string, field: string, text: string }[] }}
 */
export function validateFinding(f) {
  const errors = [];
  const err = (code, field, text) => errors.push(Object.freeze({ code, field, text }));
  if (!isObj(f)) { err('shape', '', 'A finding must be an object.'); return Object.freeze({ ok: false, errors: Object.freeze(errors) }); }
  if (f.synthetic !== true) err('not-synthetic', 'synthetic', 'Only made-up examples are accepted here. A finding must be marked synthetic: true.');
  for (const h of forbiddenIn(f)) err(h.id, h.at, `Not allowed: ${FORBIDDEN_TEXT[h.id]}.`);
  for (const k of Object.keys(f)) if (!FINDING_FIELDS.includes(k) && !errors.some(e => e.field === k)) err('unknown-field', k, `Unknown field "${k}". Only the fields in the contract are accepted.`);
  for (const k of FINDING_FIELDS) if (FINDING_SCHEMA[k].required && f[k] === undefined) err('missing', k, `Missing: ${k}.`);
  if (f.kind !== undefined && f.kind !== FINDING_KIND && !errors.some(e => e.field === 'kind')) err('kind', 'kind', `kind must be "${FINDING_KIND}".`);
  // Adults only
  if (f.subject !== undefined) {
    const s = f.subject, age = isObj(s) ? s.ageYears : undefined;
    if (!isObj(s) || s.adult !== true || typeof age !== 'number' || !Number.isFinite(age) || age < 18) err('minor', 'subject', 'Adults only. The subject must be marked adult and be 18 or over.');
    else if (age > 120) err('shape', 'subject.ageYears', 'Age is out of range.');
  }
  const need = (obj, field, keys) => { if (obj === undefined) return false; if (!isObj(obj)) { err('shape', field, `${field} must be an object.`); return false; } let ok = true; for (const k of keys) if (!isStr(obj[k])) { err('missing', `${field}.${k}`, `Missing: ${field}.${k}.`); ok = false; } return ok; };
  if (need(f.interpretedBy, 'interpretedBy', ['role', 'reference']) && !INTERPRETER_ROLES.includes(f.interpretedBy.role)) err('shape', 'interpretedBy.role', 'The finding must be interpreted by a clinical genetics professional.');
  if (need(f.lab, 'lab', ['name', 'accreditation', 'country', 'reportId', 'reportDate']) && !isDate(f.lab.reportDate)) err('shape', 'lab.reportDate', 'lab.reportDate must be a date (YYYY-MM-DD).');
  if (need(f.method, 'method', ['name']) && !(Array.isArray(f.method.limitations) && f.method.limitations.length > 0 && f.method.limitations.every(isStr))) err('missing', 'method.limitations', 'State at least one limitation of the method.');
  if (f.variant !== undefined) {
    const v = f.variant;
    if (!isObj(v) || typeof v.applicable !== 'boolean') err('shape', 'variant', 'variant.applicable must be true or false.');
    else if (v.applicable) {
      if (!isStr(v.identifier)) err('missing', 'variant.identifier', 'Missing: variant.identifier.');
      if (!isStr(v.referenceBuild)) err('missing', 'variant.referenceBuild', 'Missing: variant.referenceBuild.');
      if (!VARIANT_CLASSES.includes(v.classification)) err('shape', 'variant.classification', `variant.classification must be one of: ${VARIANT_CLASSES.join(', ')}.`);
    }
  }
  if (need(f.evidence, 'evidence', ['strength', 'summary']) && !EVIDENCE_STRENGTHS.includes(f.evidence.strength)) err('shape', 'evidence.strength', `evidence.strength must be one of: ${EVIDENCE_STRENGTHS.join(', ')}.`);
  if (need(f.population, 'population', ['studiedIn', 'applicability']) && !APPLICABILITY.includes(f.population.applicability)) err('shape', 'population.applicability', `population.applicability must be one of: ${APPLICABILITY.join(', ')}.`);
  need(f.effect, 'effect', ['expected', 'uncertainty']);
  if (need(f.decision, 'decision', ['topic', 'type', 'action'])) {
    if (NEVER_ACTION_TYPES.includes(f.decision.type)) { if (!errors.some(e => e.code === 'never-action')) err('never-action', 'decision.type', `Not allowed: ${FORBIDDEN_TEXT['never-action']}.`); }
    else if (!SAFE_ACTION_TYPES.includes(f.decision.type)) err('shape', 'decision.type', `decision.type must be one of: ${SAFE_ACTION_TYPES.join(', ')}.`);
    if (typeof f.decision.safe !== 'boolean') err('missing', 'decision.safe', 'Missing: decision.safe (true or false).');
  }
  if (f.addedBenefit !== undefined && (!isObj(f.addedBenefit) || typeof f.addedBenefit.demonstrated !== 'boolean' || !isStr(f.addedBenefit.basis))) err('shape', 'addedBenefit', 'addedBenefit needs demonstrated (true or false) and a basis.');
  if (f.reviewDate !== undefined && !isDate(f.reviewDate)) err('shape', 'reviewDate', 'reviewDate must be a date (YYYY-MM-DD).');
  if (f.permission !== undefined) {
    const p = f.permission;
    if (!isObj(p) || p.separate !== true) err('permission', 'permission.separate', 'Genetic permission must be its own permission, apart from any other consent.');
    if (!isObj(p) || p.revocable !== true) err('permission', 'permission.revocable', 'Genetic permission must be revocable.');
    if (!isObj(p) || !isDate(p.grantedOn)) err('permission', 'permission.grantedOn', 'permission.grantedOn must be a date (YYYY-MM-DD).');
    if (!isObj(p) || typeof p.revoked !== 'boolean') err('permission', 'permission.revoked', 'permission.revoked must be true or false.');
    if (!isObj(p) || !isStr(p.scope)) err('permission', 'permission.scope', 'Missing: permission.scope.');
  }
  if (f.deletion !== undefined) {
    const d = f.deletion;
    if (!isObj(d) || !isStr(d.policy)) err('deletion', 'deletion.policy', 'Missing: deletion.policy.');
    if (!isObj(d) || d.onRevocation !== 'delete') err('deletion', 'deletion.onRevocation', 'Withdrawing permission must delete the finding.');
    if (!isObj(d) || d.onRequest !== 'delete') err('deletion', 'deletion.onRequest', 'A request to delete must delete the finding.');
    if (!isObj(d) || d.keepsRawData !== false) err('deletion', 'deletion.keepsRawData', 'Raw data is never kept.');
  }
  return Object.freeze({ ok: errors.length === 0, errors: Object.freeze(errors) });
}

/* ---------- The sandbox decision function ---------- */
const deepFreeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); } return o; };
const FINDING_INPUTS = Object.freeze(['synthetic', 'evidence.strength', 'variant.applicable', 'variant.classification', 'population.applicability', 'decision.topic', 'decision.type', 'decision.safe', 'addedBenefit.demonstrated', 'permission.revoked', 'reviewDate']);
const WHY_NONE = 'No change. ';
/**
 * Sandbox only. Decide whether a synthetic finding could add one optional change to a plan.
 * A change is proposed only when ALL of these hold: the finding passes the contract, permission stands, the evidence is
 * replicated, the variant (if any) is established, it applies well to this person's population, it is relevant to this
 * client, the client's own answers and labs do not already decide the matter, added benefit beyond questionnaire and
 * labs has been shown, and the action is a safe, declinable one. Otherwise: { change: null, why }.
 * Inputs:
 *   finding        one finding in the contract's shape (synthetic: true)
 *   questionnaire  { topics: string[], answers: { [topic]: string } }   what the client told us
 *   labs           { answers: { [topic]: string } }                     what ordinary lab results already settle
 *   asOf           optional YYYY-MM-DD, to check the review date (this module has no clock)
 * @returns {{ change: object|null, why: string, reasons: string[], trace: object }}
 */
export function proposeChange({ finding, questionnaire, labs, asOf } = {}) {
  const checks = [], reasons = [];
  const step = (id, pass, note) => { checks.push({ id, pass, note }); if (!pass) reasons.push(note); return pass; };
  const q = isObj(questionnaire) ? questionnaire : {}, l = isObj(labs) ? labs : {};
  const topics = Array.isArray(q.topics) ? q.topics.filter(isStr) : [], qAns = isObj(q.answers) ? q.answers : {}, lAns = isObj(l.answers) ? l.answers : {};
  const topic = isObj(finding) && isObj(finding.decision) && isStr(finding.decision.topic) ? finding.decision.topic : null;
  const own = (o, k) => k !== null && Object.prototype.hasOwnProperty.call(o, k) && isStr(o[k]);
  const before = own(qAns, topic) ? qAns[topic] : own(lAns, topic) ? lAns[topic] : null;
  const decidedBy = own(qAns, topic) ? 'questionnaire' : own(lAns, topic) ? 'labs' : 'nothing yet';
  const finish = change => deepFreeze({
    change, why: change ? 'All requirements met. One optional change is proposed, in the sandbox only.' : WHY_NONE + reasons.join(' '), reasons: [...reasons],
    trace: {
      ruleVersion: RULE_VERSION, contractVersion: CONTRACT_VERSION, sandboxOnly: true, productionEnabled: ENABLED,
      inputsUsed: { finding: [...FINDING_INPUTS], questionnaire: ['topics', ...(topic ? [`answers.${topic}`] : [])], labs: topic ? [`answers.${topic}`] : [], asOf: isDate(asOf) ? asOf : null },
      topic, decidedBy, outcomeBefore: before, outcomeAfter: change ? `${before ?? 'no choice yet'} (plus one optional offer)` : before, unchanged: !change, checks,
    },
  });

  const maternity = forbiddenIn({ questionnaire: q, labs: l }).filter(h => h.id === 'maternity');
  if (!step('no-maternity-input', maternity.length === 0, 'Maternity decisions never depend on DNA. This function takes no maternity input.')) return finish(null);
  if (finding === undefined || finding === null) { step('finding-present', false, 'There is no finding.'); return finish(null); }
  const v = validateFinding(finding);
  if (!step('finding-meets-contract', v.ok, `The finding does not meet the contract (${[...new Set(v.errors.map(e => e.code))].join(', ')}).`)) return finish(null);

  step('permission-stands', finding.permission.revoked === false, 'Permission has been withdrawn.');
  if (isDate(asOf)) step('review-date-not-passed', finding.reviewDate >= asOf, 'The review date has passed. The finding must be looked at again first.');
  else checks.push({ id: 'review-date-not-passed', pass: null, note: 'Not checked: no date was given.' });
  const s = finding.evidence.strength;
  step('evidence-replicated', s === 'replicated', s === 'conflicting' ? 'The evidence conflicts.' : s === 'weak' ? 'The association is weak.' : 'The evidence has not been replicated.');
  step('variant-established', !finding.variant.applicable || finding.variant.classification === 'established', 'The variant is of uncertain meaning.');
  const a = finding.population.applicability;
  step('applies-to-this-population', a === 'good', a === 'unknown' ? 'It is not known whether the evidence applies to this person\'s population.' : 'The evidence applies poorly to this person\'s population.');
  step('relevant-to-this-client', topics.includes(topic), 'It is not relevant to anything in this client\'s plan.');
  step('not-already-decided-by-questionnaire', !own(qAns, topic), `The client's own answer already decides this ("${own(qAns, topic) ? qAns[topic] : ''}"). The finding adds nothing.`);
  step('not-already-decided-by-labs', !own(lAns, topic), `Ordinary lab results already decide this ("${own(lAns, topic) ? lAns[topic] : ''}"). The finding adds nothing.`);
  step('benefit-beyond-questionnaire-and-labs', finding.addedBenefit.demonstrated === true, 'No benefit has been shown beyond the questionnaire and labs.');
  step('action-allowed', SAFE_ACTION_TYPES.includes(finding.decision.type) && !NEVER_ACTION_TYPES.includes(finding.decision.type), 'That kind of action is never allowed.');
  step('action-safe', finding.decision.safe === true, 'The action has not been marked safe.');
  if (reasons.length) return finish(null);
  return finish({
    topic, type: finding.decision.type, action: finding.decision.action, optional: true, clientMayDecline: true,
    needs: ['the client agrees', 'a named clinician has reviewed it'], status: 'sandbox proposal only: nothing is applied to any plan',
  });
}

/* ---------- Synthetic examples ---------- */
const BASE = {
  synthetic: true,
  kind: FINDING_KIND,
  subject: { adult: true, ageYears: 34 },
  interpretedBy: { role: 'genetic counsellor', reference: 'SYNTHETIC-COUNSELLOR-001 (made up)' },
  lab: { name: 'Synthetic Example Lab (made up)', accreditation: 'SYNTHETIC-ACCREDITATION-001 (made up)', country: 'Synthetic', reportId: 'SYN-REPORT-0001', reportDate: '2026-06-01' },
  method: { name: 'Targeted clinical assay (synthetic example)', limitations: ['Looks at one place only. Other causes are not ruled out.', 'A made-up example: no real person, lab or result.'] },
  variant: { applicable: true, identifier: 'SYNTHETIC-VARIANT-0001 (not a real variant)', referenceBuild: 'SYNTHETIC-BUILD-1', classification: 'established' },
  evidence: { strength: 'replicated', summary: 'Made-up summary: several independent studies agree.' },
  population: { studiedIn: 'Made-up: studied in groups that include this person\'s population.', applicability: 'good' },
  effect: { expected: 'Made-up: a small effect on one narrow question.', uncertainty: 'Made-up: the size of the effect is not well known.' },
  decision: { topic: 'clinician.question', type: 'discuss-with-clinician', action: 'Offer the client a note to take to their own doctor. The plan itself does not change.', safe: true },
  addedBenefit: { demonstrated: true, basis: 'Made-up: a study showed benefit over questionnaire and labs alone.' },
  reviewDate: '2027-06-01',
  permission: { separate: true, revocable: true, grantedOn: '2026-06-02', revoked: false, scope: 'this one finding, for this one question' },
  deletion: { policy: 'Deleted on request and when permission is withdrawn. No raw data is ever held.', onRevocation: 'delete', onRequest: 'delete', keepsRawData: false },
};
const mk = over => ({ ...BASE, ...over });
const DAIRY_DECISION = { topic: 'meal.dairy', type: 'offer-option-client-may-decline', action: 'Offer a dairy-free version of the meal.', safe: true };
const NO_LABS = { answers: {} };
const CLIENT = { topics: ['clinician.question', 'meal.dairy'], answers: {} };
export const SANDBOX = deepFreeze({
  note: 'Every example here is made up. No real person, lab, variant or result.',
  base: BASE,
  cases: [
    { id: 'dairy-comparison', title: 'Dairy: the client\'s own answer already decides the meal. A weak genetic claim adds nothing.',
      input: {
        finding: mk({ evidence: { strength: 'weak', summary: 'Made-up: one small study, not repeated.' }, decision: DAIRY_DECISION, addedBenefit: { demonstrated: false, basis: 'Made-up: no study shows benefit over simply asking the client.' } }),
        questionnaire: { topics: ['meal.dairy'], answers: { 'meal.dairy': 'I prefer meals without dairy' } }, labs: NO_LABS },
      expect: { change: false, decidedBy: 'questionnaire' } },
    { id: 'dairy-strongest-claim', title: 'Dairy, same client, and the strongest claim the contract allows: the client\'s own answer still decides.',
      input: { finding: mk({ decision: DAIRY_DECISION }), questionnaire: { topics: ['meal.dairy'], answers: { 'meal.dairy': 'I prefer meals without dairy' } }, labs: NO_LABS },
      expect: { change: false, decidedBy: 'questionnaire' } },
    { id: 'weak-association', title: 'A weak association: no change.',
      input: { finding: mk({ evidence: { strength: 'weak', summary: 'Made-up: one small study, not repeated.' } }), questionnaire: CLIENT, labs: NO_LABS }, expect: { change: false } },
    { id: 'uncertain-variant', title: 'A variant of uncertain meaning: no change.',
      input: { finding: mk({ variant: { ...BASE.variant, classification: 'uncertain' } }), questionnaire: CLIENT, labs: NO_LABS }, expect: { change: false } },
    { id: 'poor-applicability', title: 'Evidence that applies poorly to this person\'s population: no change.',
      input: { finding: mk({ population: { studiedIn: 'Made-up: studied only in groups unlike this person\'s.', applicability: 'poor' } }), questionnaire: CLIENT, labs: NO_LABS }, expect: { change: false } },
    { id: 'conflicting-evidence', title: 'Conflicting evidence: no change.',
      input: { finding: mk({ evidence: { strength: 'conflicting', summary: 'Made-up: studies disagree.' } }), questionnaire: CLIENT, labs: NO_LABS }, expect: { change: false } },
    { id: 'labs-already-decide', title: 'Ordinary lab results already settle the matter: no change.',
      input: { finding: mk({}), questionnaire: CLIENT, labs: { answers: { 'clinician.question': 'Already raised with the doctor after a routine blood result' } } }, expect: { change: false, decidedBy: 'labs' } },
    { id: 'permission-withdrawn', title: 'Permission withdrawn: no change.',
      input: { finding: mk({ permission: { ...BASE.permission, revoked: true } }), questionnaire: CLIENT, labs: NO_LABS }, expect: { change: false } },
    { id: 'all-requirements-met', title: 'Every requirement met: one optional offer, which the client may decline. Sandbox only.',
      input: { finding: mk({}), questionnaire: CLIENT, labs: NO_LABS }, expect: { change: true } },
  ],
});

/* ---------- Plain statements for the document ---------- */
export const STATEMENTS = Object.freeze({
  off: 'Future genetics is off. A subscription cannot switch it on. A coach cannot switch it on.',
  synthetic: 'This sandbox uses made-up examples only. It holds no real genetic data.',
  noModify: 'Nothing here changes a person\'s genes, and nothing here promises to.',
  maternity: 'Pregnancy, postpartum and feeding decisions never depend on DNA.',
  never: 'Never: a diet from genotype alone, a supplement dose, an exercise talent score, or a medicine change.',
  notClinical: 'A passing software test is not clinical review.',
});
