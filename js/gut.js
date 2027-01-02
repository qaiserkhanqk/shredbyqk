// Digestive comfort within Longevity (Connected coaching brief "Gut Health within Longevity", 17 Dec 2026).
// SWITCHED OFF (GUT_FLAGS.digestionView = false) until a clinician reviews the wording, the warning signs and the one
// suggested change. Pure logic only: nothing in the app calls this yet.
//
// What it does: an optional, private log of how a person felt after meals (comfort, bloating, stool pattern, timing,
// a short note). No daily completion is required and nothing nags. After an optional two-week observation it shows
// simple counts and at most ONE tolerable change from a short reviewed list, with a follow-up date. It never runs an
// elimination diet, never raises fibre across the board, never suggests supplements, never scores a microbiome, and
// says "linked with", never "intolerance". Warning signs skip all habit coaching and point to care.
import { keyOf, addDays, eatenFood } from './evidence.js';
import { refAllowed } from './dietplan.js';
import { ideaRules } from './food-names.js';
import { healthFlagsOf } from './health-profile.js';

// QK, 18 Dec 2026: "switch on each and every feature of the app" (licences for Atlas, Oxford Scores and FRAX confirmed; held-back research and sponsored switches included).
export const GUT_FLAGS = Object.freeze({ digestionView: true });
export const GUT_VERSION = 'gut-1';
export const OBSERVE_DAYS = 14;      // [J] the brief's "optional two-week observation period"
export const CLEARER_RECORD = 5;     // [J] days with an entry before trends are shown (the brief's five-day message)
export const LATE_MEAL_HOUR = 21;    // [J] a meal starting at or after 21:00 local counts as late, for the timing view only
export const FOLLOW_UP_DAYS = 7;     // [J] when to look again after trying one change
export const LOG_MAX = 400;          // [J] storage cap (about a year of two entries a day)

export const COMFORT = Object.freeze(['Comfortable', 'A little uncomfortable', 'Uncomfortable', 'Very uncomfortable']);
export const BLOATING = Object.freeze(['None', 'Mild', 'Moderate', 'Severe']);
export const STOOL = Object.freeze({ hard: 'Hard or difficult to pass', normal: 'Usual for me', loose: 'Loose or urgent', none: 'None today', unsure: 'Unsure' });

/**
 * Warning signs. These bypass coaching entirely and show the care advice. Source for the list: NICE CG61 Irritable
 * bowel syndrome in adults (2008, updated 2017), recommendation 1.1.1.2 ("red flag" indicators); NIDDK "Symptoms &
 * Causes of GI Bleeding". To be re-checked word for word by the clinical reviewer before the switch goes on, and the
 * local route (which service, how soon) taken from the reviewed pathway in js/rehab.js emergencyInfo.
 */
export const WARNING_SIGNS = Object.freeze([
  { id: 'blood', q: 'Blood in your poo, or black, tarry poo', level: 'urgent', src: 'NICE CG61 1.1.1.2; NIDDK GI bleeding' },
  { id: 'weight', q: 'Losing weight without trying', level: 'soon', src: 'NICE CG61 1.1.1.2' },
  { id: 'pain', q: 'Severe tummy pain that will not settle, or that wakes you at night', level: 'urgent', src: 'NIDDK digestive symptoms [J] wording pending review' },
  { id: 'swallow', q: 'Trouble swallowing, or food sticking', level: 'soon', src: 'NICE NG12 (suspected cancer) 1.2.1 [J] pending review' },
  { id: 'vomit', q: 'Vomiting that keeps coming back, or vomiting blood', level: 'urgent', src: 'NIDDK GI bleeding [J] pending review' },
  { id: 'change', q: 'Your usual bowel habit changed to looser or more frequent and has stayed that way for over six weeks (age 60 or over)', level: 'soon', src: 'NICE CG61 1.1.1.2' },
]);
export const REVIEW_STATUS = 'pending clinical review';

