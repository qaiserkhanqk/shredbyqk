/**
 * Master brief 23 Dec 2026, section 12 case G: twin integrity. Independent regression checks.
 *
 * The founder's companion script (QK-Twin-Checks.mjs) was not supplied, so these fixtures were recreated from the
 * brief's own wording. Every check drives the REAL production modules in js/ (never a copy of their logic):
 *   js/twin/records.js   Shred's records → the review's inputs (completed workouts, daily observations)
 *   js/twin/core.js      snapshot, compare (7/28/90/365-day windows), month, results
 *   js/twin/lab-core.js  the joined-up week ("One plan for this week"), the monthly story, atDate
 *   js/twin/host.js      the live route the screen uses for sleep rows, and attach() (account switch)
 *   js/twin/twin-ui.js   owns the "Use this plan" button's handler (labOpts.onRespond). It needs a browser, so the
 *   js/twin/lab.js       handler and the words under the button are read as source text (static checks G01, G02, G07b).
 *   js/decision.js + js/plan-ledger.js   the service that does change today's actual work.
 *   js/evidence.js, js/workout-evidence.js, js/daily-inputs.js, js/bloods.js   the records behind them.
 *
 * Synthetic people only. Nothing here is an observed outcome. A GAP line is a disagreement with the brief's wanted
 * behaviour and stays failing until production changes; never bend a fixture to pass.
 *
 * Run: NODE_PATH=<node_modules> TZ=Asia/Dubai node tests/master12-g-twin.test.mjs   (and again with TZ=Asia/Karachi)
 * Prints PASS|GAP  <id>  <title>; exits 1 when any check is a GAP.
 */
import { readFileSync } from 'node:fs';
import { subjectOf, observationsFrom, sessionsFrom } from '../js/twin/records.js';
import { snapshot, compare, month, results, shift, needed, HISTORY_DAYS } from '../js/twin/core.js';
import { coordinated, story, atDate } from '../js/twin/lab-core.js';
import { attach, sleepRows } from '../js/twin/host.js';
import { dailyRow } from '../js/twin/bridge.js';
import { sleepByWakeDay, pickSleepSource } from '../js/daily-inputs.js';
import { recordOutcome } from '../js/workout-evidence.js';
import { sessionIndex, isDone } from '../js/evidence.js';
import { readResult, correctEntry } from '../js/bloods.js';
import * as LEDGER from '../js/plan-ledger.js';
import * as OPP from '../js/opportunity.js';
import { activityGate } from '../js/activity-gate.js';
import { LIB } from '../js/library.js';

let gaps = 0, count = 0;
function check(id, title, pass, observed) {
  count++; if (!pass) gaps++;
  console.log((pass ? 'PASS ' : 'GAP  ') + id + '  ' + title);
  if (!pass) console.log('     observed: ' + JSON.stringify(observed)?.slice(0, 900));
}
const info = (id, text) => console.log('INFO ' + id + '  ' + text);
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
console.log('master12 G · twin integrity · ' + zone);

const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const T = (k, h = 12) => new Date(`${k}T00:00:00`).getTime() + h * 3600e3; // local wall clock on the machine's own zone
const DAY = '2026-12-23', NOW = T(DAY, 15);
const set = (at, ex, x = {}) => ({ at, ex, reps: 8, kg: 40, ...x });
const view = (S, day = DAY, now = NOW) => {
  const subject = subjectOf(S);
  return snapshot({ subject, day, consent: true, rows: observationsFrom(S, { subject, day, now }), sessions: sessionsFrom(S, { subject, day, lib: LIB, now }) });
};

