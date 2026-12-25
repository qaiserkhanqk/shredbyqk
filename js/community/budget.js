// Personal Health Budget (Implementation Brief 03 §09, B6). Pure: no screen, no network, no clock of its own.
//
// Three optional, private limits in one place, each of which may be left as "No limit set":
//   time    minutes a week the member has for training, preparation, travel and optional tasks
//   food    a weekly food budget in the member's own currency, PKR or AED
//   habits  how many new habits to take on at once, 1 to 3
// "No limit set" is stored as null and is never the same as 0. A limit of 0 is a real answer.
// These are practical limits the member typed. They are not a score of any kind and say nothing about health.
//
// Rules this file keeps:
//   • ONE calculation for the week (week()). Training comes from the plan (days x minutes); preparation, travel and
//     optional tasks are passed in. Something shared by two departments (one shop for two meals) is counted once.
//   • Every number carries a unit. Numbers with different units are never added: add() refuses, and week() lists the
//     item under `refused` instead of guessing. Daily and per-portion times count only with an explicit number of
//     days or portions in the week.
//   • Protected sleep, family commitments and safety actions are listed and left alone. They are never part of the
//     total and never offered in a trade-off. Neither is anything marked essential (safety, prescribed rehab,
//     essential nutrition).
//   • At most ONE trade-off sentence (tradeoff()), and only when two things compete for the same time.
//   • Prices are only ones the member typed or ones with a named source, each with a date. A price that is not there
//     is "unknown": never 0, never made up. There are no exchange rates here: a price in the other currency is
//     "unknown, needs a price in PKR" (or AED). Household costs and the member's own costs are kept apart.
//   • A swap is only ever between two foods the member already eats, in the same group, for the same amount, so
//     nothing is cut to meet a price. A food that meets an allergy or a preference is never offered. No calorie
//     number is ever written by this file, with or without calorie-free mode (js/nocal.js).
//
// The private record is S.club.budget = { v, time, food, habits, at }, on the phone only, created by set() and never
// by a read. Everything in it can be edited or cleared.
import * as OPP from '../opportunity.js';
import { noKcal } from '../nocal.js';

export const BUDGET_VERSION = 1;
export const CURRENCIES = Object.freeze(['PKR', 'AED']);
export const HABITS = Object.freeze({ min: 1, max: 3 });          // from the brief: one to three new habits at once
export const WEEK_MINUTES = 7 * 24 * 60;                          // the most minutes a week can hold (a sanity limit, not advice)
export const MAX_AMOUNT = 10_000_000;                             // [J] a typing-slip guard on the weekly amount, not a judgement about spending
export const UNIT = Object.freeze({ week: 'min/week', day: 'min/day', portion: 'min/portion' });
export const NO_LIMIT = 'No limit set';
const PROTECTED = Object.freeze(['sleep', 'family', 'safety']);
const ESSENTIAL_DEPTS = Object.freeze(['safety', 'rehab']);
const num = x => typeof x === 'number' && Number.isFinite(x);
const okDate = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && OPP.keyAdd(k, 0) === k;
const money = x => Math.round(x * 100) / 100;
const low = x => String(x ?? '').trim().toLowerCase();

/* ---------- units ---------- */
/** A number with its unit. */
export const qty = (value, unit) => ({ value, unit });
/** Add two quantities. Different units are refused, never converted. */
export function add(a, b) {
  if (!a || !b || !num(a.value) || !num(b.value) || !a.unit || !b.unit) return { ok: false, reason: 'not-a-quantity' };
  if (a.unit !== b.unit) return { ok: false, reason: 'unit-mismatch', units: [a.unit, b.unit] };
  return { ok: true, value: a.value + b.value, unit: a.unit };
}
/** One item as minutes a week, or a plain reason why it cannot be counted. */
function weekly(item) {
  if (!item || !num(item.minutes) || item.minutes < 0) return { ok: false, why: 'no time given yet' };
  if (item.unit === UNIT.week) return { ok: true, q: qty(item.minutes, UNIT.week) };
  if (item.unit === UNIT.day) return Number.isInteger(item.days) && item.days >= 1 && item.days <= 7 ? { ok: true, q: qty(item.minutes * item.days, UNIT.week) } : { ok: false, refused: true, why: 'a daily time needs the number of days in the week' };
  if (item.unit === UNIT.portion) return Number.isInteger(item.portions) && item.portions >= 1 ? { ok: true, q: qty(item.minutes * item.portions, UNIT.week) } : { ok: false, refused: true, why: 'a time for each portion needs the number of portions in the week' };
  return { ok: false, refused: true, why: 'the unit is not one this adds up' };
}

