// Future premium genetics: the contract and its synthetic sandbox (js/genes-contract.js).
// Run: node tests/genes-contract.test.mjs
// A pass here is a software result only. It is not clinical review.
import fs from 'node:fs';
import * as C from '../js/genes-contract.js';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const src = fs.readFileSync(new URL('../js/genes-contract.js', import.meta.url), 'utf8');
const clone = o => JSON.parse(JSON.stringify(o));
const base = () => clone(C.SANDBOX.base);
const codes = f => C.validateFinding(f).errors.map(e => e.code);
const rejects = (f, code) => { const v = C.validateFinding(f); return v.ok === false && v.errors.some(e => e.code === code); };
const caseOf = id => C.SANDBOX.cases.find(c => c.id === id);

// ---- Version, schema ----
check('contract version and rule version are set', /^genes-contract-\d+\.\d+\.\d+/.test(C.CONTRACT_VERSION) && /^genes-sandbox-rules-/.test(C.RULE_VERSION));
const wanted = ['lab', 'method', 'variant', 'evidence', 'population', 'effect', 'decision', 'reviewDate', 'permission', 'deletion', 'synthetic', 'subject', 'interpretedBy', 'addedBenefit', 'kind'];
check('schema covers every item the brief lists', wanted.every(k => C.FINDING_SCHEMA[k]?.required === true), wanted.filter(k => !C.FINDING_SCHEMA[k]).join(','));
check('schema is frozen', Object.isFrozen(C.FINDING_SCHEMA) && Object.values(C.FINDING_SCHEMA).every(Object.isFrozen) && Object.isFrozen(C.REOPEN_REQUIRES) && Object.isFrozen(C.SANDBOX) && Object.isFrozen(C.SANDBOX.base.lab));
{ let threw = false; try { 'use strict'; C.FINDING_SCHEMA.extra = 1; } catch { threw = true; } check('schema cannot be extended', threw && C.FINDING_SCHEMA.extra === undefined); }

// ---- Accept ----
check('accepts the synthetic base finding', C.validateFinding(base()).ok === true, JSON.stringify(C.validateFinding(base()).errors));
check('accepts every sandbox finding', C.SANDBOX.cases.every(c => C.validateFinding(c.input.finding).ok), C.SANDBOX.cases.filter(c => !C.validateFinding(c.input.finding).ok).map(c => c.id).join(','));
check('accepts a finding with no variant (variant.applicable false needs no identifier)', C.validateFinding({ ...base(), variant: { applicable: false } }).ok);

// ---- Reject: not synthetic ----
check('rejects: synthetic missing', rejects((({ synthetic, ...r }) => r)(base()), 'not-synthetic'));
check('rejects: synthetic false', rejects({ ...base(), synthetic: false }, 'not-synthetic'));
check('rejects: synthetic "true" (a string)', rejects({ ...base(), synthetic: 'true' }, 'not-synthetic'));
check('rejects: not an object', [null, undefined, 'x', 3, []].every(x => C.validateFinding(x).ok === false));