/* ---------- 1. "Use this plan" ---------- */
{
  // G01: the button's live handler. js/twin/twin-ui.js labOpts.onRespond is what js/twin/lab.js calls on a tap.
  const ui = src('js/twin/twin-ui.js'), at = ui.indexOf('onRespond: (choice, co) =>'), body = at < 0 ? '' : ui.slice(at, ui.indexOf('\n    },', at));
  const line = ui.slice(0, at).split('\n').length;
  const writesPlan = /applyTime|applyToday|plan-ledger|LEDGER\.|PLAN\.|planChange|\.plan\b|timeCap|decision/i.test(body);
  // 23 Dec 2026, deliberate change on QK's answer ("Rename it"): the button no longer says "Use this plan". It says
  // "Save as my choice" and records the choice only. G01 now checks the promise and the action agree: either the label
  // makes no claim to use or apply a plan, or the handler really writes the plan. A label that promises more fails.
  const labSrc = src('js/twin/lab.js'), acceptLabel = labSrc.match(/\['accept', '([^']*)'/)?.[1] || '';
  const claimsPlan = /\b(use|apply|start|switch to)\b.*\bplan\b/i.test(acceptLabel);
  check('G01', 'the accept button never promises a plan change the handler does not make', at >= 0 && !!acceptLabel && (!claimsPlan || writesPlan),
    { file: 'js/twin/lab.js', label: acceptLabel, claimsPlan, writesPlan, note: 'records the choice in S.twin.responses only; the label now says so' });
  // G02: containment that exists today: the words under the button say truthfully that the plan did not change.
  const lab = src('js/twin/lab.js');
  check('G02', 'while it changes nothing, the words under the accept button say the training plan is unchanged', /\['accept', '[^']*', 'Saved as your choice for this week\. Your training plan itself is unchanged/.test(lab), { found: lab.match(/\['accept', '[^']*', '[^']*'/)?.[0] || null });
  // G02b: one tap, one record. A second tap on the same suggestion should not add a second record.
  const dedupes = /responses\.(some|find|filter)|already|opId/.test(body);
  check('G02b', 'a second tap on the accept button for the same suggestion is recorded once', dedupes, { file: 'js/twin/twin-ui.js', line, note: 'each tap appends a row to S.twin.responses (last 20 kept); nothing stops a duplicate' });
}
{
  // G03: the service that owns today's actual work changes it once (duplicate tap, replay after a restart).
  let D = null; try { D = await import('../js/decision.js'); } catch (e) { check('G03', 'js/decision.js loads', false, { error: String(e.message) }); }
  if (D) {
    const n0 = new Date(2026, 11, 23, 9, 0).getTime(), d0 = OPP.todayKey(n0);
    const fresh = () => ({ profile: { exSafety: { answeredAt: n0 - 1 } }, plan: { days: [1, 3, 5], minutes: 45 }, sessions: [] });
    const session = (o = {}) => ({ id: `${d0}:plan:0`, planned: true, minutes: 45, fullMinutes: 45, exercises: 6, started: false, done: false, ...o });
    const ctx = (S, o = {}) => ({ now: n0 + 1000, day: d0, account: 'u1', planRev: '7.1', gate: activityGate(S, { now: n0 }), session: session(), items: [{ id: 'squat', sets: 4 }], ...o });
    let S = fresh(); const r = D.timeProposal(S, 20, ctx(S));
    const a = D.applyTime(S, r.proposal, 'accept', ctx(S)), b = D.applyTime(S, r.proposal, 'accept', ctx(S));
    S = JSON.parse(JSON.stringify(S));
    const c = D.applyTime(S, JSON.parse(JSON.stringify(r.proposal)), 'accept', ctx(S));
    const accepts = S.decision.log.filter(x => x.decision === 'accept').length;
    check('G03', 'the plan service changes today\'s actual work once: duplicate tap and replay after restart give one change', a.ok && !a.already && b.already === true && c.already === true && accepts === 1 && S.timeCap?.mins === 20 && OPP.exceptionOn(S, d0)?.prescribed === 45,
      { first: a.ok, second: b.already, afterRestart: c.already, accepts, cap: S.timeCap?.mins });
    // G04: only ELIGIBLE work changes: a session already started or done is refused, and nothing is written.
    const S1 = fresh(), p1 = D.timeProposal(S1, 20, ctx(S1)).proposal;
    const started = D.applyTime(S1, p1, 'accept', ctx(S1, { session: session({ started: true }) }));
    const S2 = fresh(), p2 = D.timeProposal(S2, 20, ctx(S2)).proposal;
    const done = D.applyTime(S2, p2, 'accept', ctx(S2, { session: session({ done: true }) }));
    check('G04', 'work already started or finished is not eligible: refused, nothing written', started.ok === false && started.reason === 'started' && done.ok === false && done.reason === 'done' && !S1.timeCap && !S2.timeCap, { started, done, cap1: S1.timeCap, cap2: S2.timeCap });
  }
  // G04b: the versioned ledger itself: the same operation delivered twice is one change; completed work never changes.
  const plan = { version: 1, sessions: [{ id: '2026-12-23:gym-a', date: '2026-12-23', minutes: 45, items: [{ id: 'squat', sets: 4 }] }, { id: '2026-12-21:gym-a', date: '2026-12-21', minutes: 45, items: [{ id: 'squat', sets: 4 }] }] };
  let L = LEDGER.createLedger(plan, ['2026-12-21:gym-a']);
  const pr = LEDGER.propose(L, { opId: 'op1', op: 'shorten', sessionId: '2026-12-23:gym-a', scope: 'session', from: { minutes: 45 }, to: { minutes: 20 }, now: 1 });
  const d1 = LEDGER.decide(pr.L, pr.id, 'accept', { opId: 'op1:accept', now: 2, planVersion: 1 }), d2 = LEDGER.decide(d1.L, pr.id, 'accept', { opId: 'op1:accept', now: 3, planVersion: 1 });
  const prDone = LEDGER.propose(L, { opId: 'op2', op: 'shorten', sessionId: '2026-12-21:gym-a', scope: 'session', from: { minutes: 45 }, to: { minutes: 20 }, now: 1 });
  const dDone = LEDGER.decide(prDone.L, prDone.id, 'accept', { opId: 'op2:accept', now: 2, planVersion: 1 });
  check('G04b', 'plan ledger: one accepted change for a repeated operation; a completed session is refused', d1.ok && d2.already === true && d2.L.log.length === 1 && LEDGER.weeklyTotals(d1.L).minutes === 65 && dDone.ok === false && dDone.reason === 'started',
    { once: d2.already, log: d2.L.log.length, minutes: LEDGER.weeklyTotals(d1.L).minutes, completed: dDone.reason });
}

/* ---------- 2. A no-plan state offers no imaginary sessions ---------- */
const slipRows = subject => { const rows = []; for (let i = 0; i < 14; i++) { const d = shift(DAY, -i); rows.push(dailyRow(subject, d, 'sleep', i < 7 ? 360 : 450, 'device', 'sleep-wearable'), dailyRow(subject, d, 'mood', i < 7 ? 2 : 4, 'manual', 'mood-1to5')); } return rows; };
{
  // No plan and no workout at all, but sleep and mood both slipped: the joined-up week still appears (two signals).
  const s = snapshot({ subject: 'x', day: DAY, consent: true, rows: slipRows('x'), sessions: [] }), co = coordinated(s);
  check('G05', 'no plan, no workouts: the joined-up suggestion names no sessions to keep or shorten', !!co && !co.steps.some(x => /session|workout|exercise/i.test(x)), { steps: co?.steps });
  check('G05b', 'no plan, no workouts: the monthly story claims no training', story(s).win === null && /quiet month/i.test(story(s).headline), story(s));
  let D = null; try { D = await import('../js/decision.js'); } catch {}
  if (D) {
    const S = { profile: {}, sessions: [] }, n0 = T(DAY, 9), g = activityGate(S, { now: n0 });
    const d = D.decide(S, { now: n0, day: DAY, member: 'u1', planRev: '0', gate: g, brain: null, session: null, step: null, checkin: null });
    const tp = D.timeProposal(S, 20, { now: n0, day: DAY, account: 'u1', planRev: '0', gate: g, session: null });
    check('G06', 'no session planned today: the twin line says so and a shorter session cannot be proposed', /No session planned today/.test(D.forTwin(d)?.line || '') && tp.ok === false && tp.reason === 'no-session' && !S.decision?.pending, { line: D.forTwin(d)?.line, proposal: tp });
  }
  // G07: someone who trains without a plan (workouts logged, nothing planned). lab-core is not told whether a plan
  // exists, so the wording still says "planned sessions".
  const adhoc = [{ subject: 'x', id: 'w1', day: shift(DAY, -2), ok: true, sport: 'gym', groups: ['Quads'], minutes: 30, effort: 5, feel: 'clear' }];
  const co2 = coordinated(snapshot({ subject: 'x', day: DAY, consent: true, rows: slipRows('x'), sessions: adhoc }));
  const lc = src('js/twin/lab-core.js'), knowsPlan = /export function coordinated\(s,\s*\{?[^)]*plan/.test(lc);
  check('G07', 'workouts logged but nothing planned: the suggestion does not speak of "planned sessions"', knowsPlan || !co2?.steps.some(x => /planned sessions/i.test(x)), { steps: co2?.steps, file: 'js/twin/lab-core.js', fn: 'coordinated', note: 'takes only the snapshot; js/twin/twin-ui.js labOpts does not pass whether a plan exists' });
}

/* ---------- 3. A safety stop is never a completed workout ---------- */
{
  const w = { opportunityId: '2026-12-22:am', workoutDay: '2026-12-22', workoutSlot: 'am', workoutId: 'w-stop' };
  const mk = status => { const S = { sessions: [set(T('2026-12-22', 7), 'squat', w), set(T('2026-12-22', 7.1), 'squat', w)], opportunities: [] }; recordOutcome(S, w, status, T('2026-12-22', 7.2)); return S; };
  const stop = mk('safety-stop'), s = view(stop), idx = sessionIndex(stop, '2026-12-22', '2026-12-22', { now: NOW })['2026-12-22'] || [];
  check('G08', 'a workout stopped for a warning sign is not counted as a completed workout in the twin', s.sessions.length === 0 && month(s).sessions === 0 && story(s).win === null, { sessions: s.sessions.map(x => x.id), month: month(s).sessions, win: story(s).win });
  check('G08b', 'the evidence record gives the same answer (outcome safety-stop, not done), and its sets stay in the log', idx.length === 1 && idx[0].outcome === 'safety-stop' && !isDone(idx[0].outcome) && stop.sessions.length === 2, { idx: idx.map(x => x.outcome), sets: stop.sessions.length });
  // Negative control: the same sets finished normally are one completed workout.
  const fin = view(mk('completed'));
  check('G08c', 'control: the same sets with a normal finish are one completed workout', fin.sessions.length === 1 && month(fin).sessions === 1, { sessions: fin.sessions.length });
  // A stop recorded on another workout does not remove this one.
  const other = mk('completed'); recordOutcome(other, { ...w, opportunityId: '2026-12-22:pm', workoutSlot: 'pm', workoutId: 'w-else' }, 'safety-stop', T('2026-12-22', 18));
  check('G08d', 'control: a stop on a different workout leaves this one counted', view(other).sessions.length === 1, { sessions: view(other).sessions.map(x => x.id) });
  info('G08e', 'not scored: a workout with sets and no finish record ("started"), or one ended early ("stopped", "interrupted"), is still listed by js/twin/records.js sessionsFrom as a completed workout. Only the safety stop is excluded.');
}

/* ---------- 4. Two workouts on one day ---------- */
const twoADay = (a, b, idB = 'w-b') => ({ sessions: [set(T('2026-12-22', 7), 'squat', { workoutId: 'w-a', workoutDay: '2026-12-22' }), set(T('2026-12-22', 18), 'deadlift', { workoutId: idB, workoutDay: '2026-12-22' })],
  workouts: [{ at: T('2026-12-22', 7.6), day: '2026-12-22', workoutId: 'w-a', minutes: a }, { at: T('2026-12-22', 19), day: '2026-12-22', workoutId: idB, minutes: b }] });
for (const [id, a, b] of [['G09', 30, 45], ['G10', 30, 30]]) {
  const s = view(twoADay(a, b)), m = month(s), load = s.rows.filter(r => r.key === 'load');
  check(id, `${a} + ${b} minutes on one day is two sessions and ${a + b} minutes in total`, s.sessions.length === 2 && s.sessions.map(x => x.minutes).join() === `${a},${b}` && m.sessions === 2 && m.minutes === a + b && m.timed === 2 && load.length === 1 && load[0].value === a + b && s.conflicts === 0,
    { sessions: s.sessions.map(x => [x.id, x.minutes]), month: [m.sessions, m.minutes, m.timed], load: load.map(r => r.value), conflicts: s.conflicts });
}
{
  // Negative controls: the sum must not double count.
  const S = twoADay(30, 30); S.workouts.push({ ...S.workouts[1], at: T('2026-12-22', 19.5) }); // the same workout's row delivered twice
  const s = view(S);
  check('G11', 'control: a timer row repeated for the same workout counts once (still 60, not 90)', month(s).minutes === 60 && s.rows.find(r => r.key === 'load')?.value === 60, { minutes: month(s).minutes, load: s.rows.filter(r => r.key === 'load').map(r => r.value) });
  const L = twoADay(30, 45); L.workouts = [{ day: '2026-12-22', minutes: 70 }]; // an older, day-keyed timer row
  const sl = view(L);
  check('G12', 'control: an older day-level timer row shared by two workouts is not split or copied (minutes unknown per workout)', sl.sessions.length === 2 && sl.sessions.every(x => x.minutes === null) && sl.rows.find(r => r.key === 'load')?.value === 70, { sessions: sl.sessions.map(x => x.minutes), load: sl.rows.filter(r => r.key === 'load').map(r => r.value) });
  const one = view({ sessions: [set(T('2026-12-22', 7), 'squat', { workoutId: 'w-a', workoutDay: '2026-12-22' })], workouts: [{ day: '2026-12-22', workoutId: 'w-a', minutes: 30 }] });
  check('G12b', 'control: one 30-minute workout is one session and 30 minutes', one.sessions.length === 1 && month(one).minutes === 30, { m: month(one) });
}

/* ---------- 5. 730 comparable nights: two complete 365-day windows ---------- */
const nightsFor = n => { const nights = {}; for (let i = 0; i < n; i++) { const d = shift(DAY, -i); nights[shift(d, -1)] = { end: T(d, 6), asleepMin: 420 + (i % 3) * 10 }; } return nights; };
const method = (d, sel) => (sel === 'recorded' ? 'sleep-wearable' : 'sleep-checkin');
{
  const by = sleepByWakeDay({ health: { data: { nights: nightsFor(730) } } }, { now: NOW });
  const all = by.recorded.map(x => dailyRow('local', x.day, 'sleep', Math.round(x.h * 60), 'device', 'sleep-wearable'));
  const c = compare(snapshot({ subject: 'local', day: DAY, consent: true, rows: all }), 'sleep', 365);
  check('G13', '730 comparable nights give two complete 365-day windows (js/twin/core.js compare)', HISTORY_DAYS === 730 && by.recorded.length === 730 && c.now.count === 365 && c.before.count === 365 && c.withheld === null && c.delta !== null, { nights: by.recorded.length, now: c.now, before: c.before, withheld: c.withheld });
  // The live route: js/twin/twin-ui.js passes sleep through js/twin/host.js sleepRows before the snapshot.
  const live = sleepRows('local', DAY, by, pickSleepSource, method), cl = compare(snapshot({ subject: 'local', day: DAY, consent: true, rows: live }), 'sleep', 365);
  check('G14', 'the live route passes those 730 nights to the review (js/twin/host.js sleepRows)', live.length === 730 && cl.withheld === null, { rowsPassed: live.length, of: 730, comparison: cl.withheld, file: 'js/twin/host.js', fn: 'sleepRows', line: 11, cause: 'inside() keeps only the last 55 days (shift(day, -54))' });
  const c90 = compare(snapshot({ subject: 'local', day: DAY, consent: true, rows: live }), 'sleep', 90);
  check('G14b', 'the live route allows the 90-day sleep comparison as well', c90.withheld === null, { now: c90.now.count, before: c90.before.count, needed: needed('sleep', 90), withheld: c90.withheld });
}
{
  // Shorter history: 400 nights. The earlier year is incomplete, so the comparison is withheld with the count.
  const by = sleepByWakeDay({ health: { data: { nights: nightsFor(400) } } }, { now: NOW });
  const c = compare(snapshot({ subject: 'local', day: DAY, consent: true, rows: by.recorded.map(x => dailyRow('local', x.day, 'sleep', Math.round(x.h * 60), 'device', 'sleep-wearable')) }), 'sleep', 365);
  check('G15', 'shorter history (400 nights): the 365-day comparison is withheld with the count, never a change figure', c.delta === null && c.before.count === 35 && /35 of 261/.test(c.withheld || ''), { before: c.before, withheld: c.withheld, delta: c.delta });
}

/* ---------- 6. Duplicate imports, missing dates, a later correction ---------- */
{
  const rows = Array.from({ length: 14 }, (_, i) => dailyRow('x', shift(DAY, -i), 'steps', 8000 + i, 'device', 'steps-day'));
  const once = snapshot({ subject: 'x', day: DAY, consent: true, rows }), twice = snapshot({ subject: 'x', day: DAY, consent: true, rows: [...rows, ...rows] });
  const S = { sessions: [set(T('2026-12-22', 7), 'squat', { workoutId: 'w-a' }), set(T('2026-12-22', 7), 'squat', { workoutId: 'w-a' }), set(T('2026-12-22', 7.2), 'squat', { workoutId: 'w-a' })] };
  // The same night delivered twice under two labels (a re-import): one wake day, one night, the copy dropped.
  const dupNight = nightsFor(10); dupNight[DAY] = { ...dupNight[shift(DAY, -1)] };
  const by = sleepByWakeDay({ health: { data: { nights: dupNight } } }, { now: NOW });
  check('G16', 'duplicate imports: the same rows twice count once; the same workout twice is one session; a night imported twice is one night', twice.rows.length === once.rows.length && twice.conflicts === 0 && compare(twice, 'steps', 7).now.avg === compare(once, 'steps', 7).now.avg && view(S).sessions.length === 1 && by.recorded.length === 10 && by.dropped.duplicate === 1,
    { rows: [once.rows.length, twice.rows.length], conflicts: twice.conflicts, sessions: view(S).sessions.length, nights: by.recorded.length, dropped: by.dropped });
  // A second, different value for the same day and measure is a conflict: withheld, never averaged or summed.
  const clash = snapshot({ subject: 'x', day: DAY, consent: true, rows: [...rows, dailyRow('x', DAY, 'steps', 12345, 'device', 'steps-day')] });
  check('G16b', 'two different values for one day are withheld (not averaged, not added)', clash.conflicts === 1 && !clash.rows.some(r => r.day === DAY && r.key === 'steps'), { conflicts: clash.conflicts });
}
{
  // Missing dates: 28 days with 10 days unrecorded. Counts say so; a missing date is never read as 0.
  const rows = []; for (let i = 0; i < 56; i++) if (!(i >= 5 && i < 15)) rows.push(dailyRow('x', shift(DAY, -i), 'steps', 9000, 'device', 'steps-day'));
  const s = snapshot({ subject: 'x', day: DAY, consent: true, rows }), c = compare(s, 'steps', 28);
  const gap = atDate(s, 'steps', shift(DAY, -6)); // 5 to 14 days ago are missing; the nearest earlier reading is 9 days before
  check('G17', 'missing dates stay missing: coverage is counted, a date with no reading has no value (never 0)', c.now.count === 18 && c.now.avg === null && c.delta === null && /18 of 20/.test(c.withheld || '') && gap === null && !s.rows.some(r => r.value === 0), { now: c.now, withheld: c.withheld, gapDate: gap });
}
{
  // A report corrected later: HbA1c typed as 7.9 %, corrected to 5.9 % the next week. Only the corrected value is used.
  const at = T('2026-11-10', 9), bad = readResult({ id: 'hba1c', value: '7.9', unit: '%', at }), good = readResult({ id: 'hba1c', value: '5.9', unit: '%', at });
  const okRead = bad?.ok !== false && good?.ok !== false, e1 = bad.entry || bad, e2 = good.entry || good;
  const before = [e1], after = correctEntry(before, e1, e2, T('2026-11-17', 9));
  const vb = results(view({ longevity: { bloods: before } }), 'a1c'), va = results(view({ longevity: { bloods: after } }), 'a1c');
  check('G18', 'a result corrected later: the review shows the corrected value once and the old one nowhere', okRead && vb.length === 1 && vb[0].value === 7.9 && va.length === 1 && va[0].value === 5.9 && after.length === 2, { read: okRead, before: vb.map(r => r.value), after: va.map(r => r.value), kept: after.length });
  // Two live, different values for the same specimen (no correction made): held back, not guessed.
  const held = results(view({ longevity: { bloods: [e1, { ...e2 }] } }), 'a1c');
  check('G18b', 'two different live values for the same sample are both held back until the person resolves them', held.length === 0, { shown: held.map(r => r.value) });
}

/* ---------- 7. A session spanning midnight ---------- */
{
  const stamp = { workoutId: 'w-night', workoutDay: '2026-12-21' };
  const S = { sessions: [set(T('2026-12-21', 23.6), 'squat', stamp), set(T('2026-12-22', 0.3), 'benchPress', stamp)], workouts: [{ day: '2026-12-21', workoutId: 'w-night', minutes: 50 }] };
  const s = view(S);
  check('G19', 'a workout that runs past midnight is one session on its start day with its minutes', s.sessions.length === 1 && s.sessions[0].day === '2026-12-21' && s.sessions[0].minutes === 50 && month(s).days === 1 && month(s).minutes === 50, { sessions: s.sessions.map(x => [x.id, x.day, x.minutes]), zone });
  // Older sets with a workout id but no stamped day: still one session (the day of its first set).
  const old = view({ sessions: [set(T('2026-12-21', 23.6), 'squat', { workoutId: 'w-old' }), set(T('2026-12-22', 0.3), 'benchPress', { workoutId: 'w-old' })] });
  check('G19b', 'without a stamped start day it is still one session, dated by its first set', old.sessions.length === 1 && old.sessions[0].day === '2026-12-21', { sessions: old.sessions.map(x => [x.id, x.day]) });
}

/* ---------- 8. Account switching ---------- */
{
  const A = { ownerUid: 'synthetic-a', sessions: [set(T('2026-12-22', 7), 'squat', { workoutId: 'w-a' })], food: { steps: { '2026-12-22': 9000 } } }, B = { ownerUid: 'synthetic-b' };
  const sa = subjectOf(A), sb = subjectOf(B);
  const rowsA = observationsFrom(A, { subject: sa, day: DAY, now: NOW }), sessA = sessionsFrom(A, { subject: sa, day: DAY, lib: LIB });
  const asB = snapshot({ subject: sb, day: DAY, consent: true, rows: rowsA, sessions: sessA });
  check('G20', 'account switch: one person\'s rows and workouts never enter another person\'s review', sa !== sb && !/synthetic/.test(sa) && rowsA.length === 1 && sessA.length === 1 && asB.rows.length === 0 && asB.sessions.length === 0, { sa, sb, rows: asB.rows.length, sessions: asB.sessions.length });
  let who = sa, acted = 0, drawn = 0, opts = null;
  const ctx = { enabled: true, consent: true, subject: sa, day: DAY, observations: rowsA, sessions: sessA, isCurrent: id => id === who, openReview: () => acted++ };
  attach(null, ctx, {}, (_, __, o) => { drawn++; opts = o; return () => {}; }, {});
  opts?.onAction?.(); who = sb; opts?.onAction?.();
  let late = 0; attach(null, ctx, {}, () => { late++; return () => {}; }, {});
  let noConsent = 0; attach(null, { ...ctx, consent: false, isCurrent: () => true }, {}, () => { noConsent++; return () => {}; }, {});
  check('G20b', 'after the switch the open review refuses further actions and will not draw the first person again', drawn === 1 && acted === 1 && late === 0 && noConsent === 0, { drawn, acted, late, noConsent });
}

console.log(`\nmaster12 G: ${count - gaps} PASS, ${gaps} GAP of ${count}`);
process.exit(gaps ? 1 : 0);