/* ---------- the three limits ---------- */
/** The limits as they are. Read only. Each is { set:false } ("No limit set") or { set:true, ... }. */
export function get(S) {
  const b = S?.club?.budget || {};
  const time = num(b.time?.minutes) ? { set: true, minutes: b.time.minutes, unit: UNIT.week } : { set: false };
  const food = num(b.food?.amount) && CURRENCIES.includes(b.food.currency) ? { set: true, amount: b.food.amount, currency: b.food.currency, unit: 'per week' } : { set: false };
  const habits = Number.isInteger(b.habits) ? { set: true, count: b.habits } : { set: false };
  return { time, food, habits, lines: [
    time.set ? `Time: ${time.minutes} minutes a week.` : `Time: ${NO_LIMIT}.`,
    food.set ? `Food: ${food.currency} ${food.amount} a week.` : `Food: ${NO_LIMIT}.`,
    habits.set ? `New habits at once: ${habits.count}.` : `New habits at once: ${NO_LIMIT}.`] };
}
/**
 * Set one or more limits. patch: { time: minutes | null, food: { amount, currency } | null, habits: 1–3 | null }.
 * null means "No limit set". Nothing is written unless every value given is valid.
 */
export function set(S, patch = {}, now) {
  const errors = [], next = {};
  if ('time' in patch) {
    if (patch.time === null) next.time = null;
    else if (Number.isInteger(patch.time) && patch.time >= 0 && patch.time <= WEEK_MINUTES) next.time = { minutes: patch.time, unit: UNIT.week };
    else errors.push('Time is whole minutes a week, or "No limit set".');
  }
  if ('food' in patch) {
    const f = patch.food;
    if (f === null) next.food = null;
    else if (f && num(f.amount) && f.amount >= 0 && f.amount <= MAX_AMOUNT && CURRENCIES.includes(f.currency)) next.food = { amount: money(f.amount), currency: f.currency, unit: 'per week' };
    else errors.push('The food budget is an amount a week in PKR or AED, or "No limit set".');
  }
  if ('habits' in patch) {
    if (patch.habits === null) next.habits = null;
    else if (Number.isInteger(patch.habits) && patch.habits >= HABITS.min && patch.habits <= HABITS.max) next.habits = patch.habits;
    else errors.push(`New habits at once is ${HABITS.min} to ${HABITS.max}, or "No limit set".`);
  }
  if (!S || errors.length) return { ok: false, errors: errors.length ? errors : ['Nothing to save to.'] };
  if (!Object.keys(next).length) return { ok: false, errors: ['Nothing was changed.'] };
  const b = ((S.club ||= {}).budget ||= { v: BUDGET_VERSION, time: null, food: null, habits: null, at: null });
  Object.assign(b, next); b.at = num(now) ? now : b.at;
  return { ok: true, budget: get(S) };
}
/** Back to "No limit set". which: 'time' | 'food' | 'habits' | 'all'. Writes nothing when there is nothing saved. */
export function clear(S, which = 'all', now) {
  const b = S?.club?.budget; if (!b) return { ok: true, changed: false };
  const names = which === 'all' ? ['time', 'food', 'habits'] : ['time', 'food', 'habits'].includes(which) ? [which] : null;
  if (!names) return { ok: false, errors: ['Choose time, food or habits.'] };
  let changed = false; for (const n of names) if (b[n] != null) { b[n] = null; changed = true; }
  if (changed && num(now)) b.at = now;
  return { ok: true, changed };
}
/** Room for one more new habit? activeNew: how many are under way. No limit set: always room, and it says so. */
export function habitRoom(S, activeNew = 0) {
  const h = get(S).habits, n = Number.isInteger(activeNew) && activeNew >= 0 ? activeNew : 0;
  if (!h.set) return { set: false, ok: true, room: null, line: NO_LIMIT };
  const room = Math.max(0, h.count - n);
  return { set: true, ok: room > 0, room, limit: h.count, line: room > 0 ? `Room for ${room} more.` : `You chose ${h.count} at a time. A new one can wait until one of these feels settled.` };
}

