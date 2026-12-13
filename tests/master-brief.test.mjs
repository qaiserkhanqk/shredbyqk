// Master brief (13 Dec 2026), the appendix diagnostics turned into permanent assertions. Synthetic records only.
// Run: TZ=Asia/Dubai node tests/master-brief.test.mjs  (also passes in Asia/Karachi)
import * as W from '../js/worklog.js';
import * as S from '../js/supplements.js';
import * as B from '../js/bloodsplan.js';
import * as BS from '../js/brain-signals.js';
import * as T from '../js/brain-today.js';
import * as H from '../js/family.js';

let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const day = '2026-12-13', at = hh => Date.parse(`${day}T${hh}:00`), D = 864e5;
const set = (st, t, ex = 'squat') => ({ ...st, at: t, ex, reps: 8, kg: 40 });

// --- Workouts: two the same day, and one across midnight -------------------------------------------------------
{
  const first = { start: at('17:00') }, second = { start: at('17:45') };
  const sess = [set(W.workoutStamp(first), at('17:02'))];
  W.workoutStamp(second);
  const rows = (s, w, t) => W.exerciseRows(W.forWorkout(s, w, t), 'squat', { sets: 3, kg: 40, reps: 8 }, { now: t, since: W.workoutSince(w, t) });
  ok('a second squat workout the same day starts clean', rows(sess, second, second.start).doneCount === 0);
  ok('…its first row is not ticked', rows(sess, second, second.start).rows[0].done === false);

  const late = { start: at('23:52') }, lateSets = [set(W.workoutStamp(late), at('23:54'))];
  ok('a set at 23:54 counts at 23:59', rows(lateSets, late, at('23:59')).doneCount === 1);
  ok('…and is still there at 00:03, by workout identity', rows(lateSets, late, at('00:03') + D).doneCount === 1, rows(lateSets, late, at('00:03') + D));
  const yesterday = [set({}, at('10:00') - D)];
  ok('a set from yesterday\'s separate workout is not counted as done in tonight\'s', rows([...yesterday, ...lateSets], late, at('00:03') + D).doneCount === 1);
  const next = { start: at('08:00') + D }; W.workoutStamp(next);
  ok('the next morning\'s workout starts clean and shows last night\'s set as Previous',
    rows(lateSets, next, next.start).doneCount === 0 && rows(lateSets, next, next.start).rows[0].prev?.kg === 40, rows(lateSets, next, next.start).rows[0]);
}

// --- Blood results and supplements (vitamin D against a printed 50–125 nmol/L) ---------------------------------
{
  const N = at('20:00');
  const blood = (si, days = 1, id = 'vitd', lo = 50, hi = 125, unit = 'nmol/L') => ({ id, at: N - days * D, si, lo, hi, unit });
  const run = (records, age, flags = []) => {
    const person = { profile: { age, sex: 'female', healthFlags: flags }, longevity: { bloods: records } };
    B.update(person, N);
    const signals = B.getBloodsSignals(person, N);
    const cards = S.fromBloods(signals.filter(v => v.id !== 'ferritin'), S.contextOf(person));
    const guide = S.guide({ age, flags, vitD: records.filter(r => r.id === 'vitd').at(-1)?.si ?? null });
    const d = T.decideToday(person, { now: N, bloods: BS.normBloods(BS.bloodsForBrain(signals, 'female')) });
    return { signals, cards, guide, rules: d.changes.map(c => c.rule), sync: B.forSync(person).results.map(x => x.rule) };
  };
  const age0 = run([blood(30)], null);
  ok('age unknown, low vitamin D: food card, no supplement dose', age0.cards.length === 1 && !age0.cards[0].supplement && /pharmacist/.test(age0.cards[0].line), age0.cards);
  ok('…and the guide marks every item "ask first"', age0.guide.items.length > 0 && age0.guide.items.every(i => i.askFirst), age0.guide.items.map(i => [i.id, i.askFirst]));
  const meds = run([blood(30)], 31, ['meds']);
  ok('medicine declared, low vitamin D: card without a dose', meds.cards.length === 1 && !meds.cards[0].supplement, meds.cards);
  ok('…and the guide agrees ("ask first" on every item), so Bloods and Food never disagree', meds.guide.items.every(i => i.askFirst));
  const adult = run([blood(30)], 31);
  ok('adult, nothing declared, low vitamin D: a dose within the limit and no "ask first"', !!adult.cards[0]?.supplement && adult.guide.items.every(i => !i.askFirst));
  const stale = run([blood(30, 390)], 31);
  ok('a 390-day-old result: a retest card, no supplement, no food change', stale.cards.length === 1 && stale.cards[0].kind === 'retest' && !stale.cards[0].supplement && !stale.cards[0].food.length, stale.cards);
  ok('…marked due for a retest', stale.signals[0].retestDue === true && stale.signals[0].stale === true);
  ok('…and no daily plan change from it', !stale.rules.some(r => /^bloods\./.test(r)), stale.rules);
  const down = run([blood(180, 50), blood(90)], 31);
  ok('180 → 90 nmol/L: never "up from", says "down from 180"', !down.cards.some(c => /up from/.test(c.why)) && down.cards.every(c => !c.why || /down from 180/.test(c.why)), down.cards.map(c => c.why));
  ok('…and no "step down / stop" card that assumes a supplement was taken', !down.cards.some(c => c.kind === 'stepdown' || /\bstop\b/i.test(c.line || '')), down.cards);
  const inRange = run([blood(60)], 31);
  ok('60 nmol/L inside 50–125: no card, no plan change', !inRange.cards.length && !inRange.rules.some(r => /^bloods\./.test(r)));
  const iron = run([blood(18, 1, 'ferritin', 30, 400, 'µg/L')], 31);
  ok('ferritin 18 stays private: no supplement card, no plan change, nothing synced', !iron.cards.length && !iron.rules.length && !iron.sync.length, iron);
  const kid = run([blood(180)], 16);
  ok('under 18, high: doctor card, no supplement', kid.cards.every(c => !c.supplement) && kid.rules.includes('safety.doctor-flag'));
}

// --- Family history -----------------------------------------------------------------------------------------------
{
  const t = H.tile({ profile: { age: 31 }, family: { kept: true, status: 'reported', rows: [{ k: 'bp', who: 'mother' }, { k: 'heart', who: 'mother' }] } });
  ok('one mother with two conditions is "2 entries", never "2 relatives"', t.value === '2' && /entries/.test(t.unit) && !/relative/.test(t.unit), t);
}

console.log(fail ? `master-brief: ${fail} of ${pass + fail} FAILED` : `master-brief: all ${pass} pass`);
process.exit(fail ? 1 : 0);
