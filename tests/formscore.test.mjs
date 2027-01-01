// Form score and "N clean" line (js/formscore.js): a set without a clean count never shows NaN or undefined.
import { formScore, repsLine, judged, formSight, sightLine, SIGHT_LINE, cleanLabel } from '../js/formscore.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };

// Camera sets as the app saves them.
ok('camera sets: clean reps over reps', formScore([{ reps: 8, good: 7 }, { reps: 8, good: 8 }]) === 94, formScore([{ reps: 8, good: 7 }, { reps: 8, good: 8 }]));
ok('no sets: null (screen shows a dash)', formScore([]) === null && formScore(undefined) === null);
// The bug: demo / imported / old sets with reps but no clean count.
ok('sets with no clean count are left out, not NaN', formScore([{ ex: 'squat', kg: 100, reps: 5 }]) === null, formScore([{ ex: 'squat', kg: 100, reps: 5 }]));
ok('…and mixed with real ones, only the judged sets count', formScore([{ reps: 5 }, { reps: 10, good: 9 }]) === 90, formScore([{ reps: 5 }, { reps: 10, good: 9 }]));
ok('good as text or null is not a count', formScore([{ reps: 5, good: '5' }, { reps: 5, good: null }]) === null);
ok('hand-logged, corrected and guided sets stay out', formScore([{ reps: 5, good: 0, manual: true }, { reps: 5, good: 0, edited: true }, { reps: 5, good: 0, guided: true }]) === null);
ok('reps missing or zero: left out (no divide by zero)', formScore([{ good: 3 }, { reps: 0, good: 0 }]) === null);
ok('clean reps above reps are capped at 100%', formScore([{ reps: 5, good: 9 }]) === 100);
ok('result is never NaN', [[{ reps: 5 }], [{ reps: NaN, good: 2 }], [{ reps: 5, good: Infinity }], [null]].every(l => !Number.isNaN(formScore(l))));
ok('judged() matches what the score uses', judged({ reps: 5, good: 5 }) && !judged({ reps: 5 }) && !judged(null));

// Activity line.
ok('line with a clean count', repsLine({ reps: 8, good: 7 }) === '8 reps, 7 clean', repsLine({ reps: 8, good: 7 }));
ok('line without a clean count: no "undefined clean"', repsLine({ reps: 5 }) === '5 reps', repsLine({ reps: 5 }));
ok('never prints undefined or NaN', ![{}, { reps: 5 }, { good: 3 }, { reps: NaN }, null].some(s => /undefined|NaN/.test(repsLine(s))));

// Part of a set out of sight (30 Dec 2026: 3 of 5 squats counted, "100%", no warning).
const sight = str => [...str].reduce((s, c) => formSight(s, c === 'x'), null);
ok('a third of the set out of sight: said', sightLine(sight('xxxx....xxxx')) === SIGHT_LINE);
ok('a blink, or walking to and from the phone: not said', !sightLine(sight('xxxxxxxxx.xxxxxxxxx')) && !sightLine(sight('........xxxx........')) && !sightLine(null));
ok('the words under the reps add up to the reps', cleanLabel({ clean: 1, faulty: 1, notJudged: 1 }) === '1 clean · 1 to work on · 1 not judged' && cleanLabel({ clean: 2, faulty: 0, notJudged: 1 }) === '2 clean · 1 not judged');

console.log(`formscore: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

// 31 Dec 2026: a real swing filmed from the front showed "0% form score" and "I lost sight of you", never the angle.
{
  const { noRepsLine } = await import('../js/formscore.js'), a = (await import('node:assert')).default, fs = await import('node:fs');
  a.equal(noRepsLine({ view: 'side', n: 100, wrong: 80 }), 'No reps counted. This one needs filming from the side.');
  a.equal(noRepsLine({ view: 'front', n: 100, wrong: 80 }), 'No reps counted. This one needs filming from the front.');
  a.match(noRepsLine({ view: 'side', n: 100, wrong: 10 }), /^No reps counted\. Check the camera angle/);
  a.match(noRepsLine({ view: 'either', n: 100, wrong: 0 }), /^No reps counted\./);
  a.match(noRepsLine({}), /^No reps counted\./);
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  a.match(app, /none = !hold && !reps/, 'an empty set hides the score ring and the empty tables');
  a.match(app, /live\.source === 'file' \? 'The view changes partway/, 'a filmed video is never told to step back');
  for (const id of ['setup_', 'not_visible', 'unclear_start']) a.match(app, new RegExp(`speak\\(live\\.source === 'file' \\? FILE_UNSEEN : [^\\n]{0,120}id: '${id}`), `${id}: a filmed video gets its own line, not "step back"`);
  a.match(app, /const FILE_UNSEEN = 'I can\\'t see the whole body clearly in parts of this video\.'/);
  console.log('ok a set with no reps gives the reason, not 0%');
}
