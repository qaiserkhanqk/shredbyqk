// A week of meals on seven real dates, and the ONE place every screen asks "what is planned for this date?"
// (QK brief 02 sections 6 and 7, 25 Dec 2026). Pure: no DOM, no storage, no clock (pass `now`), no network.
//
// Before this file the app had one repeating day (S.food.plan) and a meal-out override for today. That still works
// exactly as it did whenever the week feature is off, there is no approved week, or the date is outside it.
//
//   planWeek()    builds a DRAFT for seven dates. Each date gets its own target from js/food-target.js targetOn()
//                 (training day, bigger-meal day, planned events) and its own ordinary QK day plan from the existing
//                 builder; shared recipes and QK versions are then placed into lunch and dinner and their portions are
//                 fitted with the existing solver. The same inputs, dates, version and seed give the same draft.
//   approve()     makes a draft the week. One step, safe to repeat, reversible (undoApprove), whole-or-nothing.
//   resolveDay()  the single resolver. Home, Nutrition, chat, the coach view, logging, reminders, the shopping list
//                 and export all read the day through it, so they cannot disagree.
//   weekGrocery() sums the meals actually chosen on each date (raw grams, added before rounding).
//
// Order of authority for a date: a coach's plan > a planned meal out that the week was not built with > the approved
// week > the ordinary repeating plan. A draft never changes anything until it is approved. A new coach plan cancels a
// waiting draft and retires an approved week (onCoachPlan). Nothing here changes a target.
//
// [J] marks a working judgement. Tolerances are the app's existing ones: a day is "short" under 90% of its calories or
// 85% of its protein (js/dietplan.js shortOf), "over" above 110% (js/dietplan.js makePlan), and a swap must match
// within 8% calories and 15% protein (js/foodmemory.js SWAP_TOL).
import { eatenEntries } from './fooddays.js'; // the one list of food eaten (26 Dec 2026, audit J11)
import * as N from './nutrition.js';
import { closedRules } from './food-names.js';
import { FOODS, DEFAULT_ANSWERS, makePlan, solve, planError, perUnit, allowed, rulesOf, refuseFrom, retotal, recipeAllowed, recipeItem, isRecipeItem, splitFor, familyOf, dietRule } from './dietplan.js';
import { targetOn } from './food-target.js';
import { dayKey, groceryFromGrams, groceryText } from './foodplus.js';
import { applyToAnswers, applyToRules, guardsOf } from './nutrition-conditions.js';
import { foodBias, optionScore } from './bloodsplan.js';
import { sameMacros } from './foodmemory.js';
import { dayShape } from './eatout.js';
import { checkRecipeRef, recipeTotals, refId, portionIngredients } from './recipe-ref.js';

export const WEEK_VERSION = 1;
const DAY = 864e5, KEYS = ['kcal', 'protein', 'carbs', 'fat'];
const noon = k => Date.parse(k + 'T12:00');
export const addDays = (k, n) => dayKey(noon(k) + n * DAY);
/** The seven local dates of a week starting on `start` (YYYY-MM-DD). */
export const weekKeys = start => Array.from({ length: 7 }, (_, i) => addDays(start, i));
const hash = s => { let a = 0x811c9dc5; for (let i = 0; i < s.length; i++) a = Math.imul(a ^ s.charCodeAt(i), 0x01000193); return (a >>> 0).toString(36); };
const MAINS = /^(lunch|dinner)$/i;

/* ---------- The member's rules, as the planner sees them ---------- */
/** { rules, answers, dislikes } from the saved state: diet, allergies, whole kinds refused, health guards, halal
 *  setting, foods they do not eat, where they shop and budget. Read fresh every time; never cached. */
export function constraints(S = {}, opts = {}) {
  const f = S.food || {}, base = rulesOf(S), dislikes = (f.dislikes || []).map(d => d.key);
  // No allergy answer yet: the common allergens stay out of anything new (1 Jan 2027). opts.own: an agreed week is held only
  // to what the member said, so an open question never takes their meals away.
  if (!opts.own) base.avoid = closedRules(base, f).avoid;
  const rules = applyToRules(base, S, opts.cond || {});
  const a = { ...DEFAULT_ANSWERS, ...(f.planAnswers || {}), likes: { ...DEFAULT_ANSWERS.likes, ...(f.planAnswers?.likes || {}) } };
  a.where ||= S.profile?.shopsIn; a.budget ||= S.profile?.foodBudget || 'normal';
  const answers = { ...applyToAnswers({ ...a, diet: base.diet, avoid: base.avoid, noTags: base.noTags, refuse: refuseFrom(dislikes) }, S, opts.cond || {}), showNonHalal: base.showNonHalal };
  return { rules, answers, dislikes };
}
const rulesFp = c => hash(JSON.stringify([c.rules.diet, [...(c.rules.avoid || [])].sort(), [...(c.rules.noTags || [])].sort(), !!c.rules.showNonHalal, [...c.dislikes].sort(), c.answers.meals, c.answers.budget, c.answers.where]));

/* ---------- One option built around a shared recipe or a QK version ---------- */
const NO_CARB_SIDE = ['biryani', 'alooParatha', 'paratha', 'chanaChaat', 'besanChilla'];
const carbHeavy = per => per.kcal > 0 && (per.carbs * 4) / per.kcal > 0.4; // [J] rice or bread is already in the pot
const RX_GRID = [0.5, 1, 1.5, 2];                                          // [J] practical portions of a pot
function sidesFor(A, turn, wantCarb) {
  const items = [];
  if (wantCarb) { const liked = new Set(A.likes?.main || []), pool = ['roti', 'rice'].filter(id => allowed(FOODS[id], A)), pick = pool.filter(id => liked.has(id)); const use = pick.length ? pick : pool; if (use.length) items.push({ id: use[turn % use.length], amount: FOODS[use[turn % use.length]].min }); }
  if (allowed(FOODS.salad, A)) items.push({ id: 'salad', amount: 1, fixed: true });
  return items;
}
const finish = (title, raw) => { const p = retotal({ meals: [{ options: [{ title, items: raw.map(({ id, amount, rx }) => ({ id, amount, ...(rx ? { rx } : {}) })) }] }] }); return p.meals[0].options[0] || null; };
/**
 * choice: { k: 'A', ref } | { k: 'B', foodId }. target: the meal's { kcal, protein, carbs, fat }.
 * Returns a plan option ({ title, items, total, error, from }) or null when it cannot be built or is not allowed.
 * maxServings caps a recipe's portion (what is left of the pot).
 */
