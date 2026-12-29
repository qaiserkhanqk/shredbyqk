// The one save step for blood results (js/blood-guard.js, 28 Dec 2026): an urgent saved result is never replaced, hidden or
// undone unless it was named on screen and tapped. The random test on every route is tests/blood-guard-random.test.mjs.
// Run: TZ=Asia/Dubai node tests/blood-guard.test.mjs
import fs from 'fs';
import * as B from '../js/bloods.js';
import { commitBloods, saveBloods, setAsk, askHTML, urgentIn } from '../js/blood-guard.js';
let n = 0, bad = 0; const ok = (m, c, d) => { n++; if (!c) { bad++; console.log(`FAIL ${m}${d !== undefined ? '  ' + JSON.stringify(d).slice(0, 300) : ''}`); } };
const now = new Date(2026, 11, 28, 12).getTime(), at = (d, t = '12:00') => new Date(`2026-12-${d}T${t}`).getTime();
const row = (id, value, unit, o = {}) => ({ ...B.readResult({ id, value: String(value), unit, at: o.at || at(10), now }).entry, resultId: `${id}-${value}-${o.draw || 't'}`, via: 'typed', confirmed: true, ...o });
const K = (v, o) => row('k', v, 'mmol/L', o), F = (v, o) => row('ferritin', v, 'µg/L', o), state = (...xs) => ({ profile: { sex: 'male', age: 40 }, longevity: { bloods: xs, reports: [] } });
const live = S => S.longevity.bloods.filter(B.isLive).map(e => `${e.id} ${e.value}`).sort().join(', '), set = (S, f) => () => { S.longevity.bloods = f(S.longevity.bloods); };

{ const S = state(K(7.4), F(40)), was = JSON.stringify(S), held = S.longevity; const r = commitBloods(S, () => { held.bloods = held.bloods.filter(e => e.id !== 'k'); held.reports.push({ n: 1 }); held.extra = 1; S.bloodPlan = { x: 1 }; }, { now });
  ok('an urgent result that vanishes unnamed: refused, and it says which', !r.ok && r.lost.length === 1 && r.lost[0].value === 7.4, r); ok('everything is back as it was, in the same object', JSON.stringify(S) === was && S.longevity === held, S); }
{ const S = state(K(7.4)); ok('named: it goes through', commitBloods(S, set(S, () => []), { named: ['k-7.4-t'], now }).ok && !live(S)); }
{ const S = state(F(40), K(4.4)); ok('results that are not urgent are never asked about', commitBloods(S, set(S, () => []), { now }).ok); }
for (const [name, f] of [['removed', xs => { xs[0].deletedAt = now; return xs; }], ['superseded', xs => { xs[0].superseded = now; return xs; }], ['erased', xs => [{ id: 'k', at: xs[0].at, erased: true, deletedAt: now }]], ['changed in place', xs => { xs[0].value = xs[0].si = 4.9; return xs; }]]) { const S = state(K(7.4)); ok(`${name}: refused, and put back`, !commitBloods(S, set(S, f), { now }).ok && live(S) === 'k 7.4' && S.longevity.bloods[0].superseded === undefined); }
{ const S = state(K(7.4, { draw: 'a' }), K(7.4, { draw: 'b' })); const r = commitBloods(S, set(S, xs => xs.slice(1)), { now }); ok('two saved results with the same number are two results', !r.ok && r.lost[0].resultId === 'k-7.4-a', r); }
{ const S = state(K(7.4)); ok('the same number under a new id is the same result', commitBloods(S, set(S, xs => [{ ...xs[0], resultId: 'other' }]), { now }).ok); }
{ const S = state(K(7.4), K(4.4, { at: at(9), draw: 'x' })); ok('moved behind a later normal one, so it no longer warns: asked', !commitBloods(S, set(S, xs => [{ ...xs[0], at: at(8) }, xs[1]]), { now }).ok); ok('moved, and still warning: saved', commitBloods(S, set(S, xs => [{ ...xs[0], at: at(11) }, xs[1]]), { now }).ok); }
{ const S = state(K(7.4, { at: at(10, '08:30'), draw: 'a' })); ok('a later normal result of the same day is the clinicians\' ruling: not asked about', commitBloods(S, set(S, xs => [...xs, K(4.4, { at: at(10, '17:45'), draw: 'b' })]), { now }).ok); }
{ const S = state(K(7.4)); let threw = false; try { commitBloods(S, () => { S.longevity.bloods = []; throw new Error('x'); }, { now }); } catch { threw = true; } ok('an error half way changes nothing', threw && live(S) === 'k 7.4'); }
{ const S = state(K(7.4)), draft = { rows: [1], keep: { a: 1 } }; commitBloods(S, () => { draft.rows.push(2); delete draft.keep; S.longevity.bloods = []; }, { also: [draft], now }); ok('the report being checked is put back too', JSON.stringify(draft) === '{"rows":[1],"keep":{"a":1}}', draft); }
{ const S = state(K(7.4), row('egfr', 11, 'mL/min/1.73m²')); let asked = [], done = 0, kept = 0; const go = () => saveBloods(S, set(S, () => []), { now, done: () => done++, cancel: () => kept++ });
  setAsk((lost, yes, no) => { asked.push(lost.map(e => e.value)); no(); }); ok('"Keep it": nothing changes', go() === false && kept === 1 && !done && live(S) === 'egfr 11, k 7.4');
  setAsk((lost, yes) => { asked.push(lost.map(e => e.value)); yes(); }); go(); ok('"Take it out": asked once, every one named, then saved', done === 1 && !live(S) && asked.length === 2 && asked[1].length === 2, asked); }
{ const S = state(K(7.4, { resultId: 'a' }), row('egfr', 11, 'mL/min/1.73m²')); let k = 0, q = 0; setAsk((lost, yes) => { if (++q > 5) throw new Error('endless'); yes(); }); saveBloods(S, () => { S.longevity.bloods = S.longevity.bloods.filter(e => (k++ ? false : e.id !== 'k')); }, { now }); ok('it always ends: a result is asked about once', q <= 2 && !live(S), q); setAsk(null); }
{ const h = askHTML([K(7.4)]); ok('the question names test, number and day, and both ways out', /Potassium 7\.4 mmol\/L/.test(h) && /10 Dec 2026/.test(h) && /data-bgkeep/.test(h) && /data-bgout/.test(h), h); }
{ const S = state(K(7.4, { draw: 'a' }), F(40, { draw: 'a' }), K(7.4, { draw: 'b' })); ok('the urgent results of one sample', urgentIn(S, e => e.draw === 'a', now).map(e => e.resultId).join() === 'k-7.4-a'); }

