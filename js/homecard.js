// Home's always-visible score card, as data (brief §2). Pure: js/scoreview.js draws it, tests/homecard.test.mjs
// checks it. Never needs the network: everything comes from the phone's own records and the last saved standings.
//
// Order on screen: personal score ring (time window, coverage, last update) · today's wins · one standings row
// (this week's points and rank, this month's rank, each labelled) · the one next action from the Today engine.
// Missing data shows a dash and a specific first step, never a zero; an observed zero shows 0.
import { occurred, keyOf, normKey, noonOf } from './evidence.js';
import { weekOf, legacyMonthOf, monthOf } from './periods.js';
import { usable } from './boardstate.js'; // read-only: the board owner's rule for which saved rank may be shown

const AREAS = ['nutrition', 'workout', 'recovery', 'activity'];
// [J] a saved rank older than this is shown with its time ("as of 09:10"), never as if it were live.
export const STALE_MS = 6 * 3600e3;

/** The newest valid time among the records behind the score (what "Updated" means). */
export function lastUpdate(S = {}, now = Date.now()) {
  const ts = [];
  for (const s of S.sessions || []) if (s && !s.demo && occurred(s.at, now) === 'ok') ts.push(s.at);
  for (const e of S.food?.log || []) if (e && occurred(e.at, now) === 'ok') ts.push(e.at);
  for (const r of S.readiness || []) if (r && occurred(r.at, now) === 'ok') ts.push(r.at);
  for (const c of S.calm || []) if (c && occurred(c.at, now) === 'ok') ts.push(c.at);
  for (const k of Object.keys(S.food?.steps || {})) { const n = normKey(k); if (n && n <= keyOf(now)) ts.push(Math.min(now, noonOf(n))); }
  return ts.length ? Math.max(...ts) : null;
}
/** Entries a few minutes ahead of the phone's clock (another device, or a watch): waiting, not counted yet. */
export const pendingCount = (S = {}, now = Date.now()) => [...(S.sessions || []), ...(S.food?.log || []), ...(S.readiness || [])].filter(x => x && occurred(x.at, now) === 'pending').length;

const ago = (t, now) => {
  if (t == null) return null;
  const m = Math.round((now - t) / 6e4);
  if (m < 2) return 'just now'; if (m < 60) return `${m} min ago`;
  if (keyOf(t) === keyOf(now)) return new Date(t).toTimeString().slice(0, 5);
  const h = Math.round(m / 60); return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
};

/** One saved standing for the current period, or why there isn't one. b: { period, rank, players, at, uid, coach, gap }.
 *  19 Dec 2026 (QK final brief §4): when the account is known (who.uid defined), a rank saved under another account or
 *  coach community is never shown (js/boardstate.js usable); the gap line comes only with a usable rank. */
export function standing(b, periodId, now = Date.now(), who = {}) {
  if (!b || !b.rank || b.period !== periodId) return { rank: null, players: null, stale: false, why: b && b.rank && b.period !== periodId ? 'new-period' : 'none' };
  if (who.uid !== undefined && !usable(b, { period: periodId, uid: who.uid, coach: who.coach })) return { rank: null, players: null, stale: false, why: 'other-account' };
  return { rank: b.rank, players: b.players || null, score: Number.isFinite(b.score) ? b.score : null, gap: typeof b.gap === 'string' ? b.gap : '',
    stale: now - (b.at || 0) > STALE_MS, at: b.at || null, asOf: ago(b.at, now) };
}

/**
 * ctx = { S, scores (allScores), wins (dayWins today), winsLine, week (weekScore this week), next ({eyebrow,line}),
 *         now, connected (joined a coach community), season: 'legacy' | 'calendar', tz, uid (signed-in account, or null),
 *         online (false when the phone says it is offline) }
 */
