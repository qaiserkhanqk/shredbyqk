// Four questions about a blood sample, asked before its results are read (build 2, item 7; 23 Dec 2026). Pure; no DOM.
// A result means little without knowing how the sample was taken. These rules are safer-by-default: an answer can only
// HOLD a suggestion or ADD a caution. It never adds a suggestion, never removes a doctor line and never changes a number.
// Sources (PubMed records opened or checked in docs/audit/2026-12-22/R2-medicine-labs-genes-skin.md and on 23 Dec 2026):
//   training  heavy weight training raised AST, ALT and CK for at least 7 days in healthy men (PMID 17764474)
//   ill       CRP over 10 mg/L: repeat when well, two samples two weeks apart (CDC/AHA 2003, PMID 12551878);
//             ferritin rises with inflammation (WHO 2020 ferritin guideline; no PubMed record)
//   fasted    a fasting glucose needs a fast [definition]; non-fasting lipids are acceptable (PMID 27122601)
//   biotin    5 to 10 mg a day changed thyroid results on two of three lab machines for 8 hours to 2 days (PMID 32118725);
//             falsely low TSH and falsely high free T4 and T3 (review, PMID 35953126)
//   red cells HbA1c can mislead when haemoglobin or red-cell results are abnormal (PMID 25994072)
// The day counts in the questions (7 days, 2 weeks, 8 hours, 2 days) follow those sources; "2 weeks" for illness and
// "8 hours" for fasting are [J] wording choices and are listed for review in docs/clinical-review/bloods.md.
// Answers are health data: kept on this phone inside S.longevity.drawContext, never uploaded.
// Tests: tests/bloods-context.test.mjs.
import * as B from './bloods.js';
import { readFor } from './bloods-stage.js'; // 23 Dec 2026 (female brief): the life stage at collection can hold an idea too

const J = text => Object.freeze({ basis: 'J', text });
const P = (text, ref) => Object.freeze({ basis: 'P', text, ref });
export const ANSWERS = Object.freeze(['yes', 'no', 'unsure']);
export const QUESTIONS = Object.freeze([
  { id: 'fasted', q: 'Did you fast for 8 hours or more before the sample?', why: 'Food changes sugar and fat results for some hours.', source: J('Eight hours: the usual lab instruction for a fasting sample. Non-fasting fats are acceptable (PMID 27122601).') },
  { id: 'training', q: 'Hard training in the 7 days before?', why: 'Hard training can raise liver and muscle results for a week.', source: P('Heavy weight training raised AST, ALT and CK for at least 7 days in healthy men (PMID 17764474).', 'PMID 17764474') },
  { id: 'ill', q: 'Unwell, or an infection or injury, in the 2 weeks before?', why: 'Being unwell raises inflammation results and can hide low iron.', source: P('CRP over 10 mg/L is repeated when well, two samples two weeks apart (PMID 12551878). Ferritin rises with inflammation (WHO 2020).', 'PMID 12551878') },
  { id: 'biotin', q: 'Biotin in the 2 days before? It is in many hair, skin and nail supplements.', why: 'Biotin can make thyroid tests read wrong on some lab machines.', source: P('Biotin 5 to 10 mg a day changed thyroid results for 8 hours to 2 days on two of three lab machines (PMID 32118725).', 'PMID 32118725') },
]);
const QID = QUESTIONS.map(q => q.id);

/**
 * What an answer does to one test. gate: the question must be answered before ideas for this test are shown.
 * hold(answer): the ideas wait behind this text. caution(answer): a line shown beside the result.
 */
