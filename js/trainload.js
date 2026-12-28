// Training load across the gym AND running, in one place. Pure logic (no DOM); tested in tests/trainload.test.mjs.
// Evidence, and which numbers are research, convention or our judgement: docs/research/training-load-2026-12-14.md.
//
// What it works out
//   1. Session load = minutes × how hard it felt (0–10). Foster 2001 (PMID 11708692); the same scale works for
//      weights sessions (Day 2004, PMID 15142026). Gym, classes and runs are added together: one body, one total.
//   2. The week: total load, change against the week before, monotony (how alike the days were) and strain
//      (load × monotony). Foster 1998 (PMID 9662690).
//   3. This week against the last four (acute:chronic). Shown two ways: the last 7 days against the 3 weeks BEFORE
//      them (uncoupled, Lolli 2019, PMID 29101104) and with recent days weighted more (Williams 2017, PMID 27650255).
//      The ratio is a PROMPT, not a predictor: its link to injury is disputed (Impellizzeri 2020, PMID 32502973).
//      The app never says a ratio means injury or safety.
//   4. Fitness and fatigue trend: two running averages of daily load, slow (42 days) and fast (7 days), after
//      Banister's model (Morton 1990, PMID 2246166; limits in Busso 2003, PMID 12840641). The time constants are
//      convention and are not fitted to the person, so this is shown as a direction (building, holding, easing),
//      never as a score of fitness.
//
// Rules of use
//   - Unknown stays unknown: a session with no effort rating has no load. If too many are unrated, or there are
//     fewer than 4 weeks of history, the ratio and the trend are "not known yet", never guessed.
//   - Offer only. Nothing here changes a plan. js/running.js keeps its own limits (no run over 10% past the longest
//     recent run, weekly step 10% with a stop at 20%); this module can only suggest holding back, never going past them.
//   - A safety hold elsewhere always wins; this is the lowest-priority voice.

import { SPIKE } from './loadone.js'; // the app's ONE prompt threshold (1.3). ratioHigh below only changes the wording.
const DAY = 864e5;
export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;

export const TL = Object.freeze({
  acuteDays: 7, chronicDays: 28,
  minHistoryDays: 28,   // the ratio needs 4 weeks behind it (the chronic window)
  minChronic: 50,       // …and some training in them: under about 50 points a week the ratio is noise (js/load.js uses the same floor)
  minRatedShare: 0.8,   // 4 in 5 sessions need an effort rating, or the totals are too holed to compare [our judgement]
  ratioWatch: SPIKE,      // above the 0.8–1.3 band reported for team sports (Gabbett 2016, PMID 26758673) [contested: prompt only]
  ratioHigh: 1.5,       // the level that paper calls a spike [contested: prompt only]
  ratioLow: 0.8,
  weekJump: 0.3,        // a week 30% or more above the last: Nielsen 2014 (PMID 25155475) found more injuries in novice runners
                        // who raised distance over 30% in two weeks than in those under 10%. Applied here to load [our judgement]
  monotonyHigh: 2,      // days too alike [convention, from coaching use of Foster 1998; the paper gives no fixed cut-off in its abstract]
  fitnessDays: 42, fatigueDays: 7, // [convention]
  trendFlat: 0.05,      // fitness within ±5% over 14 days reads as "holding" [our judgement]
});

/** Load of one session in points (minutes × effort 0–10), or null when minutes or effort are not known. */
export function sessionLoad(s) {
  const m = +s?.minutes, e = +s?.rpe;
  return m > 0 && e > 0 && e <= 10 ? Math.round(m * e) : null;
}

