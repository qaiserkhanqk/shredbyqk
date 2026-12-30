// Monthly symptom check for perimenopause and menopause (QK brief, 27 Dec 2026). Pure: no DOM, storage or clock.
//
// NOT a tested questionnaire. The published ones were looked at first and none clearly allows free use in an app
// (links and words in docs/clinical-review/life-stage.md), so this is our own plain list, our own words and our own
// 0–3 answers. It copies no items, wording or scoring from the MRS, the Greene scale or MenoScale. The areas are the
// ones Cycle already tracks (js/cycle/midlife.js SOURCES, docs/midlife-evidence.md).
//
// What it does: adds up her answers, shows them against her own earlier checks, and sends warning signs to a doctor.
// What it never does: name a stage or a condition, put her in a band, compare her with other women, change her plan,
// or remind her. It is offered once every 28 days at most and only on the Cycle screen.
import { CycleError, hasConsent } from './model.js';
import { isDate, addDays, diffDays } from './dates.js';

export const SCORE_V = 1;
export const EVERY_DAYS = 28;  // [J] about a month: long enough to show a change, never a daily question
export const CHANGE = 3;       // [J] 3 points of 27: one symptom going from none to strong, or three moving one step
export const SHOW = 6;         // checks drawn on the card
const KEEP = 60;

export const ANSWERS = Object.freeze(['None', 'A little', 'Medium', 'A lot']);
export const ITEMS = Object.freeze([
  { id: 'heat', label: 'Hot flushes or night sweats' },
  { id: 'sleep', label: 'Broken sleep' },
  { id: 'mood', label: 'Low, worried or short-tempered' },
  { id: 'focus', label: 'Foggy or forgetful' },
  { id: 'energy', label: 'Tired in the day' },
  { id: 'aches', label: 'Achy joints or muscles' },
  { id: 'heart', label: 'Heart racing or pounding' },
  { id: 'dryness', label: 'Vaginal dryness or discomfort' },
  { id: 'bladder', label: 'Bladder changes' },
].map(Object.freeze));
export const MAX = ITEMS.length * (ANSWERS.length - 1);

/** Warning signs. urgent: help now, not an appointment. They follow RED_FLAGS in js/cycle/midlife.js. */
export const SIGNS = Object.freeze([
  { id: 'bleedAfter', label: 'Any bleeding after 12 months with no period', text: 'Bleeding after 12 months with no period always needs a check. Please see a doctor soon.' },
  { id: 'bleedHeavy', label: 'Very heavy bleeding or large clots', text: 'Very heavy bleeding needs a check. Please see a doctor soon. If you feel faint, get urgent help.' },
  { id: 'bleedBetween', label: 'Bleeding between periods or after sex', text: 'Bleeding between periods or after sex needs a check. Please see a doctor.' },
  { id: 'chest', label: 'Chest pain, breathless or fainting', text: 'Chest pain, breathlessness or fainting: get urgent medical help now.', urgent: true },
  { id: 'harm', label: 'Thoughts of harming yourself', text: 'You do not have to carry this alone. Please open Help now.', urgent: true, help: true },
].map(Object.freeze));
const SIGN_IDS = SIGNS.map(x => x.id);
export const HEART_LINE = 'A heart that races a lot needs a check. Please see a doctor.';
export const STRONG_LINE = 'Tell your doctor about what bothers you a lot. There are ways to help.';
export const UNDER_40_LINE = 'Under 40, these changes need a check. Please see a doctor.';
export const LIST_LINE = 'Our own symptom list, not a tested questionnaire.';

/** Who is offered it. who: { adult, age, stage, blocked } from the app: adult yes/no, her age, whether she chose
 *  perimenopause or menopause for her plan, and whether she said pregnant, just gave birth or breastfeeding anywhere. Unknown age is not an adult here. Never worked out from age or periods. */
export function offered(s, who = {}) {
  if (!hasConsent(s) || who.adult !== true || who.blocked) return false;
  if (s.situation?.pregnant || s.situation?.postpartum || s.pregnancy || s.postpartum) return false;
  return !!(s.situation?.perimenopause || who.stage === true);
}
const runs = s => (Array.isArray(s?.symptomChecks) ? s.symptomChecks : []);
export const total = answers => ITEMS.reduce((n, x) => n + answers[x.id], 0);
const validAnswers = a => !!a && ITEMS.every(x => Number.isInteger(a[x.id]) && a[x.id] >= 0 && a[x.id] < ANSWERS.length);
export const complete = d => validAnswers(d?.answers) && (d.none === true) !== ((d.signs || []).length > 0);

/** 'due' or the date it opens again. */
export function nextDate(s, today) { const last = runs(s).at(-1); if (!last) return today; const d = addDays(last.date, EVERY_DAYS); return d <= today ? today : d; }
export const isDue = (s, today) => nextDate(s, today) === today;

