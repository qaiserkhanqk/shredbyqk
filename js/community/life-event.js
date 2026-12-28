// Life Event Mode (Implementation Brief 03 §09, B5). Pure: no screen, no network, no clock of its own (`now` is passed).
//
// One optional control: a start date, an end date, a short summary and "End early". The member picks what the event
// should do from a short list of things the app ALREADY supports. Nothing is guessed from the kind of event: choosing
// "Ramadan" says nothing about faith or fasting, "Money pressure" nothing about income, "New baby" nothing about
// pregnancy or the weeks after a birth, and no kind says anything about health. A kind only decides which questions
// and which choices are offered. "Busy week" needs no reason at all.
//
// The event is a bounded layer on top of the plan, never a change to it. S.plan is not written here, ever.
//   protect-evenings  kept INSIDE the event as declared busy windows ({ wd, from, to, label }, the shape
//                     js/community/plan-test.js reads). declared() hands them to "Test this plan" while the event runs.
//                     S.club.windows (the member's own standing windows) is not touched, so there is nothing to undo.
//   pause             the existing pause (js/opportunity.js setPause), from the first to the last date of the event.
//   kit-travel        the existing dated "other kit" exception (js/opportunity.js addException, kind 'equipment',
//                     setup 'travel': exactly what js/barrier.js applyToday writes), one for each date. For today it
//                     also sets profile.setupToday, as applyToday does, because that is what the workout reads.
//   return-route, meal-timing, meal-route, test-times, budget-route
//                     routes only. They open an existing screen. Nothing changes until the member chooses there.
// Each effect records exactly what it wrote, so ending the event takes back only that. Rules for ending:
//   • a pause or an exception the member made or changed themselves is left alone (compared field by field);
//   • dates already lived keep their record (a paused day stays paused in history; a finished session keeps its kit note);
//   • the plan is never restored: an edit made during the event stays (planSig is compared only to say so);
//   • nothing is added afterwards, no session to make up, no reminder switched back on.
// A choice that cannot be applied safely is reported for that choice ('applied' or 'skipped: reason'). There is no
// quiet partial change.
//
// Dates are the member's own local days (YYYY-MM-DD, js/opportunity.js todayKey). An event that ends "today" covers
// the whole of today and ends when the local day rolls over, wherever the member has travelled to.
//
// The private record is S.club.events = { v, seq, list: [event] }, on the phone only. It is created on the first
// apply(), never by a read. Labels and kinds stay there; nothing in this file sends or shares anything.
import * as OPP from '../opportunity.js';

export const EVENTS_VERSION = 1;
export const MAX_DAYS = 60;                                       // [J] longest event: about two months, then set a new one
export const EVENING = Object.freeze({ from: '18:00', to: '22:00' }); // [J] what "evening" means until the member edits it
export const KEEP_ENDED = 12;                                     // [J] ended events kept on the phone for the summary
export const CHOICES = Object.freeze(['merge', 'keep-first', 'keep-new']);
export const DEPTS = Object.freeze(['training', 'meals', 'reminders', 'recovery']);

