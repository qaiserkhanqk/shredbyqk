// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// Paired membership tests (QK coaching-intelligence brief, 17 Dec 2026, "Membership flow" point 7). The same client
// history is run three times, differing ONLY in membership: none (no billing yet), a monthly fixture and a weekly
// fixture. Care wording, safety, privacy, recognition, memory controls and help priority must be identical. Only what
// Profile → Membership shows may differ.
// Run: NODE_PATH=… TZ=Asia/Dubai node tests/talk-paired.test.mjs   (also TZ=Asia/Karachi)
import * as R from '../js/remember.js';
import * as T from '../js/talk.js';
import * as M from '../js/membership.js';
import { careSummary, askSupport, supportDelivered, localClient, clientCard, needsYou } from '../js/dash.js';
import { followUps } from '../js/memory.js';
import { LIB } from '../js/library.js';
import { readFileSync } from 'node:fs';

let fails = 0, n = 0;
const check = (name, ok, d = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && d ? '  — ' + d : ''}`); };
const fx = f => JSON.parse(readFileSync(new URL(`./fixtures/membership/${f}.json`, import.meta.url), 'utf8'));
const NOW = Date.parse('2026-12-17T10:00:00+04:00'), H = 36e5, D = 864e5;
const MEMBERSHIPS = { none: null, monthly: fx('monthly'), weekly: fx('weekly') };

/** One client history. Only `membership` differs between the three runs. */
function history(membership) {
  const S = { profile: { name: 'Hamza', pain: ['knee'], painSince: { knee: NOW - 4 * D } }, ownerUid: 'uid-hamza',
    sessions: [{ ex: 'benchPress', at: NOW - 9 * D, kg: 60, reps: 5 }, { ex: 'benchPress', at: NOW - 2 * D, kg: 62.5, reps: 5 }],
    checkinLog: [{ at: NOW - D, level: 'rest' }], memory: { done: {} }, prefs: {} };
  if (membership) S.membership = JSON.parse(JSON.stringify(membership));
  R.add(S, { type: 'goal', wording: 'Play football with my son without my knee aching', scope: 'share', use: 'So QK plans with you' }, NOW - 10 * D);
  R.add(S, { type: 'barrier', wording: 'Thursdays run late at work', scope: 'remember', key: 'thursday' }, NOW - 8 * D);
  R.add(S, { type: 'preference', key: 'tone', wording: 'Be direct with me', scope: 'remember' }, NOW - 7 * D);
  R.add(S, { type: 'barrier', wording: 'Travelling to Lahore', scope: 'share', until: NOW + 3 * D }, NOW - D);
  R.add(S, { type: 'barrier', wording: 'Money is tight this month', scope: 'remember' }, NOW - D);
  askSupport(S, NOW - 30 * H); supportDelivered(S, NOW - 29 * H); R.syncSupportPromise(S, NOW);
  return S;
}
const strip = x => JSON.parse(JSON.stringify(x, (k, v) => (k === 'membership' ? undefined : v)));
const same = (label, fn) => {
  const out = Object.fromEntries(Object.entries(MEMBERSHIPS).map(([k, m]) => [k, JSON.stringify(strip(fn(history(m), k)))]));
  const ok = out.none === out.monthly && out.none === out.weekly;
  check(`same for every membership: ${label}`, ok, ok ? '' : `\n none:    ${out.none.slice(0, 300)}\n monthly: ${out.monthly.slice(0, 300)}`);
};

// Care wording the coach sees, and the privacy of it.
same('care summary sent to the coach', S => R.withShared(careSummary(S, NOW), S, NOW));
same('coach card for this client (status, chips, care)', S => { const l = localClient(S, NOW); const c = clientCard(l.profile, l.sets, l.opens, l.checks, { now: NOW, food: l.food }); return { status: c.status, care: c.care, daysAway: c.daysAway }; });
same('coach "needs you" list (help priority)', S => { const l = localClient(S, NOW); return needsYou([clientCard(l.profile, l.sets, l.opens, l.checks, { now: NOW, food: l.food })]).map(x => [x.rank, x.why, x.action]); });
same('what leaves the phone from memory (share only)', S => R.forCoach(S, NOW));
// Safety and support routes.
const MSGS = ["I'm overwhelmed", 'My knee hurts', 'I want to die', 'chest pain and dizzy', 'gym or rest today?', 'Work was awful today', ''];
same('Talk to Muhammad replies, every mode and message', () => T.MODES.flatMap(m => MSGS.map(t => T.respond(m.id, t))));
same('help order on the Talk screen', S => T.helpOrder({ openPromises: R.openPromises(S, NOW).length, safety: T.safetyCheck('My knee hurts')?.kind }));
same('staffing line', () => T.staffingLine());
// Recognition.
same('follow-ups QK raises (pain check, rough day, personal best)', S => followUps(S, { now: NOW, lib: LIB }).map(f => [f.kind, f.title, f.text]));
same('remembered summary lines', S => R.summary(S, NOW).map(l => [l.type, l.text]));
// Memory controls.
same('memory list, edit, expire, forget, export', S => {
  const ids = R.list(S, NOW).map(r => r.id);
  const e = R.edit(S, ids[0], 'Be direct, but kind', NOW); const x = R.expire(S, ids[1], NOW); R.forget(S, ids[2]);
  return { list: R.list(S, NOW).map(r => [r.type, r.wording, r.scope, r.sensitivity]), edited: e.edits.length, expired: x.status, export: R.exportData(S, NOW).records.map(r => [r.type, r.wording, r.scope]) };
});
same('consent withdrawal deletes memory and derived data', S => { R.summary(S, NOW); R.withdraw(S, NOW); return { records: S.remember.records.map(r => r.type), derived: S.remember.derived, scheduled: S.remember.scheduled, coach: R.forCoach(S, NOW) }; });
same('account switch: the next account sees none of it', S => { S.ownerUid = 'uid-other'; return { list: R.list(S, NOW), coach: R.forCoach(S, NOW), promises: R.openPromises(S, NOW) }; });
same('expiry: the trip ends, the trip barrier stops being used and shared', S => ({ list: R.list(S, NOW + 4 * D).map(r => r.wording), coach: R.forCoach(S, NOW + 4 * D).map(r => r.text) }));
same('promises: open, truthful status, overdue the same way', S => R.openPromises(S, NOW + 8 * D).map(p => [p.wording, p.owner, R.promiseStatus(p, NOW + 8 * D).key]));
same('notifications from remembered items (lock-screen safe)', S => { const r = R.list(S, NOW); r.forEach(x => R.schedule(S, x.id, NOW + H, NOW)); return R.dueReminders(S, NOW + 2 * H).map(x => x.body).sort(); });
same('goal reached flow and its reply', S => { const g = R.goals(S, NOW)[0]; R.goalReached(S, g.id, NOW); return [M.GOAL_REACHED, M.afterGoal(S, 'keep', NOW)]; });
same('check-in frequency change: reply and stored preference', S => { M.setCheckIn(S, 'fortnightly', NOW); return [S.contactPrefs, M.CHECKIN_NOTE]; });

// Membership is never in care, coaching, safety or memory output.
for (const [k, m] of Object.entries(MEMBERSHIPS)) {
  if (!m) continue;
  const S = history(m), out = JSON.stringify([R.withShared(careSummary(S, NOW), S, NOW), T.MODES.map(x => T.respond(x.id, "I'm overwhelmed")), followUps(S, { now: NOW, lib: LIB }), R.exportData(S, NOW), R.dueReminders(S, NOW)]);
  check(`${k}: membership name and price appear nowhere in care, Talk, follow-ups, memory or reminders`, !out.includes(m.name) && !/AED|price|membership/i.test(out));
}
// Only Profile → Membership differs.
{
  const a = M.view(history(null), NOW), b = M.view(history(MEMBERSHIPS.monthly), NOW), c = M.view(history(MEMBERSHIPS.weekly), NOW);
  check('Profile → Membership is the only place that differs', !a.available && b.available && c.available && JSON.stringify(b.rows) !== JSON.stringify(c.rows));
  check('the change wording points to the same person for every membership', [history(null), history(MEMBERSHIPS.monthly), history(MEMBERSHIPS.weekly)].every(S => /ask QK/.test(M.changeText(S))));
}
// "Just listen", overwhelmed and knee, the same across memberships and with no suggestion or sale.
for (const [k, m] of Object.entries(MEMBERSHIPS)) {
  void history(m);
  // 2 Jan 2027: "I just want to say it" is heard as possibly heavier. Just listen stays kind: no questions or suggestions, and the only offers are listening and a person.
  { const q = T.respond('listen', 'This week has been a lot and I just want to say it.'); check(`${k}: "I just want to say it" gets the gentler reply: no questions or suggestions, listening and a person`, q.safety === 'overwhelmed' && !q.questions.length && !q.suggestions.length && q.offers.join() === 'listen,person', q); }
  const l = T.respond('listen', 'I had a hard week'), o = T.respond('person', "I'm overwhelmed"), kn = T.respond('decide', 'My knee hurts');
  check(`${k}: Just listen has no suggestions; overwhelmed → listening and a person; knee → safety`, !l.suggestions.length && !l.questions.length && o.offers.join() === 'listen,person' && kn.safety === 'pain');
}

console.log(fails ? `${fails} of ${n} FAILED` : `talk-paired: all ${n} pass`); if (fails) process.exit(1);
