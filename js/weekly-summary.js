// Weekly client summary for the coach dashboard: a few short lines per client about the last 7 days, e.g.
// "Trained 3 of 4 planned days." "Skipped 2 leg days." "Protein under target on 5 of 6 logged days."
// Built only from logged numbers (pure function, unit tested in tests/weekly-summary.test.mjs). Every line carries
// the facts behind it, so the coach can tap through to the numbers. Missing data is said as missing
// ("No food logged on 3 days"), never guessed.
//
// Optional inputs other features may add later are read when present and skipped when absent:
//   checkin { note, reasons: ['sick', 'travelling', 'shaadi', …], at }   (weekly check-in note), or the nutrition
//     check-in note { reasons: [id], labels: [text], text, at, held }   (food_week.checkin.note / .last.note)
//   patterns [{ tag, label, outcome: 'weight'|'feel'|'sleep'|'kcal', line }]  (food_week.patterns, top 4)
//   painFlags [{ at, ex, joint }]  or  sets with { pain | painFlag, joint } (per-exercise joint-pain flags)
//   habitStats { per: [{ label, done, possible }], done, possible, rate, streak }  (js/habits.js habitStats)

import { classifyRow } from './fooddays.js';
const D = 864e5;
export const dayKey = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const ms = x => (typeof x === 'number' ? x : Date.parse(x));
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const short = k => { const d = new Date(k + 'T12:00:00'); return `${WD[d.getDay()]} ${d.getDate()}`; };
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const LEGS = new Set(['Quads', 'Hamstrings', 'Glutes', 'Calves']);
const UPPER = new Set(['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms']);
const LOSE = new Set(['lose', 'lean']), GAIN = new Set(['muscle', 'mass', 'physique', 'powerbuild', 'glutes']), KEEP = new Set(['recomp']);
const LEVEL_WEIGHT = { bad: 3, warn: 1, info: 0, good: 0 };
/** Complete food days needed before protein or calories are judged against target (as js/weekly.js `enough`). */
export const MIN_COMPLETE_DAYS = 3;

/**
 * How much of the week habit numbers rest on (js/habits.js habitStats day states): { n, m } = days with any habit
 * known / days with any habit due. Unknown days (no tick, no reading, a stopped feed) are never misses. Null for stats
 * without day states (older shape), so nothing is guessed.
 */
export function habitCoverage(hs) {
  const due = new Set(), known = new Set();
  for (const h of hs?.per || []) for (const [k, st] of Object.entries(h?.states || {})) { due.add(k); if (st !== 'unknown') known.add(k); }
  return due.size ? { n: known.size, m: due.size } : null;
}
/** "logged on 5 of 7 days", or '' when unknown. */
export const coverageText = c => (c ? `logged on ${c.n} of ${plural(c.m, 'day')}` : '');
/** One habit's coverage, from habitStats per[i]: "logged on 5 of 7 days", or ''. */
export const habitCoverageText = h => (Number.isFinite(h?.observed) && Number.isFinite(h?.possible) && h.possible ? coverageText({ n: h.observed, m: h.possible }) : '');

/** 'legs' | 'upper' | null (mixed or unknown) for a day's exercises, by each exercise's main muscle. */
export function dayRegion(exIds = [], muscleOf = () => null) {
  const ms = exIds.map(muscleOf).filter(Boolean); if (!ms.length) return null;
  const legs = ms.filter(m => LEGS.has(m)).length, up = ms.filter(m => UPPER.has(m)).length;
  return legs / ms.length >= 0.5 ? 'legs' : up / ms.length >= 0.5 ? 'upper' : null;
}

/** How many leg / upper-body days a programme plans per week: { legs, upper, days }. */
export function plannedRegions(program, muscleOf) {
  if (!program?.plan?.length) return null;
  const per = (program.days || program.plan.length) / program.plan.length, out = { legs: 0, upper: 0, days: program.days || program.plan.length };
  for (const day of program.plan) { const r = dayRegion((day.items || []).map(it => (Array.isArray(it) ? it[0] : it?.ex)), muscleOf); if (r) out[r] += per; }
  return out;
}

/**
 * @param x {
 *   name, goal, weeklyGoal, planDays: [weekday 0–6], sets: [{ at, ex, name }], muscleOf: ex → muscle,
 *   regions: plannedRegions(...) | null, food: [{ at: 'YYYY-MM-DD', kcal, protein }], target: { kcal, protein } | null,
 *   weightPerWeek, signals: { sleepH, rough, mornings } | null, sleep: { avg7, n7, avg28, n28 } | null (profiles.sleep), care: { pain: [], rough7 } | null, lastSeen,
 *   checkin, painFlags, habitStats, patterns: [{ tag, label, outcome, line }]
 * }
 * @returns { name, lines: [{ id, level, text, facts: [[label, value]] }], score, headline }
 */