/** What an event may do. kind 'layer' writes something bounded; 'route' only opens an existing screen. */
export const EFFECTS = Object.freeze({
  'protect-evenings': { kind: 'layer', dept: 'training', label: 'Keep my evenings clear' },
  pause: { kind: 'layer', dept: 'training', label: 'Pause training for these dates' },
  'kit-travel': { kind: 'layer', dept: 'training', label: 'Use the kit I have with me' },
  'test-times': { kind: 'route', dept: 'training', go: 'planTest', label: 'Look at other training times' },
  'return-route': { kind: 'route', dept: 'training', go: 'return', label: 'Open the coming-back step' },
  'meal-timing': { kind: 'route', dept: 'meals', go: 'mealTiming', label: 'Look at meal timing' },
  'meal-route': { kind: 'route', dept: 'meals', go: 'meals', label: 'Open my saved meals' },
  'budget-route': { kind: 'route', dept: 'meals', go: 'budget', label: 'Open my budget' },
});
const Q_DATES = 'Which dates should this cover?', Q_EVE = 'Do you want to keep your evenings clear?', Q_TIMES = 'Do you want to look at other training times?';
/** The kinds on offer. Each lists practical, optional questions and the choices it may offer. Nothing is switched on by default. */
export const KINDS = Object.freeze({
  ramadan: { label: 'Ramadan', questions: [Q_DATES, Q_EVE, Q_TIMES, 'Do you want to look at meal timing? Only if you choose it.'], effects: ['protect-evenings', 'test-times', 'meal-timing'] },
  wedding: { label: 'Wedding', questions: [Q_DATES, Q_EVE, Q_TIMES, 'Would simpler meals help that week?'], effects: ['protect-evenings', 'test-times', 'meal-route'] },
  travel: { label: 'Travel', questions: ['Which dates are you away?', 'Will you have your usual kit?', 'Would a pause suit these dates better?'], effects: ['kit-travel', 'pause', 'test-times'] },
  exams: { label: 'Exams', questions: [Q_DATES, Q_EVE, Q_TIMES, 'Would a pause suit these dates better?'], effects: ['protect-evenings', 'test-times', 'pause'] },
  'new-baby': { label: 'New baby', questions: [Q_DATES, Q_TIMES, 'Would a pause suit these dates better?', 'Would simpler meals help?'], effects: ['test-times', 'pause', 'protect-evenings', 'meal-route'] },
  'job-change': { label: 'Job change', questions: [Q_DATES, Q_EVE, Q_TIMES], effects: ['protect-evenings', 'test-times'] },
  money: { label: 'Money pressure', questions: [Q_DATES, 'Do you want to set a weekly food budget? Only if you choose it.'], effects: ['budget-route', 'meal-route'] },
  'family-emergency': { label: 'Family emergency', questions: [Q_DATES, 'Would a pause help? Nothing is owed while it is on.'], effects: ['pause'] },
  return: { label: 'Returning after a break', questions: ['Do you want to open the coming-back step?'], effects: ['return-route', 'test-times'] },
  busy: { label: 'Busy week', questions: [Q_DATES, Q_EVE, Q_TIMES], effects: ['protect-evenings', 'test-times', 'pause'] },
});
export const KIND_IDS = Object.freeze(Object.keys(KINDS));

/* ---------- small date helpers (keys only; never milliseconds across days) ---------- */
const DAY = 864e5, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const okKey = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && OPP.keyAdd(k, 0) === k;
const dayNo = k => { const [y, m, d] = k.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); };
const span = (a, b) => dayNo(b) - dayNo(a) + 1;
const show = k => { const [, m, d] = k.split('-').map(Number); return `${d} ${MON[m - 1]}`; };
const keys = (a, b) => { const out = []; for (let k = a; k <= b; k = OPP.keyAdd(k, 1)) out.push(k); return out; };
const okTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || ''));
const list = S => S?.club?.events?.list || [];
const samePause = (p, w) => !!p && !!w && p.kind === 'pause' && p.from === w.from && p.until === w.until && p.at === w.at;
const ownEx = (S, k, at) => { const x = OPP.exceptionOn(S, k); return !!x && x.kind === 'equipment' && x.setup === 'travel' && x.at === at; };

/* ---------- validation ---------- */
function norm(input, now) {
  const errors = [], kind = input?.kind, from = input?.from, to = input?.to, today = OPP.todayKey(now);
  if (!KINDS[kind]) errors.push('Choose what kind of event this is, or "Busy week".');
  if (!okKey(from) || !okKey(to)) errors.push('Choose a start date and an end date.');
  else if (from > to) errors.push('The end date is before the start date.');
  else if (span(from, to) > MAX_DAYS) errors.push(`An event can cover up to ${MAX_DAYS} days. For longer, set a new one when this ends.`);
  else if (to < today) errors.push('Those dates have already passed.');
  const seen = new Set(), effects = [];
  for (const raw of Array.isArray(input?.effects) ? input.effects : []) {
    const e = typeof raw === 'string' ? { effect: raw } : raw && typeof raw === 'object' ? { ...raw } : null;
    if (!e || !EFFECTS[e.effect]) { errors.push('One of the choices is not something this app can do.'); continue; }
    if (KINDS[kind] && !input.merged && !KINDS[kind].effects.includes(e.effect)) { errors.push(`"${EFFECTS[e.effect].label}" is not offered for this event.`); continue; }
    if (seen.has(e.effect)) continue;
    seen.add(e.effect);
    if (e.effect === 'protect-evenings') {
      const f = e.from ?? EVENING.from, t = e.to ?? EVENING.to;
      if (!okTime(f) || !okTime(t) || f === t) { errors.push('Check the evening times.'); continue; }
      const inRange = okKey(from) && okKey(to) && from <= to && span(from, to) <= MAX_DAYS ? [...new Set(keys(from, to).map(OPP.weekdayOf))] : [0, 1, 2, 3, 4, 5, 6];
      const days = (Array.isArray(e.days) ? e.days.filter(d => Number.isInteger(d) && d >= 0 && d <= 6) : inRange).filter(d => inRange.includes(d));
      effects.push({ effect: e.effect, from: f, to: t, days: [...new Set(days)].sort((a, b) => a - b) });
    } else effects.push({ effect: e.effect });
  }
  // A pause is settled first, so a kit choice on the same dates can see it and step aside openly.
  effects.sort((a, b) => (a.effect === 'pause' ? -1 : 0) - (b.effect === 'pause' ? -1 : 0));
  if (errors.length) return { ok: false, errors };
  return { ok: true, draft: { kind, from, to, effects, ...(input.merged ? { merged: true } : {}), ...(Array.isArray(input.replaces) ? { replaces: [...input.replaces] } : {}) } };
}

