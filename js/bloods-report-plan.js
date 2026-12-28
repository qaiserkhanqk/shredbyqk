// "Your plan from this report" (build brief 23 Dec 2026, Longevity item 1). Pure; no DOM.
// One joined-up view of the newest blood results: for every result outside its lab's range, the four levers
// (food, training, movement, recovery and sleep) with the suggestion, why, its source and its review status, the doctor
// line, and what to re-test and when. Declared conditions and medicines are taken into account (js/bloods-guards.js).
//
// What this view never does:
//  - It never changes the plan. Suggestions join the plan only through js/bloodsplan.js, when the member agrees and the
//    one switch (js/bloods-switch.js) allows it. Before 27 Dec 2026: only for a rule whose
//    record in js/bloods-rules.js REVIEWED names a clinician. That register is empty and is never filled from code.
//  - It never names a condition, and never suggests a medicine or a dose.
//  - A result with no lab range printed gets no suggestion (the typical range is information only).
// Sources: [P] = a paper or guideline whose PubMed record was checked in the 22 Dec 2026 research report
// (docs/audit/2026-12-22/R2-medicine-labs-genes-skin.md); [J] = coaching judgement that a clinician must review.
// The full table a clinician signs is docs/clinical-review/bloods.md. Tested by tests/bloods-report-plan.test.mjs.
import * as B from './bloods.js';
import * as BP from './bloodsplan.js';
import { RULES, RULE, RULE_REVIEW, ruleApproved, RETEST_WEEKS, HOLD_DAYS } from './bloods-rules.js';
import { BLOOD_PLAN_SWITCH, isOn, switchAllows } from './bloods-switch.js'; // the one on/off switch (27 Dec 2026)
import { healthFlagsOf, CONDITIONS } from './health-profile.js';
import { LEVER_OF, guardsFor, guardFlags } from './bloods-guards.js';
import { effectsFor, pendingContext, GATE_TEXT, QUESTIONS as CONTEXT_QUESTIONS } from './bloods-context.js';

export const LEVERS = Object.freeze([
  { id: 'food', label: 'Food' }, { id: 'training', label: 'Training' },
  { id: 'movement', label: 'Movement' }, { id: 'recovery', label: 'Recovery and sleep' },
]);
/** The one plain line the member reads about review (task item 1). */
export const REVIEW_LINE = 'These suggestions join your plan once a clinician has reviewed the rules. Until then they are ideas to discuss with your doctor or dietitian.';
/** The same line while blood results may change the plan (js/bloods-switch.js). */
export const CHOICE_LINE = 'You choose what joins your plan, and you can undo it.';
export const NOT_DIAGNOSIS = 'Patterns to plan around. Not a diagnosis.';

