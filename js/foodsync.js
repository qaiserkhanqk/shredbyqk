// Food for the coach dashboard: one row per day (totals plus what was eaten) and the weekly report's
// summary on the profile. Sent through the same Supabase sync and privacy rules as training: a client
// sees only their own rows, a coach only their clients'. Photos are never sent.
import { dayKey, weekReport } from './weekly.js';
import { activityGate } from './activity-gate.js'; // no step advice while the gate sets no step challenge (twin brief 10, 25 Dec 2026)
import { readSignals } from './signals.js';
import { typedReadiness } from './daily-inputs.js'; // 26 Dec 2026 (audit J01): no device sleep in the coach's copy
import { phaseOf, intervalOf, weekPattern, breakKcal } from './phase.js';
import { targets, deficitHeld, dietGoal } from './nutrition.js';
import { patternsFromState } from './daytags.js';
import { coachNote, currentNote } from './weeknote.js';
import { eatenEntries, classifyRow, summarize, LABEL, STATUS } from './fooddays.js';

const r = v => Math.round(v || 0);
/**
 * What the coach's copy is worked out from. Her Cycle permission covers her own food target, not her coach's view of it
 * (29 Dec 2026): a target that rises for a few days each month would hint at her period with no reason given. So while a
 * cut waits on those days, everything that leaves the phone is worked out as if it did not: target, phase, patterns,
 * report and score. Every other hold (pregnancy, missed periods, underweight) stays as it is.
 */
export const coachView = S => (S?.profile && deficitHeld(S.profile) === 'hunger' ? { ...S, profile: { ...S.profile, hungerOff: true } } : S);
const planKey = p => ({ at: +p.at || 0, seed: p.seed || 0, diet: p.answers?.diet || 'all', t: [p.target?.kcal, p.target?.protein].map(r).join('|') });
/**
 * The meal plan for the coach. undefined = say nothing, so the server keeps the copy it has: the app refits its own plan
 * to the target, and a plan fitted above her usual target must not go. A plan refitted back to what the coach already
 * has keeps its date, so the dates do not tell either.
 */
export function coachPlan(S) {
  const p = S?.food?.plan; if (!p) return null;
  if (p.byCoach) return p;
  const usual = targets(coachView(S).profile || {}), sent = S.food.sentPlan;
  if (usual && !usual.trackOnly && dietGoal(S.profile) === 'lose' && r(p.target?.kcal) > r(usual.kcal)) return undefined;
  const k = planKey(p); return sent?.at && sent.seed === k.seed && sent.diet === k.diet && sent.t === k.t ? { ...p, at: sent.at } : p;
}
const planLine = p => ({ at: new Date(p.at).toISOString(), kcal: r(p.day.kcal), protein: r(p.day.protein), meals: p.meals.length, diet: p.answers?.diet || 'all' });
/** [J] How far back a day edited offline is still re-sent: two months (older edits stay on the phone only). */
export const HISTORY_DAYS = 60;
// A short signature of a row's content (not who sent it), so an unchanged older day is not sent again.
const sigOf = row => { const { client_id, ...rest } = row, str = JSON.stringify(rest); let h = 5381; for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0; return h.toString(36); };

/**
 * Food as server rows: the last `days` days every sync (so edits and deletions catch up), plus any older day, up to
 * HISTORY_DAYS back, whose content changed since the server last accepted it (S.food.sentDays, written by markFoodSent
 * after a successful send). Phase 5, 19 Dec 2026: before this, a meal edited or deleted offline more than 8 days back
 * never reached the coach. Deleted, draft and unconfirmed entries are never sent as eaten (js/fooddays.js entryCounts).
 */
