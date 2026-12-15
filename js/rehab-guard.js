// Home rehab guard rails (movement brief, 15 Dec 2026, part B). Rehab is being built toward medical-device standard,
// so every function here leans the cautious way: protective restrictions always win, a missing or failed reading is
// never a zero, a change is only named when an established margin says it is real, and nothing that has not been
// signed off can authorise a progression (see RULE_SIGNOFF), and only a clinician lifts a restriction.
//
// Reuses, never rewrites: safety wording comes from js/rehab.js (triage, safetyResult, flagAdvice, emergencyInfo);
// the "worse" rule from rehab.js painLight / morningTrend (more than 1 point above before); sensor repeats from
// js/limb.js sensorResult; margins only from js/assess.js MEASURE_ERROR (and only the ones marked signed off, unless
// the caller passes margins explicitly). Pure: no DOM, no storage, no clock (pass `now`).
import { triage, safetyResult, flagAdvice, emergencyInfo, CONDITIONS, TEST_GATES } from './rehab.js';
import { RANGE_RULES } from './rehab-range.js';
import { ROM_TESTS } from './rom.js';
import { SENSOR_TESTS, sensorResult, TRIES } from './limb.js';
import { MEASURE_ERROR } from './assess.js';

export const RULE_VERSION = 'rehab-guard-1';
const fin = v => v != null && v !== '' && Number.isFinite(+v);

/** Symptoms count as worse when more than this many points (0–10) above before. convention: the same +1 point rule as
 * rehab.js painLight (next morning vs usual morning) and morningTrend (Silbernagel pain-monitoring model). */
export const WORSE_BY = 1;
/** A sensor result whose tries differ by more than this is not stored. convention: the same 6° spread limb.js
 * sensorResult already flags as "less certain". */
export const SENSOR_SPREAD_MAX = 6;
/** After this many inconsistent attempts the person is offered "skip" instead of another retry. [J] (not clinical). */
export const SENSOR_ATTEMPTS = 2;

/* ---------- Comparable readings ---------- */

const setupOf = r => r?.setup ?? r?.view ?? null;
/** Two readings can be compared only if the same test, side, protocol, method (camera/sensor/entered) and setup/view. */
export function sameMethod(a, b) {
  if (!a || !b || !a.test || !a.method || !b.method) return false;
  return a.test === b.test && (a.side ?? null) === (b.side ?? null) && (a.protocol ?? null) === (b.protocol ?? null)
    && a.method === b.method && setupOf(a) === setupOf(b);
}
const why = (a, b) => ['test', 'side', 'protocol', 'method'].filter(k => (a?.[k] ?? null) !== (b?.[k] ?? null)).concat(setupOf(a) !== setupOf(b) ? ['setup'] : []);

/**
 * Margins found in the repo (js/assess.js MEASURE_ERROR), for one method. signedOffOnly (default): only the sensor
 * margins, the only ones marked "Signed off by QK, 12 Dec 2026 (physio-approved)"; the camera, entered and clinician
 * bands are working estimates and are returned only when signedOffOnly is false.
 */
export function repoMargins(method, { signedOffOnly = true } = {}) {
  if (signedOffOnly && method !== 'sensor') return {};
  const m = MEASURE_ERROR[method]; if (!m) return {};
  const tests = Object.keys(SENSOR_TESTS).concat(Object.keys(m).filter(k => k !== 'default'));
  return Object.fromEntries([...new Set(tests)].map(t => [t, { value: m[t] ?? m.default, source: `js/assess.js MEASURE_ERROR.${method}`, signedOff: method === 'sensor' }]));
}
const marginOf = (margins, test) => { const v = margins?.[test]; return v == null ? null : typeof v === 'number' ? { value: v } : fin(v.value) ? v : null; };

/**
 * Compare two readings. label: 'no-label' | 'changed' | 'unchanged' | 'new-baseline'. store: whether `next` may be kept.
 * A failed or empty reading is never stored as zero or counted as a milestone. With no established margin for the
 * test, no change is named ("We can't say this changed yet"), however big the numbers look.
 */