export function buildOption(choice, target, c, { turn = 0, maxServings = 2, fixedServings = null } = {}) {
  const A = c.answers;
  if (choice.k === 'A') {
    const r = choice.ref; if (!checkRecipeRef(r) || !recipeAllowed(r, c.rules)) return null;
    const per = recipeTotals(r).perServing, id = refId(r);
    let best = null;
    for (const s of (fixedServings ? [fixedServings] : RX_GRID.filter(v => v <= maxServings + 1e-9))) {
      const lead = Object.fromEntries(KEYS.map(k => [k, per[k] * s])), sides = sidesFor(A, turn, !carbHeavy(per));
      // The sides are solved against what the recipe leaves of the meal; the meal as a whole is then scored.
      const left = Object.fromEntries(KEYS.map(k => [k, Math.max(0, target[k] - lead[k])]));
      const st = sides.some(i => !i.fixed) ? solve(sides, left).total : sides.reduce((t, i) => { const u = perUnit(i.id); for (const k of KEYS) t[k] += u[k] * i.amount; return t; }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });
      const total = Object.fromEntries(KEYS.map(k => [k, lead[k] + st[k]])), e = planError(total, target);
      if (!best || e < best.e - 1e-9) best = { e, s, sides: sides.map(i => ({ id: i.id, amount: i.amount })) };
    }
    if (!best) return null;
    const o = finish(r.name, [{ id, amount: best.s, rx: r }, ...best.sides]); if (!o) return null;
    return { ...o, error: planError(o.total, target) };
  }
  const f = FOODS[choice.foodId]; if (!f || !allowed(f, A)) return null;
  const items = [{ id: f.id, amount: f.min }, ...sidesFor(A, turn, !NO_CARB_SIDE.includes(f.id))];
  if (f.cook) items.push({ id: 'oil', amount: 1 });
  solve(items, target);
  const o = finish(f.name.replace(/ \(.*\)$/, ''), items.filter(i => i.amount > 0)); if (!o) return null;
  return { ...o, error: planError(o.total, target) };
}
/** Is every food in this option still allowed? Checked at build, at swap, at approval and whenever a day is read. */
export function optionAllowed(o, c) {
  if (!o?.items?.length) return false;
  return o.items.every(it => (isRecipeItem(it) ? !!recipeItem(it) && recipeAllowed(it.rx, c.rules) : !!FOODS[it.id] && allowed(FOODS[it.id], c.answers)));
}

/* ---------- Which shares to use, and in what order ---------- */
const COSTLY = ['mutton', 'lamb', 'salmon', 'nuts', 'pineNuts', 'whey', 'avocado', 'berries', 'shrimp']; // [J] as js/dietplan.js LOCAL.costly
/**
 * pool: eligible choices [{ sid, k: 'A'|'B', ref?, foodId?, kind, title, at, fav, pin, cooked, never, skipWeek, prepMinutes }].
 * A save alone is weak evidence; a favourite is more; having cooked it ("made it", or logged it) is the strongest.
 * Ties keep the order shared, then turn with the seed so "regenerate" brings other dishes forward.
 */
export function rankPool(pool = [], { start, seed = 0, budget = 'normal', maxPrep = null } = {}) {
  const ok = pool.filter(p => !p.never && p.skipWeek !== start && (p.k === 'A' || p.k === 'B'))
    .filter(p => p.pin || !(budget === 'tight' && p.k === 'A' && p.ref.ings.some(([id]) => COSTLY.includes(id))))
    .filter(p => p.pin || !(maxPrep && Number.isFinite(p.prepMinutes) && p.prepMinutes > maxPrep));
  const score = p => (p.pin ? 1000 : 0) + (p.fav ? 50 : 0) + 10 * Math.min(+p.cooked || 0, 5) + 1;
  const sorted = [...ok].sort((a, b) => score(b) - score(a) || (a.at || 0) - (b.at || 0) || (a.sid < b.sid ? -1 : 1));
  // Rotate within equal scores only: pinned and proven dishes never lose their place to the seed.
  const out = []; let i = 0;
  while (i < sorted.length) { let j = i; while (j < sorted.length && score(sorted[j]) === score(sorted[i])) j++; const g = sorted.slice(i, j), r = g.length ? seed % g.length : 0; out.push(...g.slice(r), ...g.slice(0, r)); i = j; }
  return out;
}

/* ---------- Building the draft ---------- */
const dayTotal = plan => plan.meals.reduce((d, m) => { const o = m.options[0]; if (o) for (const k of KEYS) d[k] += o.total[k]; else if (m.out) for (const k of KEYS) d[k] += m.target[k]; return d; }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });
const fitOf = (day, T) => (day.kcal < T.kcal * 0.9 ? 'short-kcal' : day.protein < T.protein * 0.85 ? 'short-protein' : day.kcal > T.kcal * 1.1 ? 'over' : 'ok');
const loggedMeals = (S, key) => new Set(eatenEntries(S.food?.log, Infinity).filter(e => dayKey(e.at) === key).map(e => e.meal));
const SHORT_GIVE = 0.04; // [J] share of the protein target a day that cannot reach it anyway may give up for a different meal
/** The same dish leaning to protein: a little more soya, tofu or daal, a little less rice, and the salad instead of the
 *  sabzi where that leaves room (the builder offers either as the side). Amounts stay on each food's real steps and limits,
 *  and the meal within 15% of its calories, the builder's own limit for a swap. The dish as it was when that gains nothing. */