const id36 = (t, n) => 'g' + t.toString(36) + n;
/** Add an entry. Returns it, or throws a plain-words error. Everything but the time is optional. */
export function logComfort(S, { at = Date.now(), comfort = null, bloating = null, stool = null, meal = null, note = '' } = {}, now = Date.now()) {
  if (!Number.isFinite(at) || at > now + 5 * 60e3) throw new Error('That time is in the future.');
  if (comfort != null && !(comfort in COMFORT)) throw new Error('Pick how comfortable you felt.');
  if (bloating != null && !(bloating in BLOATING)) throw new Error('Pick how bloated you felt.');
  if (stool != null && !STOOL[stool]) throw new Error('Pick a stool pattern or Unsure.');
  const G = (S.gut ||= { v: GUT_VERSION, log: [], warn: [] });
  const e = { id: id36(at, G.log.length), at, comfort, bloating, stool, meal: meal || null, note: String(note || '').slice(0, 140) };
  G.log.push(e); G.log.sort((a, b) => a.at - b.at); if (G.log.length > LOG_MAX) G.log.splice(0, G.log.length - LOG_MAX);
  return e;
}
export function editComfort(S, id, patch) { const e = S.gut?.log?.find(x => x.id === id); if (!e) return null; Object.assign(e, patch, { edited: true }); return e; }
export function deleteComfort(S, id) { const G = S.gut; if (!G) return false; const n = G.log.length; G.log = G.log.filter(x => x.id !== id); return G.log.length < n; }
export function forgetGut(S) { delete S.gut; }

/** Warning-sign answers ({ id: true }) → { stop, level, hits, advice }. Any hit stops habit coaching. */
export function warningCheck(answers = {}) {
  const hits = WARNING_SIGNS.filter(w => answers[w.id] === true);
  const level = hits.some(h => h.level === 'urgent') ? 'urgent' : hits.length ? 'soon' : null;
  return { stop: !!hits.length, level, hits: hits.map(h => h.q),
    advice: level === 'urgent' ? 'Please get medical help today. These signs need a doctor, not a habit change.' : level === 'soon' ? 'Please book to see a doctor in the next few days. Tracking can wait.' : null };
}

const MED_FLAG = /^(meds|insulin|sulfonylurea|betaBlockers)$|Meds$/; // any declared regular medicine
/** Things that change what the app may suggest: a declared gut condition, a medicine, a restricted diet, a minor. */
export function gutContext(S = {}) {
  // 24 Dec 2026 (integration review): conditions come from the shared health profile. The old lists (profile.conditions,
  // profile.medicines) are still honoured, but nothing in the app writes them, so on their own a declaration never arrived.
  const conds = (S.profile?.conditions || []).map(c => String(c).toLowerCase()), f = healthFlagsOf(S);
  return {
    gutCondition: f.has('gut') || f.has('liver') || conds.some(c => /crohn|colitis|ibd|coeliac|celiac|ibs|diverticul|gastroparesis|pancreat|liver|gallbladder|stoma/.test(c)),
    medicine: (S.joints?.meds?.length || 0) > 0 || (S.profile?.medicines?.length || 0) > 0 || [...f].some(id => MED_FLAG.test(id)),
    restricted: !!(S.profile?.diet && S.profile.diet !== 'none'),
    minor: Number.isFinite(S.profile?.age) && S.profile.age < 18,
  };
}

/**
 * The observation summary for the last OBSERVE_DAYS days. Counts only; "linked with" language for timing. Returns
 * { days, recorded, ready, clearerRecord, counts, late, note }.
 */
export function observation(S, { now = Date.now(), tz } = {}) {
  const today = keyOf(now, tz), from = addDays(today, -(OBSERVE_DAYS - 1));
  const log = (S.gut?.log || []).filter(e => { const k = keyOf(e.at, tz); return k >= from && k <= today; });
  const days = new Set(log.map(e => keyOf(e.at, tz)));
  const counts = { uncomfortable: log.filter(e => e.comfort >= 2).length, bloated: log.filter(e => e.bloating >= 2).length,
    stool: Object.fromEntries(Object.keys(STOOL).map(k => [k, log.filter(e => e.stool === k).length])), entries: log.length };
  // Late meals: from the food log, the same records Nutrition uses. Linked only when both sides have enough entries.
  const hourOf = t => Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: tz }).format(t));
  // 19 Dec 2026 (journey brief): the food entries Gut reads are js/evidence.js eatenFood (no pending, deleted, demo or
  // duplicate meal), the same list the gut guide and the appearance patterns use.
  const meals = eatenFood(S.food?.log, now).filter(m => Number.isFinite(m.at) && keyOf(m.at, tz) >= from && keyOf(m.at, tz) <= today);
  const lateDays = new Set(meals.filter(m => hourOf(m.at) >= LATE_MEAL_HOUR).map(m => keyOf(m.at, tz)));
  const rough = [...days].filter(d => log.some(e => keyOf(e.at, tz) === d && (e.comfort >= 2 || e.bloating >= 2)));
  const roughLate = rough.filter(d => lateDays.has(d) || lateDays.has(addDays(d, -1))).length;
  const late = rough.length >= 3 && lateDays.size >= 3 ? { roughDays: rough.length, afterLate: roughLate, linked: roughLate / rough.length >= 0.6 } : null; // [J] 3 days each, 60%
  const ready = days.size >= CLEARER_RECORD;
  return { from, to: today, days: OBSERVE_DAYS, recorded: days.size, ready, clearerRecord: ready, counts, late,
    note: late?.linked ? `Most of your uncomfortable days came after a late meal (${late.afterLate} of ${late.roughDays}). That is a link in your notes, not proof that late meals cause it.` : null };
}