/* Every route goes through it. A new line that changes saved blood results fails here until it does. */
const CHANGES = /\b(?:I\.saveClear|I\.undoImport|(?:I\.|(?<![.\w]))applySave|(?:R\.|(?<![.\w]))deleteCollection|(?<![.\w])correctCollectionDate|(?<![.\w])confirmDraw|(?<![.\w])addToDraw|B\.(?:removeResult|restoreResult|correctEntry|mergeResults|splitConflict|resolveConflict))\(|\b\w+\.bloods\s*=(?!=)|\.bloods\.(?:push|splice|pop|shift|unshift|sort|reverse|fill)\(/;
const INSIDE = { // the functions that do the work: only ever called by a route below
  'js/bloods.js': /./, 'js/blood-guard.js': /./, 'js/bloodimport.js': /./, 'js/bloodreport.js': /./, 'js/bloods-stage.js': /./, 'js/lg-model.js': /./, 'js/bloodsplan-ui.js': /remindShown/ };
const files = fs.readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js')), loose = []; let routes = 0;
for (const f of files) { const name = `js/${f}`, src = fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8').split('\n'); let deep = 0;
  src.forEach((l, i) => { const c = l.replace(/^\s*\/\/.*$/, ''), inside = deep > 0 || /saveBloods\(/.test(c); if (CHANGES.test(c) && !/^\s*(?:import|export function|export const)/.test(c)) { if (INSIDE[name]?.test(c)) { /* worker */ } else if (inside) routes++; else loose.push(`${name}:${i + 1} ${c.trim().slice(0, 90)}`); }
    if (/saveBloods\(S, (?:\(\)|named) => \{$/.test(c)) deep = 1; else if (deep && /\}, \{/.test(c)) deep = 0; }); }
ok('no route changes blood results outside the save step', !loose.length, loose); ok('all twelve routes were found', routes >= 12, routes);
console.log(bad ? `${bad} of ${n} FAILED` : `${n} blood-guard checks passed.`); process.exit(bad ? 1 : 0);
