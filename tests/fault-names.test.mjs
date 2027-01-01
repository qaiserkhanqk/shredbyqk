// Every lifting fault the camera can report has a plain name and a short shout (31 Dec 2026).
// Before this, 28 of 87 had no name, and 13 of those showed "Check your form", which tells nobody what went wrong.
import test from 'node:test'; import a from 'node:assert/strict';
import { EXERCISES, allRules, WRONG } from '../js/exercises.js';
const rules = Object.entries(EXERCISES).flatMap(([k, ex]) => allRules(ex).map(r => [k, r]));
test('every fault says what went wrong, in a few plain words', () => {
  for (const [k, r] of rules) { a.ok(r.wrong, `${k}: ${r.id} has no plain name`); a.ok(r.wrong.length <= 40, `${r.id}: "${r.wrong}" is too long for the screen`); a.ok(!/_/.test(r.wrong), r.id); }
});
test('every fault has a short shout for when the full cue was said twice', () => { for (const [k, r] of rules) { a.ok(r.tag, `${k}: ${r.id} has no shout`); a.ok(r.tag.length <= 22, `${r.id}: "${r.tag}"`); } });
test('names used in saved notes never fall back to the code name', () => { for (const [, r] of rules) a.ok(WRONG[r.id], r.id); });
