// Food for the coach dashboard: one row per day (totals plus what was eaten) and the weekly report's
// summary on the profile. Sent through the same Supabase sync and privacy rules as training: a client
// sees only their own rows, a coach only their clients'. Photos are never sent.
import { dayKey, weekReport } from './weekly.js';
import { readSignals } from './signals.js';
import { phaseOf, intervalOf, weekPattern, breakKcal } from './phase.js';
import { targets } from './nutrition.js';
import { patternsFromState } from './daytags.js';
import { coachNote, currentNote } from './weeknote.js';

const r = v => Math.round(v || 0);

/** The last `days` days of food as server rows (re-sent each sync, so edits and deletions catch up). */
export function foodDayRows(uid, S, now = Date.now(), days = 8) {
  // An empty log still sends its empty days: deleting the last food must clear the coach's copy too (13 Dec 2026
  // review, coach.md C2: the server kept a 150 kcal item). Only a member who never had a food log sends nothing.
  const f = S.food; if (!f || (!Array.isArray(f.log) && !Object.keys(f.water || {}).length)) return [];
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const k = dayKey(now - i * 864e5), items = (f.log || []).filter(e => dayKey(e.at) === k);
    const water = f.water?.[k] || 0, steps = f.steps?.[k] || null;
    // Empty days are sent too (kcal 0): a day the client cleared must also clear on the coach's side.
    const sum = key => items.reduce((a, e) => a + (e[key] || 0), 0);
    out.push({ client_id: uid, at: k, kcal: r(sum('kcal')), protein: r(sum('protein')), carbs: r(sum('carbs')), fat: r(sum('fat')), water, steps,
      items: items.map(e => ({ meal: e.meal, name: e.name, label: e.label, kcal: r(e.kcal), src: e.source })),
      // "I didn't log everything this day" (js/food.js S.food.incomplete): the coach's summary never reads it as a low day.
      incomplete: !!f.incomplete?.[k] });
  }
  return out;
}

/** QK's weekly report, shortened for the coach: averages, wins and what QK suggested. */
// The check-in for the coach: the last check-in (cycle details stay on the phone) and this week's note (no "period week").
function checkinFor(S, now) {
  const f = S.food || {}, h = f.adapt?.history || [], note = coachNote(currentNote(f.adapt, now));
  return h.length || note ? { last: h.length ? privateCycle(h[h.length - 1]) : null, kcalAdjust: +(S.profile?.kcalAdjust || 0), stepGoal: f.adapt?.stepGoal || null, note } : null;
}
// The client's own words (custom tags) and "Stressful day" stay on the phone (privacy check 12 Dec).
export const coachTag = id => !String(id || '').startsWith('c:') && id !== 'stress';
// Day-tag patterns (js/daytags.js): the same plain lines the client sees, for the coach and Muhammad.
function patternsFor(S, now) {
  try { const t = targets(S.profile || {}); return patternsFromState(S, { targetFor: () => t?.kcal, now }).insights.filter(i => coachTag(i.tag)).slice(0, 4).map(i => ({ tag: i.tag, label: i.label, outcome: i.outcome, line: i.line })); } catch { return []; }
}

/**
 * What Muhammad knows on the phone about tags and the check-in (js/app.js assistCtx → js/assist.js):
 * the top pattern lines and this week's check-in note (reasons and text; a "period week" reason never included).
 */
export function foodNotes(S, now = Date.now()) {
  const f = S.food || {}, h = f.adapt?.history || [], last = h[h.length - 1];
  // Before the check-in the open note; after it, the note saved on this week's check-in (within 7 days).
  const note = coachNote(currentNote(f.adapt, now)) || (last && now - last.at < 7 * 864e5 ? coachNote(last.note) : null);
  return { patterns: patternsFor(S, now).slice(0, 3).map(x => x.line), weekNote: note ? { reasons: note.reasons, labels: note.labels, text: note.text || '' } : null };
}

/**
 * The same shape as a full summary with nothing logged: sent when there is no food log yet but there is a check-in note
 * or a pattern, so the coach still sees them. Every key a full summary has is present (null / empty), for old readers.
 */
function emptyWeek(S, now) {
  const checkin = checkinFor(S, now), patterns = patternsFor(S, now);
  if (!checkin && !patterns.length) return null;
  return { at: new Date(now).toISOString(), logged: 0, enough: false, phase: null, kcal: null, protein: null, vegFruit: null, water: null, steps: null, target: null,
    weightPerWeek: null, maintenance: null, wins: [], focus: [], outShare: 0, signals: null, checkin, patterns, plan: null };
}