function leaner(o, target, A) {
  if (o.items.some(isRecipeItem)) return o;
  const aim = { ...target, protein: target.protein * 1.25 }, bare = ({ id, amount, name }) => ({ id, amount, name }), base = o.items.map(bare); // [J]
  const salad = o.items[0].id !== 'sabzi' && o.items.some(i => i.id === 'sabzi') && allowed(FOODS.salad, A) ? base.map(i => (i.id === 'sabzi' ? { id: 'salad', amount: 1, name: FOODS.salad.name } : i)) : null;
  let best = o;
  for (const items of [base, salad]) {
    if (!items) continue;
    const xs = items.map(i => ({ id: i.id, amount: i.amount, boost: /^Extra: /.test(i.name || '') })); solve(xs, aim);
    const x = retotal({ meals: [{ options: [{ ...o, items: items.map((i, n) => ({ ...i, amount: xs[n].amount })) }] }] }).meals[0].options[0];
    if (x.total.protein >= o.total.protein && Math.abs(x.total.kcal / target.kcal - 1) <= 0.15 && planError(x.total, aim) < planError(best.total, aim) - 1e-9) best = { ...x, error: planError(x.total, target) };
  }
  return best;
}
/**
 * A meat-free week, each date chosen as a whole: a lunch-and-dinner pair not had yet, then the meals had least and not
 * the day before, then the closest to the day's calories and protein, then the builder's own order. Choosing the day's
 * meals together lets a stronger breakfast or snack make room for a lighter main. Never the same food at lunch and
 * dinner, never a meal the member's conditions or blood results put further back. The day stays on target; a day the
 * builder could not bring to its protein never loses more than SHORT_GIVE. Shared, locked, eaten and out meals stay as they
 * are and count as had. [J]
 */
function varyDays(ds, worse, A) {
  const had = {}, pairs = {}, bump = (o, k) => { o[k] = (o[k] || 0) + 1; };
  let yday = {};
  for (const d of ds) {
    if (d.status !== 'ok') { yday = {}; continue; }
    const T = d.target, ms = d.plan.meals.filter(m => m.options[0]), start = dayTotal(d.plan), before = fitOf(start, T), tight = start.protein < T.protein * 0.95; // [J] little protein to spare
    const rest = Object.fromEntries(KEYS.map(k => [k, start[k] - ms.reduce((t, m) => t + m.options[0].total[k], 0)])); // a meal out counts its budget
    const all = ms.map(m => (tight && !m.held && !m.from && !m.out ? m.options.map(x => leaner(x, m.target, A)) : m.options));
    const main = ms.map(m => MAINS.test(m.name)), slot = i => (main[i] ? 'main' : ms[i].name);
    const choices = ms.map((m, i) => (m.held || m.from || m.out ? [all[i][0]] : all[i].filter(x => !worse(x, all[i][0]))));
    const pairOf = pick => pick.filter((x, i) => main[i]).map(x => x.title).sort().join('|');
    let best = null;
    const score = pick => {
      const mains = pick.filter((x, i) => main[i]); if (mains.length > 1 && familyOf(mains[0]) === familyOf(mains[1])) return;
      const day = Object.fromEntries(KEYS.map(k => [k, rest[k] + pick.reduce((t, x) => t + x.total[k], 0)])), fit = fitOf(day, T);
      if (fit !== 'ok' && !(fit === before && day.protein >= start.protein - SHORT_GIVE * T.protein && Math.abs(day.kcal - T.kcal) <= Math.max(Math.abs(start.kcal - T.kcal), 0.1 * T.kcal))) return; // a short day never drifts further on calories (review, 31 Dec 2026)
      let cost = 100 * (pairs[pairOf(pick)] || 0) + (fit === 'ok' ? 0 : 50) + 400 * Math.abs(day.kcal / T.kcal - 1) + 100 * Math.max(0, 1 - day.protein / T.protein);
      pick.forEach((x, i) => { cost += (main[i] ? 10 : 5) * (had[slot(i)]?.[x.title] || 0) + (yday[ms[i].name] === x.title ? 40 : 0) + all[i].indexOf(x); });
      if (!best || cost < best.cost - 1e-9) best = { cost, pick: [...pick] };
    };
    const walk = (i, pick) => { if (i === ms.length) return score(pick); for (const x of choices[i]) { pick[i] = x; walk(i + 1, pick); } };
    walk(0, []);
    const pick = best ? best.pick : ms.map(m => m.options[0]); // nothing passed: the day as the builder made it
    ms.forEach((m, i) => { if (!m.held && !m.out) m.options = [pick[i], ...all[i].filter(x => x !== pick[i] && x.title !== pick[i].title)].slice(0, m.from ? 4 : 3); });
    yday = Object.fromEntries(ms.map((m, i) => [m.name, pick[i].title]));
    pick.forEach((x, i) => bump((had[slot(i)] ||= {}), x.title)); bump(pairs, pairOf(pick));
  }
}
const defaultBase = (answers, T, seed) => makePlan(answers, T, seed);

/**
 * Build a draft week.
 * o: { start (YYYY-MM-DD), now, seed, pool, cooksFor (people eating each planned portion, default 1), keep (an
 *      earlier draft or week: its locked and already-eaten meals are carried over), basePlan(answers, T, seed, key)
 *      (the app passes its own day-plan builder so taste, blood-result and condition ordering apply), cond, noKitchen:
 *      [keys] (no cooking on those dates), maxPrep }
 * Returns { ok: true, draft } or { ok: false, why: 'off'|'coach'|'targets'|'held' }.
 */