/** The win line the brief asks for, once, when the record reaches five days. */
export const recordWin = obs => (obs.clearerRecord ? { id: 'gut:clearer-record', title: `You tracked how you felt after meals for ${obs.recorded === 5 ? 'five' : obs.recorded} days. We have a clearer record now.` } : null);

/**
 * The reviewed change list. Each is small, reversible and needs no special food. Chosen only when its reason shows
 * in the person's own notes. Wording pending clinical review.
 */
export const CHANGES = Object.freeze([
  { id: 'earlier-dinner', text: 'On two evenings this week, finish dinner a little earlier, then note how you feel the next morning.', when: o => o.late?.linked },
  { id: 'slow-meal', text: 'At one meal a day, eat a little slower and stop when comfortably full, then note how you feel after.', when: o => o.counts.bloated >= 3 },
  { id: 'walk-after', text: 'After one meal a day, take an easy 10-minute walk if you feel up to it, and note how you feel after.', when: o => o.counts.uncomfortable >= 3 },
]);
/**
 * One suggestion, or a reason there isn't one. Nothing is suggested before the observation is ready, with a warning
 * sign, with a declared gut condition (the doctor's plan comes first), or for under-18s.
 */
export function oneChange(S, obs, { warn = null, now = Date.now(), tz } = {}) {
  if (warn?.stop) return { change: null, reason: 'warning' };
  const ctx = gutContext(S);
  if (ctx.minor) return { change: null, reason: 'minor' };
  if (ctx.gutCondition) return { change: null, reason: 'condition', text: 'With a digestive condition, your doctor or dietitian’s plan comes first. Your notes are here to show them.' };
  if (!obs.ready) return { change: null, reason: 'observing', text: `Notes on ${obs.recorded} of ${CLEARER_RECORD} days so far. There is no rush.` };
  const active = S.gut?.trying;
  if (active && keyOf(now, tz) < active.followUp) return { change: CHANGES.find(c => c.id === active.id) || null, reason: 'trying', followUp: active.followUp };
  const c = CHANGES.find(x => x.when(obs) && x.id !== active?.id);
  return c ? { change: c, reason: 'suggest', review: REVIEW_STATUS, followUp: addDays(keyOf(now, tz), FOLLOW_UP_DAYS) } : { change: null, reason: 'nothing-stands-out', text: 'Nothing stands out in your notes. Keep going only if it helps you.' };
}
export function startChange(S, id, { now = Date.now(), tz } = {}) { if (!CHANGES.some(c => c.id === id)) return null; (S.gut ||= { v: GUT_VERSION, log: [] }).trying = { id, at: now, followUp: addDays(keyOf(now, tz), FOLLOW_UP_DAYS) }; return S.gut.trying; }

/** Organs the digestive view would show. Not bundled yet (see js/organs.js ORGAN_ASSETS). */
export const GUT_ORGANS = Object.freeze(['stomach', 'liver', 'gallbladder', 'pancreas', 'small intestine', 'large intestine']);

/* ---------- The gut plan (Longevity clinic layout, js/longevity-plan.js; QK 18 Dec 2026) ----------
 * Same rules as above: no elimination diet, no supplements, no blanket fibre push, no microbiome score. General,
 * low-risk steps with their evidence; the one personal change (oneChange) leads the plan when there is one. */
