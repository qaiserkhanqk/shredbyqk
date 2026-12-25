// Regression tests for the ChatGPT "QK Health Master Prompt" review (docs/review/chatgpt-review-report-2026-12-12.md).
// Each case is the exact one the review described, so the fix cannot quietly come back. Fictional data only.
process.env.TZ = 'Asia/Dubai';
import * as BR from '../js/brain-report.js';
import * as BT from '../js/brain-today.js';
import { setExtra } from '../js/brain-checkin.js';
import * as personal from '../js/personal.js';
import { nextStep } from '../js/today.js';
import { LIB } from '../js/library.js';

let pass = 0, fail = 0;
const ok = (name, cond, info) => { if (cond) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info).slice(0, 400)); } };

/* ---- 02A Cycle privacy: the coach copy never carries cycle or pregnancy information ---- */
const NOW = Date.parse('2026-12-12T09:00:00');
const cycle = { status: 'natural', phase: 'menstrual', evidence: 'logged', starts: ['2026-11-11', '2026-12-10'], nextStart: '2027-01-08' };
const mk = () => {
  const S = { profile: { sex: 'female', age: 30, goal: 'muscle', name: 'Test' }, sessions: [], loads: [], readiness: [], moodLog: [] };
  S.moodLog.push({ day: '2026-12-11', at: Date.parse('2026-12-11T08:00:00'), mood: 3 }); S.moodLog = setExtra(S.moodLog, '2026-12-11', 'cramps', 3);
  for (let i = 1; i <= 12; i++) S.sessions.push({ at: Date.parse(`2026-12-${String(i).padStart(2, '0')}T18:00:00`), ex: 'squat', kg: 60, reps: 5 });
  return S;
};
const LEAK = /cycle|cramp|period|pregnan|iron-rich|Iron-rich|menstru/i;
{
  const S = mk();
  const rep = BR.buildReport(S, { now: NOW, cycle, bloods: {} }); BR.saveReport(S, rep);
  ok('local report keeps its private cycle card', rep.features.some(f => f.id === 'cycle') && S.dayBrain.reports['2026-12'].features.some(f => f.id === 'cycle'));
  for (const day of ['2026-12-11T09:00:00', '2026-12-12T09:00:00']) { const now = Date.parse(day); BT.applyToday(S, BT.decideToday(S, { now, cycle }), now); }
  const js = JSON.stringify(BT.brainForSync(S));
  ok('coach copy: no cycle, cramps, period or iron tip', !LEAK.test(js), js);
  ok('coach copy: still has the coach-visible training card', /"training"/.test(js), js);
  // Two profiles, identical except for private cycle inputs: same coach payload.
  const A = mk(), B = mk(); B.moodLog = []; B.moodLog.push({ day: '2026-12-11', at: Date.parse('2026-12-11T08:00:00'), mood: 3 });
  for (const [X, c] of [[A, cycle], [B, null]]) { BR.saveReport(X, BR.buildReport(X, { now: NOW, cycle: c, bloods: {} })); }
  const strip = x => JSON.stringify(x?.report?.features);
  ok('two profiles differing only in private inputs send the same report features', strip(BT.brainForSync(A)) === strip(BT.brainForSync(B)), [strip(BT.brainForSync(A)), strip(BT.brainForSync(B))]);
  // An old cached report saved before the fix is cleaned at send time.
  const old = mk(); old.dayBrain = { reports: { '2026-11': { title: 'November', lines: ['Sleep averaged 6 h'], features: [{ id: 'cycle', title: 'Cycle', headline: { label: 'Cycle length', text: '29 days' }, metrics: [] }] } } };
  ok('an old cached report loses its cycle card and sleep line on the way out', !/Cycle|Sleep/.test(JSON.stringify(BT.brainForSync(old))));
}
{
  // Pregnancy, with and without a coach "harder" lock.
  for (const locks of [null, { '2026-12-12': { intensity: 'harder' } }]) {
    const P = mk(); if (locks) P.dayBrain = { coach: { at: '2026-12-12', locks } };
    const d = BT.decideToday(P, { now: NOW, cycle: { status: 'pregnant' } }); BT.applyToday(P, d, NOW);
    const js = JSON.stringify(BT.brainForSync(P));
    ok(`pregnancy${locks ? ' + coach harder' : ''}: nothing in the coach copy names it`, !LEAK.test(js), js);
    if (locks) ok('…and the coach still sees the session was not raised', /Not raised: a safety or recovery flag today/.test(js), js);
  }
}
{
  // November's report cannot use a cycle that ended in December.
  const S = mk();
  const nov = BR.buildReport(S, { now: NOW, month: '2026-11', cycle, bloods: {} });
  const len = nov.features.find(f => f.id === 'cycle')?.metrics.find(m => m.label === 'Cycle length');
  ok('November report has no cycle length worked out from a December start', !len, nov.features.find(f => f.id === 'cycle'));
}
{
  // The irregular-periods flag is no longer sent.
  const src = await (await import('node:fs/promises')).readFile(new URL('../js/sync.js', import.meta.url), 'utf8');
  ok('sync.js sends cycle_flag: null only', /updateMe\(\{ cycle_flag: null \}\)/.test(src) && !/cycle_flag: S\.cycleFlag/.test(src));
}