export function planWeek(S = {}, o = {}) {
  const now = o.now, start = o.start || dayKey(now), seed = +o.seed || 0, f = S.food || {};
  if (f.plan?.byCoach) return { ok: false, why: 'coach' };
  const c = constraints(S, o), keys = weekKeys(start), base = o.basePlan || defaultBase, cooksFor = Math.max(1, Math.min(12, Math.round(+o.cooksFor || 1)));
  const first = targetOn(S, keys[0], now);
  if (!first) return { ok: false, why: 'targets' };       // the existing "Set your targets" path
  if (first.proteinHeld) return { ok: false, why: 'held' }; // no plan with amounts while the protein target is withheld
  const ranked = rankPool(o.pool || [], { start, seed, budget: c.answers.budget, maxPrep: o.maxPrep }), queue = [...ranked];
  const noKitchen = new Set([...(o.noKitchen || []), ...keys.filter(k => (f.dayTags?.[k] || []).includes('travel'))]);
  const days = {}, notes = [], used = new Map(); // used: sid → times placed
  // Meat-free weeks (31 Dec 2026): the day builder shows three mains and leads with the same best protein every day, so a
  // vegetarian or vegan week had 2 or 3 different days. It is asked for every main that fits; step 4b picks from them.
  const meatFree = dietRule(c.answers.diet).includes('meat');
  const keep = o.keep?.days || {};

  keys.forEach((key, i) => {
    const T = targetOn(S, key, now);
    if (!T || T.proteinHeld) { days[key] = { key, status: T ? 'held' : 'setup', plan: null, target: null, fit: null, locked: {} }; return; }
    const ev = (f.events || []).find(e => e.day === key && e.meal) || null;
    const split = splitFor(c.answers.meals), a = { ...c.answers, ...(ev ? { shape: dayShape(split, ev, T) } : {}), ...(meatFree ? { wide: true } : {}) };
    // Every option is totalled again from the items it lists (js/dietplan.js retotal), so the preview, the approved
    // week, a reload, the diary entry from "Ate it" and the shopping list all rest on the same items.
    const made = base(structuredClone(a), T, seed + i, key), plan = made ? retotal(made) : null;
    if (!plan) { days[key] = { key, status: 'setup', plan: null, target: null, fit: null, locked: {} }; return; }
    plan.at = now; delete plan.answers;
    // Only allowed options stay (the builder already keeps the rules; this is the check after it).
    for (const m of plan.meals) m.options = (m.options || []).filter(x => optionAllowed(x, c));
    days[key] = { key, status: 'ok', plan, target: { kcal: T.kcal, protein: T.protein, carbs: T.carbs, fat: T.fat }, trainDay: !!(T.scheduled || T.completed), event: ev ? { meal: ev.meal, kind: ev.kind || null } : null, locked: {}, fit: null };
    // 1. Held meals: locked by the member, or already eaten that day. They are copied as they were.
    const was = keep[key], eaten = loggedMeals(S, key);
    for (const m of plan.meals) {
      const old = was?.plan?.meals?.find(x => x.name === m.name);
      if (old && (was.locked?.[m.name] || eaten.has(m.name)) && optionAllowed(old.options?.[0], c)) {
        m.options = structuredClone(old.options).filter(x => optionAllowed(x, c)); m.from = old.from ? { ...old.from } : undefined; m.held = eaten.has(m.name) ? 'eaten' : 'locked';
        if (was.locked?.[m.name]) days[key].locked[m.name] = true;
        if (m.from?.sid) used.set(m.from.sid, (used.get(m.from.sid) || 0) + 1);
      }
    }
  });

  // 2-4. Place shares: one new dish to cook a day at dinner, its leftovers at the next lunch when the pot allows,
  // and further shares at free lunches when there are many. A dish appears at most twice in the week. [J]
  const place = (key, mealName, p, opt) => {
    const d = days[key], m = d?.plan?.meals.find(x => x.name === mealName); if (!m || m.out || m.held) return null;
    const built = buildOption(p, m.target, c, opt); if (!built) return null;
    // A share is only placed where the day still meets its targets with it (90% to 110% energy, 85% protein,
    // the tolerances the day plan already uses). Otherwise the meal stays as it was and the share is tried elsewhere.
    const was = m.options, before = fitOf(dayTotal(d.plan), d.target);
    m.options = [built, ...m.options.filter(x => x.title !== built.title)].slice(0, 4);
    if (before === 'ok' && fitOf(dayTotal(d.plan), d.target) !== 'ok') { m.options = was; missed.set(p.sid, (missed.get(p.sid) || 0) + 1); return null; }
    m.from = { sid: p.sid, k: p.k, leftover: !!opt?.leftover };
    used.set(p.sid, (used.get(p.sid) || 0) + 1);
    return built;
  };
  const missed = new Map(); // sid → times it could not be fitted into a day
  const free = (key, name) => { const d = days[key], m = d?.status === 'ok' ? d.plan.meals.find(x => x.name === name) : null; return m && !m.out && !m.held && !m.from ? m : null; };
  // The next share, in ranked order, that can be placed at this meal. One that does not fit here stays in the queue.
  const placeNext = (key, mealName, fits, opt) => { for (const p of [...queue]) { if (used.has(p.sid) || !fits(p)) continue; const built = place(key, mealName, p, opt); if (built) { queue.splice(queue.indexOf(p), 1); return { p, built }; } } return null; };
  const isMain = p => p.kind === 'main' || !p.kind;
  keys.forEach((key, i) => {
    if (noKitchen.has(key)) return;
    if (free(key, 'Dinner')) {
      const got = placeNext(key, 'Dinner', isMain, { turn: seed + i });
      if (got) {
        const { p, built } = got;
        if (p.k === 'A') {
          const mine = built.items.find(isRecipeItem).amount, left = p.ref.yield / cooksFor - mine, next = keys[i + 1];
          if (next && left >= 0.5 && free(next, 'Lunch')) place(next, 'Lunch', p, { turn: seed + i, maxServings: Math.min(2, left), leftover: true });
        }
      }
    }
  });
  if (queue.filter(p => !used.has(p.sid) && isMain(p)).length) keys.forEach((key, i) => { if (!noKitchen.has(key) && free(key, 'Lunch')) placeNext(key, 'Lunch', isMain, { turn: seed + i + 1 }); });
  for (const kind of ['breakfast', 'snack']) keys.forEach((key, i) => {
    if (noKitchen.has(key) || i % 2) return; // [J] every other day, so breakfast is not new every morning
    const d = days[key], m = d?.status === 'ok' ? d.plan.meals.find(x => new RegExp(kind, 'i').test(x.name) && !x.out && !x.held && !x.from) : null;
    if (m) placeNext(key, m.name, x => x.kind === kind, { turn: seed + i });
  });

  // 4b. Variety (user test, 30 Dec 2026: a vegan week had the same breakfast, lunch and snack every day). The builder leads with
  // the same best fit each day, so a meal served the day before gives way to one of its own other options: the one used least
  // this week that keeps the day on target, and never one the member's conditions or blood results put further back. [J]
  // Meat-free diets have their own step (varyDays): fewer dishes reach the protein, so the day is chosen as a whole.
  const g = guardsOf(S, o.cond || {}), bias = foodBias(S), count = {}, worse = (x, y) => { const late = z => (z.items || []).some(i => g.later.includes(i.id)); return (late(x) && !late(y)) || optionScore(x, bias) < optionScore(y, bias); };
  if (meatFree) varyDays(keys.map(k => days[k]), worse, c.answers);
  else keys.forEach((key, i) => { const d = days[key]; if (d.status !== 'ok') return;
    for (const m of d.plan.meals) { const lead = m.options[0]; if (!lead) continue; const used = (count[m.name] ||= {}), n = x => used[x.title] || 0, yday = days[keys[i - 1]]?.plan?.meals?.find(x => x.name === m.name)?.options?.[0]?.title;
      if (!m.held && !m.from && !m.out && m.options.length > 1 && lead.title === yday) {
        const fit = fitOf(dayTotal(d.plan), d.target);
        const next = m.options.slice(1).filter(x => x.title !== yday && !worse(x, lead)).sort((a, b) => n(a) - n(b)).find(x => { const was = m.options; m.options = [x, ...was.filter(y => y !== x)]; const f2 = fitOf(dayTotal(d.plan), d.target), ok = f2 === 'ok' || f2 === fit; if (!ok) m.options = was; return ok; });
        void next; }
      used[m.options[0].title] = n(m.options[0]) + 1; } });

  // 5. Check the whole week. Lunch and dinner on one date are never the same dish; totals are worked out again.
  for (const key of keys) {
    const d = days[key]; if (d.status !== 'ok') continue;
    const L = d.plan.meals.find(m => /^lunch$/i.test(m.name)), D = d.plan.meals.find(m => /^dinner$/i.test(m.name));
    if (L?.options[0] && D?.options[0] && !L.held && !L.from && familyOf(L.options[0]) === familyOf(D.options[0])) { const j = L.options.findIndex(x => familyOf(x) !== familyOf(D.options[0])); if (j > 0) L.options.unshift(...L.options.splice(j, 1)); }
    for (const m of d.plan.meals) if (m.options[0] && !optionAllowed(m.options[0], c)) { m.options = m.options.filter(x => optionAllowed(x, c)); delete m.from; } // never a prohibited item
    d.plan.day = dayTotal(d.plan); d.fit = fitOf(d.plan.day, d.target);
    if (d.fit !== 'ok') notes.push({ key, why: d.fit });
  }
  const usable = ranked.length, placed = [...used.keys()];
  for (const sid of missed.keys()) if (!used.has(sid)) notes.push({ why: 'share-did-not-fit', sid }); // said plainly in the preview
  if (!usable) notes.push({ why: (o.pool || []).length ? 'no-usable-share-this-week' : 'no-usable-share' });
  const inputs = hash(JSON.stringify([WEEK_VERSION, start, seed, cooksFor, rulesFp(c), keys.map(k => days[k].target), ranked.map(p => `${p.sid}:${p.k}:${p.ref?.fp || p.foodId}`)]));
  const draft = { v: WEEK_VERSION, id: `w-${start}-${inputs}`, start, keys, seed, cooksFor, createdAt: now, rulesFp: rulesFp(c), pool: ranked.map(p => p.sid), placed, days, notes, meetsTargets: keys.every(k => days[k].status === 'ok' && days[k].fit === 'ok') };
  return { ok: true, draft };
}

