// Acceptance journey 03 (QK master brief, 23 Dec 2026): a 45 minute workout, only 20 minutes, accepted with no network,
// then the phone reconnects. Synthetic data only. Run under TZ=Asia/Dubai and TZ=Asia/Karachi.
// Given  an adult, 45 minutes planned today, not started, the phone offline.
// When   they say 20 minutes, accept, and later the phone reconnects and syncs (more than once).
// Then   today is shortened once on the phone with no request made; each sync carries one coach row with the two
//        lengths and no reason; a repeat sync carries the same one row; Undo offline removes the row from the next sync.
import * as D from '../js/decision.js';
import { activityGate } from '../js/activity-gate.js';
import { brainForSync } from '../js/brain-today.js';
import * as OPP from '../js/opportunity.js';

let pass = 0, fail = 0;
const ok = (name, cond, seen) => { if (cond) { pass++; console.log('ok   ' + name); } else { fail++; console.log('FAIL ' + name + (seen !== undefined ? '\n     seen: ' + JSON.stringify(seen) : '')); } };
const NOW = new Date(2026, 11, 23, 9, 0).getTime(), DAY = OPP.todayKey(NOW);
const fresh = () => ({ profile: { exSafety: { answeredAt: NOW - 1 } }, plan: { days: [1, 3, 5], minutes: 45 }, sessions: [], dayBrain: {} });
const session = (o = {}) => ({ id: `${DAY}:plan:0`, planned: true, minutes: 45, fullMinutes: 45, exercises: 6, started: false, done: false, ...o });
const ctx = (S, o = {}) => ({ now: NOW + 1000, day: DAY, account: 'u1', planRev: '7.1', gate: activityGate(S, { now: NOW }), session: session(), items: [{ id: 'squat', sets: 4 }, { id: 'curl', sets: 3 }], ...o });

// The phone is offline: any request is a failure of this journey, and is counted.
const calls = []; const realFetch = globalThis.fetch;
globalThis.fetch = (...a) => { calls.push(String(a[0])); return Promise.reject(new TypeError('offline')); };
Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true });

/* ---- success path: accept offline ---- */
let S = fresh();
const plan0 = JSON.stringify(S.plan);
const pr = D.timeProposal(S, 20, ctx(S));
ok('offline: the preview shows 45 against 20 for today only and writes no change', pr.ok && pr.proposal.from.minutes === 45 && pr.proposal.to.minutes === 20 && JSON.stringify(pr.proposal.affects) === JSON.stringify([DAY]) && OPP.exceptionOn(S, DAY) == null && S.timeCap === undefined, pr);
const acc = D.applyTime(S, pr.proposal, 'accept', ctx(S));
ok('offline: Accept shortens today once on the phone', acc.ok && S.timeCap?.mins === 20 && OPP.exceptionOn(S, DAY)?.kind === 'time' && OPP.exceptionOn(S, DAY).mins === 20 && OPP.exceptionOn(S, DAY).prescribed === 45, { acc, ex: OPP.exceptionOn(S, DAY) });
ok('offline: Accept made no request at all', calls.length === 0, calls);
ok('offline: the weekly plan is untouched', JSON.stringify(S.plan) === plan0, S.plan);
ok('offline: one log row for the choice', S.decision.log.filter(x => x.decision === 'accept').length === 1, S.decision.log);
ok('offline: no coach row is stored anywhere in app state (it is built at sync time)', !/client\.time/.test(JSON.stringify(S)), null);

/* ---- the app is closed and opened again while still offline ---- */
S = JSON.parse(JSON.stringify(S));
const again = D.applyTime(S, JSON.parse(JSON.stringify(pr.proposal)), 'accept', ctx(S));
ok('restart offline: a replayed Accept is the same one change, still one log row', again.ok && again.already === true && S.decision.log.filter(x => x.decision === 'accept').length === 1, again);

/* ---- reconnect: the sync payload ---- */
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
const rows = p => (p?.decision?.changes || []).filter(c => c.rule === 'client.time');
const first = brainForSync(S, { now: NOW + 3600e3, day: DAY });
ok('reconnect: the first sync carries exactly one coach row for the shorter session', rows(first).length === 1, first);
const row = rows(first)[0] || {};
ok('reconnect: the row carries the two lengths (20 and 45)', row.value === '20' && /20 min/.test(row.text) && /planned 45/.test(row.text), row);
ok('reconnect: the row carries no reason the client gave (fixed words only)', row.why === 'The client chose this for today' && !/tired|busy|late|work|because/i.test(JSON.stringify(row)), row);
const second = brainForSync(S, { now: NOW + 7200e3, day: DAY }), third = brainForSync(JSON.parse(JSON.stringify(S)), { now: NOW + 9000e3, day: DAY });
ok('reconnect: a second sync and a sync after restart carry the same one row, never two', rows(second).length === 1 && rows(third).length === 1 && JSON.stringify(rows(second)) === JSON.stringify(rows(first)) && JSON.stringify(rows(third)) === JSON.stringify(rows(first)), { second: rows(second), third: rows(third) });
ok('reconnect: building the sync payload stores nothing new on the phone', !/client\.time/.test(JSON.stringify(S)), null);
ok('reconnect: the row is for today only; tomorrow\'s sync does not repeat it', rows(brainForSync(S, { now: NOW + 86400e3, day: OPP.keyAdd(DAY, 1) })).length === 0, brainForSync(S, { now: NOW + 86400e3, day: OPP.keyAdd(DAY, 1) }));

/* ---- recovery path: Undo while offline again, then reconnect ---- */
Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true });
const before = calls.length, un = D.undoTime(S, ctx(S, { now: NOW + 2 * 3600e3 }));
ok('offline Undo: the full session returns and no request is made', un.ok && OPP.exceptionOn(S, DAY) == null && calls.length === before, { un, ex: OPP.exceptionOn(S, DAY) });
ok('after Undo: the next sync carries no shorter-session row', rows(brainForSync(S, { now: NOW + 3 * 3600e3, day: DAY })).length === 0, brainForSync(S, { now: NOW + 3 * 3600e3, day: DAY }));
ok('after Undo: the weekly plan is still untouched', JSON.stringify(S.plan) === plan0, S.plan);

/* ---- refusal path: a restriction arrives while offline, before Accept ---- */
{
  const R = fresh(), p2 = D.timeProposal(R, 20, ctx(R));
  R.profile.exSafety = { answeredAt: NOW, doctorNo: true }; // a doctor's "do not exercise" recorded on the phone
  const g = activityGate(R, { now: NOW + 500 });
  const a2 = D.applyTime(R, p2.proposal, 'accept', ctx(R, { gate: g }));
  ok('fixture: the restriction turns exercise off', g.exercise === false, g);
  ok('refusal offline: Accept is refused with a reason and today is not shortened', a2.ok === false && !!a2.reason && OPP.exceptionOn(R, DAY) == null && R.timeCap === undefined, a2);
  ok('refusal offline: nothing reaches the coach copy', rows(brainForSync(R, { now: NOW + 3600e3, day: DAY })).length === 0, null);
}
globalThis.fetch = realFetch;
console.log(`journey-03-offline-reconnect: ${pass} passed, ${fail} failed (${Intl.DateTimeFormat().resolvedOptions().timeZone})`);
process.exit(fail ? 1 : 0);