const P = (text, ref) => Object.freeze({ basis: 'P', text, ref });
const J = text => Object.freeze({ basis: 'J', text, ref: null });
/** Why each action is suggested, and what stands behind it. basis 'J' = judgement awaiting review. */
export const ACTION_INFO = Object.freeze({
  ironFoods: { why: 'Food is the everyday source of iron. Vitamin C with the meal helps; tea or coffee with the meal gets in the way.', source: J('Food choice and amounts: coaching judgement. The cause of a low result is for a doctor to find (BSG 2021, PMID 34497146).') },
  oilyFish: { why: 'Oily fish is the main food source of omega-3 fats.', source: J('Twice a week: coaching judgement. Eating pattern and heart health: PREDIMED trial (PMID 29897866), a Spanish study.') },
  lessFried: { why: 'Fried food and ghee add a lot of saturated fat and calories.', source: J('Coaching judgement. Lipid goals depend on your overall risk, which a doctor works out (ACC/AHA 2026, doi:10.1016/j.jacc.2025.11.016).') },
  fibreFoods: { why: 'Oats, daal and beans carry soluble fibre.', source: P('Soluble fibre lowers LDL a little: about 0.13 mmol/L from three bowls of oatmeal a day (meta-analysis, PMID 9925120).', 'PMID 9925120') },
  lessSugar: { why: 'Sweet drinks and sweets raise blood sugar quickly.', source: P('A lifestyle programme of food change, activity and weight loss cut new diabetes cases by 58% over about 3 years in adults at risk (PMID 11832527). The food list is coaching judgement.', 'PMID 11832527') },
  vitDFoods: { why: 'A few foods carry some vitamin D.', source: J('Coaching judgement. Guidelines set no vitamin D target for healthy adults (Endocrine Society 2024, PMID 38828931).') },
  b12Foods: { why: 'B12 comes from animal foods and fortified foods.', source: P('Low intake from food is a named reason for low B12 (Stabler 2013, PMID 23301732). The food list is coaching judgement.', 'PMID 23301732') },
  lighterDay: { why: 'Low haemoglobin can make hard sessions feel harder.', source: J('Coaching judgement.') },
  deloadCheck: { why: 'Hard training can raise this marker for a few days.', source: J('Coaching judgement. CRP is read on two samples two weeks apart (CDC/AHA 2003, PMID 12551878).') },
  easyCardio: { why: 'Regular activity helps the body handle sugar and fats.', source: P('Structured exercise lowered HbA1c by about 0.67 points in adults with type 2 diabetes (meta-analysis, PMID 21540423). Two easy sessions is coaching judgement.', 'PMID 21540423') },
  walkAfterMeals: { why: 'Moving after a meal uses some of the sugar from it.', source: J('Ten minutes after meals: coaching judgement.') },
  daylight: { why: 'Skin makes vitamin D in sunlight.', source: J('Coaching judgement. Mind the heat and your skin.') },
  sleepUp: { why: 'Short sleep and raised CRP are often seen together.', source: J('Coaching judgement.') },
  watchFatigue: { why: 'Unusual tiredness or breathlessness with a low result is a reason to see a doctor sooner.', source: J('Safety line, coaching judgement.') },
});

/**
 * Where one idea has different evidence for different results (checked on PubMed, 27 Dec 2026). Falls back to ACTION_INFO.
 */
export const PAIR_SOURCES = Object.freeze({
  'hba1c:fibreFoods': P('More fibre lowered HbA1c by about 0.2 points in 33 trials of adults with prediabetes or diabetes (meta-analysis, PMID 32142510). The food list is coaching judgement.', 'PMID 32142510'),
  'glucose:fibreFoods': P('More fibre lowered fasting glucose by about 0.6 mmol/L in 34 trials of adults with prediabetes or diabetes (meta-analysis, PMID 32142510). The food list is coaching judgement.', 'PMID 32142510'),
  'tg:oilyFish': P('Oily fish lowered triglycerides a little in 14 trials: 0.11 mmol/L (meta-analysis, PMID 28992469). Twice a week is coaching judgement.', 'PMID 28992469'),
  'hdl:oilyFish': P('Oily fish raised HDL a little in 14 trials: 0.06 mmol/L (meta-analysis, PMID 28992469). Twice a week is coaching judgement.', 'PMID 28992469'),
  'omega3:oilyFish': P('People who ate more fish had a higher omega-3 index (two surveys, PMID 30773210). A link, not proof.', 'PMID 30773210'),
  'ldl:lessFried': P('Swapping saturated fat for unsaturated fat improved blood fats in 60 trials (meta-analysis, PMID 12716665). The food list is coaching judgement.', 'PMID 12716665'),
  'ldl:easyCardio': P('Regular activity helps cholesterol levels (review of 13 studies, PMID 24174305). Two easy sessions is coaching judgement.', 'PMID 24174305'),
  'tg:easyCardio': P('Regular activity helps blood fats (review of 13 studies, PMID 24174305). Two easy sessions is coaching judgement.', 'PMID 24174305'),
  'tg:lessSugar': P('More carbohydrate in place of fat raised triglycerides in 60 trials (meta-analysis, PMID 12716665). The food list is coaching judgement.', 'PMID 12716665'),
});
/**
 * Sources for the numbers each rule uses. `range` is the app's stored fallback (information only: no suggestion is made
 * without the lab's own printed range), `preferred` the narrower band the app describes, `urgent` the "see a doctor"
 * line, `retest` the weeks. Every [J] is on the review list in docs/clinical-review/bloods.md.
 */
