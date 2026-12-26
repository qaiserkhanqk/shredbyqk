// Community, Stage A: a seeded run of many made-up member sequences against the real rule files
// (Implementation Brief 03 §12). No network, no database, no real person. Prints one summary; writes no file.
//
//   node tools/club-sequences.mjs                 100,000 sequences, seed 20261225
//   node tools/club-sequences.mjs 5000 7          5,000 sequences, seed 7
//
// Each sequence is one made-up member with one or two phones, one coach response and a random run of taps:
// look at the option, keep the plan, accept (on either phone), lose the connection, lose the server's reply,
// have the day change under them (session finished, coach lock, restriction), and open Community again.
// After every tap these must hold, or the run stops with the seed and the sequence that broke them:
//   1 looking at an option writes nothing;
//   2 a response is applied at most once per member, across both phones;
//   3 an accepted change is today's session only, at the minutes shown, never under the live floor; the weekly plan
//     is untouched;
//   4 nothing is ever applied on a rest day, a finished or started session, a coach-set session or a restricted day;
//   5 "Keep my plan" writes nothing and reserves nothing;
//   6 offline changes nothing and the later retry uses the same key (the server sees one use);
//   7 once the connection is back and Community is opened, no use is left unsettled (unless that reply is lost too);
//   8 a challenge day is never counted for an unfinished session, and a rest claim only on a rest day.
//     (The counted, finished-session case is checked in tests/club.test.mjs and tests/club-ui.cjs, not here.)
import * as C from '../js/community/club.js';
import * as ACC from '../js/community/club-accept.js';
import * as CH from '../js/community/challenge.js';
import * as D from '../js/decision.js';
import * as OPP from '../js/opportunity.js';
import { clubError } from '../js/community/api.js';

const N = +process.argv[2] || 100000, SEED = +process.argv[3] || 20261225;
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const NOW = new Date(2026, 11, 23, 9, 0).getTime(), DAY = OPP.todayKey(NOW), WD = new Date(NOW).getDay();
const R = { id: 'r1', kind: 'response', template: 'time-short', template_v: 1, version: 1, state: 'live', title: 't', body: 'b' };
const tally = {}, bump = k => { tally[k] = (tally[k] || 0) + 1; };
let steps = 0;

function server() {
  const s = { ops: {}, down: false, dropCommit: false, reserves: new Set(),
    api: {
      reserve: async (rid, op) => { if (s.down) throw clubError(new TypeError('Failed to fetch')); s.reserves.add(op); if (!s.ops[rid]) s.ops[rid] = { op, committed: false }; return s.ops[rid].op === op ? { ok: true, committed: s.ops[rid].committed } : { ok: false, reason: 'used' }; },
      commit: async (rid, op) => { if (s.down) throw clubError(new TypeError('Failed to fetch')); if (s.ops[rid]?.op !== op) return { ok: false }; s.ops[rid].committed = true; if (s.dropCommit) { s.dropCommit = false; throw clubError(new TypeError('Failed to fetch')); } return { ok: true, committed: true }; },
      measure: async () => ({ stored: false }) } };
  return s;
}
const fail = (i, seq, why, extra) => { console.error(`BROKEN: ${why}\nseed ${SEED}, sequence ${i}\n${JSON.stringify(seq)}\n${extra ? JSON.stringify(extra).slice(0, 1500) : ''}`); process.exit(1); };

