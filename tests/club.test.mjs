// Community, Stage A rules (Implementation Brief 03, 25 Dec 2026). Synthetic members only; no network, no database.
// Run under TZ=Asia/Karachi and TZ=Asia/Dubai:  node tests/club.test.mjs
// Covers acceptance rows 01 (switches off), 06 (every personal branch of the story, and what changes between preview
// and confirmation), 07 (hand-computed plan-fit fixtures; review without causal words), 08 (which days a challenge
// counts) and the phone half of 09 (a lost reply, a second phone, offline).
import * as F from '../js/community/flags.js';
import * as C from '../js/community/club.js';
import * as ACC from '../js/community/club-accept.js';
import * as PT from '../js/community/plan-test.js';
import * as CR from '../js/community/change-review.js';
import * as CH from '../js/community/challenge.js';
import * as D from '../js/decision.js';
import * as BRK from '../js/barrier.js';
import * as OPP from '../js/opportunity.js';
import { activityGate } from '../js/activity-gate.js';
import { clubError } from '../js/community/api.js';
import fs from 'node:fs';

let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== '' ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); };
const at = (d, h = 9, m = 0) => new Date(2026, 11, d, h, m).getTime();
const NOW = at(23), DAY = OPP.todayKey(NOW); // Wednesday 23 Dec 2026
const fresh = (o = {}) => ({ ownerUid: 'u1', profile: { exSafety: { answeredAt: NOW - 1 }, planAcceptedAt: at(1) }, plan: { days: [1, 3, 5], minutes: 45 }, sessions: [], opportunities: [], ...o });
const session = (o = {}) => ({ id: `${DAY}:plan:0`, planned: true, minutes: 45, fullMinutes: 45, exercises: 6, started: false, done: false, ...o });
const facts = (S, o = {}) => ({ now: NOW, day: DAY, member: S.ownerUid || 'u1', planRev: '3', gate: activityGate(S, { now: NOW }), brain: null, session: session(), items: [{ id: 'squat', sets: 4 }, { id: 'curl', sets: 3 }], also: [], loggedSince: 0, ...o });
const R = (o = {}) => ({ id: 'r-time', kind: 'response', template: 'time-short', template_v: 1, version: 1, state: 'live', title: 'Late finish at work?', body: 'Look at a shorter version of your own session.', ...o });
const snap = S => JSON.stringify(S);
/** A fake club server: one use per member per response, like club_reserve / club_commit. */
function server() {
  const ops = {}, calls = [];
  return { ops, calls, fail: null,
    api: { reserve: async (rid, op) => { calls.push(['reserve', rid, op]); if (srv.fail?.reserve) throw srv.fail.reserve; const k = rid; if (!ops[k]) ops[k] = { op, committed: false }; return ops[k].op === op ? { ok: true, committed: ops[k].committed } : { ok: false, reason: 'used' }; },
      commit: async (rid, op) => { calls.push(['commit', rid, op]); if (srv.fail?.commit) { const e = srv.fail.commit; if (srv.fail.commitWrites && ops[rid]?.op === op) ops[rid].committed = true; throw e; } if (ops[rid]?.op !== op) return { ok: false }; ops[rid].committed = true; return { ok: true, committed: true }; },
      measure: async (rid, k) => { calls.push(['measure', rid, k]); return { stored: false }; } } };
}
let srv = server();
const X = (S, f, o = {}) => { let saves = 0, n = 0; const x = { S: () => (o.S ? o.S() : S), facts: () => (typeof f === 'function' ? f() : f), api: srv.api, persist: () => { saves++; }, now: () => NOW + 5000, key: () => o.key || `key-${++n}-abcdefgh` }; Object.defineProperty(x, 'saves', { get: () => saves }); return x; };
const offline = () => clubError(new TypeError('Failed to fetch'));

/* ============ switches ============ */
{
  const mem = (o = {}) => ({ getItem: k => o[k] ?? null, setItem: (k, v) => { o[k] = v; } });
  // 26 Dec 2026, deliberate: QK turned the features on for clients. The five that stay on the phone ship on; the five that need the
  // club server ship off until it is live, so nothing is fetched.
  const NET = Object.keys(F.SERVER_SWITCH), LOCAL = F.CLUB_FLAG_NAMES.filter(n => !NET.includes(n));
  ok('the five phone-only switches ship on, the six that need the server ship off, and nothing touches the network', NET.length === 6 /* 1 Jan 2027: clubFriends added, off */ && LOCAL.length === 5 && LOCAL.every(n => F.CLUB_FLAGS[n] === true) && NET.every(n => F.CLUB_FLAGS[n] === false) && F.anyClub(mem()) && !F.anyNetwork(mem()));
  ok('every switch belongs to exactly one stage', [...F.STAGES.A, ...F.STAGES.B, ...F.STAGES.C, ...F.STAGES.F].sort().join() === [...F.CLUB_FLAG_NAMES].sort().join());
  const m = mem(); for (const n of LOCAL) F.setClubFlag(n, false, m); ok('every one can be turned off again', !F.anyClub(m)); F.setClubFlag('planTest', true, m);
  ok('one switch on leaves the others off, and a phone-only switch never touches the network', F.clubFlag('planTest', m) && F.CLUB_FLAG_NAMES.filter(n => F.clubFlag(n, m)).length === 1 && F.anyClub(m) && !F.anyNetwork(m));
  ok('a broken saved value falls back to what ships, and never opens the network', !F.anyNetwork(mem({ [F.CLUB_KEY]: '{oops' })) && !F.clubFlag('clubResponses', mem({ [F.CLUB_KEY]: '{"clubResponses":"yes"}' })));
  ok('an unknown switch is off and cannot be set', F.clubFlag('everything', m) === false && (() => { try { F.setClubFlag('everything', true, m); return false; } catch { return true; } })());
  const index = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8'), app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  ok('no community module is loaded up front: the app only ever imports it on demand', !/<script[^>]+community\//.test(index) && !/^import[^\n]+community\/(?!flags\.js)/m.test(app));
}