export const MARKER_SOURCES = Object.freeze({
  ferritin: { range: J('Typical 30–300 men, 15–150 women µg/L. Cut-offs differ between WHO, gut and sports sources (WHO 2020 ferritin guideline; BSG 2021, PMID 34497146). Private review only; no suggestion.'), preferred: null, urgent: null, retest: null },
  hb: { range: J('Typical 130–170 men, 120–150 women g/L.'), preferred: J('Within 10 g/L of the lab range\'s low end.'), urgent: J('Under 100 g/L (rule); under 70 g/L "today" (js/bloods.js).'), retest: J('8 weeks.') },
  vitd: { range: J('50–250 nmol/L. The 2011 and 2024 Endocrine Society guidelines disagree; the 2024 one sets no target for healthy adults (PMID 38828931; 2011: PMID 21646368).'), preferred: J('75–150 nmol/L.'), urgent: J('Over 375 nmol/L "today" (js/bloods.js).'), retest: J('12 weeks.') },
  b12: { range: J('Typical 148–664 pmol/L. NICE NG239 says to use the local lab\'s own thresholds (seen in search only).'), preferred: J('221 pmol/L and above.'), urgent: null, retest: J('12 weeks.') },
  hba1c: { range: P('Up to 6.4%: the range doctors call prediabetes is 5.7–6.4% (ADA Standards of Care 2026, PMID 41358893; table read from a summary).', 'PMID 41358893'), preferred: P('Up to 5.6% (below the ADA 5.7% line, PMID 41358893).', 'PMID 41358893'), urgent: J('Over 9%.'), retest: J('12 weeks.'), note: 'HbA1c can mislead when haemoglobin or red-cell results are out of range (PMID 25994072).' },
  glucose: { range: P('Fasting 3.9–6.9 mmol/L: the range doctors call prediabetes is 5.6–6.9 mmol/L, 100–125 mg/dL (ADA 2026, PMID 41358893).', 'PMID 41358893'), preferred: P('3.9–5.5 mmol/L (below the ADA 100 mg/dL line).', 'PMID 41358893'), urgent: J('Over 11 mmol/L (rule); under 2.8 or over 22 mmol/L "today" (js/bloods.js).'), retest: J('10 weeks.') },
  ldl: { range: J('Typical up to 3.4 mmol/L. Guideline goals depend on risk tier, not one number (ACC/AHA 2026, doi:10.1016/j.jacc.2025.11.016).'), preferred: J('Up to 3.0 mmol/L.'), urgent: J('4.9 mmol/L and above: "book a doctor soon" (js/bloods.js).'), retest: J('12 weeks.') },
  hdl: { range: P('From 1.0 mmol/L men, 1.3 mmol/L women (harmonised metabolic syndrome statement, Alberti 2009, PMID 19805654).', 'PMID 19805654'), preferred: J('From 1.2 men, 1.5 women mmol/L.'), urgent: null, retest: J('12 weeks.') },
  tg: { range: P('Up to 1.7 mmol/L, 150 mg/dL (Alberti 2009, PMID 19805654). A non-fasting sample is acceptable (PMID 27122601).', 'PMID 19805654'), preferred: J('Up to 1.5 mmol/L.'), urgent: J('Over 5.6 mmol/L (rule); over 10 mmol/L "today" (js/bloods.js).'), retest: J('12 weeks.') },
  crp: { range: P('hs-CRP up to 3 mg/L; bands under 1, 1 to 3, over 3 mg/L on two samples two weeks apart (CDC/AHA 2003, PMID 12551878). Standard CRP up to 5 mg/L is judgement.', 'PMID 12551878'), preferred: P('hs-CRP under 1 mg/L (PMID 12551878).', 'PMID 12551878'), urgent: J('Over 10 mg/L: likely infection or injury; repeat and see a doctor.'), retest: J('8 weeks.') },
  omega3: { range: J('Index 4% and above.'), preferred: J('8% and above.'), urgent: null, retest: J('12 weeks.') },
  tsh: { range: J('Typical 0.4–4.0 mIU/L. TSH is the first thyroid test; decisions are for a clinician (ATA 2014, PMID 25266247).'), preferred: null, urgent: J('Under 0.1 or over 10 mIU/L.'), retest: J('10 weeks.') },
  alt: { range: J('Typical up to 40 U/L. A mildly raised result is repeated and read in context (ACG 2017, PMID 27995906; BSG 2018, PMID 29122851). Heavy weight training can raise it for 7 days (PMID 17764474).'), preferred: null, urgent: J('Over 3 times the range\'s top.'), retest: J('10 weeks.') },
  ast: { range: J('Typical up to 40 U/L. Same sources as ALT.'), preferred: null, urgent: J('Over 3 times the range\'s top.'), retest: J('10 weeks.') },
  creat: { range: J('Typical 60–110 men, 45–90 women µmol/L. Kidney function is estimated from creatinine without a race term (CKD-EPI 2021, PMID 34554658).'), preferred: null, urgent: null, retest: J('10 weeks.') },
  egfr: { range: P('60 and above; long-term kidney disease needs a low result for over 3 months (KDIGO 2024, PMID 38490803).', 'PMID 38490803'), preferred: null, urgent: J('Under 30 (rule); under 15 "today" (js/bloods.js).'), retest: J('10 weeks.') },
  testo: { range: J('Typical 8.6–29 nmol/L men. Never graded from one result: low testosterone needs symptoms plus repeated low morning levels (Endocrine Society 2018, PMID 29562364).'), preferred: null, urgent: null, retest: J('10 weeks.') },
});
/** "Go today" lines in js/bloods.js for markers with no plan rule. All [J]: a doctor must write and sign this list. */
export const URGENT_OTHER = Object.freeze({
  rglucose: J('Under 2.8 or over 22 mmol/L.'), plt: J('Platelets under 20 ×10⁹/L.'), na: J('Sodium under 120 or over 160 mmol/L.'),
  k: J('Potassium under 2.5 or over 6.5 mmol/L.'), ca: J('Calcium under 1.6 or over 3.5 mmol/L.'),
});
export const TREND_SOURCE = J('"Steady" means within 5% for every marker. Real within-person variation differs by marker (EFLM database, PMID 29222339); a per-marker table is still to build.');

