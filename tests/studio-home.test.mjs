// QK Studio Home, Nutrition and Train decisions (js/studio-home-model.js), 20 Dec 2026, brief §04-§06 and §13.
// Synthetic data only. Run in both zones: TZ=Asia/Dubai node tests/studio-home.test.mjs (and TZ=Asia/Karachi).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../js/studio-home-model.js';
import * as N from '../js/nutrition.js';
import * as P from '../js/foodplus.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };

/* ---------- Week strip: words for every state, Monday to Sunday, selection ---------- */
const st = (e, x = {}) => M.dayState({ entry: e, ...x });
ok(st(null, { trained: 2 }).state === 'done' && st(null, { trained: 2 }).note === '2 sessions', 'two sessions on one day: done, said as two');
ok(st({ status: 'completed' }).state === 'done', 'completed');
ok(st({ status: 'partial' }).note === 'partly done', 'partial says so');
ok(st({ status: 'rest' }).state === 'rest' && st({ status: 'held' }).note === 'held for safety', 'rest and held');
ok(st({ status: 'deferred' }).state === 'moved' && st({ status: 'planned', adjustment: { kind: 'moved-in' } }).note === 'moved here', 'rescheduled both ways');
ok(st({ status: 'missed' }).state === 'missed', 'confirmed miss');
ok(st({ status: 'unknown' }, { isPast: true }).note === 'planned, not logged', 'a past unanswered day says exactly that');
ok(st({ status: 'planned' }).state === 'upcoming', 'upcoming');
ok(st(null, { hasPlan: true }).state === 'rest' && st(null).state === 'none', 'not a training day vs no plan at all');
ok(Object.values(M.DAY_WORDS).join() === 'done,upcoming,rest,rescheduled,missed,no plan', 'the six words');

