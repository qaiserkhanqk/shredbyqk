// Movement training checks (2026-12-10): synthetic pose sets through the real rep engine, the new checks, rehab range
// tests, Performance Lab rule tables and golden drafts, and the Combine (CMJ, sprint, change of direction) scoring.
// Run: node tests/motion-train.test.mjs   (UPDATE_GOLDEN=1 rewrites tests/golden/perflab-drafts.json)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { evaluate, summarise } from '../tools/eval-motion.mjs';
import { makeRangeTest } from '../tools/lib/motion-synth.mjs';
import { lockStep, LOCK_MISS } from '../js/lockon.js';
import { spineBend3d } from '../js/arlive.js';
import { runRomTest, ROM_TESTS } from '../js/rom.js';
import { SENSOR_TESTS } from '../js/limb.js';
import { tableEntry } from '../js/tracker-table.js';
import { RULE, kindOfFault, TEST_LIMITS } from '../js/correctives-rules.js';
import { MAYBE as FIX_TEXT } from '../js/liftfix.js';
import * as WL from '../js/weaklinks.js';
import * as P from '../js/perflab.js';
import { RULES as PL_RULES, WEAK_LINK, RETEST, FINDINGS, BANNED } from '../js/perflab-rules.js';
import { TESTS, SPORT_TESTS, scoreTest, profile } from '../js/combine/combine.js';
import { LIB } from '../js/library.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
const DAY = 864e5, NOW = Date.UTC(2026, 11, 10, 9);

/* ---------- Small pieces ---------- */
ok('lockStep counts up on a clear frame', lockStep(5, true) === 6);
ok('lockStep takes a few frames off on an unclear one', lockStep(10, false) === 10 - LOCK_MISS && lockStep(2, false) === 0);
const J = (x, y, z) => ({ x, y, z });
const upright = { hips: J(0, 1, 0), spine: J(0, 1.3, 0), neck: J(0, 1.6, 0), lAnkle: J(0, 0.1, 0), lToe: J(0, 0.05, 0.15) };
ok('spine bend: straight back reads about 0', Math.abs(spineBend3d(upright)) < 0.5, spineBend3d(upright));
const rounded = { ...upright, neck: J(0, 1.55, 0.15) };
ok('spine bend: rounding towards the toes is +', spineBend3d(rounded) > 20, spineBend3d(rounded));
const arched = { ...upright, neck: J(0, 1.55, -0.15) };
ok('spine bend: arching back is −', spineBend3d(arched) < -20, spineBend3d(arched));
ok('spine bend: no joints, no number', spineBend3d({}) == null);

/* ---------- New checks are wired end to end ---------- */
for (const id of ['sq_round', 'rdl_round', 'rdl_arch']) ok(`${id} has fix text`, !!FIX_TEXT[id]);
ok('rdl_arch feeds the pelvic-tilt weak link', kindOfFault('rdl_arch') === 'pelvicTilt');
for (const id of ['hipInternalRotation', 'thoracicRotation']) {
  ok(`${id} camera test exists`, !!ROM_TESTS[id]);
  ok(`${id} tracker table entry`, tableEntry({ romId: id }) != null, tableEntry({ romId: id }));
}
ok('hip turn-in phone test exists', !!SENSOR_TESTS.hipInternalRotation);
ok('rotation limits set', TEST_LIMITS.hipIRDeg > 0 && TEST_LIMITS.thoracicRotDeg > 0 && TEST_LIMITS.rotSideGapDeg > 0);
ok('hipIR and thoracicRot are weak links', !!RULE.hipIR && !!RULE.thoracicRot);

