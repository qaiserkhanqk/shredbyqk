/**
 * Codex regression brief 23 Dec 2026, Phase 3: outdated shorter-workout offers.
 *
 * Reproduced defect (also counted over 100,000 cases by tools/decision-matrix/run.mjs): js/decision.js applyTime
 * accepted an old preview after the coach locked the session, after the session disappeared, was swapped for another
 * under the same plan revision or stopped being planned, and after a second preview had replaced the first.
 * Production functions only; synthetic member.
 *
 * Run: NODE_PATH=<node_modules> TZ=Asia/Dubai node tests/codex-p3-stale-offer.test.mjs   (and TZ=Asia/Karachi)
 */
import { readFileSync } from 'node:fs';
import * as D from '../js/decision.js';
import * as OPP from '../js/opportunity.js';
import { activityGate } from '../js/activity-gate.js';

let fails = 0, count = 0;
const check = (id, title, pass, observed) => { count++; if (!pass) fails++; console.log((pass ? 'PASS ' : 'FAIL ') + id + '  ' + title); if (!pass) console.log('     observed: ' + JSON.stringify(observed)?.slice(0, 600)); };
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
console.log('codex P3 · stale shorter-workout offers · ' + zone);

const NOW = new Date(2026, 11, 23, 9, 0).getTime(), DAY = OPP.todayKey(NOW);
const ITEMS = [{ id: 'squat', sets: 4 }, { id: 'bench', sets: 3 }, { id: 'row', sets: 3 }];
const fresh = () => ({ ownerUid: 'u1', profile: { exSafety: { answeredAt: NOW - 1 } }, plan: { days: [0, 1, 2, 3, 4, 5, 6], minutes: 45 }, sessions: [] });
const session = (o = {}) => ({ id: `${DAY}:plan:0`, planned: true, minutes: 45, fullMinutes: 45, exercises: 3, started: false, done: false, ...o });
const ctx = (S, o = {}) => ({ now: NOW + 1000, day: DAY, account: 'u1', planRev: '7.1', gate: activityGate(S, { now: o.now ?? NOW }), session: session(), items: ITEMS, locked: false, ...o });
const offer = (S, mins = 20, o = {}) => D.timeProposal(S, mins, ctx(S, o)).proposal;
const untouched = S => !S.timeCap && !OPP.exceptionOn(S, DAY) && !(S.decision.log || []).some(x => x.decision === 'accept');
const refused = (id, title, change, want) => { const S = fresh(), p = offer(S), r = D.applyTime(S, p, 'accept', ctx(S, change(S))); check(id, title, r.ok === false && r.reason === want && untouched(S), { r, cap: S.timeCap }); return S; };

/* ---------- the normal journey still works ---------- */
{
  const S = fresh(), p = offer(S), a = D.applyTime(S, p, 'accept', ctx(S));
  check('P3-01', '45 minutes shortened to 20: accepted once, today only', a.ok && !a.already && S.timeCap?.mins === 20 && OPP.exceptionOn(S, DAY)?.prescribed === 45, a);
  const b = D.applyTime(S, p, 'accept', ctx(S));
  check('P3-02', 'the same offer accepted twice is one change (legitimate retry)', b.ok && b.already === true && S.decision.log.filter(x => x.decision === 'accept').length === 1, b);
  // Application restart, then an offline phone reconnecting and replaying the same accept.
  const R = JSON.parse(JSON.stringify(S)), c = D.applyTime(R, JSON.parse(JSON.stringify(p)), 'accept', ctx(R, { now: NOW + 3600e3 }));
  check('P3-03', 'after a restart or an offline replay the accepted offer is still one change', c.ok && c.already === true && R.timeCap?.mins === 20 && R.decision.log.filter(x => x.decision === 'accept').length === 1, c);
}
{
  // A preview that survives a restart (stored) can still be accepted afterwards.
  const S0 = fresh(), p = offer(S0), S = JSON.parse(JSON.stringify(S0));
  const r = D.applyTime(S, JSON.parse(JSON.stringify(p)), 'accept', ctx(S));
  check('P3-04', 'a preview kept across a restart is still the live offer and can be accepted', r.ok && !r.already && S.timeCap?.mins === 20, r);
}

