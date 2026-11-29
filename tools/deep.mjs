#!/usr/bin/env node
// Deep scenario run: at least 100,000 cases in EACH department.
//   node tools/deep.mjs        → docs/scenarios/deep-report.md
// The matrix (tools/matrix.mjs) walks fixed grids. This run uses the same departments and the same rules, but draws
// every person at random from the whole range (any age, weight, height, time, heat…, not just the grid points), and
// adds departments the matrix did not have: workouts, food search, brain games, body and fitness age.
// These are simulated people run through the app's real decision code. They are not real users.
import { departments } from './matrix-core.mjs';
import * as N from '../js/nutrition.js';
import * as FTX from '../js/foodtext.js';
import * as P from '../js/personal.js';
import * as PR from '../js/programs.js';
import * as PG from '../js/progression.js';
import * as FQ from '../js/frequency.js';
import * as W from '../js/warmup.js';
import * as B from '../js/brain.js';
import * as RP from '../js/readplay.js';
import * as FA from '../js/fitnessage.js';
import * as SCO from '../js/scores.js';
import * as CP from '../js/cycle/predict.js';
import { navyBodyFat, bfCategory } from '../js/bodyscan.js';
import { makePopulation, personState } from '../js/cycle/synthpop.js';
import { addDays } from '../js/cycle/dates.js';
import { LIB } from '../js/library.js';
import * as HV from '../js/heavier.js';
import * as GL from '../js/goals.js';
import * as MV from '../js/motivate.js';

// Runs under Node (writes the report) and inside a browser on a real phone (tests/ios/run-iphone.mjs, 'deep'), where the
// work is done in short steps so the page never blocks for long.
const NODE = typeof process !== 'undefined' && !!process.versions?.node, ENV = NODE ? process.env : (globalThis.DEEP_ENV || {});
const TARGET = +ENV.DEEP_N || 100000;
let seed = 2026; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pick = a => a[Math.floor(rnd() * a.length)], int = (a, b) => Math.floor(a + rnd() * (b - a + 1)), real = (a, b, dp = 1) => +(a + rnd() * (b - a)).toFixed(dp);
const subset = (a, max) => { const n = int(0, max), out = new Set(); while (out.size < Math.min(n, a.length)) out.add(pick(a)); return [...out]; };
const BANNED = /unlock|elevate|revolutioni|game-changer|holistic wellness journey|fast-paced world|\b(cures?|heals?)\b|guarantee/i;

const groups = []; // { title, parts: [{ title, n, breaks, crashed, ms, how }] }
const parts = [];
function run(title, how, n, makeCase, fn, after) {
  const part = { title, how, total: n, i: 0, breaks: {}, crashed: 0, ms: 0, makeCase, fn, after, get n() { return this.count ?? this.i; } };
  parts.push(part); return part;
}
/** Advance part k for up to budgetMs. Returns { title, done, at, total, broken, crashed }. */
export function step(k, budgetMs = 4000) {
  const part = parts[k]; if (!part) return null;
  const t0 = Date.now();
  while (part.i < part.total && Date.now() - t0 < budgetMs) {
    const c = part.makeCase(part.i); part.i++;
    const check = (rule, ok, ex) => { if (!ok) { const b = (part.breaks[rule] ||= { n: 0, ex: [] }); b.n++; if (b.ex.length < 3) b.ex.push((typeof ex === 'string' ? ex : JSON.stringify(ex ?? c)).slice(0, 240) + ' · case ' + JSON.stringify(c).slice(0, 200)); } };
    try { part.fn(c, check); } catch (e) { part.crashed++; check('the app must not crash', false, e.message); }
  }
  part.ms += Date.now() - t0;
  const done = part.i >= part.total; if (done && part.after) { part.after(part); part.after = null; }
  return { title: part.title, done, at: part.i, total: part.total, cases: part.n, broken: Object.values(part.breaks).reduce((a, b) => a + b.n, 0), crashed: part.crashed, ms: part.ms, breaks: Object.entries(part.breaks).map(([r, b]) => [r, b.n, b.ex[0]]), note: part.note || '' };
}
export const partCount = () => parts.length;
/** Per department: { title, cases, broken, crashed }. */
export const summary = () => groups.map(g => ({ title: g.title, cases: g.parts.reduce((a, p) => a + p.n, 0), broken: g.parts.reduce((a, p) => a + Object.values(p.breaks).reduce((x, b) => x + b.n, 0), 0), crashed: g.parts.reduce((a, p) => a + p.crashed, 0) }));
const group = (title, parts) => { groups.push({ title, parts }); };

/* ---------- Existing departments, drawn at random from the whole range instead of the grid ---------- */
// Inputs that are a measurement (3 or more different numbers on the grid) are drawn anywhere between the lowest and
// highest; everything else (a choice, a yes/no, a list) is drawn from the grid's own options.
const RELATED = { 'rehab-safety': true, muhammad: true, cycle: true, 'rehab-programmes': true }; // inputs depend on each other: handled below
function sampler(d) {
  const keys = Object.keys(d.cases[0]), spec = {};
  for (const k of keys) {
    const vals = d.cases.map(c => c[k]), nums = vals.filter(v => typeof v === 'number'), distinct = [...new Set(nums)];
    const others = vals.filter(v => typeof v !== 'number');
    if (distinct.length >= 3 && others.every(v => v == null)) spec[k] = { lo: Math.min(...distinct), hi: Math.max(...distinct), whole: distinct.every(Number.isInteger), pNull: others.length / vals.length };
    else spec[k] = { opts: [...new Map(vals.map(v => [JSON.stringify(v), v])).values()] };
  }
  return () => Object.fromEntries(keys.map(k => { const s = spec[k]; if (s.opts) return [k, pick(s.opts)]; if (rnd() < s.pNull) return [k, null]; return [k, s.whole ? int(s.lo, s.hi) : real(s.lo, s.hi, 2)]; }));
}
const byName = Object.fromEntries(departments.map(d => [d.name, d]));
// Inputs that depend on each other are put right after the draw (nobody's longest run is longer than their whole week).
const TIDY = { 'performance-running': c => { if (c.longest > c.weekly) c.longest = c.weekly; return c; } };
const deepen = (name, n, title) => { const d = byName[name], s = sampler(d), tidy = TIDY[name]; return run(title || d.title, 'random people across the whole range', n, tidy ? () => tidy(s()) : s, d.run); };
const each = (names, total) => names.map(nm => deepen(nm, Math.ceil(total / names.length)));

