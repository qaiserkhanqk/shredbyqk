// "Have I had several poor nights recently?" (QK brief, section 6 table row 3 and section 7 "Current fatigue").
// Independent of any cycle: it works the same for a man, a non-tracker or someone with no regular periods.
//
// A streak is CONSECUTIVE comparable main sleep episodes ending with the latest due morning's night. A missing, stale
// or ambiguous night breaks it. "Three of four logged nights" (a mixed count with its denominator) is reported
// separately and is never called "three in a row". Duplicate imports of one episode count once; naps are not main
// sleep. A person can also SAY "I haven't slept much in three nights": that is supported now, labelled as reported,
// and no dated entries are invented.
//
// The result only sets how prominent an offer is (the table rows). It never edits a plan or an accepted session.
// Thresholds are product hypotheses to validate, not clinical cut-offs.
import { addDays } from './dates.js';

export const STREAK_RULE = Object.freeze({
  version: 'sleep-streak-1.0.0', WINDOW: 4, PROLONGED: 5, NEAR_TOTAL_LOSS_MIN: 120,
  note: 'Product hypotheses: WINDOW (nights in the mixed count), PROLONGED (consecutive poor nights treated as prolonged), NEAR_TOTAL_LOSS_MIN (asleep minutes treated as very little or no sleep).',
});
/** Rows of the brief's table, in order of prominence. */
export const STREAK_ROWS = Object.freeze(['none', 'one', 'two', 'three-four', 'severe']);
export const FIRST_ACTION = Object.freeze({
  none: 'keep-session', one: 'offer-evening-support', two: 'check-energy', 'three-four': 'review-today', severe: 'clinician-support',
});
const QUALITIES = ['poor', 'ok', 'good'];

/**
 * One interpretation per night. Same id (a re-sync or revision) → the latest revision wins; different ids on one night
 * (watch and phone) → one night, a manual rating wins over an imported one, then the latest. Naps are dropped.
 * Each episode: { id, night ('YYYY-MM-DD' night label), quality?: poor|ok|good, asleepMin?, nap?, ambiguous?, stale?,
 *                 source?: 'manual'|'import', rev?, at? }.
 */
export function dedupeEpisodes(episodes = []) {
  const byId = new Map();
  for (const e of episodes) {
    if (!e || !e.night || e.nap) continue;
    const id = e.id ?? `${e.source || 'manual'}:${e.night}`, prev = byId.get(id);
    if (!prev || (e.rev ?? 0) > (prev.rev ?? 0) || ((e.rev ?? 0) === (prev.rev ?? 0) && String(e.at ?? '') > String(prev.at ?? ''))) byId.set(id, { ...e, id });
  }
  const byNight = new Map();
  for (const e of byId.values()) {
    const prev = byNight.get(e.night);
    if (!prev) { byNight.set(e.night, { ...e, mergedIds: [e.id] }); continue; }
    const manual = x => (x.source || 'manual') === 'manual';
    const keep = manual(e) !== manual(prev) ? (manual(e) ? e : prev) : String(e.at ?? '') > String(prev.at ?? '') ? e : prev;
    const conflict = prev.quality && e.quality && prev.quality !== e.quality;
    byNight.set(e.night, { ...keep, mergedIds: [...prev.mergedIds, e.id], conflict: !!(prev.conflict || conflict) });
  }
  return [...byNight.values()].sort((a, b) => a.night.localeCompare(b.night));
}

const usable = e => e && !e.ambiguous && !e.stale && QUALITIES.includes(e.quality);
const nearTotal = (e, R) => e && Number.isFinite(e.asleepMin) && e.asleepMin < R.NEAR_TOTAL_LOSS_MIN;

/**
 * @param episodes main sleep episodes (any order, may contain duplicates)
 * @param latestNight the night label of the latest due morning (a morning check on D refers to night D−1)
 * @param reported optional { nights, impairment?: 'severe' } — what she said, kept as reported
 * @param impairment optional 'severe' when she reports she cannot do usual things
 * @param energyAnsweredToday true when today's energy was already answered: the energy question is not asked again
 */
