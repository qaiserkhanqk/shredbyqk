// ONE source of life-stage plan restrictions (QK female brief, 23 Dec 2026). Pure and deterministic: no DOM, storage,
// network or clock (pass `now`). The same confirmed inputs always give the same restrictions and the same hash.
// Tests: tests/stage-resolver.test.mjs, tests/female-acceptance.test.mjs. Sign-off sheets: docs/clinical-review/life-stage.md.
//
// Where the inputs come from (nothing else is ever read: not sex, weight, a missed period, symptoms, scans, hormone
// results, device data or DNA):
//   • the "Cycle & life stage" card, with her plan permission (js/lifestage-card.js → source 'health');
//   • Cycle, ONLY with her separate "use for my plan" permission there (js/cycle/ui.js → source 'cycle'); a bare yes/no
//     per stage leaves Cycle, never a date;
//   • the Skin routine's own question (source 'skin');
//   • the older single tick "Pregnant or breastfeeding" (source 'tick'): status unclear, safeguards kept, neutral words.
// js/lifestage.js lifeStage() joins those; this file adds the version, the source and permission of each input, the
// rule behind each restriction, the one-sentence reason, and the decision record.
//
// Order of decisions: urgent help → her care team's own limits → reviewed life-stage rules → goals and preferences.
// Two tiers, as everywhere (docs/audit/2026-12-22/BUILD-BRIEF.md): a rule that only blocks, withholds or adds care acts
// now; a prescriptive rule acts only when a named clinician is recorded in REVIEWED below. The app never fills it.
import { lifeStage, STAGES, keepAfterDelete, removeKept, keptStages } from './lifestage.js';
import { cardOf, cardState, planPermitted, autoOffer, impactReady, isAdult } from './lifestage-card.js';

export const RESOLVER_VERSION = 'stage-resolver-1.0.0';
export { SOURCES, RULES, ruleKey, ruleApproved, ruleLive, register, trace } from './stage-rules.js';
import { ruleKey, ruleLive } from './stage-rules.js';