const wk = M.weekStrip({ today: '2026-12-23', hasPlan: true, rows: { '2026-12-21': { status: 'completed' }, '2026-12-22': { status: 'unknown' }, '2026-12-23': { status: 'planned' }, '2026-12-25': { status: 'deferred' } }, trained: { '2026-12-21': 1 } });
ok(wk.length === 7 && wk[0].key === '2026-12-21' && wk[0].weekday === 'Mon' && wk[6].key === '2026-12-27' && wk[6].weekday === 'Sun', 'Monday to Sunday around a Wednesday');
ok(wk.map(c => c.state).join() === 'done,missed,upcoming,rest,moved,rest,rest', wk.map(c => c.state).join());
ok(wk[2].today && wk[2].selected && wk[2].label.startsWith('Today, Wednesday 23: upcoming'), 'today is selected by default and said in words');
const wk2 = M.weekStrip({ today: '2026-12-23', selected: '2026-12-21' });
ok(wk2[0].selected && !wk2[2].selected && wk2[2].today, 'selecting a day moves the selection; today stays marked');
ok(M.weekStrip({ today: '2026-12-27' })[0].key === '2026-12-21', 'a Sunday belongs to the week that started on Monday');
ok(M.weekStrip({ today: '2027-01-01' })[0].key === '2026-12-28', 'across a year boundary');
// Time zone: the strip works on local date keys, so the same instant gives each zone its own today (Dubai UTC+4, Karachi UTC+5).
const inst = Date.UTC(2026, 11, 23, 19, 30), local = new Date(inst), lk = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`;
ok(M.weekStrip({ today: lk }).some(c => c.today && c.key === lk), `local today in ${process.env.TZ || 'system'} zone`);

/* ---------- One prominent action: safety > active > follow-up > next ---------- */
const next = { eyebrow: 'Today', line: 'Push day, 40 min', label: 'Start' }, fu = { title: 'Check-in due', label: 'Open rehab', act: 'rehab' };
ok(M.primaryAction({ urgent: true, gate: { reason: 'warning' }, inProgress: { done: 2, total: 9 }, followUp: fu, next }).act === 'help', 'urgent note first');
ok(M.primaryAction({ gate: { reason: 'warning', text: 'Get it checked' }, inProgress: { done: 2, total: 9 }, next }).tier === 'safety', 'rehab warning beats an active workout');
ok(M.primaryAction({ gate: { reason: 'rest' }, inProgress: { done: 2, total: 9 }, next }).act === 'resume', 'a rest gate is not a safety escalation');
ok(M.primaryAction({ inProgress: { done: 2, total: 9 }, followUp: fu, next }).title.includes('2 of 9 sets'), 'active task with the exact count');
ok(M.primaryAction({ followUp: fu, next }).tier === 'followup', 'agreed follow-up before the next scheduled');
ok(M.primaryAction({ next }).act === 'classic' && M.primaryAction({ next }).label === 'Start', 'next scheduled: the classic decision');
ok(M.primaryAction({}).label === '', 'nothing scheduled: no button pretending otherwise');

/* ---------- Commitments: exact denominator ---------- */
let c = M.commitments({ training: { status: 'planned', name: 'Push' }, rehab: { done: true } });
ok(c.total === 2 && c.done === 1 && c.text === '1 of 2 done', c.text);
c = M.commitments({ training: { status: 'completed' }, rehab: { done: true } });
ok(c.frac === 1, 'completion fills the ring');
ok(M.commitments({ training: { status: 'rest' } }).total === 0, 'a rest day adds nothing to the denominator');
ok(M.commitments({ training: { status: 'held' } }).text === 'Nothing agreed for today', 'held day');
// Undo: the same day re-read after a set is removed goes back to not done (the ring is recomputed from records).
ok(M.commitments({ training: { status: 'planned' } }).done === 0, 'undo returns the item to not done');

/* ---------- Measures: missing data is a gap, never zero ---------- */
ok(M.stepsLine(null, 8000).gap && M.stepsLine(null, 8000).value === null, 'no step data is not 0');
ok(M.stepsLine(0, 8000).text === '0 of 8,000 steps', 'a real zero is shown');
ok(M.budgetLine({ left: 450, target: 2000, meals: 2 }).text === '450 kcal left of 2,000', 'budget');
ok(M.budgetLine({ left: -120, target: 2000 }).above, 'above target said plainly');
ok(M.budgetLine({ meals: 1, eaten: 201 }).text === '201 kcal logged · no calorie target set', 'no target: what was logged, same total as the diary');
const nc = M.budgetLine({ left: 450, target: 2000, meals: 2, noCal: true });
ok(nc.neutral && !/kcal/.test(nc.text) && nc.text === '2 meals logged today', 'goal-neutral mode: no calorie pressure');
ok(M.sleepLine([]).gap, 'no sleep: a gap');
const sl = M.sleepLine([{ day: '2026-12-22', h: 6.5, src: 'reported' }, { day: '2026-12-23', h: 7.25, src: 'recorded' }]);
ok(sl.day === '2026-12-23' && sl.text === '7 h 15 min · from your watch or phone', sl.text);
ok(M.sleepLine({ avg: 7, n: 1, rows: [{ day: '2026-12-23', h: 7, src: 'reported' }] }).value === '7 h 00 min', 'the resolver object form is read too');
ok(M.fitAgeLine(null) === null && M.fitAgeLine({ fitnessAge: null }) === null, 'no estimate: Fitness Age hidden');
// 26 Dec 2026, deliberate change (Longevity brief, sections 02 and 05): the age group, never a whole-year age, and an
// estimate made with the older Yes/No question says so. Before: 'Fitness Age estimate 34'.
ok(M.fitAgeLine({ fitnessAge: 33.6 }).text === 'Previous Fitness Age estimate: 30–39 group', M.fitAgeLine({ fitnessAge: 33.6 }).text);
ok(M.fitAgeLine({ fitnessAge: 33, raw: 50.316, sex: 'male', age: 43, activity: { pick: 'moderate' } }).text === 'Fitness Age estimate: 30–39 group', 'a confirmed estimate is labelled');

/* ---------- One genuine small win, celebrated once ---------- */
const wins = [{ id: 'u:k:train', title: 'Trained today' }];
ok(M.smallWin(wins, wins[0]).celebrate, 'first sight: celebrated');
ok(!M.smallWin(wins, null).celebrate && M.smallWin(wins, null).title === 'Trained today', 'afterwards: a quiet fact');
ok(M.smallWin([], null) === null, 'undo removes the record, so no win');

/* ---------- Strength: next set, proposed load, pain, missing data, units ---------- */
const plan = { bench: { kg: 62.5, reps: 8, cls: 'big' }, pushup: { kg: null, reps: 12, cls: null } };
const items = [['bench', 3, '6-8', 120], ['pushup', 2, '10-15', 60]];
let t = M.trainNext({ items, done: { bench: 1 }, plan: k => plan[k], last: k => (k === 'bench' ? { kg: 60, reps: 8 } : null) });
ok(t.id === 'bench' && t.set === 2 && t.kg === 62.5 && t.last.kg === 60 && t.rest === 120 && t.reps === 8, JSON.stringify(t));
t = M.trainNext({ items, done: { bench: 1 }, plan: k => plan[k], last: () => ({ kg: 60, reps: 8 }), pain: () => true });
ok(t.kg === 60 && t.held && /No increase today/.test(t.why), 'no automatic increase on pain');
// 20 Dec 2026 (area gaps): a hold that is not pain (rehab hold, joint flag) says its own reason, not "you reported pain".
t = M.trainNext({ items, done: { bench: 1 }, plan: k => plan[k], last: () => ({ kg: 60, reps: 8 }), pain: () => 'No increase today: joint pain was flagged on this exercise. Same as last time.' });
ok(t.kg === 60 && t.held && /joint pain was flagged/.test(t.why) && !/you reported pain/.test(t.why), 'a held load gives the reason it was held');
t = M.trainNext({ items, done: { bench: 3 }, plan: k => plan[k], last: () => null });
ok(t.id === 'pushup' && !t.weighted && t.last === null, 'next exercise once one is complete; missing history is null');
ok(M.trainNext({ items, done: { bench: 3, pushup: 2 }, plan: k => plan[k] }).complete, 'all done');
ok(M.trainNext({ items: [] }) === null, 'no plan today');
t = M.trainNext({ items: [['squat', 3, 5, 0]], plan: () => ({ cls: 'big', kg: null, reps: 5 }), last: () => null });
ok(t.kg === null && /First time/.test(t.why) && t.rest === 90, 'first time: no invented load; default rest [J]');
ok(M.inUnit(100, 'lb') === 220 && M.inUnit(62.5, 'kg') === 62.5 && M.inUnit(null) === null, 'kg/lb');

/* ---------- Nutrition: one value, macros from the same day totals ---------- */
ok(M.foodHeadline({ totals: { kcal: 900, items: 2 }, left: 1100, target: 2000 }).unit === 'kcal left', 'remaining');
ok(M.foodHeadline({ totals: { kcal: 900, items: 2 }, noCal: true }).value === 2, 'calorie-free: meals, not kcal');
ok(M.foodHeadline({ totals: { kcal: 900, items: 2 } }).kind === 'logged', 'no target: logged');
const log = [{ at: Date.now(), kcal: 300, protein: 20.4, carbs: 30, fat: 10 }, { at: Date.now(), kcal: 200, protein: 9.6, carbs: 20, fat: 5 }];
const tot = N.dayTotals(log, Date.now()), mr = M.macroRows(tot);
ok(Math.round(tot.kcal) === 500 && mr[0].g === 30 && mr[1].g === 50 && mr[2].g === 15, JSON.stringify(mr));

/* ---------- Pakistani / UAE foods in the existing search; a saved two-cup chai ---------- */
for (const [q, id] of [['roti', 'roti'], ['biryani', null], ['daal', null], ['chicken tikka', 'chicken_tikka'], ['dates', 'dates'], ['karak', 'karak_chai'], ['chai', 'chai']]) {
  const r = N.search(q, 5); ok(r.length > 0 && (!id || r.some(h => h.ref?.id === id)), `search "${q}" finds ${id || 'a dish'}`);
}
const ing = (id, grams) => { const e = N.estimate({ t: 'ing', id }, { grams }); return { ref: { t: 'ing', id }, opts: { grams }, name: id, kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat, fibre: e.fibre || 0 }; };
// "Two cups of chai, one teaspoon of sugar each": milk 2 × 100 g, sugar 2 × 4.2 g (1 level tsp granulated sugar ≈ 4.2 g,
// USDA FDC 169655 household measure), two servings. Milk, servings and the sweetener are the recipe's own editable rows.
const chai = P.recipeProduct({ name: 'Chai, 1 tsp sugar', servings: 2, items: [ing('milk', 200), ing('sugar', 8.4)] });
const cup = 100 * 61 / 100 + 4.2 * 387 / 100;
ok(!chai.error && chai.servings === 2 && Math.abs(chai.per100.kcal - cup) < 1, `one cup ≈ ${cup.toFixed(1)} kcal, got ${chai.per100.kcal}`);
const lessMilk = P.recipeProduct({ name: 'Chai', servings: 2, items: [ing('milk', 120), ing('sugar', 8.4)] });
ok(lessMilk.per100.kcal < chai.per100.kcal, 'editing the milk changes the cup');
const gur = P.recipeProduct({ name: 'Chai with gur', servings: 2, items: [ing('milk', 200), ing('gur', 8.4)] });
ok(Math.abs(gur.per100.kcal - chai.per100.kcal) < 1 && gur.parts.some(p => p.ref.id === 'gur'), 'sweetener swapped (gur), same structure');
const noSugar = P.recipeProduct({ name: 'Chai, no sugar', servings: 2, items: [ing('milk', 200)] });
ok(noSugar.per100.carbs < chai.per100.carbs, 'no sweetener');

/* ---------- Source guards ---------- */
const src = readFileSync(new URL('../js/studio-home.js', import.meta.url), 'utf8'), model = readFileSync(new URL('../js/studio-home-model.js', import.meta.url), 'utf8');
ok(!/img\/studio|\.webp|autoplay/.test(src), 'no stock image or autoplay in the Studio pages');
ok(/preload="none"/.test(src) && /VIDEO_CREDIT/.test(src), 'clip on request, credit kept');
ok(!/\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i.test(src + model), 'banned words');
const cssText = readFileSync(new URL('../css/studio-home.css', import.meta.url), 'utf8');
const rules = cssText.replace(/\/\*[\s\S]*?\*\//g, '').split('}').map(r => r.split('{')[0].trim()).filter(r => r && !r.startsWith('@') && !/^(from|to)$/.test(r));
const sels = rules.flatMap(r => r.split(/,(?![^(]*\))/).map(x => x.trim()));
ok(sels.every(x => x.startsWith('html[data-qk-theme="studio"]')), 'every rule scoped to Studio: ' + sels.filter(x => !x.startsWith('html[data-qk-theme="studio"]')).join(' | '));
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
ok(app.includes('  if (!isStudio() || !ST_HOME.has(id)) return;') && /function studioRepaint\(\) \{ if \(!isStudio\(\)\) return;/.test(app), 'gate closed: nothing paints or loads');

console.log(`studio-home: ${n} checks passed`);