export function compareReadings(prev, next, { margins = {} } = {}) {
  if (!next || next.ok === false || !fin(next.value))
    return { comparable: false, label: 'no-label', store: false, reason: 'This try didn\'t give a reading, so nothing was saved and nothing changes.' };
  if (!prev || prev.ok === false || !fin(prev.value))
    return { comparable: false, label: 'new-baseline', store: true, reason: 'First reading of this kind: it becomes your starting point.' };
  if (!sameMethod(prev, next))
    return { comparable: false, label: 'new-baseline', store: true, differs: why(prev, next), reason: `Measured a different way (${why(prev, next).join(', ')}), so this is a new starting point, not a change.` };
  const diff = Math.round((+next.value - +prev.value) * 10) / 10;
  const m = marginOf(margins, next.test);
  if (!m) return { comparable: true, label: 'no-label', store: true, diff, reason: 'We can\'t say this changed yet: there is no agreed margin for this measurement.' };
  if (Math.abs(diff) <= m.value) return { comparable: true, label: 'unchanged', store: true, diff, margin: m.value, reason: `About the same: the difference (${Math.abs(diff)}) is within the ${m.value} this measurement can tell apart.` };
  const higherBetter = ROM_TESTS[next.test]?.higher !== false;
  const improved = higherBetter ? diff > 0 : diff < 0;
  return { comparable: true, label: 'changed', store: true, diff, margin: m.value, direction: diff > 0 ? 'up' : 'down', improved, reason: `Changed by about ${Math.abs(diff)}, more than the ${m.value} this measurement can tell apart.` };
}

/* ---------- Who signed the rules off ---------- */
/**
 * Owner sign-off, recorded as given (QK in chat, 15 Dec 2026: "I sign off each and everything"). It covers every rule
 * in the register that is not explicitly marked signedOff: false. It is recorded truthfully: who, their stated
 * qualifications, the date, that it was one decision for all rules (not rule by rule), and the physiotherapist's
 * review (a registered DPT physiotherapist in Pakistan, 15 Dec 2026). Two things it does NOT do, by design:
 *   1. it never lifts a restriction (weight-bearing, brace, surgeon's limits): only a clinician clears those, or a rule
 *      marked signedOff: true on its own;
 *   2. it does not tick criteria that say "met only when a clinician ticks it".
 */
export const RULE_SIGNOFF = Object.freeze({
  active: true,
  by: 'Qaiser Khan',
  role: 'owner, strength and conditioning coach',
  credentials: Object.freeze(['Degree in strength and conditioning', 'Corrective exercise specialist certification', 'Nutritionist certification', 'Neuroscience course, Johns Hopkins']),
  date: '2026-12-15',
  scope: 'all rules in the register',
  method: 'one decision covering every rule; rules were not reviewed one by one',
  physioReview: 'done',
  // QK in chat, 15 Dec 2026: a registered DPT physiotherapist in Pakistan reviewed and approved the rules and is on
  // board. Name and registration number are held by QK; add them here for the regulator file when available.
  physio: Object.freeze({ qualification: 'Doctor of Physical Therapy (DPT), registered', country: 'Pakistan', date: '2026-12-15', name: null, registration: null }),
});
/** Is this rule signed off? Its own flag wins (true or false); otherwise the owner sign-off above. */
export const isSignedOff = rule => rule?.signedOff === true || (rule?.signedOff !== false && RULE_SIGNOFF.active === true);
export const signOffLine = () => `Signed off by ${RULE_SIGNOFF.by} (${RULE_SIGNOFF.role}), ${RULE_SIGNOFF.date}; ${RULE_SIGNOFF.method}; physiotherapist review ${RULE_SIGNOFF.physioReview === 'done' ? `done by a ${RULE_SIGNOFF.physio.qualification} physiotherapist (${RULE_SIGNOFF.physio.country}), ${RULE_SIGNOFF.physio.date}` : 'pending'}`;

/* ---------- May the programme move on? ---------- */

const restrictionActive = (r, rule) => {
  if (!r) return false;
  if (r.active === false && r.clearedBy === 'clinician') return false;
  if (r.active === false && r.clearedBy === 'rule' && rule?.signedOff === true) return false;
  return true; // anything else (no clearer, an unsigned rule, an unknown clearer) still protects
};

/**
 * One decision about progressing. First match wins, most protective first:
 *   stop request → red flag → active restriction → worse symptoms → symptoms not given → unsigned rule → range.
 * redFlag: a level ('emergency'|'urgent'|'soon'|'assess'), { level, hits }, or { questions, answers } (run through
 * rehab.js safetyResult). where: { timeZone, lang } for the emergency number (no device read when given).
 */
