// Coach privacy check (12 Dec 2026): private things that used to reach the coach inside harmless-looking fields.
// 1 brain flags and changes from low mood or very high stress, 2 monthly report lines on stress, skin routines and
// rehab pain, 3 the weekly snapshot's stress and Sukoon count, 4 the score's mind part, 5 custom and "Stressful day"
// tags in food patterns. Run: node tests/coach-privacy.test.mjs
import { forSync, coachReport } from '../js/brain-today.js';
import { coachWeek, coachParts } from '../js/sync.js';
import { coachTag } from '../js/foodsync.js';

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + JSON.stringify(detail) : ''}`); };

// 1. A day the brain lightened because of very high stress, with low mood also logged.
const d = {
  day: '2026-12-12', locked: false, coachNote: 'Not raised: a very stressful day', signals: {},
  fired: ['recovery.stress-very-high', 'mind.low-mood'],
  changes: [{ rule: 'recovery.stress-very-high', setting: 'intensity', value: 'lighter', text: 'Lighter session today', why: 'stress 6 out of 7' }],
  explain: { fired: [{ id: 'recovery.stress-very-high', tier: 2 }, { id: 'mind.low-mood', tier: 2 }] },
};
const c = forSync({}, d), txt = JSON.stringify(c);
check('brain: no low-mood or stress rule ids in the flags', !c.flags.includes('mind.low-mood') && !c.flags.includes('recovery.stress-very-high'), c.flags);
check('brain: the coach still sees the session was lighter', c.changes.some(x => x.setting === 'intensity' && x.value === 'lighter'));
check('brain: no stress score, no "stressful" note', !/stress|mood|stressful/i.test(txt), txt);

// 2. Monthly report lines.
const rep = { month: '2026-11', title: 'November', features: [], lines: ['Sessions: 14, up from 10', 'Average stress: 2.8/7, down from 3.4', 'Morning routine days: 20', 'Evening routine days: 18', 'Average pain: 2/10', 'Sukoon sessions: 6', 'Protein days: 18'] };
const lines = coachReport(rep).lines;
check('report: training and food lines stay', lines.includes('Sessions: 14, up from 10') && lines.includes('Protein days: 18'), lines);
check('report: stress, skin routine, rehab pain and Sukoon lines are dropped', lines.length === 2, lines);

// 3. Weekly snapshot.
const w = coachWeek({ week: '2026-W49', days: 4, kg: 5200, stress: 3.1, calm: 5, sleep: 7.1 });
check('weekly snapshot: no stress, no Sukoon count; training kept', !('stress' in w) && !('calm' in w) && w.days === 4 && w.kg === 5200, w);

// 4. Score parts.
const p = coachParts({ training: 30, recovery: 10, sleep: 8, mind: 9, food: 12, steps: 5, fitness: 4 });
check('score parts: the mind part stays on the phone, the rest goes', !('mind' in p) && p.training === 30 && p.food === 12, p);

// 5. Day-tag patterns.
check('food patterns: the client\'s own tags and "Stressful day" stay on the phone', !coachTag('c:anxious') && !coachTag('c:period') && !coachTag('stress'));
check('food patterns: ordinary tags still go', coachTag('late-dinner') && coachTag('dawat'));

console.log(fail ? `coach-privacy: ${fail} of ${pass + fail} FAILED` : `coach-privacy: all ${pass} pass`);
process.exit(fail ? 1 : 0);
