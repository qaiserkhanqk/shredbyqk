// Days that fit the season (user test, 30 Dec 2026): in-season asks for 2 sessions, but the calendar kept the 4 days from
// sign-up, back to back; and going from 5 days to 3 gave Monday, Tuesday, Wednesday. Run: node tests/season-days.test.mjs
import * as F from '../js/frequency.js';
let fail = 0, n = 0; const eq = (name, a, b) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { fail++; console.log('FAIL', name, JSON.stringify(a), 'not', JSON.stringify(b)); } };
eq('Mon to Fri down to 3: a rest day between', F.fitWeekdays([1, 2, 3, 4, 5], 3), [1, 3, 5]);
eq('4 days down to 2: spread out', F.fitWeekdays([1, 2, 4, 5], 2), [1, 4]);
eq('Mon to Fri down to 4: the usual four', F.fitWeekdays([1, 2, 3, 4, 5], 4).length, 4);
eq('adding days keeps the chosen ones', F.fitWeekdays([2, 4], 4), [1, 2, 4, 5]);
eq('the same number changes nothing', F.fitWeekdays([2, 6, 0], 3), [2, 6, 0]);
const plan = { days: [1, 2, 4, 5] };
eq('in-season: 2 of their own days', (F.seasonDays(plan, 2), plan.days), [1, 4]);
eq('taper after that: still from their own four', (F.seasonDays(plan, 2), plan.days), [1, 4]);
eq('pre-season again: their own days come back', (F.seasonDays(plan, 4), plan.days), [1, 2, 4, 5]);
eq('…and nothing is left behind', plan.ownDays, undefined);
F.seasonDays(plan, 2); plan.days = [3, 6]; eq('days picked by hand since are kept, not overwritten by the old ones', (F.seasonDays(plan, 2), plan.days), [3, 6]);
const none = {}; eq('no days chosen: nothing is invented', (F.seasonDays(none, 2), none), {});
// 1 Jan 2027 (QK's Monday to Friday decision): a weekday read as rest with no hold and no check-in. After a sport plan with
// fewer sessions, a gym plan started on the short week, and a sport plan set by the coach never brought the usual days back.
{
  const { ownWeek, seasonDays } = await import('../js/frequency.js'), { nextStep } = await import('../js/today.js'), { readFileSync } = await import('node:fs');
  const plan = { days: [1, 2, 3, 4, 5] }; seasonDays(plan, 3);
  eq('on a 3-session sport plan the week is 3 days', plan.days.length, 3);
  eq('…her own week is still known', ownWeek(plan).join(), '1,2,3,4,5'); eq('…and reading it changes nothing', plan.days.length, 3);
  eq('no season plan: her own week is the week', ownWeek({ days: [2, 4, 6] }).join(), '2,4,6'); eq('no week at all', ownWeek(null).length, 0);
  seasonDays(plan, 5);
  for (const wd of [1, 2, 3, 4, 5]) eq(`weekday ${wd} is a workout again`, nextStep({ hour: 10, weekday: wd, plan, focus: 'train', workout: { name: 'Push', minutes: 60, count: 6 } }).kind, 'workout');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), body = n => app.slice(app.indexOf(`function ${n}(`), app.indexOf('\n}', app.indexOf(`function ${n}(`)));
  eq('a sport plan set by the coach fits the week', /log: \[\] \}; fitSeason\(\);/.test(body('startAssigned')), true);
  eq('a gym plan starts from her own week', /freq\.ownWeek\(S\.plan\)/.test(body('startProgram')) && /known = freq\.ownWeek\(S\.plan\)\.length/.test(app), true);
}
console.log(fail ? `${fail} of ${n} FAILED` : `season-days: ${n} checks passed`); process.exit(fail ? 1 : 0);