/* ---------- one calculation for the week ---------- */
function training(plan) {
  const days = [...new Set((plan?.days || []).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))], m = plan?.minutes;
  if (!days.length) return { sessions: 0, q: qty(0, UNIT.week) };
  let sum = qty(0, UNIT.week);
  for (const d of days) {
    const v = num(m) ? m : m && typeof m === 'object' && num(+m[d]) && m[d] != null ? +m[d] : null;
    if (v == null) return { sessions: days.length, q: null };
    sum = add(sum, qty(v, UNIT.week));
  }
  return { sessions: days.length, q: qty(sum.value, UNIT.week) };
}
/**
 * The week in one place. Read only.
 * inputs: { plan (default S.plan), prep, travel, tasks: [{ label, minutes, unit, days?, portions?, shared? }],
 *           protected: [{ label, kind: 'sleep'|'family'|'safety', minutes?, unit? }] }.
 * Returns { unit, lines, unknown, refused, total: { known, unit, complete }, limit, free, over, protected, line }.
 * free is null with no limit. With something still unknown, free is "at most" and over is only true when the known
 * part alone is already past the limit.
 */
export function week(S, inputs = {}) {
  const lines = [], unknown = [], refused = [], seen = new Map();
  let total = qty(0, UNIT.week);
  const count = (dept, label, q, extra = {}) => { const r = add(total, q); if (!r.ok) { refused.push({ dept, label, why: 'the unit is not one this adds up' }); return; } total = qty(r.value, r.unit); lines.push({ dept, label, minutes: q.value, unit: q.unit, ...extra }); };
  const t = training(inputs.plan || S?.plan);
  if (t.q) { if (t.sessions) count('training', `${t.sessions} planned session${t.sessions === 1 ? '' : 's'}`, t.q); }
  else unknown.push({ dept: 'training', label: 'Planned sessions', why: 'the plan has no session length yet' });
  for (const dept of ['prep', 'travel', 'tasks']) for (const item of inputs[dept] || []) {
    const label = String(item?.label || dept), w = weekly(item);
    if (!w.ok) { (w.refused ? refused : unknown).push({ dept, label, why: w.why }); continue; }
    if (item.shared) {
      // Shared by two departments: counted once, at the longest time given for it.
      const had = seen.get(item.shared);
      if (had) { if (w.q.value > had.minutes) { total = qty(total.value - had.minutes + w.q.value, UNIT.week); had.minutes = w.q.value; } had.sharedWith = [...(had.sharedWith || []), label]; continue; }
      count(dept, label, w.q, { shared: item.shared }); seen.set(item.shared, lines.at(-1)); continue;
    }
    count(dept, label, w.q, dept === 'tasks' ? { optional: true } : {});
  }
  const kept = (inputs.protected || []).filter(p => PROTECTED.includes(p?.kind)).map(p => { const w = weekly(p); return { label: String(p.label || p.kind), kind: p.kind, minutes: w.ok ? w.q.value : null, unit: UNIT.week, kept: true }; });
  const lim = get(S).time, complete = unknown.length === 0 && refused.length === 0;
  const limit = lim.set ? { minutes: lim.minutes, unit: UNIT.week } : null;
  const free = limit ? { minutes: limit.minutes - total.value, unit: UNIT.week, atMost: !complete } : null;
  const over = !limit ? null : total.value > limit.minutes ? true : complete ? false : null;
  const open = unknown.length + refused.length;
  const line = !limit ? `About ${total.value} minutes this week${open ? `, plus ${open} item${open === 1 ? '' : 's'} with no time yet` : ''}. ${NO_LIMIT}.`
    : open ? `At least ${total.value} of your ${limit.minutes} minutes this week. ${open} item${open === 1 ? ' has' : 's have'} no time yet.`
      : `About ${total.value} of your ${limit.minutes} minutes this week.`;
  return { unit: UNIT.week, lines, unknown, refused, total: { known: total.value, unit: UNIT.week, complete }, limit, free, over, protected: kept,
    keeps: kept.length ? 'Sleep, family time and safety actions stay as they are. They are not part of this sum.' : null, line };
}