/* ---------- Changing a draft ---------- */
const mealOf = (w, key, name) => w?.days?.[key]?.plan?.meals?.find(m => m.name === name) || null;
function recount(w, key) { const d = w.days[key]; d.plan.day = dayTotal(d.plan); d.fit = fitOf(d.plan.day, d.target); w.notes = [...(w.notes || []).filter(n => n.key !== key), ...(d.fit !== 'ok' ? [{ key, why: d.fit }] : [])]; w.meetsTargets = w.keys.every(k => w.days[k].status === 'ok' && w.days[k].fit === 'ok'); }
/** Lock or unlock one meal ("keep this when I regenerate"). */
export function setLock(w, key, name, on = true) { const d = w?.days?.[key]; if (!d || !mealOf(w, key, name)) return false; if (on) d.locked[name] = true; else delete d.locked[name]; return true; }
/**
 * Swaps for one meal: its other options and the shares not used that day, all re-checked against today's rules.
 * A swap must be about the same size as the meal's target (js/foodmemory.js sameMacros), unless nothing is.
 */
export function swapsFor(S, w, key, name, { pool = [], cond } = {}) {
  const m = mealOf(w, key, name); if (!m || m.out) return [];
  const c = constraints(S, { cond }), cur = m.options[0], ref = { title: cur?.title, total: m.target };
  const cands = [...m.options.slice(1).map(o => ({ o, from: null }))];
  const kind = /breakfast/i.test(name) ? 'breakfast' : /snack/i.test(name) ? 'snack' : 'main';
  for (const p of rankPool(pool, { start: w.start, seed: w.seed, budget: c.answers.budget })) { if (p.sid === m.from?.sid || (p.kind || 'main') !== kind) continue; const o = buildOption(p, m.target, c, { turn: w.seed }); if (o) cands.push({ o, from: { sid: p.sid, k: p.k } }); }
  const seen = new Set([cur?.title]), ok = cands.filter(x => optionAllowed(x.o, c) && !seen.has(x.o.title) && seen.add(x.o.title));
  const close = ok.filter(x => sameMacros(ref, x.o));
  return (close.length ? close : ok).slice(0, 4).map(x => ({ ...x.o, from: x.from, close: sameMacros(ref, x.o) }));
}
/** Put one option in one meal. Other meals and dates are untouched; the day's totals are worked out again.
 *  Returns { ok } or { ok: false, why }. Used for a swap and for a member's own choice. */