/* ---------- Which records are the same session (25 Dec 2026, Digital Twin brief, requirement 13) ----------
 * Reproduced: a 30-minute run at effort 5 in the morning and a 30-minute gym session at effort 8 eleven hours later
 * counted as ONE session of 150 points (should be two, 390). The old rule called a rating and a run "the same session"
 * when they fell on the same calendar day with about the same minutes, whatever the sport and however far apart; and it
 * missed a run just before midnight rated just after it (two days, so counted twice).
 * Identity is now decided by time and sport, never by the calendar day:
 *   - a rating belongs to a run only when it is not marked as another sport (no kind, or a running kind), its minutes
 *     are about the run's (5 minutes or 20%, the tolerance already used here), and it was saved during the run or
 *     within ratingHours after or before it; one rating per run;
 *   - two run records are copies of one run (phone and watch) when they carry the same id, or their times overlap by
 *     copyOverlap of the shorter one: a person cannot be on two runs at once. The copy keeps the effort and distance
 *     either record has;
 *   - two ratings are one (a double tap, or a rating saved again to correct it) when they are for the same sport,
 *     within resaveMin of each other, with about the same minutes; the later one is kept.
 * Anything else is a separate session and is added. The windows are our judgement [J] (no published rule exists for
 * matching a phone record to a watch record); ratingHours is the 3 hours js/loadone.js already uses for "the same
 * session". Session load itself is unchanged: minutes × effort (Foster 2001, PMID 11708692). */
export const SAME = Object.freeze({ ratingHours: 3, copyOverlap: 0.5, resaveMin: 5 });
const MIN = 60e3, HOUR = 3600e3;
const aboutSame = (a, b) => Math.abs(a - b) <= Math.max(5, 0.2 * Math.max(a, b));
const sport = l => (/run/i.test(l.kind || '') ? 'run' : l.kind ? String(l.kind).toLowerCase() : '');
/** Are two run records copies of one run? */
export function sameRun(a, b) {
  if (a.id != null && b.id != null && a.id === b.id) return true;
  const over = Math.min(a.at + a.minutes * MIN, b.at + b.minutes * MIN) - Math.max(a.at, b.at);
  return over >= SAME.copyOverlap * Math.min(a.minutes, b.minutes) * MIN;
}
/** Is this rating the rating of that run? */
export function ratesRun(l, r) {
  const k = sport(l); if (k && k !== 'run') return false; // marked as another sport: never the run
  if (!aboutSame(r.minutes, +l.minutes || 0)) return false;
  const gap = l.at < r.at ? r.at - l.at : Math.max(0, l.at - (r.at + r.minutes * MIN));
  return gap <= SAME.ratingHours * HOUR;
}

/**
 * Every training session the app knows of, oldest first: [{ at, kind: 'gym'|'run'|'class', minutes, rpe, au }].
 * From S.loads (rated gym sessions and classes) and S.runs (recorded or imported runs; au is null with no effort).
 * Records of the same session are counted once (rules above); a merged entry carries `copies` (how many records).
 */
export function sessions(S, { now = Date.now() } = {}) {
  const runs = [];
  for (const r of (S?.runs || []).filter(r => r && !r.demo && r.at <= now && +r.movingSec > 0).slice().sort((a, b) => a.at - b.at)) {
    const x = { at: r.at, kind: 'run', minutes: Math.round(r.movingSec / 60), rpe: +r.rpe > 0 ? +r.rpe : null, km: r.distM > 0 ? r1(r.distM / 1000) : null, id: r.id ?? null };
    const twin = runs.find(y => sameRun(y, x));
    if (!twin) { runs.push(x); continue; }
    twin.copies = (twin.copies || 1) + 1; if (twin.rpe == null) twin.rpe = x.rpe; if (twin.km == null) twin.km = x.km; if (twin.id == null) twin.id = x.id;
  }
  const classAt = new Set((S?.classes || []).map(c => c.at));
  // Ratings, later copies replacing earlier ones of the same session.
  const loads = [];
  for (const l of (S?.loads || []).filter(l => l && l.at <= now).slice().sort((a, b) => a.at - b.at)) {
    const k = loads.findIndex(y => (l.id != null && y.id === l.id) || (sport(y) === sport(l) && Math.abs(y.at - l.at) <= SAME.resaveMin * MIN && aboutSame(+y.minutes || 0, +l.minutes || 0)));
    if (k < 0) loads.push({ ...l }); else loads[k] = { ...l, at: loads[k].at, copies: (loads[k].copies || 1) + 1 };
  }
  // Each run takes at most one rating: the nearest in time that qualifies. A run rated on the Ready screen instead of
  // on the run itself borrows that rating's effort.
  const used = new Set();
  for (const r of runs) {
    const gapOf = l => (l.at < r.at ? r.at - l.at : Math.max(0, l.at - (r.at + r.minutes * MIN)));
    const mine = loads.map((l, i) => ({ l, i })).filter(({ l, i }) => !used.has(i) && ratesRun(l, r)).sort((a, b) => gapOf(a.l) - gapOf(b.l))[0];
    if (!mine) continue;
    used.add(mine.i); if (r.rpe == null && +mine.l.rpe > 0) r.rpe = +mine.l.rpe;
  }
  const rated = loads.filter((_, i) => !used.has(i))
    .map(l => ({ at: l.at, kind: l.kind || (classAt.has(l.at) ? 'class' : 'gym'), minutes: +l.minutes || 0, rpe: +l.rpe > 0 ? +l.rpe : null, ...(l.copies ? { copies: l.copies } : {}) }));
  return [...rated, ...runs.map(({ id, ...r }) => r)].map(s => ({ ...s, au: sessionLoad(s) })).sort((a, b) => a.at - b.at);
}