/** Can this one choice be applied now? Read only. ignore: ids of events about to be replaced (their own effects do not block). */
function check(S, d, e, now, opts, ignore, willPause) {
  const today = OPP.todayKey(now), first = d.from > today ? d.from : today, def = EFFECTS[e.effect];
  const mine = list(S).filter(v => ignore.has(v.id)), p = S?.opps?.pause || null;
  const pauseIsMine = !!p && mine.some(v => v.effects.some(x => x.effect === 'pause' && samePause(p, x.wrote?.pause)));
  if (def.kind === 'route') {
    if (e.effect === 'return-route' && p && !pauseIsMine && OPP.pauseOn(S, today)) return { ok: false, reason: 'a pause is on. The coming-back step waits until the pause ends' };
    return { ok: true, route: def.go };
  }
  if (e.effect === 'protect-evenings') return e.days.length ? { ok: true } : { ok: false, reason: 'no evenings were chosen' };
  if (opts?.locked) return { ok: false, reason: 'your coach has locked your plan. Ask your coach about these dates', route: 'coach' };
  if (e.effect === 'pause') {
    if (p && !pauseIsMine) {
      if (p.kind === 'finished') return { ok: false, reason: 'your programme is marked as finished. That stays as it is' };
      if (p.from <= d.to && (p.until == null || p.until >= first)) return { ok: false, reason: 'a pause is already set. It stays as it is' };
    }
    return { ok: true, prev: p && !pauseIsMine ? { ...p } : null };
  }
  if (e.effect === 'kit-travel') {
    if (willPause) return { ok: false, reason: 'training is paused for these dates' };
    const days = [], left = [];
    for (const k of keys(first, d.to)) {
      const x = OPP.exceptionOn(S, k), mineEx = !!x && mine.some(v => v.effects.some(w => w.effect === 'kit-travel' && w.wrote?.ex?.includes(k) && ownEx(S, k, w.wrote.at)));
      if (x && !mineEx) left.push(k); else if (OPP.pauseOn(S, k) && !pauseIsMine) left.push(k); else days.push(k);
    }
    if (!days.length) return { ok: false, reason: 'every date already has its own change or a pause. Those stay as they are' };
    return { ok: true, days, ...(left.length ? { note: `${left.length} date${left.length === 1 ? '' : 's'} already had a change or a pause. ${left.length === 1 ? 'It stays as it is' : 'They stay as they are'}.` } : {}) };
  }
  return { ok: false, reason: 'this choice is not supported' };
}
const lineFor = (d, e) => {
  if (e.effect === 'protect-evenings') return `Evenings from ${e.from} to ${e.to} are marked as taken for these dates. "Test this plan" uses that. Your sessions do not move by themselves.`;
  if (e.effect === 'pause') return 'Training is paused for these dates. Nothing is owed for those days.';
  if (e.effect === 'kit-travel') return 'Workouts on these dates use moves for the kit you have with you. Same muscles.';
  if (e.effect === 'test-times') return 'Opens "Test this plan" so you can look at other training times. Nothing changes until you choose there.';
  if (e.effect === 'return-route') return 'Opens the usual coming-back step. Nothing changes until you choose there.';
  if (e.effect === 'meal-timing') return 'Opens your meal timing settings. Nothing changes until you choose there.';
  if (e.effect === 'meal-route') return 'Opens your saved meals. Nothing is logged for you.';
  return 'Opens your budget. Nothing changes until you choose there.';
};

/* ---------- start, preview, overlap (all read only) ---------- */
/**
 * What this event would do, before anything is saved. Read only.
 * Returns { ok, dates, changes: { training, meals, reminders, recovery }, stays, effects: [{ effect, dept, status, line, note }] }.
 * status is 'ready' or 'skipped: reason'. Nothing is assumed for a department the member did not choose.
 */