/* ---- 02B One safe decision: illness rest is a hold on every screen ---- */
{
  const items = [['squat', 4, '6-8'], ['benchPress', 3, '8-10'], ['calfStretch', 2, '30s'], ['kneeRehab', 3, '10', null, 'Rehab · knee']];
  const hold = personal.combine({ level: 'rest', load: 0.9, setDelta: -1, hold: true }, { level: 'easy', load: 0.95, setDelta: 0 });
  ok('combine() keeps the hold', hold.hold === true);
  const out = personal.readyItems(items, hold, LIB).map(x => x[0]);
  ok('a hold leaves no loaded lifts, only stretches and rehab', !out.includes('squat') && !out.includes('benchPress') && out.includes('calfStretch') && out.includes('kneeRehab'), out);
  const base = { hour: 10, weekday: 2, plan: { days: [2] }, focus: 'train', readiness: null, workout: { name: 'Legs', minutes: 50, count: 5 } };
  const s1 = nextStep({ ...base, hold: 'Your check-in says rest today.', inProgress: { done: 3, total: 12 } });
  ok('Home on a hold with a half-done workout: rest, not "Continue workout"', s1.kind === 'hold' && s1.cta !== 'Continue workout' && s1.secondary === 'End workout', s1);
  const s2 = nextStep({ ...base, hold: 'Your check-in says rest today.' });
  ok('Home on a hold: no "Start workout" or "Train anyway"', s2.kind === 'hold' && !/Start|Train anyway/.test(`${s2.cta} ${s2.secondary}`), s2);
  ok('no hold: the workout is offered as before', nextStep(base).kind === 'workout');
}

/* ---- 02B Rehab: emergency signs stop the flow; 04E priority-1 faults are never softened ---- */
{
  const fs = await import('node:fs/promises');
  const app = await fs.readFile(new URL('../js/app.js', import.meta.url), 'utf8');
  // 25 Dec 2026 (Digital Twin brief, requirement 11): replaced with the safer assertion. Urgent signs (a hot, red,
  // swollen joint) now go to the same hard stop as emergency ones, so the code no longer names 'emergency' alone.
  const rf = await fs.readFile(new URL('../js/rehab-flow.js', import.meta.url), 'utf8');
  ok('emergency and urgent warning signs go to the hard stop', /if \(REASK_LEVELS\.includes\(level\)\) return showStop\(level, hit\);/.test(app) && /REASK_LEVELS = [^;]*'emergency'[^;]*'urgent'|REASK_LEVELS = [^;]*'urgent'[^;]*'emergency'/.test(rf + app));
  const ex = await fs.readFile(new URL('../js/exercises.js', import.meta.url), 'utf8');
  ok('the form model never demotes a priority-1 fault', /faults\.filter\(f => f\.priority === 1\)/.test(ex));
}