export function placeOption(S, w, key, name, option, { cond } = {}) {
  const m = mealOf(w, key, name); if (!m) return { ok: false, why: 'no-meal' };
  if (w.days[key].locked[name]) return { ok: false, why: 'locked' };
  const c = constraints(S, { cond }), clean = retotal({ meals: [{ options: [{ title: String(option?.title || '').slice(0, 60), items: (option?.items || []).map(({ id, amount, rx }) => ({ id, amount, ...(rx ? { rx } : {}) })) }] }] }).meals[0].options[0];
  if (!clean || !clean.items.length || !(clean.total.kcal > 0)) return { ok: false, why: 'empty' };
  if (!optionAllowed(clean, c)) return { ok: false, why: 'not-allowed' };
  m.options = [clean, ...m.options.filter(o => o.title !== clean.title)].slice(0, 4);
  if (option.from) m.from = { ...option.from }; else delete m.from;
  recount(w, key);
  return { ok: true };
}
/** Regenerate only what is not locked or already eaten. Same pool and rules, next seed. */
export function regenerate(S, w, o = {}) { return planWeek(S, { ...o, start: w.start, seed: (w.seed || 0) + 1, cooksFor: w.cooksFor, keep: w }); }
/** Has anything the draft was built on changed (rules, targets, a coach plan)? */
export function draftCheck(S, w, { now, cond } = {}) {
  if (!w) return { ok: false, why: 'none' };
  if (S.food?.plan?.byCoach) return { ok: false, why: 'coach' };
  const c = constraints(S, { cond }), changed = [];
  if (rulesFp(c) !== w.rulesFp) changed.push('rules');
  for (const k of w.keys) { const d = w.days[k]; if (d.status !== 'ok') continue; const T = targetOn(S, k, now); if (!T || T.proteinHeld || T.kcal !== d.target.kcal || T.protein !== d.target.protein) { changed.push('targets'); break; } }
  const bad = []; for (const k of w.keys) for (const m of w.days[k].plan?.meals || []) if (m.options[0] && !optionAllowed(m.options[0], c)) bad.push({ key: k, meal: m.name, title: m.options[0].title });
  return { ok: !changed.length && !bad.length, changed, bad };
}
/** Rebuild a draft after a rule or target changed; returns the new draft and what is different, meal by meal. */
export function rebuild(S, w, o = {}) {
  const r = planWeek(S, { ...o, start: w.start, seed: w.seed, cooksFor: w.cooksFor, keep: w }); if (!r.ok) return r;
  const diff = [];
  for (const k of w.keys) for (const m of r.draft.days[k].plan?.meals || []) { const was = mealOf(w, k, m.name)?.options?.[0]?.title || null, is = m.options[0]?.title || null; if (was !== is) diff.push({ key: k, meal: m.name, from: was, to: is }); }
  return { ...r, diff };
}

/* ---------- Approval: one step, whole-or-nothing, repeatable, reversible ---------- */
export function approve(S, w, { now, cond } = {}) {
  const f = (S.food ||= { log: [], prefs: {}, style: 'home' });
  if (!w || w.v !== WEEK_VERSION) return { ok: false, why: 'none' };
  if (f.week?.id === w.id && !f.week.supersededAt) return { ok: true, already: true, week: f.week }; // a second tap, or a retry after going offline
  const chk = draftCheck(S, w, { now, cond });
  if (!chk.ok) return { ok: false, why: chk.why || 'changed', ...chk };
  const next = { ...structuredClone(w), approvedAt: now, rev: (+f.week?.rev || 0) + 1 };
  f.weekPrev = f.week || null; f.week = next;
  if (f.weekDraft?.id === w.id) f.weekDraft = null;
  return { ok: true, week: next };
}
/** Take the last approval back: the week before it (or none) returns. The food diary is never touched. */
export function undoApprove(S) { const f = S.food; if (!f?.week) return false; f.week = f.weekPrev || null; f.weekPrev = null; return true; }
/** Two copies of the approved week after syncing: the later approval wins WHOLE. Days are never mixed. */
export function mergeWeek(a, b) {
  if (!a) return b || null; if (!b) return a;
  if ((a.supersededAt || 0) !== (b.supersededAt || 0) && a.id === b.id) return (a.supersededAt || 0) > (b.supersededAt || 0) ? a : b;
  if (a.approvedAt !== b.approvedAt) return a.approvedAt > b.approvedAt ? a : b;
  if ((a.rev || 0) !== (b.rev || 0)) return (a.rev || 0) > (b.rev || 0) ? a : b;
  return a.id >= b.id ? a : b;
}
/** A coach's plan arrived: a waiting draft is dropped and an approved week is retired (kept for the record). */
export function onCoachPlan(S, now) { const f = S?.food; if (!f) return false; let changed = false; if (f.weekDraft) { f.weekDraft = null; changed = true; } if (f.week && !f.week.supersededAt) { f.week.supersededAt = now; f.week.supersededBy = 'coach'; changed = true; } return changed; }
/** After a reload or a sync: the stored week is rebuilt from trusted records. A day whose plan no longer checks is
 *  marked, never left as an empty or zero-calorie meal. Returns the cleaned week (or null). */
