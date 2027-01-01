// The right person is followed (31 Dec 2026). Two people in one real film: the tracker finds one body a picture, so when it
// loses the member it takes whoever it finds next. ALL BODIES HERE ARE MADE UP (drawn by code), never a real person's.
// Run: node tests/right-person.test.mjs
import test from 'node:test'; import a from 'node:assert/strict';
import { analyseGait, simulateWalker } from '../js/gait.js';
import { SamePerson, onePerson, OTHER_PERSON } from '../js/lockon.js';
const TORSO = 150; // simulateWalker's trunk length in pixels
const move = (px, dx = 0, dy = 0, k = 1) => px.map(p => ({ x: 324 + (p.x - 324) * k + dx, y: 256 + (p.y - 256) * k + dy, v: p.v }));
const film = (f, secs = 8, fps = 30) => Array.from({ length: secs * fps }, (_, i) => ({ t: i / fps * 1000, px: f(i / fps, i) })).filter(x => x.px);
const walker = (t, o) => simulateWalker(t, { asym: false, ...o });
const told = r => { a.equal(r.ok, false); a.equal(r.otherPerson, true); a.equal(r.reason, OTHER_PERSON); a.equal(r.metrics, undefined); a.equal(r.findings, undefined); };

test('one made-up walker is one person: on the spot, crossing the picture, walking up to the camera', () => {
  for (const [n, f] of [['on the spot', t => walker(t)], ['crossing at 3 torsos a second', t => move(walker(t), 3 * TORSO * t)], ['coming closer', t => move(walker(t), 0, 0, 1 + .2 * t)], ['a runner, 9 m/s', t => move(walker(t, { cycle: .6 }), 18 * TORSO * t)]]) a.equal(onePerson(film(f)), true, n);
  a.equal(analyseGait(film(t => move(walker(t), 3 * TORSO * t))).ok, true);
});
test('the tracker jumps to somebody beside them: no result, and it asks', () => {
  for (const side of [1, -1]) told(analyseGait(film(t => (t < 4 ? walker(t) : move(walker(t + .3), side * 1.2 * TORSO)))));
});
test('a jump smeared over three pictures is still a jump', () => told(analyseGait(film((t, i) => move(walker(t), 1.2 * TORSO * Math.min(1, Math.max(0, (i - 119) / 3)))))));
test('the member is lost, then somebody else appears', () => {
  for (const gap of [.3, 1, 3]) told(analyseGait(film(t => (t < 3.5 ? walker(t) : t < 3.5 + gap ? null : move(walker(t), 2 * TORSO)))));
});
test('somebody much bigger or smaller in the same place is somebody else', () => { for (const k of [1.7, .55]) told(analyseGait(film(t => (t < 4 ? walker(t) : move(walker(t), 0, 0, k))))); });
test('a passer-by followed for a moment and then the member again: still no result', () => told(analyseGait(film(t => (t > 4 && t < 4.6 ? move(walker(t), 1.5 * TORSO) : walker(t))))));
test('it never goes back to judging by itself', () => {
  const s = new SamePerson(); for (const f of film(t => (t > 1 && t < 2 ? move(walker(t), 2 * TORSO) : walker(t)), 5)) s.push(f.px, f.t);
  a.equal(s.lost, true); s.reset(); a.equal(s.lost, false);
});
test('while it is not sure, that picture is not judged', () => { const s = new SamePerson(); let r; for (const f of film(t => (t < 2 ? walker(t) : move(walker(t), 2 * TORSO)), 2.04)) r = s.push(f.px, f.t); a.equal(r, false); a.equal(s.lost, false); });
test('the member hidden for a moment and found again in the same place carries on', () => {
  a.equal(onePerson(film(t => (t > 3 && t < 4.5 ? null : walker(t)))), true);
  a.equal(onePerson(film(t => (t > 3 && t < 3.6 ? null : move(walker(t), 3 * TORSO * t)))), true, 'walked on behind a post');
});
test('one or two bad pictures are not another person', () => a.equal(onePerson(film((t, i) => (i === 90 || i === 91 ? move(walker(t), 2 * TORSO) : walker(t)))), true));
test('a bad picture at the very end is not another person (review, 31 Dec 2026)', () => { for (const n of [1, 3]) { const f = film((t, i) => (i >= 240 - n ? move(walker(t), 2 * TORSO) : walker(t))); a.equal(onePerson(f), true, `${n}`); a.equal(analyseGait(f).ok, true, `${n}`); } });
test('somebody else for the last fifth of a second is still somebody else', () => a.equal(onePerson(film((t, i) => (i >= 234 ? move(walker(t), 2 * TORSO) : walker(t)))), false));
// 1 Jan 2027: real walks joined to another person's walk. The next person was usually in nearly the same place and about the same size, and
// 35 of 44 were not recognised. A trunk cannot leap sideways between two pictures in a row, so a small leap is enough there.
let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5, shaky = px => px.map(p => ({ ...p, x: p.x + 4 * rnd(), y: p.y + 4 * rnd() }));
const across = (t, extra = 0) => shaky(move(walker(t), 1.2 * TORSO * t + extra));
test('somebody else of the same size, less than a trunk length away, straight after', () => { for (const k of [.35, .5, .7, -.5]) told(analyseGait(film(t => (t < 4 ? across(t) : shaky(move(walker(t + .3), 1.2 * TORSO * t + k * TORSO)))))); });
test('the same in a ten-second film with a turn before it', () => told(analyseGait(film(t => { const w = t < 4 ? across(t) : shaky(walker(t).map(p => ({ ...p, x: 648 - p.x + 1.2 * TORSO * (8 - t) }))); return t < 7 ? w : move(w, .5 * TORSO); }, 10))));
test('one person: walking across with an unsteady tracker, stopping, starting and turning is never a leap', () => {
  a.equal(onePerson(film(t => across(t), 10), { walk: true }), true, 'across');
  a.equal(onePerson(film(t => shaky(move(walker(Math.min(t, 4)), 1.2 * TORSO * Math.min(t, 4)))), { walk: true }), true, 'a dead stop');
  a.equal(onePerson(film(t => shaky(move(walker(t), 1.2 * TORSO * Math.abs(4 - t)))), { walk: true }), true, 'a turn'); });
test('one to three bad pictures are not a leap', () => { for (const n of [1, 2, 3]) a.equal(onePerson(film((t, i) => (i >= 100 && i < 100 + n ? across(t, .6 * TORSO) : across(t))), { walk: true }), true, `${n}`); });
test('running keeps the wider line: no real running films have been measured', () => a.equal(onePerson(film(t => (t < 4 ? across(t) : across(t, .5 * TORSO)))), true));
test('it asks the member to stay in view, since walking out and back in looks like somebody else', () => a.match(OTHER_PERSON, /stay in view/));
test('the words: what happened and what to do, nothing about the body', () => { a.match(OTHER_PERSON, /only you/i); a.match(OTHER_PERSON, /film again/i); a.doesNotMatch(OTHER_PERSON, /accurate|validated|diagnos/i); });