/* ---- 02C Honest inputs: one tap is one answer ---- */
{
  const R1 = await import('../js/readyone.js');
  const { perfSummary } = await import('../js/coachperf.js');
  const { gather } = await import('../js/brain-signals.js');
  const rough = R1.feelEntry('rough', NOW);
  ok('a one-tap Rough is marked as an estimate with its real answer', rough.est === true && rough.feel === 'rough' && rough.source === 'one-tap');
  ok('an entry saved before the flag (same numbers, no detail) still counts as an estimate', R1.isEstimate({ at: 1, feel: 'rough', sleepQ: 6, fatigue: 6, stress: 5, soreness: 6 }));
  ok('a detailed check-in is a real answer, even with the one-tap word kept on it', !R1.isEstimate({ at: 1, feel: 'rough', detailed: true, sleepQ: 6, fatigue: 6, stress: 5, soreness: 6 }));
  const S = { profile: { sex: 'male', age: 30 }, sessions: [], loads: [], moodLog: [], readiness: [rough] };
  const ps = perfSummary(S, NOW);
  ok('the coach summary does not show a one-tap as four ratings', !ps?.today && !(ps?.days || []).length, ps);
  const sig = gather(S, { now: NOW }).signals;
  ok('today\'s brain signal says what was tapped, with no invented baseline', sig.fatigue?.estimated && /feel rough/.test(sig.fatigue.say) && !sig.fatigue.baseline, sig.fatigue);
  S.readiness = [{ at: NOW, feel: 'rough', detailed: true, sleepQ: 3, fatigue: 2, stress: 2, soreness: 2 }];
  ok('a later detailed check-in supersedes it and keeps the original word', perfSummary(S, NOW)?.today?.fa === 2 && S.readiness[0].feel === 'rough');
}

/* ---- 02D Movement: the gait summary agrees with its numbers ---- */
{
  const { analyseGait, simulateWalker } = await import('../js/gait.js');
  const { addonsFor } = await import('../js/gaitplan.js');
  const run = farVis => analyseGait(Array.from({ length: 240 }, (_, i) => ({ t: i / 30 * 1000, px: simulateWalker(i / 30, { asym: false, farVis }) })), { mode: 'walk' });
  const one = run(0.4), titles = one.findings.map(f => f.title).join(' | ');
  ok('one leg seen: no "left and right well matched" claim', !/well matched|Balanced, efficient/.test(JSON.stringify(one.findings)), titles);
  ok('one leg seen: a metric with no value on either side is not marked in range', one.metrics.find(m => m.label === 'Step length').ok === null);
  ok('one leg seen: says only the left leg was seen', /Only your left leg/.test(titles));
  const both = run(1), bt = both.findings.map(f => f.title).join(' | ');
  ok('a red stance metric is never next to "all measures in range"', !/Balanced, efficient/.test(bt) && /Stance time outside/.test(bt), bt);
  ok('the "outside the typical range" note adds nothing to the plan', addonsFor(both).every(a => !/outside the typical range/.test(a.title)));
}

/* ---- 04F Voice: recording ids match what is said ---- */
{
  const fs = await import('node:fs/promises');
  const app = await fs.readFile(new URL('../js/app.js', import.meta.url), 'utf8');
  const studio = await fs.readFile(new URL('../js/studio.js', import.meta.url), 'utf8');
  ok('front and side "wrong view" cues have their own recordings', /'wrong_view_front'/.test(app) && /\['wrong_view_front', 'Face the camera for this one\.'\]/.test(studio));
  ok('rest cues use the fixed recording ids, with a separate cooldown key', !/id: 'rest(10|0)_'/.test(app) && /id: 'rest10', event:/.test(app) && /id: 'rest0', event:/.test(app));
  ok('every "Rest over" line says what Studio records', !app.includes("say('Rest over. Let") && !app.includes("say('Rest over. Next") && studio.includes("['rest0', 'Rest over. Go when you\\'re ready.']"));
  ok('the check-in line with a live number has no fixed recording id', !/on plan\. Keep showing up\.`, \{ id: 'checkin'/.test(app));
  const { toUrdu } = await import('../js/coach-ur.js');
  ok('the rest-over line has an Urdu version (with aap)', /آپ/.test(toUrdu("Rest over. Go when you're ready.") || ''));
}

console.log(`review-1212: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