export function reloadWeek(w) {
  if (!w || w.v !== WEEK_VERSION || !Array.isArray(w.keys) || w.keys.length !== 7 || !w.days) return null;
  const out = structuredClone(w);
  for (const k of out.keys) {
    const d = out.days[k]; if (!d?.plan?.meals) continue;
    const from = d.plan.meals.map(m => ({ from: m.from, held: m.held, out: m.out, target: m.target, name: m.name, share: m.share, lead: m.options?.[0]?.title }));
    const clean = retotal({ meals: d.plan.meals });
    clean.meals.forEach((m, i) => { Object.assign(m, { name: from[i].name, share: from[i].share, target: from[i].target }); if (from[i].out) m.out = from[i].out; if (from[i].held) m.held = from[i].held; if (from[i].from && m.options[0]?.title === from[i].lead) m.from = from[i].from; else delete m.from; });
    d.plan = { ...d.plan, meals: clean.meals, day: dayTotal(clean) };
    if (d.target) d.fit = fitOf(d.plan.day, d.target);
  }
  return out;
}

/* ---------- The single resolver ---------- */
export const WEEK_FLAGS = Object.freeze({ weekPlan: true }); // on for everyone, 26 Dec 2026 (QK). Off: every reader gets the ordinary plan
export const WEEK_KEY = 'shred_week_flags_v1';
export function weekOn(storage = globalThis.localStorage) { try { const v = JSON.parse(storage?.getItem(WEEK_KEY) || '{}')?.weekPlan; return typeof v === 'boolean' ? v : WEEK_FLAGS.weekPlan; } catch { return WEEK_FLAGS.weekPlan; } }
/**
 * What is planned for a date. Returns { key, source: 'coach'|'week'|'plan'|'none', plan, weekId?, removed? }.
 * `plan` has the ordinary plan shape, so every existing reader works. With { enforce: true } a meal that is no longer
 * allowed (a new allergy after approval) is taken out of the stored week as well, so it cannot come back.
 * on: pass false to force the pre-feature behaviour (the flag).
 */
export function resolveDay(S = {}, key, { on = weekOn(), enforce = false, cond } = {}) {
  const f = S.food || {}, legacy = f.plan || null;
  if (legacy?.byCoach) return { key, source: 'coach', plan: legacy };
  const w = on ? f.week : null, d = w && !w.supersededAt && w.v === WEEK_VERSION ? w.days?.[key] : null;
  if (!d || d.status !== 'ok' || !d.plan) return { key, source: legacy ? 'plan' : 'none', plan: legacy };
  // A meal out planned AFTER the week was approved: today's own override (js/food.js outDayPlan) still wins.
  const ev = (f.events || []).find(e => e.day === key && e.meal);
  if (ev && !d.event) return { key, source: legacy ? 'plan' : 'none', plan: legacy, event: true };
  const c = constraints(S, { cond, own: true }), removed = [];
  let plan = d.plan;
  if (plan.meals.some(m => m.options[0] && !optionAllowed(m.options[0], c))) {
    plan = enforce ? d.plan : structuredClone(d.plan);
    for (const m of plan.meals) {
      if (!m.options[0] || optionAllowed(m.options[0], c)) continue;
      removed.push({ meal: m.name, title: m.options[0].title });
      m.options = m.options.filter(o => optionAllowed(o, c)); delete m.from;
      if (!m.options.length) { const alt = legacy?.meals?.find(x => x.name === m.name)?.options?.filter(o => optionAllowed(o, c)) || []; m.options = structuredClone(alt); }
    }
    plan.day = dayTotal(plan);
    if (enforce) d.fit = fitOf(plan.day, d.target);
  }
  return { key, source: 'week', plan, weekId: w.id, removed };
}
/** Is the approved week still running on this date? (A week that has ended simply stops applying: the ordinary plan
 *  returns the next day, e.g. the Monday after a Monday-to-Sunday week.) */
export const weekActive = (S, key, on = weekOn()) => !!(on && S?.food?.week && !S.food.week.supersededAt && !S.food.plan?.byCoach && S.food.week.keys?.includes(key));

/* ---------- The shopping list for the week ---------- */
// One name on the list for the same thing bought: chicken breast is chicken; cooked rice is bought raw (by energy, from
// the app's own table: 130 kcal cooked against 365 raw per 100 g).
const SHOP_AS = { chickenBreast: ['chicken', 1], riceCooked: ['rice', N.ING.riceCooked[1] / N.ING.rice[1]], milkLow: ['milk', 1] };
/**
 * Raw grams for the meals actually chosen on each date: { grams: { ingredient: g }, extra, days }.
 * A recipe counts by the servings scheduled (a pot of four eaten over two days is bought once, not twice); a QK
 * dish is broken into its raw ingredients; amounts are added before any rounding.
 * from/to limit the dates (e.g. from today); cooksFor multiplies every portion.
 */
