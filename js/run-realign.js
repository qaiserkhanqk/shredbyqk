// Picking the runs back up after missed runs, or after feeling unwell (27 Dec 2026).
//
// The app proposes, the member taps, and every answer can be undone. What an answer can do to a planned run:
//   rest   the run is taken out until the member says they feel better
//   ease   the same run, shorter and at easy pace
//   carry  nothing: the plan goes on from today, and a missed run is never put back or added to another day
// So this file only ever takes away. It never adds a run, distance or pace, and it lifts no hold, cap or "no running"
// limit: the callers still ask js/run-guard.js, js/run-offer.js and js/running.js logCheck as before.
//
// There is no approved medical rule here for running again after an illness, so none is made up: no number of days, no
// temperature, no list of symptoms. The member says when they feel better; the gate (js/activity-gate.js) keeps its say.
// Pure: no DOM, storage or clock (the day is passed in as 'YYYY-MM-DD'). Tested in tests/run-realign.test.mjs.
// 29 Dec 2026: a holiday uses the same two answers for its own dates ("easier runs" or "no runs"). It pauses only the runs,
// never the whole plan (that is js/opportunity.js setPause), and the runs missed on it are asked about on the way back like any other gap.
// Saved in S.run.realign (optional): { rest: { from }, back, ease: { from, why }, gap: { since, choice, day }, trip: { from, until, runs }, illNo, betterOn, prev }.
import { illOn } from './brain-checkin.js';
import { OFFER } from './run-offer.js';
import { RETURN } from './return-rule.js';
import { feverOn } from './exercise-safety.js';
import { runStop } from './run-guard.js';
import { returnHold } from './motivate.js';
import { returnNow } from './barrier.js';
import { pauseOn, keyAdd, todayKey } from './opportunity.js';

export const REALIGN = Object.freeze({
  KM: OFFER.LIGHTER_KM, // [J] the easier restart is the app's existing "go lighter" size: the same run, 15% shorter, easy
  DAYS: RETURN.gapDays, // [J] it lasts a week from the first run back (the app's one shared return gap); not a medical figure
  MISSED: 2,            // [J] one unrecorded run is normal and asks nothing; two in a row is a gap
  LOOK: 14,             // [J] days looked back for planned runs
  TRIP: 90,             // [J] a holiday ends within this many days; it only catches a wrong year
});
const r1 = v => Math.round(v * 10) / 10;
const blank = () => ({ test: null, plan: null, done: {}, log: [] });
export const realignOf = S => S?.run?.realign || {};
const isDay = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k);

/* ---------- What is known ---------- */
/** The days with a run recorded, from every place one is saved. */
export function runDays(S) {
  const out = new Set(), add = (x, at = x?.at) => { if (x && !x.demo && !x.deleted && at > 0) out.add(todayKey(at)); };
  for (const r of S?.runs || []) add(r);
  for (const r of S?.run?.log || []) add(r);
  for (const s of S?.sessions || []) if (s?.kind === 'run') add(s);
  return out;
}
/** Did the member say, on this day, that they are ill? Only their own words: a sensor reading is never "you said". */
export const saidIll = (S, day) => !!day && (feverOn(S, day) || illOn(S, day));
/** The first day of the ill days in a row that end on `day`: one offer for all of them. */
function illSince(S, day) { let k = day; for (let i = 0; i < 60 && saidIll(S, keyAdd(k, -1)); i++) k = keyAdd(k, -1); return k; }

/**
 * Planned runs with nothing recorded, in a row, up to yesterday. Not "missed": the app only knows none was recorded.
 * planned: [{ day, done }] the plan's own runs, before any change from this file. since: the last day with a run (or the plan's start).
 * @returns null or { since, count }
 */
export function gapOf(S, planned = [], today, planStart = '') {
  const last = lastRun(S, planned, today);
  const open = new Set(planned.filter(p => !p.done && isDay(p.day) && p.day < today && p.day > last && p.day >= keyAdd(today, -REALIGN.LOOK) && !(planStart && p.day < planStart) && !pauseOn(S, p.day)).map(p => p.day));
  return open.size >= REALIGN.MISSED ? { since: last || `start:${planStart}`, count: open.size } : null;
}
function lastRun(S, planned, today) {
  const days = runDays(S); for (const p of planned) if (p.done) days.add(p.day);
  return [...days].filter(d => d <= today).sort().pop() || '';
}
/** The last day the easier runs cover. It counts from the first run back, so days with no run never end it. */
export function easeUntil(S, today) {
  const e = realignOf(S).ease; if (!e) return null;
  const first = [...runDays(S)].filter(d => d >= e.from && d <= today).sort()[0] || (today > e.from ? today : e.from);
  return keyAdd(first, REALIGN.DAYS - 1);
}
/** 'rest' | 'back' (they feel better and have not chosen yet: still resting) | 'ease' | null */
export function modeOn(S, today) {
  const R = realignOf(S);
  if (R.rest) return R.back ? 'back' : 'rest';
  return isDay(R.ease?.from) && today <= easeUntil(S, today) ? 'ease' : null;
}