export function homeSummary(ctx = {}) {
  const { S = {}, scores = {}, week = null, next = null, now = Date.now(), connected = false, season = 'legacy', tz } = ctx;
  const who = 'uid' in ctx ? { uid: ctx.uid || null, coach: S.cloud?.coach || null } : {};
  const h = scores.health || {}, have = AREAS.filter(k => scores[k]?.score != null);
  const prefs = S.prefs || {}, todayAsked = (S.readiness || []).some(r => r && occurred(r.at, now) === 'ok' && keyOf(r.at) === keyOf(now));
  const ring = h.score != null
    ? { state: 'score', score: h.score, band: h.band?.id || 'none', title: 'Your progress · 7 days', coverage: `${have.length} of ${AREAS.length} areas` }
    : { state: 'starting', score: null, band: 'none', title: 'Building your baseline', coverage: `${have.length} of ${AREAS.length} areas`,
      start: !todayAsked ? 'Answer “How do you feel today?” below' : !(S.food?.log || []).length ? 'Log one meal today' : 'Log a meal or a workout: two areas give you a score' };
  ring.updated = ago(lastUpdate(S, now), now);
  ring.pending = pendingCount(S, now);

  // Standings: points are always the phone's own (private mode stays useful); ranks only from a saved board reply
  // for THIS period, labelled with their time when older than a few hours.
  const wk = weekOf(now, tz), mo = season === 'calendar' ? monthOf(now, tz) : legacyMonthOf(now, tz);
  const joined = ['anonymous', 'named'].includes(S.profile?.compConsent);
  const standings = prefs.hideCompetition ? { hidden: true } : {
    private: !connected || !joined || !!prefs.hideRank, // brief §3: private by default, rank can be hidden
    // 19 Dec 2026 (QK final brief §4): why it is private, so each state reads differently on Home.
    state: !connected ? 'unlinked' : !joined ? 'private' : prefs.hideRank ? 'rank-hidden' : 'joined',
    online: ctx.online !== false,
    week: { points: week?.score ?? null, ...standing(S.board?.week, wk.id, now, who), period: wk.id, label: 'This week', dates: wk.label || '' },
    month: { ...standing(S.board?.month, mo.id, now, who), period: mo.id, label: 'This month', dates: mo.label || '' },
  };
  const wins = ctx.winsLine || { count: 0, line: '', top: [] };
  // One acknowledgement computed from records (js/acts.js walkLine), folded into the card: never a new row of tiles.
  const ack = ctx.walk?.text ? { text: ctx.walk.text, action: ctx.walk.action || null, key: ctx.walk.key, why: ctx.walk.why || null } : null;
  return { ring, wins, ack, standings, next: next ? { eyebrow: next.eyebrow, line: next.line } : null, open: !!prefs.scoreOpen };
}

/** The standings row as words (used by the card and by VoiceOver labels). */
export function standingsText(st) {
  if (!st || st.hidden) return null;
  const w = st.week, m = st.month;
  const wk = `This week ${w.points ?? '–'} pts${!st.private && w.rank ? ` · #${w.rank}${w.players ? ` of ${w.players}` : ''}` : ''}`;
  const mo = st.private ? 'Private · points only' : m.rank ? `This month #${m.rank}` : 'This month: rank after your next sync';
  return { week: wk + (!st.private && w.rank && w.stale ? ` (as of ${w.asOf})` : ''), month: mo + (!st.private && m.rank && m.stale ? ` (as of ${m.asOf})` : '') };
}

/* ---------- Home's score grid and "My standing" as data (QK final brief §4, 19 Dec 2026) ----------
   Eight tiles in one compact grid: Health, Nutrition, Activity, Workout, Sleep, Recovery, Brain, Fitness Age. No new
   metric is invented: each value is the existing score (js/scores.js allScores, js/brain.js brainScore), Sleep is the
   average of the hours typed on the morning card (the same nights Brain and Recovery read), Fitness Age is the dated
   estimate. Missing shows a dash and one useful action; 0 shows only for an observed 0. Each tile says where the number
   comes from, its time window, one reason, one action and where to correct it. */
export const TILE_KEYS = Object.freeze(['health', 'nutrition', 'activity', 'workout', 'sleep', 'recovery', 'brain', 'fitness']);
const AREA_NAME = { nutrition: 'Nutrition', workout: 'Workout', recovery: 'Recovery', activity: 'Activity' };
// Where each score's records are entered or corrected. attrs are the app's own routing attributes (js/app.js).
const ROUTE = {
  nutrition: { label: 'Open Nutrition', attr: 'data-tabgo="food"', fix: 'Edit or remove a meal in Nutrition\'s food diary.' },
  activity: { label: 'See steps in Nutrition', attr: 'data-tabgo="food"', fix: 'Steps come from Apple Health or Health Connect; correct them there.' },
  workout: { label: 'Open Training', attr: 'data-tabgo="train"', fix: 'Fix or delete a session from Training\'s calendar.' },
  recovery: { label: 'Answer “How do you feel today?”', attr: 'data-scrollto="#readyCard"', fix: 'Change today\'s answer on the same card (Change).' },
  sleep: { label: 'Answer “How do you feel today?”', attr: 'data-scrollto="#readyCard"', fix: 'Change today\'s hours on the same card (Full check-in).' },
  brain: { label: 'Open Mind', attr: 'data-tabgo="brain"', fix: 'Sessions and drills are listed in Mind; remove one there.' },
  fitness: { label: 'Review Fitness Age', attr: 'data-go="fitage"', fix: 'Re-enter your measurements on the Fitness Age page.' },
};
const finite = v => (v != null && Number.isFinite(+v) ? +v : null);
/**
 * scores = allScores(S); brain = brainScore(S). Returns the tiles in TILE_KEYS order (Fitness Age left out when the
 * member hid it). Each tile: { key, name, value (number|null), text (what the tile shows), unit, label (screen reader),
 * band ('good'|'mid'|'low'|'none'|'plain'), source, window, reason, action { label, attr, line }, fix (correction route) }.
 */
