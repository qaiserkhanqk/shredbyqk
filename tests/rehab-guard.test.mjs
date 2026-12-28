// Home rehab guard rails (js/rehab-guard.js): movement brief 15 Dec 2026, scenarios R01–R05.
// Synthetic data only. Run: NODE_PATH=… TZ=Asia/Dubai node tests/rehab-guard.test.mjs
import assert from 'node:assert/strict';
import * as G from '../js/rehab-guard.js';
import { flagAdvice, emergencyInfo, safetyQuestions, COND, CONDITIONS, TEST_GATES } from '../js/rehab.js';
import { RANGE_RULES } from '../js/rehab-range.js';
import { ROM_TESTS } from '../js/rom.js';
import { SENSOR_TESTS } from '../js/limb.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const BANNED = /\b(accurate|accuracy|validated|diagnos\w*|treat(s|ed|ing|ment)?|cure[sd]?)\b/i;
const clean = (s, where) => ok(!BANNED.test(JSON.stringify(s)), `${where}: no banned word`);
const T = 1_800_000_000_000;
const R = (value, extra = {}) => ({ test: 'kneeFlexion', side: 'L', protocol: 'supine-heel-slide', method: 'sensor', setup: 'phone-on-shin', value, at: T, ...extra });

// ---------- R03: comparing readings ----------
const a = R(115), b = R(118);
ok(G.sameMethod(a, b), 'same test, side, protocol, method and setup → comparable');
for (const [k, v] of [['test', 'kneeExtension'], ['side', 'R'], ['protocol', 'seated'], ['method', 'camera'], ['setup', 'front-view']])
  ok(!G.sameMethod(a, { ...b, [k]: v }), `different ${k} → not comparable`);