const hashOf = x => { const s = JSON.stringify(x); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const REASON = Object.freeze({
  pregnant: 'While you are pregnant, your plan leaves out all-out efforts, jumping and moves lying on your back, and sets no calorie cut.',
  unclear: 'Because "pregnant or breastfeeding" is ticked, your plan stays careful and sets no calorie cut.',
  postpartum: 'While you recover after a birth, your plan leaves out running, jumping and heavy sets, and sets no calorie cut.',
  postpartumReady: 'Running and impact are back, as you told the app your care team approved them. Your plan still sets no calorie cut.',
  breastfeeding: 'While you are breastfeeding or pumping, your plan sets no calorie cut and suggests food before supplements.',
  trying: 'While you are trying to conceive, your plan suggests food before supplements and leaves some skin products out.',
  care: 'Your care team has limited your activity, so the app suggests nothing hard. Follow what they told you.',
});

/**
 * Resolve the restrictions. opts: { now (ms, for the age of an approval), cycle: { permission: 'yes'|'no'|null } }.
 * @returns { version, hash, known, privateOnly, generalCheck, minor, stages, pattern, inputs, restrictions, rules, reasons, reason, next }
 */
export function resolve(S = {}, opts = {}) {
  const p = S.profile || {}, c = cardOf(S), now = opts.now ?? 0;
  let ls = { pregnant: false, trying: false, breastfeeding: false, postpartum: false, any: false, unclear: false, from: [] };
  try { ls = lifeStage(S); } catch { /* nothing declared */ }
  const minor = +p.age > 0 && +p.age < 18;
  // Where each yes came from, and under which permission. Never a date.
  const inputs = [];
  for (const k of STAGES) {
    const src = Object.entries(p.lifeStageFrom || {}).filter(([, v]) => v?.[k] === true).map(([s]) => s);
    if (ls[k] && ls.unclear && k === 'pregnant') src.push('tick');
    if (ls[k]) inputs.push({ key: k, sources: [...new Set(src.length ? src : ['profile'])].sort(), permission: src.includes('health') || src.includes('cycle') ? 'plan' : 'own-screen', reliability: ls.unclear && k === 'pregnant' ? 'unclear' : 'self-reported' });
  }
  const st = c?.consent?.plan ? c.stages || {} : {};
  const stages = { pregnant: ls.pregnant && !ls.unclear, trying: ls.trying, breastfeeding: ls.breastfeeding, postpartum: ls.postpartum, perimenopause: !!st.perimenopause, menopause: !!st.menopause, postmenopause: !!st.postmenopause, unclear: !!ls.unclear };
  for (const k of ['perimenopause', 'menopause', 'postmenopause']) if (stages[k]) inputs.push({ key: k, sources: ['health'], permission: 'plan', reliability: 'self-reported' });
  const care = c?.consent?.plan ? c.detail?.care?.restrictions : undefined, boneSaid = c?.consent?.plan && (st.perimenopause || st.menopause) && c.detail?.midlife?.boneLimits === 'yes', careLimit = care === 'yes' || care === 'unsure' || !!boneSaid;
  if (careLimit) inputs.push({ key: 'careRestriction', sources: ['health'], permission: 'plan', reliability: care === 'unsure' ? 'unclear' : 'self-reported' });
  const preg = ls.pregnant; // includes the unclear tick: the safeguards stay on
  const ready = ls.postpartum && !preg ? impactReady(S, now) : { ok: false, why: 'n/a' };
  const ppHold = ls.postpartum && !preg, ppImpact = ppHold && !ready.ok;
  const any = preg || ls.breastfeeding || ls.postpartum || ls.trying;
  const restrictions = {
    urgentFirst: preg || ls.postpartum || ls.breastfeeding,
    careLimit,
    noCalorieCut: preg || ls.breastfeeding || ls.postpartum,
    noWeightCountdown: preg || ls.postpartum || ls.breastfeeding,
    noFastingPrompt: preg || ls.breastfeeding || ls.postpartum,
    noMaxTest: preg || ppHold || careLimit,
    moderateLoad: preg || ppHold,
    noSupine: preg,
    noImpact: preg || ppImpact || careLimit,
    noRun: ppImpact || !!(preg && ls.postpartum) || careLimit, // both said: the birth counts too, until she answers (29 Dec 2026)
    noAddedSets: preg || ppHold || careLimit,
    supplementsFoodOnly: any,
    avoidProducts: preg || ls.trying || ls.breastfeeding,
    noCycleTimedTest: preg || ls.postpartum || ls.breastfeeding,
    pauseCycleForecast: preg,
  };
  const rules = [];
  const add = (on, id) => { if (on && ruleLive(id) && !rules.includes(id)) rules.push(id); };
  add(restrictions.urgentFirst, 'LS-URG-1'); add(careLimit, 'LS-CARE-1'); add(preg, 'LS-PREG-1'); add(ppHold, 'LS-PP-1'); add(ppHold, 'LS-PP-2');
  add(preg || ls.breastfeeding, 'LS-CUT-1'); add(ls.postpartum, 'LS-CUT-2'); add(p.stageCut?.paused === true, 'LS-CUT-3'); add(restrictions.noFastingPrompt, 'LS-FAST-1');
  add(any, 'LS-SUPP-1'); add(restrictions.avoidProducts, 'LS-PROD-1'); add(restrictions.noCycleTimedTest, 'LS-TEST-1'); add(preg, 'LS-CYC-1'); add(ls.unclear, 'LS-UNCLEAR-1'); add(minor, 'LS-MINOR-1');
  const state = cardState(S), cyclePerm = opts.cycle?.permission ?? p.cyclePlan?.permission ?? null;
  const known = inputs.length > 0 || state === 'none' || state === 'answered';
  const privateOnly = !known && (state === 'declined' || cyclePerm === 'no');
  // Not knowing is not clearance: someone the card is offered to who has not answered gets one general question
  // before an all-out test (js/lifestage-card-ui.js). It asks nothing about her; she just says go or skip.
  const generalCheck = !known && !minor && autoOffer(p);
  add(privateOnly || generalCheck, 'LS-PRIV-1');
  const reasons = [];
  if (careLimit) reasons.push(REASON.care);
  if (ls.unclear) reasons.push(REASON.unclear); else if (preg) reasons.push(REASON.pregnant);
  if (ppHold) reasons.push(ready.ok ? REASON.postpartumReady : REASON.postpartum);
  if (ls.breastfeeding && !preg && !ls.postpartum) reasons.push(REASON.breastfeeding);
  if (ls.trying && !preg && !ls.postpartum && !ls.breastfeeding) reasons.push(REASON.trying);
  const core = { v: RESOLVER_VERSION, stages, pattern: c?.consent?.plan ? c.pattern || null : null, restrictions, rules: rules.map(ruleKey), inputs: inputs.map(i => [i.key, i.sources, i.reliability]), ready: ready.why, minor };
  return { version: RESOLVER_VERSION, hash: hashOf(core), known, privateOnly, generalCheck, minor, adult: isAdult(p), stages, pattern: core.pattern, inputs, restrictions, rules, ready,
    reasons, reason: reasons[0] || null,
    next: careLimit ? 'when your care team changes their advice' : preg ? 'when you tell the app your pregnancy has ended or your care team changes their advice' : ppHold ? (ready.ok ? 'at any new pain, leaking or heaviness' : 'when your care team approves running or impact and you pass the readiness check') : any ? 'when you change your answers' : null };
}

/* ---------- The decision record: small, on the phone, no dates of hers, no free text ---------- */
const KEEP = 30;
/**
 * Writes a record when the resolved restrictions changed (same inputs → same hash → nothing written).
 * @returns the new record, or null when nothing changed.
 */
export function record(S, now, opts = {}) {
  const p = S?.profile; if (!p) return null;
  const r = resolve(S, { ...opts, now }), log = (p.stageDecisions ||= []), last = log.at(-1);
  if (last?.hash === r.hash) return null;
  if (!last && !r.inputs.length && !Object.values(r.restrictions).some(Boolean)) return null; // nothing declared and nothing ever recorded: no record to keep
  const before = last?.blocked || [], blocked = Object.entries(r.restrictions).filter(([, v]) => v).map(([k]) => k);
  const rec = { at: now, v: r.version, hash: r.hash, inputs: r.inputs.map(i => ({ key: i.key, sources: i.sources, permission: i.permission, reliability: i.reliability })), rules: r.rules.map(ruleKey),
    blocked, added: blocked.filter(k => !before.includes(k)), lifted: before.filter(k => !blocked.includes(k)), reason: r.reason, next: r.next };
  log.push(rec); if (log.length > KEEP) log.splice(0, log.length - KEEP);
  return rec;
}
/** Deleting her answers deletes the records made from them too (nothing is kept to enforce a restriction). */
export function eraseRecords(S) { if (S?.profile?.stageDecisions) { delete S.profile.stageDecisions; return true; } return false; }

/** "Delete all cycle data" (QK, 1 Jan 2027). drop: "Delete it too". The records made from her answers go either way and start
 *  again from what is left, so a backup made afterwards holds no copy. An urgent hold is its own record and stays. */
export function cycleDeleted(S, { drop = false, now = Date.now() } = {}) {
  if (!S?.profile) return []; keepAfterDelete(S, now); if (drop) removeKept(S, now);
  delete S.profile.cyclePlan; eraseRecords(S); record(S, now); return keptStages(S.profile);
}

/* ---------- The general safety question, when the app knows nothing ---------- */
// 27 Dec 2026: the question was turned round. It used to ask for a reason to hold back, with OK meaning "no, carry on",
// so tapping OK for "yes" started the test. Now OK = yes = go, and Cancel (or closing the box) always skips.
export const GENERAL_CHECK = Object.freeze({
  q: 'Is it fine for you to go all-out today?',
  hint: 'Skip it if you are pregnant, gave birth recently, or a doctor told you to hold back. You do not have to say which.',
  yes: 'Yes, start the test', no: 'No, skip it',
});
