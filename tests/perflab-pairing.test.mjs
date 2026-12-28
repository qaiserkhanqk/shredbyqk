// Two-camera timing, the assessment lifecycle and "Inspect turn" (js/capture-timing.js, js/pair-session.js,
// js/inspect-turn.js): QK movement brief, scenarios P01–P03 and P07–P10. Synthetic data only.
// Run: TZ=Asia/Dubai node tests/perflab-pairing.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as CT from '../js/capture-timing.js';
import * as PS from '../js/pair-session.js';
import * as IT from '../js/inspect-turn.js';
import { CONSENT_VERSION } from '../js/perflab.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const T = 1_800_000_000_000;
const ts = (count, hz, t0 = 0) => Array.from({ length: count }, (_, i) => t0 + i * 1000 / hz);
const near = (a, b, tol) => Math.abs(a - b) <= tol;

/* ---------- House rules on the new files ---------- */
for (const f of ['capture-timing', 'pair-session', 'inspect-turn']) {
  const src = readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8');
  ok(!/\b(accurate|validated|diagnos\w*|treat\w*|cures?|cured)\b/i.test(src), `${f}: no banned words`);
  const bare = src.split('\n').filter(l => /^(export )?const [A-Z][A-Z0-9_]* = [\d(]/.test(l) && !/\[J\]|convention/.test(l));
  ok(bare.length === 0, `${f}: every numeric threshold is labelled [J] or convention (${bare.join(' | ')})`);
}

/* ---------- P01: two views ---------- */
const view = (o = {}) => ({ view: 'front', timestampsMs: ts(300, 60), fps: 60, ...o });
const goodCal = { ok: true, reprojPx: 1.2 };
const M = [{ key: 'knee3d', needs: '3d' }, { key: 'plantTiming3d', needs: '3d', kind: 'timing' }, { key: 'frontKneeIn', needs: 'single', view: 'front' }, { key: 'sideTrunk', needs: 'single', view: 'side' }];
const status = r => Object.fromEntries(r.map(x => [x.key, x.status]));
const good = CT.pairSync(view(), view({ view: 'side', clockOffsetMs: 12, syncMs: 3 }), { calib: goodCal, expectedViews: ['front', 'side'] });
ok(good.aligned && good.faults.length === 0 && Object.values(good.gates).every(g => g === 'ok'), 'P01 control: clock-synced, calibrated pair is aligned, every gate ok');

const fpsBad = CT.pairSync(view(), view({ view: 'side', timestampsMs: ts(150, 30), fps: 30, clockOffsetMs: 5, syncMs: 2 }), { calib: goodCal });
ok(fpsBad.faults.includes('fps-mismatch') && !fpsBad.aligned, 'P01 unequal fps: flagged, not aligned');
let g = status(CT.gateMetrics(M, fpsBad));
ok(g.knee3d === 'withheld' && g.plantTiming3d === 'withheld' && g.frontKneeIn === 'ok' && g.sideTrunk === 'ok', 'P01 unequal fps: 3D withheld, each single view kept');

const startOnly = CT.pairSync(view(), view({ view: 'side' }), { calib: goodCal, simultaneousStart: true });
ok(startOnly.faults.includes('offset-unknown') && !startOnly.aligned && startOnly.offsetMs === null, 'P01 offset unknown: a shared start command alone is not alignment');
ok(CT.gateMetrics(M, startOnly).find(x => x.key === 'knee3d').reason.includes('cannot be lined up'), 'P01 offset unknown: the withheld reason says why in plain words');
const negSync = CT.pairSync(view(), view({ view: 'side', clockOffsetMs: 40, syncMs: -1 }), { calib: goodCal });
ok(negSync.faults.includes('offset-unknown'), 'P01 a failed clock ping (syncMs < 0) does not count as an offset');
const loose = CT.pairSync(view(), view({ view: 'side', clockOffsetMs: 40, syncMs: 30 }), { calib: goodCal });
ok(loose.faults.includes('sync-loose') && !loose.aligned, 'P01 a clock sync looser than a frame is not alignment');

const drift = CT.pairSync(view({ syncEventMs: [100, 4900] }), view({ view: 'side', syncEventMs: [150, 5000] }), { calib: goodCal });
ok(drift.faults.includes('drift') && drift.offsetMs === 50 && drift.gates.timing3d === 'withheld', 'P01 drift: 50 ms over the clip (3 frames) withholds 3D');
const noDrift = CT.pairSync(view({ syncEventMs: [100, 4900] }), view({ view: 'side', syncEventMs: [150, 4955] }), { calib: goodCal });
ok(noDrift.aligned && !noDrift.faults.includes('drift'), 'P01 drift under one frame: aligned by the sync event');

const swapped = CT.pairSync(view({ view: 'side' }), view({ view: 'front', clockOffsetMs: 0, syncMs: 1 }), { calib: goodCal, expectedViews: ['front', 'side'] });
ok(swapped.faults.includes('views-swapped') && swapped.gates.jointAngles3d === 'withheld', 'P01 swapped views: flagged, 3D withheld');
const same = CT.pairSync(view(), view({ clockOffsetMs: 0, syncMs: 1 }), { calib: goodCal });
ok(same.faults.includes('views-same') && !same.aligned, 'P01 both labelled front: flagged');

const holes = ts(300, 60).filter((_, i) => i < 100 || i >= 110);
const holeB = view({ view: 'side', timestampsMs: holes, clockOffsetMs: 0, syncMs: 1 });
const missing = CT.pairSync(view(), holeB, { calib: goodCal });
g = status(CT.gateMetrics(M, missing));
ok(missing.faults.includes('missing-frames-b') && missing.rates.b.dropped === 10, 'P01 missing frames: 10 dropped frames counted in the second view');
ok(g.plantTiming3d === 'withheld' && g.knee3d === 'ok' && g.sideTrunk === 'ok', 'P01 missing frames (3 %): cross-view timing withheld, 3D angles and single views survive');

for (const [cal, label] of [[{ ok: true, reprojPx: 5 }, 'reprojection 5 px'], [{ ok: false, reprojPx: 1 }, 'failed calibration'], [null, 'no calibration']]) {
  const r = CT.pairSync(view(), view({ view: 'side', clockOffsetMs: 0, syncMs: 1 }), { calib: cal });
  g = status(CT.gateMetrics(M, r));
  ok(r.faults.includes('calib-invalid') && g.knee3d === 'withheld' && g.plantTiming3d === 'ok' && g.frontKneeIn === 'ok', `P01 invalid calibration (${label}): 3D angles withheld, timing and single views kept`);
}

const A0 = ts(300, 60), B0 = holes, snapA = JSON.stringify(A0), snapB = JSON.stringify(B0);
const pres = CT.pairSync(view({ timestampsMs: A0 }), view({ view: 'side', timestampsMs: B0 }), { calib: null });
ok(pres.preservedTimestamps.a === A0 && pres.preservedTimestamps.b === B0 && JSON.stringify(A0) === snapA && JSON.stringify(B0) === snapB, 'P01 original timestamps preserved untouched');
ok(CT.gateMetrics([{ key: 'k', needs: '3d' }], null)[0].status === 'withheld', 'P01 one camera only: a 3D metric is withheld, never guessed');

/* ---------- P02: real frame rate ---------- */
const real240 = ts(480, 240).map((t, i) => t + ((i * 7) % 5 - 2) * 0.05);
const r240 = CT.effectiveRate(real240);
ok(near(r240.effectiveHz, 240, 2) && r240.duplicates === 0 && r240.dropped === 0 && !r240.variable, `P02 real 240 fps fixture reads about 240 (${r240.effectiveHz})`);
ok(CT.highSpeedOk(r240, 240).ok, 'P02 real 240 passes the 240 Hz check');
const padded = ts(120, 60).map((t, i) => ({ t, dup: i % 2 === 1 }));
const rPad = CT.effectiveRate(padded);
ok(near(rPad.nominalHz, 60, 0.5) && near(rPad.effectiveHz, 30, 1) && rPad.duplicates === 60, `P02 30 fps padded to "60" (flagged repeats): nominal 60, real about 30 (${rPad.effectiveHz})`);
const stamped = ts(60, 30).flatMap(t => [t, t + 0.2]);
const rSt = CT.effectiveRate(stamped);
ok(near(rSt.effectiveHz, 30, 1) && rSt.duplicates === 60, `P02 30 fps with repeated time stamps reads about 30 (${rSt.effectiveHz})`);
const low = CT.highSpeedOk(CT.effectiveRate(ts(90, 30)), 240);
ok(!low.ok && low.reason === 'Recorded at about 30 frames a second; this check needs 240.', 'P02 a 30 fps clip is refused for a 240 Hz metric, in plain words');
ok(!CT.highSpeedOk(rPad, 60).ok, 'P02 the padded clip is refused for a 60 Hz metric too');
const vary = CT.effectiveRate([0, 10, 33, 43, 66, 76, 99, 109, 132]);
ok(vary.variable === true, 'P02 uneven intervals are reported as a variable frame rate');
const one = CT.effectiveRate([5]);
ok(one.assessed === false && one.effectiveHz === null && one.dropped === null, 'P02 one frame: not assessed (null), never 0');
ok(!CT.highSpeedOk(one, 120).ok, 'P02 unknown timing is refused for a high-speed metric');
const g240 = CT.gateMetrics([{ key: 'groundContact', needs: 'single', minHz: 240, view: 'a' }, { key: 'trunk', needs: 'single', view: 'a' }], null, { a: CT.effectiveRate(ts(90, 30)) });
ok(g240[0].status === 'withheld' && g240[1].status === 'ok', 'P02 the 240 Hz metric is withheld alone; the ordinary metric stays');

/* ---------- P03: queue, IDs and consent ---------- */
const asmt = i => PS.makeAssessment({ orgId: 'c1', squadId: 's1', athleteId: `ath-${i}`, coachId: 'coach-a', consent: { version: CONSENT_VERSION, at: T }, protocol: 'cut90', now: T, seq: i });
ok(asmt(1).id === asmt(1).id && asmt(1).id !== asmt(2).id && asmt(1).status === 'created', 'P03 assessment IDs are deterministic and distinct');
let q = PS.emptyQueue();
const A = Array.from({ length: 25 }, (_, i) => asmt(i + 1));
for (const [i, a] of A.entries()) q = PS.enqueue(q, { id: `job-${i + 1}`, assessmentId: a.id, athleteId: a.athleteId, filename: `ath-${25 - i}.mov`, bytesTotal: 1000, now: T + i }).queue;
let recording = Array.from({ length: 5 }, (_, i) => PS.transition(asmt(100 + i), 'capturing', { now: T, by: 'coach-a' }).assessment);
ok(Object.keys(q.jobs).length === 25 && recording.every(r => r.status === 'capturing'), 'P03 25 athletes queued while 5 more are recording');
q = PS.stage(q, 'job-1', 'uploading', { now: T + 100 }).queue;
q = PS.stage(q, 'job-1', 'interrupted', { now: T + 150, bytesDone: 400 }).queue;
const rs = PS.resume(q, 'job-1', 400, { now: T + 200 }); q = rs.queue;
ok(rs.ok && rs.resumeFrom === 400 && q.jobs['job-1'].status === 'uploading' && q.jobs['job-1'].bytesDone === 400, 'P03 an interrupted transfer resumes from the bytes already sent');
q = PS.stage(q, 'job-1', 'uploaded', { now: T + 300 }).queue;
q = PS.stage(q, 'job-1', 'processing', { now: T + 350 }).queue;
for (const [i, a] of A.entries()) q = PS.complete(q, `job-${i + 1}`, { assessmentId: a.id, filename: `ath-${25 - i}.mov`, keyNumbers: [i], files: [`derived-${i}`] }, { now: T + 1000 }).queue;
ok(Object.keys(q.reports).length === 25 && A.every(a => q.reports[a.id].athleteId === a.athleteId), 'P03 all 25 results attach by assessment ID, each to its own athlete, despite swapped file names');
const dup = PS.complete(q, 'job-2', { assessmentId: A[1].id, keyNumbers: [999] }, { now: T + 2000 });
ok(dup.duplicate && Object.keys(dup.queue.reports).length === 25 && dup.queue.reports[A[1].id].result.keyNumbers[0] === 1, 'P03 duplicate completion is ignored: one report');
let q2 = PS.enqueue(PS.emptyQueue(), { id: 'jx', assessmentId: A[0].id, athleteId: 'ath-1', now: T }).queue;
const cross = PS.complete(q2, 'jx', { assessmentId: A[1].id, athleteId: 'ath-2', filename: 'ath-1.mov' });
ok(!cross.ok && cross.reason === 'assessment-mismatch' && !Object.keys(cross.queue.reports).length, 'P03 a result for another assessment never attaches, even with a matching file name');
ok(PS.complete(q2, 'jx', { assessmentId: A[0].id, athleteId: 'ath-2' }).reason === 'athlete-mismatch', 'P03 a result naming another athlete is refused');
const t1 = PS.timings(q.jobs['job-1']), t5 = PS.timings(q.jobs['job-5']);
ok(t1.upload === 200 && t1.queue === 50 && t1.processing === 650 && t1.endToEnd === 1000, 'P03 timings: upload, queue, processing and end-to-end separately');
ok(t5.upload === null && t5.queue === null && t5.processing === null && t5.endToEnd === 996 && !('eta' in t5), 'P03 unknown stages are null; no estimate is made up');
// Consent withdrawn.
let q3 = PS.enqueue(q, { id: 'job-26', assessmentId: asmt(26).id, athleteId: 'ath-26', now: T }).queue;
const rv = PS.revokeConsent(q3, 'ath-26', { now: T + 5 }); q3 = rv.queue;
ok(rv.cancelled.includes('job-26') && q3.jobs['job-26'].status === 'cancelled', 'P03 revoked consent cancels the queued job');
ok(PS.complete(q3, 'job-26', { assessmentId: asmt(26).id }).reason === 'cancelled' && !PS.enqueue(q3, { id: 'job-27', assessmentId: 'x', athleteId: 'ath-26' }).ok, 'P03 revoked: no late result, no new job');
const rv2 = PS.revokeConsent(q3, 'ath-4', { now: T + 6 }); q3 = rv2.queue;
ok(rv2.deletions.length === 1 && rv2.deletions[0].files.includes('derived-3') && q3.reports[A[3].id].replay === 'blocked' && q3.reports[A[3].id].result.files.length === 0, 'P03 revoked after analysis: derived files marked for deletion, replay blocked');
ok(q3.reports[A[4].id].replay !== 'blocked', 'P03 another athlete is untouched by the withdrawal');
// Lifecycle, pairing and the record button.
let a = asmt(1), path = ['capturing', 'quality-check', 'needs-retake', 'capturing', 'quality-check', 'queued', 'uploading', 'processing', 'ready-for-review', 'approved', 'delivered', 'revised', 'delivered'];
for (const s of path) { const r = PS.transition(a, s, { now: T, by: 'coach-a' }); assert.ok(r.ok, s); a = r.assessment; }
ok(a.status === 'delivered' && a.history.length === path.length && a.history[0].from === 'created', 'P03 the full lifecycle with a retake, kept in history');
ok(!PS.transition(asmt(1), 'approved').ok && !PS.transition(a, 'failed').ok && PS.transition(a, 'revoked').ok, 'P03 illegal jumps refused; revoke allowed after delivery');
const tok = PS.pairToken({ assessmentId: A[0].id, now: T });
ok(PS.checkPairToken(tok, { assessmentId: A[0].id, now: T + 1000 }).ok, 'P03 pairing code works for its own assessment');
ok(PS.checkPairToken(tok, { assessmentId: A[1].id, now: T + 1000 }).reason === 'other-assessment', 'P03 pairing code from another assessment fails');
ok(PS.checkPairToken(tok, { assessmentId: A[0].id, now: T + PS.PAIR_TTL_MS + 1 }).reason === 'expired', 'P03 expired pairing code fails');
const forged = tok.split('.'); forged[2] = String(+forged[2] + 3_600_000);
ok(PS.checkPairToken(forged.join('.'), { assessmentId: A[0].id, now: T + 1000 }).reason === 'tampered', 'P03 a code with its expiry edited fails');
const one1 = PS.confirmBeforeRecord({ athleteConfirmed: true, cameras: [{ id: 'main', ready: true, permission: 'granted' }, { id: 'helper', ready: false, permission: 'granted' }] });
ok(!one1.ok && one1.singleView && one1.cameras.length === 1 && one1.missing.includes('camera:helper'), 'P03 one camera ready: single view, never a claimed second camera');
ok(!PS.confirmBeforeRecord({ athleteConfirmed: false, cameras: [{ id: 'm', ready: true, permission: 'granted' }, { id: 'h', ready: true, permission: 'granted' }] }).ok, 'P03 no recording until the athlete confirms');

/* ---------- P07: coach approval of programme changes ---------- */
const prog = { version: 3, exercises: [{ id: 'squat', name: 'Back squat', sets: 4, reps: 5, load: 100, rest: 180, frequency: 2 }, { id: 'rdl', name: 'RDL', sets: 3, reps: 8, load: 80, rest: 120, frequency: 1 }, { id: 'lunge', name: 'Lunge', sets: 3, reps: 10, load: 20, rest: 90, frequency: 1 }] };
const draft = { exercises: [{ ...prog.exercises[0], load: 105 }, { ...prog.exercises[1], sets: 4 }, { id: 'nordic', name: 'Nordic curl', sets: 3, reps: 5, load: 0, rest: 120, frequency: 2 }] };
const st0 = { programme: prog, drafts: { [A[0].id]: draft } };
const d0 = PS.diffDraft(prog, draft);
ok(d0.baseVersion === 3 && d0.changes.length === 4 && d0.changes.find(c => c.changeId === 'squat').before.load === 100 && d0.changes.find(c => c.changeId === 'squat').after.load === 105, 'P07 coach edit: diff shows before and after per exercise');
ok(d0.changes.find(c => c.changeId === 'lunge').kind === 'removed' && d0.changes.find(c => c.changeId === 'nordic').kind === 'added', 'P07 removed and added exercises shown');
const ro = PS.approveChanges(st0, { assessmentId: A[0].id, baseVersion: 3, by: 'coach-a', mode: 'report-only', idempotencyKey: 'k-ro', now: T });
ok(ro.ok && ro.state.programme === prog && ro.state.programme.version === 3 && ro.state.audit.length === 1 && ro.state.audit[0].mode === 'report-only', 'P07 report-only: programme untouched, audit kept');
const part = PS.approveChanges(st0, { assessmentId: A[0].id, changeIds: ['squat'], baseVersion: 3, by: 'coach-a', idempotencyKey: 'k1', now: T });
const pe = id => part.state.programme.exercises.find(e => e.id === id);
ok(part.ok && part.state.programme.version === 4 && pe('squat').load === 105 && pe('rdl').sets === 3 && pe('lunge') && !pe('nordic'), 'P07 partial approval applies only the chosen change');
const again = PS.approveChanges(part.state, { assessmentId: A[0].id, changeIds: ['squat'], baseVersion: 3, by: 'coach-a', idempotencyKey: 'k1', now: T + 5 });
ok(again.ok && again.replay && again.state.programme.version === 4 && again.state.audit.length === 1 && JSON.stringify(again.result) === JSON.stringify(part.result), 'P07 double approval: same result, no second revision');
const other = PS.approveChanges(part.state, { assessmentId: A[0].id, changeIds: ['rdl'], baseVersion: 3, by: 'coach-b', idempotencyKey: 'k2', now: T + 6 });
ok(!other.ok && other.reason === 'stale' && other.reopen.baseVersion === 4 && !other.reopen.changes.some(c => c.changeId === 'squat') && other.state.programme.version === 4, 'P07 simultaneous staff edit: stale, reopened with a fresh diff, nothing applied');
const boom = () => { throw new Error('push failed'); };
const nf = PS.approveChanges(st0, { assessmentId: A[0].id, baseVersion: 3, by: 'coach-a', idempotencyKey: 'k3', now: T }, { notify: boom });
ok(nf.ok && nf.result.notify === 'failed' && nf.state.programme.version === 4 && nf.state.pendingNotify.length === 1 && nf.state.audit.at(-1).notify === 'failed', 'P07 failed notification: plan kept once, notification queued for retry');
const nf2 = PS.approveChanges(nf.state, { assessmentId: A[0].id, baseVersion: 3, by: 'coach-a', idempotencyKey: 'k3', now: T + 9 }, { notify: boom });
ok(nf2.replay && nf2.state.programme.version === 4 && nf2.state.audit.length === 1, 'P07 retrying after a failed notification never duplicates the plan');
ok(nf.state.audit[0].v === 1 && nf.state.audit[0].fromVersion === 3 && nf.state.audit[0].toVersion === 4, 'P07 audit entries are versioned');

/* ---------- P08: who may see what ---------- */
const db = { clubs: [{ id: 'c1', ownerId: 'owner-1' }, { id: 'c2', ownerId: 'owner-2' }],
  staff: [{ clubId: 'c1', userId: 'coach-a', role: 'coach', squadId: 's1' }, { clubId: 'c1', userId: 'coach-u', role: 'coach', squadId: 's2' }, { clubId: 'c2', userId: 'coach-x', role: 'coach' }],
  athletes: [{ id: 'ath-1', clubId: 'c1', userId: 'u-ath1', dob: '1998-01-01', adultConsentAt: T - 1000, consentVersion: CONSENT_VERSION }, { id: 'ath-2', clubId: 'c1', userId: 'u-ath2', dob: '1999-01-01', adultConsentAt: T - 1000, consentVersion: CONSENT_VERSION }], tests: [], releases: [] };
const as1 = asmt(1);
const report = { assessmentId: as1.id, lines: [{ text: 'Land with your knee over your toes on the turn.', audience: 'athlete' }, { text: 'Knee valgus 14° at plant.', audience: 'athlete' }, { text: 'Watch left hamstring load.', audience: 'coach' }, { text: 'Ath-2 trunk lean noted.', audience: 'athlete', athleteId: 'ath-2' }] };
const pre = PS.athletePayload(as1, report, { viewer: { athleteId: 'ath-1' } });
ok(JSON.stringify(pre) === JSON.stringify({ status: 'Your coach is reviewing your assessment.' }), 'P08 athlete before approval: the reviewing message only');
let appr = as1; for (const s of ['capturing', 'quality-check', 'queued', 'uploading', 'processing', 'ready-for-review', 'approved']) appr = PS.transition(appr, s, { now: T }).assessment;
const post = PS.athletePayload(appr, report, { viewer: { athleteId: 'ath-1' } });
ok(post.lines.length === 1 && post.lines[0].startsWith('Land with') && !JSON.stringify(post).match(/°|hamstring|Ath-2/), 'P08 after approval: plain lines only, no raw degrees, coach notes or other athletes');
ok(PS.athletePayload(appr, report, { viewer: { athleteId: 'ath-2' } }).status === 'Not available.', 'P08 another athlete gets nothing');
ok(PS.canView(db, 'coach-a', as1, { now: T }).ok && PS.canView(db, 'u-ath1', as1, { now: T }).as === 'athlete', 'P08 the assessment coach and the athlete may open it');
ok(PS.canView(db, 'coach-u', as1, { now: T }).reason === 'unrelated-coach', 'P08 a coach from another squad is refused');
ok(PS.canView(db, 'coach-x', as1, { now: T }).reason === 'other-club', 'P08 a coach from another club is refused');
ok(PS.canView(db, 'u-ath2', as1, { now: T }).reason === 'other-club' && !PS.canView(db, 'u-ath2', as1, { now: T }).ok, 'P08 another athlete is refused');
ok(PS.canView(db, 'coach-a', { ...as1, consentVersion: CONSENT_VERSION - 1 }, { now: T }).reason === 'consent-old', 'P08 old consent version is refused');
const dbW = { ...db, athletes: db.athletes.map(x => (x.id === 'ath-1' ? { ...x, adultConsentAt: null, consentVersion: null } : x)) };
ok(PS.canView(dbW, 'coach-a', as1, { now: T }).reason === 'consent', 'P08 consent withdrawn is refused');
ok(as1.media.keep === 'results-only' && as1.media.deleteAfterAnalysis, 'P08 default: results only, video deleted after analysis');
const link = PS.mediaLink({ assessmentId: as1.id, now: T });
ok(PS.canView(db, 'coach-a', as1, { now: T, kind: 'media', mediaToken: link }).reason === 'no-replay', 'P08 no replay opt-in: media refused');
const rc = PS.replayConsent({ athleteId: 'ath-1', recipients: ['coach-a'], retentionDays: 7, now: T });
ok(PS.canView(db, 'coach-a', as1, { now: T + 1000, kind: 'media', mediaToken: link, replay: rc }).ok, 'P08 with replay opt-in and a live link: media allowed');
ok(PS.canView(db, 'coach-a', as1, { now: T + PS.MEDIA_TTL_MS + 1, kind: 'media', mediaToken: link, replay: rc }).reason === 'link-expired', 'P08 expired media link refused');
ok(PS.canView(db, 'coach-a', as1, { now: T + 1000, kind: 'media', mediaToken: PS.mediaLink({ assessmentId: A[1].id, now: T }), replay: rc }).reason === 'link-other-assessment', 'P08 media link for another assessment refused');
ok(PS.canView(db, 'coach-a', as1, { now: T + 1000, kind: 'media', mediaToken: link, replay: PS.revokeReplay(rc, T + 500) }).reason === 'no-replay', 'P08 replay opt-in withdrawn: media refused');
ok(PS.canView(db, 'owner-1', as1, { now: T + 1000, kind: 'media', mediaToken: link, replay: rc }).reason === 'no-replay', 'P08 replay goes only to the named recipients');

/* ---------- P09: service failures ---------- */
const demo = PS.serviceOutcome({ mode: 'demo', gpu: true, status: 'ok' });
ok(demo.demo && !demo.saveable && demo.result === null && /Demo/.test(demo.label), 'P09 demo: labelled demo, not saveable as a real result');
for (const [o, label] of [[{ gpu: false }, 'no GPU'], [{ status: 'rejected' }, 'rejected clip'], [{ status: 'timeout' }, 'timeout'], [{ status: 'unavailable' }, 'unavailable']]) {
  const r = PS.serviceOutcome({ mode: 'production', gpu: true, ...o });
  ok(r.kind === 'no-result' && r.result === null && !r.saveable && r.choices.join() === 'retry,retake,manual import,cancel' && r.reason, `P09 ${label}: no stand-in result, recovery choices offered`);
}
ok(PS.serviceOutcome({}).saveable === true, 'P09 a real result in production is saveable');

/* ---------- P10: Inspect turn ---------- */
// 60 frames a second with uneven source times (0.7 ms wobble) so any resampling would show.
const mk = (mod = () => ({})) => Array.from({ length: 90 }, (_, i) => {
  const t = 5000 + i * 16.6 + (i % 3) * 0.7;
  const heading = i < 30 ? 0 : i < 46 ? (i - 30) * 6 : 90;
  const R = (i >= 8 && i <= 14) || (i >= 28 && i <= 44) || (i >= 60 && i <= 66);
  const L = (i >= 17 && i <= 25) || (i >= 48 && i <= 56) || i >= 72;
  const knee = R && i >= 28 && i <= 44 ? 20 + 40 * Math.sin(((i - 28) / 16) * Math.PI) : 10;
  return { t, heading, comSpeed: 4, footContact: { L, R }, kneeBend: { L: 10, R: knee }, vis: { L: 0.9, R: 0.9 }, ...mod(i) };
});
const F = mk();
const ev = IT.turnEvents(F, { fps: 60, side: 'R' });
const E = nm => IT.eventAt(ev, nm);
ok(E('plant').frame === 28 && E('plant').t === F[28].t && E('plant').side === 'R' && E('plant').confidence === 'detected' && E('plant').provenance === 'auto', 'P10 plant on the right at frame 28, original source time');
ok(E('penultimate').frame === 17 && E('penultimate').side === 'L', 'P10 penultimate contact on the left');
ok(E('maxKneeBend').frame === 36 && E('pushOff').frame === 45 && E('redirection').frame >= 37 && E('redirection').frame <= 38 && E('exit').frame > 45, 'P10 knee bend, redirection, push-off and exit found in order');
ok(E('approach').frame === 0, 'P10 approach found');
const consumers = ['view', 'avatar', 'graph', 'export'].map(() => IT.eventAt(ev, 'plant'));
ok(consumers.every(c => c.t === F[28].t && c.side === 'R' && c.frame === 28) && Object.isFrozen(consumers[0]), 'P10 views, avatar, graph and export read the same plant time and side');
const amb = IT.turnEvents(mk(i => (i === 27 ? { footContact: { L: false, R: null } } : {})), { fps: 60, side: 'R' });
ok(IT.eventAt(amb, 'plant').confidence === 'ambiguous' && IT.eventAt(amb, 'plant').frame === 28, 'P10 missing contact flag before the plant: marked ambiguous');
const dim = IT.turnEvents(mk(i => (i === 29 ? { vis: { L: 0.9, R: 0.3 } } : {})), { fps: 60, side: 'R' });
ok(IT.eventAt(dim, 'plant').confidence === 'ambiguous', 'P10 the plant leg poorly seen: marked ambiguous');
const blind = IT.turnEvents(mk(() => ({ footContact: { L: null, R: null } })), { fps: 60, side: 'R' });
ok(['plant', 'pushOff', 'penultimate', 'maxKneeBend'].every(nm => IT.eventAt(blind, nm).confidence === 'not-detected' && IT.eventAt(blind, nm).t === null), 'P10 no contact data: contact events not detected, nothing invented');
ok(IT.eventAt(blind, 'redirection').confidence === 'detected', 'P10 heading-based redirection still found without contacts');
const flat = IT.turnEvents(mk(() => ({ heading: null })), { fps: 60 });
ok(flat.every(e => e.name === 'approach' || e.confidence === 'not-detected'), 'P10 no heading and no side: no cut events invented');
const fixed = IT.correctEvent(ev, 'plant', { t: F[29].t, frame: 29, by: 'coach-a', now: T });
const fp = IT.eventAt(fixed, 'plant');
ok(fp.provenance === 'manual' && fp.t === F[29].t && fp.auto.t === F[28].t && fp.by === 'coach-a' && IT.eventAt(ev, 'plant').provenance === 'auto', 'P10 coach correction: manual, the automatic value kept');

console.log(`perflab-pairing: all ${n} pass`);