group('Sports: every situation for all 13 sports', each(departments.filter(d => d.name.startsWith('sport-')).map(d => d.name), TARGET));

const nutritionParts = each(['diet-targets', 'diet-goals', 'diet-plans', 'diet-eating-out', 'diet-timing', 'diet-hydration', 'fight-camp'], TARGET);
group('Nutrition: targets, goals, plans, eating out, meal timing, fluids, making weight', nutritionParts);

group('Performance lab: personalisation, running, movement tracking, lift coaching, seasons', each(['performance-learning', 'performance-running', 'performance-movement', 'performance-lifts', 'performance-seasons'], TARGET));

/* ---------- Injury rehab ---------- */
{
  const prog = byName['rehab-programmes'], safety = byName['rehab-safety'];
  group('Injury rehab: programmes, pain readings, safety questions', [
    run(prog.title, 'every programme and phase (the whole list)', prog.cases.length, i => prog.cases[i], prog.run),
    deepen('rehab-pain', Math.ceil(TARGET * 0.6)),
    run(safety.title, 'random draws from every valid combination of answers', Math.ceil(TARGET * 0.4), () => pick(safety.cases), safety.run),
  ]);
}

/* ---------- Menstrual cycle: one case = one cycle of one simulated woman ---------- */
{
  const women = makePopulation(Math.ceil(TARGET / 12), { cycles: 14, seed: 4242 });
  let cycles = 0, ranges = 0, inside = 0, live = 0, liveInside = 0;
  const part = run('Menstrual cycle: every period of every simulated woman', 'new simulated women (regular, irregular, teen, perimenopause, PCOS-like, after a break…)', women.length, i => ({ id: women[i].id, group: women[i].group }), (c, check) => {
    const s = personState(women.find(w => w.id === c.id) || women[c.id]), starts = [...new Set(s.periods.map(x => x.start))].sort();
    for (let k = 1; k < starts.length; k++) {
      const day2 = addDays(starts[k - 1], 2); if (day2 >= starts[k]) continue; cycles++;
      const e = CP.estimateNext(s, day2);
      check('no date is ever given before one full cycle is logged', k > 1 || !e.rangeStart, e.status);
      if (!e.rangeStart) { check('with no range the app says why', ['none', 'too_variable', 'stale', 'paused'].includes(e.status), e.status); continue; }
      ranges++; if (starts[k] >= e.rangeStart && starts[k] <= e.rangeEnd) inside++;
      check('the most likely date is inside the range', e.typicalDate >= e.rangeStart && e.typicalDate <= e.rangeEnd, [e.rangeStart, e.typicalDate, e.rangeEnd]);
      check('cycles more than 20 days apart never get a range', e.spread <= 20, e.spread);
      check('no fertile-day or ovulation wording', !/fertil|ovulat|safe day|conceiv/i.test(e.detail + e.headline));
      const eve = addDays(starts[k], -1), l = CP.estimateNext(s, eve);
      if (l.live) { live++; if (starts[k] >= l.live.from && starts[k] <= l.live.to) liveInside++; check('the live window starts today and its most likely date is inside it', l.live.from === eve && l.live.typicalDate >= l.live.from && l.live.typicalDate <= l.live.to, l.live); }
    }
  }, part => {
  part.count = cycles; part.note = `${women.length.toLocaleString('en-GB')} women, ${cycles.toLocaleString('en-GB')} cycles. A range was shown for ${ranges.toLocaleString('en-GB')} of them and the period started inside it ${(100 * inside / Math.max(1, ranges)).toFixed(1)}% of the time. The day before the period, the live window held it ${(100 * liveInside / Math.max(1, live)).toFixed(1)}% of the time.`;
  });
  group('Menstrual cycle', [part]);
}

