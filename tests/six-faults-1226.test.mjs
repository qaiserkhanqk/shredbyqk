// 26 Dec 2026: the six faults QK asked to have fixed from the Codex brief of 25 Dec 2026 (outstanding implementation,
// client trust and release quality). Each block first states what the app did before. Synthetic records only; no prize
// is issued. Run: TZ=Asia/Dubai node tests/six-faults-1226.test.mjs   (and again with TZ=Asia/Karachi)
import * as M from '../js/membership.js';
import * as OPP from '../js/opportunity.js';
import * as EV from '../js/evidence.js';
import * as BESTS from '../js/bests.js';
import * as AW from '../js/awards.js';
import * as ACQ from '../js/acquisition.js';
import * as USE from '../js/usage.js';
import { dayWins } from '../js/wins.js';
import * as LH from '../js/lifthistory.js';
import { readFileSync } from 'node:fs';
let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got).slice(0, 400)}`}`); };
const D = 864e5, at = (d, h = 10) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).getTime(), src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

/* 1. Safety. Before: a plan paused for an urgent sign, and the take-home summary said "Keep training on Monday…". */
{
  const now = at('2026-12-25'), base = () => ({ profile: {}, plan: { days: [1, 3, 5] }, sessions: [{ ex: 'squat', kg: 40, reps: 5, at: now - 3 * D }] });
  const paused = { cond: 'acl', phase: 1, startedAt: now - 20 * D, checkins: [], tests: [], paused: { at: now - 36e5, level: 'urgent', reason: 'Session stop' } };
  const advice = t => /Keep training on|one short session|Training starts from/.test(t);
  const free = base(); ok('1 control: with nothing held the summary still names her days', /Keep training on Monday, Wednesday, Friday\./.test(M.planSummary(free, now).text) && M.guidanceNow(free, now).held === false);
  const held = { ...base(), rehab: { active: structuredClone(paused) } };
  for (const [n, t] of [['preview', M.goalPreview(held, 'finish', now).summary.text], ['new summary', M.planSummary(held, now).text]]) ok(`1 paused rehab, ${n}: no training advice, and who to see`, !advice(t) && /See your physio or doctor/.test(t), t);
  ok('1 the achievement stays in the summary', /Last session logged 22 December 2026/.test(M.planSummary(held, now).text));
  M.finishPlan(held, now, { goalText: 'Squat 40 kg' });
  ok('1 finishing clears no restriction and restarts nothing', held.rehab.active.paused?.level === 'urgent' && !advice(held.goalNext.summary), held.goalNext);
  // Saved while free, opened after a warning: checked again, history word for word.
  const later = base(); M.finishPlan(later, now, { goalText: 'Squat 40 kg' }); const saved = later.goalNext.summary;
  ok('1 opened again with nothing changed: exactly the saved text', M.savedSummary(later, now) === saved && advice(saved));
  later.rehab = { active: structuredClone(paused) }; const open = M.savedSummary(later, now + 2 * D);
  ok('1 opened after a later warning: the old advice is not shown', !advice(open) && /checked again on/.test(open) && open.startsWith(saved.split('Next steps:')[0]), open);
  ok('1 the stored record itself is not rewritten', later.goalNext.summary === saved);
  ok('1 the hold lifted: the plan is named again', (delete later.rehab, advice(M.savedSummary(later, now + 3 * D))));
  ok('1 a running rehab plan leads, and no gym days are given', (t => !advice(t) && /Follow that first/.test(t))(M.planSummary({ ...base(), rehab: { active: { ...structuredClone(paused), paused: null } } }, now).text));
  ok('1 a coach\'s hold day counts', !advice(M.planSummary({ ...base(), holdDays: ['2026-12-25'] }, now).text));
  ok('1 an ill day says rest, not "see a doctor"', (t => !advice(t) && /unwell/.test(t) && !/physio/.test(t))(M.planSummary({ ...base(), dayBrain: { days: { '2026-12-25': { ill: true } } } }, now).text));
  const broken = base(); Object.defineProperty(broken, 'rehab', { get() { throw new Error('unreadable'); } });
  ok('1 the safety decision cannot be read: no training advice', !advice(M.planSummary(broken, now).text) && /could not check your safety status/.test(M.planSummary(broken, now).text));
  ok('1 the screen and the download both read the re-checked text', (src('js/talk-ui.js').match(/M\.savedSummary\(S, now\)/g) || []).length === 2 && !/goalNext\?\.summary/.test(src('js/talk-ui.js')));
}

