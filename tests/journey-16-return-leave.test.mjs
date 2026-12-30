// Journey 16 (docs/founder/2026-12-23/acceptance-journeys.md): back after a gap, goal reached, a break, cancel, leave.
// One synthetic client walked through the real modules in order; no browser, no server.
//
//   Coming back     js/motivate.js comeback, js/return-rule.js lapseLine, js/barrier.js welcomeBack, missedDays,
//                   js/mind-return.js returning, js/personal.js welcomeBack, js/reminders.js
//   Goal reached    js/goalrecord.js, js/membership.js goalPreview / afterGoal, js/barrier.js GOAL_DONE / goalChoice
//   A break         js/opportunity.js setPause / pauseOn, js/activity-gate.js, js/motivate.js outreachHold
//   Cancel          js/membership.js view / changeText: there is no billing server and no cancel path, and the app says so
//   Leave           js/owner.js (backup records, the second-account rule), js/sync.js Cloud.deleteAccount (fake server),
//                   js/usage.js memberState, js/store.js load, tools/push-checkins.mjs plan
// "Delete all my data" itself is a button handler inside js/app.js (#wipeBtn) that needs a page. Its steps are run here
// against a fake phone store and a fake notification plugin, and the first block reads js/app.js to prove the handler
// still has those steps. The real button, IndexedDB, the cache and the iPhone's notification centre need a browser or
// a phone (tests/privacy-delete-export.cjs).
// Synthetic data only. Run: NODE_PATH=… TZ=Asia/Dubai node tests/journey-16-return-leave.test.mjs (and Asia/Karachi).
import fs from 'node:fs';
import * as M from '../js/motivate.js';
import * as BR from '../js/barrier.js';
import * as RR from '../js/return-rule.js';
import * as MR from '../js/mind-return.js';
import * as GR from '../js/goalrecord.js';
import * as MEM from '../js/membership.js';
import * as OPP from '../js/opportunity.js';
import * as REM from '../js/reminders.js';
import * as LNX from '../js/localnotify.js';
import * as U from '../js/usage.js';
import * as OWN from '../js/owner.js';
import * as STORE from '../js/store.js';
import * as P from '../js/personal.js';
import { activityGate } from '../js/activity-gate.js';
import { notifyLevel } from '../js/signals.js';
import { Cloud } from '../js/sync.js';
import { plan as pushPlan } from '../tools/push-checkins.mjs';