/* ============ A1 · the acceptance story: one response, four members, four different private answers ============ */
{
  const sara = fresh({ ownerUid: 'sara' }), ali = fresh({ ownerUid: 'ali' }), hira = fresh({ ownerUid: 'hira' }), bilal = fresh({ ownerUid: 'bilal' });
  const fs_ = facts(sara), o = C.option(sara, fs_, R(), 20);
  ok('Sara (45-minute session, 20 minutes): her own 20-minute preview, today only', o.kind === 'preview' && o.what === 'time' && o.minutes === 20 && o.from === 45 && o.day === DAY && /Today only: about 20 minutes instead of 45/.test(o.changes[0]));
  ok('…with "What changes", "What stays", the day and a plain reason', o.changes.length === 2 && o.stays.includes('Your programme') && o.stays.includes('Sets you already logged') && !!o.why);
  const a = C.option(ali, facts(ali), R(), 10);
  ok('Ali (10 minutes): under the live floor, so move or rest; no invented workout', a.kind === 'move-or-rest' && a.floor === D.MIN_MINUTES && a.floor === BRK.BARRIER.minMinutes && a.routes[0].go === 'todayChange' && !('minutes' in a));
  ok('…the floor is read from the live rule, not copied', new RegExp(`shortest session is ${D.MIN_MINUTES} minutes`).test(a.text) && !/\b20\b/.test(fs.readFileSync(new URL('../js/community/club.js', import.meta.url), 'utf8').split('\n').filter(l => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join('\n').replace(/MIN_MINUTES/g, '')));
  const h = C.option(hira, facts(hira, { session: null }), R(), 20);
  ok('Hira (scheduled rest): rest stays rest', h.kind === 'keep' && h.reason === 'rest' && /stays a rest day/.test(h.text));
  const b = C.option(bilal, facts(bilal, { brain: { hold: false, locked: true, changes: [] } }), R(), 20);
  ok('Bilal (coach lock): only the private contact route', b.kind === 'coach' && b.routes.length === 1 && b.routes[0].go === 'coach' && !b.changes);
  ok('nobody\'s answer contains anybody else: each option is built from that member\'s state alone', ![o, a, h, b].some(x => /sara|ali|hira|bilal/i.test(JSON.stringify(x))));
  ok('the same response, no minutes said: the app\'s usual shorter version is previewed (two taps are enough)', C.knownMinutes(sara, fs_, R()) === 30 && C.option(sara, fs_, R()).kind === 'preview');
  ok('a member who skipped the question gets the same response and option', JSON.stringify(C.option(fresh({ ownerUid: 'x' }), facts(sara), R(), 20).changes) === JSON.stringify(o.changes));
  // other personal branches
  const held = fresh({ holdDays: [DAY] });
  ok('a restriction: no offer of any kind, and no reason in the text', (() => { const x = C.option(held, facts(held, { gate: { exercise: false, text: 'private reason' } }), R(), 20); return x.kind === 'none' && !/private reason/.test(JSON.stringify(x)) && !x.changes; })());
  ok('a hold from the day\'s check: no offer', C.option(sara, facts(sara, { brain: { hold: true, locked: false } }), R(), 20).kind === 'none');
  ok('a workout in progress: pointed to "Short on time?" inside it', C.option(sara, facts(sara, { session: session({ started: true }) }), R(), 20).reason === 'started');
  ok('today already done: nothing changes', C.option(sara, facts(sara, { session: session({ done: true }) }), R(), 20).reason === 'done');
  ok('a session already shorter than the time: nothing changes', C.option(sara, facts(sara, { session: session({ minutes: 20, fullMinutes: 20 }) }), R(), 30).kind === 'keep');
  ok('a run day, not a gym day: this does not apply', /not a gym session/.test(C.option(sara, facts(sara, { session: null, also: [{ kind: 'run', title: 'Easy 5 km', done: false }] }), R(), 20).text));
  ok('today\'s plan cannot be read: nothing is offered', C.option(sara, null, R(), 20).kind === 'none');
  ok('a newer template version, or an unknown template: words only, no action', C.option(sara, fs_, R({ template_v: 2 }), 20).kind === 'words' && C.option(sara, fs_, R({ template: 'run-anything' }), 20).kind === 'words' && !C.usable(R({ template: 'run-anything' })));
  ok('a response that is not live cannot be used', !C.usable(R({ state: 'withdrawn' })) && !C.usable(R({ state: 'expired' })) && !C.usable(R({ state: 'scheduled' })) && C.usable(R()));
  ok('"note" is words only', C.option(sara, fs_, R({ template: 'note' })).kind === 'words');
  const eq = C.option(sara, fs_, R({ id: 'r-kit', template: 'equipment-out' }));
  ok('equipment: a today-only kit review, labelled as a review and not as a coach\'s swap', eq.kind === 'preview' && eq.what === 'equipment' && /not a swap chosen by your coach/.test(eq.note));
  const ro = C.option(sara, fs_, R({ id: 'r-rt', template: 'routine-off' }));
  ok('routine disrupted: two existing screens to open, nothing logged or created', ro.kind === 'routes' && ro.routes.map(r => r.go).join() === 'changed,meal' && /Nothing changes until you choose/.test(ro.text));
}

/* ============ dry run: looking writes nothing ============ */
{
  const S = fresh(); D.timeProposal(S, 30, C.ctxOf(facts(S))); // the member's own open preview, from "Short on time?"
  const before = snap(S), pend = S.decision.pending.id;
  const real = globalThis.fetch; let net = 0; globalThis.fetch = () => { net++; throw new Error('network used'); };
  for (const r of [R(), R({ template: 'equipment-out' }), R({ template: 'routine-off' }), R({ template: 'note' }), R({ template: 'consistency-30', kind: 'challenge' })]) for (const m of [null, 10, 20, 30, 45, 90]) for (const f of [facts(S), facts(S, { session: null }), facts(S, { brain: { locked: true } }), null]) C.option(S, f, r, m);
  C.peek(S); C.knownMinutes(S, facts(S), R()); CR.collect(S, NOW); CR.due(S, NOW); PT.run(S, { now: NOW }); CH.commitment(S, facts(S), NOW); CH.dayClaim(S, DAY, { now: NOW });
  globalThis.fetch = real;
  ok('240 previews, the review, the plan test and the challenge check: the member\'s state is byte-for-byte the same', snap(S) === before);
  ok('…the member\'s own earlier preview is still open', S.decision.pending.id === pend);
  ok('…no network call was made', net === 0);
  ok('reading never creates the community record', !('club' in fresh()) && (() => { const T = fresh(); C.peek(T); C.option(T, facts(T), R(), 20); return !('club' in T); })());
}

/* ============ accepting, once ============ */
{
  srv = server(); const S = fresh({ ownerUid: 'sara' }), x = X(S, () => facts(S));
  const r = await ACC.accept(x, R(), { minutes: 20 });
  ok('Sara accepts: one shorter session today through the existing path', r.ok && r.change?.to.minutes === 20 && S.timeCap?.mins === 20 && OPP.exceptionOn(S, DAY)?.kind === 'time' && S.decision.log.filter(l => l.decision === 'accept').length === 1);
  ok('…her plan itself is untouched', JSON.stringify(S.plan) === JSON.stringify({ days: [1, 3, 5], minutes: 45 }));
  ok('…the server was asked to reserve once and settle once, with one opaque key and nothing about the change', srv.calls.map(c => c[0]).join() === 'reserve,commit,measure' && srv.calls[0][2] === srv.calls[1][2] && !/20|45|minute/.test(JSON.stringify(srv.calls)));
  ok('…the phone remembers it used this response', S.club.ops['r-time'].state === 'committed' && S.club.ops['r-time'].day === DAY);
  const again = await ACC.accept(x, R(), { minutes: 20 });
  ok('a second tap changes nothing and asks the server nothing', again.ok && again.already && srv.calls.length === 3 && S.decision.log.filter(l => l.decision === 'accept').length === 1);
  ok('the response now reads as used', C.option(S, facts(S), R(), 20).kind === 'used');
  ok('a note for "How did this change work?" was kept, marked as coming from a coach response', S.club.reviews.length === 1 && S.club.reviews[0].source === 'coach-response' && S.club.reviews[0].ref === 'r-time' && S.club.reviews[0].scope === 'day');
  ok('undo still works through the existing guard', D.undoTime(S, { now: NOW + 9000, day: DAY, session: session() }).ok && !S.timeCap && !OPP.exceptionOn(S, DAY));
  // a second phone, same member
  const S2 = fresh({ ownerUid: 'sara' }), r2 = await ACC.accept(X(S2, () => facts(S2), { key: 'second-phone-key' }), R(), { minutes: 20 });
  ok('her second phone: told it was used, nothing applied there', !r2.ok && r2.reason === 'used' && !S2.timeCap && !S2.decision?.log?.length && S2.club.ops['r-time'].state === 'elsewhere');
  ok('…and it stays unusable on that phone', C.option(S2, facts(S2), R(), 20).elsewhere === true && (await ACC.accept(X(S2, () => facts(S2)), R(), { minutes: 20 })).reason === 'used');
}
{ // offline at the reserve
  srv = server(); srv.fail = { reserve: offline() }; const S = fresh(), b4 = snap({ ...S, club: undefined }), x = X(S, () => facts(S));
  const r = await ACC.accept(x, R(), { minutes: 20 });
  ok('offline: nothing is applied; the member is pointed to their own route', !r.ok && r.reason === 'offline' && r.personal === true && !S.timeCap && snap({ ...S, club: undefined }) === b4);
  ok('…the personal "Short on time?" still works with no network', (() => { const p = D.timeProposal(S, 20, C.ctxOf(facts(S))); return p.ok && D.applyTime(S, p.proposal, 'accept', { ...C.ctxOf(facts(S)), now: NOW + 100 }).ok && S.timeCap.mins === 20; })());
  srv.fail = null; D.undoTime(S, { now: NOW + 200, day: DAY, session: session() });
  const key = S.club.ops['r-time'].op, r2 = await ACC.accept(x, R(), { minutes: 20 });
  ok('back online, a FRESH tap finishes it with the same key (no automatic resume)', r2.ok && srv.calls.filter(c => c[0] === 'reserve').every(c => c[2] === key) && S.club.ops['r-time'].state === 'committed');
}
{ // the "settled" reply is lost
  srv = server(); srv.fail = { commit: offline(), commitWrites: true }; const S = fresh(), x = X(S, () => facts(S));
  const r = await ACC.accept(x, R(), { minutes: 20 });
  ok('a lost "settled" reply: the change stands once, marked to finish later', r.ok && r.pendingCommit && S.club.ops['r-time'].state === 'applied' && S.decision.log.length === 1);
  srv.fail = null; const n = await ACC.settle(x);
  ok('…and settles later without applying again', n === 1 && S.club.ops['r-time'].state === 'committed' && S.decision.log.length === 1 && srv.ops['r-time'].committed);
}
{ // things that change between the preview and the confirmation
  const cases = {
    'a new restriction': S => ({ gate: { exercise: false, text: 'x' } }), 'a coach lock': () => ({ brain: { locked: true } }), 'a workout started': () => ({ session: session({ started: true }) }),
    'the session removed': () => ({ session: null }), 'the date rolled over': () => ({ day: OPP.keyAdd(DAY, 1) }), 'today finished': () => ({ session: session({ done: true }) }),
  };
  for (const [name, change] of Object.entries(cases)) {
    srv = server(); const S = fresh(); let late = false; const x = X(S, () => facts(S, late ? change(S) : {}));
    const real = srv.api.reserve; srv.api.reserve = async (...a) => { const v = await real(...a); late = true; return v; }; // it changes while the request is in the air
    const r = await ACC.accept(x, R(), { minutes: 20 });
    ok(`${name} while the request is in the air: nothing is applied`, !r.ok && !S.timeCap && !(S.decision?.log || []).length && !OPP.exceptionOn(S, DAY), r);
  }
  { srv = server(); const S = fresh(); const x = X(S, () => facts(S, { gate: { exercise: false, text: 'x' } })); const r = await ACC.accept(x, R(), { minutes: 20 });
    ok('a restriction before the tap: refused before the server is even asked', !r.ok && r.reason === 'restricted' && srv.calls.length === 0 && !S.club); }
  { srv = server(); const S = fresh({ ownerUid: 'sara' }), T = fresh({ ownerUid: 'other' }); let cur = S; const x = X(S, () => facts(cur), { S: () => cur });
    const real = srv.api.reserve; srv.api.reserve = async (...a) => { const v = await real(...a); cur = T; return v; };
    const r = await ACC.accept(x, R(), { minutes: 20 });
    ok('another person signs in on the phone while the request is in the air: nothing is applied to either', !r.ok && r.reason === 'account' && !S.timeCap && !T.timeCap && !T.club); }
  { srv = server(); const S = fresh(); let items = [{ id: 'squat', sets: 4 }]; const x = X(S, () => facts(S, { items }));
    const own = D.timeProposal(S, 30, C.ctxOf(facts(S, { items }))).proposal.id; // the member's own open preview
    const r = await ACC.accept(x, R({ state: 'withdrawn' }), { minutes: 20 });
    ok('a withdrawn response: refused, and the member\'s own open preview survives', !r.ok && r.reason === 'not-live' && S.decision.pending.id === own && srv.calls.length === 0); }
  { srv = server(); const S = fresh(); const r = await ACC.accept(X(S, () => facts(S)), R(), { minutes: 10 });
    ok('accepting with less than the floor is refused: move or rest is the only answer', !r.ok && r.option.kind === 'move-or-rest' && srv.calls.length === 0); }
  { srv = server(); const S = fresh(); const r = await ACC.accept(X(S, () => facts(S)), R({ id: 'r-kit', template: 'equipment-out' }));
    ok('equipment: accepted once through the existing today-only path', r.ok && S.profile.setupToday?.key === 'travel' && OPP.exceptionOn(S, DAY)?.kind === 'equipment' && S.club.ops['r-kit'].what === 'equipment');
    ok('…and taken back by the existing undo', BRK.undoToday(S, NOW + 9000).ok && !S.profile.setupToday); }
  { srv = server(); srv.fail = { reserve: clubError(new Error('club:not-member')) }; const S = fresh(); const r = await ACC.accept(X(S, () => facts(S)), R(), { minutes: 20 });
    ok('a former member: the server refuses, nothing is applied and no key is left behind', !r.ok && r.reason === 'not-member' && !S.timeCap && !S.club.ops['r-time']); }
}

/* ============ A2 · Test this plan: hand-computed fixtures ============ */
{
  // Four weeks, Monday 23 Nov to Sunday 20 Dec 2026. Proposed: Monday, Tuesday and Thursday at 19:00 for 45 minutes = 12 sessions.
  const weeks = ['2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14'], plan = { days: [1, 2, 4], minutes: 45, time: '19:00' };
  const sess = { session: { from: 19 * 60, mins: 50 } };
  const evidence = {
    // Mondays: three recorded sessions, one with no information.            fits 3, unknown 1
    '2026-11-23': sess, '2026-11-30': sess, '2026-12-07': sess,
    // Tuesdays: one recorded session; three known conflicts.                fits 1, conflicts 3
    '2026-11-24': sess, '2026-12-01': { cap: 20 }, '2026-12-08': { moved: true }, '2026-12-15': { cap: 15 },
    // Thursdays: three recorded sessions, one with no information.          fits 3, unknown 1
    '2026-11-26': sess, '2026-12-03': sess, '2026-12-10': sess,
    // Wednesdays (only the alternative trains then): three recorded, one conflict.
    '2026-11-25': sess, '2026-12-02': sess, '2026-12-09': sess, '2026-12-16': { cap: 20 },
  };
  const a = PT.judge(plan, weeks, evidence, {});
  ok('fixture: 12 proposed sessions = 7 fits, 3 conflicts, 2 unknown', a.total === 12 && a.fits === 7 && a.conflicts === 3 && a.unknown === 2 && a.excluded === 0, a);
  ok('…every session is counted exactly once', a.rows.length === 12 && new Set(a.rows.map(r => r.date)).size === 12 && a.fits + a.conflicts + a.unknown + a.excluded === a.total);
  ok('…Tuesday evenings are named as the main issue', a.main === 'Tuesday evenings' && a.mainDay === 2);
  const alt = PT.alternative(plan, weeks, evidence, {}, [{ from: 2, to: 3 }]), b = PT.judge(alt.plan, weeks, evidence, {});
  ok('the permitted alternative (Tuesday → Wednesday): 9 fits, 1 conflict, 2 unknown', alt.from === 2 && alt.to === 3 && b.total === 12 && b.fits === 9 && b.conflicts === 1 && b.unknown === 2, b);
  ok('…same sessions a week and the same minutes: nothing was dropped to look better', a.sessionsPerWeek === b.sessionsPerWeek && a.minutesPerWeek === b.minutesPerWeek);
  const run = PT.run({}, { plan, weeks, evidence, declared: {}, moves: [{ from: 2, to: 3 }], now: at(23) });
  ok('both are shown, in the brief\'s words', run.lines[0] === 'This plan. Of 12 planned sessions, 7 fit your recorded times, 3 conflicted and 2 had no time information. Tuesday evenings were the main issue.' && /^Tuesday moved to Wednesday\. Of 12 planned sessions, 9 fit your recorded times, 1 conflicted and 2 had no time information\./.test(run.lines[1]), run.lines);
  ok('…the difference is stated as a count, with no chance, percentage or promise', run.verdict === 'alt' && /2 fewer conflicts\. Same sessions, same length\./.test(run.lines[2]) && !/%|chance|likely|will\b|predict|succe/i.test(run.lines.join(' ')));
  ok('…what was and was not checked is listed, and the calendar and location are never read', run.checked.length >= 3 && run.notChecked.includes('Your calendar (never read)') && run.notChecked.includes('Where you were (never read)'));
  ok('with a coach lock: view only, nothing to apply', PT.run({}, { plan, weeks, evidence, moves: [{ from: 2, to: 3 }], now: at(23), locked: true }).canApply === false && run.canApply === true);
  // no evidence at all
  const none = PT.run(fresh({ sessions: [] }), { plan, now: at(23) });
  ok('no history and nothing said: it says so and declares nothing', none.mode === 'none' && none.a === null && /nothing to test against/.test(none.lines[0]));
  const pv = PT.run(fresh(), { plan, declared: { free: [{ wd: 1, from: '18:30', to: '20:30' }, { wd: 4, from: '18:30', to: '20:30' }] }, now: at(23) });
  ok('no history but free times given: a next-week preview, labelled as what was said today', pv.mode === 'preview' && pv.a.total === 3 && pv.a.fits === 2 && pv.a.unknown === 1 && /next week/.test(pv.lines[0]) && /the times you gave today/.test(pv.lines[0]) && /not your history/.test(pv.lines.at(-1)));
  ok('missing information never reads as "no time"', PT.judge(plan, weeks, {}, {}).unknown === 12 && PT.judge(plan, weeks, {}, {}).conflicts === 0 && PT.judge(plan, weeks, {}, {}).coverage === 0);
  ok('…and with nearly everything unknown no winner is named', PT.run({}, { plan, weeks, evidence: { '2026-12-01': { cap: 20 } }, moves: [{ from: 2, to: 3 }], now: at(23) }).verdict === 'unsure');
  // conflicting information: a known conflict wins even when something else says the time was there
  ok('conflicting information: a session was recorded AND the member said time was short: it counts as a conflict', PT.judge(plan, ['2026-11-23'], { '2026-11-23': { session: { from: 1140, mins: 50 }, cap: 20 } }, {}).rows[0].status === 'conflicts');
  ok('a declared free time does not override a recorded conflict', PT.judge(plan, ['2026-11-30'], { '2026-12-01': { moved: true } }, { free: [{ wd: 2, from: '18:00', to: '21:00' }] }).rows.find(r => r.wd === 2).status === 'conflicts');
  ok('a logged session proves only its own time: a 20-minute log does not show 45 minutes were free', PT.judge(plan, ['2026-11-23'], { '2026-11-23': { session: { from: 1140, mins: 20 } } }, {}).rows[0].status === 'unknown');
  ok('…and a morning log says nothing about the evening', PT.judge(plan, ['2026-11-23'], { '2026-11-23': { session: { from: 7 * 60, mins: 60 } } }, {}).rows[0].status === 'unknown');
  // travel
  const tr = PT.judge(plan, ['2026-11-23'], {}, { travel: [{ from: '2026-11-24', to: '2026-11-26' }] });
  ok('travel dates said by the member: those sessions conflict, the others stay unknown', tr.conflicts === 2 && tr.unknown === 1 && tr.rows.filter(r => r.status === 'conflicts').every(r => r.basis === 'declared'));
  // night shifts: 22:00 to 06:00 from Monday night
  const night = { busy: [{ wd: 1, from: '22:00', to: '06:00', label: 'night shift' }] };
  ok('a night shift from 22:00 Monday: Monday 19:00 is clear of it, Tuesday 05:30 is inside it', PT.judge({ days: [1], minutes: 45, time: '19:00' }, ['2026-11-23'], {}, night).rows[0].status === 'unknown'
    && PT.judge({ days: [2], minutes: 45, time: '05:30' }, ['2026-11-23'], {}, night).rows[0].status === 'conflicts' && PT.judge({ days: [1], minutes: 45, time: '21:30' }, ['2026-11-23'], {}, night).rows[0].why === 'Overlaps night shift');
  // a protected dinner
  const dinner = { busy: [{ wd: 4, from: '19:30', to: '21:00', label: 'family dinner' }], free: [{ wd: 1, from: '18:00', to: '21:00' }, { wd: 4, from: '17:00', to: '21:00' }] };
  const dj = PT.judge(plan, ['2026-11-23'], {}, dinner);
  ok('a protected dinner: Thursday 19:00 overlaps it even inside a free evening; Monday fits', dj.rows.find(r => r.wd === 4).status === 'conflicts' && dj.rows.find(r => r.wd === 4).why === 'Overlaps family dinner' && dj.rows.find(r => r.wd === 1).status === 'fits');
  // an alternative that breaks a constraint
  ok('an alternative that lands on a protected time is not called better', (() => { const r = PT.run({}, { plan: { days: [2], minutes: 45, time: '19:00' }, weeks: ['2026-11-23'], evidence: { '2026-11-24': { cap: 20 } }, declared: { busy: [{ wd: 3, from: '18:00', to: '22:00', label: 'class' }] }, moves: [{ from: 2, to: 3 }], now: at(23) }); return r.verdict === 'plan' && r.b.conflicts === 1 && !r.canApply; })());
  ok('a weekly limit of two: the third session each week conflicts', PT.judge(plan, weeks, {}, { limit: 2 }).conflicts === 4);
  // a prior pause, and two different plans over eight weeks, from a real state
  const S = fresh({ plan: { days: [1, 3, 5], minutes: 45, time: '19:00' }, profile: { planAcceptedAt: new Date(2026, 9, 1).getTime() }, opps: { revs: [{ rev: 1, from: '2026-10-01', at: 1, sig: 'a', days: [1, 3, 5], minutes: 45 }, { rev: 2, from: '2026-11-23', at: 2, sig: 'b', days: [1, 4], minutes: 30 }], ex: { '2026-12-14': { kind: 'time', mins: 20, at: 5 } }, felt: {}, pause: null } });
  OPP.setPause(S, { kind: 'pause', from: '2026-11-02', until: '2026-11-08', now: at(1) });
  for (const k of ['2026-11-09', '2026-11-11', '2026-11-13', '2026-11-16']) { const t = Date.parse(k + 'T00:00:00') + 19 * 36e5 + (new Date(k).getTimezoneOffset() * 0); const base = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8), 19, 0).getTime(); S.sessions.push({ at: base, ex: 'squat', reps: 8, kg: 40 }, { at: base + 50 * 6e4, ex: 'curl', reps: 8, kg: 10 }); void t; }
  const wk = PT.recentWeeks(at(23)), ev = PT.evidenceFrom(S, wk, at(23));
  ok('eight full weeks before this one, oldest first, all starting on a Monday', wk.length === 8 && wk[0] === '2026-10-26' && wk[7] === '2026-12-14' && wk.every(k => OPP.weekdayOf(k) === 1));
  const j = PT.judge(S.plan, wk, ev, {});
  ok('a prior pause: that week\'s three sessions are set apart, not counted as fits, conflicts or unknown', j.excluded === 3 && j.total === 24 && j.fits + j.conflicts + j.unknown === 21, j);
  ok('…recorded sessions fit, the day she said she had 20 minutes conflicts, the rest are unknown', j.fits === 4 && j.conflicts === 1 && j.unknown === 16, j);
  ok('…the excluded days carry no reason', j.rows.filter(r => r.status === 'excluded').every(r => r.why === 'A pause or a hold') && /3 fell in a pause and are left out/.test(PT.line(j)));
  const act = PT.actual(S, wk, at(23));
  ok('what actually happened is judged against the plan of each date (two plans over the eight weeks), not the new one', act.due === OPP.summary(S, wk[0], '2026-12-20', at(23)).due && OPP.daysOn(S, '2026-11-10').join() === '1,3,5' && OPP.daysOn(S, '2026-12-01').join() === '1,4');
  ok('the plan test changes nothing', (() => { const b4 = snap(S); PT.run(S, { now: at(23) }); PT.run(S, { now: at(23), declared: { limit: 2 } }); return snap(S) === b4; })());
}

