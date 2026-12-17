// 13 Dec 2026 review, coach.md C1, C2 and C4: support requests, privacy in rewording, incomplete food days, holds and
// honest counting in the weekly review. Run: TZ=Asia/Dubai node tests/review-coach.test.mjs
import { careSummary, careChips, needsYou, supportState, askSupport, supportDelivered, supportAcknowledged, withdrawSupport, openSupport, SUPPORT_TOAST, SUPPORT_DAYS } from '../js/dash.js';
import { weeklySummary, MIN_COMPLETE_DAYS } from '../js/weekly-summary.js';
import { reword, rewordable } from '../js/summary-reword.js';
import { review, monthReview, holdOn } from '../js/weekreview.js';
import { decideToday, applyToday } from '../js/brain-today.js';

let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '  — ' + JSON.stringify(d)}`); };
const D = 864e5, NOW = new Date('2026-12-13T13:00:00').getTime(), at = (d, h = 13) => { const x = new Date(NOW - d * D); x.setHours(h, 0, 0, 0); return x.getTime(); };
const dk = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

/* ---------- C1: asking the coach for support ---------- */
{
  const S = { profile: { shareMoodLow: false }, moodLog: [] };
  askSupport(S, NOW - 3600e3);
  const care = careSummary(S, NOW), q = needsYou([{ id: 'A', name: 'Asha', status: 'on track', care }]);
  ok('C1 a request reaches the queue with mood sharing off', q.length === 1 && q[0].support && /asked for support/.test(q[0].why), q);
  ok('C1 no mood detail goes with it (no faces, notes, moodLow)', care.moodLow == null && !JSON.stringify(care).includes('note'), care);
  ok('C1 pending until the server confirms', supportState(S.mindShare, NOW) === 'pending' && care.support.state === 'pending');
  ok('C1 delivered after confirmation', supportDelivered(S, NOW) === 'delivered' && careSummary(S, NOW).support.state === 'delivered');
  ok('C1 still open (in the queue) once delivered', openSupport(careSummary(S, NOW)));
  ok('C1 acknowledged when a person saw it; leaves the open queue, chip says seen', supportAcknowledged(S, NOW) === 'acknowledged' && !openSupport(careSummary(S, NOW)) && careChips(careSummary(S, NOW)).includes('Asked for support (seen)'));
  ok('C1 withdrawn: not shown to the coach at all', withdrawSupport(S, NOW) === 'withdrawn' && !careSummary(S, NOW)?.support && !careSummary(S, NOW)?.mind && !needsYou([{ id: 'A', name: 'Asha', status: 'on track', care: careSummary(S, NOW) }]).length);
  const W = {}; askSupport(W, NOW); withdrawSupport(W, NOW);
  ok('C1 a withdrawn request cannot be delivered or acknowledged afterwards', supportDelivered(W, NOW) === 'withdrawn' && supportAcknowledged(W, NOW) === 'withdrawn');
  const E = {}; askSupport(E, NOW - SUPPORT_DAYS * D);
  ok(`C1 expires after ${SUPPORT_DAYS} days`, supportState(E.mindShare, NOW) === null && !openSupport(careSummary(E, NOW)));
  const dup = {}; askSupport(dup, NOW - 60e3); supportDelivered(dup, NOW - 30e3); supportDelivered(dup, NOW);
  ok('C1 a duplicate receipt keeps the first delivery time', dup.mindShare.deliveredAt === NOW - 30e3);
  // Seven simultaneous requests plus eight routine lines: every request shown, first, oldest first; routine capped.
  const cards = [];
  for (let i = 0; i < 7; i++) { const s = {}; askSupport(s, NOW - (i + 1) * 60e3); cards.push({ id: 'r' + i, name: 'Req ' + i, status: 'on track', care: careSummary(s, NOW) }); }
  // 17 Dec 2026 (QK master prompt rev 3, section C): "inactive" no longer exists; the routine lines are confirmed skips.
  for (let i = 0; i < 8; i++) cards.push({ id: 'q' + i, name: 'Quiet ' + i, status: 'missed', daysAway: 1, care: { missed: 2 + i } });
  const ny = needsYou(cards);
  ok('C1 seven simultaneous requests: all seven shown, ahead of routine lines', ny.filter(x => x.support).length === 7 && ny.slice(0, 7).every(x => x.support), ny.map(x => x.id));
  ok('C1 oldest request first', ny[0].id === 'r6', ny[0]);
  ok('C1 routine reminders still capped at 6 after the requests', ny.filter(x => !x.support).length === 6);
  ok('C1 older synced rows (care.mind only) still count as a request', openSupport({ mind: 'struggling' }) && needsYou([{ id: 'o', name: 'Old', status: 'on track', care: { mind: 'struggling', pain: [] } }])[0]?.support);
  ok('C1 the toast never says sent before confirmation', !/sent to/i.test(SUPPORT_TOAST.sending) && !/sent to/i.test(SUPPORT_TOAST.offline) && /^Sent to your coach/.test(SUPPORT_TOAST.sent) && /when you're online/.test(SUPPORT_TOAST.offline));
  ok('C1 every toast that is not a confirmation points to urgent help', ['sending', 'offline', 'failed'].every(k => /emergency number/.test(SUPPORT_TOAST[k])));
}

/* ---------- C2: privacy in rewording, incomplete food days ---------- */
{
  const PRIVATE = 'SYNTHETIC_PRIVATE_NOTE';
  const sum = weeklySummary({ checkin: { text: PRIVATE, labels: [], at: NOW }, patterns: [{ tag: 'c:mine', label: 'MY_OWN_TAG', line: 'MY_OWN_TAG days run over', outcome: 'kcal' }],
    sets: [{ at: at(1), ex: 'x', name: 'MY_CUSTOM_LIFT', pain: true, joint: 'knee' }], care: { pain: ['MY_SORE_WORDS'] }, lastSeen: NOW }, { now: NOW });
  ok('C2 the note-only check-in line never quotes the note', !sum.lines.some(l => l.text.includes(PRIVATE)) && sum.lines.some(l => l.id === 'checkin' && l.facts.some(([, v]) => v === PRIVATE)), sum.lines.find(l => l.id === 'checkin'));
  let body = null;
  const sink = async (url, p) => { body = p.body; return { ok: true, json: async () => ({ lines: JSON.parse(p.body).lines }) }; };
  const r = await reword(sum.lines, { endpoint: 'offline-sink', fetch: sink });
  ok('C2 rewording request carries only allowlisted lines', body && !/SYNTHETIC|MY_OWN_TAG|MY_CUSTOM_LIFT|MY_SORE_WORDS|Note/.test(body), body);
  ok('C2 lines that were not sent come back exactly as built, in place', r.lines.length === sum.lines.length && sum.lines.every((l, i) => rewordable([l]).length || r.lines[i] === l.text), r);
  ok('C2 check-in, patterns, pain and sore lines are not rewordable', rewordable(sum.lines.filter(l => ['checkin', 'patterns', 'pain', 'sore'].includes(l.id))).length === 0);
  let called = false;
  const onlyPrivate = await reword([{ id: 'checkin', text: 'Week marked: MY_OWN_TAG.' }], { endpoint: 'x', fetch: async () => { called = true; return { ok: false }; } });
  ok('C2 nothing allowlisted: no request at all', !called && !onlyPrivate.reworded);

  const T = { protein: 100, kcal: 2200 }, prot = s => s.lines.find(l => l.id === 'protein');
  const inc = weeklySummary({ food: [{ at: dk(at(1)), kcal: 150, protein: 5, incomplete: true }], target: T, lastSeen: NOW }, { now: NOW });
  ok('C2 one incomplete day: no protein warning', !prot(inc) && !inc.lines.some(l => /Protein under/.test(l.text)), inc.lines.map(l => l.text));
  const small = weeklySummary({ food: [{ at: dk(at(1)), kcal: 150, protein: 5 }], target: T, lastSeen: NOW }, { now: NOW });
  ok('C2 one tiny unflagged day (150 kcal): not a complete day, no warning', !prot(small), small.lines.map(l => l.text));
  ok('C2 …and the coach is told how many complete days there are', small.lines.some(l => l.id === 'food-partial' && /0 complete days/.test(l.text) && new RegExp(`from ${MIN_COMPLETE_DAYS}`).test(l.text)));
  const two = weeklySummary({ food: [1, 2].map(d => ({ at: dk(at(d)), kcal: 2100, protein: 40 })), target: T, lastSeen: NOW }, { now: NOW });
  ok(`C2 fewer than ${MIN_COMPLETE_DAYS} complete days: no warning`, !prot(two));
  const three = weeklySummary({ food: [1, 2, 3].map(d => ({ at: dk(at(d)), kcal: 2100, protein: 40 })).concat([{ at: dk(at(4)), kcal: 300, protein: 2, incomplete: true }]), target: T, lastSeen: NOW }, { now: NOW });
  ok(`C2 ${MIN_COMPLETE_DAYS} complete days: the warning counts complete days only`, prot(three)?.text === 'Protein under target on 3 of 3 logged days.', prot(three)?.text);
}

/* ---------- C4: holds and honest counting ---------- */
{
  for (const why of ['ill', 'bloodUrgent']) {
    const S = { profile: {}, sessions: [], moodLog: [{ at: NOW, day: dk(NOW), x: { ill: why === 'ill' } }] };
    const d = decideToday(S, { now: NOW, bloods: why === 'bloodUrgent' ? { glucose: { band: 'urgent', doctorFlag: true, date: dk(NOW) } } : {} });
    applyToday(S, d, NOW);
    const w = review(S, { now: NOW, planned: 3 });
    ok(`C4 ${why}: hold → no session suggested`, d.hold && w.hold && /Rest and recovery come first/.test(w.next) && !/session|minutes/.test(w.next), w.next);
    ok(`C4 ${why}: no "kept" without a log`, !/kept/.test(w.helped), w.helped);
  }
  ok('C4 the caller can pass a live hold', /Rest and recovery/.test(review({}, { now: NOW, planned: 3, hold: true }).next));
  ok('C4 a lighter (non-safety) day is not a hold', !holdOn({ set: { intensity: 'lighter' }, rules: { intensity: 'recovery.sleep' } }));
  const k = dk(at(1)), adj = { dayBrain: { days: { [k]: { set: { intensity: 'lighter' }, rules: {}, undone: {} } } } };
  ok('C4 adjusted day with no log: not "kept"', !/kept/.test(review(adj, { now: NOW }).helped));
  ok('C4 adjusted day with a logged workout: "kept 1 of 1"', /You kept 1 of 1 adjusted day\./.test(review({ ...adj, sessions: [{ at: at(1), ex: 'squat', reps: 5 }] }, { now: NOW }).helped));
  for (const [name, s] of [['warm-up only', { at: at(1), type: 'W' }], ['deleted only', { at: at(1), deleted: true }]]) {
    const S = { sessions: [s] };
    ok(`C4 ${name}: not a training day this week`, /^0 training days/.test(review(S, { now: NOW }).changed), review(S, { now: NOW }).changed);
    const m = monthReview(S, [dk(at(1))], { now: NOW });
    ok(`C4 ${name}: not confirmed in four weeks, left unknown (not missed)`, m.confirmed === 0 && m.unknown === 1 && !/missed/.test(m.text), m);
  }
  const ws = weeklySummary({ planDays: [1, 3, 5], sets: [], lastSeen: NOW }, { now: NOW }), tl = ws.lines.find(l => l.id === 'training');
  ok('C4 coach summary: unlogged planned days are "not logged", never "missed"', tl.facts.some(([k2]) => k2 === 'Planned days not logged') && !JSON.stringify(ws).includes('missed'), tl);
}

console.log(fail ? `review-coach: ${fail} of ${pass + fail} FAILED` : `review-coach: all ${pass} pass`);
process.exit(fail ? 1 : 0);