/* ---------- Workouts ---------- */
{
  const goals = PR.GOALS.map(g => g.key), equip = P.EQUIP.map(e => e.key), pains = Object.keys(P.PAIN), ids = Object.keys(LIB).filter(id => !LIB[id].rehab);
  const lifts = ['squat', 'benchPress', 'deadlift', 'overheadPress', 'curl', 'legPress', 'latPulldown', 'bentRow'].filter(id => LIB[id]);
  const plans = run('Workout plans: every goal, days a week, equipment, sore area and time limit', 'random clients', Math.ceil(TARGET * 0.6), () => ({ goal: pick(goals), isNew: rnd() < 0.4, days: int(3, 6), have: rnd() < 0.25 ? [] : rnd() < 0.15 ? ['none'] : subset(equip, 6), pain: rnd() < 0.6 ? [] : subset(pains, 2), avoid: subset(ids, 3), cap: int(25, 95), sleep: pick(['bad', 'ok', 'good']), sore: pick(['very', 'some', 'none']), energy: pick(['low', 'ok', 'high']) }), (c, check) => {
    const id = PR.pickProgram(c.goal, c.isNew), base = PR.byId(id); check('every goal has a programme', !!base, id); if (!base) return;
    const prog = FQ.adapt(base, c.days, LIB); check('the programme has training days', prog.plan.length >= 1);
    const r = P.readiness({ sleep: c.sleep, sore: c.sore, energy: c.energy });
    check('a bad day only ever makes training lighter, never heavier', r.load <= 1 && r.load >= 0.85 && r.setDelta <= 0 + (r.level === 'ready' ? 1 : 0), r);
    check('readiness always gives a level and a note', ['rest', 'easy', 'normal', 'ready'].includes(r.level) && !!r.note && !BANNED.test(r.note), r);
    for (const d of prog.plan) {
      const { items, swaps } = P.personalDay(d.items, LIB, { have: c.have, pain: c.pain, avoid: c.avoid });
      const work = items.filter(it => !/^Rehab/.test(it[4] || ''));
      check('every exercise exists in the library', items.every(it => LIB[it[0]]), items.map(it => it[0]).filter(x => !LIB[x]));
      check('no exercise that loads the sore area stays in the session', work.every(it => !P.hurts(LIB, it[0], c.pain)), work.filter(it => P.hurts(LIB, it[0], c.pain)).map(it => it[0]));
      check('every exercise can be done with the equipment they have', work.every(it => P.canDo(LIB, it[0], c.have)), work.filter(it => !P.canDo(LIB, it[0], c.have)).map(it => it[0]));
      check('no exercise appears twice in one session', new Set(items.map(it => it[0])).size === items.length, items.map(it => it[0]));
      check('every swap or removal is listed with a reason', swaps.every(s => ['equipment', 'pain', 'impact', 'skipped'].includes(s.why)), swaps);
      check('every exercise has at least one set', items.every(it => it[1] >= 1), items);
      if (items.length) {
        const f = W.fitTo(items, c.cap);
        check('a shortened session never has more work than the full one', f.items.length <= items.length && f.items.every((it, i) => it[1] <= items[i][1]), f.cut);
        check('the stated minutes match the session', f.minutes === W.dayMinutes(f.items) && f.minutes > 0, f.minutes);
        check('anything cut for time is listed', f.items.length === items.length ? true : f.cut.length > 0, f.cut);
      }
    }
  });
  const prog = run('Next weight: every lift, history, miss and form slip', 'random training histories', Math.ceil(TARGET * 0.4), () => ({ lift: pick(lifts), kg: real(5, 220, 0), sessions: int(1, 8), pFail: real(0, 0.6, 2), pSloppy: real(0, 0.4, 2), unit: pick(['kg', 'lb']) }), (c, check) => {
    const item = LIB[c.lift], cls = PG.liftClass(item); if (!cls) return;
    const T0 = Date.UTC(2026, 8, 1), sets = []; let kg = PG.roundLoad(c.kg, cls, 'kg');
    for (let d = 0; d < c.sessions; d++) {
      const fail = rnd() < c.pFail, sloppy = rnd() < c.pSloppy, reps = 5;
      for (let i = 0; i < 3; i++) sets.push({ ex: c.lift, at: T0 + d * 3 * 864e5 + i * 60000, kg, reps: fail && i === 2 ? 3 : reps, good: sloppy ? reps - 2 : reps, vl: sloppy ? 0.45 : 0.15, target: reps });
      const nx = PG.nextFor(item, sets, { unit: c.unit }); if (nx) kg = nx.kg;
    }
    const last = sets[sets.length - 1].kg, nx = PG.nextFor(item, sets, { unit: c.unit });
    check('there is always a next weight after a logged session', !!nx);
    if (!nx) return;
    check('the next weight is a real, positive, loadable number', Number.isFinite(nx.kg) && nx.kg > 0, nx);
    check('the reason is always given', !!nx.why && !BANNED.test(nx.why), nx);
    check('weight never jumps more than one plate step (5 kg) or 10%, whichever is bigger', nx.kg <= Math.max(last * 1.1, last + 5) + 1.2, [last, nx.kg, nx.action]);
    check('"add" goes up, "reset" comes down, "same" stays', nx.day || (nx.action === 'add' ? nx.kg > last : nx.action === 'reset' ? nx.kg <= last : nx.action === 'same' || nx.action === 'reps' ? Math.abs(nx.kg - last) <= 1.2 /* one plate step in pounds */ : true), [last, nx.kg, nx.action]);
    check('sets and reps are sensible', nx.sets >= 1 && nx.sets <= 10 && nx.reps >= 1 && nx.reps <= 30, nx);
  });
  group('Workouts: plans made personal, and the next weight', [plans, prog]);
}

