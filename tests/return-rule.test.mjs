// One "coming back after a gap" rule for Home, Mind and the barrier card (js/return-rule.js), 23 Dec 2026.
// Run: TZ=Asia/Dubai node tests/return-rule.test.mjs
process.env.TZ = 'Asia/Dubai';
import * as RR from '../js/return-rule.js';
import { RETURN_DAYS, nextAfterWin } from '../js/homecontext.js';
import * as MR from '../js/mind-return.js';
import * as BR from '../js/barrier.js';
import { followUps } from '../js/memory.js';
import fs from 'node:fs';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)}`}`); };
const DAY = 864e5, at = (k, hm = '10:00') => new Date(`${k}T${hm}:00+04:00`).getTime(), NOW = at('2026-12-23');

ok('one gap: 7 days, the same number in all three modules', RR.RETURN.gapDays === 7 && RETURN_DAYS === RR.RETURN.gapDays && MR.RETURN.gapDays === RR.RETURN.gapDays && BR.BARRIER.returnGapDays === RR.RETURN.gapDays);
ok('one day-count: whole calendar days, whatever the hour', RR.daysAway(at('2026-12-16', '23:50'), at('2026-12-23', '00:10')) === 7 && RR.daysAway(at('2026-12-17', '00:05'), at('2026-12-23', '23:55')) === 6);
ok('…from a day key too', RR.daysAwayKey('2026-12-16', NOW) === 7 && RR.daysAwayKey('2026-12-23', NOW) === 0 && RR.daysAwayKey('nonsense', NOW) === null);
ok('no earlier day, or a day in the future (a wrong clock): no gap', RR.daysAway(null, NOW) === null && RR.daysAway(NOW + DAY, NOW) === null);
ok('6 days is not a return; 7 is', !RR.isReturn(6) && RR.isReturn(7) && RR.isReturn(40) && !RR.isReturn(null));

/* Mind and the barrier card agree with the shared count on the same dates. */
{ const mind = d => ({ moodLog: [{ at: at(d), mood: 3, day: d }] });
  ok('Mind: 6 days away no card, 7 days a card', MR.returning(mind('2026-12-17'), NOW) === null && MR.returning(mind('2026-12-16'), NOW)?.title === 'Welcome back');
  const train = d => ({ plan: { days: [1, 3, 5] }, sessions: [{ at: at(d), ex: 'squat', kg: 40, reps: 5 }], prefs: {}, profile: { startedAt: at('2026-10-01') } });
  const w6 = BR.welcomeBack(train('2026-12-17'), NOW), w7 = BR.welcomeBack(train('2026-12-16'), NOW);
  ok('barrier card: 6 days away nothing, 7 days "Welcome back" (was 14 days)', w6 === null && /Welcome back/.test(w7?.line || ''), [w6, w7]);
  ok('Home\'s line uses the same 7', nextAfterWin({ ctx: { day: '2026-12-23' }, returnedAfterDays: 7 }) === 'Welcome back. Your previous progress is still here.' && !/Welcome back/.test(nextAfterWin({ ctx: { day: '2026-12-23' }, returnedAfterDays: 6, nextKey: '2026-12-25' })));
  const NUM = /\d+\s*(day|week|month)s?\b|\bdays\b/i;
  ok('none of the three greetings says how long', ![w7.line, MR.returning(mind('2026-12-01'), NOW).title + MR.returning(mind('2026-12-01'), NOW).body, nextAfterWin({ ctx: { day: '2026-12-23' }, returnedAfterDays: 30 })].some(t => NUM.test(t))); }

/* One message a visit. */
ok('the barrier card owns the visit when it is due; else the follow-up card', RR.returnOwner({ barrier: true, followUp: true }) === 'barrier' && RR.returnOwner({ followUp: true }) === 'followUp' && RR.returnOwner({}) === null);
{ const mon = (() => { const d = new Date(NOW); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); })();
  const S = { program: { id: 'x', start: mon - 60 * DAY }, sessions: [{ ex: 'squat', at: mon - 10 * DAY, kg: 60, reps: 5 }], profile: {}, prefs: {} };
  const kinds = o => followUps(S, { now: NOW, lib: {}, ...o }).map(f => f.kind);
  ok('follow-up "missed week" card shows by itself', kinds({}).includes('missed'));
  ok('…and waits when the barrier card is speaking', !kinds({ returnOwned: true }).includes('missed')); }

/* The coach line: no counts, no "never miss twice", no run of days. */
{ const lines = [2, 3, 6, 7, 9, 40].map(RR.lapseLine);
  ok('a line for every gap from 2 days', lines.every(l => typeof l === 'string' && l.length > 10), lines);
  ok('no number of days in any of them', !lines.concat(RR.DONE_LINE).some(l => /\d/.test(l) && !/ten minutes/.test(l)) && !lines.some(l => /\b\d+ days?\b/.test(l)));
  ok('no "never miss twice", no streak or run of days', !lines.concat(RR.DONE_LINE).some(l => /never miss|streak|in a row|days on plan/i.test(l)));
  ok('"Welcome back" from the shared gap on', !/Welcome back/.test(RR.lapseLine(6)) && /Welcome back/.test(RR.lapseLine(7)));
  ok('today or yesterday: this helper says nothing', RR.lapseLine(0) === null && RR.lapseLine(1) === null && RR.lapseLine(null) === null);
  const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  ok('the app\'s coach line no longer counts days or days on plan', !/It's been \$\{since\} days/.test(app) && !/days on plan\. This is who you are now/.test(app) && !/never miss twice/.test(app) && /return lapseLine\(since\)/.test(app));
  ok('the streak data is still kept (store.streak untouched)', /export function streak\(s\)/.test(fs.readFileSync(new URL('../js/store.js', import.meta.url), 'utf8'))); }

console.log(fail ? `return-rule: ${fail} of ${pass + fail} FAILED` : `return-rule: all ${pass} pass`);
process.exit(fail ? 1 : 0);