export function scoreTiles(scores = {}, brain = {}, S = {}) {
  const tiles = [];
  const ring = (key, name, v, source) => {
    const n = finite(v?.score), route = ROUTE[key] || null;
    tiles.push({ key, name, value: n, text: n == null ? '–' : String(n), unit: '', label: `${name}, ${n == null ? 'no data yet' : `${n} out of 100`}`,
      band: n == null ? 'none' : v?.band?.id || (n >= 75 ? 'good' : n >= 50 ? 'mid' : 'low'), source, window: 'Last 7 days',
      reason: v?.why || '', action: route ? { ...route, line: v?.fix || '' } : null, fix: route?.fix || '' });
  };
  const h = scores.health || {}, weak = h.weakest && ROUTE[h.weakest];
  ring('health', 'Health', h, 'Combines your Nutrition, Workout, Recovery and Activity scores; two of them are needed.');
  tiles[0].action = { label: weak ? `Open ${AREA_NAME[h.weakest]}` : 'Answer “How do you feel today?”', attr: weak ? weak.attr : ROUTE.recovery.attr, line: h.fix || '' };
  tiles[0].fix = 'Correct the area it comes from: tap that score.';
  ring('nutrition', 'Nutrition', scores.nutrition, 'Meals you logged as eaten in Nutrition. A plan alone does not count.');
  ring('activity', 'Activity', scores.activity, 'Daily steps against your step goal.');
  ring('workout', 'Workout', scores.workout, 'Sessions and check-ins you logged, form from the camera, and your strength trend.');
  // Sleep: hours, not a score. One figure per wake day over the last 7 days (js/daily-inputs.js sleepWindow, via
  // brain.detail.sleep; 2 days needed): a night your watch, ring or phone recorded counts without typing it again, hours
  // you typed fill the nights with no recording; a recorded night is replaced only by your explicit correction (QK decision D,
  // 20 Dec 2026, js/daily-inputs.js resolveSleepDay); the two are never added (journey brief check 18, 19 Dec 2026).
  // 28 Dec 2026: one night shows that night's hours, said as one night, never as an average.
  const sw = brain?.detail?.sleep || null, avg = finite(brain?.detail?.sleepH), one = avg == null ? finite(sw?.one) : null, sh = avg ?? one;
  const n = sw?.nights ?? null, cover = n != null ? `${n} of the last ${sw.days || 7} nights` : 'the nights you entered';
  const srcText = { recorded: 'Nights your watch, ring or phone recorded (Apple Health or Health Connect).', reported: 'Hours of sleep you typed on the morning card.',
    mixed: 'Nights your device recorded, and hours you typed on the morning card for nights it did not record. If you correct a recorded night on the morning card, your figure replaces it for that day; the two are never added.' }[sw?.src] || 'Hours of sleep you typed on the morning card, or nights your watch, ring or phone recorded.';
  const how = { recorded: ' recorded by your device', reported: ' you entered', mixed: ' (device nights and hours you entered)' }[sw?.src] || '';
  tiles.push({ key: 'sleep', name: 'Sleep', value: sh, text: sh == null ? '–' : String(sh), unit: sh == null ? '' : 'h',
    label: `Sleep duration, ${sh == null ? 'no data yet' : one != null ? `${one} hours, one night so far` : `about ${sh} hours a night`}`, band: 'plain',
    source: `${srcText} Duration only, not sleep quality.`, window: one != null ? 'One night so far' : `Last 7 days, average of ${cover}`,
    reason: sh == null ? 'Enter your hours, or connect a watch, ring or phone that records sleep, to see this.' : one != null ? `${one} hours, one night so far${how}.` : `About ${sh} hours a night over ${cover}${how}.`,
    action: { ...ROUTE.sleep, line: sh == null ? 'Add your hours on the morning card.' : '' },
    fix: sw?.src === 'recorded' || sw?.src === 'mixed' ? 'If last night\'s recorded sleep is wrong, change the hours on the morning card (Full check-in): your figure replaces the device night for that day, never adds to it. Older nights come from Apple Health or Health Connect; correct them there.' : ROUTE.sleep.fix });
  // 22 Dec 2026 (QK decision): full check-ins only; a one-tap shapes today's plan but not this weekly number.
  ring('recovery', 'Recovery', scores.recovery, 'Your full morning check-ins (all four questions: sleep, tiredness, stress, soreness). One-tap answers shape today\'s plan but do not count here.');
  const bn = finite(brain?.score);
  tiles.push({ key: 'brain', name: 'Brain', value: bn, text: bn == null ? '–' : String(bn), unit: '', label: `Brain habits, ${bn == null ? 'no data yet' : `${bn} out of 100`}`,
    band: bn == null ? 'none' : bn >= 75 ? 'good' : bn >= 50 ? 'mid' : 'low',
    source: 'A habit measure: days you moved, sleep hours, calm sessions, brain drills and lessons. It does not test memory or thinking.', window: 'Last 7 days',
    reason: bn == null ? 'No brain drill or lesson yet.' : 'How many of these habits you kept this week.', action: { ...ROUTE.brain, line: brain?.fix || '' }, fix: ROUTE.brain.fix });
  const fa = scores.fitness || {};
  if (!fa.hidden) {
    const age = finite(fa.age), date = fa.at ? new Date(fa.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    tiles.push({ key: 'fitness', name: 'Fitness age', value: age, text: age == null ? '–' : fa.group || '–', unit: fa.group ? 'group' : '', // 26 Dec 2026 (Longevity brief): the age group, never a whole-year age
      label: `Fitness age, ${age == null ? 'no estimate yet' : `${fa.previous ? 'previous estimate' : 'estimate'}, similar to the ${fa.group || 'unknown'} age group`}`, band: 'plain',
      source: 'The nearest age group for your estimated aerobic fitness, from your last Fitness Age check (waist, resting pulse and usual activity). It cannot measure cellular age.',
      window: fa.tested && date ? `Check on ${date}` : 'From your last check',
      reason: age == null ? 'Confirm your measurements on the Fitness Age page to get an estimate.' : fa.previous ? 'This estimate used an older activity question. Confirm your activity to update it.' : `Similar to healthy adults in the ${fa.group} group.${fa.needsUpdate ? ' It is due for an update.' : ''}`,
      action: { ...ROUTE.fitness, line: '' }, fix: ROUTE.fitness.fix });
  }
  return tiles;
}

/**
 * "My standing" as words (QK final brief §4). st = homeSummary().standings. Competition points are not health scores:
 * every line says "points". States are distinct: hidden (nothing on Home), unlinked, private, rank-hidden, offline,
 * stale (a saved rank with its time), unavailable (joined, but no rank saved for this period yet). Never a made-up rank.
 * Returns null when hidden, else { state, week: { head, line, gap }, month: { head, line }, action }.
 */
export function standingView(st) {
  if (!st || st.hidden) return null;
  const w = st.week || {}, m = st.month || {}, pts = w.points == null ? '–' : w.points;
  // "14 Dec – 20 Dec" → "14–20 Dec"; "Dec 2026" → "Dec" (the period stays labelled, in less room).
  const short = d => String(d || '').replace(/^(\d+) (\w+) – (\d+) \2$/, '$1–$3 $2').replace(/^(\w+) \d{4}$/, '$1');
  const wHead = w.dates ? `Week · ${short(w.dates)}` : 'This week', mHead = m.dates ? `Month · ${short(m.dates)}` : 'This month';
  const rank = p => `#${p.rank}${p.players ? ` of ${p.players}` : ''}`;
  const base = { week: { head: wHead, points: `${pts} points`, line: '', gap: '' }, month: { head: mHead, line: '' } };
  if (st.state === 'unlinked') return { ...base, state: 'unlinked', week: { ...base.week, line: 'Not ranked' }, month: { ...base.month, line: 'Not ranked' }, note: 'Join through your coach to see a rank.' };
  if (st.state === 'private') return { ...base, state: 'private', week: { ...base.week, line: 'Private · points only' }, month: { ...base.month, line: 'Private' }, note: 'Nobody sees you on a leaderboard.' };
  if (st.state === 'rank-hidden') return { ...base, state: 'rank-hidden', week: { ...base.week, line: 'Rank hidden' }, month: { ...base.month, line: 'Rank hidden' }, note: '' };
  const any = !!(w.rank || m.rank), offline = st.online === false;
  const stale = (w.rank && w.stale) || (m.rank && m.stale);
  const state = !any ? (offline ? 'offline' : 'unavailable') : stale ? 'stale' : offline ? 'offline' : 'current';
  const none = offline ? 'Offline' : 'Rank not available yet';
  const asOf = stale ? `Saved rank, as of ${(w.rank && w.stale ? w : m).asOf}.` : offline && any ? 'Saved rank, shown offline.' : offline ? 'Offline. Your rank shows when you are back online.' : '';
  return { ...base, state, note: asOf,
    week: { ...base.week, line: w.rank ? `${rank(w)}${offline ? ' · saved, offline' : w.stale ? ` · as of ${w.asOf}` : ''}` : none, gap: w.rank && w.gap ? w.gap : '' },
    month: { ...base.month, line: m.rank ? `${rank(m)}${m.score != null ? ` · ${m.score} points a week` : ''}${m.stale ? ` · as of ${m.asOf}` : ''}` : none } };
}