export function preview(S, draft, now, opts = {}) {
  const v = norm(draft, now); if (!v.ok) return { ok: false, errors: v.errors };
  const d = v.draft, ignore = new Set(d.replaces || []), changes = Object.fromEntries(DEPTS.map(x => [x, []])), effects = [];
  let willPause = false;
  for (const e of d.effects) {
    const c = check(S, d, e, now, opts, ignore, willPause), dept = EFFECTS[e.effect].dept, line = lineFor(d, e);
    if (c.ok && e.effect === 'pause') willPause = true;
    effects.push({ effect: e.effect, dept, status: c.ok ? 'ready' : `skipped: ${c.reason}`, line, ...(c.note ? { note: c.note } : {}), ...(c.route ? { route: c.route } : {}) });
    if (c.ok) changes[dept].push(c.note ? `${line} ${c.note}` : line);
  }
  const stays = [
    changes.training.length ? 'Your weekly plan, its days and its minutes.' : 'Training: no change. Your plan stays as it is.',
    changes.meals.length ? 'Meals: nothing is logged or changed for you.' : 'Meals: no change.',
    'Reminders: none added, none changed.',
    'Recovery time and sleep: no change.',
    'Finished work and your records.',
    'Any pause or change you set yourself.',
    'Nothing is added afterwards to make up for these dates.',
  ];
  const n = span(d.from, d.to);
  return { ok: true, draft: d, dates: { from: d.from, to: d.to, days: n, line: d.from === d.to ? `${show(d.from)} only.` : `${show(d.from)} to ${show(d.to)}. ${n} days. It ends by itself after ${show(d.to)}.` },
    changes, stays, effects, confirm: effects.some(x => x.status === 'ready') ? 'One confirmation covers what is listed under "What changes".' : 'Nothing would change. You can still save the dates.' };
}

/** Does this draft overlap an event that is running or planned? Read only. */
export function overlap(S, draft, now) {
  const v = norm(draft, now); if (!v.ok) return { overlap: false, errors: v.errors };
  const d = v.draft, skip = new Set(d.replaces || []);
  const hit = list(S).filter(e => e.state === 'active' && !skip.has(e.id) && e.from <= d.to && d.from <= e.to);
  if (!hit.length) return { overlap: false };
  const from = [d.from, ...hit.map(e => e.from)].sort()[0], to = [d.to, ...hit.map(e => e.to)].sort().at(-1);
  const by = new Map();
  for (const e of hit) for (const x of e.effects) by.set(x.effect, { effect: x.effect, ...(x.params || {}) });
  for (const x of d.effects) by.set(x.effect, x);
  // Evening days are worked out again for the longer dates, so the merged event covers all of them.
  const effects = [...by.values()].map(x => (x.effect === 'protect-evenings' ? { effect: x.effect, from: x.from, to: x.to } : x));
  const merged = { kind: hit.every(e => e.kind === d.kind) ? d.kind : 'busy', from, to, effects, merged: true, replaces: hit.map(e => e.id) }; // the earliest start is kept, so dates already paused keep their record
  const fits = span(merged.from, merged.to) <= MAX_DAYS;
  return { overlap: true, with: hit.map(e => e.id), choices: fits ? [...CHOICES] : CHOICES.filter(c => c !== 'merge'),
    merged: fits ? merged : null, preview: fits ? preview(S, merged, now) : null,
    line: 'These dates overlap an event you already have. Merge them, keep the first, or keep the new one.' };
}

/** Check the dates and choices and return the preview first. Read only: nothing is saved until apply(). */
export function start(S, { kind, from, to, effects = [], now } = {}) {
  const v = norm({ kind, from, to, effects }, now); if (!v.ok) return { ok: false, errors: v.errors };
  return { ok: true, draft: v.draft, questions: [...KINDS[kind].questions], offers: KINDS[kind].effects.map(id => ({ effect: id, label: EFFECTS[id].label })),
    preview: preview(S, v.draft, now), overlap: overlap(S, v.draft, now) };
}