for (let i = 0; i < N; i++) {
  const r = rng(SEED + i * 7919), pick = a => a[Math.floor(r() * a.length)];
  const full = pick([20, 25, 30, 40, 45, 60, 75, 90]), restDay = r() < 0.15;
  const days = restDay ? [(WD + 1) % 7, (WD + 3) % 7] : [WD, (WD + 2) % 7, (WD + 4) % 7];
  const world = { started: false, done: false, locked: r() < 0.08, restricted: r() < 0.06 };
  const mk = () => ({ ownerUid: 'm', profile: { exSafety: { answeredAt: NOW - 1 }, planAcceptedAt: NOW - 864e6 }, plan: { days: [...days], minutes: full }, sessions: [], opportunities: [] });
  const phones = r() < 0.4 ? [mk(), mk()] : [mk()], srv = server(); let keyN = 0, clock = NOW;
  const facts = () => ({ now: clock, day: DAY, member: 'm', planRev: '1', gate: world.restricted ? { exercise: false, text: 'Training is off today.' } : { exercise: true }, brain: world.locked ? { locked: true } : null,
    session: restDay ? null : { id: `${DAY}:plan:0`, planned: true, minutes: full, fullMinutes: full, exercises: 6, started: world.started, done: world.done }, items: [{ id: 'squat', sets: 4 }, { id: 'curl', sets: 3 }], also: [], loggedSince: 0 });
  const X = S => ({ S, facts, api: srv.api, persist: () => {}, now: () => ++clock, key: () => `key-${i}-${++keyN}-abcdefgh` });
  const applied = () => phones.reduce((n, S) => n + ((S.decision?.log || []).filter(l => l.decision === 'accept').length), 0);
  const plan0 = JSON.stringify(phones[0].plan), seq = [];
  const len = 3 + Math.floor(r() * 8);
  for (let k = 0; k < len; k++) {
    const S = pick(phones), act = pick(['look', 'look', 'keep', 'accept', 'accept', 'accept', 'down', 'up', 'drop', 'finish', 'start', 'lock', 'open', 'claim']);
    const mins = pick([null, 5, 10, 15, 19, 20, 25, 30, 45, 60]);
    seq.push([act, phones.indexOf(S), mins]); steps++;
    const before = JSON.stringify(S), n0 = applied(), reserves0 = srv.reserves.size;
    if (act === 'look') { const o = C.option(S, facts(), R, mins); bump('look:' + o.kind); if (JSON.stringify(S) !== before) fail(i, seq, '1 looking wrote something'); if (o.kind === 'preview' && (o.minutes < D.MIN_MINUTES || o.minutes >= full)) fail(i, seq, '3 a preview outside the allowed minutes', o); }
    else if (act === 'keep') { ACC.keepPlan(); if (JSON.stringify(S) !== before || srv.reserves.size !== reserves0) fail(i, seq, '5 keep wrote or reserved'); }
    else if (act === 'down') srv.down = true;
    else if (act === 'up') srv.down = false;
    else if (act === 'drop') srv.dropCommit = true;
    else if (act === 'finish') { if (!restDay && !world.done) { world.done = true; for (const P of phones) P.opportunities.push({ id: 'o1', workoutId: 'w1', day: DAY, slot: 'am', status: 'completed', at: clock, rev: 1, kind: 'strength' }); } }
    else if (act === 'start') { if (!restDay && !world.done) world.started = true; }
    else if (act === 'lock') world.locked = true;
    else if (act === 'open') { const lossy = srv.dropCommit; await ACC.settle(X(S)); if (!srv.down && !lossy && Object.values(C.peek(S).ops).some(o => o.state === 'applied')) fail(i, seq, '7 a use stayed unsettled with the connection up', S.club); }
    else if (act === 'claim') {
      const d = CH.dayClaim(S, DAY, { now: clock }); bump('claim:' + (d.ok ? d.basis : d.neutral ? 'neutral' : d.reason));
      if (d.ok && d.basis === 'local-check' && !(S.opportunities || []).some(o => o.day === DAY && o.status === 'completed')) fail(i, seq, '8 a day counted with no finished session', d);
      if (d.ok && d.basis === 'self-report-rest' && !restDay) fail(i, seq, '8 a rest claim on a training day', d);
    } else {
      const wasDown = srv.down, blocked = restDay || world.done || world.started || world.locked || world.restricted;
      const keyBefore = C.peek(S).ops[R.id]?.op || null;
      const res = await ACC.accept(X(S), R, { minutes: mins });
      bump('accept:' + (res.ok ? (res.already ? 'already' : 'applied') : res.reason));
      const n1 = applied();
      if (n1 > 1) fail(i, seq, '2 applied more than once across phones', { n1 });
      if (n1 > n0) {
        if (blocked) fail(i, seq, '4 applied on a day that allows no change', world);
        if (wasDown) fail(i, seq, '6 applied while offline');
        const cap = S.timeCap?.mins; if (!(cap >= D.MIN_MINUTES && cap < full) || (mins != null && cap !== mins)) fail(i, seq, '3 applied minutes are not the minutes shown', { cap, mins, full });
        if (JSON.stringify(S.plan) !== plan0) fail(i, seq, '3 the weekly plan changed');
      } else if (!res.ok && res.reason === 'offline') {
        if (applied() !== n0 || S.timeCap) { if (n0 === 0 && S.timeCap) fail(i, seq, '6 offline changed the session'); }
        if (keyBefore && C.peek(S).ops[R.id]?.op !== keyBefore) fail(i, seq, '6 the key changed after an offline try');
      }
      if (res.ok && !res.already && n1 === n0) fail(i, seq, 'accept said done but nothing was applied', res);
    }
    for (const P of phones) if (JSON.stringify(P.plan) !== plan0) fail(i, seq, '3 the weekly plan changed');
  }
  // 6: one member never holds more than one use on the server, whatever the retries
  if (Object.keys(srv.ops).length > 1) fail(i, seq, '6 more than one use on the server');
}
console.log(`club-sequences: ${N} sequences, ${steps} taps, seed ${SEED}: every rule held`);
console.log(Object.entries(tally).sort().map(([k, v]) => `  ${k}: ${v}`).join('\n'));
