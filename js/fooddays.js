// ONE definition of a food day's completeness (QK follow-up brief, Phase 5 "Nutrition data integrity", 19 Dec 2026).
// Pure: no DOM, no imports, unit tested in tests/fooddays.test.mjs. Every place that averages intake or judges a day
// (the member's weekly report, the coach dashboard card, the coach's weekly summary, Muhammad's coach brief and the
// food sync) reads it, so the same day can never be "complete" in one place and "low" in another.
//
// Reproduced on 74e95c67 before this file: the coach dashboard card (js/foodsync.js foodCard) averaged every day with
// food, so a day the client marked "I didn't log everything" (200 kcal) pulled 2,000 kcal down to 1,100 a day, and a
// coach card with no complete day printed "– / 2,000 target (0%)".
//
// The six states of a day:
//   complete     food logged, not marked "I didn't log everything", and enough to look like a whole day (below).
//   partial      food logged and the client marked "I didn't log everything": kept and shown, never a full day.
//   uncertain    food logged, not marked, but too little to look like a whole day; or a server row from an older
//                server that cannot store the mark. Shown, never a full day, never a low day.
//   none         nothing eaten is recorded (water or steps alone are not food). Never a 0 kcal day.
//   deleted      entries existed for the day but every one is deleted, a draft or unconfirmed (phone side only:
//                deletions are spliced out, so a server row for such a day is simply empty → none).
//   unavailable  no data reached this reader for the day (coach side: no row synced). Never zero, never "none".
// Only `complete` days feed anything presented as daily intake (averages, % of target, under-target warnings).
// Calorie and nutrient targets never move on partial, uncertain, empty or unavailable days (js/energy.js already
// reads only unmarked days, with its own minimums; this file never changes a target).

export const STATUS = Object.freeze({ COMPLETE: 'complete', PARTIAL: 'partial', UNCERTAIN: 'uncertain', NONE: 'none', DELETED: 'deleted', UNAVAILABLE: 'unavailable' });
/** Plain labels for each state, as shown to a coach or a member. */
export const LABEL = Object.freeze({
  complete: 'Complete day', partial: 'Partly logged', uncertain: 'May not be fully logged', none: 'Nothing logged',
  deleted: 'Food removed', unavailable: 'Not synced',
});
// [J] A day "looks whole" at 45% of the calorie target, or 2+ meals and 25% of it: the rule js/weekly.js has used since
// 12 Dec 2026 (judgement, chosen so a half-logged day cannot read as under-eating while real under-eating over two
// or more meals still shows). Without a target, 2,000 kcal stands in only for this test, never as a target shown.
export const WHOLE_SHARE = 0.45, TWO_MEAL_SHARE = 0.25, STAND_IN_TARGET = 2000;

const num = v => (typeof v === 'number' && Number.isFinite(v)) ? v : (typeof v === 'string' && v.trim() && Number.isFinite(+v)) ? +v : null;

/** Does a logged entry count as eaten? Not deleted, a draft, unconfirmed, demo, preview, aborted or marked invalid, no
 *  zero or negative portion and no negative calories or protein: the same rules js/evidence.js foodEntryKind reads (parity is tested in
 *  tests/lf-food-entries.test.mjs). Missing numbers still count as food logged; they make the day uncertain rather than
 *  adding a zero. */
export function entryCounts(e) {
  if (!e || typeof e !== 'object') return false;
  if (e.demo || e.preview || e.aborted || e.invalid || e.deleted || e.deletedAt != null || e.status === 'deleted') return false;
  if (e.draft === true || e.status === 'draft') return false;
  if (e.unconfirmed === true || e.confirmed === false || e.status === 'unconfirmed' || e.status === 'pending') return false;
  if ([e.qty, e.servings, e.grams, e.opts?.servings, e.opts?.grams].some(v => v !== undefined && v !== null && !((num(v) ?? 0) > 0))) return false;
  return !((num(e.kcal) ?? 0) < 0 || (num(e.protein) ?? 0) < 0);
}
const NUMS = ['kcal', 'protein', 'carbs', 'fat'], EARLIEST = Date.UTC(2020, 0, 1);
/** What two copies of one meal share: its id, else its time, name and figures (as js/evidence.js mealSig). An entry with
 *  no id can only be called a copy when its time, meal, name and figures are all the same; without a time or a name it can't
 *  be told apart from a second helping, so it counts. */