/** The holiday being taken or still to come: { from, until, runs: 'ease' | 'rest' } or null once it is over. */
export const tripNow = (S, today) => { const t = realignOf(S).trip; return t && isDay(t.from) && isDay(t.until) && today <= t.until ? t : null; };
/** What applies to one day of the plan: 'rest' | 'away' | 'ease' | null. The one that takes away most wins. */
export function dayMode(S, day, today) {
  if (day < today) return null;
  const mode = modeOn(S, today), t = tripNow(S, today), trip = t && day >= t.from && day <= t.until ? t.runs : null;
  if (mode === 'rest' || mode === 'back') return 'rest';
  if (trip === 'rest') return 'away';
  return trip === 'ease' || (mode === 'ease' && day <= easeUntil(S, today)) ? 'ease' : null;
}

/** May a run be moved from one day to another under these answers? Never on to a day with no runs, and an easier run never to a day that would make it full again. */
export function moveFits(S, from, to, today) {
  const a = dayMode(S, from, today), b = dayMode(S, to, today);
  return !['rest', 'away'].includes(b) && !(a && !b);
}
/**
 * May "missed runs" be asked about at all? Not of someone who is held, chose to rest, left, paused their membership or is
 * waiting for a person, and not when the checks gave no answer. Only that question reads this: "Not feeling well?" and
 * resting stay open to everyone. guard: { gate, guards } (js/app.js runGuardCtx).
 * 28 Dec 2026, with client retention: returnHold (js/motivate.js) is the one list of who may not be invited, "just listen"
 * included. The offer also waits while Training asks "What fits this week?" about the same gap, and once that is answered
 * (returnNow, js/barrier.js). Home's quiet way-back card does not silence it: it sits inside "More", and only this offer eases the runs.
 */
export function inviteHeld(S, guard, now = Date.now()) {
  if (runStop(guard) || guard?.gate?.exercise !== true || returnHold(S, now, { gate: guard.gate })) return true;
  const r = returnNow(S, now, { gate: guard.gate });
  return r.quiet && r.owner !== 'comeback';
}

/**
 * The one thing to show on the running week, or null.
 * o.planned / o.planStart: see gapOf. o.held: inviteHeld above. o.ask: what the member opened: 'signs' ("Not feeling 100%?",
 * the warning signs first), true (no warning sign: rest or easier) or 'trip' ("Going on holiday?").
 * @returns { kind: 'rest' | 'back' | 'ease' | 'signs' | 'unwell' | 'tripAsk' | 'trip' | 'gap' | 'carried', since?, easier?, trip? }
 */
export function realignNow(S, today, { planned = [], planStart = '', ask = false, held = false } = {}) {
  const R = realignOf(S), mode = modeOn(S, today);
  if (mode === 'rest') return { kind: mode };
  if (mode === 'back') return { kind: mode, since: lastRun(S, planned, today) || `start:${planStart}` }; // the same gap: answering here answers it
  if (ask === 'signs' || ask === 'trip') return { kind: ask === 'trip' ? 'tripAsk' : 'signs' };
  if (ask) return { kind: 'unwell', easier: !saidIll(S, today) }; // easier runs are not offered on a day they said they are ill
  if (saidIll(S, today) && !(R.betterOn && R.betterOn >= today) && R.illNo !== illSince(S, today)) return { kind: 'unwell' };
  const trip = tripNow(S, today), away = { kind: 'trip', trip };
  if (trip && today >= trip.from) return away;
  if (mode === 'ease') return { kind: 'ease' };
  if (R.gap?.choice === 'carry' && R.gap.day === today) return { kind: 'carried' };
  if (held || saidIll(S, today) || pauseOn(S, today)) return trip ? away : null; // nothing to restart today; the hold's own line stands
  const g = gapOf(S, planned, today, planStart);
  return g && R.gap?.since !== g.since ? { kind: 'gap', since: g.since } : trip ? away : null;
}