const FX = {
  glucose: { q: 'fasted', gate: true,
    hold: a => (a === 'yes' ? null : a === 'no' ? 'This sample was not fasting, so it cannot be read as a fasting glucose. Repeat it after an 8-hour fast, or ask your doctor about HbA1c.' : 'You are not sure this sample was fasting. Repeat it after an 8-hour fast before changing anything.') },
  // 23 Dec 2026 (female brief, Layer 2): three insulin states. `insulin` is a row that did not say fasting; only her own
  // "yes" settles it. `rinsulin` was printed as not fasting: always a caution. `finsulin` was printed as fasting: none.
  insulin: { q: 'fasted', always: true, caution: a => (a === 'yes' ? null : 'Insulin is read on a fasting sample. This one may not have been.') },
  rinsulin: { q: 'fasted', always: true, caution: () => 'This insulin was not a fasting sample. It cannot be read as a fasting insulin.' },
  tg: { q: 'fasted', gate: true, caution: a => (a === 'no' ? 'Not a fasting sample. That is acceptable for fats, but triglycerides can read higher after a meal.' : null) },
  crp: { q: 'ill', gate: true,
    hold: a => (a === 'yes' ? 'You were unwell near this sample. CRP rises with any infection or injury. Repeat it when you are well before changing anything.' : null),
    caution: a => (a === 'unsure' ? 'CRP rises with any infection or injury. If you were unwell, repeat it when you are well.' : null) },
  ferritin: { q: 'ill', caution: a => (a === 'yes' ? 'You were unwell near this sample. Ferritin rises with illness, so it can look normal when iron is low. Ask your doctor.' : null) },
  alt: { q: 'training', caution: a => (a === 'yes' ? 'You trained hard in the week before. That can raise ALT for 7 days or more. Tell your doctor, and repeat after an easy week.' : null) },
  ast: { q: 'training', caution: a => (a === 'yes' ? 'You trained hard in the week before. That can raise AST for 7 days or more. Tell your doctor, and repeat after an easy week.' : null) },
  ck: { q: 'training', caution: a => (a === 'yes' ? 'You trained hard in the week before. That can raise CK for 7 days or more. Tell your doctor, and repeat after an easy week.' : null) },
  tsh: { q: 'biotin', caution: a => (a === 'yes' ? 'You took biotin near this sample. It can make TSH read falsely low on some lab machines. Tell your doctor, and repeat after 2 days without it.' : null) },
  ft4: { q: 'biotin', caution: a => (a === 'yes' ? 'You took biotin near this sample. It can make free T4 read falsely high on some lab machines. Tell your doctor.' : null) },
  ft3: { q: 'biotin', caution: a => (a === 'yes' ? 'You took biotin near this sample. It can make free T3 read falsely high on some lab machines. Tell your doctor.' : null) },
};
FX.hscrp = FX.crp; // the same rule for both CRP tests
export const MARKER_EFFECTS = Object.freeze(FX);
export const RED_CELL_NOTE = 'Your haemoglobin or red-cell results are outside the lab range. HbA1c can mislead then. Ask your doctor which sugar test to trust.';
const RED_CELL = ['hb', 'mcv', 'mch', 'rdw'];