export function recentSleepStreak(episodes, { latestNight, reported = null, impairment = null, energyAnsweredToday = false, R = STREAK_RULE } = {}) {
  const nights = dedupeEpisodes(episodes), at = new Map(nights.map(e => [e.night, e]));
  let consecutivePoor = 0, broken = null;
  for (let d = latestNight; ; d = addDays(d, -1)) {
    const e = at.get(d);
    if (!e) { broken = { night: d, reason: 'missing' }; break; }
    if (e.ambiguous || e.stale) { broken = { night: d, reason: e.ambiguous ? 'ambiguous' : 'stale' }; break; }
    if (!usable(e)) { broken = { night: d, reason: 'not_rated' }; break; }
    if (e.quality !== 'poor') { broken = { night: d, reason: 'not_poor' }; break; }
    consecutivePoor++;
  }
  const windowNights = Array.from({ length: R.WINDOW }, (_, i) => addDays(latestNight, -i));
  const inWindow = windowNights.map(d => at.get(d)).filter(usable);
  const window = { nights: R.WINDOW, logged: inWindow.length, poor: inWindow.filter(e => e.quality === 'poor').length, from: windowNights.at(-1), to: latestNight };
  const latest = at.get(latestNight);
  const veryLittle = nearTotal(latest, R);
  const observedRow = consecutivePoor >= R.PROLONGED ? 'severe' : consecutivePoor >= 3 ? 'three-four' : consecutivePoor === 2 ? 'two' : consecutivePoor === 1 ? 'one' : 'none';
  const rep = reported && Number.isInteger(reported.nights) && reported.nights > 0 ? reported.nights : 0;
  const reportedRow = rep >= R.PROLONGED ? 'severe' : rep >= 3 ? 'three-four' : rep === 2 ? 'two' : rep === 1 ? 'one' : 'none';
  const severe = impairment === 'severe' || reported?.impairment === 'severe' || veryLittle;
  const rank = r => STREAK_ROWS.indexOf(r);
  let row = rank(reportedRow) > rank(observedRow) ? reportedRow : observedRow;
  if (severe) row = 'severe';
  // Better the following day: the latest night is rated not poor after at least two poor nights in a row before it.
  let recovered = false;
  if (usable(latest) && latest.quality !== 'poor') { let k = 0; for (let d = addDays(latestNight, -1); usable(at.get(d)) && at.get(d).quality === 'poor'; d = addDays(d, -1)) k++; recovered = k >= 2; }
  const basis = rank(reportedRow) > rank(observedRow) ? 'reported' : 'observed';
  const ask = !energyAnsweredToday ? ' How is your energy today?' : '';
  const text = row === 'severe'
    ? 'Several very poor nights, or very little sleep, can make everyday things hard. Talking to a doctor or nurse is a good next step. You don\'t need to push through.'
    : basis === 'reported' ? `You told us you haven't slept well for ${rep === 1 ? 'a night' : `${rep} nights`}.${ask}`
      : consecutivePoor >= 2 ? `You rated sleep poor for ${consecutivePoor} nights in a row.${ask}`
        : consecutivePoor === 1 ? 'You rated last night\'s sleep poor. Would an evening wind-down help tonight?'
          : recovered ? 'Last night was better. You can go back to your usual plan when it feels right.' : null;
  return { version: R.version, latestNight, consecutivePoor, window, mixed: `${window.poor} of ${window.logged} logged nights poor (of the last ${window.nights})`,
    brokenAt: broken, reported: rep ? { nights: rep, label: 'reported', datedEntries: 0 } : null, veryLittleSleep: !!veryLittle, basis,
    row, firstAction: FIRST_ACTION[row], askEnergy: !!ask && ['two', 'three-four'].includes(row), recovered, editsPlan: false, text };
}

/** Night entries from the private Cycle diary (sleep rating per night label). Kept separate from any general data. */
export const episodesFromCycleDays = s => Object.entries(s?.days || {}).filter(([, d]) => d.sleep != null)
  .map(([night, d]) => ({ id: `cycle:${night}`, night, quality: d.sleep, source: 'manual', at: d.rec?.sleep ?? null }));
