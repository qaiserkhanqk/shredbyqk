// js/program-check.js: the plan per muscle and against the 2026 ACSM position stand (build 2, 23 Dec 2026).
import assert from 'node:assert/strict';
import { programCheck, plannedMuscles, musclesView, goalKind, planHtml, ACSM, EXPLAIN, EXPLAIN_WHY } from '../js/program-check.js';
import { PROGRAMS } from '../js/programs.js';
import { LIB } from '../js/library.js';
import { MUSCLES, weekMuscles } from '../js/history.js';
import fs from 'node:fs';

let n = 0; const t = (name, f) => { f(); n++; };
const P = id => PROGRAMS.find(p => p.id === id);

t('the lines are the ones in the 2026 stand', () => {
  assert.equal(ACSM.STRENGTH_PCT, 80); assert.deepEqual(ACSM.STRENGTH_SETS, [2, 3]); assert.equal(ACSM.SESSIONS, 2);
  assert.equal(ACSM.SIZE_SETS, 10); assert.deepEqual(ACSM.POWER_PCT, [30, 70]); assert.match(ACSM.SOURCE, /41843416/);
});

t('planned sets per muscle use the same counting as logged sets: 1 for the main muscle, half for the others', () => {
  const lib = { a: { id: 'a', name: 'A', muscles: ['Chest', 'Triceps'] }, b: { id: 'b', name: 'B', muscles: ['Back'] }, w: { id: 'w', name: 'Walk', kind: 'cardio', muscles: ['Quads'] } };
  const p = { days: 4, plan: [{ items: [['a', 4, '8'], ['w', 1, '20 min']] }, { items: [['b', 3, '10']] }] };
  const m = Object.fromEntries(plannedMuscles(p, lib).map(x => [x.muscle, x]));
  assert.equal(m.Chest.planned, 8); assert.equal(m.Triceps.planned, 4); assert.equal(m.Back.planned, 6); assert.equal(m.Quads.planned, 0); // cardio is not counted
  assert.equal(m.Chest.sessions, 2); assert.equal(m.Back.sessions, 2);
  assert.equal(plannedMuscles(p, lib).length, MUSCLES.length);
});

t('a size programme under 10 sets for a main muscle says which muscle, in one plain sentence', () => {
  const lib = { a: { id: 'a', name: 'A', muscles: ['Chest'] }, b: { id: 'b', name: 'B', muscles: ['Back'] } };
  const c = programCheck({ goal: 'Muscle building', days: 2, plan: [{ items: [['a', 6, '10']] }, { items: [['b', 3, '10']] }] }, lib);
  assert.equal(c.kind, 'size'); assert.deepEqual(c.under, ['Chest', 'Back']);
  const f = c.findings.find(x => x.id === 'size-sets'); assert.equal(f.ok, false); assert.match(f.text, /Under 10 sets a week: Chest, Back/);
  const ok = programCheck({ goal: 'Muscle building', days: 2, plan: [{ items: [['a', 5, '10'], ['b', 5, '10']] }] }, lib);
  assert.equal(ok.findings.find(x => x.id === 'size-sets').ok, true);
});

t('a strength programme needs heavy sets, 2 or more of them, on 2 or more sessions a week', () => {
  const lib = { s: { id: 's', name: 'Squat', muscles: ['Quads'] } };
  assert.equal(programCheck({ goal: 'Strength', days: 3, plan: [{ items: [['s', 3, '5']] }] }, lib).findings.every(f => f.ok), true);
  const light = programCheck({ goal: 'Strength', days: 3, plan: [{ items: [['s', 3, '12']] }] }, lib).findings.find(f => f.id === 'strength-load');
  assert.equal(light.ok, false); assert.match(light.text, /80% of your best or more, 2 to 3 sets.*no sets that heavy/);
  assert.equal(programCheck({ goal: 'Strength', days: 3, plan: [{ items: [['s', 1, '3']] }] }, lib).findings.find(f => f.id === 'strength-load').ok, false);
  assert.equal(programCheck({ goal: 'Strength', days: 1, plan: [{ items: [['s', 3, '5']] }] }, lib).findings.find(f => f.id === 'twice').ok, false);
  assert.equal(programCheck({ goal: 'Strength', days: 3, plan: [{ items: [['s', 3, '30s']] }] }, lib).findings.find(f => f.id === 'strength-load').ok, false); // a timed hold is not a heavy set
});