/* 2. Deleted lifts. Before: a deleted 70 kg squat stayed "Better than your last comparable set" and a training day. */
{
  const now = at('2026-12-25', 18), set = (days, kg, reps, x = {}) => ({ ex: 'squat', at: now - days * D - 36e5, kg, reps, ...x });
  const best = ss => dayWins({ sessions: ss }, { now }).filter(w => w.cat === 'best').length;
  ok('2 control: a genuine better set is a best', best([set(10, 40, 5), set(0, 70, 6)]) === 1);
  for (const [n, x] of Object.entries({ deleted: { deleted: true }, deletedAt: { deletedAt: now }, 'status deleted': { status: 'deleted' }, aborted: { aborted: true }, preview: { preview: true }, demo: { demo: true }, draft: { draft: true }, unconfirmed: { confirmed: false }, invalid: { invalid: true }, 'warm-up': { type: 'W' }, 'no reps': { reps: 0 } })) {
    const s = set(0, 70, 6, x), all = [set(10, 40, 5), s];
    ok(`2 ${n}: no best, not a valid set, not in the records or the history`, best(all) === 0 && !EV.validSet(s, now) && BESTS.newBests(all, s).length === 0 && BESTS.bestsFor(all, 'squat').heaviest.kg === 40, { best: best(all), v: EV.validSet(s, now) });
  }
  ok('2 a deleted old 90 kg no longer blocks today\'s real 70 kg', best([set(20, 40, 5), set(10, 90, 5, { deleted: true }), set(0, 70, 6)]) === 1);
  ok('2 a real old 90 kg still does', best([set(20, 40, 5), set(10, 90, 5), set(0, 70, 5)]) === 0);
  ok('2 the lift history drops it too', !JSON.stringify([LH.sessionsFor([set(10, 40, 5), set(0, 70, 6, { deleted: true })], 'squat'), LH.records([set(10, 40, 5), set(0, 70, 6, { deleted: true })], 'squat')]).includes('70'));
  const v = M.lastVerified({ sessions: [set(5, 40, 5), set(0, 70, 6, { deleted: true }), set(1, 20, 5, { type: 'W' }), set(2, 40, 0), set(3, 40, 5, { aborted: true })] }, now);
  ok('2 verified training days: only the one real session', v.days28 === 1 && v.at === now - 5 * D - 36e5, v);
  ok('2 nothing real logged: no verified progress is claimed', M.lastVerified({ sessions: [set(0, 70, 6, { deleted: true })] }, now) === null);
}