export function foodDayRows(uid, S, now = Date.now(), days = 8) {
  // An empty log still sends its empty days: deleting the last food must clear the coach's copy too (13 Dec 2026
  // review, coach.md C2: the server kept a 150 kcal item). Only a member who never had a food log sends nothing.
  const f = S.food; if (!f || (!Array.isArray(f.log) && !Object.keys(f.water || {}).length)) return [];
  const byKey = new Map();
  for (const e of eatenEntries(f.log, now)) { const k = dayKey(e.at); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(e); }
  const rowFor = k => {
    const items = byKey.get(k) || [], water = f.water?.[k] || 0, steps = f.steps?.[k] || null;
    // A figure nobody knows is sent as null, never 0 (audit J12). With some items known, the total is the known part and
    // the items say which are missing. An empty day still sends 0: that is what clears the coach's copy.
    const sum = key => (!items.length ? 0 : items.some(e => e[key] != null) ? r(items.reduce((a, e) => a + (e[key] ?? 0), 0)) : null);
    return { client_id: uid, at: k, kcal: sum('kcal'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat'), water, steps,
      items: items.map(e => ({ meal: e.meal, name: e.name, label: e.label, kcal: e.kcal == null ? null : r(e.kcal), src: e.source, ...(e.protein == null ? { noProtein: true } : {}) })),
      // "I didn't log everything this day" (js/food.js S.food.incomplete): the coach's summary never reads it as a low day.
      incomplete: !!f.incomplete?.[k] };
  };
  const out = [], sent = f.sentDays || {};
  // Older days first (oldest to newest), only when changed since the last accepted send.
  for (let i = HISTORY_DAYS - 1; i >= days; i--) {
    const k = dayKey(now - i * 864e5);
    if (!byKey.has(k) && !(k in sent)) continue; // never had food and never sent: nothing to say
    const row = rowFor(k);
    if (sent[k] !== sigOf(row)) out.push(row);
  }
  // Empty days are sent too (kcal 0): a day the client cleared must also clear on the coach's side.
  for (let i = days - 1; i >= 0; i--) out.push(rowFor(dayKey(now - i * 864e5)));
  return out;
}

/** After the server accepted `rows`: remember what each day held, so an unchanged older day is not re-sent. */
export function markFoodSent(S, rows, now = Date.now()) {
  if (!S?.food || !Array.isArray(rows)) return;
  const sent = { ...(S.food.sentDays || {}) }, oldest = dayKey(now - HISTORY_DAYS * 864e5);
  for (const row of rows) sent[row.at] = sigOf(row);
  for (const k of Object.keys(sent)) if (k < oldest) delete sent[k];
  S.food.sentDays = sent;
  const p = coachPlan(S); if (p && !p.byCoach) S.food.sentPlan = { ...planKey(p), line: planLine(p) }; else if (p !== undefined) delete S.food.sentPlan;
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
  try { const t = targets(S.profile || {}); return patternsFromState({ ...S, readiness: typedReadiness(S, { now }) }, { targetFor: () => t?.kcal, now }).insights.filter(i => coachTag(i.tag)).slice(0, 4).map(i => ({ tag: i.tag, label: i.label, outcome: i.outcome, line: i.line })); } catch { return []; }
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
    weightPerWeek: null, maintenance: null, wins: [], focus: [], outShare: 0, signals: null, checkin, patterns, plan: null, coverage: null };
}

export function foodWeekSummary(S0, now = Date.now()) {
  const S = coachView(S0);
  const f = S.food; if (!f?.log?.length) return f ? emptyWeek(S, now) : null;
  const weights = [...(f.weights || []), ...(S.scans || []).filter(s => s.weight).map(s => ({ at: s.at, kg: +s.weight }))];
  const rep = weekReport({ food: f, log: f.log, water: f.water, steps: f.steps, weights, sessions: S.sessions || [], opportunities: S.opportunities, profile: S.profile || {}, rehab: !!S.rehab?.active, noSteps: (() => { try { return activityGate(S, { now }).steps === false; } catch { return true; } })(), now, incomplete: f.incomplete || {} }); // same days as the member sees (review 12 Dec 2026)
  return {
    at: new Date(now).toISOString(), logged: rep.logged, enough: rep.enough,
    // Phase 5 (19 Dec 2026): which days the averages rest on (js/fooddays.js), for the coach and Muhammad.
    coverage: rep.coverage ? { ...rep.coverage.counts, line: rep.coverage.line } : null,
    phase: (() => {
      const ph = { ...phaseOf(S.profile || {}, f.adapt || {}, weights, now), every: intervalOf(S.profile || {}, f.adapt || {}), breaks: (f.adapt?.breaks || []).length };
      // Weekends that cancel the week's deficit (js/phase.js weekPattern): the coach sees it as a flag.
      if (ph.id === 'cut') { const m = rep.maintenance || breakKcal(S.profile || {}), w = m ? weekPattern(f.log, m, now, 4) : null;
        if (w?.cancels) ph.weekends = { weekday: w.weekday, weekend: w.weekend, avg: w.avg, maintenance: w.maintenance }; }
      return ph;
    })(),
    kcal: r(rep.avg.kcal), protein: rep.logged && rep.avg.protein == null ? null : r(rep.avg.protein), vegFruit: r(rep.avg.vegFruit), water: rep.water.avg == null ? null : Math.round(rep.water.avg * 10) / 10, steps: rep.steps,
    // 25 Dec 2026 (Twin brief 05): in pregnancy, breastfeeding and recovery after a birth there is no calorie target to
    // show while the stage's rule is unsigned (js/nutrition-targets.js stageTrack), so none goes to the coach or the chat either.
    target: rep.target ? { kcal: targets(S.profile || {})?.trackOnly ? null : rep.target.kcal, protein: rep.target.protein } : null,
    weightPerWeek: rep.trend ? Math.round(rep.trend.perWeek * 100) / 100 : null, maintenance: rep.maintenance || null,
    wins: rep.wins, focus: rep.focus.map(x => x.title), outShare: Math.round((rep.avg.outShare || 0) * 100),
    signals: (() => { const g = readSignals(S, now); return { foodDays14: g.engagement.foodDays14, daysSinceFood: g.engagement.daysSinceFood, sleepH: g.wellbeing.typedH, rough: g.wellbeing.rough, stressed: g.wellbeing.stressed, mornings: g.wellbeing.days, strength: g.strength.change }; })(),
    // Cycle-related check-ins stay on the phone (the app promises it): the coach sees a plain 'kept the plan'.
    checkin: checkinFor(S, now),
    patterns: patternsFor(S, now),
    plan: (p => (p === undefined ? f.sentPlan?.line || null : p ? planLine(p) : null))(coachPlan(S)),
  };
}