t('every built-in programme can be checked, and the result is recorded here so a change is seen', () => {
  const short = [];
  for (const p of PROGRAMS) {
    const c = programCheck(p, LIB); assert.ok(c && c.findings.length >= 1, p.id);
    for (const f of c.findings) { assert.ok(f.text.split(/\s+/).length <= 24, f.text); assert.doesNotMatch(f.text, /accurate|validated|diagnos|risk|injur/i); }
    assert.equal(c.findings.find(f => f.id === 'twice').ok, true, p.id);                       // all have 2+ lifting sessions a week
    if (c.findings.some(f => f.id === 'strength-load')) assert.equal(c.findings.find(f => f.id === 'strength-load').ok, true, p.id); // strength plans are heavy enough
    if (c.findings.some(f => f.id === 'size-sets' && !f.ok)) short.push(p.id);
  }
  // 23 Dec 2026: five size programmes plan under 10 sets a week for at least one main muscle. The app now says so to
  // the member. Changing the programmes is the coach's call (QK), so they are listed, not edited.
  assert.deepEqual(short.sort(), ['bandBuild', 'bodyBuild', 'dumbbellDen', 'gluteLab', 'inferno']);
  assert.equal(goalKind(P('hypertrophyLab')), 'size'); assert.equal(goalKind(P('platformPrep')), 'strength'); assert.equal(goalKind(P('powerPump')), 'both');
});

t('one view: planned beside done, three one-line explanations, science behind a fold', () => {
  const p = P('hypertrophyLab'), now = new Date(2026, 11, 23, 18).getTime();
  const done = weekMuscles([{ at: now - 3600e3, ex: 'benchPress', reps: 8, kg: 60 }, { at: now - 3000e3, ex: 'benchPress', reps: 8, kg: 60 }], LIB, now);
  const v = musclesView(plannedMuscles(p, LIB), done), chest = v.find(r => r.muscle === 'Chest');
  assert.equal(chest.done, 2); assert.ok(chest.planned >= 10);
  const h = planHtml(p, LIB, done);
  assert.match(h, /id="planCheck"/); assert.match(h, /<th scope="col">Planned<\/th><th scope="col">Done<\/th>/); assert.match(h, /<td>Chest<\/td><td>16<\/td><td>2<\/td>/);
  assert.equal((h.match(/<li>/g) || []).length, 3);
  assert.match(h, /id="pcWhy"/); assert.match(h, /PMID 41843416/); assert.match(h, /PMID 37730925/);
  for (const l of Object.values(EXPLAIN)) { assert.ok(l.split(/[.!?]\s/).every(s => s.split(/\s+/).length <= 20), l); assert.doesNotMatch(l, /PMID|periodi[sz]|hypertrophy/i); }
  assert.doesNotMatch(EXPLAIN_WHY + Object.values(EXPLAIN).join(' '), /2009|accurate|validated/);
  assert.equal(planHtml(null, LIB, done), ''); assert.equal(programCheck({ plan: [] }, LIB), null);
});

t('no stale citation is left in the code that ships', () => {
  for (const f of fs.readdirSync(new URL('../js/', import.meta.url)).filter(x => x.endsWith('.js'))) {
    const src = fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /ACSM (position stand )?2009(?! stand)|PMID 19204579/, f);
    assert.doesNotMatch(src, /Achilles (CPG|guideline) \(?2018/, f);
  }
  const rehab = fs.readFileSync(new URL('../js/rehab.js', import.meta.url), 'utf8');
  assert.match(rehab, /PMID 39611662/); assert.match(rehab, /PMID 40165544/);
  assert.match(fs.readFileSync(new URL('../js/athletes.js', import.meta.url), 'utf8'), /PMID 36587265/);
});

console.log(`program-check: ${n} tests passed`);