export function weekGrams(w, { from = null, to = null } = {}) {
  const g = {}, extra = {}; let days = 0;
  const add = (id, grams) => { if (id === 'spices' || !(grams > 0)) return; const [as, f] = SHOP_AS[id] || [id, 1]; g[as] = (g[as] || 0) + grams * f; };
  for (const k of w?.keys || []) {
    if ((from && k < from) || (to && k > to)) continue;
    const d = w.days[k]; if (d?.status !== 'ok') continue; days++;
    for (const m of d.plan.meals) {
      const o = m.options?.[0]; if (!o || m.out) continue;
      for (const it of o.items) {
        const n = w.cooksFor || 1;
        const ings = isRecipeItem(it) ? portionIngredients(it.rx, it.amount * n) : (it.ref ? N.ingredientsOf(it.ref, it.opts || {})?.map(([id, gr]) => [id, gr * n]) : null);
        if (ings) for (const [id, gr] of ings) add(id, gr); else extra[it.name] = (extra[it.name] || 0) + (it.amount || 1) * n;
      }
    }
  }
  return { grams: g, extra, days };
}
export function weekGrocery(w, o = {}) { const x = weekGrams(w, o); return groceryFromGrams(x.grams, x.extra); }
/** The same list as text, for sharing. Built from the same grams as the list on screen, so the two always agree. */
export function weekGroceryText(w, o = {}) { const x = weekGrams(w, o); return groceryText(groceryFromGrams(x.grams, x.extra), x.days, `Shopping list · my week of meals from ${w.start}`); }

/* ---------- For Home, Muhammad and the coach view: the same day, in a few plain facts ---------- */
/** { key, source, meals: [{ name, title, kcal, protein, fromShare, qkVersion, leftover, out }], kcal, protein }.
 *  showKcal false (Hide calories): no calorie figure is returned at all. */
export function daySummary(S, key, { on = weekOn(), showKcal = true, cond } = {}) {
  const r = resolveDay(S, key, { on, cond }); if (!r.plan?.meals) return { key, source: r.source, meals: [] };
  const meals = r.plan.meals.map(m => { const o = m.options?.[0]; return { name: m.name, title: o?.title || (m.out ? 'Meal out' : ''), ...(showKcal && o ? { kcal: Math.round(o.total.kcal) } : {}), protein: o ? Math.round(o.total.protein) : null, fromShare: m.from?.k === 'A', qkVersion: m.from?.k === 'B', leftover: !!m.from?.leftover, out: !!m.out }; });
  const day = dayTotal(r.plan);
  return { key, source: r.source, meals, ...(showKcal ? { kcal: Math.round(day.kcal) } : {}), protein: Math.round(day.protein) };
}

/* ---------- For Muhammad: two questions about the week, and one change with one approval ---------- */
const DAY_WORDS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MEAL_WORDS = [['Breakfast', /\b(breakfast|nashta|nashte)\b/i], ['Lunch', /\b(lunch|dopahar)\b/i], ['Dinner', /\b(dinner|tonight|raat)\b/i], ['Snack', /\bsnack\b/i]];
/** Which date and meal a sentence means: "Tuesday's lunch", "dinner tonight", "kal ka nashta". The weekday is the
 *  next one from today (today counts). Returns { key, meal } with meal null when none is named. */
export function whichMeal(text, now) {
  const t = String(text || '').toLowerCase(), todayK = dayKey(now), meal = MEAL_WORDS.find(([, re]) => re.test(t))?.[0] || null;
  let key = todayK;
  if (/\b(tomorrow|kal)\b/.test(t)) key = addDays(todayK, 1);
  else { const i = DAY_WORDS.findIndex(d => new RegExp(`\\b${d}`).test(t)); if (i >= 0) key = addDays(todayK, (i - new Date(noon(todayK)).getDay() + 7) % 7); }
  return { key, meal };
}
/** The shared recipes (and QK versions) that fit one meal on one date, within the rules, closest in size first. */
export function savesFor(S, key, mealName, { pool = [], cond, on = weekOn() } = {}) {
  const r = resolveDay(S, key, { on, cond }), m = r.plan?.meals?.find(x => x.name === mealName); if (!m?.target || m.out) return [];
  const c = constraints(S, { cond }), kind = /breakfast/i.test(mealName) ? 'breakfast' : /snack/i.test(mealName) ? 'snack' : 'main', out = [];
  for (const p of rankPool(pool, { start: key, budget: c.answers.budget })) { if ((p.kind || 'main') !== kind) continue; const o = buildOption(p, m.target, c, {}); if (o && optionAllowed(o, c)) out.push({ ...o, from: { sid: p.sid, k: p.k }, close: sameMacros({ title: '', total: m.target }, o) }); }
  return out.sort((a, b) => (b.close ? 1 : 0) - (a.close ? 1 : 0) || a.error - b.error).slice(0, 4);
}
/** What a swap of one meal in the approved week would be. Nothing is changed. { ok, key, meal, from, to } or { ok: false, why }. */
export function proposeSwap(S, key, mealName, { pool = [], cond, on = weekOn() } = {}) {
  if (!weekActive(S, key, on)) return { ok: false, why: S?.food?.plan?.byCoach ? 'coach' : 'no-week' };
  const w = S.food.week, m = mealOf(w, key, mealName); if (!m?.options?.[0] || m.out) return { ok: false, why: 'no-meal' };
  if (w.days[key].locked?.[mealName]) return { ok: false, why: 'locked' };
  const to = swapsFor(S, w, key, mealName, { pool, cond })[0]; if (!to) return { ok: false, why: 'no-swap' };
  return { ok: true, key, meal: mealName, from: m.options[0].title, to };
}
/** Carry out a swap that was shown: the same meal must still be there, and the option is found and checked again. */
export function applySwap(S, { key, meal, from, title }, { pool = [], cond, on = weekOn() } = {}) {
  if (!weekActive(S, key, on)) return { ok: false, why: 'no-week' };
  const w = S.food.week, m = mealOf(w, key, meal); if (!m || m.options?.[0]?.title !== from) return { ok: false, why: 'changed' };
  const to = swapsFor(S, w, key, meal, { pool, cond }).find(o => o.title === title); if (!to) return { ok: false, why: 'changed' };
  return placeOption(S, w, key, meal, to, { cond });
}