ok(!G.sameMethod(a, { ...b, method: undefined }), 'unknown method → not comparable');
const c1 = G.compareReadings(a, b);
ok(c1.label === 'no-label' && /can't say this changed yet/.test(c1.reason), 'R03: 115° then 118° with no established margin → "We can\'t say this changed yet"');
ok(G.compareReadings(R(115), R(140)).label === 'no-label', 'R03: even a big jump is not labelled without a margin');
const cam = G.compareReadings(a, { ...b, method: 'camera' });
ok(cam.label === 'new-baseline' && cam.differs.includes('method'), 'R03: different methods → new baseline');
for (const bad of [null, { ...b, value: null }, { ...b, value: '' }, { ...b, ok: false, value: 0 }, { ...b, value: NaN }]) {
  const r = G.compareReadings(a, bad);
  ok(r.store === false && r.label === 'no-label', `R03: failed reading ${JSON.stringify(bad && bad.value)} is not stored and is not a milestone`);
}
ok(G.compareReadings(R(5, { test: 'kneeExtension' }), R(0, { test: 'kneeExtension' })).store === true, 'a real 0° reading (knee straight) is kept, not mistaken for a failure');
const sm = G.repoMargins('sensor');
ok(sm.kneeFlexion?.value === 5 && sm.kneeFlexion.signedOff && sm.ankleDorsiflexion.value === 4, 'repo margins: sensor 5° (ankle 4°), the signed-off values in assess.js');
ok(Object.keys(G.repoMargins('camera')).length === 0 && G.repoMargins('camera', { signedOffOnly: false }).kneeFlexion.value === 8, 'camera bands are working estimates: not used unless asked for');
ok(G.compareReadings(a, b, { margins: sm }).label === 'unchanged', 'with the signed-off sensor margin, 3° is within it → unchanged');
const up = G.compareReadings(a, R(125), { margins: sm });
ok(up.label === 'changed' && up.improved && up.direction === 'up', 'with the margin, 10° more knee bend → changed, improved');
ok(G.compareReadings(R(15, { test: 'kneeExtension' }), R(5, { test: 'kneeExtension' }), { margins: { kneeExtension: 5 } }).improved === true, 'knee short of straight: lower is better');
ok(G.compareReadings(null, b).label === 'new-baseline', 'first reading → new baseline');

// ---------- R04: progression guard ----------
const signed = { signedOff: true }, better = G.compareReadings(a, R(125), { margins: sm });
ok(G.progressionGuard({ rangeChange: better, symptoms: { now: 2, before: 2 }, rule: signed }).allowed === true, 'steady symptoms + real better range + signed rule → may progress');
const worse = G.progressionGuard({ rangeChange: better, symptoms: { now: 5, before: 2 }, rule: signed });
ok(!worse.allowed && worse.route === 'hold' && /worse/.test(worse.message), 'R04: worse symptoms override better range');
ok(G.progressionGuard({ rangeChange: better, symptoms: { now: 3, before: 2 }, rule: signed }).allowed, `R04: ${G.WORSE_BY} point up is not "worse" (rehab.js painLight rule)`);
ok(G.progressionGuard({ rangeChange: better, symptoms: { now: 2 }, rule: signed }).route === 'check-in', 'R04: missing symptoms → ask first, never assume');
ok(G.progressionGuard({ rangeChange: better, symptoms: { now: 0, before: 0 }, rule: signed }).allowed, 'R04: pain of 0 is a value, not missing');
const unsigned = G.progressionGuard({ rangeChange: better, symptoms: { now: 1, before: 2 }, rule: { signedOff: false } });
ok(!unsigned.allowed && unsigned.route === 'clinician', 'R04: an unsigned rule can never authorise progression');
// 15 Dec 2026, deliberate change: QK signed off every rule himself (RULE_SIGNOFF). A rule with no sign-off field is now
// covered by that owner sign-off; a rule marked signedOff: false still cannot authorise (checked just above).
ok(G.RULE_SIGNOFF.active && G.RULE_SIGNOFF.by === 'Qaiser Khan' && G.RULE_SIGNOFF.physioReview === 'done' && /DPT/.test(G.RULE_SIGNOFF.physio.qualification) && Object.isFrozen(G.RULE_SIGNOFF), 'owner sign-off recorded with the DPT physiotherapist review (15 Dec 2026)');
ok(G.progressionGuard({ rangeChange: better, symptoms: { now: 1, before: 2 }, rule: {} }).allowed, 'R04: a rule with no sign-off field is covered by the owner sign-off');
ok(!G.isSignedOff({ signedOff: false }) && G.isSignedOff({}) && G.isSignedOff({ signedOff: true }), 'a rule\'s own flag wins over the owner sign-off');
ok(G.progressionGuard({ rangeChange: better, symptoms: { now: 1, before: 2 }, rule: {}, restrictions: [{ id: 'nwb', active: false, clearedBy: 'rule' }] }).route === 'restriction', 'the owner sign-off never lifts a restriction');
ok(!G.progressionGuard({ rangeChange: better, symptoms: { now: 5, before: 2 }, rule: {} }).allowed, 'owner sign-off: worse symptoms still hold the programme');
ok(!G.progressionGuard({ rangeChange: c1, symptoms: { now: 1, before: 1 }, rule: signed }).allowed, 'R04: "no-label" range never progresses');
const restr = [{ id: 'flexionLimit', label: 'knee bend limit 90°', active: true }];
const rb = G.progressionGuard({ rangeChange: better, symptoms: { now: 1, before: 2 }, rule: signed, restrictions: restr });
ok(!rb.allowed && rb.route === 'restriction', 'R04: an active restriction blocks progression');
const byRule = G.progressionGuard({ rangeChange: better, symptoms: { now: 1, before: 2 }, rule: { signedOff: false }, restrictions: [{ id: 'nwb', active: false, clearedBy: 'rule' }] });
ok(!byRule.allowed && byRule.route === 'restriction' && /not been signed off cannot lift/.test(byRule.message), 'R04: an unsigned rule cannot clear a restriction');
ok(G.progressionGuard({ rangeChange: better, symptoms: { now: 1, before: 2 }, rule: signed, restrictions: [{ id: 'nwb', active: false, clearedBy: 'clinician' }] }).allowed, 'a restriction lifted by a clinician no longer blocks');
ok(G.progressionGuard({ rangeChange: better, symptoms: { now: 1, before: 2 }, rule: signed, restrictions: [{ id: 'x', active: false }] }).route === 'restriction', 'a restriction marked inactive with nobody clearing it still protects');
// Red flag → the existing safety route and wording.
const uae = { timeZone: 'Asia/Dubai', lang: 'en-AE' };
const rf = G.progressionGuard({ rangeChange: better, symptoms: { now: 1, before: 2 }, rule: signed, redFlag: 'emergency', where: uae });
ok(!rf.allowed && rf.route === 'safety' && JSON.stringify(rf.advice) === JSON.stringify(flagAdvice('emergency', emergencyInfo(uae))) && /998/.test(rf.message), 'R04: red flag → rehab.js flag advice, word for word (998 in the UAE)');
const qs = safetyQuestions(COND.acl), yes = { [qs.findIndex(q => q.level === 'emergency')]: true };
const rf2 = G.progressionGuard({ symptoms: { now: 1, before: 1 }, rule: signed, redFlag: { questions: qs, answers: yes } });
ok(rf2.route === 'safety' && rf2.level === 'emergency' && rf2.hits.length >= 1, 'R04: answers run through rehab.js safetyResult');
ok(G.progressionGuard({ rule: signed, redFlag: 'urgent', restrictions: restr }).route === 'safety', 'red flag outranks a restriction');
const stop = G.progressionGuard({ rangeChange: better, symptoms: { now: 1, before: 2 }, rule: signed, stopRequested: true, redFlag: 'emergency' });
ok(!stop.allowed && stop.route === 'stop' && stop.store === false, 'R04: a stop request ends the session without storing a measurement');

// ---------- R02: sequential views on one phone ----------
const sv = G.sequentialViews([{ view: 'front', test: 'landingFPPA', side: 'L', value: 9, at: T }, { view: 'side', test: 'kneeFlexion', side: 'L', value: 120, at: T + 30_000 }, { view: 'side', test: 'kneeFlexion', side: 'R', value: null, at: T + 60_000 }]);
ok(sv.perView.front.length === 1 && sv.perView.side.length === 2, 'R02: front and side kept as separate trials');
ok(sv.combined === null && sv.conclusions.length === 0 && sv.refused.map(r => r.kind).join() === '3d,bilateral', 'R02: no simultaneous 3D and no cross-view left/right conclusion');
ok(sv.perView.side[1].value === null && sv.perView.side[1].stored === false, 'R02: a failed view stays missing, not zero');
clean(sv, 'R02');

// ---------- R01: one phone, offline, no helper ----------
const routine = { id: 'acl-p2', authorised: true, exercises: [['quadSet', '3×10'], ['miniSquat', '3×10'], ['stepUp', '3×8']], alternatives: { miniSquat: 'wallSit', stepUp: 'stepUp' } };
const h = G.homePathCheck({ devices: 1, online: false, sensorPermission: 'denied', camera: 'optional', cachedRoutine: routine, restrictions: [] });
ok(h.canFinish && h.route === 'cached' && h.routine.length === 3 && !h.needsSecondDevice && !h.needsHelper, 'R01: last approved routine finishes offline on one phone, no helper');
ok(h.measurement.method === 'camera' && h.measurement.required === false, 'R01: sensor denied → camera offered, optional');
ok(h.queueForSync === true, 'R01: offline results wait on the phone');
const hr = G.homePathCheck({ cachedRoutine: routine, restrictions: [{ id: 'noDeepBend', blocks: ['miniSquat', 'stepUp'] }] });
ok(hr.swapped.some(s => s.from === 'miniSquat' && s.to === 'wallSit') && hr.removed.includes('stepUp') && !hr.routine.some(r => r[0] === 'stepUp' || r[0] === 'miniSquat'), 'R01: restriction never bypassed offline: reviewed swap or left out (an alternative that is itself restricted is not used)');
ok(G.homePathCheck({ cachedRoutine: routine, restrictions: ['quadSet'] }).removed.includes('quadSet'), 'R01: a restriction given as a plain id also applies');
const none = G.homePathCheck({ camera: 'unavailable' });
ok(!none.canFinish && none.route === 'wait' && none.measurement.method === 'skip' && none.measurement.store === false, 'R01: nothing approved saved → nothing new starts offline; no measurement stored');
const alt = G.homePathCheck({ reviewedAlternative: { authorised: true, exercises: ['walk'] } });
ok(alt.canFinish && alt.route === 'reviewed-alternative', 'R01: no saved routine → the reviewed alternative');
ok(!G.homePathCheck({ cachedRoutine: { ...routine, authorised: false } }).canFinish, 'R01: an unapproved cached routine is not run');
ok(G.homePathCheck({ devices: 3, cachedRoutine: routine }).devicesUsed === 1, 'R01: never needs more than one device');
clean([h, hr, none, alt], 'R01');

// ---------- R05: inconsistent sensor repeats ----------
const g = deg => ({ x: 0, y: 9.81 * Math.cos(deg * Math.PI / 180), z: 9.81 * Math.sin(deg * Math.PI / 180) });
const tries = degs => degs.map(d => [g(0), g(d)]);
const good = G.sensorConsistency(tries([150, 152, 151]), { test: 'shoulderFlexion' });
ok(good.store && good.action === 'save' && Math.round(good.value) === 151, 'R05: consistent repeats → stored (median)');
const bad = G.sensorConsistency(tries([140, 150, 160]), { test: 'shoulderFlexion' });
ok(!bad.store && bad.value === null && bad.action === 'retry', `R05: tries more than ${G.SENSOR_SPREAD_MAX}° apart → retry, nothing stored`);
ok(G.sensorConsistency(tries([140, 150, 160]), { test: 'shoulderFlexion', attempt: 2 }).action === 'skip', 'R05: second inconsistent attempt → skip offered');
ok(!G.sensorConsistency(tries([150, 151]), { test: 'shoulderFlexion' }).store, 'R05: fewer than 3 tries → not stored');
const none5 = G.sensorConsistency([[{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }]], { test: 'shoulderFlexion' });
ok(!none5.store && none5.value === null, 'R05: no steady reading → nothing stored, never zero');
clean([good, bad, none5], 'R05');

// ---------- Rule register ----------
const reg = G.ruleRegister();
const count = p => reg.filter(r => r.id.startsWith(p)).length;
ok(count('range:') === Object.keys(RANGE_RULES).length, 'register: every RANGE_RULES entry');
ok(count('rom:') === Object.keys(ROM_TESTS).length, 'register: every ROM_TESTS entry');
ok(count('sensor:') === Object.keys(SENSOR_TESTS).length, 'register: every SENSOR_TESTS entry');
ok(count('gate:') === Object.values(TEST_GATES).reduce((s, g) => s + Object.keys(g).length, 0), 'register: every TEST_GATES entry');
ok(count('criterion:') === CONDITIONS.reduce((s, c) => s + c.phases.reduce((t, p) => t + p.criteria.length, 0), 0), 'register: every condition progression criterion');
ok(new Set(reg.map(r => r.id)).size === reg.length, 'register ids are unique');
for (const r of reg) if (!r.signedOff) ok(r.canAuthoriseProgression === false, `unsigned ${r.id} cannot authorise progression`);
// 15 Dec 2026: with the owner sign-off every rule is signed, so the line above checks none; these keep the register honest.
ok(reg.every(r => r.signedOff && r.signedBy === 'Qaiser Khan' && /physiotherapist review done by a Doctor of Physical Therapy/.test(r.evidence)), 'every rule records who signed it and the physiotherapist review');
const tick = reg.filter(r => /progression criterion \(clinician\)/.test(r.kind));
ok(tick.length > 0 && tick.every(r => r.canAuthoriseProgression === false), 'criteria met only by a clinician tick still cannot authorise by themselves');
ok(reg.filter(r => !/\(clinician\)/.test(r.kind)).every(r => r.canAuthoriseProgression), 'every other signed rule can authorise');
ok(reg.every(r => r.evidence && typeof r.active === 'boolean' && r.file), 'every row has evidence status, active and source file');
const md = G.registerMarkdown(reg);
ok(md.split('\n').filter(l => l.startsWith('| ') && !l.startsWith('| id')).length === reg.length, 'markdown has one row per rule');

console.log(`rehab-guard: ${n} checks passed`);
