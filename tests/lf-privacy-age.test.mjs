// Launch fixes, Team B, 26 Dec 2026: audit A01. Age is completed years, on every route; a decimal never rounds a
// 12-year-old to 13 or a 17-year-old to an adult. Run in both zones.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../js/person.js';
import { isAdult, ageNow } from '../js/aigate.js';
let n = 0; const ok = (name, c, info) => { assert.ok(c, `${name} ${JSON.stringify(info ?? '')}`); n++; };
const miss = age => P.aboutMissing({ gender: 'woman', age });
for (const [v, want] of [['12', 'under13'], ['12.7', 'under13'], [12.7, 'under13'], ['12.99', 'under13'], ['0.5', 'under13'], ['13', null], [13, null], [' 13 ', null], ['17', null], ['17.7', 'decimal'], [17.7, 'decimal'], ['17.0', 'decimal'], ['18', null], ['18.2', 'decimal'], ['99', null], ['99.5', 'decimal'], ['100', 'age'], ['', 'age'], ['1e2', 'decimal'], ['-3', 'age'], ['abc', 'age']]) ok(`Next with age ${JSON.stringify(v)}`, miss(v) === want, miss(v));
ok('17 is 17', P.readAge('17').years === 17 && P.readAge('17.7').years === undefined);
ok('every "needed" answer has words', ['both', 'gender', 'age', 'decimal'].every(k => P.ABOUT_NEED[k]) && P.WHOLE_AGE_TEXT === P.ABOUT_NEED.decimal);
{ const p = { age: 17.7, ageBand: '18+' }; ok('an age already saved with a decimal: rounded down, and not an adult', P.settleAge(p) && p.age === 17 && p.ageBand === 'under18' && !isAdult(p) && P.settleAge(p) === false); }
{ const p = { age: 12.7 }; P.settleAge(p); ok('12.7 becomes 12: not a usable age, so the app asks', p.age === 12 && !P.ageKnown(p) && P.askAge(p)); }
{ const p = { age: 18.9 }; P.settleAge(p); ok('18.9 becomes 18', p.age === 18 && isAdult(p)); }
{ const p = { age: 40, ageBand: '18+', ageSetAt: 5 }; ok('a whole age is untouched, saved or restored', !P.settleAge(p) && !P.settleAge(p, { restored: true }) && p.age === 40 && p.ageSetAt === 5); }
{ const p = { age: '17.7', ageBand: '18+', name: 'S' }; ok('a restored decimal is refused: the age is asked again, and nothing says adult', P.settleAge(p, { restored: true }) && !('age' in p) && !('ageBand' in p) && !isAdult(p) && ageNow(p) === null && p.name === 'S'); }
/* every place that saves an age goes through these */
const src = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
ok('sign-up, Profile, Food targets, the calorie form and Restore all use the one reader', /ya = PERSON\.readAge\(\$\('#aboutYears'\)/.test(src('app.js')) && /ra\.decimal/.test(src('app.js')) && /readAge\(e\.target\.value\)/.test(src('signup-about.js')) && /readAge\(el\.value\)/.test(src('food.js')) && /readAge\(\$\('ba_' \+ k\)\.value\)\.decimal/.test(src('health-intake-ui.js')) && /settleAge\(got\.data\.state\.profile, \{ restored: true \}\)/.test(src('backup-ui.js')) && /settleAge\(S\.profile\)/.test(src('app.js')));
ok('none of them rounds an age', !['app.js', 'signup-about.js', 'person.js', 'health-intake-ui.js', 'sync.js'].some(f => /Math\.round\([^)\n]*(aboutYears|\bage\b|ba_)/.test(src(f))));
/* the sign-up step itself, driven through its own handler */
{ const el = {}, mk = () => ({ hidden: true, textContent: '', value: '', focus() {}, set innerHTML(v) { this._h = v; }, get innerHTML() { return this._h || ''; } });
  for (const k of ['#aboutYou', '#aboutYears', '#aboutErr', '#aboutNote']) el[k] = mk(); globalThis.document = { querySelector: s => el[s] || (s === '#aboutYou .mchip' ? { focus() {} } : null) };
  const A = await import('../js/signup-about.js'); A.about.gender = 'woman'; A.renderAbout();
  const type = v => { el['#aboutYears'].value = v; el['#aboutYears'].onchange({ target: el['#aboutYears'] }); return A.aboutReady(); };
  ok('typing 17.7: stays on the step, says why, keeps no age', type('17.7') === false && el['#aboutErr'].textContent === P.WHOLE_AGE_TEXT && !el['#aboutErr'].hidden && A.about.years === undefined && A.about.age !== '18+');
  ok('typing 12.7: the under-13 message', type('12.7') === false && el['#aboutErr'].textContent === P.UNDER13_TEXT && A.about.years === undefined);
  ok('typing 17 goes on, as under 18', type('17') !== false && A.about.years === 17 && A.about.age === 'under18'); ok('typing 18 goes on, as an adult', type('18') !== false && A.about.age === '18+'); }
console.log(`lf-privacy-age: ${n} checks passed (${Intl.DateTimeFormat().resolvedOptions().timeZone})`);