/** Daily load for the `days` days ending today: [{ key, au, n, unrated }], oldest first. A rest day is a real 0. */
export function daily(list, now = Date.now(), days = TL.chronicDays) {
  const by = new Map();
  for (const s of list) { const k = dayKey(s.at), d = by.get(k) || { au: 0, n: 0, unrated: 0 }; d.n++; if (s.au == null) d.unrated++; else d.au += s.au; by.set(k, d); }
  const end = new Date(now); end.setHours(12, 0, 0, 0);
  return Array.from({ length: days }, (_, i) => { const k = dayKey(end.getTime() - (days - 1 - i) * DAY), d = by.get(k) || { au: 0, n: 0, unrated: 0 }; return { key: k, ...d }; });
}
const sum = a => a.reduce((x, y) => x + y, 0);

/** The last 7 days and the 7 before: load, change, monotony, strain, and the split between gym and running. */
export function week(list, now = Date.now()) {
  const d = daily(list, now, 14), cur = d.slice(7), prev = d.slice(0, 7);
  const load = sum(cur.map(x => x.au)), last = sum(prev.map(x => x.au)), mean = load / 7;
  const sd = Math.sqrt(sum(cur.map(x => (x.au - mean) ** 2)) / 7);
  // Monotony: mean daily load ÷ its day-to-day spread (Foster 1998). With one session, or none, it is not defined.
  const trained = cur.filter(x => x.au > 0).length;
  const monotony = trained >= 2 && sd > 0 ? r2(mean / sd) : null;
  const from = now - 7 * DAY, mine = list.filter(s => s.at > from && s.at <= now);
  const kind = k => sum(mine.filter(s => (k === 'gym' ? s.kind !== 'run' : s.kind === 'run')).map(s => s.au || 0));
  return { load, last, change: last >= TL.minChronic ? r2((load - last) / last) : null, monotony, strain: monotony == null ? null : Math.round(load * monotony),
    sessions: mine.length, unrated: mine.filter(s => s.au == null).length, gym: kind('gym'), run: kind('run'), days: cur.map(x => x.au) };
}

/**
 * This week against the weeks before. { known: false, reason: 'history'|'unrated'|'little' } or
 * { known: true, ratio (last 7 days ÷ the 21 days before, per week), ewma, acute, chronic, band: 'low'|'steady'|'up'|'high' }.
 */
export function ratio(list, now = Date.now()) {
  const from = now - TL.chronicDays * DAY, win = list.filter(s => s.at > from && s.at <= now);
  const first = list.length ? list[0].at : null;
  if (first == null || now - first < (TL.minHistoryDays - 1) * DAY) return { known: false, reason: 'history', days: first == null ? 0 : Math.floor((now - first) / DAY) + 1 };
  if (win.length && win.filter(s => s.au != null).length / win.length < TL.minRatedShare) return { known: false, reason: 'unrated', unrated: win.filter(s => s.au == null).length, of: win.length };
  const d = daily(list, now, TL.chronicDays).map(x => x.au);
  const acute = sum(d.slice(-TL.acuteDays)), chronic = sum(d.slice(0, -TL.acuteDays)) / 3; // per week, the 3 weeks before this one
  if (chronic < TL.minChronic) return { known: false, reason: 'little', acute, chronic: Math.round(chronic) };
  // Weighted version: recent days count more (Williams 2017). Seeded from the first day's load so it starts unbiased.
  const all = daily(list, now, Math.min(120, Math.floor((now - first) / DAY) + 1)).map(x => x.au);
  const ew = n => { const a = 2 / (n + 1); let v = all[0]; for (const x of all.slice(1)) v = a * x + (1 - a) * v; return v; };
  const eC = ew(TL.chronicDays), ewma = eC > 0 ? r2(ew(TL.acuteDays) / eC) : null;
  const rr = r2(acute / chronic);
  return { known: true, ratio: rr, ewma, acute, chronic: Math.round(chronic), band: rr >= TL.ratioHigh ? 'high' : rr > TL.ratioWatch ? 'up' : rr < TL.ratioLow ? 'low' : 'steady' };
}

