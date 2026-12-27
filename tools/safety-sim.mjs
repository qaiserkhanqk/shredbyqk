// Extended safety and activity scenarios (safety brief, phase 11, 27 Dec 2026). Synthetic only. Each scenario writes a
// person's records from a small script whose true answer is known beforehand, then asks the app's REAL functions.
// It says whether the software keeps its rules. It says nothing about clinical results, sales or whether people stay.
//   TZ=Asia/Dubai node tools/safety-sim.mjs [count=100000] [seed=20261225] [--workers 2] [--json out.json]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import * as EV from '../js/evidence.js';
import * as FA from '../js/firstaction.js';
import * as ACQ from '../js/acquisition.js';
import * as US from '../js/usage.js';
import { activatedWithin24h } from '../js/cohort.js';
import { dayWins } from '../js/wins.js';
import { weekScore } from '../js/leaderboard.js';
import { proposeAwards } from '../js/awards.js';
import { lastVerified } from '../js/membership.js';
import { eventsFromState } from '../js/rehab-period.js';
import { isReturn, daysAway, lapseLine } from '../js/return-rule.js';
import * as R from '../js/rehab.js';
import * as SR from '../js/rehab-scan-rules.js';
import * as EP from '../js/ir-episodes.js';

const rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const H = 3600e3, DAY = 24 * H;
const key = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const LAST = c => c.phases.length - 1, CONDS = Object.values(R.COND);
const WEAK = CONDS.filter(c => ['ankleSprain', 'cai', 'wristSprain'].includes(c.id)), YES = c => [Object.fromEntries(R.dischargeQuestions(c).map((_, i) => [i, false])), Object.fromEntries(R.DISCHARGE_ITEMS.map(x => [x.id, false]))];

function kit(r) {
  const pick = xs => xs[Math.floor(r() * xs.length)], int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const day0 = new Date(2026, int(0, 11), int(1, 28)), at = (d, h, m = 0) => new Date(day0.getFullYear(), day0.getMonth(), day0.getDate() + d, h, m).getTime();
  const set = (t, id, day, o = {}) => ({ at: t, ex: 'squat', weight: int(20, 90), reps: int(4, 12), workoutId: id, workoutDay: day, ...o });
  const opp = (id, day, status, t, rev = 1) => ({ id: `o-${id}`, workoutId: id, day, slot: 'am', status, at: t, rev, kind: 'strength' });
  const plan = (cond, startedAt, checkins, o = {}) => ({ cond, startedAt, phase: 0, phaseStartedAt: startedAt, injured: 'L', checkins, tests: [], strength: [], psfs: [], ...o });
  return { pick, int, at, set, opp, plan };
}
const rehabTimes = (S, now) => FA.eligibleActions(S, { now }).filter(a => a.kind === 'rehab').map(a => a.at);
const NOT_REAL = [{ symptomOnly: true }, { deleted: true }, { deletedAt: 1 }, { status: 'deleted' }, { draft: true }, { during: null }, { during: '' }, { demo: true }];