/* ---------- one trade-off ---------- */
const ORDER = { tasks: 0, meals: 1, prep: 1, travel: 2, training: 3 };
const isEssential = x => x.essential === true || ESSENTIAL_DEPTS.includes(x.dept) || PROTECTED.includes(x.kind);
/**
 * At most one sentence, or null. items: [{ dept, label, minutes, essential }] in minutes for the SAME stretch of time
 * as freeMinutes. An essential item (safety, prescribed rehab, essential nutrition, protected time) is never the thing
 * reviewed. Null when everything fits, when no limit is known, or when only essential things compete.
 */
export function tradeoff(S, { freeMinutes, items = [] } = {}) {
  if (!num(freeMinutes) || freeMinutes < 0) return null;
  const xs = items.filter(x => x && num(x.minutes) && x.minutes > 0 && x.label && x.dept && (x.unit == null || x.unit === 'min'));
  if (xs.length < 2 || xs.reduce((a, x) => a + x.minutes, 0) <= freeMinutes) return null;
  const can = xs.filter(x => !isEssential(x)).sort((a, b) => (ORDER[a.dept] ?? 1) - (ORDER[b.dept] ?? 1) || b.minutes - a.minutes);
  if (!can.length) return null;
  const review = can[0], rest = xs.filter(x => x !== review);
  const keep = rest.find(isEssential) || rest.find(x => x.dept === 'training') || rest[0];
  const free = Math.round(freeMinutes), a = review.label, k = keep.label;
  const ask = review.dept === 'tasks' ? `Keep your ${k} and leave this ${a} for now?` : `Keep your ${k} and review a ${review.dept === 'training' ? 'shorter' : 'quicker'} ${a}?`;
  return { line: `You have ${free} minute${free === 1 ? '' : 's'} free. This ${a} needs ${Math.round(review.minutes)}. ${ask}`,
    free: qty(free, 'min'), keep: { dept: keep.dept, label: k }, review: { dept: review.dept, label: a, minutes: review.minutes, unit: 'min' },
    go: review.dept === 'training' ? 'shortToday' : review.dept === 'tasks' ? null : 'meals' };
}

/* ---------- food budget ---------- */
const restricted = (f, lists) => { const tags = [f.item, ...(f.tags || []), ...(f.contains || [])].map(low); return lists.some(x => tags.includes(low(x))); };
/**
 * The week's foods at the prices there are. Read only.
 * args:  { budget (default: the saved food limit), prices: [{ item, amount, currency, per, date, source }],
 *          foods: [{ item, amount, unit, per:'week', group?, essential?, household?, tags? }] }
 * opts:  { allergies, avoid (preferences), nocal (calorie-free mode), covers: 'all' | 'mine' | 'household', today }
 * A price counts only with an amount, PKR or AED, a unit ("per"), a date and a source ('you' or a named source).
 * Returns { currency, lines, totals: { mine, household }, total, over, needsPrice, swap, line }.
 */
