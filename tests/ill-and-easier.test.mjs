// Three faults found by using the app on an ill, rough day (31 Dec 2026):
//  1. "Feeling unwell or pain" had no way to say "I'm ill": it only asked what hurts. The button was hidden in Mind.
//  2. An easier day she had accepted was dropped, without a word, when she then saved a worse check-in.
//  3. Home said "Rest today" and still offered "Make today easier".
import { readFileSync } from 'fs';
import * as BC from '../js/brain-checkin.js';
import { saidIll } from '../js/run-realign.js';
import { decideToday, applyToday } from '../js/brain-today.js';
import { activityGate, safetyHold } from '../js/activity-gate.js';
import { keepEasier } from '../js/checkin-entry.js';
import { localDay } from '../js/local-day.js';
import { excusedDays } from '../js/reward-loop.js';
let bad = 0; const ok = (n, c, x = '') => { if (!c) { bad++; console.log('FAIL', n, x); } };
const read = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
const now = Date.now(), day = localDay(now), fresh = o => ({ profile: { age: 30, sex: 'f' }, sessions: [], moodLog: [], readiness: [], plan: { days: [0, 1, 2, 3, 4, 5, 6] }, ...o });
{ // no mood given today: the face is not asked for first, and none is made up
  const S = fresh(); BC.sayIll(S, day, true);
  ok('ill is saved without a mood', BC.illOn(S, day) && !S.moodLog.length && saidIll(S, day));
  const d = decideToday(S, { now }); applyToday(S, d, now);
  ok('the day becomes a rest day for safety', d.ill === true && d.changes.some(c => c.value === 'rest'), JSON.stringify(d.changes));
  ok('the one gate says ill', safetyHold(activityGate(S, { now }))?.reason === 'ill', JSON.stringify(activityGate(S, { now }).reasons));
  BC.sayIll(S, day, false); applyToday(S, decideToday(S, { now }), now);
  ok('"I feel better" takes it back', !BC.illOn(S, day) && safetyHold(activityGate(S, { now }))?.reason !== 'ill');
}
{ const S = fresh({ moodLog: [{ day, at: now, mood: 3 }] }); BC.sayIll(S, day, true);
  ok('with a mood today it is the same tick as in Mind', S.moodLog[0].x?.ill === true && !S.illDay); BC.sayIll(S, day, false); ok('and it clears there too', !S.moodLog[0].x?.ill); }
{ const S = fresh({ illDay: day }); S.moodLog = [{ day, at: now, mood: 2 }]; BC.moveIll(S, day); ok('a mood given later takes the tick over, so Mind shows it', S.moodLog[0].x?.ill === true && !S.illDay); }
{ const S = fresh({ illDay: '2020-01-01' }); ok('yesterday\'s ill day does not hold today', !BC.illOn(S, day) && !saidIll(S, day)); }
ok('an ill day never counts against rewards', excusedDays(fresh({ illDay: day })).has(day));
// 2. The accepted easier day
ok('worse answers keep it', keepEasier(true, { load: .95 }, { load: .9 })); ok('the same answers keep it', keepEasier(true, { load: .95 }, { load: .95 }));
ok('better answers ask again', !keepEasier(true, { load: .9 }, { load: .95 }) && !keepEasier(true, { load: .9 }, null)); ok('never accepted: nothing to keep', !keepEasier(false, { load: .95 }, { load: .9 }));
const app = read('app.js');
ok('both places that save a check-in use it', (app.match(/dropEasierUnlessWorse\(/g) || []).length >= 3 && !/a new answer is a new offer/.test(app));
// 3. One message on a held day
ok('no "make today easier" while training is off', /const off = .*safetyHold\(gateNow\(\)\)/.test(app) && /kind !== 'hold' && act\.tier === 'next' && !!offer/.test(read('studio-home.js')));
// 31 Dec 2026, seen on Home: "Rest today" at the top and "walk, mobility, easy cardio" (or "Train as planned") on the feeling card below.
ok('the feeling card says rest too while training is off', /#readyTitle'\)\.textContent = !c \? '' : off \? 'Rest today' : rec\.title/.test(app) && /#readyReasons'\)\.innerHTML = c && !off (?:&& \([^;?]+\) )?\?/.test(app)); // 1 Jan 2027: fewer reasons on an ordinary day; still none at all while training is off
{ const t = (await import('../js/brain-rules.js')).SETTINGS.session['rest-day'].text; ok('the reason card offers no activity on a held day', !/walk|cardio|mobility/i.test(t), t); }
ok('the sheet has the button', /data-chg="ill"/.test(read('changed-ui.js'))); ok('cleared with the account', /'illDay'/.test(read('owner.js')));
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
