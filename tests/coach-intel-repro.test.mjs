// Brief §4 module case (QK master prompt rev 3, 17 Dec 2026, "Repository-specific corrections to reproduce before
// changing code"): a Monday/Wednesday/Friday plan set 28 days earlier, 60 minutes, no logs, Thursday 17 December 2026
// at local noon. At v267 js/barrier.js returned six "missed" days, proposed recurring changes from silence, and an
// Undo after a later edit put the old week back. Written to fail on that code and pass once it is fixed.
// Run: TZ=Asia/Dubai node tests/coach-intel-repro.test.mjs (and TZ=Asia/Karachi).
import * as BR from '../js/barrier.js';
let OPP = null; try { OPP = await import('../js/opportunity.js'); } catch { /* not present before the fix */ }

let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + d : ''}`); if (!ok) fails++; };
const DAY = 864e5, NOW = new Date(2026, 11, 17, 12, 0, 0).getTime(); // Thursday, local noon
const fresh = () => ({ plan: { days: [1, 3, 5], minutes: 60, setAt: NOW - 28 * DAY }, sessions: [], runs: [], classes: [], profile: {}, ownerUid: 'acct-a' });
const track = S => OPP?.trackPlan?.(S, NOW); // what js/app.js persist() does after any plan write

check('the day is a Thursday at local noon', new Date(NOW).getDay() === 4 && new Date(NOW).getHours() === 12);

// 1. Silence is not a miss.
{ const S = fresh(); track(S);
  const m = BR.missedDays(S, NOW);
  check('empty logs alone give zero confirmed misses (v267 gave 6)', m.length === 0, `${m.length} missed`);
  check('so the "What got in the way?" question does not show', BR.due(S, NOW) === null, JSON.stringify(BR.due(S, NOW)));
  if (OPP) { const s = OPP.summary(S, OPP.keyAdd(OPP.todayKey(NOW), -14), OPP.keyAdd(OPP.todayKey(NOW), -1), NOW);
    check('those planned days are shown honestly as unknown', s.unknown === 6 && s.missed === 0, JSON.stringify(s)); } }

// 2. No recurring proposal from silence: the default answer is for today only.
{ const S = fresh(); track(S);
  const pt = BR.proposal(S, 'time'), pe = BR.proposal(S, 'energy');
  check('"Not enough time" does not propose recurring 30-minute sessions', !(pt.kind === 'change' && pt.scope !== 'today'), JSON.stringify(pt));
  check('"Too tired" does not propose dropping Friday for good', !(pe.kind === 'change' && pe.scope !== 'today'), JSON.stringify(pe)); }

// 3. A one-off change never edits the base week.
{ const S = fresh(); track(S); const before = JSON.stringify({ d: S.plan.days, m: S.plan.minutes });
  const p = BR.proposal(S, 'time', { scope: 'today', now: NOW });
  BR.accept(S, p, NOW, { account: 'acct-a' }); track(S);
  check('accepting "just today" leaves plan.days and minutes alone', JSON.stringify({ d: S.plan.days, m: S.plan.minutes }) === before, JSON.stringify(S.plan)); }

// 4. A stale Undo never overwrites a later edit.
{ const S = fresh(); track(S);
  let p = BR.proposal(S, 'energy', { scope: 'forward', now: NOW });
  if (BR.review) p = BR.review(S, p, NOW, { account: 'acct-a' });
  BR.accept(S, p, NOW, { account: 'acct-a' }); track(S);
  S.plan.days = [2, 4]; track(S); // a later edit in Training days (js/app.js bindPlan writes plan.days directly)
  const r = BR.undo(S, NOW + 60e3, { account: 'acct-a' });
  check('Undo after a later edit to Tue/Thu does not restore Mon/Wed/Fri', JSON.stringify(S.plan.days) === '[2,4]', JSON.stringify(S.plan.days));
  check('…and says why, so a fresh review can be offered', r && r.ok === false && r.reason === 'newer-edit', JSON.stringify(r)); }

console.log(fails ? `\n${fails} failing` : '\nall passing');
process.exit(fails ? 1 : 0);