export function saveCheck(s, { answers, signs = [], none = false } = {}, { today, at = new Date().toISOString() } = {}) {
  if (!hasConsent(s)) throw new CycleError('NO_CONSENT');
  if (!isDate(today)) throw new CycleError('INVALID_DATE');
  if (!complete({ answers, signs, none }) || signs.some(x => !SIGN_IDS.includes(x))) throw new CycleError('INVALID_INPUT');
  if (!isDue(s, today)) throw new CycleError('INVALID_INPUT');
  const run = { v: SCORE_V, date: today, at, answers: Object.fromEntries(ITEMS.map(x => [x.id, answers[x.id]])), signs: SIGN_IDS.filter(x => signs.includes(x)), checked: null };
  s.symptomChecks = [...runs(s), run].slice(-KEEP);
  return run;
}
/** Take the latest check back (a wrong tap). Older ones stay. */
export function undoLast(s) { if (!hasConsent(s)) throw new CycleError('NO_CONSENT'); s.symptomChecks = runs(s).slice(0, -1); return s; }
/** "I have had this checked": closes the open warning signs. */
export function markChecked(s, at = new Date().toISOString()) { if (!hasConsent(s)) throw new CycleError('NO_CONSENT'); for (const r of runs(s)) if (r.signs.length && !r.checked) r.checked = at; return s; }
/** Signs she ticked in any check and has not closed. A calmer month later never hides one. */
export function openSigns(s) { const on = new Set(runs(s).filter(r => !r.checked).flatMap(r => r.signs)); return SIGNS.filter(x => on.has(x.id)).sort((a, b) => !!b.urgent - !!a.urgent); }

/** Everything the card draws. */
export function scoreView(s, today, who = {}) {
  if (!offered(s, who)) return null;
  const all = runs(s), last = all.at(-1) || null, prev = all.filter(r => r.v === last?.v).at(-2) || null;
  const signs = openSigns(s), notes = [];
  if (last) {
    if (last.answers.heart === ANSWERS.length - 1) notes.push(HEART_LINE);
    if (ITEMS.some(x => x.id !== 'heart' && last.answers[x.id] === ANSWERS.length - 1)) notes.push(STRONG_LINE);
    if (+who.age > 0 && +who.age < 40) notes.push(UNDER_40_LINE);
  }
  const score = last ? total(last.answers) : null, diff = last && prev ? score - total(prev.answers) : null;
  return { due: isDue(s, today), next: nextDate(s, today), score, max: MAX, date: last?.date || null, sameDay: last?.date === today,
    change: diff == null ? null : diff <= -CHANGE ? 'less' : diff >= CHANGE ? 'more' : 'same', diff,
    history: all.filter(r => r.v === last?.v).slice(-SHOW).map(r => ({ date: r.date, score: total(r.answers) })), signs, notes,
    days: last ? diffDays(last.date, today) : null };
}
export const CHANGE_TEXT = Object.freeze({ less: 'Less than last time', more: 'More than last time', same: 'About the same as last time' });

/** Checks from her own export file, re-read one by one. Anything out of shape is left out, never guessed. */
export function cleanChecks(x, today) {
  const seen = new Set(), out = [];
  for (const r of Array.isArray(x) ? x.slice(-KEEP) : []) {
    if (!r || r.v !== SCORE_V || !isDate(r.date) || r.date > today || seen.has(r.date) || !validAnswers(r.answers)) continue;
    seen.add(r.date);
    out.push({ v: SCORE_V, date: r.date, at: typeof r.at === 'string' ? r.at.slice(0, 30) : null, answers: Object.fromEntries(ITEMS.map(i => [i.id, r.answers[i.id]])),
      signs: SIGN_IDS.filter(k => Array.isArray(r.signs) && r.signs.includes(k)), checked: typeof r.checked === 'string' ? r.checked.slice(0, 30) : null });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
/** Each warning sign she ticked in the time covered, and any still open from before it, with its dates, newest first. */
export function signDates(s, from, today) {
  const l = runs(s).filter(r => r.date <= today);
  return SIGNS.map(x => ({ id: x.id, label: x.label, dates: l.filter(r => r.signs.includes(x.id) && (r.date >= from || !r.checked)).map(r => r.date).reverse() })).filter(x => x.dates.length);
}
/** Lines for the doctor summary she asks for. */
export function scoreLines(s, from, today) {
  const l = runs(s).filter(r => r.date >= from && r.date <= today); if (!l.length) return [];
  return ['', `Monthly symptom check (${LIST_LINE} 0 to ${MAX}, higher means more bother)`,
    ...l.map(r => `  ${r.date}: ${total(r.answers)}${ITEMS.filter(x => r.answers[x.id] >= 2).length ? `. Medium or a lot: ${ITEMS.filter(x => r.answers[x.id] >= 2).map(x => x.label.toLowerCase()).join(', ')}` : ''}${r.signs.length ? `. Warning signs ticked: ${SIGNS.filter(x => r.signs.includes(x.id)).map(x => x.label.toLowerCase()).join(', ')}` : ''}`)];
}