let pass = 0, fail = 0, gaps = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; if (!c && /^GAP:/.test(n)) gaps++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got).slice(0, 500)}`}`); };
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
const L = (d, h = 9, m = 0) => new Date(2026, 11, d, h, m).getTime();        // December 2026, on her own clock
const key = t => OPP.todayKey(t);
// Words that count a silence against her or ask her to make it up.
const GUILT = /\bmissed\b|\bmissing\b|fall(en|ing)? behind|behind (on|schedule|plan|target)|you(’|')?re behind|you are behind|catch(ing)? up|make (it |them )?up|\bstreak\b|should have|let (yourself|us|me) down|\bfail(ed|ure)?\b|\blazy\b|\bguilt/i;
const says = x => JSON.stringify(x ?? '');

/* ---------- The screen's own steps, as written in js/app.js ---------- */
const APP = read('js/app.js');
ok('00a Delete all my data: stops saving, ends the push address, clears the stores, then cancels every pending notification', /\$\('#wipeBtn'\)\.onclick = async \(\) => \{[\s\S]{0,400}wiping = true; owner\.bump\(\);[\s\S]{0,300}pushGone\(\)[\s\S]{0,900}localStorage\.clear\(\); sessionStorage\.clear\(\);[\s\S]{0,400}LN\.getPending\(\)[\s\S]{0,200}LN\.cancel\(\{ notifications: p\.notifications\.map\(n => \(\{ id: n\.id \}\)\) \}\)/.test(APP));
ok('00b …and it needs the word DELETE typed first', APP.includes("if ($('#wipeConfirm').value.trim().toUpperCase() !== 'DELETE') return;"));
ok('00c no reminder is re-scheduled while the delete runs', /async function syncTrainReminders\(force = false\) \{\s*const LN = nativeLN\(\); if \(!LN\) return;\s*if \(wiping\) return;/.test(APP));
// 23 Dec 2026 (deliberate change, Codex Phase 6): this decision moved out of js/app.js into js/reminders.js
// trainSchedule, so the check now CALLS it (stricter than matching the old source text) and then confirms the screen
// still routes through it with the activity gate's answer for each day.
{
  const now = new Date(2026, 11, 14, 9, 0).getTime(); // Monday 14 December 2026, 09:00 on her own clock
  // Mon, Wed, Fri at 18:00; reminders switched on this morning, so nothing yet counts as a missed session.
  const base = on => ({ profile: { remind: on, notify: 'normal' }, prog: { remindSince: now }, plan: { days: [1, 3, 5], time: '18:00' }, sessions: [], checkins: [] });
  const when = x => new Date(x.at).toDateString();
  const all = REM.trainSchedule(base(true), { now }), held = new Date(2026, 11, 16).toDateString(); // Wednesday is held
  const withHold = REM.trainSchedule(base(true), { now, skip: d => d.toDateString() === held });
  ok('00d training reminders are scheduled only when she has them on, and never on a day the plan is held',
    all.length > 0 && REM.trainSchedule(base(false), { now }).length === 0
    && REM.trainSchedule({ ...base(true), profile: { remind: true, notify: 'off' } }, { now }).length === 0
    && REM.trainSchedule({ ...base(true), prog: {} }, { now }).length === 0
    && all.some(x => when(x) === held) && withHold.length > 0 && !withHold.some(x => when(x) === held)
    // 2026-12-25 (Pakistan and UAE fit): the app's call gained one more argument, `shift: faithShiftAt` (a reminder
    // waits out a prayer window when the member has prayer times on and the switch is on; js/reminders.js). The gate's
    // answer is still passed exactly as before; the pinned line below is the new call, not a looser match.
    && /const list = trainSchedule\(S, \{ leadMin: EXP\.leadNow\(S\), skip: gateSkip, shift: faithShiftAt \}\)/.test(APP)
    // 2026-12-28 (deliberate, stricter): a day is now skipped for everyone who may not be invited to train
    // (js/motivate.js returnHold), which contains the gate's answer. A day the gate could not answer is skipped too.
    && APP.includes('const gateSkip = d => inviteOff(d.getTime());') && /function inviteOff\(t = Date\.now\(\)\) \{ try \{ return [^\n]*motivate\.returnHold\(S, t, \{ gate: gateNow\(t\) \}\)[^\n]*catch \(e\) \{[^\n]*return true; \} \}/.test(APP),
    { all: all.map(when), withHold: withHold.map(when) });
}
ok('00e the backup file is the app state plus the records kept outside it, without the sign-in session', APP.includes('const backupData = () => ({ ...S, cloud: S.cloud ? { ...S.cloud, session: undefined } : S.cloud,') && APP.includes('otherRecords: owner.exportOutside(localStorage) })'));
ok('00f deleting the coach account calls the server, drops the push address and records her own exit', APP.includes("await cloud.deleteAccount(); dropPush(null); leaveCoachMsgs(); S.cloud = {}; S.serviceExit = { at: Date.now(), uid: gone };") && APP.includes('const gone = cloud.uid; try { await cloud.deleteAccount();')); // 29 Dec 2026, deliberate: the exit also names the deleted account, read before the sign-out
const APP_DBS = (APP.match(/const APP_DBS = \[([^\]]+)\]/)?.[1] || '').split(',').map(x => x.trim().replace(/'/g, ''));
ok('00g every personal database in the inventory is in the delete list', [...OWN.STORES['personal-db'], 'shred_cycle_keys'].every(n => APP_DBS.includes(n)), APP_DBS);

/* ---------- Given: a client with five training days, last one on 9 December ---------- */
const S = { ownerUid: 'acct-j16-a', profile: { tz, remind: true, notify: 'normal' }, plan: { days: [1, 3, 5], minutes: 45, time: '18:00' }, sessions: [],
  calm: [{ at: L(9, 21), min: 3 }], prog: { remindSince: L(1) }, measure: { milestones: { first_start: L(1) } }, food: { log: [], weights: [] } };
OPP.trackPlan(S, L(1));
for (const d of [1, 2, 4, 7, 9]) for (let i = 0; i < 3; i++) S.sessions.push({ ex: 'squat', at: L(d, 18, i * 4), kg: 60, reps: 5 });
const goal = GR.createGoal(S, { kind: 'strength', ex: 'squat', baseline: 60, target: 65, reps: 5, units: 'kg', direction: 'up', start: '2026-12-01', deadline: '2026-12-31', tz, source: 'client' }, L(1));
const HISTORY0 = JSON.stringify(S.sessions);
const trained = () => new Set(S.sessions.map(x => new Date(x.at).toDateString()));
const skip = d => activityGate(S, { now: d.getTime() }).exercise === false;                                   // js/app.js gateNow
const remindersOn = (now) => !!S.profile.remind && !!S.prog?.remindSince && notifyLevel(S) !== 'off';          // js/app.js syncTrainReminders
const scheduled = now => (remindersOn(now) ? REM.upcomingTraining(S.plan, { now, trainedToday: trained().has(new Date(now).toDateString()), misses: REM.missesInRow(S.plan, { trainedDays: trained(), since: S.prog.remindSince, now }), skip }) : []);

/* ================= 1. She opens the app on 23 December, fourteen days later ================= */
let now = L(23, 10);
const away = RR.daysAwayKey(OPP.lastActivityKey(S), now);
const back = { card: M.comeback(S, now), line: RR.lapseLine(away), ask: BR.welcomeBack(S, now), mind: MR.returning(S, now), load: P.welcomeBack(S.sessions, { now }), week: M.weekStatus(S, now) };
ok('01 fourteen days away counts as a return (the shared seven-day rule)', away === 14 && RR.isReturn(away) && RR.RETURN.gapDays === 7 && !RR.isReturn(6), away);
ok('02 Home says welcome back, with no count held against her', /^Welcome back\./.test(back.line) && !/\d/.test(back.line), back.line);
ok('03 the way-back card welcomes her and starts lighter', back.card?.level === 3 && /Welcome back whenever you are ready/.test(back.card.text) && /lighter/.test(back.card.text), back.card);
ok('04 the one question is "what fits this week?", with fewer days as a choice', back.ask?.line === 'Welcome back. What fits this week?' && back.ask.options.some(o => o.id === 'fewer') && back.ask.last === '2026-12-09', back.ask);
ok('05 Mind says there is nothing to catch up on, and what she saved is still here', back.mind?.title === 'Welcome back' && /Nothing to catch up on/.test(back.mind.body) && /still here/.test(back.mind.body), back.mind);
ok('06 no guilt wording anywhere in what she is shown on return', ![back.card, back.line, back.ask, back.load?.note, back.week?.text].some(x => GUILT.test(says(x))), [back.card, back.line, back.ask, back.load?.note, back.week?.text].filter(x => GUILT.test(says(x))));
ok('07 her silence is "unknown", never a miss: no missed day is counted and the "what got in the way" question is not asked', BR.missedDays(S, now).length === 0 && BR.unknownDays(S, now) === 6 && BR.due(S, now) === null && !OPP.range(S, OPP.keyAdd(key(now), -14), OPP.keyAdd(key(now), -1), now).some(x => x.status === 'missed'), { missed: BR.missedDays(S, now), unknown: BR.unknownDays(S, now), due: BR.due(S, now) });
ok('08 nothing is added to make up: this week is her usual 3 sessions, and her first sessions back are lighter, not heavier', back.week.target === 3 && back.load?.load < 1 && back.load.setDelta <= 0, { week: back.week, load: back.load });
ok('09 reminders did not pile up while she was away: they stopped after two unanswered ones', REM.missesInRow(S.plan, { trainedDays: trained(), since: S.prog.remindSince, now }) === REM.MISS_LIMIT && scheduled(now).length === 0, scheduled(now));
ok('10 her history is untouched by the gap and by coming back', JSON.stringify(S.sessions) === HISTORY0 && S.goalRecords.length === 1 && S.calm.length === 1);
ok('11 the welcome question is asked once for this gap, not again after she answers', (BR.welcomed(S, back.ask.last), BR.welcomeBack(S, L(23, 11)) === null));
console.log(`note the way-back card for someone with 5 or more sessions ends: "${(back.card?.text || '').split('. ').pop()}" (js/motivate.js:72). It uses the word "behind" about work already done, not about a shortfall; QK may still want other words.`);

/* ================= 2. She trains that evening and reaches the goal she set ================= */
ok('12 before the session the goal is "progressing", never "missed" or reached', GR.goalStatus(S, goal.id, { now, tz }).state === 'progressing' && GR.cardGoal(S, { now, tz }) === null && GR.setNext(S, goal.id, 'finish', now, { tz }) === null, GR.goalStatus(S, goal.id, { now, tz }).state);
S.sessions.push({ ex: 'squat', at: L(23, 18), kg: 65, reps: 5 });
now = L(23, 19);
const st = GR.goalStatus(S, goal.id, { now, tz }), wn = GR.winAndNext(S, goal.id, { now, tz });
ok('13 the goal record reads reached, from her own logged set, once', st.state === 'achieved' && st.firstAchievedAt === L(23, 18) && st.evidence.best.kg === 65 && st.evidence.selfReport === false && S.goalRecords.length === 1, st);
ok('14 Home\'s goal card is due for it, with one plain win', GR.cardGoal(S, { now, tz })?.id === goal.id && /You reached your goal: 65 kg for 5 reps/.test(wn.win), wn);
ok('15 the way-back card is gone now that she has trained', M.comeback(S, now) === null && RR.lapseLine(0) === null);
// Each choice is previewed before anything changes.
const before = JSON.stringify(S);
const previews = Object.fromEntries(['keep', 'new', 'less', 'finish'].map(c => [c, MEM.goalPreview(S, c, now, { synced: false, goalText: 'Squat 65 kg for 5' })]));
ok('16 keep, new, less and finish each have a preview, and every preview says billing is not touched', Object.values(previews).every(v => v && v.lines.length >= 3 && v.lines.at(-1) === MEM.NO_BILLING && v.confirm), Object.keys(previews).filter(c => !previews[c]));
ok('17 looking at the previews changed nothing', JSON.stringify(S) === before);
ok('18 nothing is sold at a goal, and no preview carries guilt wording', /Nothing is sold here/.test(MEM.GOAL_REACHED.note) && !Object.values(previews).some(v => GUILT.test(says(v.lines)) || /upgrade|offer|discount|price/i.test(says(v.lines))));
ok('GAP: "Take a break" is offered at a reached goal (the journey lists keep, new, less, pause and finish)', MEM.GOAL_REACHED.options.some(o => o.id === 'pause') && BR.GOAL_DONE.options.some(o => o.id === 'pause'), { me: MEM.GOAL_REACHED.options.map(o => o.id), home: BR.GOAL_DONE.options.map(o => o.id), record: GR.NEXT.map(o => o.id) });
ok('GAP: "Take a break" has a preview before anything changes', !!MEM.goalPreview(S, 'pause', now, {}), MEM.goalPreview(S, 'pause', now, {}));
{
  // The goal record does accept "pause" as her next choice (js/goalrecord.js NEXT). Followed through the same two calls
  // Home's goal card makes (js/barrier-ui.js:73), on a copy so the journey continues from the real state.
  const T = structuredClone(S), r = BR.goalChoice(T, 'pause', now, { goalId: goal.id }); GR.setNext(T, goal.id, 'pause', now, { tz });
  ok('GAP: choosing "Take a break" at a goal pauses her planned days (so nothing is due, reminded or counted)', !!OPP.pauseOn(T, key(L(24))) && M.outreachHold(T, L(24, 10)) === 'pause', { said: r.line, next: T.goalRecords[0].next, pause: T.opps?.pause ?? null, hold: M.outreachHold(T, L(24, 10)) });
}
ok('GAP: some screen can start a break of the training plan (a production call that writes a chosen pause)', fs.readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js') && f !== 'opportunity.js').some(f => /setPause\(\s*S\s*,\s*\{\s*(kind:\s*'pause'|from|until)/.test(read('js/' + f))), 'only js/membership.js:161 calls setPause, with kind "finished"');

/* ================= 3. A break, at the model: what a chosen pause does once it exists ================= */
// No screen writes one (see the GAP lines above); the record is the one js/opportunity.js defines.
S.prog.remindSince = now;                                                              // on her return she turned training reminders back on
const noBreak = scheduled(L(24, 10)).map(x => key(x.at));                              // what would be scheduled without a break
OPP.setPause(S, { kind: 'pause', until: '2026-12-30', now });
const mid = L(28, 10);                                                                 // a planned Monday inside the break
ok('20 during the break no training is due and the reason is her own pause', activityGate(S, { now: mid }).reason === 'pause' && activityGate(S, { now: mid }).exercise === false, activityGate(S, { now: mid }));
ok('21 no way-back message, no "what got in the way" question and no welcome-back question during it', M.comeback(S, mid) === null && BR.due(S, mid) === null && BR.welcomeBack(S, mid) === null && M.outreachHold(S, mid) === 'pause');
ok('22 no training reminder is scheduled for a day inside it (without the break, two would be)', noBreak.join() === '2026-12-25,2026-12-28' && scheduled(L(24, 10)).length === 0, { noBreak, withBreak: scheduled(L(24, 10)).map(x => key(x.at)) });
ok('23 optional prompts are held: the weekly check-in reminder plans nothing', M.optionalHeld(S, mid) === true && LNX.checkinPlan(L(29), { off: M.optionalHeld(S, mid) }).length === 0);
ok('24 the coach view reads "paused by agreement", not inactive', U.memberState(S, { now: mid, tz }).state === 'approved-pause', U.memberState(S, { now: mid, tz }));
ok('25 the server\'s reminder run sends a paused client no check-in reminder and no nudge', pushPlan({ profiles: [{ id: 'c1', name: 'Client One', notify: 'normal', next_checkin: '2026-12-28', last_food: '2026-12-10', care: { paused: { kind: 'pause', until: '2026-12-30' } } }], subs: [{ client_id: 'c1', endpoint: 'e1' }], plans: [], day: '2026-12-28' }).length === 0);
ok('26 the break days are never missed days, during it or after it', BR.missedDays(S, L(31, 10)).length === 0 && !OPP.range(S, '2026-12-24', '2026-12-30', L(31, 10)).some(x => ['missed', 'unknown'].includes(x.status)), OPP.range(S, '2026-12-24', '2026-12-30', L(31, 10)).map(x => [x.key, x.status]));
ok('27 history is kept through the break: every session, the goal and what it reached', S.sessions.length === 16 && GR.goalStatus(S, goal.id, { now: mid, tz }).state === 'achieved' && JSON.stringify(S.sessions.slice(0, 15)) === HISTORY0);
now = L(31, 10);                                                                       // the day after it ends
ok('28 the day after the break ends, training is open again and nothing is held', activityGate(S, { now }).reason === null && M.outreachHold(S, now) === null && OPP.pauseOn(S, key(now)) === null);
{
  const c = M.comeback(S, now);
  ok('29 coming back from the break: no guilt wording, no missed count', !GUILT.test(says(c)) && !GUILT.test(says(BR.welcomeBack(S, now))) && BR.missedDays(S, now).length === 0, c);
  if (c) console.log(`note the day after an agreed break (23 to 30 December) the way-back card reads "${c.title}: ${c.text}" (js/motivate.js:69-73 counts the break's days as days off). Not guilt wording, but it describes a chosen break as time off that "happens to everyone".`);
}

/* ================= 4. Turning reminders off ================= */
{
  S.prog.remindSince = now;
  const withOn = scheduled(now).map(x => key(x.at));
  S.profile.remind = false;
  ok('30 with training reminders switched off nothing is scheduled (switched on, the next two planned days are)', withOn.join() === '2027-01-01,2027-01-04' && scheduled(now).length === 0, { withOn, off: scheduled(now) });
  S.profile.remind = true; S.profile.notify = 'off';
  ok('31 with notifications "off" no training, check-in or Sukoon reminder is planned', scheduled(L(31, 10)).length === 0 && LNX.checkinPlan(L(31), { off: notifyLevel(S) === 'off' }).length === 0 && LNX.mindPlan({ on: true, time: '21:00' }, { now, off: notifyLevel(S) === 'off' }).length === 0 && LNX.mindPlan({ on: true, time: '21:00' }, { now }).length === 7);
  ok('32 the server sends nothing to a client whose notifications are off, a plan update included', pushPlan({ profiles: [{ id: 'c1', name: 'Client One', notify: 'off', next_checkin: '2026-12-31' }], subs: [{ client_id: 'c1', endpoint: 'e1' }], plans: [{ client_id: 'c1', note: 'n', updated_at: '2026-12-31T08:00:00Z' }], day: '2026-12-31' }).length === 0);
  S.profile.notify = 'normal';
}

/* ================= 5. Cancel: there is no billing server, and the app says so ================= */
{
  const v = MEM.view(S, now), sBefore = JSON.stringify(S);
  ok('33 Membership says truthfully that its details are not in the app', v.available === false && v.text === 'Membership details aren\'t available in the app yet. Ask QK.' && v.rows.length === 0 && MEM.entitlement(S) === null, v);
  ok('34 "cancel" is explained, not done: ask QK, the app cannot change it, nothing changes until she confirms', /cancel your membership, ask QK/.test(MEM.changeText()) && /The app can't change it yet/.test(MEM.changeText()) && /nothing changes until you confirm/.test(MEM.changeText()), MEM.changeText());
  ok('35 a membership record with no real source is ignored, never guessed into a status or a price', MEM.view({ membership: { name: 'Coaching', status: 'cancelled', price: { amount: 100, currency: 'AED' } } }, now).available === false && MEM.entitlement({ membership: { source: 'guess', name: 'x' } }) === null);
  ok('36 no module offers a cancel, pause or refund action for billing', !['cancel', 'cancelMembership', 'pauseMembership', 'refund', 'setStatus'].some(k => k in MEM) && !/cancel|refund/i.test(Object.keys(MEM).join(' ')), Object.keys(MEM));
  ok('37 reading Membership wrote nothing', JSON.stringify(S) === sBefore && !('membership' in S));
  ok('38 changing how often QK checks in is a contact preference only, and says it does not touch membership or price', (MEM.setCheckIn(S, 'monthly', now), S.contactPrefs.checkIn === 'monthly' && !('membership' in S) && /does not change your membership or its price/.test(MEM.CHECKIN_NOTE)));
}

/* ================= 6. Finish with a plan she can keep ================= */
const fin = MEM.afterGoal(S, 'finish', now, { goalText: 'Squat 65 kg for 5', goalId: goal.id });
ok('40 finishing saves a private plan summary on the phone and records her choice on the goal', fin?.choice === 'finish' && /^Your plan to keep/.test(S.goalNext.summary) && /Goal reached: Squat 65 kg for 5/.test(S.goalNext.summary) && S.goalRecords[0].next?.choice === 'finish' && S.goalRecords[0].followUp === null, S.goalNext);
ok('41 nothing is planned, reminded or asked after it', activityGate(S, { now: L(31, 12) }).reason === 'finished' && M.comeback(S, new Date(2027, 0, 20, 10).getTime()) === null && BR.welcomeBack(S, new Date(2027, 0, 20, 10).getTime()) === null && BR.due(S, new Date(2027, 0, 20, 10).getTime()) === null && scheduled(new Date(2027, 0, 4, 10).getTime()).length === 0 && M.optionalHeld(S, new Date(2027, 0, 20, 10).getTime()));
ok('42 the summary and the reply carry no guilt, and say her history stays', !GUILT.test(S.goalNext.summary) && !GUILT.test(fin.reply) && /Nothing needs making up/.test(S.goalNext.summary) && /history stays/.test(fin.reply) && /does not change, pause or cancel any membership/.test(S.goalNext.summary));
ok('43 history is kept: 16 session rows, the goal record and its audit trail', S.sessions.length === 16 && S.goalRecords.length === 1 && S.goalRecords[0].audit.some(a => a.event === 'created') && !('membership' in S));
ok('44 the coach view reads "graduated", not inactive or churned', U.memberState(S, { now: L(31, 12), tz }).state === 'graduated' && !U.CHURN_STATES.includes(U.memberState(S, { now: L(31, 12), tz }).state), U.memberState(S, { now: L(31, 12), tz }));
// Recovery (reactivation): she trains again three weeks later.
{
  const later = new Date(2027, 0, 21, 18).getTime();
  S.sessions.push({ ex: 'squat', at: later, kg: 62.5, reps: 5 });
  ok('45 coming back after "finish" keeps all her history and reads as reactivated', S.sessions.length === 17 && JSON.stringify(S.sessions.slice(0, 15)) === HISTORY0 && U.memberState(S, { now: later + 36e5, tz }).state === 'reactivated' && GR.goalStatus(S, goal.id, { now: later, tz }).firstAchievedAt === L(23, 18), U.memberState(S, { now: later + 36e5, tz }));
  const g2 = GR.createGoal(S, { kind: 'strength', ex: 'squat', baseline: 65, target: 70, reps: 5, units: 'kg', start: '2027-01-22', tz, source: 'client' }, later + 864e5);
  ok('46 a new goal she sets reopens her planned days (the old finish no longer holds them)', !!g2 && OPP.pauseOn(S, '2027-01-25') === null && activityGate(S, { now: new Date(2027, 0, 25, 10).getTime() }).reason === null);
}

/* ================= 7. Leave: export, the second-account rule, delete ================= */
// A fake phone: localStorage, and the iPhone notification plugin's pending list.
const store = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, clear: () => m.clear(), get length() { return m.size; }, key: i => [...m.keys()][i] ?? null, keys: () => [...m.keys()] }; };
const phone = store(), LN = { pending: [], async getPending() { return { notifications: this.pending.map(id => ({ id })) }; }, async cancel({ notifications }) { const gone = new Set(notifications.map(n => n.id)); this.pending = this.pending.filter(id => !gone.has(id)); } };
globalThis.localStorage = phone;
phone.setItem('shred_qk_v1', JSON.stringify(S)); phone.setItem('shred_drafts_v1', JSON.stringify({ note: 'half-written note' })); phone.setItem('shred_perflab_v1', JSON.stringify([{ at: L(5), test: 'jump', cm: 31 }])); phone.setItem('qk_voice', 'on');
LN.pending = [REM.TRAIN_ID_BASE, REM.TRAIN_ID_BASE + 2, 7101, 7150, 7210];            // training, a meal, habits, the Monday report

// Export first (js/app.js backupData).
const backup = JSON.parse(JSON.stringify({ ...S, cloud: S.cloud ? { ...S.cloud, session: undefined } : S.cloud, outside: undefined, otherRecords: OWN.exportOutside(phone) }));
ok('50 the backup file holds her sessions, her goal, her plan summary and the personal records kept outside the app state', backup.sessions.length === 17 && backup.goalRecords.length === 2 && /^Your plan to keep/.test(backup.goalNext.summary) && Object.keys(backup.otherRecords).sort().join() === 'shred_drafts_v1,shred_perflab_v1', Object.keys(backup.otherRecords || {}));
ok('51 it carries no sign-in session and no settings key from outside the inventory', !backup.cloud?.session && !('qk_voice' in backup.otherRecords));

// Refusal: while her history is on the phone a second account cannot connect.
{
  const sBefore = JSON.stringify(S), r = OWN.claim(S, 'acct-j16-b');
  ok('52 a second account is refused while her history is here, and nothing of hers changes', r === 'other' && S.ownerUid === 'acct-j16-a' && JSON.stringify(S) === sBefore, r);
  ok('53 the refusal names nobody and points to "Delete all my data"', /Delete all my data/.test(OWN.OTHER_TEXT) && !/acct-j16-a|squat|65/.test(OWN.OTHER_TEXT), OWN.OTHER_TEXT);
}

// Delete the coach account on the server (js/sync.js Cloud.deleteAccount, against a fake server).
{
  const calls = []; let sessionNow = 'unset';
  const server = { down: true };
  const cloud = new Cloud({ url: 'https://server.invalid', anonKey: 'k', session: { access_token: 't', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'acct-j16-a' } }, onSession: s => { sessionNow = s; },
    fetch: async (url, o) => { calls.push([o.method, url.replace('https://server.invalid', '')]); return server.down ? { ok: false, status: 503, text: async () => '{"message":"down"}' } : { ok: true, status: 200, text: async () => '' }; } });
  let err = null; try { await cloud.deleteAccount(); } catch (e) { err = e; }
  ok('54 recovery: when the server cannot be reached the delete fails loudly, she stays signed in and no exit is recorded', !!err && cloud.signedIn && sessionNow === 'unset' && !S.serviceExit, { err: err?.message, signedIn: cloud.signedIn });
  server.down = false; await cloud.deleteAccount(); S.cloud = {}; S.serviceExit = { at: new Date(2027, 0, 22, 10).getTime() };   // js/app.js #clDelete
  ok('55 on the retry the app asks the server to delete her account and everything stored with it, then signs out', calls.at(-1)[0] === 'POST' && calls.at(-1)[1] === '/rest/v1/rpc/delete_my_account' && !cloud.signedIn && cloud.uid === null && sessionNow === null, calls);
  ok('56 her own exit is recorded as "left the service", which is counted as leaving and nothing else', U.memberState(S, { now: new Date(2027, 0, 22, 11).getTime(), tz }).state === 'service-exit' && U.CHURN_STATES.includes('service-exit'), U.memberState(S, { now: new Date(2027, 0, 22, 11).getTime(), tz }));
  ok('57 deleting the server account leaves the phone\'s history alone (the screen says so)', S.sessions.length === 17 && /Data on this phone is not deleted/.test(APP));
  ok('58 the server\'s delete function exists in the schema and is closed to anyone not signed in', /create or replace function public\.delete_my_account\(\) returns void[\s\S]{0,200}if auth\.uid\(\) is null then raise exception 'not signed in'/.test(read('supabase/schema.sql')) && /revoke execute on function public\.delete_my_account\(\) from public, anon;/.test(read('supabase/schema.sql')));
  ok('59 with her server row gone the reminder run has nobody to send to', pushPlan({ profiles: [], subs: [], plans: [], day: '2027-01-23' }).length === 0);
}

// Delete all my data (the steps of js/app.js #wipeBtn, in its order, on the fake phone).
{
  let wiping = false; const savesAfter = [];
  const persist = () => { if (wiping) return; phone.setItem('shred_qk_v1', JSON.stringify(S)); savesAfter.push(1); };
  const typed = 'delete ';                                                              // she types the word (any case)
  ok('60 refusal: without the word DELETE nothing is removed', (('nope'.trim().toUpperCase() === 'DELETE') === false) && phone.length === 4 && LN.pending.length === 5);
  if (typed.trim().toUpperCase() === 'DELETE') {
    wiping = true;
    phone.clear();
    const p = await LN.getPending(); if (p?.notifications?.length) await LN.cancel({ notifications: p.notifications.map(n => ({ id: n.id })) });
    persist();                                                                          // a late save must not put her data back
  }
  ok('61 data gone: nothing of hers is left in the phone\'s store', phone.length === 0 && phone.getItem('shred_qk_v1') === null && OWN.exportOutside(phone) === undefined, phone.keys());
  ok('62 reminders gone: no notification is left pending, training or otherwise', LN.pending.length === 0, LN.pending);
  ok('63 a save that was already on its way does not bring the data back', savesAfter.length === 0 && phone.length === 0);
  STORE._resetForTests();
  const fresh = STORE.load();
  ok('64 the app starts again empty: no sessions, no goal, no pause, no owner, no plan summary', fresh.sessions.length === 0 && !(fresh.goalRecords || []).length && !fresh.opps?.pause && !fresh.ownerUid && !fresh.goalNext && OWN.personalKeys(fresh).length === 0 && STORE.loadProblem() === null, OWN.personalKeys(fresh));
  ok('65 nothing is shown or scheduled for the empty phone: no way-back card, no welcome question, no reminder switched on', M.comeback(fresh, L(31, 10)) === null && BR.welcomeBack(fresh, L(31, 10)) === null && MR.returning(fresh, L(31, 10)) === null && !fresh.profile?.remind && !fresh.prog?.remindSince, { remind: fresh.profile?.remind, since: fresh.prog?.remindSince });
  ok('66 after "Delete all my data" the next person can connect, and the phone becomes theirs', OWN.claim(fresh, 'acct-j16-b') === 'ok' && fresh.ownerUid === 'acct-j16-b');
  ok('67 the next person inherits no goal, pause, summary or contact preference of hers', !fresh.goalRecords?.length && !fresh.contactPrefs && !fresh.serviceExit && !fresh.goalNext && MEM.view(fresh, L(31, 10)).available === false);
  // Her own way back: the backup file she saved restores on a phone that is empty.
  const phone2 = store(), other = backup.otherRecords;
  const n = OWN.restoreOutside(phone2, { ...other, qk_lock_v1: 'x', shred_flags_v2: '{"all":true}' });
  ok('68 her backup restores her own records, and a crafted file cannot set a switch or the app lock', n === 2 && phone2.getItem('shred_drafts_v1') === other.shred_drafts_v1 && phone2.getItem('qk_lock_v1') === null && phone2.getItem('shred_flags_v2') === null, phone2.keys());
}
delete globalThis.localStorage;

console.log(`journey-16-return-leave: ${pass} passed, ${fail} failed (${gaps} marked GAP) of ${pass + fail} checks (${tz})`);
process.exit(fail ? 1 : 0);