/* ---------- the five cases the audit found ---------- */
refused('P3-10', 'coach locks the session after the preview → refused, nothing written', () => ({ locked: true }), 'coach-lock');
refused('P3-11', 'the session disappears after the preview → refused', () => ({ session: null }), 'no-session');
refused('P3-12', 'the session is moved to tomorrow (nothing planned today) → refused', () => ({ session: null }), 'no-session');
refused('P3-13', 'the session becomes unplanned → refused', () => ({ session: session({ planned: false }) }), 'no-session');
refused('P3-14', 'replaced by another session of the same length under the same plan revision (new id) → refused', () => ({ session: session({ id: `${DAY}:plan:1` }) }), 'replaced');
refused('P3-15', 'replaced by other exercises under the same id, same length, same plan revision → refused', () => ({ items: [{ id: 'deadlift', sets: 4 }, { id: 'bench', sets: 3 }, { id: 'row', sets: 3 }] }), 'replaced');
{
  // A second preview supersedes the first; an older browser tab then accepts the first.
  const S = fresh(), first = offer(S, 20), second = offer(S, 30, { now: NOW + 2000 });
  const old = D.applyTime(S, first, 'accept', ctx(S, { now: NOW + 3000 }));
  check('P3-16', 'a second preview supersedes the first: the old tab\'s accept is refused and writes nothing', old.ok === false && old.reason === 'superseded' && untouched(S), old);
  check('P3-17', 'the newer preview is still the live one (not thrown away by the old tab)', S.decision.pending?.id === second.id, S.decision.pending?.id);
  const neu = D.applyTime(S, second, 'accept', ctx(S, { now: NOW + 4000 }));
  check('P3-18', 'accepting the newer preview gives ITS minutes; no other workout is silently shortened', neu.ok && S.timeCap?.mins === 30, { neu, cap: S.timeCap });
  const late = D.applyTime(S, first, 'accept', ctx(S, { now: NOW + 5000 }));
  check('P3-19', 'the first offer stays refused afterwards', late.ok === false && S.timeCap?.mins === 30, late);
}
{
  // Accept needs today's session stated: a caller that leaves it out is refused, never waved through.
  const S = fresh(), p = offer(S), c = ctx(S); delete c.session;
  const r = D.applyTime(S, p, 'accept', c);
  check('P3-20', 'an accept that does not say what today\'s session is → refused', r.ok === false && untouched(S), r);
}

/* ---------- cases that already worked: kept ---------- */
refused('P3-30', 'the session starts elsewhere → refused', () => ({ session: session({ started: true }) }), 'started');
refused('P3-31', 'the session finishes elsewhere → refused', () => ({ session: session({ done: true }) }), 'done');
refused('P3-32', 'another account signs in → refused', () => ({ account: 'u2' }), 'account');
refused('P3-33', 'the plan revision changes → refused', () => ({ planRev: '8.1' }), 'stale');
refused('P3-34', 'a safety hold arrives after the preview → refused', S => { S.holdDays = [DAY]; return { gate: activityGate(S, { now: NOW }) }; }, 'restricted');
{
  const S = fresh(), p = offer(S), mid = new Date(2026, 11, 24, 0, 0, 1).getTime();
  check('P3-35', 'the offer ends at local midnight at the latest', p.expiresAt <= new Date(2026, 11, 24).getTime(), p.expiresAt);
  const r = D.applyTime(S, p, 'accept', ctx(S, { now: mid, day: OPP.todayKey(mid) }));
  check('P3-36', 'accepted one second after local midnight → expired', r.ok === false && r.reason === 'expired' && untouched(S), r);
  // Cross-time-zone travel: the phone's day key no longer matches the day the offer was made for.
  const S2 = fresh(), p2 = offer(S2), r2 = D.applyTime(S2, p2, 'accept', ctx(S2, { day: OPP.keyAdd(DAY, -1) }));
  check('P3-37', 'travel: the phone is now on another calendar day → expired, nothing written', r2.ok === false && r2.reason === 'expired' && untouched(S2), r2);
}