/**
 * Fitness and fatigue as a direction. { known: false, reason } or
 * { known: true, fitness, fatigue, form (fitness − fatigue), trend: 'building'|'holding'|'easing', series: [{ key, fitness, fatigue }] }.
 * The numbers are in load points a day and mean nothing on their own; only the direction is for showing.
 */
export function fitnessFatigue(list, now = Date.now()) {
  const first = list.length ? list[0].at : null;
  if (first == null || now - first < (TL.minHistoryDays - 1) * DAY) return { known: false, reason: 'history' };
  const rated = list.filter(s => s.au != null).length / list.length;
  if (rated < TL.minRatedShare) return { known: false, reason: 'unrated' };
  const n = Math.min(180, Math.floor((now - first) / DAY) + 1), d = daily(list, now, n);
  const kf = 1 - Math.exp(-1 / TL.fitnessDays), kg = 1 - Math.exp(-1 / TL.fatigueDays);
  // Both start from the average of the first 4 weeks, as if the person had trained that way before the log began
  // [our judgement]. Starting from zero would read every new user as "building" for months.
  const seed = sum(d.slice(0, 28).map(x => x.au)) / Math.min(28, d.length);
  let fit = seed, fat = seed; const series = [];
  for (const x of d) { fit += (x.au - fit) * kf; fat += (x.au - fat) * kg; series.push({ key: x.key, fitness: r1(fit), fatigue: r1(fat) }); }
  const then = series[Math.max(0, series.length - 15)].fitness, ch = then > 0 ? (fit - then) / then : fit > 0 ? 1 : 0;
  return { known: true, fitness: r1(fit), fatigue: r1(fat), form: r1(fit - fat), trend: ch > TL.trendFlat ? 'building' : ch < -TL.trendFlat ? 'easing' : 'holding', series: series.slice(-56) };
}

export const CAVEAT = 'This compares your own weeks. It is a prompt to look at your plan, not a prediction: research does not agree that any ratio predicts injury.';
export const TREND_NOTE = 'A trend, not a measurement: it only knows minutes and how hard you said each session felt.';
const pct = v => `${Math.round(Math.abs(v) * 100)}%`;

/**
 * Everything, with plain words. level: 'unknown' | 'ok' | 'low' | 'watch' | 'high'.
 * why: the facts behind the level, in words. Nothing here changes a plan.
 */