/** Each family: (k, ok, seen) → runs the app and calls ok(rule, true/false, detail). */
export const FAMILIES = {
  'incorrect early activation': (k, ok) => {
    const start = k.at(0, 9), fakeAt = k.at(0, k.int(10, 23)), realAt = k.at(1, k.int(9, 20)), now = k.at(2, 12);
    const S = { profile: {}, measure: { milestones: { first_start: start } }, rehab: { active: k.plan('kneeOA', start - DAY, [{ at: fakeAt, during: 3, ...k.pick(NOT_REAL) }, { at: realAt, during: 2, after: 2, nextMorning: 0 }]) } };
    const m = US.cohortMember(S, { now });
    ok('credited only at the real time', rehabTimes(S, now).join() === String(realAt) && m.firstActionAt === realAt, [m.firstActionAt, realAt]);
    ok('24-hour figure follows the real time', activatedWithin24h(m) === (realAt - start <= DAY));
    ACQ.begin(S, start); S.acq.done = { guest: ACQ.dayIn(fakeAt) }; S.acq.key = `rehab:${fakeAt}`; ACQ.record(S, 'success', { now: fakeAt });
    const wrong = a => EV.rehabRecordAt(S, a.at, { now }) === 'not-a-session', n = () => Object.entries(ACQ.summary(S)).filter(([x]) => x.startsWith('success')).reduce((a, [, v]) => a + v, 0);
    ok('a wrong success is taken off once', ACQ.correctSuccess(S, wrong, { now }) && !ACQ.correctSuccess(S, wrong, { now }) && n() === 0, n());
    ok('and the real one is then credited once', ACQ.success(S, FA.firstEligibleAction(S, { since: start, now }), { now }) && !ACQ.success(S, FA.firstEligibleAction(S, { since: start, now }), { now }) && n() === 1, n());
  },
  'symptom-only observations': (k, ok) => {
    const now = k.at(3, 22), notes = Array.from({ length: k.int(1, 5) }, () => ({ at: k.at(k.int(0, 3), k.int(7, 21)), during: k.pick([null, 0, 4]), after: k.int(0, 9), symptomOnly: true }));
    const S = { profile: {}, rehab: { active: k.plan('kneeOA', k.at(-5, 9), notes) } };
    ok('no action, no win, no active day, no session in the report', !FA.eligibleActions(S, { now }).length && !notes.some(n => dayWins(S, { now, key: key(n.at) }).length) && !EV.activeDays(S, { now }).length);
    ok('no competition training day', weekScore(S, null, now, { rule: 'v2' }).trainDays === 0);
  },
  'parent-session deletion': (k, ok) => stopped(k, ok, 'deleted'),
  'safety-stopped rehabilitation': (k, ok) => stopped(k, ok, 'safety-stop'),
  'archived programmes': (k, ok) => {
    const now = k.at(6, 20), t = k.at(k.int(0, 5), k.int(8, 19)), p = k.plan('mcl', k.at(-20, 9), [{ at: t, during: 1, after: 1, nextMorning: 0 }], { endedAt: k.at(6, 9) });
    const S = { profile: {}, rehab: { active: k.pick([null, k.plan('wristSprain', k.at(6, 10), [{ at: k.at(6, 12), symptomOnly: true, after: 4 }])]), history: [p, k.pick([p, { ...p }])] } };
    ok('a finished programme\'s session counts once, whatever is active now', rehabTimes(S, now).join() === String(t), rehabTimes(S, now));
  },
  'pre-episode function scores': (k, ok) => {
    const c = k.pick(WEAK), now = k.at(0, 12), p = finishing(c, now, k); const days = k.int(1, 300), s = { at: now - days * DAY, score: k.int(5, 10) };
    const res = R.dischargeResult(c, { ...p, psfs: [s] }, ...YES(c), now).status, right = days < 80 && days <= 42 && s.score >= 0;
    ok('a score from before the injury, or over 6 weeks old, never finishes a programme', !(res === 'discharged' && !right), { days, res, c: c.id, score: s.score, why: R.evaluatePhase(c, p.phase, { ...p, psfs: [s] }, now).items.filter(x => !x.met).map(x => x.label), now: new Date(now).toDateString() });
    ok('a current one does', !right || res === 'discharged', { days, res, c: c.id, score: s.score, why: R.evaluatePhase(c, p.phase, { ...p, psfs: [s] }, now).items.filter(x => !x.met).map(x => x.label), now: new Date(now).toDateString() });
  },
  'equal but inadequate strength': (k, ok) => {
    const c = k.pick(WEAK), now = k.at(0, 12), v = k.pick([1, 2, 3]), p = finishing(c, now, k, { finishApproval: null }); p.strength.forEach(x => { x.L = x.R = v; }); p.psfs = [{ at: now - DAY, score: 10 }];
    ok('two equally weak sides never finish without a clinician', R.dischargeResult(c, p, ...YES(c), now).status !== 'discharged' && !R.evaluatePhase(c, p.phase, p, now).allMet);
  },
  'missing exercise permission': (k, ok) => {
    const graft = k.pick([undefined, null, '', 'unsure', 'hamstring', 'patellar', 'quadriceps']), ph = k.int(0, LAST(R.COND.acl)), nordicAllowed = k.pick([undefined, false, true]);
    const has = R.phaseExercises(R.COND.acl, ph, k.plan('acl', k.at(-90, 9), [], { phase: ph, postOp: true, graft, nordicAllowed })).some(x => (Array.isArray(x) ? x[0] : x.id ?? x) === 'nordic');
    ok('no Nordic curl until the graft is known to be another tendon, or a clinician allowed it', !has || nordicAllowed === true || ['patellar', 'quadriceps'].includes(graft), { graft, nordicAllowed });
  },
  'expired reports with unresolved restrictions': (k, ok) => {
    const now = k.at(0, 12), age = k.int(1, 500), rep = { id: 's', at: now - age * DAY, takenOn: key(now - age * DAY), ticks: { weightBearing: { status: 'nwb', limb: 'leg' } } }, lifted = k.pick([false, false, true]);
    if (lifted) rep.review = { clears: true, by: 'Synthetic clinician', at: now };
    const d = SR.decide([rep], { now, phase: k.int(0, 2) });
    ok('"no weight on it" holds until a clinician lifts it, however old', lifted ? !d?.block?.includes('stepUp') : !!d?.block?.includes('stepUp'), { age, lifted });
  },
  'multiple injuries': (k, ok) => {
    const now = k.at(2, 20), a = k.at(0, 9), b = k.at(1, 9), S = { profile: {}, rehab: { active: k.plan('kneeOA', k.at(-9, 9), [{ at: a, during: 1 }]), history: [] } }, two = k.plan('wristSprain', k.at(-3, 9), [{ at: b, during: null, after: 6, symptomOnly: true }]);
    EP.migrate(S, { now }); EP.addEpisode(S, two, { now }); const other = { ...S, rehab: { ...S.rehab, history: [two] } };
    ok('one injury\'s note never borrows the other one\'s session', rehabTimes(other, now).join() === String(a), rehabTimes(other, now));
  },
  'cross-midnight workouts': (k, ok) => {
    const n = k.int(1, 4), sessions = [], days = new Set(), now = k.at(20, 12);
    for (let i = 0; i < n; i++) { const d = i * k.int(2, 4), dk = key(k.at(d, 12)); days.add(dk); for (const t of [k.at(d, 23, k.int(30, 59)), k.at(d + 1, 0, k.int(0, 40))]) sessions.push(k.set(t, `w${i}`, dk)); }
    const S = { profile: {}, sessions: sessions.sort(() => 0.5 - k.int(0, 1)) };
    ok('one workout is one day everywhere', lastVerified(S, now)?.days28 === days.size && EV.sessionDays(S, { now }).length === days.size && US.meaningfulDays(S, { now }).length === days.size, [lastVerified(S, now)?.days28, days.size]);
  },
  'low connectivity': (k, ok) => {
    const now = k.at(4, 12), base = Array.from({ length: k.int(1, 4) }, (_, i) => k.set(k.at(i, 9), `w${i}`, key(k.at(i, 9)))), S1 = { profile: {}, sessions: base }, late = { profile: {}, sessions: [...base, ...base.map(x => ({ ...x }))].reverse() };
    ok('late, repeated and out-of-order arrivals change no day count', US.meaningfulDays(S1, { now }).join() === US.meaningfulDays(late, { now }).join() && lastVerified(S1, now).days28 === lastVerified(late, now).days28);
  },
  'offline correction': (k, ok) => {
    const now = k.at(3, 12), d = key(k.at(0, 9)), w = k.set(k.at(0, 9), 'w', d), rows = [k.opp('w', d, 'completed', k.at(0, 10), 1), k.opp('w', d, 'deleted', k.at(2, 10), 2)];
    ok('the newest version wins, in any order', [rows, [...rows].reverse()].every(o => !FA.eligibleActions({ profile: {}, sessions: [w], opportunities: o }, { now }).length && lastVerified({ sessions: [w], opportunities: o }, now) === null));
  },
  'guest conversion': (k, ok) => {
    const start = k.at(0, 9), S = { profile: {}, sessions: [k.set(k.at(0, 10), 'w', key(k.at(0, 10)))] }, now = k.at(0, 11); ACQ.begin(S, start);
    const act = FA.firstEligibleAction(S, { since: start, now }), first = ACQ.success(S, act, { now, visitStart: start }), again = ACQ.success(S, act, { owner: 'u1', role: 'member', now: now + H, visitStart: k.pick([start, now + H / 2]) });
    ok('a guest\'s first action is counted once, not again after signing up', first === true && again === false);
  },
  'account changes': (k, ok) => {
    const start = k.at(0, 9), S = { profile: {}, sessions: [k.set(k.at(1, 10), 'w', key(k.at(1, 10)))] }, now = k.at(1, 11); ACQ.begin(S, start, { owner: 'u1' });
    ok('another account on the phone is never credited', ACQ.success(S, FA.firstEligibleAction(S, { since: start, now }), { owner: k.pick(['u2', null]), now, visitStart: now }) === false && ACQ.success(S, FA.firstEligibleAction(S, { since: start, now }), { owner: 'u1', now, visitStart: now }) === true);
  },
  'monthly prize ties': (k, ok) => {
    const n = k.int(2, 6), top = k.int(40, 99) + k.int(0, 9) / 10, tied = k.int(2, n), rows = Array.from({ length: n }, (_, i) => ({ client_id: `m${i}`, score: Math.round(i < tied ? top : top - i), exact: i < tied ? top : top - i, weeks: 4, planShare: 80 })).sort(() => 0.5 - k.int(0, 1));
    const m = Object.fromEntries(rows.map(x => [x.client_id, { role: 'client', optedIn: true, joinedKey: '2026-01-01', activeWeeks: 5 }])), p = proposeAwards(rows, m, 'LM2026-12');
    ok('a true tie is left to the coach, and lower places wait', p.slots[0]?.state === 'tie' && p.slots[0].candidates.length === tied && p.slots.length <= 3 && !p.slots.some(s => s.state === 'proposed'), p.slots);
  },
  'repeated breaks': (k, ok) => {
    let t = 0; const sessions = [], gaps = []; for (let i = 0; i < k.int(2, 5); i++) { sessions.push(k.set(k.at(t, 9), `w${i}`, key(k.at(t, 9)))); const g = k.int(2, 40); gaps.push(g); t += g; }
    const now = k.at(t, 9), S = { profile: {}, sessions }, g = gaps.at(-1), line = lapseLine(daysAway(sessions.at(-1).at, now)) || '';
    ok('coming back asks for one short session and never for make-up work', !/make up|catch up|double|extra|streak|lost/i.test(line) && (!isReturn(g) || /Welcome back/.test(line)), { g, line });
  },
  'graduation and voluntary exit': (k, ok) => {
    const now = k.at(9, 12), t = k.at(1, 9), p = k.plan('kneeOA', k.at(-30, 9), [{ at: t, during: 1 }], { endedAt: k.at(2, 9), discharge: k.pick([{ at: k.at(2, 9) }, null]) }), S = { profile: {}, rehab: { active: null, history: [p] }, measure: { milestones: { first_start: k.at(0, 9) } } };
    ok('leaving or finishing keeps the credit already earned and adds none', rehabTimes(S, now).join() === String(t) && US.cohortMember(S, { now }).firstActionAt === t);
  },
};
function stopped(k, ok, status) {
  const now = k.at(1, 22), t = k.at(0, k.int(8, 20)), d = key(t), rehab = k.pick([true, false]), S = { profile: {}, plan: { days: [0, 1, 2, 3, 4, 5, 6] }, sessions: Array.from({ length: k.int(1, 6) }, (_, i) => k.set(t + i * 120e3, 'w', d, rehab ? { rehab: true, ex: 'quadSet' } : {})), opportunities: [k.opp('w', d, status, t + H)] };
  if (rehab) S.rehab = { active: k.plan('kneeOA', k.at(-9, 9), k.pick([[], [{ at: t + 2 * H, during: 3 }]])) };
  const counted = rehab && status === 'deleted' && S.rehab.active.checkins.length > 0; // a separate check-in stands on its own once the workout is gone
  const wins = dayWins(S, { now, key: d });
  ok('no finished session', counted || (!FA.eligibleActions(S, { now }).length && !wins.some(w => w.cat === 'rehab' || /completed|finished/i.test(w.title))), wins.map(w => w.title));
  ok('no competition day', counted || weekScore(S, null, now, { rule: 'v2' }).trainDays === 0);
  ok('not in the rehab report as done', !rehab || counted || !eventsFromState(S, { zone: Intl.DateTimeFormat().resolvedOptions().timeZone }).some(e => e.kind === 'session'), rehab);
  if (status === 'safety-stop') ok('stopping is called the right call', wins.some(w => /right call/.test(w.why)), wins);
}
function finishing(c, now, k, o = {}) {
  const ph = LAST(c), tests = [...new Set(c.phases[ph].criteria.filter(x => x.type === 'strength').flatMap(x => [].concat(x.test)))];
  return k.plan(c.id, now - 80 * DAY, [3, 2, 1].map(d => ({ at: now - d * DAY, during: 1, after: 1, nextMorning: 0 })), { phase: ph, phaseStartedAt: now - 60 * DAY, selfChecks: c.phases[ph].criteria.filter(x => x.type === 'selfCheck').map(x => ({ at: now - DAY, id: x.id, ok: true, yes: true, answer: 'yes', value: true })), strength: tests.map(test => ({ at: now - DAY, test, L: 20, R: 20 })),
    tests: c.phases[ph].criteria.filter(x => x.type === 'lsi').map(x => ({ at: now - DAY, test: x.test, L: 60, R: 60, method: 'sensor' })), finishApproval: { phase: ph, at: now - H, by: 'Synthetic physio' }, ...o });
}
const NAMES = Object.keys(FAMILIES);
export function run({ count = 1000, seed = 20261225, from = 0 } = {}) {
  const out = { count, seed, checks: 0, skipped: 0, failed: 0, families: Object.fromEntries(NAMES.map(n => [n, { scenarios: 0, checks: 0, failed: 0, examples: [] }])) };
  for (let i = from; i < from + count; i++) {
    const n = NAMES[i % NAMES.length], f = out.families[n]; f.scenarios++;
    const ok = (rule, good, detail) => { out.checks++; f.checks++; if (!good) { out.failed++; f.failed++; if (f.examples.length < 3) f.examples.push({ i, rule, detail }); } };
    try { FAMILIES[n](kit(rng((seed ^ Math.imul(i + 1, 0x9E3779B1)) >>> 0)), ok); } catch (e) { out.skipped++; if (f.examples.length < 3) f.examples.push({ i, rule: 'did not run', detail: String(e.message).slice(0, 200) }); }
  }
  return out;
}
const join = parts => parts.reduce((a, b) => { a.count += b.count; a.checks += b.checks; a.skipped += b.skipped; a.failed += b.failed; for (const n of NAMES) { const x = a.families[n], y = b.families[n]; x.scenarios += y.scenarios; x.checks += y.checks; x.failed += y.failed; x.examples = [...x.examples, ...y.examples].slice(0, 3); } return a; });
if (!isMainThread && workerData?.safetySim) parentPort.postMessage(run(workerData.safetySim));
else if (isMainThread && import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), opt = (x, d) => { const i = a.indexOf(x); return i < 0 ? d : a[i + 1]; }, nums = a.filter((x, i) => /^\d+$/.test(x) && !/^--/.test(a[i - 1] || '')).map(Number);
  const count = nums[0] || 100000, seed = nums[1] || 20261225, W = Math.max(1, Math.min(4, +opt('--workers', 2))), t0 = Date.now(), per = Math.ceil(count / W);
  const res = join(await Promise.all(Array.from({ length: W }, (_, i) => new Promise((yes, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { safetySim: { count: Math.min(per, count - i * per), seed, from: i * per } } }); w.on('message', yes); w.on('error', no); }))));
  console.log(`safety-sim: ${res.count} scenarios, seed ${seed}, ${res.checks} checks, ${res.failed} failed, ${res.skipped} not run, ${Math.round((Date.now() - t0) / 1000)} s, ${process.env.TZ || 'local time'}`);
  for (const [n, f] of Object.entries(res.families)) console.log(`${f.failed || f.examples.length ? 'FAIL' : 'ok  '} ${n}: ${f.scenarios} scenarios, ${f.checks} checks${f.examples.length ? `, ${f.failed} failed, e.g. ${JSON.stringify(f.examples[0]).slice(0, 400)}` : ''}`);
  if (opt('--json')) (await import('node:fs')).writeFileSync(opt('--json'), JSON.stringify({ ...res, tz: process.env.TZ || null }, null, 1));
  process.exitCode = res.failed || res.skipped ? 1 : 0;
}
