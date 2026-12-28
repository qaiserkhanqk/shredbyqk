// Best days beside worst days (js/gut-days.js). Run: node tests/gut-days.test.mjs
import { readFileSync } from 'node:fs';
import { bestWorst, MIN_EACH, SHOW_MAX } from '../js/gut-days.js';
let fails = 0;
const check = (n, ok, d = "") => { if (!ok) fails++; console.log(`${ok ? "ok  " : "FAIL"} ${n}${ok || d === "" ? "" : ` (${typeof d === "string" ? d : JSON.stringify(d)})`}`); };
const src = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const tz = 'Asia/Dubai', now = Date.UTC(2026, 11, 27, 10), at = (d, h = 13) => Date.UTC(2026, 11, d, h - 4);
let n = 0; const meal = (d, name, h) => ({ id: 'm' + ++n, at: at(d, h), name, meal: 'lunch', kcal: 300 + n, protein: 10, qty: 1 }), note = (d, comfort, bloating = 0) => ({ id: 'g' + ++n, at: at(d, 20), comfort, bloating });
const S = () => ({ profile: { age: 30 }, gut: { warn: [], log: [note(1, 0), note(2, 0), note(3, 0, 1), note(4, 2), note(5, 0, 2), note(6, 3), note(7, 1)] },
  food: { log: [meal(1, 'Dahi'), meal(2, 'Dahi'), meal(3, 'dahi'), meal(4, 'Karahi', 22), meal(5, 'Karahi', 22), meal(6, 'Karahi'), meal(7, 'Dahi'), ...[1, 2, 3, 4, 5, 6].map(d => meal(d, 'Chai', 8))], dayTags: { '2026-12-04': ['stress'], '2026-12-05': ['stress'], '2026-12-06': ['stress'] } } });
const r = bestWorst(S(), { now, tz });
check('best and worst days are the member\'s own notes; an in-between day is in neither', r.best === 3 && r.worst === 3 && !r.days.best.concat(r.days.worst).includes('2026-12-07'), r);
check('a food logged more often on best days, whatever its capitals', r.onBest.length === 1 && r.onBest[0].label.toLowerCase() === 'dahi' && r.onBest[0].best === 3 && r.onBest[0].worst === 0, r.onBest);
check('foods and day tags logged more often on worst days', ['Karahi', 'Stressful day'].every(l => r.onWorst.some(x => x.label === l)), r.onWorst);
check('something logged on both is not listed', ![...r.onBest, ...r.onWorst].some(x => x.label === 'Chai'));
check('seen on two days only: not listed', !r.onWorst.some(x => x.label === 'A meal after 9pm'));
{ const s = S(); s.food.log.push(meal(6, 'Kebab', 22)); check('a meal after 9pm counts by its time', bestWorst(s, { now, tz }).onWorst.some(x => x.label === 'A meal after 9pm' && x.worst === 3)); }
{ const s = S(); s.gut.log = s.gut.log.filter(e => ![5, 6].some(d => e.at === at(d, 20))); check(`fewer than ${MIN_EACH} worst days: nothing`, bestWorst(s, { now, tz }) === null); }
{ const s = S(); s.gut.log = s.gut.log.slice(0, 4); check('fewer than five noted days: nothing', bestWorst(s, { now, tz }) === null); }
{ const s = S(); s.food.log = s.food.log.filter(e => e.at < at(4, 0)); s.food.dayTags = {}; check('a day with an empty diary is a gap, not a day without the food', bestWorst(s, { now, tz }) === null); }
{ const s = S(); s.gut.warn = ['blood']; check('a warning sign: nothing here, only the see-a-doctor card', bestWorst(s, { now, tz }) === null); }
{ const s = S(); s.profile.age = 16; check('under 18: no food lists', bestWorst(s, { now, tz }) === null); }
{ const s = S(); s.profile.noCalories = true; check('calorie numbers off: no food lists', bestWorst(s, { now, tz }) === null); }
check('empty or missing state is safe', bestWorst({}, { now, tz }) === null && bestWorst(undefined, { now, tz }) === null);
{ const s = S(); s.gut.log.push(note(1, 3)); check('two notes in a day: a rough one makes it no best day', bestWorst(s, { now, tz }) === null); }
{ const s = S(); for (let i = 0; i < 9; i++) for (const d of [4, 5, 6]) s.food.log.push(meal(d, 'Food ' + i)); check('a short list', bestWorst(s, { now, tz }).onWorst.length === SHOW_MAX); }
{ const s = S(), before = JSON.stringify(s); bestWorst(s, { now, tz }); check('it only reads', JSON.stringify(s) === before); }

const ui = src('js/gut-ui.js'), block = ui.slice(ui.indexOf('function daysHTML'), ui.indexOf('export function renderGut'));
check('the words: logged more often on, never cause or trigger', /Logged more often on best days/.test(block) && !/caus|trigger|because|\bavoid\b/i.test(block));
check('labels the member typed are escaped', /\$\{esc\(x\.label\)\}/.test(block));
check('the see-a-doctor card still comes first', ui.indexOf('id="gutWarn"') < ui.indexOf("+ (warn.stop ? '' : daysHTML(S))"));
process.exit(fails ? 1 : 0);
