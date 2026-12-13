// One question a day on Home (js/laterq.js): what the short sign-up no longer asks.
import assert from 'node:assert/strict';
import * as L from '../js/laterq.js';
const ctx = (o = {}) => ({ profile: { signedUp: true, ...(o.profile || {}) }, area: 'physical', hybrid: false, athlete: null, postureDone: false, bloodsDone: false, ...o, ...(o.profile ? { profile: { signedUp: true, ...o.profile } } : {}) });
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
ok(L.next({ profile: {} }) === null, 'people from the old sign-up are never asked');
ok(L.next(ctx(), {}, '2026-12-12').id === 'activity', 'first question for physical health is daily activity');
ok(L.next(ctx({ area: 'performance', athlete: { sport: 'cricket' } }), {}, '2026-12-12').id === 'level', 'athletes are asked their level first');
let st = L.answered({}, 'activity', { today: '2026-12-12' });
ok(L.next(ctx(), st, '2026-12-12') === null, 'one a day: nothing more the same day');
ok(L.next(ctx(), st, '2026-12-13').id === 'sleep', 'the next day brings the next question');
st = L.answered(st, 'sleep', { skip: true, today: '2026-12-13' });
ok(L.next(ctx(), st, '2026-12-14').id === 'diet', 'a put-off question waits behind the others');
ok(!st.done.sleep, 'put off once: still open');
st = L.answered(st, 'sleep', { skip: true, today: '2026-12-14' });
ok(st.done.sleep, 'put off twice: stops asking');
ok(!L.QUESTIONS.filter(q => q.when(ctx({ area: 'rehab' }))).some(q => ['style', 'sport', 'level'].includes(q.id)), 'rehab is not asked training-style, sport or level');
ok(!L.QUESTIONS.filter(q => q.when(ctx({ hybrid: true }))).some(q => ['style', 'sport'].includes(q.id)), 'hybrid is not asked style or sport');
ok(L.remaining(ctx({ postureDone: true, bloodsDone: true, profile: { sleepScore: 7, stressScore: 3, playsSport: { sport: 'x' } } }), { done: { activity: 1, diet: 1, style: 1 } }) === 0, 'nothing left once all are answered');
// Complete brief (13 Dec 2026): a topic answered at sign-up or in Settings is never asked again; defaults are not answers.
ok(L.next(ctx({ profile: { asked: { activity: 1 } } }), {}, '2026-12-15').id === 'sleep', 'activity answered at sign-up: not asked on Home');
ok(!L.QUESTIONS.filter(q => q.when(ctx({ profile: { asked: { activity: 1, diet: 1 } } }))).some(q => ['activity', 'diet'].includes(q.id)), 'activity and diet answered: neither is asked');
ok(L.next(ctx({ profile: { stepsBand: 'light', dietStyle: 'balanced' } }), {}, '2026-12-15').id === 'activity', 'a filled-in default is not an answer: still asked once');
const text = L.QUESTIONS.map(q => q.title + ' ' + q.why).join(' ').toLowerCase();
for (const w of ['accurate', 'validated', 'diagnos', 'cure', 'treat']) ok(!text.includes(w), `wording: no "${w}"`);
console.log(`laterq: all pass (${n})`);