export function foodWeekSummary(S, now = Date.now()) {
  const f = S.food; if (!f?.log?.length) return f ? emptyWeek(S, now) : null;
  const weights = [...(f.weights || []), ...(S.scans || []).filter(s => s.weight).map(s => ({ at: s.at, kg: +s.weight }))];
  const rep = weekReport({ log: f.log, water: f.water, steps: f.steps, weights, sessions: S.sessions || [], profile: S.profile || {}, rehab: !!S.rehab?.active, now, incomplete: f.incomplete || {} }); // same days as the member sees (review 12 Dec 2026)
  return {
    at: new Date(now).toISOString(), logged: rep.logged, enough: rep.enough,
    phase: (() => {
      const ph = { ...phaseOf(S.profile || {}, f.adapt || {}, weights, now), every: intervalOf(S.profile || {}, f.adapt || {}), breaks: (f.adapt?.breaks || []).length };
      // Weekends that cancel the week's deficit (js/phase.js weekPattern): the coach sees it as a flag.
      if (ph.id === 'cut') { const m = rep.maintenance || breakKcal(S.profile || {}), w = m ? weekPattern(f.log, m, now, 4) : null;
        if (w?.cancels) ph.weekends = { weekday: w.weekday, weekend: w.weekend, avg: w.avg, maintenance: w.maintenance }; }
      return ph;
    })(),
    kcal: r(rep.avg.kcal), protein: r(rep.avg.protein), vegFruit: r(rep.avg.vegFruit), water: rep.water.avg == null ? null : Math.round(rep.water.avg * 10) / 10, steps: rep.steps,
    target: rep.target ? { kcal: rep.target.kcal, protein: rep.target.protein } : null,
    weightPerWeek: rep.trend ? Math.round(rep.trend.perWeek * 100) / 100 : null, maintenance: rep.maintenance || null,
    wins: rep.wins, focus: rep.focus.map(x => x.title), outShare: Math.round((rep.avg.outShare || 0) * 100),
    signals: (() => { const g = readSignals(S, now); return { foodDays14: g.engagement.foodDays14, daysSinceFood: g.engagement.daysSinceFood, sleepH: g.wellbeing.sleepH, rough: g.wellbeing.rough, stressed: g.wellbeing.stressed, mornings: g.wellbeing.days, strength: g.strength.change }; })(),
    // Cycle-related check-ins stay on the phone (the app promises it): the coach sees a plain 'kept the plan'.
    checkin: checkinFor(S, now),
    patterns: patternsFor(S, now),
    plan: f.plan ? { at: new Date(f.plan.at).toISOString(), kcal: r(f.plan.day.kcal), protein: r(f.plan.day.protein), meals: f.plan.meals.length, diet: f.plan.answers?.diet || 'all' } : null,
  };
}

/** Places a client added, so QK can review them and share good ones with everyone. */
export const placeRows = (uid, S) => [
  ...(S.food?.places || []).map(p => ({ client_id: uid, name: p.name, items: p.items })),
  // Calories clients read off menus, grouped by place, for QK to review and share with everyone.
  ...Object.entries(Object.values(S.food?.menuKcal || {}).reduce((g, m) => ((g[m.place] ||= []).push({ name: m.item, dish: m.dish, menuKcal: m.kcal, at: m.at }), g), {}))
    .map(([place, items]) => ({ client_id: uid, name: `${place} · menu calories`, items })),
];

/** Dashboard view of one client's food: from their day rows and weekly summary. */
export function foodCard(week, rows = [], now = Date.now()) {
  const keys = new Set(Array.from({ length: 7 }, (_, i) => dayKey(now - i * 864e5)));
  const recent = rows.filter(x => keys.has(typeof x.at === 'string' ? x.at.slice(0, 10) : dayKey(x.at)) && x.kcal > 0);
  if (!week && !recent.length) return null;
  const last = [...rows].sort((a, b) => String(b.at).localeCompare(String(a.at)))[0] || null;
  return {
    daysLogged: recent.length, avgKcal: recent.length ? r(recent.reduce((a, x) => a + x.kcal, 0) / recent.length) : null,
    avgProtein: recent.length ? r(recent.reduce((a, x) => a + x.protein, 0) / recent.length) : null,
    target: week?.target || null, focus: week?.focus || [], wins: week?.wins || [], weightPerWeek: week?.weightPerWeek ?? null,
    maintenance: week?.maintenance ?? null, lastDay: last, plan: week?.plan || null, checkin: week?.checkin || null, signals: week?.signals || null, phase: week?.phase || null, patterns: week?.patterns || [],
  };
}

const privateCycle = h => {
  const note = coachNote(h.note);
  // A check-in held only because of a "period week" note reads as a plain steady week to the coach.
  const kind = h.kind === 'cycle' || (h.kind === 'unusual' && !note) ? 'steady' : h.kind;
  return { at: h.at, day: h.day, kind, choice: h.choice === 'period' ? 'keep' : h.choice, delta: h.delta || 0, stepGoal: h.stepGoal ?? null, ...(note ? { note } : {}) };
};