/* ---------- The member's answers ---------- */
function set(S, next) {
  const was = structuredClone(realignOf(S));
  if (was.prev?.prev) delete was.prev.prev; // the last two steps back are enough
  (S.run ||= blank()).realign = { ...next, prev: was };
  return S.run.realign;
}
export const canUndo = S => !!realignOf(S).prev;
const base = S => { const { prev: _, ...R } = realignOf(S); return R; };
/** Rest every planned run until they say they feel better. */
export const restRuns = (S, today) => { const { back: _, betterOn: _b, ...R } = base(S); return set(S, { ...R, rest: { from: today } }); };
/** "Not now": no second offer for the same ill days. */
export const keepRuns = (S, today) => set(S, { ...base(S), illNo: illSince(S, today) });
/** "I feel better". The runs stay out until the next answer (ease back in, or carry on). */
export const feelBetter = (S, today) => (realignOf(S).rest ? set(S, { ...base(S), back: true, betterOn: today }) : null);
/** After a rest or a gap: 'ease' or 'carry'. Either way this gap is answered and is not asked about again. */
export function restart(S, choice, today, since = null) {
  const { rest, back, ease: _, ...R } = base(S);
  const last = since || lastRun(S, [], today) || R.gap?.since || '';
  return set(S, { ...R, gap: { since: last, choice, day: today }, ...(choice === 'ease' ? { ease: { from: today, why: rest || back ? 'unwell' : 'gap' } } : {}) });
}
/** A holiday: 'ease' or 'rest' for the runs on those days. Null (nothing saved) when the dates make no sense. */
export function setTrip(S, { from, until, runs } = {}, today) {
  if (!isDay(from) || !isDay(until) || !['ease', 'rest'].includes(runs)) return null;
  const start = from < today ? today : from;
  if (until < start || until > keyAdd(today, REALIGN.TRIP)) return null;
  return set(S, { ...base(S), trip: { from: start, until, runs } });
}
/** The last day a holiday may end. */
export const tripMax = today => keyAdd(today, REALIGN.TRIP);
/** "I'm back", or the holiday is off. */
export const endTrip = S => { const { trip, ...R } = base(S); return trip ? set(S, R) : null; };
/** Back to how it was before the last answer. */
export function undoRealign(S) { const p = S?.run?.realign?.prev; if (!p) return false; if (Object.keys(p).length) S.run.realign = p; else delete S.run.realign; return true; }
/** Is there a running plan these answers could change? */
export const hasRuns = S => !!(S?.run?.plan || S?.hybrid?.run);

/* ---------- The plan's days under the answer ---------- */
const resting = (x, detail = 'Your runs rest until you feel better.') => ({ ...x, kind: 'rest', type: 'rest', title: 'Rest', detail, km: 0, mins: 0, hard: false, band: undefined, target: null, warmup: null, blocks: null, gap: undefined, realign: 'rest', planned: { title: x.title, km: x.km || 0 } });
function eased(x) {
  const km = +x.km > 0 ? Math.min(+x.km, r1(x.km * REALIGN.KM)) : 0, was = { title: x.title, km: x.km || 0 };
  const e = { ...x, km, hard: false, band: 'easy', target: null, blocks: null, gap: undefined, realign: 'ease', planned: was };
  if (km) return { ...e, title: `Easy run, ${km} km`, detail: 'Shorter than planned, at an easy, talking pace. Walk whenever you like.' };
  // No distance to shorten. A walk-and-run keeps its own steps (a steady run in its place would be harder); a hard one is kept light.
  if (x.band === 'easy' || ['runwalk', 'easy', 'recovery'].includes(x.type)) return { ...e, detail: `${x.detail || ''} Stop a little early, and walk whenever you like.`.trim() };
  return { ...e, title: `${x.title}, kept easy`, detail: 'Keep every part light and easy. Stop early if it feels hard.' };
}
/** One day's items. Days before today, runs already done and everything that is not a run come back untouched. */
export function realignItems(items = [], S, day, today) {
  const mode = dayMode(S, day, today); if (!mode) return items;
  const f = mode === 'ease' ? eased : mode === 'away' ? x => resting(x, 'No runs while you are away.') : x => resting(x);
  return items.map(x => (x?.kind === 'run' && !x.done ? f(x) : x));
}
/** A hybrid week (js/hybrid.js) under the answer, with its own totals put right. The same week back when nothing applies. */
export function realignWeek(w, S, today) {
  if (!w?.days || !(modeOn(S, today) || tripNow(S, today))) return w;
  let changed = false;
  const days = w.days.map(d => { const items = realignItems(d.items, S, d.date, today); if (items === d.items || !items.some(x => x.realign)) return d; changed = true; return { ...d, items, why: [] }; });
  if (!changed) return w;
  return { ...w, days, runKm: r1(days.reduce((a, d) => a + d.items.reduce((b, s) => b + (s.kind === 'run' ? s.km || 0 : 0), 0), 0)), hardDays: days.filter(d => d.items.some(s => s.hard)).length };
}