/** The collection a saved result belongs to: the same key js/bloodreport.js uses. */
export const keyOf = e => (e?.draw ? `d:${e.draw}` : `day:${B.dayKey(e.at)}`);
const clean = a => { const out = {}; for (const id of QID) if (ANSWERS.includes(a?.[id])) out[id] = a[id]; return out; };
/** The saved answers for one collection, or null. */
export function contextOf(S, key) { const c = S?.longevity?.drawContext?.[key]; return c && typeof c === 'object' ? { ...clean(c), ...(c.skipped === true ? { skipped: true } : {}), at: Number.isFinite(c.at) ? c.at : 0 } : null; }
/** All four answered, or the person chose to skip (every unanswered question then counts as "not sure"). */
export const answered = ctx => !!ctx && (ctx.skipped === true || QID.every(id => ANSWERS.includes(ctx[id])));
export const answerOf = (ctx, qid) => (ctx && ANSWERS.includes(ctx[qid]) ? ctx[qid] : ctx?.skipped ? 'unsure' : null);
/** Save answers for one collection. Unknown ids and values are dropped. At most 60 collections are kept. */
export function setContext(S, key, answers = {}, now = Date.now()) {
  if (typeof key !== 'string' || !/^(d|day):[\w.:-]{1,80}$/.test(key)) return false;
  const all = ((S.longevity ||= {}).drawContext ||= {}), next = { ...clean(all[key]), ...clean(answers), ...(answers.skipped === true ? { skipped: true } : {}), at: now };
  all[key] = next;
  const keys = Object.keys(all).sort((a, b) => (all[b].at || 0) - (all[a].at || 0)); for (const k of keys.slice(60)) delete all[k];
  return true;
}
/** Haemoglobin, MCV, MCH or RDW of this collection outside its own lab range. Computed, never asked. */
export function redCellFlag(S, key) {
  return B.usableLog(S?.longevity?.bloods || []).filter(B.validEntry).some(e => keyOf(e) === key && RED_CELL.includes(e.id) && (e.lo != null || e.hi != null) && B.whereIn(e.si, { lo: e.lo ?? null, hi: e.hi ?? null }) !== 'within');
}
/**
 * What the sample's context does to one saved result.
 * @returns {{ gate: boolean, hold: string|null, cautions: string[] }} gate: answer the questions first.
 */
export function effectsFor(S, entry) {
  const key = keyOf(entry), ctx = contextOf(S, key), fx = MARKER_EFFECTS[entry?.id], out = { key, gate: false, hold: null, cautions: [] };
  if (fx) {
    const a = answerOf(ctx, fx.q);
    if (a == null) { out.gate = !!fx.gate; if (fx.always) { const c = fx.caution?.(null); if (c) out.cautions.push(c); } } // `always`: the caution holds before any answer too
    else { out.hold = fx.hold?.(a) || null; const c = fx.caution?.(a); if (c) out.cautions.push(c); }
  }
  if (entry?.id === 'hba1c' && redCellFlag(S, key)) out.cautions.push(RED_CELL_NOTE);
  // The life stage at collection (js/bloods-stage.js): a maternity-era or unknown-stage sample starts no plan change.
  const st = readFor(S, entry); if (!st.drive) { out.hold ||= st.note; out.stage = st.rule; if (!out.cautions.includes(st.note)) out.cautions.push(st.note); }
  return out;
}
export const GATE_TEXT = 'Answer the four questions about this sample first.';
/** The newest collections (at most 3, last 120 days) whose answers are still missing: { key, date }. 120 days is [J]. */
export function pendingContext(S, now = Date.now()) {
  const seen = new Map();
  for (const e of B.usableLog(S?.longevity?.bloods || []).filter(B.validEntry)) { const k = keyOf(e); if (!seen.has(k) || seen.get(k) < e.at) seen.set(k, e.at); }
  return [...seen].filter(([k, at]) => now - at <= 120 * 864e5 && !answered(contextOf(S, k))).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([key, at]) => ({ key, at, date: B.dayKey(at) }));
}
const WORD = { yes: 'yes', no: 'no', unsure: 'not sure' };
/** The answers in plain words, for the report and the doctor summary. [] when nothing was answered. */
export function contextLines(ctx) {
  if (!ctx) return [];
  const label = { fasted: 'Fasted 8 hours or more', training: 'Hard training in the 7 days before', ill: 'Unwell in the 2 weeks before', biotin: 'Biotin in the 2 days before' };
  return QID.filter(id => ANSWERS.includes(ctx[id])).map(id => `${label[id]}: ${WORD[ctx[id]]}`);
}
/** Hold Biological Age for this collection? R2 rule: illness, hard training within 7 days, or red-cell flags. */
export function bioAgeHold(S, key) {
  const ctx = contextOf(S, key);
  if (ctx?.ill === 'yes') return 'You were unwell near this sample. The estimate would read older than you are. Use a sample taken when you are well.';
  if (ctx?.training === 'yes') return 'You trained hard in the week before this sample. That shifts several of the nine results. Use a sample taken after an easy week.';
  return null;
}
