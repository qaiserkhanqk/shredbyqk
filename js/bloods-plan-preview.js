// PREVIEW ONLY. Not part of the live plan. (Female brief, 23 Dec 2026, "Personalise one coordinated plan".)
// This file shows, on synthetic clients, how blood results that suggest overlapping changes would be combined into ONE
// feasible change that fits the person. It exists so the idea can be tested and reviewed. It is deliberately isolated:
//   - No live module imports it (tests/bloods2-preview.test.mjs fails if any file in js/ does).
//   - It writes nothing: no state, no storage, no plan. It returns a plain object.
//   - Every rule it reads from js/bloods-rules.js is unreviewed (the REVIEWED register is empty), and every choice made
//     here is coaching judgement [J]. Nothing in it is clinically reviewed, and a passing test does not make it so.
//   - Its sentences are reviewer-facing drafts, not app text. They have no Urdu and are not shown to members.
// What it must never do, and the tests check: prescribe iron or any supplement, raise training load when a blood count
// is abnormal, add steps for someone whose walking is restricted, stack several tasks for one goal, act on a
// reproductive hormone that has no cycle context, or bring back a change the person declined.
import * as B from './bloods.js';
import { RULES } from './bloods-rules.js';
import { band, actionsFor, latestFor } from './bloodsplan.js';
import { readFor } from './bloods-stage.js';

export const PREVIEW_ONLY = true;
export const PREVIEW_LABEL = 'Preview for review. Not in anyone\'s plan.';
const COUNT = ['hb', 'wbc', 'plt', 'rbc', 'hct', 'mcv', 'neut', 'lymph'];
const FIBRE_FOODS = [['daal', 'daal'], ['chana', 'chana'], ['oats', 'oats'], ['rajma', 'rajma']];
const MOVE = ['walkAfterMeals', 'easyCardio'];
const outside = e => (e.lo != null || e.hi != null) && B.whereIn(e.si, { lo: e.lo ?? null, hi: e.hi ?? null }) !== 'within';
const resultOf = e => ({ id: e.id, value: e.value ?? e.si, unit: e.unit, date: B.dayKey(e.at) });

/** How one action would be said for THIS person, or null when it does not fit them. [J] */
function fit(actionId, c) {
  if (actionId === 'lessSugar') {
    if (c.avoidsSweetDrinks) return null; // already done: a different option is needed
    if (c.sweetChai) return { text: 'Chai with half the sugar, or one cup fewer a day', constraint: 'Buys lunch and has no time to cook: a change to a drink needs no cooking.' };
    return { text: 'Water in place of one sweet drink a day', constraint: 'One swap, no cooking.' };
  }
  if (actionId === 'fibreFoods') {
    const liked = FIBRE_FOODS.filter(([k]) => (c.likes || []).includes(k)).map(([, w]) => w), pick = liked[0] || 'daal';
    if (c.buysLunch) return { text: `Order ${pick} as the side with the lunch you already buy`, constraint: 'Buys lunch: a side that most places sell.' };
    return { text: `Add ${pick} to one meal you already eat`, constraint: `${c.diet === 'vegetarian' || c.diet === 'vegan' ? 'Vegetarian meals: ' : ''}a food they already like${liked.length ? '' : ' (no preference given: daal is the default)'}.` };
  }
  if (MOVE.includes(actionId)) return c.walkingRestricted ? null : { text: actionId === 'walkAfterMeals' ? 'A 10-minute walk after one main meal' : 'Two easy cardio sessions a week', constraint: 'No restriction on walking was declared.' };
  return null; // other actions are not personalised in this preview
}
/**
 * @param client { sex, diet, buysLunch, sweetChai, avoidsSweetDrinks, likes: string[], walkingRestricted, fatigue, runner,
 *                 restrictions: ['kidney'|'liver'|...], declined: action ids the person said no to, S: app state for the
 *                 stage and cycle check (optional) }
 * @param results saved entries (js/bloods.js shape), each with the lab's own range
 * @returns { preview: true, label, medicalFirst: [{ result, text }], load: 'unchanged'|'no-increase', today: change|null,
 *            changes: [change], saved: [{ result, note }], left: [{ action, why }], supplement: null }
 *          change: { action, because: [rule ids], result, evidence, constraint, proposed, outcome, review }
 */
