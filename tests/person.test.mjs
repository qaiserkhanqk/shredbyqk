// Who the plan is for (js/person.js): nobody is treated as an adult man by default, 23 Dec 2026. Synthetic data only.
// Run: TZ=Asia/Dubai node tests/person.test.mjs
import * as P from '../js/person.js';
import { isYouth, youthItems } from '../js/youth.js';
import { maintenance, targets, kcalFloor } from '../js/nutrition.js';
import * as laterq from '../js/laterq.js';
import { LIB } from '../js/library.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)}`}`); };

/* The About step: both answers; under 13 stops. */
ok('nothing answered: both needed', P.aboutMissing({}) === 'both');
ok('gender only: age needed', P.aboutMissing({ gender: 'woman' }) === 'age' && P.aboutMissing({ gender: 'woman', age: '' }) === 'age');
ok('age only: gender needed', P.aboutMissing({ age: '30' }) === 'gender');
ok('"Other or prefer not to say" is an answer', P.aboutMissing({ gender: 'other', age: 30 }) === null);
ok('both given: go on', P.aboutMissing({ gender: 'man', age: '13' }) === null && P.aboutMissing({ gender: 'woman', age: 99 }) === null);
for (const a of [12, '12', 5, 1]) ok(`age ${JSON.stringify(a)}: sign-up stops (under 13), whatever else is answered`, P.aboutMissing({ gender: 'woman', age: a }) === 'under13' && P.aboutMissing({ age: a }) === 'under13');
ok('a silly age is asked again, not accepted', P.aboutMissing({ gender: 'man', age: 150 }) === 'age' && P.aboutMissing({ gender: 'man', age: 'abc' }) === 'age' && P.aboutMissing({ gender: 'man', age: -4 }) === 'age');
ok('readAge', P.readAge('30').years === 30 && P.readAge('').empty && P.readAge(12).under13 && P.readAge(13).ok && P.readAge(100).bad);
ok('the under-13 message is kind and says nothing was kept', /13 and over/.test(P.UNDER13_TEXT) && /Nothing you entered has been kept/.test(P.UNDER13_TEXT) && !/sorry, you can't|not allowed|forbidden/i.test(P.UNDER13_TEXT));
ok('the minimum age is unchanged (13)', P.MIN_AGE === 13);

/* Sex: the blank profile's 'male' is not an answer. */
ok('sign-up "Woman" / "Man": known', P.sexOf({ sex: 'female', gender: 'woman', sexGiven: true }) === 'female' && P.sexOf({ sex: 'male', gender: 'man', sexGiven: true }) === 'male');
ok('"prefer not to say": not known, although the stored value is male', P.sexOf({ sex: 'male', gender: 'other', sexGiven: false }) === null && !P.sexKnown({ sex: 'male', sexGiven: false }));
ok('"prefer not to say" is not asked again', !P.askSex({ sex: 'male', gender: 'other', sexGiven: false }) && P.sexDeclined({ gender: 'other' }));
{ const old = { sex: 'male', startedAt: 5 }; // joined before the mark existed, never asked
  ok('older member, default male, never asked: marked not given once', P.markSexGiven(old) === true && old.sexGiven === false && P.sexOf(old) === null && P.askSex(old));
  ok('…and only once', P.markSexGiven(old) === false);
  const f = { sex: 'female', startedAt: 5 }; P.markSexGiven(f);
  ok('older member with female stored: she chose it', f.sexGiven === true && P.sexOf(f) === 'female');
  const m = { sex: 'male', gender: 'man', aboutDone: true }; P.markSexGiven(m);
  ok('older member who answered Man at sign-up: known', m.sexGiven === true && !P.askSex(m));
  const fresh = { sex: 'male', name: '' };
  ok('a profile that has not signed up yet is left alone', P.markSexGiven(fresh) === false && fresh.sexGiven === undefined); }
ok('test data and older code without the mark read as before', P.sexOf({ sex: 'male' }) === 'male' && P.sexOf({ sex: 'female' }) === 'female' && P.sexOf({}) === null);

/* Calories: not the male number by default. */
{ const base = { weightKg: 70, heightCm: 170, age: 30, trainDays: 3 };
  const m = maintenance({ ...base, sex: 'male' }), f = maintenance({ ...base, sex: 'female' }), u = maintenance({ ...base, sex: 'male', sexGiven: false });
  const kc = x => (typeof x === 'number' ? x : x?.kcal ?? x?.tdee ?? x?.maintenance);
  ok('sex not given: the estimate sits between the female and male numbers', kc(u) > kc(f) && kc(u) < kc(m), [kc(f), kc(u), kc(m)]);
  ok('male and female numbers are unchanged', P.bmrSexTerm({ sex: 'male' }) === 5 && P.bmrSexTerm({ sex: 'female' }) === -161 && P.bmrSexTerm({ sex: 'male', sexGiven: false }) === -78 && P.bmrSexTerm({}) === 5);
  ok('the midpoint is the mean of the two published terms', (5 + -161) / 2 === -78);
  ok('sex not given: the calorie floor is the higher (safer) one', kcalFloor(P.sexOf({ sex: 'male', sexGiven: false }) || 'male', 1000) === 1500);
  ok('targets still work with sex not given', !!targets({ ...base, sex: 'male', sexGiven: false, dietGoal: 'maintain' })); }

/* Age unknown: the stricter under-18 training limits. */
ok('age on file decides', isYouth({ age: 16 }) && !isYouth({ age: 18 }) && !isYouth({ age: 40 }));
ok('no age on file: youth limits apply', isYouth({}) && isYouth({ name: 'A', sex: 'male' }) && isYouth({ age: '' }) && isYouth({ age: 0 }));
ok('an "18+" sign-up band counts as adult; "under18" does not', !isYouth({ ageBand: '18+' }) && isYouth({ ageBand: 'under18' }));
ok('no profile at all (a library call): unchanged', !isYouth(null) && !isYouth(undefined));
{ const heavy = Object.keys(LIB).find(k => !LIB[k].kind && /squat/i.test(k)) || 'squat';
  const out = youthItems([[heavy, 5, '3-5']], LIB, { name: 'no age' });
  ok('no age: a 3–5 rep loaded set becomes 6–8', out[0][2] === '6-8', out[0]);
  ok('adult: unchanged', youthItems([[heavy, 5, '3-5']], LIB, { age: 30 })[0][2] === '3-5'); }
ok('Home asks age and sex once when unknown', P.askAge({}) && !P.askAge({ age: 30 }) && !P.askAge({ ageBand: '18+' })
  && laterq.QUESTIONS.find(q => q.id === 'age').when({ askAge: true }) && laterq.QUESTIONS.find(q => q.id === 'sex').when({ askSex: true }));
{ const ctx = { profile: { startedAt: 5 }, askAge: true, healthOpen: true, askSex: true };
  const q1 = laterq.next(ctx, {}, '2026-12-23');
  ok('a member from before the short sign-up is asked the safety questions (health first)', q1?.id === 'health', q1?.id);
  ok('…but none of the optional ones', laterq.next({ profile: { startedAt: 5 } }, {}, '2026-12-23') === null);
  const st = laterq.answered(laterq.answered({}, 'age', { skip: true, today: 'a' }), 'age', { skip: true, today: 'b' });
  ok('"Not now" twice stops the question', !!st.done.age);
  ok('one question a day', laterq.next(ctx, { day: '2026-12-23' }, '2026-12-23') === null);
  ok('nobody is asked before they have started', laterq.next({ profile: {}, askAge: true }, {}, '2026-12-23') === null); }

console.log(fail ? `person: ${fail} of ${pass + fail} FAILED` : `person: all ${pass} pass`);
process.exit(fail ? 1 : 0);