const DAY = 864e5, WEEK = 7 * DAY;
const fmtDay = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const sexOf = S => S?.profile?.sex || (S?.profile?.gender === 'man' ? 'male' : S?.profile?.gender === 'woman' ? 'female' : null);
const reviewOf = (id, table = RULE_REVIEW) => { const r = table[id] || {}; return r.status === 'approved' ? { approved: true, text: `Reviewed by ${r.by} on ${r.on}` } : { approved: false, text: 'Waiting for clinical review' }; };

/**
 * The plan from the newest results.
 * @returns { items, waiting, hold, reviewLine, declared: [label], answered: bool, reportAt, empty }
 *   items: [{ rule, name, result, kind: 'urgent'|'doctor'|'plan', side, levers: { food: [...], training, movement,
 *            recovery }, doctor: [text], retest: { at, date, weeks, due }, review, cautions: [text], sources }]
 *   lever entry: { id, text, why, source, basis, status: 'plan'|'note'|'ask', ask: text|null }
 */
export function reportPlan(S, now = Date.now(), { review: table = RULE_REVIEW, sw = BLOOD_PLAN_SWITCH } = {}) {
  if (!table || typeof table !== 'object' || !Object.isFrozen(table)) table = RULE_REVIEW; // only a frozen table from js/bloods-rules.js is read
  const viaSwitch = isOn(sw) && table === RULE_REVIEW; // the live path; a test's own review table is read on its own
  const log = B.validLog(S?.longevity?.bloods || []), sex = sexOf(S), flags = guardFlags(S), w = S?.bloodPlan || null;
  const items = [], waiting = [];
  let reportAt = 0;
  for (const rule of RULES) {
    if (rule.privateReview) continue; // ferritin: private review only, never a suggestion here
    const { last: e, prev } = BP.latestFor(rule, log); if (!e || !B.marker(e.id)) continue;
    if (rule.men && sex !== 'male') continue;
    reportAt = Math.max(reportAt, e.at);
    const name = rule.markers.length > 1 ? B.marker(e.id).name : rule.name;
    const b = BP.band(rule, e, sex), stale = now - e.at > BP.STALE_DAYS * DAY;
    const what = BP.actionsFor(rule, b, sex);
    if (b.band === 'none') { if (b.needsLabRange) waiting.push({ rule: rule.id, name, reason: 'range', text: `${name}: add the range printed on your report.` }); continue; }
    if (stale && what.kind !== 'urgent') { waiting.push({ rule: rule.id, name, reason: 'old', text: `${name}: over a year old. A new test comes first.` }); continue; }
    if (!['urgent', 'doctor', 'plan'].includes(what.kind)) continue;
    const review = viaSwitch ? { approved: false, text: '' } : reviewOf(rule.id, table), fx = effectsFor(S, e), levers = { food: [], training: [], movement: [], recovery: [] }, doctor = [], cautions = [];
    for (const a of what.actions) {
      if (a.area === 'nudge') { if (!doctor.includes(a.text)) doctor.push(a.text); continue; }
      const lever = LEVER_OF[a.id]; if (!lever || (viaSwitch && !switchAllows(rule.id, a.id, sw))) continue; // ideas left off are not shown
      const info = { why: '', source: J('Coaching judgement.'), ...ACTION_INFO[a.id], ...(PAIR_SOURCES[`${rule.id}:${a.id}`] ? { source: PAIR_SOURCES[`${rule.id}:${a.id}`] } : {}) };
      const saved = w?.changes?.[`${rule.id}:${a.id}`];
      // The sample's own context comes first (js/bloods-context.js): unanswered questions, then an answer that holds.
      const gs = guardsFor(flags, rule.id, a.id), hold = (fx.gate ? { text: GATE_TEXT } : fx.hold ? { text: fx.hold } : null) || gs.find(g => g.hold) || (viaSwitch && saved?.wait ? { text: BP.WAITS[saved.wait] } : null);
      for (const g of gs) if (!cautions.includes(g.text)) cautions.push(g.text);
      levers[lever].push({ id: a.id, text: a.text, why: info.why, source: info.source.text, basis: info.source.basis,
        status: hold ? 'ask' : saved && !saved.pending && !saved.coachRemoved && (viaSwitch ? BP.applied(w).includes(saved) : review.approved) ? 'plan' : 'note', ask: hold ? hold.text : null });
    }
    for (const c of fx.cautions) if (!cautions.includes(c)) cautions.push(c);
    if (what.kind === 'urgent') doctor.unshift('Please see your doctor soon about this result. No increase in training until you have.');
    else if (what.kind === 'doctor') doctor.unshift('Please see your doctor about this result. The app suggests no change for it.');
    else if (!doctor.length) doctor.push('Worth showing your doctor at your next visit.');
    if (what.kind !== 'plan') for (const g of guardsFor(flags, rule.id, null).filter(g => !g.hold)) if (!cautions.includes(g.text) && g.id === 'g-meds') cautions.push(g.text);
    const weeks = rule.retestWeeks || RETEST_WEEKS, at = Math.max(e.at + weeks * WEEK, now + 2 * WEEK), due = e.at + weeks * WEEK <= now;
    const src = MARKER_SOURCES[rule.id] || {};
    items.push({ rule: rule.id, name, kind: what.kind, contextKey: fx.key, needsContext: fx.gate, side: b.side, band: b.band, result: BP.whyText(rule, e, b.range, prev), sampleAt: e.at, levers, doctor, cautions, review,
      retest: { weeks, at, date: fmtDay(at), due, text: `Re-test ${name} ${due ? 'now' : `around ${fmtDay(at)}`} (${weeks} weeks after the sample).` },
      sources: { range: src.range || null, urgent: src.urgent || null, note: src.note || null } });
  }
  const rank = { urgent: 0, doctor: 1, plan: 2 };
  items.sort((a, b) => rank[a.kind] - rank[b.kind] || a.name.localeCompare(b.name));
  const said = healthFlagsOf(S); // what she declared herself: the life stage is shown by its own card, not listed here
  const declared = CONDITIONS.filter(c => said.has(c.id)).map(c => c.label);
  const answered = said.size > 0 || S?.food?.supp?.confirmedNone === true;
  return { items, waiting, hold: BP.holdActive(w, now), holdDays: HOLD_DAYS, reviewLine: viaSwitch ? CHOICE_LINE : REVIEW_LINE, allReviewed: items.length > 0 && items.filter(i => i.kind === 'plan').every(i => i.review.approved),
    context: pendingContext(S, now), contextQuestions: CONTEXT_QUESTIONS,
    declared, answered, reportAt: reportAt || null, reportDate: reportAt ? fmtDay(reportAt) : null, empty: !items.length && !waiting.length };
}
/** How many suggestions sit under each lever, for the one-line summary. */
export const leverCounts = plan => Object.fromEntries(LEVERS.map(l => [l.id, new Set(plan.items.flatMap(i => i.levers[l.id].map(x => x.id))).size]));