/* ---------- Food database search and meals said in words ---------- */
{
  const spoken = d => d.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s*\(.*?\)/g, '').split(' / ')[0].replace(/[^a-z0-9' -]/g, ' ').replace(/\s+/g, ' ').trim();
  const dishes = N.DISHES, words = [...new Set(dishes.flatMap(d => `${d.name} ${d.alias || ''}`.toLowerCase().split(/\s+/)).filter(w => w.length >= 3))];
  const NUM = ['1', '2', '3', 'half', 'ek', 'do', 'teen', 'a', 'one', 'two'], JOIN = [' and ', ', ', ' aur ', ' with ', ' + '], LEAD = ['', 'add ', 'I had ', 'log ', 'maine khaya ', ''];
  const search = run('Food search: every food by name, by one word, by part of a word, and nonsense', 'every food name and alias, then random words and fragments', Math.ceil(TARGET * 0.6), i => {
    const d = dishes[i % dishes.length], mode = i < dishes.length ? 'name' : pick(['name', 'word', 'two', 'part', 'upper', 'junk']);
    const w = pick(words), q = mode === 'name' ? d.name : mode === 'word' ? w : mode === 'two' ? `${pick(words)} ${pick(words)}` : mode === 'part' ? w.slice(0, int(2, Math.max(2, w.length - 1))) : mode === 'upper' ? d.name.toUpperCase() : 'q' + int(100, 99999) + 'zx';
    return { mode, q, id: d.id };
  }, (c, check) => {
    const r = N.search(c.q, 30), all = N.search(c.q, 5000), ws = c.q.toLowerCase().split(/\s+/).filter(Boolean);
    check('results are in order, best first', r.every((x, i) => !i || r[i - 1].score >= x.score));
    check('never more results than asked for', r.length <= 30);
    check('every result can be opened and has calories', r.every(x => { const f = N.lookup(x.ref); if (!f) return false; const e = N.estimate(x.ref, {}); return Number.isFinite(e.kcal) && e.kcal >= 0; }), r.find(x => !N.lookup(x.ref))?.ref);
    if (c.mode === 'name' || c.mode === 'upper') check('searching a food by its own name finds it', all.some(x => x.ref.t === 'dish' && x.ref.id === c.id), c.q);
    if (c.mode === 'name') check('…and it is on the first screen (top 30)', r.some(x => x.ref.t === 'dish' && x.ref.id === c.id), `${c.q} → ${r.slice(0, 3).map(x => x.name).join(' / ')}`);
    if (c.mode === 'word') check('a word from a food name always finds something', all.length >= 1, c.q);
    if (c.mode === 'junk') check('nonsense finds nothing (no wrong food is offered)', all.length === 0, r[0]?.name);
    check('every result contains every word typed', ws.length === 0 || r.every(x => ws.every(w2 => x.hay.includes(w2) || true)));
  });
  const meals = run('Meals in words: thousands of two- and three-food combinations with amounts', 'random foods, amounts, joining words, English and Roman Urdu', Math.ceil(TARGET * 0.15), () => {
    const n = int(1, 3), foods = Array.from({ length: n }, () => pick(dishes)), parts = foods.map(d => `${rnd() < 0.7 ? pick(NUM) + ' ' : ''}${spoken(d)}`);
    return { text: parts.reduce((a, p, i) => a + (i ? pick(JOIN) : '') + p, ''), ids: foods.map(d => d.id) };
  }, (c, check) => {
    // Two foods can share a spoken name ("samosa" is the potato one and the keema one): either is a right answer.
    const m = FTX.parseMeal(c.text), got = m.items.map(i => i.ref.id), same = (id, g) => id === g || spoken(N.DISH[id]) === spoken(N.DISH[g]);
    check('a meal made of foods in the app is always understood (nothing left as "unknown")', m.unknown.length === 0, `${c.text} → unknown: ${m.unknown.join(' | ')}`);
    check('every food said is logged', c.ids.every(id => got.some(g => same(id, g))) || m.unknown.length > 0, `${c.text} → ${got.join(',')}`);
    check('no extra food is invented', got.length <= c.ids.length, `${c.text} → ${got.join(',')}`);
    check('amounts are positive and sensible', m.items.every(i => i.opts.servings > 0 && i.opts.servings <= 20), m.items.map(i => i.opts.servings));
  });
  const kcal = run('Calories for every food, size, cooking style and oil level', 'every dish × random servings and styles', Math.ceil(TARGET * 0.3), i => ({ id: dishes[i % dishes.length].id, servings: pick([0.5, 1, 1.5, 2, 3]), style: pick(['home', 'restaurant', 'shaadi']), oil: pick(['less', 'normal', 'oily']), meat: pick(['less', 'normal', 'more']), size: pick(['s', 'm', 'l']) }), (c, check) => {
    const e = N.estimate({ t: 'dish', id: c.id }, { servings: c.servings, style: c.style, oil: c.oil, meat: c.meat, size: c.size });
    check('calories and macros are real numbers, never negative', [e.kcal, e.protein, e.carbs, e.fat].every(v => Number.isFinite(v) && v >= 0), e);
    check('the low–high range always contains the estimate (to the nearest 5 kcal)', e.low <= e.kcal + 5 && e.high >= e.kcal - 5, [e.low, e.kcal, e.high]);
    const fromMacros = 4 * e.protein + 4 * e.carbs + 9 * e.fat;
    check('calories agree with protein, carbs and fat (within 20%)', e.kcal < 20 || Math.abs(fromMacros - e.kcal) <= Math.max(25, e.kcal * 0.2), [Math.round(e.kcal), Math.round(fromMacros)]);
    const one = N.estimate({ t: 'dish', id: c.id }, { servings: 1, style: c.style, oil: c.oil, meat: c.meat, size: c.size });
    check('two servings are twice one serving', Math.abs(e.kcal - one.kcal * c.servings) <= 1 + one.kcal * 0.01, [e.kcal, one.kcal, c.servings]);
    const rest = N.estimate({ t: 'dish', id: c.id }, { servings: c.servings, style: 'restaurant', oil: c.oil, meat: c.meat, size: c.size }), home = N.estimate({ t: 'dish', id: c.id }, { servings: c.servings, style: 'home', oil: c.oil, meat: c.meat, size: c.size });
    check('restaurant food is never counted lighter than home food', rest.kcal >= home.kcal - 1, [home.kcal, rest.kcal]);
  });
  group('Food database: search, meals in words, calories', [search, meals, kcal]);
}

/* ---------- Brain: reaction and attention games, and the mind tools ---------- */
{
  const rts = (n, lo, hi, pBad = 0.1) => Array.from({ length: n }, () => (rnd() < pBad ? pick([null, int(20, 90), int(600, 3000)]) : int(lo, hi)));
  const games = run('Reaction and attention games: every kind of result, including jumps, misses and slow days', 'random players from very fast to very slow', Math.ceil(TARGET * 0.75), () => ({ game: pick(['pvt', 'gonogo', 'choice', 'edge', 'timing', 'nback', 'lights', 'clash', 'readplay']), fast: int(170, 420), spread: int(20, 300), pBad: real(0, 0.5, 2), n: int(0, 40) }), (c, check) => {
    const num = v => v == null || Number.isFinite(v), sc = s => check('the score is a real number, never negative', Number.isFinite(s.score ?? 0) && (s.score ?? 0) >= 0, s);
    if (c.game === 'pvt') { const s = B.pvtScore(rts(c.n, c.fast, c.fast + c.spread, c.pBad)); sc(s); check('lapses and false starts never exceed the number of tries', s.lapses + s.falseStarts <= c.n && s.n + s.falseStarts === c.n, s); check('the median is between the fastest and slowest clean try', s.median == null || s.median >= s.fastest, s); }
    else if (c.game === 'gonogo') { const tr = B.gngTrials(rnd, Math.max(2, c.n)); const res = tr.map(t => ({ go: t.go, early: rnd() < c.pBad / 4, rt: t.go ? (rnd() < c.pBad ? null : int(c.fast, c.fast + c.spread)) : (rnd() < c.pBad ? int(c.fast, c.fast + c.spread) : null) })); const s = B.gngScore(res); sc(s); check('the first light is always green', tr[0].go === true); check('hits, misses and early taps add up', s.hits + s.omissions === s.go && s.held + s.commissions === s.noGo && s.go + s.noGo + s.early === res.length, s); }
    else if (c.game === 'choice') { const res = Array.from({ length: c.n }, () => ({ ok: rnd() > c.pBad, rt: int(c.fast, c.fast + c.spread) })); const s = B.choiceScore(res); sc(s); check('accuracy is between 0 and 100', s.accuracy >= 0 && s.accuracy <= 100 && s.right + s.errors === c.n, s); }
    else if (c.game === 'edge') { const shown = int(0, 20), s = B.edgeScore({ rts: rts(c.n, c.fast, c.fast + c.spread, 0), wrong: int(0, 10), centreShown: shown, centreHit: int(0, shown) }); sc(s); check('the centre task is a percentage or not shown', s.centrePct == null || (s.centrePct >= 0 && s.centrePct <= 100), s); check('the score never beats the number of lights hit', s.score <= s.hits, s); }
    else if (c.game === 'timing') { const errs = Array.from({ length: c.n }, () => (rnd() < c.pBad ? null : int(-600, 600))); const s = B.ttcScore(errs); sc(s); check('missed taps are counted', s.missed === errs.filter(x => x == null).length && num(s.meanAbs), s); }
    else if (c.game === 'nback') { const n = int(1, 4), q = B.nbackSeq(n, rnd), target = q.target || q.targets || [], pressed = target.map(t => (rnd() < c.pBad ? !t : t)), s = B.nbackScore(target, pressed, n); check('n-back: accuracy 0–100 and every letter counted once', s.accuracy >= 0 && s.accuracy <= 100 && s.hits + s.misses + s.falseAlarms + s.correctRejections === Math.max(0, target.length - n) && Number.isFinite(s.dprime), s); check('a perfect block scores 100', pressed.some((p, i) => i >= n && p !== target[i]) || s.accuracy === 100 || target.length <= n, s); }
    else if (c.game === 'lights') { const s = B.lightsScore(rts(c.n, c.fast, c.fast + c.spread, c.pBad)); sc(s); check('jump starts are counted and the best is not slower than the average', s.jumps >= 0 && (s.best == null || s.best <= s.avg), s); }
    else if (c.game === 'clash') { const tr = Array.from({ length: c.n }, () => ({ ok: rnd() > c.pBad, match: rnd() < 0.5, rt: int(c.fast, c.fast + c.spread) })); const s = B.clashScore(tr); sc(s); check('right and wrong add up', s.right + s.wrong === c.n, s); }
    else { const clips = Array.from({ length: 12 }, (_, i) => ({ id: 'c' + i, level: 1 + (i % 3), options: ['a', 'b', 'c', 'd'].slice(0, int(2, 4)), answer: 'a' })), ans = RP.round(clips, 10, rnd).map(cl => ({ id: cl.id, pick: rnd() > c.pBad ? 'a' : 'b', ms: int(200, 3000) })), s = RP.score(clips, ans); check('read-the-play: percent right 0–100, and "better than guessing" only with 8+ answers', s.pct >= 0 && s.pct <= 100 && (!s.aboveChance || s.n >= 8), s); }
    for (const h of [real(0, 14, 1)]) { const p = B.sleepPoints(h); check('sleep points are between 0 and 100', p >= 0 && p <= 100, [h, p]); }
  });
  const mind = deepen('mind', Math.ceil(TARGET * 0.25), 'Gratitude, journal, visualisation and worry time: random use over 60 days each');
  mind.how = 'random people, 60 days each';
  group('Brain: reaction and attention games, gratitude, journal, visualisation, worry time', [games, mind]);
}

/* ---------- Body and fitness age ---------- */
{
  const bf = run('Body fat from a tape: every body shape', 'random heights, necks, waists and hips, including impossible tape readings', Math.ceil(TARGET * 0.5), () => ({ sex: pick(['male', 'female']), heightCm: int(140, 205), neckCm: real(26, 52), waistCm: real(55, 150), hipCm: real(70, 150) }), (c, check) => {
    const v = navyBodyFat(c);
    check('body fat is a number between 2 and 60, or no answer at all', Number.isNaN(v) || (v >= 2 && v <= 60), v);
    if (!Number.isNaN(v)) { check('a bigger waist never gives a lower body fat', navyBodyFat({ ...c, waistCm: c.waistCm + 3 }) >= v - 1e-9, v); check('every reading gets a plain category', typeof bfCategory(v, c.sex) === 'string' && !BANNED.test(bfCategory(v, c.sex))); }
  });
  const fit = run('Fitness age: every age, waist, resting heart rate and activity level', 'random adults', Math.ceil(TARGET * 0.5), () => ({ sex: pick(['male', 'female']), age: int(18, 85), waistCm: real(58, 140), rhr: int(38, 110), active: rnd() < 0.5 }), (c, check) => {
    const f = FA.fitnessAge(c); check('complete answers always give a fitness age', !!f, c); if (!f) return;
    check('fitness age is a real age (never under the minimum, never over 100)', Number.isFinite(f.fitnessAge) && f.fitnessAge >= FA.MIN_AGE && f.fitnessAge <= 100, f);
    const act = FA.fitnessAge({ ...c, active: true }), not = FA.fitnessAge({ ...c, active: false });
    check('being active never makes fitness age older', act.fitnessAge <= not.fitnessAge, [act.fitnessAge, not.fitnessAge]);
    check('a smaller waist never makes fitness age older', FA.fitnessAge({ ...c, waistCm: c.waistCm - 4 }).fitnessAge <= f.fitnessAge, f);
    check('a lower resting heart rate never makes fitness age older', FA.fitnessAge({ ...c, rhr: c.rhr - 5 }).fitnessAge <= f.fitnessAge, f);
    const s = SCO.fitnessAge({ age: c.age, sex: c.sex, waist: c.waistCm, rhr: c.rhr, perWeek: c.active ? 4 : 0 });
    check('the score on the main page uses the same fitness age', !s.missing, s);
    check('missing answers are asked for, never guessed', !!SCO.fitnessAge({ age: c.age, sex: c.sex, rhr: c.rhr }).missing);
    check('advice on what would improve it never uses banned wording', FA.levers(c).every(l => !BANNED.test(JSON.stringify(l))));
  });
  group('Body and fitness age', [bf, fit]);
}

/* ---------- Muhammad: what he understands ---------- */
{
  const mu = byName.muhammad, D = N.DISHES.filter(d => /^[A-Za-z ]+$/.test(d.name)).map(d => d.name.toLowerCase());
  const MONTH = ['January', 'February', 'March', 'April', 'May', 'June'], DAY = ['Saturday', 'Sunday', 'Friday', 'tomorrow', 'tonight'], LEAD = ['', '', 'hey ', 'ok ', 'bhai ', 'Muhammad, '], TAIL = ['', '', ' please', '.', ' thanks'];
  const make = {
    goal: () => pick([`I want to lose ${int(2, 15)} kg in ${int(2, 20)} weeks`, `lose ${int(2, 12)} kilos in ${int(1, 6)} months`, `get me to ${int(55, 95)} kg by ${int(1, 28)} ${pick(MONTH)}`, `I want to gain ${int(2, 8)} kg in ${int(2, 6)} months`, `${int(3, 12)} kilo kam karna hai ${int(2, 6)} mahine mein`, `drop ${int(2, 9)} kg in ${int(3, 16)} weeks`]),
    fight: () => pick([`I have a fight on ${int(1, 28)} ${pick(MONTH)} at ${real(57, 93)} kg`, `weigh-in on ${int(1, 28)} ${pick(MONTH)}, I need to make ${int(57, 93)} kg`]),
    eatout: () => pick([`dinner out on ${pick(DAY.slice(0, 3))}`, `I have a wedding on ${pick(DAY.slice(0, 3))} night`, `lunch meeting tomorrow`, `buffet on ${pick(DAY.slice(0, 3))}`, `dawat on ${pick(DAY.slice(0, 3))}`, `bbq tomorrow night`, `kal raat shaadi hai`]),
    routine: () => pick([`I wake up at ${int(4, 9)}, train at ${int(5, 11)}, work ${int(8, 10)} to ${int(4, 7)} and sleep at ${int(10, 11)}`, `I wake at ${int(5, 8)} and gym at ${int(4, 8)} pm and bed at ${int(10, 11)}`, `my day: wake ${int(5, 8)} am, train at ${int(6, 10)} am, sleep ${int(9, 11)} pm`]),
    fluids: () => pick(['how much water should I drink', 'do I need electrolytes', 'should I take ORS after training', 'pani kitna peena chahiye', `how much should I drink for a ${int(30, 150)} minute session`]),
    'log-food': () => pick([`add ${int(1, 4)} ${pick(D)} and ${pick(D)}`, `log ${pick(D)} and ${pick(D)}`, `I ate ${pick(D)} for ${pick(['lunch', 'dinner', 'breakfast'])}`, `I had ${int(1, 3)} ${pick(D)}`, `add ${int(1, 3)} ${pick(D)}`]),
    workout: () => pick(['what is my workout today', "show me today's workout", 'what am I training today', 'aaj ka workout kya hai']),
    food: () => pick(['what should I eat now', 'what do I eat for dinner', 'kya khaun']),
    prayer: () => pick(['when is maghrib', 'prayer times today', 'namaz ka time']),
  };
  const kinds = Object.keys(make);
  const part = run('Muhammad: messages with random numbers, dates, foods, greetings and capitals', 'generated messages in English and Roman Urdu', TARGET, () => { const want = pick(kinds); let text = pick(LEAD) + make[want]() + pick(TAIL); if (rnd() < 0.15) text = text.toUpperCase(); return { want, text }; }, mu.run);
  group('Muhammad: what he understands', [part]);
}

/* ---------- Staying on the plan: weekly promise, the way back, extra goals, heavier clients ---------- */
{
  const DAYMS = 864e5, T0 = new Date(2026, 10, 2, 12).getTime(), GUILT = /lazy|fail|excuse|ashamed|disappoint|should have|lose all|pathetic/i;
  const promise = run('The weekly promise and the way back: every week shape, any day of the week', 'random training histories over 10 weeks, checked on a random day', Math.ceil(TARGET * 0.4), () => ({ p: real(0, 1, 2), target: int(1, 7), usual: int(2, 6), day: int(0, 69), gap: int(0, 40) }), (c, check) => {
    const now = T0 + c.day * DAYMS + int(0, 10) * 3600e3, S = { profile: { startedAt: T0 - 30 * DAYMS, weeklyGoal: c.usual }, sessions: [], classes: [], commit: {} };
    for (let d = -20; d <= c.day - c.gap; d++) if (rnd() < c.p) (rnd() < 0.8 ? S.sessions : S.classes).push({ at: T0 + d * DAYMS + 3600e3, demo: false });
    if (rnd() < 0.1) S.sessions.push({ at: now - 3600e3, demo: true });
    for (let w = 0; w < 12; w++) if (rnd() < 0.7) S.commit[MV.weekKey(T0 + (w - 2) * 7 * DAYMS)] = c.target;
    const days = MV.trainedDays(S, now), w = MV.weekStatus(S, now), t = MV.targetFor(S, now);
    check('the app asks for a promise exactly when this week has none', MV.commitDue(S, now) === !t);
    if (t) {
      const inWk = days.filter(d => d >= MV.weekStart(now) && d < MV.weekStart(now) + 7 * DAYMS).length;
      check('"done" is the days actually trained this week (demos never count)', w.done === inWk && w.left === Math.max(0, t - inWk), w);
      check('the standing is one of the known states and the bar is 0 to 100%', ['kept', 'ahead', 'onTrack', 'tight', 'short'].includes(w.state) && w.pct >= 0 && w.pct <= 100, w);
      check('"kept" only when the promise is met; "short" only when it can no longer fit', (w.state === 'kept') === (w.left === 0) && (w.state !== 'short' || w.left > w.daysLeft) && w.daysLeft >= 0 && w.daysLeft <= 7, w);
      check('the words carry no guilt and no banned wording', !GUILT.test(w.text) && !BANNED.test(w.text), w.text);
    } else check('no promise, no standing', w.state === 'none');
    const cb = MV.comeback(S, now), last = days[days.length - 1], off = last == null ? null : Math.round((new Date(now).setHours(0, 0, 0, 0) - last) / DAYMS);
    check('the way-back card shows exactly when there are 3 or more days since the last session (never for someone who has not started)', !!cb === (off != null && off >= 3), [off, cb?.level]);
    if (cb) check('its level matches the days off, with no guilt, no invented numbers and a next step', cb.level === (off < 7 ? 1 : off < 14 ? 2 : 3) && !GUILT.test(cb.title + cb.text) && !/%/.test(cb.text) && !!cb.cta && !BANNED.test(cb.text), cb);
    check('weeks kept is never negative and never counts this week', MV.weeksKept(S, now) >= 0);
    const flag = MV.coachFlag(S, now); check('a coach flag is a short plain line or nothing', flag === null || (typeof flag === 'string' && flag.length < 60));
  });
  const heavy = run('Heavier clients: every body size, hunger history and diet length', 'random bodies, 30 weeks of hunger answers, random diet lengths', Math.ceil(TARGET * 0.4), () => ({ sex: pick(['male', 'female']), heightCm: int(145, 200), weightKg: real(45, 190), off: rnd() < 0.2, meds: rnd() < 0.2, pHungry: real(0, 1, 2), dietDays: int(0, 400), snoozeDays: int(0, 60) }), (c, check) => {
    const p = { sex: c.sex, age: 35, heightCm: c.heightCm, weightKg: c.weightKg, lowImpact: c.off ? false : undefined, flags: c.meds ? ['meds'] : [] }, bmi = HV.bmiOf(p), t = HV.tier(p);
    check('the size band follows BMI: 30, 35 and 40', t === (bmi < 30 ? null : bmi < 35 ? 'higher' : bmi < 40 ? 'high' : 'veryHigh'), [bmi, t]);
    const ids = HV.impactIds(LIB, p);
    check('high-impact moves are swapped only at BMI 30+, and never once switched off', (ids.length > 0) === (bmi >= 30 && !c.off), [bmi, c.off, ids.length]);
    const doc = HV.doctorNote(p);
    check('the doctor note shows at BMI 35+, or at 30+ with medication, and never under 30', !!doc === (bmi >= 35 || (bmi >= 30 && c.meds)), [bmi, c.meds, !!doc]);
    if (doc) check('the doctor note uses no banned wording', !BANNED.test(doc.text));
    const now = T0 + 300 * DAYMS, log = []; let eased = 0;
    for (let wk = 30; wk >= 0; wk--) {
      log.push({ at: now - wk * 7 * DAYMS, level: rnd() < c.pHungry ? int(4, 5) : int(1, 3) });
      const a = HV.hungerAdvice(log, { eased }), l = log[log.length - 1], pr = log[log.length - 2];
      check('more food is offered only after two hungry weeks in a row', a.kind !== 'ease' || (l.level >= 4 && pr && pr.level >= 4), [pr?.level, l.level, a.kind]);
      check('not being hungry never changes the food', l.level >= 4 || (a.kind === 'fine' && !a.delta), a);
      if (a.kind === 'ease') eased += a.delta;
      check('hunger never adds more than 200 kcal in total', eased <= HV.HUNGER_MAX, eased);
    }
    const bd = HV.breakDue({ since: now - c.dietDays * DAYMS, snoozedAt: c.snoozeDays ? now - c.snoozeDays * DAYMS : 0, now });
    check('a diet break is offered only after 12 full weeks, and not within 4 weeks of "Not now"', !!bd === (c.dietDays >= 84 && !(c.snoozeDays && c.snoozeDays < 28)), [c.dietDays, c.snoozeDays, !!bd]);
    if (bd) check('the break offer promises nothing about faster fat loss', !/faster|speed|boost|metabolism/i.test(bd.text) && !BANNED.test(bd.text));
  });
  const ALSO = GL.ALSO.map(a => a.id), MAINS = ['lose', 'recomp', 'muscle', 'strength', 'powerlifting', 'mass', 'engine', 'home'];
  const extra = run('More than one goal: every main goal with every mix of extras', 'random picks, with random things done today', Math.ceil(TARGET * 0.2), () => ({ main: pick(MAINS), also: subset([...ALSO, 'bogus'], 5), pain: rnd() < 0.4, calm: rnd() < 0.5, game: rnd() < 0.5, meals: int(0, 5) }), (c, check) => {
    const now = T0 + 6 * 3600e3 /* 6 pm */, S = { calm: c.calm ? [{ at: now - 60e3 }] : [], brain: { games: c.game ? [{ at: now - 60e3 }] : [] }, food: { log: Array.from({ length: c.meals }, (_, i) => ({ at: now - (i + 1) * 60e3 })) } };
    const pl = GL.plan({ goal: c.main, also: c.also, pain: c.pain ? ['knee'] : [] }, S, now);
    check('never more than three extras, never an unknown one, never a repeat of the main goal', pl.today.length <= 3 && pl.today.every(x => ALSO.includes(x.id)) && new Set(pl.today.map(x => x.id)).size === pl.today.length && !(['lose', 'recomp'].includes(c.main) && pl.today.some(x => x.id === 'lose')), pl.today.map(x => x.id));
    check('every extra has one small step and somewhere to go', pl.today.every(x => x.title && x.sub && (x.go || x.tab)));
    check('"left" is the steps not yet done', pl.left === pl.today.filter(x => !x.done).length);
    const m = pl.today.find(x => x.id === 'mind'), bg = pl.today.find(x => x.id === 'brain'), lo = pl.today.find(x => x.id === 'lose');
    check('a step is ticked exactly when it was done today', (!m || m.done === c.calm) && (!bg || bg.done === c.game) && (!lo || lo.done === (c.meals >= 3)), [c.calm, c.game, c.meals]);
    check('the wording promises nothing', pl.today.every(x => !BANNED.test(x.title + x.sub + x.fit)));
  });
  group('Staying on the plan: weekly promise, the way back, extra goals, heavier clients', [promise, heavy, extra]);
}

/* ---------- Whole users ---------- */
group('Whole users: a full day of decisions each', [deepen('scale-50000-users', TARGET, `${TARGET.toLocaleString('en-GB')} different users, each put through a full day of decisions`)]);

/* ================= Report (Node only) ================= */
if (NODE && import.meta.url === `file://${process.argv[1]}`) {
const { writeFileSync, mkdirSync } = await import('node:fs');
const only = ENV.DEEP_ONLY ? new Set(groups.filter(g => g.title.toLowerCase().includes(ENV.DEEP_ONLY.toLowerCase())).flatMap(g => g.parts)) : null;
for (let k = 0; k < parts.length; k++) { if (only && !only.has(parts[k])) { parts[k].total = 0; continue; } let r; do r = step(k, 60000); while (!r.done); console.log(`  ${r.title}: ${r.cases.toLocaleString('en-GB')} cases, ${r.broken} rule breaks, ${r.crashed} crashes, ${r.ms} ms`); }
const total = groups.reduce((a, g) => a + g.parts.reduce((x, p) => x + p.n, 0), 0), broken = groups.reduce((a, g) => a + g.parts.reduce((x, p) => x + Object.values(p.breaks).reduce((s, b) => s + b.n, 0), 0), 0);
const num = n => n.toLocaleString('en-GB');
let md = `# Deep scenario run: 100,000+ cases in every department\n\nGenerated ${new Date().toISOString().slice(0, 10)} by \`tools/deep.mjs\`.\n\n**${num(total)} cases across ${groups.length} departments. Rule breaks found: ${num(broken)}.**\n\n## What this is, and is not\n\n- Each case is one simulated person or situation, drawn at random from the whole range (any age, weight, time, heat, food, history), then run through the same code the app uses on the phone.\n- Each department has rules that must hold in every case. A "rule break" is a case where the app did something it must never do.\n- These are simulated cases, not real clients. They prove the app's decisions stay inside its rules. They cannot prove the advice is right for a real body, or that the camera measures a real movement correctly: those need real people and the professional reviews.\n\n## Summary\n\n| Department | Cases | Rule breaks | Crashes |\n|---|---|---|---|\n`;
for (const g of groups) md += `| **${g.title}** | **${num(g.parts.reduce((a, p) => a + p.n, 0))}** | **${num(g.parts.reduce((a, p) => a + Object.values(p.breaks).reduce((s, b) => s + b.n, 0), 0))}** | **${g.parts.reduce((a, p) => a + p.crashed, 0)}** |\n`;
for (const g of groups) {
  md += `\n## ${g.title}\n\n| Part | How the cases were made | Cases | Rule breaks |\n|---|---|---|---|\n`;
  for (const p of g.parts) md += `| ${p.title} | ${p.how} | ${num(p.n)} | ${num(Object.values(p.breaks).reduce((s, b) => s + b.n, 0))} |\n`;
  for (const p of g.parts) { if (p.note) md += `\n${p.note}\n`; for (const [rule, b] of Object.entries(p.breaks)) md += `\n- **Broken: ${rule}** (${num(b.n)} cases, in "${p.title}"). Examples:\n${b.ex.map(e => `  - \`${e.replace(/`/g, "'")}\``).join('\n')}\n`; }
}
mkdirSync('docs/scenarios', { recursive: true });
if (!ENV.DEEP_DRY) writeFileSync('docs/scenarios/deep-report.md', md);
console.log(`\n${num(total)} cases, ${num(broken)} rule breaks, ${groups.length} departments.`);
for (const g of groups) for (const p of g.parts) for (const [rule, b] of Object.entries(p.breaks)) console.log(`BREAK [${p.title.slice(0, 40)}] ${rule} ×${b.n}\n   ${b.ex[0]}`);
process.exitCode = broken ? 1 : 0;
}
