// Every cue the camera can raise has a route: a corrective rule, or "cue only" with a reason (build 2, 23 Dec 2026).
import assert from 'node:assert/strict';
import { EXERCISES, allRules } from '../js/exercises.js';
import { RULES, RULE, kindOfFault, faultRoute, CUE_ONLY, CUE_REASON, NEEDS_3D_LINE, FAULT_MIN_REPS } from '../js/correctives-rules.js';
import * as WL from '../js/weaklinks.js';
import { LIB } from '../js/library.js';

let n = 0; const t = (name, f) => { f(); n++; };
const cues = new Map();
for (const [k, e] of Object.entries(EXERCISES)) for (const r of allRules(e)) if (!cues.has(r.id)) cues.set(r.id, { ex: k, pattern: e.pattern || k });

t('no cue is dropped: each one goes to a corrective rule or is cue-only on purpose', () => {
  const lost = [...cues.keys()].filter(id => !faultRoute(id));
  assert.deepEqual(lost, [], 'a camera cue with no route: add it to a rule\'s camera map or to CUE_ONLY in js/correctives-rules.js');
  assert.ok(cues.size >= 87);
});

t('no cue is in both lists, and neither list names a cue the camera does not have', () => {
  const only = Object.values(CUE_ONLY).flat(), mapped = RULES.flatMap(r => Object.keys(r.camera || {}));
  assert.equal(new Set(only).size, only.length);
  assert.deepEqual(only.filter(id => mapped.includes(id)), []);
  assert.deepEqual([...only, ...mapped].filter(id => !cues.has(id)), []);
  for (const why of Object.keys(CUE_ONLY)) assert.ok(CUE_REASON[why] && CUE_REASON[why].split(/\s+/).length <= 20);
  assert.equal(only.length + mapped.length, cues.size);
});

t('the corrective routes are more than knee-cave: seven patterns, twenty cues', () => {
  const byRule = {}; for (const id of cues.keys()) { const r = faultRoute(id); if (r.route === 'corrective') (byRule[r.rule] ||= []).push(id); }
  assert.ok(Object.keys(byRule).length >= 7, Object.keys(byRule).join());
  assert.ok(byRule.kneeValgus?.length >= 2); assert.ok(Object.values(byRule).flat().length >= 20);
  assert.equal(kindOfFault('dl_hips_first'), 'trunkLean'); assert.equal(kindOfFault('oly_hips_first'), 'trunkLean'); // added 23 Dec 2026
  for (const [rule, ids] of Object.entries(byRule)) for (const id of ids) assert.ok(RULE[rule].camera[id], `${id} has a re-check pattern`);
});

t('each corrective cue really reaches the engine: two sets showing it put exercises in the plan, with a notice', () => {
  const now = new Date(2026, 11, 23, 12).getTime();
  for (const r of RULES.filter(x => x.camera)) for (const [fault, pattern] of Object.entries(r.camera)) {
    const ex = Object.values(LIB).find(x => x.pattern === pattern && !x.rehab) || Object.values(LIB).find(x => x.pattern === pattern);
    assert.ok(ex, `${fault}: an exercise with pattern ${pattern}`);
    const S = { profile: {}, sessions: [0, 1].map(i => ({ at: now - (i + 1) * 864e5, ex: ex.id, name: ex.name, reps: 8, good: 3, faults: { [fault]: Math.max(FAULT_MIN_REPS, 4) } })) };
    const obs = WL.collect(S, LIB, now);
    assert.ok(obs.some(o => o.kind === r.id && o.seen && o.fault === fault), `${fault} (${ex.name}) is read as ${r.id}`);
    assert.ok(WL.confirmed(obs, r.id, { now }), `${fault}: two sets confirm ${r.id}`);
    const done = WL.update(S, LIB, {}, now), w = WL.ensure(S);
    assert.ok(w.active[r.id] || w.notices.some(x => x.rule === r.id), `${fault}: ${r.id} is in the plan or has a notice (${JSON.stringify(done).slice(0, 80)})`);
  }
});

t('lower-back rounding is 3D-only, and the notice says so', () => {
  assert.equal(RULE.backRound.needs3d, true); assert.equal(faultRoute('sq_round').needs3d, true); assert.equal(faultRoute('sq_valgus').needs3d, false);
  assert.match(NEEDS_3D_LINE, /only read with the iPhone's 3D tracking/); assert.doesNotMatch(NEEDS_3D_LINE, /accurate|validated/);
  const txt = WL.noticeText({ kind: 'added', rule: 'backRound', items: ['deadBug'], ex: 'squat' }, { active: { backRound: { items: [{ id: 'deadBug', where: 'warmup' }] } } }, LIB);
  assert.match(txt, /3D tracking only/);
  assert.doesNotMatch(WL.noticeText({ kind: 'added', rule: 'kneeValgus', items: [], ex: 'squat' }, { active: { kneeValgus: { items: [] } } }, LIB), /3D/);
});

console.log(`fault-routes: ${n} tests passed`);
