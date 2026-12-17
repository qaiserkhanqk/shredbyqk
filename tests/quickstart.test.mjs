// Quick start logic (js/quickstart.js). Run: node tests/quickstart.test.mjs
import { parse, card, observation, daysFrom } from '../js/quickstart.js';
import * as QSM from '../js/quickstart.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const p = t => parse(t);
ok('"I have 20 minutes before work": 20, today, before work', p('I have 20 minutes before work').mins === 20 && p('I have 20 minutes before work').scope === 'today' && p('I have 20 minutes before work').beforeWork);
ok('"only ten minutes today": 10', p('only ten minutes today').mins === 10);
ok('Roman Urdu "bas 20 minute hain": 20', p('Neend achi nahi hui, bas 20 minute hain').mins === 20);
ok('Roman Urdu "das minat": 10', p('aaj sirf das minat hain').mins === 10);
ok('Urdu digits "۲۰ منٹ": 20', p('میرے پاس ۲۰ منٹ ہیں').mins === 20);
ok('"half an hour": 30', p('I have half an hour').mins === 30);
ok('"Weekdays before work are usually best": standing, no minutes invented', p('Weekdays before work are usually best').mins === null && p('Weekdays before work are usually best').beforeWork);
ok('"usually 30 minutes": standing preference', p('I usually have 30 minutes').scope === 'standing');
ok('"my knee hurts" gives no time and no intent (nothing guessed)', p('my knee hurts').mins === null && p('my knee hurts').intent === null);
ok('"2 parathas" is not read as minutes', p('had 2 parathas and eggs').mins === null);
ok('strength intent from words', p('I want to lift').intent === 'strength' && p('stressed, need a break').intent === 'quiet');
const s20 = card({ intent: 'strength', mins: 20 }, { session: { name: 'Full body A', minutes: 18 } });
ok('card: strength 20 says 20 minutes and the session', /Strength, 20 minutes: Full body A, about 18 min/.test(s20.line) && /you said you have 20 minutes/.test(s20.why), s20);
const s10 = card({ intent: 'strength', mins: 10 }, { session: { name: 'Full body A', minutes: 13 } });
ok('card: 10 does not fit a 13-min floor: says so, offers a walk', /shortest safe version today is about 13 min/.test(s10.line) && s10.alt === 'move', s10);
ok('card: a hold wins over any choice, no workout', card({ intent: 'strength', mins: 20 }, { hold: true }).start === 'calm');
ok('card: no choice asks the question', card(null).ask === true);
ok('card: quiet break, no workout words', /quiet break/.test(card({ intent: 'quiet' }).line) && !/workout/i.test(card({ intent: 'quiet' }).line));
ok('observation only with remember on', observation({ intent: 'strength', mins: 20 }, false) === null && observation({ intent: 'strength', mins: 20 }, true).kind === 'stated');
ok('observation keeps no typed words', !('said' in observation({ intent: 'strength', mins: 20, said: 'x' }, true)));
ok('days start today', daysFrom(5, 3)[0] === 5 && new Set(daysFrom(5, 3)).size === 3);

// Strength shortcut (UX & retention brief, onboarding, 16 Dec 2026). At baseline setupStrength wrote a programme, plan
// days and a weekly goal before the person agreed to any plan. Now: a temporary session for today only.
{
  const T = 'Wed Dec 16 2026';
  const S = { plan: { days: [1, 3] }, profile: { weeklyGoal: 2 } };
  const r = QSM.tempStrength && QSM.tempStrength(S, { id: 'anywhereBurn', nd: 3, today: T, days: [3, 5, 0] });
  ok('shortcut: today gets a session, marked temporary', !!r && S.program?.id === 'anywhereBurn' && S.program.temp?.day === T, S.program);
  ok('shortcut: the earlier training days and weekly goal are remembered for restoring', S.program?.temp?.prev?.days?.join() === '1,3' && S.program.temp.prev.goal === 2, S.program?.temp);
  ok('shortcut: the weekly goal is not changed (no unaccepted schedule)', S.profile.weeklyGoal === 2, S.profile);
  const keep = { program: { id: 'ppl', start: 1, log: [{ at: 1 }] }, plan: { days: [1] }, profile: {} };
  ok('shortcut: an existing programme is never replaced', QSM.tempStrength && QSM.tempStrength(keep, { id: 'anywhereBurn', nd: 3, today: T, days: [3] }) === false && keep.program.id === 'ppl');
  const S2 = JSON.parse(JSON.stringify(S));
  ok('reopen with Remember off: no inferred routine left', QSM.expireTemp && QSM.expireTemp(S2, { today: T, remember: false }) === true && !S2.program && S2.plan.days.join() === '1,3' && S2.profile.weeklyGoal === 2, S2);
  { const S3 = { plan: { days: [1, 3] }, profile: {} }; QSM.tempStrength(S3, { id: 'anywhereBurn', nd: 3, today: T, days: [3, 5, 0] }); S3.plan.days = [2, 4]; QSM.expireTemp(S3, { today: T, remember: false });
    ok('17 Dec 2026 (brief §4): ending the temporary session never overwrites days the person edited since', S3.plan.days.join() === '2,4', S3.plan.days); }
  const S3 = JSON.parse(JSON.stringify(S));
  ok('Remember on, same day: kept for today', QSM.expireTemp && QSM.expireTemp(S3, { today: T, remember: true }) === false && S3.program?.temp);
  ok('Remember on, next day: expired', QSM.expireTemp && QSM.expireTemp(S3, { today: 'Thu Dec 17 2026', remember: true }) === true && !S3.program);
  const S4 = JSON.parse(JSON.stringify(S));
  ok('a live workout is never interrupted', QSM.expireTemp && QSM.expireTemp(S4, { today: 'Thu Dec 17 2026', remember: false, live: true }) === false && S4.program);
  const S5 = JSON.parse(JSON.stringify(S)); S5.sessions = [{ at: 5, reps: 8 }];
  QSM.expireTemp && QSM.expireTemp(S5, { today: 'Thu Dec 17 2026', remember: false });
  ok('completed work is kept when the temporary plan ends', S5.sessions.length === 1);
  const S6 = JSON.parse(JSON.stringify(S));
  ok('accepting the weekly plan is a separate, explicit step', QSM.acceptTemp && QSM.acceptTemp(S6, 9) === true && !S6.program.temp && S6.profile.weeklyGoal === 3 && S6.profile.planAcceptedAt === 9, S6);
  ok('accepting twice is safe (double tap)', QSM.acceptTemp && QSM.acceptTemp(S6, 10) === false && S6.profile.planAcceptedAt === 9);
}
console.log(fail ? `quickstart: ${fail} of ${pass + fail} FAILED` : `quickstart: all ${pass} pass`);
process.exit(fail ? 1 : 0);
