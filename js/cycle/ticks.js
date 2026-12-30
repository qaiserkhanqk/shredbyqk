// "Edit period dates": ticking period days on the month calendar (29 Dec 2026). Pure functions; the only writes are the
// model's own (logPeriodStart, editPeriod, deletePeriod, logDay, dismissPrompt), so nothing new is stored.
//
// What a tick means, and what it never means:
//   • A ticked day is a period day. A run of ticked days is one period, from its first day to its last.
//   • An unticked day is UNKNOWN. It is never saved as "no bleeding".
//   • Only what she changed is saved: a period she did not touch keeps its dates, its history and its answers.
//   • One ticked day on its own is a start; no end is made up. A run that reaches yesterday or today stays open, because
//     the app never closes a period for her: its days are kept as day entries. A period she had closed stays closed.
//   • Unticking every day of a period deletes that period record. Symptoms, flow and every other entry stay.
//   • A day logged as spotting (or "no bleeding") is not ticked, and stays as it is until she ticks it.
//   • Two runs are two periods. When only a few blank days lie between, that is more often one period with a gap, so
//     the app asks first and saves nothing on "Cancel".
import { addDays, diffDays, isDate } from './dates.js';
import { observedBleeding, logPeriodStart, editPeriod, deletePeriod, logDay, dismissPrompt, CycleError } from './model.js';

export const TICKS_VERSION = 'cycle-ticks-0.1.0';
/** [J] judgement: with this many blank days or fewer between two runs, ask whether they are one period. */
export const ASK_GAP_DAYS = 3;
/** [J] judgement: a run whose last day is this many days ago or fewer may still be going on, so it is not closed. */
export const OPEN_DAYS = 1;

export const newDraft = () => ({ added: [], removed: [] });
const span = (a, b) => { const out = []; for (let d = a; d <= b; d = addDays(d, 1)) out.push(d); return out; };
/** [J] judgement, the model's own window (model.js periodOn): a day ticked within 7 days of a start that is still open is asked about, however many days between are blank. */
export const SAME_PERIOD_DAYS = 7;
/** The days her record says are period days today, sorted: what is ticked before she changes anything. */
export function savedTicks(s, today) {
  const days = new Set(Object.keys(s.days).filter(d => s.days[d].bleeding === 'period'));
  for (const p of s.periods) for (const d of span(p.start, p.end || p.start)) if (observedBleeding(s, d) === 'period') days.add(d);
  return [...days].filter(d => d <= today).sort();
}
/** What is ticked on screen: her record with her unsaved taps on top. */
export function ticksNow(s, draft, today) {
  const set = new Set(savedTicks(s, today));
  for (const d of draft.added) if (d <= today) set.add(d);
  for (const d of draft.removed) set.delete(d);
  return set;
}
/** One tap on a day. Returns a new draft; a day in the future changes nothing. */
export function toggleTick(s, draft, date, today) {
  if (!isDate(date) || date > today) return draft;
  const saved = savedTicks(s, today).includes(date), on = ticksNow(s, draft, today).has(date), drop = l => l.filter(d => d !== date);
  return { added: on || saved ? drop(draft.added) : [...drop(draft.added), date], removed: on && saved ? [...drop(draft.removed), date] : drop(draft.removed) };
}

/**
 * What saving would do. Never changes her data.
 * @returns { changed, joins: [{from, to}], deletes: [id], edits: [{id, start, end}], adds: [{start, end}], clear: [date], mark: [date] }
 *   joins: periods made of runs with only a few blank days between: the screen asks before saving.
 *   clear: day entries about bleeding to take off; mark: days of a still-open period to keep as period days.
 */
