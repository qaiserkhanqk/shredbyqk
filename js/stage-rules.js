// The life-stage rule register (QK female brief, 23 Dec 2026): every rule with its version, tier, source and review
// state, and the per-department trace used by tests and the report. Reviewer text (English, with sources), not member
// text. js/stage-resolver.js reads ruleLive() from here and re-exports the rest. Pure.
// Sign-off sheets: docs/clinical-review/life-stage.md. The app NEVER fills REVIEWED.
export const SOURCES = Object.freeze({
  acog804: 'ACOG Committee Opinion 804 (2020), physical activity in pregnancy and postpartum, PMID 32217980',
  nice201: 'NICE NG201 (2021) Antenatal care, https://www.nice.org.uk/guidance/ng201/',
  nice194: 'NICE NG194 (2021) Postnatal care, https://www.nice.org.uk/guidance/ng194/chapter/recommendations',
  who2022: 'WHO (2022) recommendations on maternal and newborn care for a positive postnatal experience, ISBN 9789240045989',
  bjsm2025: 'Canadian guideline for physical activity throughout the first year post partum, Br J Sports Med 2025, bjsports-2025-109785',
  hearHer: 'CDC Hear Her: urgent maternal warning signs, https://www.cdc.gov/hearher/maternal-warning-signs/index.html',
  nice23: 'NICE NG23 Menopause: identification and management',
  niceCg192: 'NICE CG192 Antenatal and postnatal mental health',
});
// tier 'safer': acts now (only blocks, withholds or adds care). tier 'prescriptive': preview only until signed.
// evidence: 'guideline' (the cited body states it; the reviewer confirms the section), or 'J' (owner judgement).
export const RULES = Object.freeze([
  { id: 'LS-URG-1', v: 1, tier: 'safer', evidence: 'guideline', source: `${SOURCES.hearHer}; ${SOURCES.niceCg192}`, rule: 'Urgent warning signs come first on every screen, during pregnancy and for a year after a birth. "Something feels wrong" opens them at once and stops coaching prompts for the day.' },
  { id: 'LS-CARE-1', v: 1, tier: 'safer', evidence: 'J', source: SOURCES.acog804, rule: 'She says her doctor or midwife has limited her activity (or she is not sure): no hard or loaded suggestion from the app; it points back to her care team.' },
  { id: 'LS-PREG-1', v: 1, tier: 'safer', evidence: 'guideline', source: SOURCES.acog804, rule: 'Pregnant: js/train-guard.js pregnancy.safer (no lying-flat, jumping, contact or fall-risk items, no Olympic lifts, no maximal tests, no sets under 8 reps, no added sets).' },
  { id: 'LS-PP-1', v: 2, tier: 'safer', evidence: 'J', source: `${SOURCES.acog804}; ${SOURCES.bjsm2025}`, rule: 'Recovering after a birth: no jumping, running, sprinting or maximal tests, no sets under 8 reps, no added sets. A general exercise clearance does NOT lift this (v2, 23 Dec 2026).' },
  { id: 'LS-PP-2', v: 1, tier: 'safer', evidence: 'J', source: SOURCES.bjsm2025, rule: 'Running and impact come back only with her statement that her doctor, midwife or physio approved them for THIS recovery, plus a readiness check with no symptom ticked. New pain or "something feels wrong" closes it again. Never opened automatically at six weeks.' },
  { id: 'LS-CUT-1', v: 1, tier: 'safer', evidence: 'guideline', source: SOURCES.nice201, rule: 'Pregnant or breastfeeding: the app sets no calorie cut (js/nutrition.js deficitHeld).' },
  { id: 'LS-CUT-2', v: 1, tier: 'safer', evidence: 'J', source: SOURCES.nice194, rule: 'Recovering after a birth: the app sets no calorie cut and shows no weight-loss countdown.' },
  { id: 'LS-CUT-3', v: 1, tier: 'safer', evidence: 'J', source: 'owner judgement', rule: 'A cut paused by a life stage never restarts by itself when the stage ends; she restarts it.' },
  { id: 'LS-FAST-1', v: 1, tier: 'safer', evidence: 'J', source: 'owner judgement; the app neither prescribes fasting nor says it is safe', rule: 'Pregnant, breastfeeding, recovering after a birth or status unclear: no fasting challenge or fasting prompt is started by the app. Her own Ramadan choice is supported without advice either way.' },
  { id: 'LS-SUPP-1', v: 1, tier: 'safer', evidence: 'J', source: 'owner decision 23 Dec 2026', rule: 'Any of the four stages: food-first only, no supplement dose (js/supplements.js).' },
  { id: 'LS-PROD-1', v: 1, tier: 'safer', evidence: 'J', source: 'js/lifestage.js (13 Dec 2026 review)', rule: 'Pregnant, trying or breastfeeding: retinoids and the pregnancy product conflicts are left out of skin and hair routines.' },
  { id: 'LS-TEST-1', v: 1, tier: 'safer', evidence: 'J', source: 'brief, Layer 2', rule: 'Pregnant, recovering, breastfeeding or unclear: no progesterone or cycle-timed test is suggested, and no cycle-phase reading of a hormone result.' },
  { id: 'LS-CYC-1', v: 1, tier: 'safer', evidence: 'J', source: 'js/cycle/status.js', rule: 'Pregnant: period forecasts, ovulation estimates and cycle-day prompts are paused in Cycle. After a birth they stay paused until periods are back and logged.' },
  { id: 'LS-UNCLEAR-1', v: 1, tier: 'safer', evidence: 'J', source: 'brief, "legacy combined flag"', rule: 'The older single tick "Pregnant or breastfeeding": every safeguard of both stays on, the words stay neutral, and the card is offered to clear it up.' },
  { id: 'LS-MINOR-1', v: 1, tier: 'safer', evidence: 'J', source: 'existing under-18 policy', rule: 'Under 18: the card and the adult maternity paths are not offered; the existing under-18 safeguards apply and a doctor or midwife leads.' },
  { id: 'LS-PRIV-1', v: 1, tier: 'safer', evidence: 'J', source: 'brief, "Consent and the connection to Cycle"', rule: 'No plan permission: nothing leaves the card or Cycle, not even a derived flag. Not knowing is never read as cleared: the general safety question is asked before an all-out test.' },
  // ---- prescriptive: written for the clinician, shown in previews only (js/stage-plan.js), never in the live plan ----
  { id: 'LS-PRE-WEEK', v: 1, tier: 'prescriptive', evidence: 'guideline', source: `${SOURCES.acog804}; ${SOURCES.nice201}`, rule: 'Prenatal week by trimester: moderate activity spread over the week with strength work, tailored for nausea, fatigue, heat and equipment.' },
  { id: 'LS-POST-GRADE', v: 1, tier: 'prescriptive', evidence: 'guideline', source: `${SOURCES.bjsm2025}; ${SOURCES.nice194}`, rule: 'Postnatal graded return: daily function and gentle recovery, then strength, then impact, then sport; each step gated on function, symptoms and response after activity.' },
  { id: 'LS-LACT-1', v: 1, tier: 'prescriptive', evidence: 'J', source: SOURCES.who2022, rule: 'Lactation support: meal convenience, drink within reach, rest and timing around feeds and work; no restriction, no supplement.' },
  { id: 'LS-MENS-1', v: 1, tier: 'prescriptive', evidence: 'J', source: 'brief, menstrual health path', rule: 'Menstrual health: symptom-responsive training, food and recovery options from her own reports; never from a predicted phase.' },
  { id: 'LS-MID-1', v: 1, tier: 'prescriptive', evidence: 'guideline', source: SOURCES.nice23, rule: 'Perimenopause and after menopause: strength, movement, sleep and recovery options around her symptoms and any bone or joint limits; no hormone therapy advice, no automatic calorie cut.' },
  { id: 'LS-PRECON-1', v: 1, tier: 'prescriptive', evidence: 'J', source: SOURCES.nice201, rule: 'Preconception: optional preparation and a prompt to talk to a clinician about medicines, nutrition and conditions; ordinary goals kept where safe.' },
]);
// Named review. Empty by default; the app never fills it. An entry needs a real person: { by, reg, on } for that exact
// rule id AND version, e.g. 'LS-PRE-WEEK@1'.
const REVIEWED = Object.freeze({});
const R = Object.fromEntries(RULES.map(r => [r.id, r]));
export const ruleKey = id => `${id}@${R[id]?.v}`;
export const ruleApproved = id => !!(REVIEWED[ruleKey(id)]?.by && REVIEWED[ruleKey(id)]?.on);
/** A rule acts in the live plan when it is safer-tier, or prescriptive and signed for this version. */
export const ruleLive = id => R[id]?.tier === 'safer' || ruleApproved(id);
export const register = () => RULES.map(r => ({ id: r.id, version: r.v, key: ruleKey(r.id), tier: r.tier, rule: r.rule, source: r.source, evidence: r.evidence, status: r.tier === 'safer' ? 'acting (safer by default)' : ruleApproved(r.id) ? 'approved' : 'not-reviewed (preview only)' }));