export function summary(S, { now = Date.now() } = {}) {
  const list = sessions(S, { now }), w = week(list, now), r = ratio(list, now), ff = fitnessFatigue(list, now);
  const why = [];
  let level = 'ok';
  if (!list.length) return { level: 'unknown', known: false, why: [], week: w, ratio: r, fitness: ff, line: 'No sessions with a time and an effort rating yet, so training load is not known.', caveat: CAVEAT };
  if (r.known && r.band === 'high') { level = 'high'; why.push(`this week's training load is ${r.ratio} times your usual week`); }
  else if (r.known && r.band === 'up') { level = 'watch'; why.push(`this week's training load is ${r.ratio} times your usual week`); }
  if (w.change != null && w.change >= TL.weekJump) { if (level === 'ok') level = 'watch'; why.push(`it is ${pct(w.change)} above last week`); }
  if (w.monotony != null && w.monotony >= TL.monotonyHigh && w.load >= TL.minChronic) { if (level === 'ok') level = 'watch'; why.push('your days this week were very alike, with no easy day between the hard ones'); }
  if (level === 'ok' && r.known && r.band === 'low') { level = 'low'; why.push(`this week is lighter than your usual week (${r.ratio} times)`); }
  const known = r.known || w.change != null;
  if (!known && level === 'ok') level = 'unknown';
  const need = r.known ? '' : r.reason === 'unrated' ? ` ${r.unrated} of your last ${r.of} sessions have no effort rating, so this week cannot be compared with your usual week yet.`
    : r.reason === 'little' ? ' There is too little training in the last 4 weeks to compare this week with.' : ` The comparison with your usual week starts after 4 weeks of sessions (${r.days || 0} days so far).`;
  const head = level === 'high' ? 'Training load is well up' : level === 'watch' ? 'Training load is up' : level === 'low' ? 'A lighter week' : level === 'unknown' ? 'Training load: not enough to go on yet' : 'Training load is steady';
  const line = `${head}${why.length ? ': ' + why.join('; ') : ''}.${need}`;
  return { level, known, why, week: w, ratio: r, fitness: ff, line, caveat: CAVEAT, split: w.load > 0 ? { gym: Math.round(100 * w.gym / w.load), run: Math.round(100 * w.run / w.load) } : null };
}

/**
 * For the running week: an OFFER to hold back, never to add. Null when load is steady, low or not known.
 * week: a running week from js/running.js runningWeek ({ days: [{ at, items: [{ kind: 'run', type?, title, km, done }] }] }).
 * lastLongKm: the longest run of the 7 days before (or null). cap: the running plan's own limit for one run (or null).
 * @returns null or { level, suggestLongKm, runs: [{ key, title, km, suggestKm }], note, caveat }
 */
export function runOffer(S, wk, { now = Date.now(), cap = null } = {}) {
  const sm = summary(S, { now }); if (sm.level !== 'high' && sm.level !== 'watch') return null;
  const from = now - 7 * DAY, lastLong = Math.max(0, ...(S?.runs || []).filter(r => r && !r.demo && r.at > from - 7 * DAY && r.at <= from && r.distM > 0).map(r => r.distM / 1000));
  const todo = (wk?.days || []).flatMap(d => (d.items || []).filter(it => it.kind === 'run' && !it.done && d.at + DAY > now && it.km > 0));
  if (!todo.length) return null;
  const longest = todo.reduce((a, b) => (b.km > a.km ? b : a));
  // Hold the longest run at last week's longest (when there was one and it is shorter); never above the plan's own cap.
  let hold = lastLong > 0 ? Math.min(longest.km, Math.floor(lastLong * 10) / 10) : longest.km;
  if (cap > 0) hold = Math.min(hold, cap);
  const runs = hold < longest.km ? [{ key: longest.key, title: longest.title, km: longest.km, suggestKm: Math.max(1, hold) }] : [];
  const hard = todo.filter(it => it.band && it.band !== 'easy').length;
  const what = sm.level === 'high'
    ? (runs.length ? `You could keep ${longest.title.toLowerCase()} at ${runs[0].suggestKm} km this week instead of ${longest.km} km` : 'You could keep this week\'s runs as planned and add nothing extra') + (hard > 1 ? ', and swap one hard run for an easy one' : '')
    : (runs.length ? `If you feel flat, keeping ${longest.title.toLowerCase()} at ${runs[0].suggestKm} km is a fair choice` : 'If you feel flat, an easy day between hard ones is a fair choice');
  return { level: sm.level, suggestLongKm: runs.length ? runs[0].suggestKm : null, runs, note: `${sm.line} ${what}. Your choice: the plan does not change by itself.`, caveat: CAVEAT };
}

/** One signal for the daily brain (js/brain-*.js reads it; this module never calls the brain). */
export function brainSignal(S, { now = Date.now() } = {}) {
  const sm = summary(S, { now });
  return { id: 'trainload', known: sm.known, level: sm.level, ratio: sm.ratio.known ? sm.ratio.ratio : null, weekChange: sm.week.change, monotony: sm.week.monotony,
    trend: sm.fitness.known ? sm.fitness.trend : null, line: sm.line, why: sm.why, offerOnly: true, evidence: 'docs/research/training-load-2026-12-14.md' };
}