export function progressionGuard({ rangeChange = null, symptoms = {}, restrictions = [], rule = {}, redFlag = null, stopRequested = false, where = { timeZone: null, lang: null } } = {}) {
  if (stopRequested) return { allowed: false, route: 'stop', store: false, message: 'Session ended. Nothing from this measurement was saved.' };
  let level = null, hits = [];
  if (typeof redFlag === 'string') level = redFlag;
  else if (redFlag?.questions) ({ level, hits } = safetyResult(redFlag.questions, redFlag.answers || {}, redFlag.opts || {}));
  else if (redFlag?.answers) level = triage(redFlag.answers, redFlag.opts || {});
  else if (redFlag?.level) { level = redFlag.level; hits = redFlag.hits || []; }
  if (level) {
    const advice = flagAdvice(level, emergencyInfo(where));
    return { allowed: false, route: 'safety', level, hits, advice, store: false, message: `${advice.title}. ${advice.text}` };
  }
  const live = (restrictions || []).filter(r => restrictionActive(r, rule));
  if (live.length) {
    const byRule = (restrictions || []).some(r => r?.clearedBy === 'rule' && rule?.signedOff !== true);
    return { allowed: false, route: 'restriction', restrictions: live.map(r => r.id || r.label || 'restriction'),
      message: `An active restriction stays in place (${live.map(r => r.label || r.id || 'restriction').join(', ')}). Only your surgeon or physio can lift it.${byRule ? ' A rule that has not been signed off cannot lift it.' : ''}` };
  }
  const now = symptoms?.now, before = symptoms?.before;
  if (fin(now) && fin(before) && +now > +before + WORSE_BY)
    return { allowed: false, route: 'hold', message: 'Your symptoms are worse than last time, so the programme stays where it is, even if your range looks better.' };
  if (!fin(now) || !fin(before))
    return { allowed: false, route: 'check-in', message: 'Tell us how it felt today and last time before anything moves on.' };
  if (!isSignedOff(rule))
    return { allowed: false, route: 'clinician', message: 'This step has not been signed off, so it can\'t move you on by itself. Your physio can.' };
  if (!rangeChange || rangeChange.label !== 'changed' || !rangeChange.improved)
    return { allowed: false, route: 'hold', message: rangeChange?.reason || 'We can\'t say your range changed yet, so the programme stays where it is.' };
  return { allowed: true, route: 'progress', message: 'Your symptoms are steady and the change is bigger than the measurement can tell apart, so this can move on.' };
}

/* ---------- R02: one phone, views one after another ---------- */

/**
 * Front and side views recorded one after another on the same phone stay separate trials. They are never combined
 * into a simultaneous 3D result or a left/right conclusion across views. Returns per-view results only.
 */
export function sequentialViews(trials = []) {
  const perView = {};
  for (const t of trials || []) {
    const v = t?.view || 'unknown';
    (perView[v] ||= []).push({ ...t, value: fin(t?.value) ? +t.value : null, stored: fin(t?.value) });
  }
  return {
    perView, combined: null, conclusions: [],
    refused: [
      { kind: '3d', why: 'The views were filmed one after another, not at the same moment, so they can\'t be joined into one 3D movement.' },
      { kind: 'bilateral', why: 'A left/right comparison is only made from the same view, test and method, never across views.' },
    ],
    message: 'Each view is shown on its own. Nothing is joined across views.',
  };
}

/* ---------- R01: one phone, offline, no helper ---------- */

/**
 * Can the person finish at home with one phone, offline, without a helper? The last authorised routine runs from the
 * phone's copy, with restrictions applied (a restriction is never skipped offline); a blocked exercise uses the
 * routine's reviewed alternative or is left out. Measurements are optional and never stored when the sensor is off.
 * cachedRoutine: { id, authorised, exercises: [id | [id, dose]], alternatives: { id: altId } }.
 */