/* ---------- apply and end (the only writers) ---------- */
function endOne(S, ev, now, by) {
  const today = OPP.todayKey(now), ds = new Date(now).toDateString(), out = [];
  for (const x of ev.effects) {
    if (x.status !== 'applied' || !x.wrote) continue;
    if (x.effect === 'pause') {
      const p = S?.opps?.pause;
      if (!samePause(p, x.wrote.pause)) { out.push({ effect: x.effect, status: 'left: the pause was changed after the event set it' }); continue; }
      if (by !== 'early') { out.push({ effect: x.effect, status: 'ended: it stopped on its last date' }); continue; }
      if (ev.from < today) { OPP.setPause(S, { kind: 'pause', from: ev.from, until: OPP.keyAdd(today, -1), now }); out.push({ effect: x.effect, status: 'ended: the pause stops from today. Earlier dates keep their record' }); }
      else { if (x.wrote.prev) S.opps.pause = { ...x.wrote.prev }; else OPP.clearPause(S); out.push({ effect: x.effect, status: 'ended: the pause is removed' }); }
    } else if (x.effect === 'kit-travel') {
      let removed = 0, kept = 0;
      for (const k of x.wrote.ex || []) {
        if (k < today || !ownEx(S, k, x.wrote.at)) continue;
        const st = k === today ? OPP.range(S, k, k, now)[0]?.status : null;
        if (st === 'completed' || st === 'partial') { kept++; continue; } // today's work is done: its note stays with it
        OPP.removeException(S, k); removed++;
        if (k === today && (x.wrote.setup || []).includes(ds) && S.profile?.setupToday?.key === 'travel' && S.profile.setupToday.day === ds) delete S.profile.setupToday;
      }
      out.push({ effect: x.effect, status: `ended: ${removed} date${removed === 1 ? '' : 's'} went back to your usual kit${kept ? '. Today is already done and keeps its note' : ''}` });
    } else out.push({ effect: x.effect, status: 'ended' });
  }
  ev.state = 'ended'; ev.endedAt = now; ev.endedBy = by; ev.planEdited = OPP.planSig(S) !== ev.sig;
  return { id: ev.id, by, planEdited: ev.planEdited, effects: out,
    lines: ['The event has ended. Your plan is as you left it.', ...(ev.planEdited ? ['You changed your plan while it ran. That change stays.'] : []), 'Nothing is added to make up for those dates.'] };
}
const trim = E => { const ended = E.list.filter(e => e.state === 'ended'); if (ended.length > KEEP_ENDED) { const drop = new Set(ended.slice(0, ended.length - KEEP_ENDED).map(e => e.id)); E.list = E.list.filter(e => !drop.has(e.id)); } };

/**
 * Save the event and apply each chosen effect. Returns each effect's status: 'applied' or 'skipped: reason'.
 * opts: { locked (a coach lock: plan-touching choices are skipped and say so), resolve: 'merge' | 'keep-first' | 'keep-new' }.
 * With an overlap and no `resolve`, nothing is written and the choices come back.
 */
export function apply(S, draft, now, opts = {}) {
  if (!S) return { ok: false, errors: ['Nothing to save to.'] };
  let v = norm(draft, now); if (!v.ok) return { ok: false, errors: v.errors };
  const ov = overlap(S, v.draft, now), replaced = [];
  if (ov.overlap) {
    if (!ov.choices.includes(opts.resolve)) return { ok: false, reason: 'overlap', overlap: ov };
    if (opts.resolve === 'keep-first') return { ok: true, kept: 'first', written: false, effects: [], line: 'Your first event stays. The new one was not saved.' };
    if (opts.resolve === 'merge') { v = norm(ov.merged, now); if (!v.ok) return { ok: false, errors: v.errors }; }
    for (const id of ov.with) replaced.push(endEarly(S, id, now));
  }
  const d = v.draft, E = ((S.club ||= {}).events ||= { v: EVENTS_VERSION, seq: 0, list: [] });
  const today = OPP.todayKey(now), ds = new Date(now).toDateString();
  const ev = { id: `le-${Number(now).toString(36)}-${++E.seq}`, kind: d.kind, from: d.from, to: d.to, state: 'active', at: now, sig: OPP.planSig(S), rev: OPP.planRev(S), windows: [], effects: [] };
  let paused = false;
  for (const e of d.effects) {
    const c = check(S, d, e, now, opts, new Set(), paused), rec = { effect: e.effect, status: c.ok ? 'applied' : `skipped: ${c.reason}`, ...(c.note ? { note: c.note } : {}) };
    if (c.ok && e.effect === 'pause') {
      const p = OPP.setPause(S, { kind: 'pause', from: d.from, until: d.to, now });
      rec.wrote = { pause: { from: p.from, until: p.until, at: p.at }, prev: c.prev }; paused = true;
    } else if (c.ok && e.effect === 'kit-travel') {
      for (const k of c.days) OPP.addException(S, k, { kind: 'equipment', setup: 'travel' }, now);
      rec.wrote = { ex: c.days, at: now, setup: [] };
      if (c.days.includes(today) && S.profile?.setupToday?.day !== ds) { (S.profile ||= {}).setupToday = { key: 'travel', day: ds }; rec.wrote.setup.push(ds); }
    } else if (c.ok && e.effect === 'protect-evenings') {
      rec.params = { from: e.from, to: e.to, days: e.days };
      ev.windows = e.days.map(wd => ({ wd, from: e.from, to: e.to, label: '' })); rec.wrote = { windows: ev.windows.length };
    } else if (c.ok) rec.wrote = { route: c.route };
    if (c.route) rec.route = c.route;
    ev.effects.push(rec);
  }
  E.list.push(ev); trim(E);
  return { ok: true, id: ev.id, written: true, effects: ev.effects.map(({ effect, status, note, route }) => ({ effect, status, ...(note ? { note } : {}), ...(route ? { route } : {}) })),
    routes: ev.effects.filter(x => x.status === 'applied' && x.route).map(x => x.route), replaced };
}