/** Every rule as a clinician reads it (docs/clinical-review/bloods.md is generated from this; the test keeps them equal). */
export function reviewRows() {
  const rows = [];
  for (const rule of RULES) {
    if (rule.privateReview) { rows.push({ id: rule.id, marker: rule.name, band: 'any', side: '-', wording: ['Private review only. No suggestion is made from ferritin.'], change: 'None', source: MARKER_SOURCES[rule.id]?.range?.text || '', status: RULE_REVIEW[rule.id].status }); continue; }
    for (const side of ['low', 'high']) {
      if ((rule.doctorOnly || []).includes(side) || !rule[side]) { rows.push({ id: `${rule.id}.${side}.doctor`, marker: rule.name, band: 'outside the lab range', side, wording: ['Please see your doctor about this result.'], change: 'None (doctor only)', source: MARKER_SOURCES[rule.id]?.range?.text || '', status: RULE_REVIEW[rule.id].status }); continue; }
      const acts = rule[side].out || [];
      rows.push({ id: `${rule.id}.${side}.out`, marker: rule.name, band: 'outside the lab range', side, wording: acts.map(a => a.text),
        change: acts.filter(a => a.area !== 'nudge').map(a => `${LEVER_OF[a.id]}: ${a.id}${a.perWeek > 1 ? ` ×${a.perWeek}/week` : ''}`).join('; '),
        source: acts.filter(a => a.area !== 'nudge').map(a => `${a.id}: ${(PAIR_SOURCES[`${rule.id}:${a.id}`] || ACTION_INFO[a.id]?.source)?.text || '[J]'}`).join(' | '), status: RULE_REVIEW[rule.id].status });
    }
  }
  return rows;
}
export { RULE, ruleApproved };