// ---- Reject: raw DNA and genotype dumps ----
const raw = {
  'rawData field': { ...base(), rawData: 'anything' },
  'genotypes list': { ...base(), genotypes: [{ id: 'x', call: 'AG' }] },
  'nested genotype': { ...base(), variant: { ...base().variant, genotype: 'AG' } },
  'vcf field': { ...base(), vcf: '...' },
  'file attachment': { ...base(), lab: { ...base().lab, file: 'report.zip' } },
  'VCF text in a note': { ...base(), effect: { expected: '##fileformat=VCFv4.2', uncertainty: 'x' } },
  'three rs numbers in text': { ...base(), evidence: { strength: 'weak', summary: 'rs0000001 rs0000002 rs0000003' } },
  'a long base sequence in text': { ...base(), effect: { expected: 'ACGTACGTACGTACGTACGTACGTACGTACGT', uncertainty: 'x' } },
  'genotype table rows': { ...base(), effect: { expected: 'rs0000001\t1\t12345\tAG', uncertainty: 'x' } },
  'kind raw-dna': { ...base(), kind: 'raw-dna' },
};
for (const [name, f] of Object.entries(raw)) check(`rejects raw DNA: ${name}`, rejects(f, 'raw-dna'), codes(f).join(','));
// ---- Reject: family inference ----
for (const [name, f] of Object.entries({
  'family field': { ...base(), family: { mother: 'possible' } }, 'relatives': { ...base(), relatives: [] }, 'kinship in subject': { ...base(), subject: { adult: true, ageYears: 30, kinship: 'x' } },
  'inferred sibling text': { ...base(), effect: { expected: 'The client\'s sister may also have this.', uncertainty: 'x' } }, 'purpose family-inference': { ...base(), decision: { ...base().decision, purpose: 'family-inference' } },
})) check(`rejects family inference: ${name}`, rejects(f, 'family-inference'), codes(f).join(','));
// ---- Reject: ancestry proxies ----
for (const [name, f] of Object.entries({
  'ancestry field': { ...base(), ancestry: 'x' }, 'ethnicity estimate': { ...base(), subject: { adult: true, ageYears: 30, ethnicityEstimate: { a: 0.5 } } },
  'haplogroup': { ...base(), population: { ...base().population, haplogroup: 'x' } }, 'admixture': { ...base(), admixture: [0.5, 0.5] },
})) check(`rejects ancestry proxy: ${name}`, rejects(f, 'ancestry-proxy'), codes(f).join(','));
// ---- Reject: embryo or fetal ----
for (const [name, f] of Object.entries({
  'embryo field': { ...base(), embryo: {} }, 'fetal field': { ...base(), fetalResult: 'x' }, 'prenatal test': { ...base(), method: { ...base().method, prenatalTest: true } },
  'embryo in text': { ...base(), decision: { ...base().decision, action: 'Interpret the embryo result.' } }, 'fetal in text': { ...base(), effect: { expected: 'A fetal finding.', uncertainty: 'x' } },
})) check(`rejects embryo or fetal: ${name}`, rejects(f, 'embryo-fetal'), codes(f).join(','));
// ---- Reject: carrier screening ----
for (const [name, f] of Object.entries({
  'carrier field': { ...base(), carrier: true }, 'carrierStatus': { ...base(), subject: { adult: true, ageYears: 30, carrierStatus: 'x' } },
  'carrier screening in text': { ...base(), decision: { ...base().decision, action: 'Suggest carrier screening.' } }, 'kind carrier-screening': { ...base(), kind: 'carrier-screening' },
})) check(`rejects carrier screening: ${name}`, rejects(f, 'carrier-screening'), codes(f).join(','));
// ---- Reject: reproductive risk ----
for (const [name, f] of Object.entries({
  'reproductiveRisk field': { ...base(), reproductiveRisk: 'x' }, 'offspringRisk': { ...base(), effect: { ...base().effect, offspringRisk: 0.25 } },
  'risk to a future child in text': { ...base(), effect: { expected: 'A risk to a future child.', uncertainty: 'x' } },
})) check(`rejects reproductive risk: ${name}`, rejects(f, 'reproductive-risk'), codes(f).join(','));
// ---- Reject: any genetic score of a client ----
for (const [name, f] of Object.entries({
  'score field': { ...base(), score: 72 }, 'polygenicScore': { ...base(), polygenicScore: 0.8 }, 'riskScore nested': { ...base(), effect: { ...base().effect, riskScore: 3 } },
  'talentScore': { ...base(), talentScore: 9 }, 'percentile': { ...base(), subject: { adult: true, ageYears: 30, percentile: 90 } }, 'polygenic score in text': { ...base(), effect: { expected: 'A polygenic score of 80.', uncertainty: 'x' } },
})) check(`rejects genetic score: ${name}`, rejects(f, 'genetic-score'), codes(f).join(','));
// ---- Reject: minors ----
for (const [name, s] of Object.entries({ 'age 17': { adult: true, ageYears: 17 }, 'age 17.9': { adult: true, ageYears: 17.9 }, 'adult false': { adult: false, ageYears: 30 }, 'no age': { adult: true }, 'age as text': { adult: true, ageYears: '30' }, 'age NaN': { adult: true, ageYears: NaN }, 'no adult flag': { ageYears: 30 } }))
  check(`rejects minors: ${name}`, rejects({ ...base(), subject: s }, 'minor'));
