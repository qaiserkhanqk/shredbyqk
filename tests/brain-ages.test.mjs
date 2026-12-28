// Brain results by age (js/brain-ages.js, 27 Dec 2026): OFF, tested on made-up people only.
import fs from 'node:fs';
import * as A from '../js/brain-ages.js';
let pass = 0, fail = 0; const ok = (n, c, d) => { c ? pass++ : fail++; if (!c) console.log(`FAIL ${n}${d !== undefined ? ' — ' + JSON.stringify(d).slice(0, 300) : ''}`); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, norm = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
/** Made-up people: symbol match falls about 4 for each ten years, sequence memory about 0.2. */
const people = (n, groups = A.GROUPS, share = 0.5) => groups.flatMap(([a, b], g) => Array.from({ length: n }, (_, i) => { const age = a + Math.floor(rnd() * (b - a + 1)), sex = i < n * share ? 'female' : 'male', person = `${g}-${i}`;
  return [{ person, age, sex, task: 'symbol', value: Math.max(0, Math.round(48 - g * 4 + norm() * 7)) }, { person, age, sex, task: 'span', value: Math.min(12, Math.max(2, Math.round(6.6 - g * 0.2 + norm() * 1.1))) }]; }).flat());
const made = A.buildTable(people(200), { source: 'made-up' }), run = (symbol, i) => ({ at: i * 864e5, symbol, wrong: 1, attempted: symbol + 1, v: 2 });
const S = (age, symbols) => ({ profile: { age }, brainCheck: { speed: symbols.map(run) } }), ON = { on: true }, asReal = { ...made, source: 'people' }; // only to prove the gate opens; made-up numbers, never shipped

ok('the switch is off and there is no table in the app', A.BRAIN_AGES.on === false && A.TABLE === null);
ok('as shipped, a member gets nothing', A.memberView(S(35, [30, 32, 34, 36])).length === 0 && A.agesHTML(A.memberView(S(35, [30, 32, 34, 36]))) === '');
ok('switch on without a table: nothing', A.memberView(S(35, [30, 32, 34, 36]), { sw: ON }).length === 0);
ok('switch on with made-up people: still nothing', A.memberView(S(35, [30, 32, 34, 36]), { sw: ON, table: made }).length === 0);
ok('real table with the switch off: nothing', A.memberView(S(35, [30, 32, 34, 36]), { table: asReal }).length === 0);
ok('the gate opens only with both', A.memberView(S(35, [30, 32, 34, 36]), { sw: ON, table: asReal }).length === 1);
ok('under 18, 80 and over, and no age: nothing', [16, 80, null].every(a => A.memberView(S(a, [30, 32, 34, 36]), { sw: ON, table: asReal }).length === 0));

ok('the need is 200 a group: about 6 places in 100 either way; 75 would be about 10', A.NEED === 200 && Math.abs(A.marginAt(200) - 6) < 0.05 && A.marginAt(75) > 9.7);
ok('199 people is not enough, 200 is', !A.buildTable(people(199), { source: 'made-up' }).cells.symbol['30-39'].ready && made.cells.symbol['30-39'].ready);
ok('200 with only 30% women is not enough', !A.buildTable(people(200, A.GROUPS, 0.3), { source: 'made-up' }).cells.symbol['30-39'].ready);
ok('a thin group stays hidden while others show', (() => { const t = A.buildTable([...people(200, [[30, 39]]), ...people(20, [[60, 69]]).map(r => ({ ...r, person: 'x' + r.person }))], { source: 'made-up' }); return A.compare(36, 35, 'symbol', t) && A.compare(36, 65, 'symbol', t) === null; })());
ok('the list of what is still needed: 6 groups by 2 tasks', A.stillNeeded(null).length === 12 && A.stillNeeded(null).every(x => x.need === 200) && A.stillNeeded(made).every(x => x.need === 0 && x.ready));

ok('one person counts once; bad rows are left out and counted', (() => { const r = people(1, [[30, 39]]); const t = A.buildTable([...r, ...r, { person: 'z', age: 35, sex: 'female', task: 'symbol', value: 999 }, { person: 'y', age: 12, sex: 'male', task: 'symbol', value: 30 }], { source: 'made-up' }); return t.cells.symbol['30-39'].n === 1 && t.left === 4; })());
ok('a table must say where it came from', (() => { try { A.buildTable([]); return false; } catch { return true; } })());
ok('only the 4th try is compared: later practice changes nothing', A.fairRun([20, 25, 30, 33, 60, 70].map(run), 'symbol') === 33 && A.fairRun([20, 25, 30].map(run), 'symbol') === null);
ok('a run on the older task version is not compared', A.fairRun([20, 25, 30, 33].map((x, i) => ({ ...run(x, i), v: i ? 2 : 1 })), 'symbol') === null);
ok('below, middle, above', ['below', 'middle', 'above'].join() === [10, 44, 80].map(v => A.compare(v, 35, 'symbol', made).place).join());
ok('the same score sits higher at 65 than at 25', A.compare(39, 25, 'symbol', made).place === 'below' && A.compare(39, 65, 'symbol', made).place === 'above', [made.cells.symbol['18-29'], made.cells.symbol['60-69']]);
{ // the quarter lines of 200 land where 1.96 SE says: 95 in 100 made-up samples within the margin
  let inside = 0; const N = 400; for (let k = 0; k < N; k++) { const v = Array.from({ length: A.NEED }, () => rnd()).sort((a, b) => a - b); if (Math.abs(v[Math.round((A.NEED - 1) * 0.25)] - 0.25) * 100 <= A.marginAt(A.NEED)) inside++; }
  ok('in 400 made-up samples the margin holds about 95 times in 100', inside / N > 0.91, inside / N); }
{ const h = A.agesHTML([A.compare(10, 35, 'symbol', made)]).replace(/<[^>]+>/g, ' '); ok('plain words, no health claim, no banned words', /Below most people your age/.test(h) && /nothing about your health/.test(h) && !/accurate|validated|diagnos|treat|cure|brain age|decline|dementia/i.test(h)); }
{ const dir = new URL('../js/', import.meta.url), use = fs.readdirSync(dir).filter(f => f.endsWith('.js') && f !== 'brain-ages.js' && /brain-ages\.js'/.test(fs.readFileSync(new URL(f, dir), 'utf8'))), ui = fs.readFileSync(new URL('braincheck-ui.js', dir), 'utf8');
  ok('one screen uses it, and passes no switch or table of its own', use.filter(f => f !== 'sw.js').join() === 'braincheck-ui.js' && /agesHTML\(memberView\(X\.S\)\)/.test(ui) && !/buildTable|BRAIN_AGES|compare\(/.test(ui), use); }
console.log(`brain-ages: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