const sigOf = e => (typeof e.id === 'string' || typeof e.id === 'number') ? `id:${e.id}` : e.at == null || !e.name ? null : `${e.at}|${e.meal ?? ''}|${e.name}|${num(e.kcal)}|${num(e.protein)}`;
/** The same entry with its figures as numbers: "1000" is 1000, a missing or unreadable one is null, never 0. An entry
 *  that already holds numbers is returned as it is. */
function tidy(e) {
  let out = e;
  for (const k of NUMS) { const n = num(e[k]); if (e[k] !== n && !(e[k] === undefined && n === null)) { if (out === e) out = { ...e }; out[k] = n; } }
  return out;
}
/**
 * THE list of food eaten (26 Dec 2026, audit J09, J11, J12): what the diary's totals, the habits, the scores, the averages
 * and the coach's rows all read. Leaves out what entryCounts leaves out, anything dated in the future or without a real
 * time, and a second copy of the same entry. The same meal eaten twice is two entries with their own ids: both count.
 */
export function eatenEntries(log = [], now = Date.now()) {
  const seen = new Set(), out = [];
  for (const e of Array.isArray(log) ? log : []) {
    if (!entryCounts(e)) continue;
    const at = typeof e.at === 'string' ? Date.parse(e.at) : e.at;
    if (typeof at !== 'number' || !Number.isFinite(at) || at < EARLIEST || at > now) continue;
    const sig = sigOf(e); if (sig != null) { if (seen.has(sig)) continue; seen.add(sig); }
    out.push(tidy(e));
  }
  return out;
}
const keyOf = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** The last `days` FINISHED days (today is not over, so it is left out), oldest first, each classified: [{ key, ...classifyDay }]. */
export function finishedDays(log = [], { now = Date.now(), days = 7, incomplete = {}, target = null } = {}) {
  const by = new Map(), d = new Date(now);
  for (const e of eatenEntries(log, now)) { const k = keyOf(e.at); by.has(k) ? by.get(k).push(e) : by.set(k, [e]); }
  return Array.from({ length: days }, (_, i) => keyOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (days - i), 12)))
    .map(key => ({ key, ...classifyDay(by.get(key) || [], { marked: marked(incomplete, key), target }) }));
}

/** Does a day's food look like a whole day against the calorie target ([J] rule above)? */
export function looksWhole(kcal, meals, target) {
  const t = num(target) > 0 ? num(target) : STAND_IN_TARGET, k = num(kcal) ?? 0;
  return k >= t * WHOLE_SHARE || ((meals || 0) >= 2 && k >= t * TWO_MEAL_SHARE);
}

/** Is the "I didn't log everything" mark set for a day? incomplete: S.food.incomplete ({ dayKey: true }). */
export const marked = (incomplete, key) => !!(incomplete && incomplete[key]);

/**
 * A day on the phone, from its log entries. entries: the S.food.log entries already grouped on that day.
 * Returns { status, kcal, protein, proteinKnown, meals, entries (counted ones), removed, unknownNumbers, marked }.
 * kcal/protein are null when no counted entry carries a number (unknown, never zero). proteinKnown: every counted entry
 * has a protein figure; when it is false, protein is only the known part and must not feed an average.
 */
export function classifyDay(entries = [], { marked: m = false, target = null } = {}) {
  const all = (entries || []).filter(e => e && typeof e === 'object');
  const seen = new Set(), counts = all.filter(entryCounts), removed = all.length - counts.length;
  const counted = counts.filter(e => { const s = sigOf(e); if (s == null) return true; if (seen.has(s)) return false; seen.add(s); return true; });
  const ks = counted.map(e => num(e.kcal)), ps = counted.map(e => num(e.protein));
  const unknownNumbers = ks.some(v => v == null);
  const kcal = ks.some(v => v != null) ? ks.reduce((a, v) => a + (v || 0), 0) : null;
  const protein = ps.some(v => v != null) ? ps.reduce((a, v) => a + (v || 0), 0) : null;
  const meals = new Set(counted.map(e => e.meal || 'Other')).size;
  let status;
  if (!counted.length) status = removed ? STATUS.DELETED : STATUS.NONE;
  else if (m) status = STATUS.PARTIAL;
  else if (unknownNumbers || !looksWhole(kcal, meals, target)) status = STATUS.UNCERTAIN;
  else status = STATUS.COMPLETE;
  return { status, kcal, protein, proteinKnown: counted.length > 0 && ps.every(v => v != null), meals, entries: counted, removed, unknownNumbers, marked: !!m };
}