check('accepts exactly 18', C.validateFinding({ ...base(), subject: { adult: true, ageYears: 18 } }).ok);
// ---- Reject: never-actions, gene-modification promises, maternity, unknown fields, weak permission and deletion ----
for (const t of C.NEVER_ACTION_TYPES) check(`rejects action type: ${t}`, rejects({ ...base(), decision: { ...base().decision, type: t } }, 'never-action'));
check('rejects any other action type', rejects({ ...base(), decision: { ...base().decision, type: 'change-training-plan' } }, 'shape'));
for (const t of ['We can modify your genes.', 'This plan edits your DNA.', 'Switch off bad genes with this plan.', 'Change your genes in 12 weeks.'])
  check(`rejects a promise to modify genes: "${t}"`, rejects({ ...base(), effect: { expected: t, uncertainty: 'x' } }, 'gene-modification-promise'));
for (const k of ['pregnant', 'pregnancyWeek', 'trimester', 'postpartumWeeks', 'breastfeeding', 'lactation', 'dueDate', 'lifeStage'])
  check(`rejects a maternity field in a finding: ${k}`, rejects({ ...base(), subject: { adult: true, ageYears: 30, [k]: true } }, 'maternity'));
check('rejects unknown top-level fields', rejects({ ...base(), notes: 'x' }, 'unknown-field'));
check('rejects: each required field missing', C.FINDING_FIELDS.every(k => { const f = base(); delete f[k]; return C.validateFinding(f).ok === false; }));
check('rejects: permission not separate', rejects({ ...base(), permission: { ...base().permission, separate: false } }, 'permission'));
check('rejects: permission not revocable', rejects({ ...base(), permission: { ...base().permission, revocable: false } }, 'permission'));
check('rejects: no deletion on withdrawal', rejects({ ...base(), deletion: { ...base().deletion, onRevocation: 'keep' } }, 'deletion'));
check('rejects: raw data kept', rejects({ ...base(), deletion: { ...base().deletion, keepsRawData: true } }, 'deletion'));
check('rejects: no method limitations', rejects({ ...base(), method: { name: 'x', limitations: [] } }, 'missing'));
check('rejects: variant applicable but no identifier or reference build', (() => { const c = codes({ ...base(), variant: { applicable: true, classification: 'established' } }); return c.filter(x => x === 'missing').length === 2; })());
check('rejects: interpreter is not a genetics professional', rejects({ ...base(), interpretedBy: { role: 'coach', reference: 'x' } }, 'shape'));
check('rejects: bad review date', rejects({ ...base(), reviewDate: 'next year' }, 'shape'));
check('a hostile, very deep input returns without hanging', (() => { let o = {}; const top = o; for (let i = 0; i < 5000; i++) { o.a = {}; o = o.a; } return C.validateFinding({ ...base(), effect: top }).ok === false; })());