export const PLAN_SRC = Object.freeze({
  nice: 'NICE CG61, irritable bowel syndrome in adults, diet and lifestyle advice: regular meals, take time to eat, enough fluids, up to 3 cups of tea or coffee, less alcohol and fizzy drinks (nice.org.uk)',
  wastyk: 'Wastyk 2021, 10-week trial: more fermented foods (yoghurt, kefir, fermented vegetables) raised gut microbe variety and lowered inflammation markers (Cell 184:4137, doi:10.1016/j.cell.2021.06.019)',
  johannesson: 'Johannesson 2011, trial: more physical activity eased IBS symptoms over 12 weeks (Am J Gastroenterol 106:915, doi:10.1038/ajg.2011.31)',
  dainese: 'Dainese 2004: light exercise helped gas move through the gut in people with bloating (Am J Med 116:536, doi:10.1016/j.amjmed.2003.12.018)',
  fodmap: 'Low-FODMAP diets are for IBS and need a dietitian; not a general plan (British Dietetic Association food fact sheet, bda.uk.com)',
});
const gc = (id, title, body, level, src, why) => ({ id, title, body, level, sources: [].concat(src).map(text => ({ text })), why: [].concat(why || []) });
export function gutPlan(S = {}, obs = null, pick = null, { warn = null } = {}) {
  const ctx = gutContext(S), plan = { care: [], food: [], habits: [], moves: [], doctor: [] };
  if (warn?.stop) { plan.doctor.push(warn.advice, ...warn.hits); return plan; }
  if (pick?.change) plan.care.push(gc('gutOne', pick.reason === 'trying' ? 'The change you are trying' : 'One change to try', pick.change.text, 'guidance', PLAN_SRC.nice, pick.reason === 'trying' ? `Look again on ${pick.followUp}.` : 'Picked from your own notes.'));
  if (ctx.gutCondition) plan.care.push(gc('gutDoctorPlan', 'Your doctor\'s plan comes first', 'With a digestive condition, follow the plan from your doctor or dietitian. Show them your notes here.', 'guidance', PLAN_SRC.nice, 'You told the app you have a digestive condition.'));
  plan.food.push(gc('regular', 'Regular meals, taken slowly', 'Eat at about the same times each day, sit down for meals and take your time.', 'guidance', PLAN_SRC.nice, 'The first step in gut-comfort advice.'));
  plan.food.push(gc('drinks', 'Water first; go easy on tea, coffee and fizzy drinks', 'Drink water through the day. Up to about 3 cups of tea or coffee, and fewer fizzy drinks.', 'guidance', PLAN_SRC.nice, 'Caffeine and fizz can bring on discomfort for some people.'));
  // Nutrition's exclusions (journey brief checks 12-13, 19 Dec 2026): the foods named must all be allowed for this
  // person (js/dietplan.js refAllowed). Pickled vegetables have no ingredient record, so with any rule set they are left
  // out of the line; with dairy kept out there is no checked option, so no line.
  const rules = ideaRules(S), anyRule = rules.diet !== 'all' || rules.avoid.length || rules.noTags.length;
  const dairyOK = [{ t: 'ing', id: 'dahi' }, { t: 'dish', id: 'salted_lassi' }, { t: 'ing', id: 'milk' }].every(r => refAllowed(r, rules));
  if (!ctx.minor && !ctx.gutCondition && dairyOK) plan.food.push(gc('fermented', 'Fermented foods most days', anyRule ? 'Dahi or yoghurt, lassi or kefir. Start small if your stomach is sensitive.' : 'Dahi or yoghurt, lassi, kefir or pickled vegetables. Start small if your stomach is sensitive.', 'moderate', PLAN_SRC.wastyk, 'In a 10-week trial these raised the variety of gut microbes.'));
  plan.habits.push(gc('lateMeal', 'Finish dinner a while before bed', 'Leave about 2 to 3 hours between dinner and lying down if late meals leave you uncomfortable.', 'limited', PLAN_SRC.nice, obs?.late?.linked ? 'Your notes link uncomfortable days with late meals.' : 'Late, heavy meals are a common trigger for discomfort.'));
  plan.moves.push(gc('walkAfter', 'A 10-minute walk after meals', 'An easy walk after a meal, if you feel up to it.', 'limited', PLAN_SRC.dainese, 'Light movement helped gas move along in a small study.'));
  if (!ctx.minor) plan.moves.push(gc('activeWeek', 'Active most days', '20 to 30 minutes of moderate activity on most days.', 'moderate', PLAN_SRC.johannesson, 'More activity eased gut symptoms in a 12-week trial.'));
  plan.doctor.push(...WARNING_SIGNS.map(w => w.q + '.'));
  plan.doctor.push('Before cutting out whole food groups, talk to a doctor or dietitian.');
  return plan;
}
