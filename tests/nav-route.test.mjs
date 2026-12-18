// Routing rules behind Back and the lit tab (UX audit 18–19 Dec 2026, "Fix these first", js/healthhub.js).
// Run: node tests/nav-route.test.mjs
import * as H from '../js/healthhub.js';
let pass = 0, fail = 0; const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const need = k => typeof H[k] === 'function' || H[k] ? H[k] : (() => { throw new Error(`${k} missing`); });
try {
  const backTarget = need('backTarget'), forward = need('forward'), entryFor = need('entryFor'), back = need('back'), litTab = need('litTab'), ROUTE_TITLE = need('ROUTE_TITLE');
  // P1 row 1: nested Back names its real target, never the hub.
  const nested = [['skinroutine', 'skin', 'Skin'], ['skincheck', 'skin', 'Skin'], ['scalp', 'hair', 'Hair'], ['hearing', 'senses', 'Mouth, eyes and ears']];
  for (const [id, parent, name] of nested) {
    const s = forward(forward([], 'longevity', parent), parent, id), t = backTarget(id, parent, entryFor(s, id));
    ok(`${parent} → ${id}: Back goes to ${parent} and says "${name}"`, t.to === parent && t.text === `‹ ${name}` && t.label === `Back to ${name}`, t);
    const d = backTarget(id, parent, null);
    ok(`${id} opened directly: Back still names ${name}, not Longevity`, d.to === parent && d.text === `‹ ${name}`, d);
  }
  ok('an unknown target says "Back", never a made-up name', backTarget('x', 'nowhere', null).text === '‹ Back' && backTarget('x', 'nowhere', null).label === 'Back');
  ok('no parent and no origin: no Back', backTarget('brain', '', null) === null);
  ok('every screen in index.html with a Back has a title', ['skin', 'hair', 'senses', 'brain', 'longevity', 'train', 'today', 'progress', 'cycle', 'braincheck'].every(k => ROUTE_TITLE[k]));
  // P1 row 2: Brain Check is shared by Mind and Longevity.
  let s = forward([], 'longevity', 'braincheck');
  ok('Longevity → Brain check: Back returns to Longevity', backTarget('braincheck', 'brain', entryFor(s, 'braincheck')).to === 'longevity');
  ok('…and Longevity stays lit', litTab('braincheck', 'longevity') === 'longevity');
  s = forward([], 'brain', 'braincheck');
  ok('Mind → Brain check: Back returns to Mind, Mind lit', backTarget('braincheck', 'brain', entryFor(s, 'braincheck')).to === 'brain' && litTab('braincheck', 'brain') === 'brain');
  ok('deep link / reload (no origin): Brain check belongs to Mind', H.hubOf('braincheck') === 'brain' && litTab('braincheck', null) === 'brain' && backTarget('braincheck', 'brain', null).to === 'brain');
  ok('a non-shared screen keeps its own tab whatever the origin', litTab('bloods', 'today') === 'longevity' && litTab('calm', 'today') === 'brain');
  // Pop once; tab roots start fresh; going up to an ancestor pops instead of adding a loop.
  s = forward(forward(forward([], 'longevity', 'skin'), 'skin', 'skinroutine'), 'skinroutine', 'skin');
  ok('Skin → Routine → (Done) Skin: Skin\'s Back still goes to Longevity, no loop', s.length === 1 && entryFor(s, 'skin').from === 'longevity', s);
  s = forward(forward([], 'longevity', 'skin'), 'skin', 'skinroutine');
  const b1 = back(s, 'skinroutine');
  ok('Back pops exactly one step', b1.entry.from === 'skin' && b1.stack.length === 1 && entryFor(b1.stack, 'skin').from === 'longevity');
  ok('Back with no matching entry changes nothing', back(s, 'hair').entry === null && back(s, 'hair').stack.length === 2);
  ok('a tab root clears the trail', forward(s, 'skinroutine', 'train').length === 0 && forward(s, 'skin', 'today').length === 0);
  ok('Mind opened from Home keeps one step (Mind shows "‹ Home")', JSON.stringify(forward(s, 'today', 'brain')) === JSON.stringify([{ from: 'today', to: 'brain' }]));
  let big = []; for (let i = 0; i < 40; i++) big = forward(big, `a${i}`, `a${i + 1}`);
  ok('the trail is capped', big.length === H.NAV_MAX);
  const e = forward([], 'train', 'hybrid', { y: 120, focus: '#x', date: '2026-12-15' })[0];
  ok('an entry keeps only ids, scroll, a selector and the picked day', Object.keys(e).sort().join() === 'date,focus,from,to,y', e);
  ok('opening the same screen again adds nothing', forward([], 'skin', 'skin').length === 0);
  // 19 Dec 2026 (integrator, audit UXA-149E21 / UXA-A37A86): a screen seen earlier in the trail is only "gone back up to"
  // when it is a real parent (data-back chain) of the screen you are on; otherwise a forward tap is a new step.
  const PARENT = { skinroutine: 'skin', skincheck: 'skin', skin: 'longevity', lab: 'train', perflab: 'train', hybrid: 'train', help: 'brain', talk: 'today', bloods: 'longevity' };
  const pOf = id => PARENT[id] || null;
  let t2 = forward([], 'hybrid', 'perflab', {}, pOf); t2 = forward(t2, 'perflab', 'lab', {}, pOf); t2 = forward(t2, 'lab', 'perflab', {}, pOf);
  ok('Hybrid → Perf Lab → Lab → Perf Lab: Back returns to Lab, not Hybrid', entryFor(t2, 'perflab')?.from === 'lab', t2);
  let t3 = forward([], 'bloods', 'help', {}, pOf); t3 = forward(t3, 'help', 'talk', {}, pOf); t3 = forward(t3, 'talk', 'help', {}, pOf);
  ok('Blood results → Help → Talk → Help now: Back returns to Talk', entryFor(t3, 'help')?.from === 'talk', t3);
  let t4 = forward(forward(forward([], 'longevity', 'skin', {}, pOf), 'skin', 'skinroutine', {}, pOf), 'skinroutine', 'skincheck', {}, pOf); t4 = forward(t4, 'skincheck', 'skin', {}, pOf);
  ok('Skin → Routine → Check → (Done) Skin: still a pop up to Skin', t4.length === 1 && entryFor(t4, 'skin')?.from === 'longevity', t4);
} catch (e) { ok('routing helpers exist', false, e.message); }
console.log(fail ? `\nnav-route: ${fail} FAILED, ${pass} pass` : `\nnav-route: all ${pass} pass`); process.exit(fail ? 1 : 0);