/* 3. Prizes. Before: with A 90, B 90, C 80, D 70, confirming A left second and third "waiting" for good. */
{
  const P = 'LM2026-12', mem = x => ({ role: 'client', optedIn: true, joinedKey: '2026-11-01', activeWeeks: 5, ...x }), row = (id, s) => ({ client_id: id, score: s, exact: s });
  const rows = [row('A', 90), row('B', 90), row('C', 80), row('D', 70)], all = { A: mem(), B: mem(), C: mem(), D: mem() }, say = r => r.slots.map(s => `${s.place}:${s.state}:${s.client_id || (s.candidates || []).join('+')}`).join(' ');
  const run = (settled, r = rows, m = all) => say(AW.proposeAwards(r, m, P, { settled }));
  ok('3 before a decision the first place is a tie and the rest wait', run([]) === '1:tie:A+B 2:waiting: 3:waiting:', run([]));
  ok('3 A confirmed: A is fixed, B and C are proposed', run([{ place: 1, client_id: 'A' }]) === '1:settled:A 2:proposed:B 3:proposed:C', run([{ place: 1, client_id: 'A' }]));
  ok('3 the same after a refresh or a repeated confirm', run([{ place: 1, client_id: 'A' }, { place: 1, client_id: 'A' }]) === run([{ place: 1, client_id: 'A' }]));
  ok('3 all three settled: nothing is proposed', run([1, 2, 3].map((p, i) => ({ place: p, client_id: 'ABC'[i] }))) === '1:settled:A 2:settled:B 3:settled:C');
  ok('3 first withdrawn after second was confirmed: the place opens, second keeps theirs', run([{ place: 2, client_id: 'B' }]) === '1:proposed:A 2:settled:B 3:proposed:C');
  const t2 = [row('A', 95), row('B', 80), row('C', 80), row('D', 70)];
  ok('3 a tie at second: first stands, third waits, then opens', run([], t2) === '1:proposed:A 2:tie:B+C 3:waiting:' && run([{ place: 1, client_id: 'A' }, { place: 2, client_id: 'C' }], t2) === '1:settled:A 2:settled:C 3:proposed:B');
  const t3 = [row('A', 95), row('B', 85), row('C', 70), row('D', 70)];
  ok('3 a tie at third is settled without a fourth place', run([], t3).endsWith('3:tie:C+D') && run([{ place: 1, client_id: 'A' }, { place: 2, client_id: 'B' }, { place: 3, client_id: 'D' }], t3) === '1:settled:A 2:settled:B 3:settled:D');
  ok('3 nobody holds two places, whatever is settled', [[], [{ place: 1, client_id: 'B' }], [{ place: 3, client_id: 'A' }]].every(s => { const ids = AW.proposeAwards(rows, all, P, { settled: s }).slots.map(x => x.client_id).filter(Boolean); return new Set(ids).size === ids.length; }));
  ok('3 a private member is not proposed for an opened place', run([{ place: 1, client_id: 'A' }], rows, { ...all, B: mem({ optedIn: false }) }) === '1:settled:A 2:proposed:C 3:proposed:D');
  ok('3 a winner who later goes private keeps the confirmed prize', run([{ place: 1, client_id: 'A' }], rows, { ...all, A: mem({ optedIn: false }) }).startsWith('1:settled:A'));
  // The join date. December's board month ends Monday 4 January; the last day to join is 21 December.
  const el = x => AW.eligibility({ optedIn: true, activeWeeks: 3, ...x }, P);
  ok('3 a recorded join date decides, not the first scored week', el({ joinedKey: '2026-12-27', firstWeek: '2026-12-21' }).ok === false && el({ joinedKey: '2026-12-20', firstWeek: '2026-12-14' }).ok === true);
  ok('3 no recorded date and the week could be either side: held for the coach, said plainly', (r => !r.ok && /not recorded/.test(r.why))(el({ firstWeek: '2026-12-21' })), el({ firstWeek: '2026-12-21' }));
  ok('3 no recorded date but clearly early enough, or clearly late', el({ firstWeek: '2026-12-07' }).ok === true && el({ firstWeek: '2026-12-28' }).ok === false);
  ok('3 nothing known at all: not eligible', el({}).ok === false);
  const c = src('js/coach-extra.js');
  ok('3 the coach screen passes settled awards, the join dates and the community clock', /settled: live/.test(c) && /board\.joins\?\.get/.test(c) && !/legacyMonthOf\(now\)|legacyMonthOf\(Date\.now\(\)\), t/.test(c));
  ok('3 a month that moved on while the screen was open is refused', /board\.shownPeriod !== t\.id/.test(c));
}