/**
 * A day on the coach's side, from its food_days server row (js/foodsync.js foodDayRows). row null/undefined → the day
 * never reached the server (unavailable). An older server without the food_days.incomplete column returns rows with no
 * `incomplete` key: the mark is then unknown (flagKnown false) and only the amount rule can be applied; such a day is
 * complete only when it clearly looks whole, otherwise uncertain.
 */
export function classifyRow(row, { target = null } = {}) {
  if (!row || typeof row !== 'object') return { status: STATUS.UNAVAILABLE, kcal: null, protein: null, proteinKnown: false, meals: 0, flagKnown: false, marked: false };
  const items = Array.isArray(row.items) ? row.items : [];
  const kcal = num(row.kcal), protein = num(row.protein), flagKnown = 'incomplete' in row && row.incomplete != null;
  const meals = new Set(items.map(i => i?.meal || 'Other')).size;
  const any = (kcal ?? 0) > 0 || items.length > 0;
  let status;
  if (!any) status = STATUS.NONE;
  else if (row.incomplete === true) status = STATUS.PARTIAL;
  // An item sent without its calories (null, never 0) makes the day's figure a part, as on the phone (audit J12).
  else if (kcal == null || items.some(i => i && 'kcal' in i && i.kcal == null) || !looksWhole(kcal, meals, target)) status = STATUS.UNCERTAIN;
  else status = STATUS.COMPLETE;
  return { status, kcal: any ? kcal : null, protein: any ? protein : null, proteinKnown: any && protein != null && !items.some(i => i?.noProtein === true), meals, flagKnown, marked: row.incomplete === true };
}

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const avgOf = (xs, f) => { const v = xs.map(f).filter(x => x != null); return v.length ? v.reduce((a, x) => a + x, 0) / v.length : null; };

/**
 * The coverage of a set of classified days: counts per state, the full-day averages (complete days only; null when
 * there are none) and one plain line, e.g. "1 complete day · 1 partly logged day · Average from 1 complete day".
 * days: [{ key, status, kcal, protein, flagKnown? }].
 */
export function summarize(days = []) {
  const n = s => days.filter(d => d.status === s).length;
  const counts = { complete: n('complete'), partial: n('partial'), uncertain: n('uncertain'), none: n('none'), deleted: n('deleted'), unavailable: n('unavailable') };
  const full = days.filter(d => d.status === STATUS.COMPLETE);
  const avg = full.length ? { kcal: avgOf(full, d => d.kcal), protein: avgOf(full, d => (d.proteinKnown === false ? null : d.protein)) } : null;
  const flagUnknown = days.some(d => d.flagKnown === false && d.status !== STATUS.UNAVAILABLE && d.status !== STATUS.NONE);
  return { counts, basis: full.length, avg, flagUnknown, withFood: counts.complete + counts.partial + counts.uncertain, line: coverageLine(counts, flagUnknown) };
}

/** The coverage line on its own (see summarize). */
export function coverageLine(c, flagUnknown = false) {
  const parts = [];
  if (c.complete) parts.push(plural(c.complete, 'complete day'));
  if (c.partial) parts.push(plural(c.partial, 'partly logged day'));
  if (c.uncertain) parts.push(plural(c.uncertain, 'day that may not be fully logged', 'days that may not be fully logged'));
  if (c.unavailable) parts.push(`${plural(c.unavailable, 'day')} not synced`);
  if (!parts.length) parts.push('No food logged');
  parts.push(c.complete ? `Average from ${plural(c.complete, 'complete day')}` : 'No average: no complete day yet');
  if (flagUnknown) parts.push('Partly logged marks are not stored on this server');
  return parts.join(' · ');
}

/** A value as a whole-number % of a goal, or null when either is unknown or the goal is not above zero. */
export function pctOf(v, goal) {
  const a = num(v), g = num(goal);
  return a == null || g == null || g <= 0 ? null : Math.round(a / g * 100);
}