/* ---------- coach unlocks; undo ---------- */
{
  const S = fresh(), p = offer(S);
  D.applyTime(S, p, 'accept', ctx(S, { locked: true }));
  check('P3-40', 'a refused offer is closed, not left pending', S.decision.pending === null, S.decision.pending);
  const again = D.applyTime(S, p, 'accept', ctx(S));
  check('P3-41', 'coach unlocks: the OLD offer does not come back by itself', again.ok === false && again.reason === 'closed' && untouched(S), again);
  const p2 = offer(S, 20, { now: NOW + 9000 }), ok = D.applyTime(S, p2, 'accept', ctx(S, { now: NOW + 9500 }));
  check('P3-42', 'coach unlocks: a fresh preview can be made and accepted', ok.ok && S.timeCap?.mins === 20, ok);
  const u1 = D.undoTime(S, { now: NOW + 10000, day: DAY, session: session(), loggedSince: 2 });
  check('P3-43', 'undo with sets logged since asks first', u1.ok === false && u1.reason === 'reconfirm' && S.timeCap?.mins === 20, u1);
  const u2 = D.undoTime(S, { now: NOW + 11000, day: DAY, session: session(), loggedSince: 2, confirm: true });
  check('P3-44', 'undo after confirming restores the full session; logged sets are not touched', u2.ok && u2.restored === 45 && !S.timeCap && S.sessions.length === 0, u2);
  const S3 = fresh(), p3 = offer(S3); D.applyTime(S3, p3, 'accept', ctx(S3));
  const u3 = D.undoTime(S3, { now: NOW + 5000, day: DAY, session: session(), loggedSince: 0 });
  check('P3-45', 'undo with nothing logged restores at once', u3.ok && u3.restored === 45 && !S3.timeCap, u3);
}

/* ---------- invalidate drops a stale preview everywhere, with the same reasons ---------- */
{
  for (const [id, change, want] of [['lock', { locked: true }, 'coach-lock'], ['gone', { session: null }, 'no-session'], ['swap', { session: session({ id: `${DAY}:plan:2` }) }, 'replaced']]) {
    const S = fresh(); offer(S);
    const why = D.invalidate(S, ctx(S, change));
    check('P3-50-' + id, `returning to the app: "${want}" drops the preview`, why === want && S.decision.pending === null, why);
  }
  const S = fresh(), p = offer(S);
  check('P3-51', 'returning to the app with nothing changed keeps the preview', D.invalidate(S, ctx(S)) === null && S.decision.pending?.id === p.id, null);
}

/* ---------- the coach copy stays an allowlist ---------- */
{
  const S = fresh(), p = offer(S); S.holdDays = []; D.applyTime(S, p, 'accept', ctx(S));
  const c = D.forCoach(S, DAY);
  check('P3-60', 'the coach sees only: day, shorter, minutes, planned, by client. No reason or health signal', JSON.stringify(Object.keys(c).sort()) === JSON.stringify(['by', 'change', 'day', 'minutes', 'planned']), c);
  const R = fresh(), pr = offer(R); D.applyTime(R, pr, 'accept', ctx(R, { locked: true }));
  check('P3-61', 'a refused offer leaves nothing for the coach copy', D.forCoach(R, DAY) === null, D.forCoach(R, DAY));
}

/* ---------- the screen sends what the check needs (static: needs a browser) ---------- */
{
  const ui = readFileSync(new URL('../js/decision-ui.js', import.meta.url), 'utf8');
  check('P3-70', 'js/decision-ui.js sends the coach lock and today\'s exercises at the accept tap and on return', /D\.applyTime\([^\n]*locked: !!f\.brain\?\.locked/.test(ui) && /D\.invalidate\([^\n]*items: f\.items[^\n]*locked: !!f\.brain\?\.locked/.test(ui), null);
  check('P3-71', 'one short explanation for each reason an offer closed', /'coach-lock': 'Your coach has set today/.test(ui) && /'no-session':/.test(ui) && /replaced:/.test(ui), null);
}

console.log(`\ncodex P3: ${count - fails} PASS, ${fails} FAIL of ${count} (${zone})`);
process.exit(fails ? 1 : 0);