// Range tests on synthetic people: about the right angle, both sides.
for (const [test, rom, peak] of [['hipIR', 'hipInternalRotation', 35], ['thoracicRot', 'thoracicRotation', 45]]) for (const side of ['L', 'R']) {
  const fr = makeRangeTest({ test, peak, side, cam: { yaw: 0, dist: 2.2, height: test === 'hipIR' ? 0.7 : 0.45 } });
  const r = await runRomTest(rom, fr.map(f => ({ t: f.t, px: f.px })));
  ok(`${rom} ${side}: about ${peak}° (within 4°)`, r.ok && Math.abs(r[side] - peak) <= 4, r);
}
// The weak-link reader picks them up: one side low, or sides far apart.
const S = { profile: {}, sessions: [], rehab: { intake: { results: [
  { test: 'hipInternalRotation', at: NOW - DAY, L: 22, R: 38 }, { test: 'thoracicRotation', at: NOW - DAY, L: 50, R: 48 }] } } };
const obs = WL.collect(S, LIB, NOW);
ok('hip turn-in 22° vs 38°: seen', obs.some(o => o.kind === 'hipIR' && o.seen), obs);
ok('upper-back turn 50°/48°: not seen', obs.some(o => o.kind === 'thoracicRot' && !o.seen), obs);

/* ---------- Synthetic pose sets through the rep engine (quick grid) ---------- */
const res = summarise(evaluate({ quick: true, patterns: ['squat', 'rdl', 'press', 'pushUp', 'hipThrust'] }));
for (const p of res.rows) {
  ok(`${p.pattern}: false alarms on clean reps under 5%`, p.falseAlarm < 5, p);
  ok(`${p.pattern}: counts at least 90% of sets exactly`, p.countExact >= 90, p);
}
const fault = (pattern, kind) => res.faults.find(f => f.pattern === pattern && f.fault === kind);
ok('squat valgus: severe caught', (fault('squat', 'valgus')?.severe ?? 0) >= 50, fault('squat', 'valgus'));
ok('rdl arch: moderate caught', (fault('rdl', 'arch')?.moderate ?? 0) >= 75, fault('rdl', 'arch'));
ok('hip thrust arch: moderate caught', (fault('hipThrust', 'arch')?.moderate ?? 0) >= 75, fault('hipThrust', 'arch'));
ok('press side lean (safety): moderate caught', (fault('press', 'sideLean')?.moderate ?? 0) >= 90, fault('press', 'sideLean'));
ok('lumbar rounding marked as needing 3D tracking', /arkit/.test(fault('rdl', 'round')?.note || ''), fault('rdl', 'round'));
const ark = summarise(evaluate({ quick: true, patterns: ['squat', 'rdl'], tracker: 'arkit' }));
for (const p of ark.rows) ok(`ARKit ${p.pattern}: false alarms under 5%`, p.falseAlarm < 5, p);
const fa = (pattern, kind) => ark.faults.find(f => f.pattern === pattern && f.fault === kind);
ok('ARKit rdl rounding (safety): moderate and severe caught', fa('rdl', 'round')?.moderate >= 90 && fa('rdl', 'round')?.severe >= 90, fa('rdl', 'round'));
ok('ARKit squat rounding (safety): severe mostly caught', fa('squat', 'butt')?.severe >= 60, fa('squat', 'butt'));

/* ---------- Combine: every scored test, at every band edge ---------- */
for (const [id, t] of Object.entries(TESTS)) for (const sex of ['m', 'f']) {
  const b = t.bands?.[sex]; if (!b) { ok(`${id} ${sex}: no bands, not scored`, scoreTest(id, 1, sex) === null); continue; }
  ok(`${id} ${sex}: band edges score 25/50/75/100`, b.map(v => scoreTest(id, v, sex)).join() === '25,50,75,100', b.map(v => scoreTest(id, v, sex)));
  const worse = t.higher ? b[0] - Math.abs(b[1] - b[0]) : b[0] + Math.abs(b[1] - b[0]);
  ok(`${id} ${sex}: a band below developing scores 0`, scoreTest(id, worse, sex) === 0, scoreTest(id, worse, sex));
  const better = t.higher ? b[3] * 1.2 : b[3] * 0.8;
  ok(`${id} ${sex}: past elite stays 100`, scoreTest(id, better, sex) === 100);
}
for (const sport of Object.keys(SPORT_TESTS)) for (const id of SPORT_TESTS[sport].split(' ')) ok(`${sport}: ${id} is a known test`, !!TESTS[id]);
const pr = profile({ sport: 'football', role: 'cb', sex: 'm', age: 22, mode: 'full',
  results: { cmj: { value: 44 }, fly10: { value: 30 }, s505: { value: 2.5 }, slHop: { L: 30, R: 22 } } });