export function planTicks(s, draft, today) {
  const saved = new Set(savedTicks(s, today)), now = ticksNow(s, draft, today);
  const added = new Set([...now].filter(d => !saved.has(d))), removed = new Set([...saved].filter(d => !now.has(d)));
  const plan = { changed: added.size + removed.size > 0, joins: [], deletes: [], edits: [], adds: [], clear: [], mark: [] };
  if (!plan.changed) return plan;
  const ps = [...s.periods].filter(p => p.start <= today).sort((a, b) => a.start.localeCompare(b.start));
  const firstDays = new Set(ps.map(p => p.start));
  // Where a saved period reaches: its logged end, or, while it is open, the last of the period days saved in a row after its start.
  const reach = new Map(ps.map(p => { let to = p.end || p.start; if (!p.end) for (let d = addDays(to, 1); s.days[d]?.bleeding && d <= today && !firstDays.has(d); d = addDays(d, 1)) if (s.days[d].bleeding === 'period') to = d; return [p.id, to]; }));
  const daysOf = p => span(p.start, reach.get(p.id));
  // Days inside a saved period that carry her own "spotting" or "no bleeding": they hold the period together, unticked.
  const held = new Set(ps.flatMap(daysOf).filter(d => !saved.has(d) && !added.has(d)));
  const was = d => saved.has(d) || held.has(d);
  let runs = [];
  for (const d of [...new Set([...now, ...held])].sort()) {
    const last = runs.at(-1), next = last && addDays(last.to, 1) === d;
    if (next && !(firstDays.has(d) && was(d) && was(last.to))) last.to = d; else runs.push({ from: d, to: d }); // two saved periods side by side stay two
  }
  runs = runs.filter(r => span(r.from, r.to).some(d => now.has(d)));
  // Which saved periods each run stands for.
  const lost = [];
  for (const r of runs) { r.own = []; r.dirty = span(r.from, r.to).some(d => added.has(d)); }
  for (const p of ps) {
    const days = daysOf(p), to = reach.get(p.id), r = runs.find(x => x.from <= to && x.to >= p.start), cut = days.some(d => removed.has(d));
    if (r) { r.own.push(p); if (cut) for (const x of runs) if (x.from <= to && x.to >= p.start) x.dirty = true; }
    else if (cut) lost.push(p);
  }
  // A run may begin or end on a "spotting" or "no bleeding" day only where the period she saved already did.
  for (const r of runs) {
    while (!now.has(r.from) && !r.own.some(p => p.start === r.from)) r.from = addDays(r.from, 1);
    while (!now.has(r.to) && !r.own.some(p => reach.get(p.id) === r.to)) r.to = addDays(r.to, -1);
  }
  // Every day of a period unticked and days right beside it ticked: she moved it. It keeps its record and its answers.
  for (const p of lost) {
    const to = reach.get(p.id), near = runs.find(x => !x.own.length && x.dirty && (x.from > to ? diffDays(to, x.from) : diffDays(x.to, p.start)) <= ASK_GAP_DAYS + 1);
    if (near) near.own.push(p); else plan.deletes.push(p.id);
  }
  const out = [];
  for (const r of runs) {
    const a = out.at(-1), blank = a ? diffDays(a.to, r.from) - 1 : Infinity;
    if (a && blank >= 1 && (blank <= ASK_GAP_DAYS || a.own.some(p => !p.end && diffDays(p.start, r.from) < SAME_PERIOD_DAYS)) && (a.dirty || r.dirty) && !(a.own.length && r.own.length)) { a.to = r.to; a.own.push(...r.own); a.dirty = a.joined = true; }
    else out.push({ ...r, own: [...r.own] });
  }
  for (const r of out.filter(x => x.dirty)) {
    if (r.joined) plan.joins.push({ from: r.from, to: r.to });
    const [p, ...rest] = r.own; plan.deletes.push(...rest.map(x => x.id));
    const going = diffDays(r.to, today) <= OPEN_DAYS, closed = r.own.some(x => x.end);
    const end = closed || (r.from !== r.to && !going) ? r.to : null;
    if (!p) plan.adds.push({ start: r.from, end }); else if (p.start !== r.from || (p.end || null) !== end) plan.edits.push({ id: p.id, start: r.from, end });
    for (const d of span(r.from, r.to)) {
      const e = s.days[d]?.bleeding || null, hers = (e === 'spotting' || e === 'none') && !added.has(d);
      if (hers) continue;
      if (end || d === r.from) { if (e) plan.clear.push(d); } else plan.mark.push(d);
    }
  }
  for (const d of removed) if (s.days[d]?.bleeding === 'period' && !plan.mark.includes(d) && !plan.clear.includes(d)) plan.clear.push(d);
  return plan;
}
/** The whole plan as one string: what she was shown when she tapped Save. */
export const planKey = plan => JSON.stringify(plan);

/** Save her ticks through the model. agreed: planKey of what she was shown; if her record changed since (another tab)
 *  so that saving would now do something else, nothing is saved and she is asked to look again. */
export function applyTicks(s, draft, { today, agreed = '', at = new Date().toISOString() } = {}) {
  const plan = planTicks(s, draft, today);
  if (planKey(plan) !== agreed) throw new CycleError('TICKS_CHANGED');
  for (const id of plan.deletes) deletePeriod(s, id);
  // A period may grow into days its neighbour gives up in the same save: take the ones that fit first.
  let left = plan.edits;
  while (left.length) {
    const wait = [];
    for (const e of left) { try { editPeriod(s, e.id, { start: e.start, end: e.end }, { today, at }); } catch (err) { if (err.code !== 'OVERLAP') throw err; wait.push(e); } }
    if (wait.length === left.length) throw new CycleError('OVERLAP');
    left = wait;
  }
  for (const a of plan.adds) { const p = logPeriodStart(s, a.start, { today, at }); if (a.end) editPeriod(s, p.id, { end: a.end }, { today, at }); }
  for (const d of plan.clear) if (s.days[d]?.bleeding) logDay(s, d, { bleeding: null }, { today, at });
  for (const d of plan.mark) { logDay(s, d, { bleeding: 'period' }, { today, at }); dismissPrompt(s, `start:${d}`, today); } // she has already said which period it belongs to
  return plan;
}