/** Places a client added, so QK can review them and share good ones with everyone. */
export const placeRows = (uid, S) => [
  ...(S.food?.places || []).map(p => ({ client_id: uid, name: p.name, items: p.items })),
  // Calories clients read off menus, grouped by place, for QK to review and share with everyone.
  ...Object.entries(Object.values(S.food?.menuKcal || {}).reduce((g, m) => ((g[m.place] ||= []).push({ name: m.item, dish: m.dish, menuKcal: m.kcal, at: m.at }), g), {}))
    .map(([place, items]) => ({ client_id: uid, name: `${place} · menu calories`, items })),
];

/**
 * Dashboard view of one client's food: from their day rows and weekly summary. Every day of the coach's last 7 is
 * classified by the shared rule (js/fooddays.js): averages and % of target come from COMPLETE days only; partly
 * logged and uncertain days stay listed with what was logged; a day with no row is "not synced", never zero.
 * Phase 5, 19 Dec 2026: before, a day marked "I didn't log everything" was averaged in (2,000 + 200 → 1,100 kcal).
 */
export function foodCard(week, rows = [], now = Date.now()) {
  const keyOf = x => typeof x.at === 'string' ? x.at.slice(0, 10) : dayKey(x.at);
  const byKey = new Map(); for (const x of rows || []) if (x && x.at != null) byKey.set(keyOf(x), x);
  const target = week?.target?.kcal ?? null, newest = [...byKey.keys()].sort().at(-1) || null;
  const days = Array.from({ length: 7 }, (_, i) => dayKey(now - i * 864e5)).map(k => {
    // No row: after the client's newest synced day it has not reached the server ("not synced"); before it, the
    // phone's push covered the day (older apps sent only days with food), so nothing was logged. Never a zero.
    const row = byKey.get(k) ?? (newest && k < newest ? { at: k, kcal: 0, items: [] } : null);
    const c = classifyRow(row, { target });
    return { at: k, status: c.status, label: LABEL[c.status], kcal: c.kcal == null ? null : r(c.kcal), protein: c.protein == null ? null : r(c.protein), flagKnown: c.flagKnown };
  });
  const cov = summarize(days);
  if (!week && !cov.withFood) return null;
  const withFood = [...(rows || [])].filter(x => x && ((+x.kcal || 0) > 0 || (Array.isArray(x.items) && x.items.length)));
  const last = withFood.sort((a, b) => String(keyOf(b)).localeCompare(String(keyOf(a))))[0] || null;
  return {
    // daysLogged: days with any food (older readers); completeDays: the days the averages come from.
    daysLogged: cov.withFood, completeDays: cov.counts.complete, partialDays: cov.counts.partial, uncertainDays: cov.counts.uncertain, unsyncedDays: cov.counts.unavailable,
    avgKcal: cov.avg?.kcal == null ? null : r(cov.avg.kcal), avgProtein: cov.avg?.protein == null ? null : r(cov.avg.protein),
    coverage: cov.line, flagUnknown: cov.flagUnknown,
    days: days.filter(d => d.status !== STATUS.NONE), // listed newest first; complete, partial, uncertain and not synced
    target: week?.target || null, focus: week?.focus || [], wins: week?.wins || [], weightPerWeek: week?.weightPerWeek ?? null,
    maintenance: week?.maintenance ?? null, lastDay: last, plan: week?.plan || null, checkin: week?.checkin || null, signals: week?.signals || null, phase: week?.phase || null, patterns: week?.patterns || [],
  };
}

const privateCycle = h => {
  const note = coachNote(h.note);
  // A check-in held only because of a "period week" note reads as a plain steady week to the coach.
  // 29 Dec 2026: and one whose reason the coach is not told: days with a higher target, or a life stage (h.coachSteady).
  // 26 Dec 2026 (audit J01): so does one that rests on the device's sleep record (h.deviceSleep, js/adapt.js).
  const kind = h.kind === 'cycle' || (h.kind === 'unusual' && !note) || h.deviceSleep || h.coachSteady ? 'steady' : h.kind;
  return { at: h.at, day: h.day, kind, choice: h.choice === 'period' ? 'keep' : h.choice, delta: h.delta || 0, stepGoal: h.stepGoal ?? null, ...(note ? { note } : {}) };
};