/** "End early": takes back only what this event wrote, from today on. */
export function endEarly(S, id, now) {
  const ev = list(S).find(e => e.id === id && e.state === 'active');
  if (!ev) return { ok: false, reason: 'not-found' };
  return { ok: true, ...endOne(S, ev, now, 'early') };
}

/**
 * Run at launch and when the local day changes. Ends events whose last date has passed and, on a travel date, sets
 * today's kit the way js/barrier.js applyToday does. With nothing to do it writes nothing.
 */
export function expire(S, now) {
  const today = OPP.todayKey(now), ds = new Date(now).toDateString(), ended = [];
  for (const ev of list(S)) {
    if (ev.state !== 'active') continue;
    if (ev.to < today) { ended.push(endOne(S, ev, now, 'expired')); continue; }
    if (ev.from > today) continue;
    for (const x of ev.effects) {
      if (x.effect !== 'kit-travel' || x.status !== 'applied' || !x.wrote?.ex?.includes(today) || !ownEx(S, today, x.wrote.at)) continue;
      if (S.profile?.setupToday?.day === ds) continue; // today already has a kit choice: leave it
      (S.profile ||= {}).setupToday = { key: 'travel', day: ds }; x.wrote.setup.push(ds);
    }
  }
  if (ended.length) trim(S.club.events);
  return { ended, changed: ended.length > 0 };
}

/* ---------- reads for the screen and for "Test this plan" ---------- */
/** Events running today and events still to come, for the summary and "End early". Read only. */
export function summary(S, now) {
  const today = OPP.todayKey(now), row = e => ({ id: e.id, kind: e.kind, label: KINDS[e.kind]?.label || 'Event', from: e.from, to: e.to,
    line: e.from === e.to ? `${show(e.from)} only` : `${show(e.from)} to ${show(e.to)}`, endsToday: e.to === today,
    effects: e.effects.map(x => ({ effect: x.effect, label: EFFECTS[x.effect]?.label || x.effect, status: x.status })), canEnd: true });
  const live = list(S).filter(e => e.state === 'active' && e.to >= today);
  const active = live.filter(e => e.from <= today).map(row), upcoming = live.filter(e => e.from > today).map(row);
  return { active, upcoming, line: active.length ? `${active[0].label}. ${active[0].line}.${active[0].endsToday ? ' Last day today.' : ''}` : upcoming.length ? `${upcoming[0].label} starts ${show(upcoming[0].from)}.` : '' };
}
/** Is any event covering this local date? Read only. */
export const activeOn = (S, key) => list(S).filter(e => e.state === 'active' && e.from <= key && key <= e.to).map(e => e.id);
/**
 * The declared windows for "Test this plan" (js/community/plan-test.js run opts.declared): the member's own standing
 * windows plus the evenings protected by events that are running or planned. Read only; returns a new object.
 */
export function declared(S, now, base = S?.club?.windows) {
  const today = OPP.todayKey(now), extra = list(S).filter(e => e.state === 'active' && e.to >= today).flatMap(e => e.windows || []);
  return { free: [...(base?.free || [])], busy: [...(base?.busy || []), ...extra.map(w => ({ ...w }))], travel: [...(base?.travel || [])], ...(base?.limit ? { limit: base.limit } : {}) };
}