/* ---------- What each department does with it (developer trace, tests and the report) ---------- */
const DEPTS = Object.freeze([
  ['Nutrition', r => (r.noCalorieCut ? 'no calorie cut; maintenance targets' : null), ['noCalorieCut', 'noWeightCountdown']],
  ['Fasting and Ramadan', r => (r.noFastingPrompt ? 'no fasting challenge or prompt started by the app' : null), ['noFastingPrompt']],
  ['Training', r => (r.careLimit ? 'nothing hard suggested; care team leads' : r.noSupine ? 'lying-flat, jumping and fall-risk moves swapped; 8 reps or more; no added sets' : r.moderateLoad ? 'jumping, running and heavy sets left out; no added sets' : r.noImpact ? 'impact left out' : null), ['careLimit', 'noSupine', 'moderateLoad', 'noImpact', 'noRun', 'noAddedSets']],
  ['Performance Lab', r => (r.noMaxTest ? 'all-out tests off' : null), ['noMaxTest']],
  ['Rehab', r => (r.noRun || r.noImpact ? 'running and impact steps wait' : null), ['noRun', 'noImpact']],
  ['Cycle', r => (r.pauseCycleForecast ? 'forecasts, ovulation estimates and cycle-day prompts paused' : null), ['pauseCycleForecast']],
  ['Bloods', r => (r.noCycleTimedTest ? 'no progesterone or cycle-timed test suggested' : null), ['noCycleTimedTest']],
  ['Supplements', r => (r.supplementsFoodOnly ? 'food first; no supplement dose' : null), ['supplementsFoodOnly']],
  ['Skin and Hair', r => (r.avoidProducts ? 'retinoids and pregnancy product conflicts left out' : null), ['avoidProducts']],
  ['Home', r => (r.urgentFirst ? 'urgent warning signs one tap away; one action and one easier option' : null), ['urgentFirst']],
  ['Sleep', () => null, []], ['Mental health', () => null, []],
  ['Coach chat', r => (r.urgentFirst || r.noCalorieCut || r.noMaxTest ? 'answers from the same restrictions; never a diagnosis' : null), ['urgentFirst', 'noCalorieCut', 'noMaxTest']],
]);
/** For every department: what changed between two resolved states, what stayed the same, and why. */
export function trace(before, after) {
  return DEPTS.map(([dept, say, keys]) => {
    const was = say(before?.restrictions || {}), now = say(after.restrictions), changed = was !== now || keys.some(k => !!before?.restrictions?.[k] !== !!after.restrictions[k]);
    return { dept, changed, now: now || 'no change: your usual plan', was: was || 'your usual plan', why: changed ? (after.reason || 'your answers changed') : 'nothing in your answers affects this' };
  });
}