/* 4. Breaks. Before: a second break replaced the first and its five held days read "unknown". */
{
  const S = { profile: {}, plan: { days: [1, 3, 5], setAt: at('2026-11-02') }, sessions: [], opps: { v: 1, revs: [{ rev: 1, from: '2026-11-02', at: at('2026-11-02'), sig: 'x', days: [1, 3, 5], minutes: 45 }], ex: {}, felt: {}, pause: null } };
  const T = at('2026-12-23'); M.takeBreak(S, T);
  const held = now => OPP.range(S, '2026-12-23', '2027-01-06', now).map(x => x.status), back = at('2027-01-08', 12);
  S.sessions.push({ ex: 'squat', kg: 40, reps: 5, at: back });
  const n = held(back).length; ok('4 the first break: every planned day in it is held', n > 0 && held(back).every(s => s === 'held'), held(back));
  ok('4 after it ends and she trains, she is not "paused by agreement"', (f => f.pause === null && f.goalChoice === null && USE.reportState(f).state !== 'approved-pause')(USE.memberFacts(S, { now: back })), USE.memberFacts(S, { now: back }));
  const second = at('2027-02-01'); M.takeBreak(S, second);
  ok('4 a second break leaves the first break\'s days held', held(second).length === n && held(second).every(s => s === 'held') && EV.holdOn(S, '2026-12-25') === 'pause', held(second));
  ok('4 the time between the two breaks is not held', OPP.pauseOn(S, '2027-01-20') === null && EV.holdOn(S, '2027-01-20') === null);
  ok('4 during the second she is paused by agreement', USE.reportState(USE.memberFacts(S, { now: second + D })).state === 'approved-pause');
  OPP.clearPause(S, at('2027-02-05'));
  ok('4 coming back early: the days taken stay held, today is open, the rest is not held', !!OPP.pauseOn(S, '2027-02-04') && !OPP.pauseOn(S, '2027-02-05') && !OPP.pauseOn(S, '2027-02-10'));
  const O = { opps: { pause: null } }; OPP.setPause(O, { from: '2027-03-01', until: '2027-03-10', now: at('2027-03-01') }); OPP.setPause(O, { from: '2027-03-05', until: '2027-03-20', now: at('2027-03-05') });
  ok('4 an extension: no gap and no day covered twice', ['2027-03-01', '2027-03-04', '2027-03-05', '2027-03-20'].every(k => OPP.pauseOn(O, k)) && !OPP.pauseOn(O, '2027-03-21') && O.opps.pauses.length === 1 && O.opps.pauses[0].until === '2027-03-04', O.opps);
  OPP.setPause(O, { from: '2027-03-05', until: '2027-03-12', now: at('2027-03-06') });
  ok('4 changed on the same start date: the shorter one replaces it', !OPP.pauseOn(O, '2027-03-15') && O.opps.pauses.length === 1);
  ok('4 finishing after a break keeps the break', (OPP.setPause(O, { kind: 'finished', now: at('2027-03-20') }), OPP.pauseOn(O, '2027-03-06')?.kind === 'pause' && OPP.pauseOn(O, '2027-04-01')?.kind === 'finished'));
  ok('4 survives saving and reading back', OPP.pauseOn(JSON.parse(JSON.stringify(O)), '2027-03-02')?.kind === 'pause');
}

/* 5. Calories after a restart: tests/journey-04-six-facts-one-choice.test.mjs, C08 (it now runs the app's own start-up). */

/* 6. The account id. Before: S.acq.by, the S.acq.done key and the remembered source held it as it is. */
{
  const A = 'acct-1111-aaaa', B = 'acct-2222-bbbb', now = at('2026-12-25'), S = {};
  ACQ.arrive(S, { code: 'X1', channel: 'video', status: 'ok' }, { owner: A, now }); ACQ.consent(S, { channel: 'video', status: 'ok' }, true, { owner: A, now });
  ok('6 a first action is counted once for its owner', ACQ.success(S, { kind: 'meal', at: now + 1 }, { owner: A, now: now + 2 }) === true && ACQ.success(S, { kind: 'meal', at: now + 9 }, { owner: A, now: now + 9 }) === false);
  ok('6 no account id is stored', !JSON.stringify(S.acq).includes(A), S.acq);
  ok('6 another account is told apart and credited nothing', ACQ.success(S, { kind: 'calm', at: now + 20 }, { owner: B, now: now + 20 }) === false && ACQ.sourceFor(structuredClone(S), B, now + 20) === null && ACQ.sourceFor(S, A, now + 20)?.channel === 'video');
  ok('6 the same account has a different tag on another phone', ACQ.ownerTag(S, A) !== ACQ.ownerTag({}, A) && ACQ.ownerTag(S, A) === ACQ.ownerTag(S, A));
  ACQ.withdraw(S); ok('6 withdrawing the link consent does not make her a new person', ACQ.success(S, { kind: 'workout', at: now + 30 }, { owner: A, now: now + 30 }) === false && !JSON.stringify(S.acq).includes(A));
  const old = { acq: { v: 1, days: {}, seen: {}, arrived: now, by: A, done: { [A]: '2026-12-20' }, src: { channel: 'video', at: now, owner: A } } };
  ok('6 an older record is converted once and nothing is counted again', ACQ.hideAccountIds(old) === true && ACQ.hideAccountIds(old) === false && !JSON.stringify(old).includes(A) && ACQ.success(old, { kind: 'meal', at: now + 5 }, { owner: A, now: now + 5 }) === false && ACQ.sourceFor(old, A, now + 5)?.channel === 'video', old);
}
console.log(`six-faults-1226: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