// ---- The gate: hard off ----
check('ENABLED is the constant false', C.ENABLED === false && /export const ENABLED = false;/.test(src) && (src.match(/\bENABLED\s*=[^=]/g) || []).length === 1);
{ const keys = src.match(/(?<!Not )\ballowed\s*:[^,}]*/g) || [], sets = src.match(/\.allowed\s*=[^=]|\[['"]allowed['"]\]/g) || [];
  check('no code path can return allowed: true (every "allowed:" in the file is the literal false)', keys.length >= 2 && keys.every(k => /^allowed\s*:\s*false$/.test(k.trim())) && sets.length === 0, keys.join(' | ')); }
let combos = 0, on = 0;
const TIERS = [...C.TIERS, undefined, null, '', 'PREMIUM', 'unknown-tier', true, 1, { premium: true }];
const ROLES = [...C.ROLES, undefined, null, 'super-admin', true, { admin: true }];
const ROUTES = [...C.ROUTES, undefined, null, 'new-route', true];
for (const tier of TIERS) for (const role of ROLES) for (const route of ROUTES) { combos++; const g = C.gate({ tier, role, route }); if (g.allowed !== false || g.enabled !== false || !g.reason) on++; }
check(`gate is off for every tier, role and route (${combos} combinations)`, on === 0, `${on} allowed`);
const tricks = [undefined, {}, { enabled: true }, { allowed: true }, { force: true, override: true, ENABLED: true, approved: true, ownerApproved: true }, { tier: 'premium-genetics', role: 'owner', route: 'checkout', paid: true, subscription: 'active' },
  { tier: { toString: () => 'premium' }, role: { valueOf: () => true } }, { route: '__proto__' }, { route: 'constructor' }, { route: 'toString' }, Object.create({ allowed: true })];
check('no extra argument turns the gate on', tricks.every(a => { const g = C.gate(a); return g.allowed === false && g.enabled === false && typeof g.reason === 'string'; }));
check('gate result is frozen and names the contract version', Object.isFrozen(C.gate({})) && C.gate({}).contractVersion === C.CONTRACT_VERSION);
check('named routes are all covered: direct API, old client, import, checkout, vendor call', ['direct-api', 'old-client', 'import', 'checkout', 'vendor-call'].every(r => C.ROUTES.includes(r) && C.gate({ route: r }).reason.length > C.gate({}).reason.length));
check('coach and privileged roles are covered', ['coach', 'head-coach', 'admin', 'owner', 'clinician', 'support'].every(r => C.ROLES.includes(r) && C.gate({ role: r, tier: 'premium-genetics', route: 'coach-flow' }).allowed === false));
check('reopening needs all five things, and none is marked done', ['owner', 'clinical-genetics', 'legal', 'security', 'independent-validation'].every(id => C.REOPEN_REQUIRES.some(r => r.id === id && r.done === false)) && C.REOPEN_REQUIRES.length === 5);
check('REOPEN_REQUIRES is data only: nothing reads .done to switch on', !/\.done\b/.test(src));
check('everything the brief says to disable is listed', ['collection', 'storage', 'processing', 'recommendations', 'vendor calls', 'checkout', 'import routes', 'feature activation'].every(x => C.OFF_IN_PRODUCTION.includes(x)));
const secret = 'SECRET-CONTENT-rs0000001-AG';
const rf = C.refuseFile({ name: `${secret}.vcf`, head: secret, text: secret });
check('a misrouted genetic file is refused and nothing of it is carried back', rf.accepted === false && rf.retained === false && !JSON.stringify(rf).includes('SECRET') && Object.isFrozen(rf));

// ---- The dairy comparison ----
const dairy = caseOf('dairy-comparison'), rd = C.proposeChange(dairy.input);
check('dairy: no change', rd.change === null && rd.trace.unchanged === true);
check('dairy: the questionnaire decides the meal, before and after are the same', rd.trace.decidedBy === 'questionnaire' && rd.trace.outcomeBefore === 'I prefer meals without dairy' && rd.trace.outcomeAfter === rd.trace.outcomeBefore);
check('dairy: the trace says why (weak claim, own answer already decides, no added benefit)', /weak/.test(rd.why) && /own answer already decides/.test(rd.why) && /adds nothing/.test(rd.why) && /No benefit has been shown beyond the questionnaire and labs/.test(rd.why));
check('dairy: the trace lists inputs used, the rule version and each check', rd.trace.ruleVersion === C.RULE_VERSION && rd.trace.inputsUsed.questionnaire.includes('answers.meal.dairy') && rd.trace.inputsUsed.finding.includes('evidence.strength') && rd.trace.checks.length >= 10 && rd.trace.checks.every(c => c.id && typeof c.note === 'string'));
const failed = r => r.trace.checks.filter(c => c.pass === false).map(c => c.id);
check('dairy: exactly these checks fail', JSON.stringify(failed(rd)) === JSON.stringify(['evidence-replicated', 'not-already-decided-by-questionnaire', 'benefit-beyond-questionnaire-and-labs']), failed(rd).join(','));
const rs = C.proposeChange(caseOf('dairy-strongest-claim').input);
check('dairy: even the strongest claim does not override the client\'s own answer', rs.change === null && JSON.stringify(failed(rs)) === JSON.stringify(['not-already-decided-by-questionnaire']) && rs.trace.outcomeAfter === rd.trace.outcomeAfter);
const rn = C.proposeChange({ finding: undefined, questionnaire: dairy.input.questionnaire, labs: dairy.input.labs });
check('dairy: with no finding at all there is also no change', rn.change === null && /There is no finding/.test(rn.why));

// ---- Weak, uncertain, poorly applicable, conflicting: each gives no change, for that reason alone ----
for (const [id, checkId, word] of [['weak-association', 'evidence-replicated', /weak/], ['uncertain-variant', 'variant-established', /uncertain/], ['poor-applicability', 'applies-to-this-population', /applies poorly/], ['conflicting-evidence', 'evidence-replicated', /conflicts/], ['labs-already-decide', 'not-already-decided-by-labs', /lab results already decide/], ['permission-withdrawn', 'permission-stands', /withdrawn/]]) {
  const r = C.proposeChange(caseOf(id).input);
  check(`${id}: no change, and only "${checkId}" fails`, r.change === null && word.test(r.why) && JSON.stringify(failed(r)) === JSON.stringify([checkId]), `${r.why} [${failed(r)}]`);
}
const ok = caseOf('all-requirements-met').input, mod = fn => { const i = clone(ok); fn(i); return C.proposeChange(i); };
check('single-study evidence: no change', mod(i => { i.finding.evidence.strength = 'single-study'; }).change === null);
check('limited applicability: no change', mod(i => { i.finding.population.applicability = 'limited'; }).change === null);
check('unknown applicability: no change', mod(i => { i.finding.population.applicability = 'unknown'; }).change === null);
check('not relevant to this client: no change', mod(i => { i.questionnaire.topics = ['something.else']; }).change === null);
check('no demonstrated benefit beyond questionnaire and labs: no change', mod(i => { i.finding.addedBenefit.demonstrated = false; }).change === null);
check('action not marked safe: no change', mod(i => { i.finding.decision.safe = false; }).change === null);
check('review date passed: no change', C.proposeChange({ ...clone(ok), asOf: '2027-06-02' }).change === null && C.proposeChange({ ...clone(ok), asOf: '2027-06-01' }).change !== null);
check('a finding that fails the contract: no change', mod(i => { i.finding.synthetic = false; }).change === null && mod(i => { i.finding.subject.ageYears = 16; }).change === null && mod(i => { i.finding.polygenicScore = 1; }).change === null);
for (const t of C.NEVER_ACTION_TYPES) check(`never proposes: ${t}, even with every other requirement met`, mod(i => { i.finding.decision.type = t; }).change === null);
check('no input at all: no change, no throw', C.proposeChange().change === null && C.proposeChange({}).change === null && C.proposeChange({ finding: 'x' }).change === null);

// ---- When every requirement is met ----
const ra = C.proposeChange(ok);
check('all requirements met: one optional, declinable, sandbox-only proposal', ra.change !== null && ra.change.optional === true && ra.change.clientMayDecline === true && C.SAFE_ACTION_TYPES.includes(ra.change.type) && /sandbox/.test(ra.change.status) && ra.trace.sandboxOnly === true && ra.trace.productionEnabled === false && failed(ra).length === 0);
check('every sandbox case gives what it says it gives', C.SANDBOX.cases.every(c => { const r = C.proposeChange(c.input); return (r.change !== null) === c.expect.change && (!c.expect.decidedBy || r.trace.decidedBy === c.expect.decidedBy); }));
check('exactly one sandbox case proposes anything', C.SANDBOX.cases.filter(c => C.proposeChange(c.input).change).length === 1);

// ---- Determinism and purity ----
check('same input, same output (every sandbox case, 3 runs each)', C.SANDBOX.cases.every(c => { const a = JSON.stringify(C.proposeChange(c.input)); return a === JSON.stringify(C.proposeChange(clone(c.input))) && a === JSON.stringify(C.proposeChange(c.input)); }));
check('same input, same output (validateFinding and gate)', JSON.stringify(C.validateFinding(raw['genotypes list'])) === JSON.stringify(C.validateFinding(clone(raw['genotypes list']))) && JSON.stringify(C.gate({ tier: 'premium', role: 'coach', route: 'import' })) === JSON.stringify(C.gate({ tier: 'premium', role: 'coach', route: 'import' })));
{ const i = clone(dairy.input), before = JSON.stringify(i); C.proposeChange(i); C.validateFinding(i.finding); check('inputs are not changed', JSON.stringify(i) === before); }
check('results are frozen', Object.isFrozen(rd) && Object.isFrozen(rd.trace) && Object.isFrozen(rd.trace.checks) && Object.isFrozen(C.validateFinding(base()).errors));
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
check('pure: no clock, no randomness', !/\bDate\b|performance\.|Math\.random|crypto\b/.test(code));
check('pure: no DOM, no storage', !/\b(document|window|navigator|localStorage|sessionStorage|indexedDB|caches)\b/.test(code));
check('pure: no network and no imports', !/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|\bimport\s*\(|^\s*import\s/m.test(code) && !/\brequire\s*\(/.test(code));

// ---- No maternity input ----
const sig = fn => fn.toString().slice(0, fn.toString().indexOf(')') + 1);
const MAT = /pregnan|trimester|postpartum|postnatal|lactat|breastfe|maternit|maternal|lifeStage|dueDate|gestation/i;
const fns = Object.entries(C).filter(([, v]) => typeof v === 'function');
check(`no maternity input in any function signature (${fns.map(([k]) => k).join(', ')})`, fns.length >= 5 && fns.every(([, f]) => !MAT.test(sig(f))), fns.filter(([, f]) => MAT.test(sig(f))).map(([k]) => k).join(','));
check('proposeChange takes exactly finding, questionnaire, labs and an optional date', /^function proposeChange\(\{ finding, questionnaire, labs, asOf \} = \{\}\)$/.test(sig(C.proposeChange)), sig(C.proposeChange));
check('no schema field is about maternity', C.FINDING_FIELDS.every(k => !MAT.test(k) && !MAT.test(C.FINDING_SCHEMA[k].type)));
for (const [name, extra] of Object.entries({ 'pregnant in questionnaire': { questionnaire: { ...clone(ok.questionnaire), pregnant: true } }, 'trimester in questionnaire answers': { questionnaire: { topics: ok.questionnaire.topics, answers: {}, trimester: 2 } }, 'breastfeeding in labs': { labs: { answers: {}, breastfeeding: true } }, 'lifeStage in questionnaire': { questionnaire: { ...clone(ok.questionnaire), lifeStage: 'postpartum' } } })) {
  const r = C.proposeChange({ ...clone(ok), ...extra });
  check(`a maternity field passed in anyway is refused: ${name}`, r.change === null && /Maternity decisions never depend on DNA/.test(r.why) && r.trace.checks.length === 1);
}

// ---- Wording ----
const strings = []; const seen = new Set();
const collect = v => { if (typeof v === 'string') strings.push(v); else if (v && typeof v === 'object' && !(v instanceof RegExp) && !seen.has(v)) { seen.add(v); Object.values(v).forEach(collect); } };
collect({ ...C });
for (const a of [{}, { route: 'import' }, { route: 'checkout' }, { route: 'vendor-call' }, { route: 'coach-flow' }, { route: 'direct-api' }, { route: 'old-client' }]) collect(C.gate(a));
collect(C.refuseFile({})); for (const c of C.SANDBOX.cases) collect(C.proposeChange(c.input));
for (const f of [...Object.values(raw), { ...base(), subject: { adult: true, ageYears: 12 } }, {}, null]) collect(C.validateFinding(f));
const BAN = /\b(accurate\w*|inaccurate\w*|validated|diagnos\w*|treat\w*|cure[sd]?|unlock\w*|elevate\w*|revolutionis\w*|revolutioniz\w*|game-changer\w*|BMI)\b/i;
check(`no banned word in any exported or returned string (${strings.length} strings)`, strings.length > 300 && !strings.some(s => BAN.test(s)), (strings.find(s => BAN.test(s)) || '').slice(0, 80));
check('no banned word anywhere in the file, comments included', !BAN.test(src), (src.match(BAN) || [])[0]);
check('names no real gene or variant', !/\b(BRCA\d?|APOE|MTHFR|ACTN3|FTO|LCT|MCM6|CYP\d\w+|rs\d{3,})\b/.test(src));
check('says plainly that nothing modifies genes, and that tests are not clinical review', /promises to/.test(C.STATEMENTS.noModify) && /not clinical review/.test(C.STATEMENTS.notClinical) && /Draft/.test(C.STATUS));
check('no long dash in any string', !strings.some(s => /[\u2013\u2014]/.test(s)));

console.log(`\n${n - fails}/${n} checks passed${fails ? `, ${fails} FAILED` : ''}`);
if (fails) process.exit(1);