export function weeklySummary(x = {}, { now = Date.now() } = {}) {
  const lines = [], add = (id, level, text, facts = []) => lines.push({ id, level, text, facts });
  const keys = Array.from({ length: 7 }, (_, i) => dayKey(now - (6 - i) * D)), todayK = keys[6], inWeek = k => keys.includes(k);
  const sets = (x.sets || []).map(s => ({ ...s, at: ms(s.at) })).filter(s => Number.isFinite(s.at) && inWeek(dayKey(s.at)));
  const byDay = {}; for (const s of sets) (byDay[dayKey(s.at)] ||= []).push(s);
  const trained = keys.filter(k => byDay[k]);

  // 1. Training days: planned weekdays in the last 7 days (today only once trained, the day isn't over), else the weekly goal.
  const planDays = (x.planDays || []).filter(d => d >= 0 && d <= 6);
  let planned, plannedKeys = null;
  if (planDays.length) { plannedKeys = keys.filter(k => planDays.includes(new Date(k + 'T12:00:00').getDay()) && (k !== todayK || byDay[k])); planned = plannedKeys.length; }
  else planned = x.weeklyGoal || null;
  const tFacts = [['Days trained', trained.length ? trained.map(short).join(', ') : 'none'], ['Sets logged', String(sets.length)]];
  if (plannedKeys) tFacts.unshift(['Planned days', plannedKeys.length ? plannedKeys.map(short).join(', ') : 'none so far']);
  else if (planned) tFacts.unshift(['Weekly goal', `${planned} days`]);
  if (planned) {
    // A planned day with nothing logged is "not logged", never "missed": silence is not a skip (13 Dec 2026 review,
    // coach.md C4).
    const unlogged = plannedKeys ? plannedKeys.filter(k => !byDay[k]) : [];
    if (unlogged.length) tFacts.push(['Planned days not logged', unlogged.map(short).join(', ')]);
    add('training', trained.length >= planned ? 'good' : trained.length >= planned - 1 ? 'warn' : 'bad', `Trained ${trained.length} of ${planned} planned days.`, tFacts);
  } else if (plannedKeys) add('training', 'info', `Trained ${plural(trained.length, 'day')}; no planned day has passed yet.`, tFacts);
  else add('training', trained.length ? 'info' : 'warn', trained.length ? `Trained ${plural(trained.length, 'day')}.` : 'No training logged.', tFacts);

  // 2. Leg / upper-body days skipped, against the programme (scaled to the planned days in this window).
  if (x.regions && x.muscleOf && planned && trained.length) { // nothing trained: the training line already says it
    const scale = planned / (x.regions.days || planned);
    for (const r of ['legs', 'upper']) {
      const want = Math.round(x.regions[r] * scale); if (!want) continue;
      const doneK = trained.filter(k => dayRegion(byDay[k].map(s => s.ex), x.muscleOf) === r), skipped = want - doneK.length;
      if (skipped > 0) add(`skip-${r}`, 'warn', `Skipped ${plural(skipped, r === 'legs' ? 'leg day' : 'upper-body day')}.`, [[`${r === 'legs' ? 'Leg' : 'Upper-body'} days planned`, String(want)], ['Done', doneK.length ? doneK.map(short).join(', ') : 'none']]);
    }
  }

  // 3. Joint-pain flags (from sets or a separate list) and sore areas the client marked.
  const flags = [...(x.painFlags || []).filter(f => Number.isFinite(ms(f.at)) && inWeek(dayKey(ms(f.at)))), ...sets.filter(s => s.pain || s.painFlag).map(s => ({ at: s.at, ex: s.name || s.ex, joint: s.joint || s.pain }))]
    .map(f => ({ ...f, at: ms(f.at) })).filter(f => Number.isFinite(f.at) && inWeek(dayKey(f.at))).sort((a, b) => a.at - b.at);
  if (flags.length) {
    const what = [...new Set(flags.map(f => [typeof f.joint === 'string' ? f.joint : '', f.ex ? `(${f.ex})` : ''].filter(Boolean).join(' ')).filter(Boolean))];
    add('pain', 'bad', `Pain flagged ${plural(flags.length, 'time')}${what.length ? `: ${what.slice(0, 3).join(', ')}` : ''}.`, flags.slice(0, 8).map(f => [short(dayKey(f.at)), [f.joint, f.ex].filter(v => typeof v === 'string').join(' · ') || 'flagged']));
  }
  if (x.care?.pain?.length) add('sore', 'warn', `Marked sore: ${x.care.pain.join(', ')}.`, [['Sore areas', x.care.pain.join(', ')]]);

  // 4. Food: days logged, protein and calories against target.
  const food = (x.food || []).map(f => ({ ...f, k: typeof f.at === 'string' ? f.at.slice(0, 10) : dayKey(f.at) })).filter(f => inWeek(f.k) && (f.kcal > 0 || f.items?.length > 0)); // food logged without calorie figures is still food logged (audit J12)
  const logged = new Set(food.map(f => f.k)), notLogged = keys.filter(k => !logged.has(k));
  // Protein and calories compare only complete days, the same rule as the member's own report (js/weekly.js): not
  // marked "I didn't log everything" (row.incomplete) and enough logged to look like a whole day. With fewer than
  // MIN_COMPLETE_DAYS there is no under-target warning (13 Dec 2026 review, coach.md C2: "1 of 1 logged day, 5 g").
  // 19 Dec 2026 (Phase 5): the one shared rule, js/fooddays.js classifyRow (same thresholds). A day the client marked
  // is "Partly logged"; a small unmarked day (or one from a server that cannot store the mark) "May not be fully logged".
  const dayOf = k => { const rows = food.filter(f => f.k === k); if (!rows.length) return { status: 'none' };
    const tot = key => (rows.some(f => f[key] != null) ? rows.reduce((a, f) => a + (+f[key] || 0), 0) : null); // unknown stays unknown (audit J12)
    const row = { kcal: tot('kcal'), protein: tot('protein'), items: rows.flatMap(f => f.items || []),
      ...(rows.some(f => 'incomplete' in f) ? { incomplete: rows.some(f => f.incomplete === true) } : {}) };
    return classifyRow(row, { target: x.target?.kcal || null }); };
  const statusOf = k => dayOf(k).status, proteinKnown = k => dayOf(k).proteinKnown === true;
  const complete = k => statusOf(k) === 'complete';
  if (!logged.size) add('food', 'warn', 'No food logged this week.', [['Days with food logged', '0 of 7']]);
  else {
    if (notLogged.length) add('food', notLogged.length >= 3 ? 'warn' : 'info', `No food logged on ${plural(notLogged.length, 'day')}.`, [['Days logged', `${logged.size} of 7`], ['Not logged', notLogged.map(short).join(', ')]]);
    const days = keys.filter(k => logged.has(k) && complete(k)).map(k => ({ k, kcal: food.filter(f => f.k === k).reduce((a, f) => a + (+f.kcal || 0), 0), protein: food.filter(f => f.k === k).reduce((a, f) => a + (+f.protein || 0), 0) }));
    const partial = keys.filter(k => logged.has(k) && statusOf(k) === 'partial'), unsure = keys.filter(k => logged.has(k) && !complete(k) && statusOf(k) !== 'partial');
    const pDays = days.filter(d => proteinKnown(d.k)); // days whose protein is fully known
    const tp = x.target?.protein, tk = x.target?.kcal;
    if (days.length < MIN_COMPLETE_DAYS) {
      add('food-partial', 'info', `${plural(days.length, 'complete day')} logged; protein and calories are compared from ${MIN_COMPLETE_DAYS}.`,
        [['Complete days', `${days.length} of ${MIN_COMPLETE_DAYS} needed`], ...(partial.length ? [['Partly logged', partial.map(short).join(', ')]] : []), ...(unsure.length ? [['May not be fully logged', unsure.map(short).join(', ')]] : [])]);
    } else if (tp && pDays.length < MIN_COMPLETE_DAYS) {
      add('protein', 'info', `Protein is known on ${pDays.length} of ${plural(days.length, 'logged day')}; it is compared from ${MIN_COMPLETE_DAYS}.`, [['Protein not known', days.filter(d => !pDays.includes(d)).map(d => short(d.k)).join(', ')]]);
    } else if (tp) {
      const under = pDays.filter(d => d.protein < tp * 0.9);
      add('protein', under.length === 0 ? 'good' : under.length / pDays.length > 0.5 ? 'warn' : 'info',
        under.length ? `Protein under target on ${under.length} of ${plural(pDays.length, 'logged day')}.` : `Protein on target on all ${plural(pDays.length, 'logged day')}.`,
        [['Target', `${Math.round(tp)} g (under = below ${Math.round(tp * 0.9)} g)`], ...pDays.map(d => [short(d.k), `${Math.round(d.protein)} g`])]);
    } else if (pDays.length) add('protein', 'info', 'No protein target set yet.', [['Average protein', `${Math.round(pDays.reduce((a, d) => a + d.protein, 0) / pDays.length)} g a day`]]);
    if (tk && days.length >= MIN_COMPLETE_DAYS) {
      const within = days.filter(d => Math.abs(d.kcal - tk) <= tk * 0.1);
      add('kcal', within.length / days.length >= 0.7 ? 'good' : 'info', `Calories within 10% of target on ${within.length} of ${plural(days.length, 'logged day')}.`,
        [['Target', `${Math.round(tk)} kcal`], ...days.map(d => [short(d.k), `${Math.round(d.kcal)} kcal`])]);
    }
  }

  // 5. Weight trend against the goal.
  const w = x.weightPerWeek, wTxt = v => `${v > 0 ? '+' : ''}${v} kg/week`;
  if (w == null || !Number.isFinite(+w)) add('weight', 'info', 'No weight trend yet (not enough weigh-ins).', [['Weight trend', 'not enough weigh-ins']]);
  else {
    const g = x.goal, f = [['Weight trend', wTxt(w)], ['Goal', g || 'not set']];
    if (LOSE.has(g)) {
      if (w <= -0.1 && w >= -1) add('weight', 'good', `Weight trend on track for fat loss (${wTxt(w)}).`, [...f, ['On track', '-0.1 to -1.0 kg/week']]);
      else if (w < -1) add('weight', 'warn', `Weight dropping faster than 1 kg a week (${wTxt(w)}).`, [...f, ['On track', '-0.1 to -1.0 kg/week']]);
      else add('weight', 'warn', `Weight not going down (${wTxt(w)}); the goal is fat loss.`, [...f, ['On track', '-0.1 to -1.0 kg/week']]);
    } else if (GAIN.has(g)) {
      if (w >= 0 && w <= 0.5) add('weight', 'good', `Weight trend on track for building (${wTxt(w)}).`, [...f, ['On track', '0 to +0.5 kg/week']]);
      else add('weight', 'warn', `Weight ${w < 0 ? 'going down' : 'rising faster than 0.5 kg a week'} (${wTxt(w)}); the goal is to build.`, [...f, ['On track', '0 to +0.5 kg/week']]);
    } else if (KEEP.has(g)) add('weight', Math.abs(w) <= 0.3 ? 'good' : 'info', `Weight ${Math.abs(w) <= 0.3 ? 'steady' : 'changing'} (${wTxt(w)}).`, [...f, ['Steady', '-0.3 to +0.3 kg/week']]);
    else add('weight', 'info', `Weight trend ${wTxt(w)}.`, f);
  }

  // 6. Sleep and mornings (from the client's morning check-ins).
  const sg = x.signals;
  if (sg?.sleepH != null) add('sleep', sg.sleepH < 7 ? 'warn' : 'good', `Sleep averaged ${sg.sleepH} h${sg.sleepH < 7 ? ' (under 7 h)' : ''}.`, [['Average sleep', `${sg.sleepH} h`], ['Morning check-ins', String(sg.mornings ?? '–')]]);
  // Less or more than usual: this week's average against the last 4 weeks, only with 4+ nights in both and a 30+ minute gap.
  const sb = x.sleep;
  if (sb && sb.n7 >= 4 && sb.n28 >= 4 && sb.avg7 != null && sb.avg28 != null) {
    const gap = (sb.avg7 - sb.avg28) * 60, h1 = v => Math.round(v * 10) / 10;
    if (Math.abs(gap) >= 30 - 1e-9) add('sleep-usual', gap < 0 ? 'warn' : 'info', `Slept ${gap < 0 ? 'less' : 'more'} than usual: ${h1(sb.avg7)} h a night vs ${h1(sb.avg28)} h over 4 weeks.`,
      [['Last 7 days', `${h1(sb.avg7)} h (${plural(sb.n7, 'night')})`], ['Last 28 days', `${h1(sb.avg28)} h (${plural(sb.n28, 'night')})`], ['Difference', `${Math.round(Math.abs(gap))} min a night`]]);
  }
  const rough = Math.max(sg?.rough || 0, x.care?.rough7 || 0);
  if (rough >= 2) add('rough', 'warn', `${plural(rough, 'rough day')} this week.`, [['Rough mornings', String(sg?.rough ?? 0) + (sg?.mornings ? ` of ${sg.mornings}` : '')], ['Rough or easy check-ins', String(x.care?.rough7 ?? 0)]]);
  if (sg?.sleepH == null && !rough) add('sleep', 'info', 'No sleep logged.', [['Morning check-ins', '0']]);

  // 7. Habits QK assigned.
  const hs = x.habitStats;
  // With day states, the level is judged on known days only and the line says how many days were logged: a day
  // with no tick or reading is unknown, never a miss (13 Dec 2026 review, mind.md M06).
  if (hs?.possible) {
    const cov = habitCoverage(hs), obs = Number.isFinite(hs.observed) ? hs.observed : null;
    const r = cov ? (obs ? Math.round(hs.done / obs * 100) : null) : hs.rate;
    add('habits', r == null ? 'info' : r >= 80 ? 'good' : r >= 50 ? 'info' : 'warn', `Habits done ${hs.done} of ${hs.possible} (${hs.rate}%)${cov ? `, ${coverageText(cov)}` : ''}${hs.streak >= 2 ? `, ${hs.streak}-day streak` : ''}.`,
      [...hs.per.map(h => [h.label, `${h.done} of ${h.possible}${habitCoverageText(h) ? ` (${habitCoverageText(h)})` : ''}`]), ...(cov ? [['Days logged', `${cov.n} of ${cov.m}`]] : [])]);
  }

  // 8. The client's weekly check-in note (their own words and chosen reasons). Two shapes are read:
  //    { note: text, reasons: [ids] } and the nutrition check-in note { labels: [text], reasons: [ids], text, held }.
  const ci = x.checkin;
  const ciLabels = ci ? (ci.labels?.length ? ci.labels : ci.reasons || []).map(r => String(r).slice(0, 30)).filter(r => r && r !== 'period') : [];
  const ciText = ci ? String(ci.text || ci.note || '').slice(0, 200) : '';
  if (ci && (ciText || ciLabels.length) && (!ci.at || inWeek(dayKey(ms(ci.at))))) {
    if (ciLabels.length) add('checkin', 'info', `Week marked: ${ciLabels.join(', ')}${ci.held ? ' — targets held' : ''}.`,
      [['Reasons', ciLabels.join(', ')], ...(ci.held ? [['Check-in', 'targets held for this week']] : []), ...(ciText ? [['Note', ciText]] : [])]);
    // Their own words stay one tap away, never in the line itself: line text can go to the optional rewording
    // service, which must never get free text (13 Dec 2026 review, coach.md C2).
    else add('checkin', 'info', 'Left a check-in note (tap to read).', [['Note', ciText]]);
  }

  // 8b. Food patterns the app found in their own logs (top few): the count here, each pattern's line in the detail.
  const pats = (x.patterns || []).filter(pt => pt && (pt.line || pt.label)).slice(0, 4);
  if (pats.length) add('patterns', 'info', `${plural(pats.length, 'food pattern')} found in their logs.`, pats.map(pt => [String(pt.label || pt.tag || 'Pattern').slice(0, 40), String(pt.line || '').slice(0, 160) + (pt.outcome ? ` (${pt.outcome})` : '')]));

  // 9. No recent data. 17 Dec 2026 (QK master prompt rev 3, section C): a gap in data is not a gap in training (late
  // watch sync, travel, a phone left at home, a rest week), so it is said plainly and never marked red.
  const last = x.lastSeen == null ? null : ms(x.lastSeen);
  if (last == null) add('seen', 'info', 'Nothing recorded yet.', [['Last opened', 'never']]);
  else { const away = Math.floor((now - last) / D); if (away >= 3) add('seen', 'info', `Nothing synced for ${away} days. Could be the phone, travel or a break.`, [['Last opened', dayKey(last)]]); }

  const score = lines.reduce((a, l) => a + LEVEL_WEIGHT[l.level], 0) + ((ci?.reasons || []).includes('sick') ? 1 : 0);
  const order = { bad: 0, warn: 1, info: 2, good: 3 };
  const headline = [...lines].sort((a, b) => order[a.level] - order[b.level]).slice(0, 3).map(l => l.text).join(' ');
  return { id: x.id, name: x.name || 'Client', lines, score, headline };
}

/** Clients needing attention first (highest score), then by name. */
export const rankSummaries = list => [...list].sort((a, b) => b.score - a.score || String(a.name).localeCompare(String(b.name)));
