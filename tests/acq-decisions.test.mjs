// One route decision, one funnel event (follow-up brief 19 Dec 2026, Phase 6): the pure rules in js/acquisition.js
// (decide, linkDecision, startDecision). The screens are covered by tests/acq-decisions.cjs.
// Run: NODE_PATH=… TZ=Asia/Dubai node tests/acq-decisions.test.mjs   (and TZ=Asia/Karachi)
import * as ACQ from '../js/acquisition.js';

let fails = 0, n = 0;
const ok = (name, cond, detail) => { n++; if (!cond) fails++; console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}${!cond && detail !== undefined ? '  — ' + JSON.stringify(detail) : ''}`); };
const DAY = 864e5, NOW = Date.parse('2026-12-19T10:00:00+04:00');
const entry = (code, channel = 'video') => ({ present: true, dest: 'plan', code, channel, status: 'ok' });

// Decisions
{ const S = {};
  const id = ACQ.linkDecision(S, entry('v-squat01'), 'plan', { now: NOW });
  ok('a link decision: first time new, then a repeat (retry, double tap, returning referral)', ACQ.decide(S, id, { now: NOW }) === true && ACQ.decide(S, id, { now: NOW + 5 }) === false && ACQ.decide(S, id, { now: NOW + 3 * DAY }) === false);
  ok('…the same code to another destination is another decision', ACQ.decide(S, ACQ.linkDecision(S, entry('v-squat01'), 'meal', { now: NOW }), { now: NOW }) === true);
  ok('…another code is another decision', ACQ.decide(S, ACQ.linkDecision(S, entry('v-other02'), 'plan', { now: NOW }), { now: NOW }) === true);
  ok('…the id holds no code', !JSON.stringify(S.acq.once).includes('squat') && !JSON.stringify(S.acq.once).includes('other'), S.acq.once);
  ok('…the hash is the salted one (a different phone gives a different id)', ACQ.linkDecision({}, entry('v-squat01'), 'plan', { now: NOW }) !== id);
  const noCode = ACQ.linkDecision(S, { present: true, dest: 'try' }, 'try', { now: NOW });
  ok('a link without a code: one decision per day', ACQ.decide(S, noCode, { now: NOW }) && !ACQ.decide(S, noCode, { now: NOW + 60e3 }) && ACQ.decide(S, ACQ.linkDecision(S, { present: true, dest: 'try' }, 'try', { now: NOW + DAY }), { now: NOW + DAY }));
  ok('an empty or missing id is never a decision', ACQ.decide(S, '', { now: NOW }) === false && ACQ.decide(S, null, { now: NOW }) === false);
}
{ const S = {};
  const g = ACQ.startDecision(S, 'plan', { now: NOW }), a = ACQ.startDecision(S, 'plan', { owner: 'uid-A', now: NOW }), b = ACQ.startDecision(S, 'plan', { owner: 'uid-B', now: NOW });
  ok('start decisions: guest, account A and account B are different people', new Set([g, a, b]).size === 3);
  ok('…the same person and route on the same day is one decision', ACQ.decide(S, a, { now: NOW }) && !ACQ.decide(S, ACQ.startDecision(S, 'plan', { owner: 'uid-A', now: NOW + 3600e3 }), { now: NOW + 3600e3 }));
  ok('…the next day is a new decision', ACQ.decide(S, ACQ.startDecision(S, 'plan', { owner: 'uid-A', now: NOW + DAY }), { now: NOW + DAY }));
  ok('…no account ID is kept', !JSON.stringify(S.acq).includes('uid-'), S.acq);
}
// Day keys in both zones: 00:30 on 20 Dec in Karachi is 23:30 on 19 Dec in Dubai.
{ const edge = Date.parse('2026-12-19T19:30:00Z');
  ok('start decision day follows the zone given (Karachi vs Dubai)', ACQ.startDecision({ acq: { salt: 'x' } }, 'meal', { now: edge, tz: 'Asia/Karachi' }).includes('2026-12-20') && ACQ.startDecision({ acq: { salt: 'x' } }, 'meal', { now: edge, tz: 'Asia/Dubai' }).includes('2026-12-19'));
}
// Kept as long as the counts, then forgotten; withdrawing consent forgets them with the repeat records.
{ const S = {};
  const id = ACQ.startDecision(S, 'meal', { now: NOW });
  ACQ.decide(S, id, { now: NOW });
  ACQ.decide(S, 'x', { now: NOW + (ACQ.KEEP_DAYS + 2) * DAY });
  ok('decision ids older than KEEP_DAYS are pruned', !(id in S.acq.once), S.acq.once);
  ACQ.decide(S, 'y', { now: NOW });
  ACQ.withdraw(S);
  ok('"forget which link brought me" also forgets the decision ids', Object.keys(S.acq.once).length === 0);
}
// Events stay separate: a decision records nothing by itself.
{ const S = {};
  ACQ.decide(S, ACQ.startDecision(S, 'plan', { now: NOW }), { now: NOW });
  ok('a decision alone is not an exposure, landing, route, success or payment', Object.keys(ACQ.summary(S)).length === 0);
}
console.log(fails ? `${fails} of ${n} FAILED` : `acquisition decisions (unit): ${n} pass`);
process.exit(fails ? 1 : 0);