export function food(S, { budget, prices = [], foods = [] } = {}, opts = {}) {
  const saved = get(S).food, b = budget === undefined ? (saved.set ? { amount: saved.amount, currency: saved.currency } : null) : budget;
  const hasBudget = !!b && num(b.amount) && CURRENCIES.includes(b.currency);
  const good = prices.filter(p => p && p.item && num(p.amount) && p.amount >= 0 && CURRENCIES.includes(p.currency) && p.per && okDate(p.date) && low(p.source) && (!opts.today || p.date <= opts.today));
  const cur = hasBudget ? b.currency : CURRENCIES.includes(opts.currency) ? opts.currency : new Set(good.map(p => p.currency)).size === 1 ? good[0].currency : null;
  const name = x => (opts.nocal ? noKcal(String(x)) : String(x));
  const priceOf = f => {
    const mine = good.filter(p => low(p.item) === low(f.item));
    if (f.per !== 'week' || !num(f.amount) || f.amount < 0 || !f.unit) return { cost: 'unknown, needs a weekly amount' };
    if (!cur) return { cost: 'unknown, choose PKR or AED first' };
    const fit = mine.filter(p => p.currency === cur && p.per === f.unit).sort((x, y) => (x.date < y.date ? 1 : -1))[0];
    if (fit) return { cost: { value: money(fit.amount * f.amount), currency: cur, unit: 'per week' }, each: fit.amount, date: fit.date, source: fit.source === 'you' ? 'you' : String(fit.source) };
    if (mine.some(p => p.currency === cur)) return { cost: `unknown, needs a price per ${f.unit}` };
    if (mine.length) return { cost: `unknown, needs a price in ${cur}` };
    return { cost: 'unknown' };
  };
  const rows = foods.filter(f => f && f.item).map(f => ({ f, ...priceOf(f) }));
  const lines = rows.map(r => ({ item: name(r.f.item), cost: r.cost, household: !!r.f.household, ...(r.date ? { date: r.date, source: r.source } : {}) }));
  const sum = xs => ({ known: money(xs.reduce((a, r) => a + (typeof r.cost === 'object' ? r.cost.value : 0), 0)), complete: xs.every(r => typeof r.cost === 'object'), currency: cur, unit: 'per week' });
  const mine = rows.filter(r => !r.f.household), house = rows.filter(r => r.f.household);
  const scope = opts.covers === 'mine' ? mine : opts.covers === 'household' ? house : rows, total = sum(scope);
  const needsPrice = rows.filter(r => typeof r.cost !== 'object').map(r => ({ item: name(r.f.item), why: r.cost }));
  const over = !hasBudget || !cur ? null : total.known > b.amount ? true : total.complete ? false : null;
  // A swap between two foods already eaten: same group, same unit, same amount. Never an essential food, never a restricted one.
  let swap = null;
  if (hasBudget && over !== false) {
    const lists = [...(opts.allergies || []), ...(opts.avoid || [])], priced = rows.filter(r => typeof r.cost === 'object' && r.f.group);
    for (const from of priced) for (const to of priced) {
      if (from === to || from.f.essential || from.f.group !== to.f.group || from.f.unit !== to.f.unit || !(to.each < from.each) || restricted(to.f, lists)) continue;
      const diff = money((from.each - to.each) * from.f.amount);
      if (!swap || diff > swap.difference.value) swap = { from: name(from.f.item), to: name(to.f.item), amount: from.f.amount, unit: from.f.unit, difference: { value: diff, currency: cur, unit: 'per week' }, dates: [from.date, to.date], sources: [from.source, to.source],
        line: `At the prices you have, ${name(to.f.item)} costs less than ${name(from.f.item)} for the same amount. Review that swap?` };
    }
  }
  const n = needsPrice.length;
  const line = !rows.length ? 'No foods to price yet.'
    : n ? `${n} food${n === 1 ? ' needs' : 's need'} a price before this adds up.${total.known ? ` The rest come to about ${cur} ${total.known} a week.` : ''}`
      : `At the prices you have, these foods come to about ${cur} ${total.known} a week.${hasBudget ? (over ? ` That is above the ${b.currency} ${b.amount} you set.` : ' That is within what you set.') : ` ${NO_LIMIT}.`}`;
  return { currency: cur, budget: hasBudget ? { amount: b.amount, currency: b.currency, unit: 'per week' } : null, lines, totals: { mine: sum(mine), household: sum(house) }, total, over, needsPrice, swap,
    keeps: 'Nothing here cuts a food you need. Allergies and preferences stay as you set them.', line };
}