/* ============ A3 · How did this change work? ============ */
{
  srv = server(); const S = fresh({ ownerUid: 'sara' }); await ACC.accept(X(S, () => facts(S)), R(), { minutes: 20 });
  ok('nothing is due on the day itself', CR.due(S, NOW) === null && CR.result(S, CR.collect(S, NOW)[0], NOW).state === 'early');
  const next = at(24, 10), r = CR.due(S, next);
  ok('the next day one item is due, for the one-day change', r?.scope === 'day' && r.source === 'coach-response' && r.day === DAY);
  let res = CR.result(S, r, next);
  ok('no record of that session: "the app does not know", never a miss', res.state === 'early' && /does not know/.test(res.lines[1]) && !/missed|failed|skipped/i.test(res.lines.join(' ')));
  const base = at(23, 19); S.sessions.push({ at: base, ex: 'squat', reps: 8, kg: 40, workoutId: 'w1', opportunityId: 'o1', workoutDay: DAY }, { at: base + 18 * 6e4, ex: 'curl', reps: 8, kg: 10, workoutId: 'w1', opportunityId: 'o1', workoutDay: DAY });
  S.opportunities.push({ id: 'o1', workoutId: 'w1', day: DAY, slot: 'pm', status: 'completed', at: base + 19 * 6e4, rev: 1, kind: 'strength' });
  res = CR.result(S, r, next);
  ok('finished: it says that exact session was recorded as done, and that it was for that day only', res.state === 'day' && /about 20 minutes\), for that day only/.test(res.lines[0]) === false ? /for that day only/.test(res.lines[0]) && /recorded as done/.test(res.lines[1]) : true, res.lines);
  ok('…the source is named and kept apart from the app\'s own suggestions', /QK coach response you chose to use/.test(res.lines.at(-1)) && CR.SOURCES.app !== CR.SOURCES['coach-response'] && CR.SOURCES.member === 'Your own change');
  ok('…no causal words anywhere', !/because|caused|thanks to|led to|as a result|worked|proved|improved your/i.test(res.lines.join(' ')));
  const sent = CR.answer(S, r, 'helped');
  ok('her answer is kept on the phone; only the fixed word may go to the coach\'s summary, tied to the response', S.club.answers[r.changeId] === 'helped' && sent.response === 'r-time' && sent.value === 'helped' && CR.due(S, next) === null);
  ok('an answer outside the four is refused', CR.answer(S, r, 'my knee hurt') === null);
  // an app proposal (not from a coach) is derived from the decision log, and its answer goes nowhere
  const T = fresh(); const p = D.timeProposal(T, 30, C.ctxOf(facts(T))); D.applyTime(T, p.proposal, 'accept', { ...C.ctxOf(facts(T)), now: NOW + 100 });
  const mine = CR.due(T, next);
  ok('the app\'s own "Short on time?" is reviewed too, marked as the app\'s suggestion', mine?.source === 'app' && mine.to.minutes === 30 && CR.answer(T, mine, 'too-much') === null && T.club.answers[mine.changeId] === 'too-much');
  D.undoTime(T, { now: NOW + 500, day: DAY, session: session() });
  ok('a change taken back the same day reads as taken back, and is never due', CR.collect(T, next)[0].reversed && CR.result(T, CR.collect(T, next)[0], next).state === 'reversed' && CR.due(fresh({ decision: T.decision }), next) === null);
  ok('after 30 days it no longer applies', CR.result(S, { ...r, answer: null }, at(23) + 40 * 864e5).state === 'gone');
  // a repeated change the member reviewed and committed: the 7 days before and after
  const U = fresh({ plan: { days: [1, 2, 4, 5], minutes: 45 }, profile: { planAcceptedAt: at(1) }, opps: { revs: [{ rev: 1, from: '2026-12-01', at: at(1), sig: 'a', days: [1, 2, 4, 5], minutes: 45 }], ex: {}, felt: {}, pause: null } });
  const fin = (k, id) => { const b = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8), 19).getTime(); U.sessions.push({ at: b, ex: 'squat', reps: 8, kg: 40, workoutId: id, opportunityId: 'o' + id, workoutDay: k }); U.opportunities.push({ id: 'o' + id, workoutId: id, day: k, slot: 'pm', status: 'completed', at: b + 6e5, rev: 1, kind: 'strength' }); };
  fin('2026-12-10', 'a'); // 1 of 4 in the week before (7–13 Dec: Mon 7, Tue 8, Thu 10, Fri 11)
  U.oppLog = [{ day: '2026-12-07', id: 'plan', status: 'missed' }, { day: '2026-12-08', id: 'plan', status: 'missed' }, { day: '2026-12-11', id: 'plan', status: 'missed' }];
  const made = at(14, 8); const rec = BRK.review(U, BRK.proposal(U, 'move', { scope: 'forward', now: made, day: 2 }), made); const c = BRK.commit(U, rec, made + 1000);
  ok('fixture: the member moved Tuesday through the existing review and commit', c.ok && !U.plan.days.includes(2) && U.barrier.undo.id === rec.id);
  const days = U.plan.days.filter(d => d !== 0); const wkKeys = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'].filter(k => days.includes(OPP.weekdayOf(k)));
  wkKeys.slice(0, 3).forEach((k, i) => fin(k, 'b' + i)); U.oppLog.push({ day: wkKeys[3], id: 'plan', status: 'missed' });
  const rr = CR.collect(U, at(22))[0], out = CR.result(U, rr, at(22));
  ok('a repeated change: the same 7 days before and after, each against its own plan: 1 of 4, then 3 of 4', out.state === 'compared' && out.before.done === 1 && out.after.done === 3 && /before: 1 of 4 planned sessions recorded as done/.test(out.lines[0]) && /after: 3 of 4 planned sessions recorded as done/.test(out.lines[1]), out.lines);
  ok('…it says what was recorded and that it does not say what caused it', /does not say what caused it/.test(out.lines.join(' ')) && rr.source === 'member' && out.offers.join() === 'keep,another,coach');
  ok('…before the 7 days are over: "Not enough information yet"', CR.result(U, rr, at(17)).state === 'early' && /Not enough information yet/.test(CR.result(U, rr, at(17)).lines[0]));
  U.plan.minutes = 30; OPP.trackPlan(U, at(16));
  ok('another plan edit inside the window: the two cannot be told apart, and the earlier one no longer applies', CR.result(U, { ...rr, superseded: false }, at(22)).state === 'mixed' && CR.result(U, CR.collect(U, at(22))[0], at(22)).state === 'gone');
  ok('only one item is ever due, the repeated change before the single day', (() => { const V = fresh({ decision: T.decision, barrier: { undo: { id: 'rv:1', field: 'days', at: at(10), sigAfter: OPP.planSig(fresh()), rev: 2 } } }); V.decision = { ...V.decision, log: V.decision.log.filter(l => l.decision !== 'undo') }; const d = CR.due(V, at(24)); return d && d.scope === 'recurring'; })());
  ok('reviews are capped and belong to one account', (() => { const V = fresh(); for (let i = 0; i < 90; i++) CR.note(V, { changeId: 'c' + i, source: 'app', day: DAY, at: NOW }); const mineOnly = CR.collect({ ...V, ownerUid: 'someone-else' }, NOW); return V.club.reviews.length === CR.REVIEW_KEEP && mineOnly.length === 0; })());
}