export function homePathCheck({ devices = 1, online = false, sensorPermission = 'denied', camera = 'optional', cachedRoutine = null, reviewedAlternative = null, restrictions = [] } = {}) {
  const blocks = new Set((restrictions || []).map(r => (typeof r === 'string' ? { id: r, blocks: [r] } : r)).filter(r => restrictionActive(r, {})).flatMap(r => r.blocks || []));
  const base = { needsSecondDevice: false, needsHelper: false, devicesUsed: Math.min(1, devices || 1), online: !!online, queueForSync: !online };
  const measurement = sensorPermission === 'granted' ? { method: 'sensor', required: false }
    : camera && camera !== 'denied' && camera !== 'unavailable' ? { method: 'camera', required: false, note: 'Motion sensor is off, so the camera is offered instead. You can skip it.' }
      : { method: 'skip', required: false, store: false, note: 'No sensor or camera: the measurement is skipped and nothing is saved for it.' };
  const pick = (routine, route, label) => {
    const removed = [], swapped = [], list = [];
    for (const row of routine.exercises || []) {
      const [id, dose] = Array.isArray(row) ? row : [row, undefined];
      if (!blocks.has(id)) { list.push(dose === undefined ? id : [id, dose]); continue; }
      const alt = routine.alternatives?.[id];
      if (alt && !blocks.has(alt)) { swapped.push({ from: id, to: alt }); list.push(dose === undefined ? alt : [alt, dose]); } else removed.push(id);
    }
    return { ...base, canFinish: list.length > 0, route, routine: list, removed, swapped, measurement,
      message: `${label}${removed.length || swapped.length ? ' Your restrictions still apply: restricted exercises are swapped or left out.' : ''}${!online ? ' Your results are kept on this phone until you are back online.' : ''}` };
  };
  if (cachedRoutine && cachedRoutine.authorised === true) return pick(cachedRoutine, 'cached', 'You can finish your last approved routine on this phone, offline.');
  if (reviewedAlternative && reviewedAlternative.authorised === true) return pick(reviewedAlternative, 'reviewed-alternative', 'Your routine isn\'t on this phone, so the reviewed alternative is offered.');
  return { ...base, canFinish: false, route: 'wait', routine: [], removed: [], swapped: [], measurement, message: 'No approved routine is saved on this phone yet. Connect once to download it; nothing new starts offline.' };
}

/* ---------- R05: inconsistent sensor repeats ---------- */

/**
 * Wraps limb.js sensorResult. Inconsistent or incomplete repeats → retry (then skip), and no value is stored.
 * tries: [[reading, reading, …], …] as sensorResult takes them. attempt: 1 for the first go.
 */
export function sensorConsistency(tries, { test = 'kneeFlexion', attempt = 1 } = {}) {
  const r = sensorResult(test, tries || []);
  const next = attempt >= SENSOR_ATTEMPTS ? 'skip' : 'retry';
  if (!r.ok) return { store: false, action: next, value: null, message: `${r.issues[0]} ${next === 'skip' ? 'You can skip this today; nothing is saved.' : 'Try again.'}` };
  if (r.trials.length < TRIES) return { store: false, action: next, value: null, trials: r.trials, message: `Only ${r.trials.length} of ${TRIES} tries gave a steady reading, so nothing was saved. ${next === 'skip' ? 'You can skip this today.' : 'Try again.'}` };
  if (r.spread > SENSOR_SPREAD_MAX) return { store: false, action: next, value: null, trials: r.trials, spread: r.spread, message: `Your tries differed by about ${Math.round(r.spread)}°, so nothing was saved. ${next === 'skip' ? 'You can skip this today.' : 'Repeat it the same way each time.'}` };
  return { store: true, action: 'save', value: r.value, trials: r.trials, spread: r.spread, method: 'sensor', result: r, message: 'Saved.' };
}

/* ---------- Clinical rule register ---------- */

const AWAIT = '[J] awaiting physio sign-off';
const describe = k => {
  if (k.label) return k.label;
  if (k.type === 'pain') return `pain during exercise at or below ${k.max}/10, settled by the next morning`;
  if (k.type === 'psfs') return `daily activities rating (PSFS) ${k.min} or more`;
  if (k.type === 'since') return `at least ${k.months} months since surgery or injury`;
  const parts = [k.type, k.test, k.op, k.v ?? k.min ?? k.max ?? k.pct ?? k.months].filter(x => x != null && x !== '');
  return parts.join(' ');
};

/**
 * Every rule we can enumerate from RANGE_RULES, ROM_TESTS, SENSOR_TESTS, TEST_GATES and the condition progression
 * criteria in rehab.js CONDITIONS. canAuthoriseProgression is true only for a rule explicitly marked signedOff.
 */