export function previewCoordinatedPlan(client = {}, results = []) {
  const c = client, sex = c.sex || null, S = c.S || { profile: { sex } }, log = results.filter(B.validEntry);
  const out = { preview: true, label: PREVIEW_LABEL, medicalFirst: [], load: 'unchanged', today: null, changes: [], saved: [], left: [], supplement: null };
  // 1. Medical review first: an abnormal blood count with fatigue, or any urgent result. Routine changes for it stop here.
  const blockedRules = new Set();
  for (const e of log) {
    const a = B.assess(e, sex), count = COUNT.includes(e.id) && outside(e);
    if (a.level === 'urgent' || a.level === 'review' || (count && c.fatigue)) {
      out.medicalFirst.push({ result: resultOf(e), text: `${B.marker(e.id).name} is outside the lab's range${c.fatigue ? ' and they report fatigue' : ''}: a doctor reads this first. No cause is assumed.` });
      out.load = 'no-increase';
      for (const r of RULES) if (r.markers.includes(e.id)) blockedRules.add(r.id);
    }
  }
  // 2. A result that cannot be used: stage at collection unknown or maternity-era, or a hormone with no cycle context.
  const usable = log.filter(e => { const st = readFor(S, e); if (st.drive) return true; out.saved.push({ result: resultOf(e), note: st.note }); return false; });
  for (const e of usable) if (B.marker(e.id)?.hormone && !RULES.some(r => r.markers.includes(e.id) && !(r.men && sex !== 'male'))) out.saved.push({ result: resultOf(e), note: 'Tracked only. There is no rule that changes food or training from this hormone.' });
  // 3. What the (unreviewed) rules would suggest, combined: the same action from several results counts once.
  const byAction = new Map();
  for (const rule of RULES) {
    if (rule.privateReview || blockedRules.has(rule.id)) continue;
    const { last: e } = latestFor(rule, usable); if (!e) continue;
    const what = actionsFor(rule, band(rule, e, sex), sex); if (what.kind !== 'plan') continue;
    for (const a of what.actions) { if (a.area === 'nudge') continue; const x = byAction.get(a.id) || { action: a.id, area: a.area, because: [], result: resultOf(e) }; x.because.push(rule.id); byAction.set(a.id, x); }
  }
  // 4. Fit each to the person; drop what does not fit, what a restriction forbids, and what they declined.
  const fitted = [];
  for (const x of byAction.values()) {
    if ((c.declined || []).includes(x.action)) { out.left.push({ action: x.action, why: 'declined earlier: it stays declined until they ask for it' }); continue; }
    if (x.area === 'food' && (c.restrictions || []).some(r => ['kidney', 'liver'].includes(r))) { out.left.push({ action: x.action, why: 'a declared kidney or liver condition: food changes go to their doctor or dietitian first' }); continue; }
    if (out.load === 'no-increase' && (x.area === 'training' || MOVE.includes(x.action))) { out.left.push({ action: x.action, why: 'no added load while a result waits for a doctor' }); continue; }
    const f = fit(x.action, c);
    if (!f) { out.left.push({ action: x.action, why: MOVE.includes(x.action) ? 'walking is restricted: no extra steps' : x.action === 'lessSugar' ? 'already avoids sweet drinks' : 'not personalised in this preview' }); continue; }
    fitted.push({ action: x.action, because: x.because, result: x.result, evidence: `[J] unreviewed rule${x.because.length === 1 ? '' : 's'} ${x.because.join(', ')} in js/bloods-rules.js`, constraint: f.constraint, proposed: f.text,
      outcome: `Whether it was doable at the next check-in. A lab change is judged only on a comparable follow-up result for ${x.because.join(', ')}.`, review: 'Next check-in: was it doable? If not, change it.' });
  }
  // 5. One change per goal, no stacking: food before movement, the option most results agree on first. At most three.
  const rank = x => (x.action === 'lessSugar' ? 0 : x.action === 'fibreFoods' ? 1 : 2) - x.because.length * 0.1;
  fitted.sort((a, b) => rank(a) - rank(b));
  const food = fitted.filter(x => ['lessSugar', 'fibreFoods'].includes(x.action)).slice(0, 1), move = fitted.filter(x => MOVE.includes(x.action)).slice(0, 1);
  for (const x of fitted) if (!food.includes(x) && !move.includes(x)) out.left.push({ action: x.action, why: 'one change at a time: not stacked on the first' });
  out.changes = [...food, ...move].slice(0, 3); out.today = out.changes[0] || null;
  return out;
}