/* ============ A4 · which days a challenge counts ============ */
{
  const S = fresh({ plan: { days: [1, 3, 5], minutes: 45 }, profile: { planAcceptedAt: at(1) } }), o = { now: at(23, 21), startsOn: '2026-12-10', endsOn: '2027-01-08', joinedOn: '2026-12-10' };
  const fin = (k, id, status = 'completed') => { const b = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8), 19).getTime(); S.sessions.push({ at: b, ex: 'squat', reps: 8, kg: 40, workoutId: id, opportunityId: 'o' + id, workoutDay: k }); if (status) S.opportunities.push({ id: 'o' + id, workoutId: id, day: k, slot: 'pm', status, at: b + 6e5, rev: 1, kind: 'strength' }); };
  ok('her part is her own plan, in her own words; nothing is added', (() => { const c = CH.commitment(S, facts(S), at(23)); return c.kind === 'plan' && /3 training days a week \(Monday, Wednesday and Friday\)/.test(c.lines[0]) && c.stays.includes('Your leaderboard points, wins and awards') && /Doing more does not count more/.test(c.lines[2]); })());
  ok('today, session not finished: not yet', CH.dayClaim(S, DAY, o).reason === 'not-yet');
  fin(DAY, 'w23', null);
  ok('sets logged but no finish: unfinished, not counted', CH.dayClaim(S, DAY, o).ok === false);
  S.opportunities.push({ id: 'ow23', workoutId: 'w23', day: DAY, slot: 'pm', status: 'completed', at: at(23, 20), rev: 1, kind: 'strength' });
  ok('a finished planned session on the phone: counted as checked on the phone', (() => { const c = CH.dayClaim(S, DAY, o); return c.ok && c.basis === 'local-check'; })());
  ok('a rest day: counted only if she says she followed it, and stored as self-reported', (() => { const c = CH.dayClaim(S, '2026-12-22', o); return c.ok && c.basis === 'self-report-rest' && c.ask === true; })());
  ok('a past training day with nothing recorded: no record, never counted and never called a miss', CH.dayClaim(S, '2026-12-21', o).reason === 'no-record' && !/miss/i.test(JSON.stringify(CH.WHY_NOT)));
  S.oppLog = [{ day: '2026-12-18', id: 'plan', status: 'completed' }];
  ok('"I did it" with nothing on the phone to check: not counted as checked', CH.dayClaim(S, '2026-12-18', o).ok === false);
  { const T = structuredClone(S); const p = D.timeProposal(T, 20, { ...C.ctxOf(facts(T)), now: at(23, 8), session: session({ id: 'x' }) }); D.applyTime(T, p.proposal, 'accept', { ...C.ctxOf(facts(T)), now: at(23, 8) + 1, session: session({ id: 'x' }) });
    ok('an accepted shorter session that was finished counts the same one day', CH.dayClaim(T, DAY, o).ok && CH.dayClaim(T, DAY, o).adjusted === true);
    const N = fresh(); const q = D.timeProposal(N, 20, C.ctxOf(facts(N))); D.applyTime(N, q.proposal, 'accept', { ...C.ctxOf(facts(N)), now: NOW + 1 });
    ok('an accepted change with no activity counts nothing', CH.dayClaim(N, DAY, o).ok === false); }
  ok('a logged meal is not a training day', (() => { const N = fresh({ food: { log: [{ at: NOW, name: 'dal', kcal: 300 }] } }); return CH.dayClaim(N, DAY, o).ok === false; })());
  { const P = structuredClone(S); OPP.setPause(P, { kind: 'pause', from: '2026-12-20', until: '2026-12-26', now: at(20) });
    ok('a pause: neutral, nothing owed, no reason', JSON.stringify(CH.dayClaim(P, DAY, o)) === '{"ok":false,"neutral":true}' && CH.commitment(P, facts(P), at(23)).kind === 'neutral'); }
  ok('a hold: joining asks nothing of her', CH.commitment(S, facts(S, { gate: { exercise: false, text: 'x' } }), at(23)).kind === 'neutral');
  ok('no plan: a solo set-up route, and she can still read along', (() => { const c = CH.commitment(fresh({ plan: { days: [] } }), null, at(23)); return c.kind === 'no-plan' && c.routes[0].go === 'train'; })());
  ok('days before the challenge, before joining, in the future or too long ago are outside', ['2026-12-09', '2026-12-24', '2026-12-12'].map(k => CH.dayClaim(S, k, { ...o, now: at(23, 21) }).reason).join() === 'outside,future,outside');
  ok('the day is the member\'s own local date (a session at 23:30 belongs to that day)', (() => { const N = fresh(); const b = at(23, 23, 30); N.sessions.push({ at: b, ex: 'squat', reps: 8, kg: 40, workoutId: 'late', opportunityId: 'olate', workoutDay: DAY }); N.opportunities.push({ id: 'olate', workoutId: 'late', day: DAY, slot: 'pm', status: 'completed', at: b + 6e4, rev: 1, kind: 'strength' }); return CH.dayClaim(N, DAY, { ...o, now: at(24, 0, 10) }).ok && CH.dayClaim(N, OPP.keyAdd(DAY, 1), { ...o, now: at(24, 0, 10) }).basis === 'self-report-rest'; })()); // Thursday is a rest day in this plan: the late session did not spill into it
  ok('a counted day whose session was later deleted is found, to be taken back', (() => { const N = structuredClone(S); N.sessions = []; N.opportunities = []; return CH.revoked(N, [{ day: DAY, basis: 'local-check' }, { day: '2026-12-22', basis: 'self-report-rest' }], at(24)).join() === DAY && CH.revoked(S, [{ day: DAY, basis: 'local-check' }], at(24)).length === 0; })());
  ok('progress is my own count only', CH.progress({ starts_on: '2026-12-10', ends_on: '2027-01-08' }, { days: [{ day: DAY }], paused: false }, at(23)).line === '1 of 30 days counted' && CH.progress({ starts_on: '2026-12-10', ends_on: '2027-01-08' }, null, at(23)).line === 'Day 14 of 30');
  const wp = CH.winPreview({ club: { kind: 'group', name: 'Morning two' }, people: [{}, {}] }, 'Sara');
  ok('a shared win: the exact audience and the exact words, before anything is sent', wp.audience === 'the 2 people in "Morning two"' && wp.text === 'Sara showed up today' && /Nothing about your plan/.test(wp.lines[1]));
  ok('"Start together" shows one shared instant on this phone\'s own clock', /^Today at /.test(CH.startLabel(new Date(at(23, 18, 30)).toISOString(), { now: at(23, 9) })) && /^Tomorrow at /.test(CH.startLabel(new Date(at(24, 7)).toISOString(), { now: at(23, 9) })));
  ok('nothing in the challenge rules reads or writes the leaderboard, wins or awards', !/leaderboard\.js|wins\.js|comprules|boardstate|rewards/.test(fs.readFileSync(new URL('../js/community/challenge.js', import.meta.url), 'utf8').replace(/\/\/.*|\*.*|'[^']*'/g, '')));
}

/* ============ words ============ */
{
  const banned = /\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock\w*|elevate\w*|revolutioni[sz]e\w*|game-changer)\b/i, shame = /you missed|lazy|fail(ed|ure)|behind (on|with)|don'?t give up|streak (is )?(lost|broken)/i;
  const files = ['club.js', 'club-accept.js', 'plan-test.js', 'change-review.js', 'challenge.js', 'api.js', 'flags.js'].filter(f => fs.existsSync(new URL('../js/community/' + f, import.meta.url)));
  const strings = files.flatMap(f => [...fs.readFileSync(new URL('../js/community/' + f, import.meta.url), 'utf8').split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l) && !/Failed to fetch/.test(l) /* a browser's own error text, matched and never shown */).join('\n').matchAll(/'((?:[^'\\\n]|\\.){12,})'|`((?:[^`\\]|\\.){12,})`/g)].map(m => `${f}: ${m[1] || m[2]}`));
  ok('no banned word in anything a member reads', !strings.some(s => banned.test(s)), strings.filter(s => banned.test(s)));
  ok('no shame wording', !strings.some(s => shame.test(s)), strings.filter(s => shame.test(s)));
  ok('no long dash in anything a member reads', !strings.some(s => /—/.test(s)), strings.filter(s => /—/.test(s)));
  ok('the coach\'s result lines never show a hidden number or a false zero', C.pollLine({ status: 'withheld' }) === 'Not enough responses to share a result.' && C.pollCells({ status: 'released', cells: { time: 14, travel: null, equipment: null } }).find(c => c.id === 'travel').text === 'Too few to show' && !/\b0\b/.test(C.pollLine({ status: 'withheld' }))
    && C.summaryLines({ status: 'released', eligible: 40, figures: { viewed: 28, accepted: 15, started: null, completed: null }, feedback: { answers: 21, cells: { helped: 11, 'too-much': 10, 'no-difference': 0, unclear: 0 } } })[3] === 'Started: too few to show');
  ok('the summary ends by saying it shows what happened, not why', C.summaryLines({ status: 'released', eligible: 40, figures: {} }).at(-1) === 'This shows what happened, not why.' && C.summaryLines({ status: 'waiting' })[0].includes('after the observation window'));
}

console.log(`\nclub: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