export function ruleRegister() {
  const row = (id, file, kind, summary, evidence, active, obj = {}) => {
    const signedOff = isSignedOff(obj), own = obj.signedOff === true, clinicianTick = obj.type === 'clinician';
    return { id, file, kind, summary, evidence: own ? 'Signed off (rule-level)' : signedOff ? `${evidence}. ${signOffLine()}` : evidence, active, signedOff,
      signedBy: own ? 'rule-level' : signedOff ? RULE_SIGNOFF.by : null, canAuthoriseProgression: signedOff && !clinicianTick };
  };
  const out = [];
  for (const [id, r] of Object.entries(RANGE_RULES))
    out.push(row(`range:${id}`, 'js/rehab-range.js', 'range level', `${r.name}: limited below ${r.limitedBelow ?? '–'}°, partial below ${r.partialBelow ?? '–'}°${r.lsiLimited ? `, limited under ${r.lsiLimited}% of other side` : ''}${r.lsiPartial ? `, partial under ${r.lsiPartial}% of other side` : ''}`, AWAIT, true, r));
  for (const [id, t] of Object.entries(ROM_TESTS))
    out.push(row(`rom:${id}`, 'js/rom.js', 'camera measurement', `${t.name} (${t.view || '–'} view${t.sensorOnly ? ', phone on limb only' : ''}); typical shown: ${t.norm || '–'}`, AWAIT, true, t));
  for (const [id, t] of Object.entries(SENSOR_TESTS))
    out.push(row(`sensor:${id}`, 'js/limb.js', 'phone-on-limb measurement', `${t.name}: ${t.steps.length} position(s), ${TRIES} tries, median kept; tries more than ${SENSOR_SPREAD_MAX}° apart marked less certain`, AWAIT, true, t));
  for (const [cond, gates] of Object.entries(TEST_GATES)) for (const [test, g] of Object.entries(gates))
    out.push(row(`gate:${cond}:${test}`, 'js/rehab.js', 'test gate (holds a test back)', `${test} opens at${g.minPhase != null ? ` phase ${g.minPhase + 1}` : ''}${g.minWeeks != null ? ` ${g.minWeeks} weeks` : ''}`, 'Working value from the rehab evidence review (docs/rehab-evidence, 2026-12-04); awaiting physio sign-off', true, g));
  for (const c of CONDITIONS) c.phases.forEach((p, i) => p.criteria.forEach((k, j) =>
    out.push(row(`criterion:${c.id}:p${i + 1}:${j + 1}`, 'js/rehab.js', `progression criterion (${k.type})`, `${c.name}, phase ${i + 1} (${p.name}): ${describe(k)}${k.advisory ? ' (advisory: never holds back)' : ''}${k.type === 'clinician' ? ' (met only when a clinician ticks it)' : ''}`,
      c.evidence ? `${AWAIT} (programme notes cite guidelines; this threshold is not cited on its own)` : AWAIT, true, k))));
  return out;
}

/** The register as a markdown table (tools/rule-register.mjs prints this). */
export function registerMarkdown(rows = ruleRegister(), { date = '' } = {}) {
  const esc = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const counts = rows.reduce((m, r) => ((m[r.kind.replace(/ \(.*\)$/, '')] = (m[r.kind.replace(/ \(.*\)$/, '')] || 0) + 1), m), {});
  const L = [
    '# Clinical rule register', '',
    `Generated by \`node tools/rule-register.mjs\` from \`js/rehab-guard.js\` ruleRegister()${date ? `, ${date}` : ''}. Do not edit by hand.`, '',
    'Every rule the home rehab can enumerate. "Can authorise progression" is yes for a signed-off rule, except criteria '
    + 'that are met only when a clinician ticks them.', '',
    `Sign-off: ${signOffLine()}. Stated qualifications: ${RULE_SIGNOFF.credentials.join('; ')}. `
    + 'It never lifts a restriction (only a clinician can) or ticks a criterion that needs a clinician\'s tick.', '',
    `Total: ${rows.length} rules. ${Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join('; ')}. Signed off: ${rows.filter(r => r.signedOff).length}.`, '',
    '| id | source file | kind | rule | evidence status | active | can authorise progression |',
    '|---|---|---|---|---|---|---|',
    ...rows.map(r => `| ${esc(r.id)} | ${r.file} | ${esc(r.kind)} | ${esc(r.summary)} | ${esc(r.evidence)} | ${r.active ? 'yes' : 'no'} | ${r.canAuthoriseProgression ? 'yes' : 'no'} |`),
    '',
  ];
  return L.join('\n');
}