ok('Combine: a leg gap over 15% comes first', !pr.limiter || pr.limiter.test === 'slHop', pr.limiter);

/* ---------- Performance Lab: every rule fires on a crafted sample, and golden drafts ---------- */
const SAMPLES = {
  'squat clean': ['squat', {}],
  'squat faults': ['squat', { kneeL: 70, kneeR: 92, hipAddL: 18, ankleR: 20, trunkLean: 52 }],
  'squat left ankle': ['squat', { ankleL: 19 }],
  'sprint clean': ['sprint', {}],
  'sprint faults': ['sprint', { hipL: 60, hipR: 78, kneeL: 95, kneeR: 112, trunkLean: 10 }],
  'bowling clean': ['bowling', {}],
  'bowling faults': ['bowling', { sideBend: 46, separation: 12, elbowFlag: 18 }],
  'kick faults': ['kick', { separation: 12, hipAddR: 16 }],
  'other': ['other', {}],
  'sprint low drive only': ['sprint', { hipL: 60, hipR: 62 }],
  'sprint slow-motion overstride (Deep analysis)': ['sprint', { running: { overstrideCm: 38, shinDeg: 16, contactMs: 130 } }],
};
const fired = new Set(), drafts = {};
for (const [name, [preset, v]] of Object.entries(SAMPLES)) {
  const report = P.buildReport(P.sampleResult(preset, v), { preset });
  const d = P.draftFor(report, { lib: LIB, now: NOW });
  for (const f of [...d.findings, ...d.coachFlags]) fired.add(f.rule);
  ok(`${name}: ${FINDINGS.min}–${FINDINGS.max} findings`, d.findings.length >= FINDINGS.min && d.findings.length <= FINDINGS.max, d.findings.length);
  // A positive line never sits next to a fault it contradicts, and 'nothing needs changing' only when nothing fired.
  if (d.findings.some(f => !f.rule.startsWith('good:'))) ok(`${name}: no 'nothing needs changing' line beside a finding`, !d.findings.some(f => f.rule === 'good:maintain'));
  const sooner = d.findings.some(f => f.priority === 1);
  ok(`${name}: retest in ${sooner ? RETEST.soonerDays : RETEST.days} days`, d.retestAt === NOW + (sooner ? RETEST.soonerDays : RETEST.days) * DAY);
  ok(`${name}: draft passes the coach check`, P.checkDraft(d, LIB).length === 0, P.checkDraft(d, LIB));
  ok(`${name}: no banned words`, ![...d.findings, ...d.coachFlags].some(f => BANNED.test(f.text)));
  for (const f of d.findings) for (const dr of f.drills) ok(`${name}: drill ${dr.id} is in the library`, !!LIB[dr.id]);
  drafts[name] = { findings: d.findings.map(f => ({ rule: f.rule, text: f.text, drills: f.drills.map(x => x.id) })), coachFlags: d.coachFlags.map(f => f.rule), retestDays: (d.retestAt - NOW) / DAY };
}
for (const r of PL_RULES) ok(`Performance Lab rule ${r.id} fires on a sample`, fired.has(r.id), [...fired]);
for (const [pl, wl] of Object.entries(WEAK_LINK)) ok(`weak-link map ${pl} → ${wl} valid`, PL_RULES.some(r => r.id === pl) && !!RULE[wl]);
const GOLD = new URL('./golden/perflab-drafts.json', import.meta.url);
if (process.env.UPDATE_GOLDEN || !existsSync(GOLD)) writeFileSync(GOLD, JSON.stringify(drafts, null, 1) + '\n');
const gold = JSON.parse(readFileSync(GOLD, 'utf8'));
for (const k of Object.keys(drafts)) ok(`golden draft: ${k}`, JSON.stringify(gold[k]) === JSON.stringify(drafts[k]), { want: gold[k], got: drafts[k] });

console.log(`motion-train: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
