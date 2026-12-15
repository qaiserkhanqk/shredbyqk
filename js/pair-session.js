// One assessment, from "athlete ready" to "coach approved", for Performance Lab (QK movement brief, P03 and P07–P09).
// Every recording, upload, result, approval and link carries ONE assessment ID. Results attach by that ID only, never
// by file name or arrival order, so a swapped file name can never put one athlete's numbers on another.
// Pure functions: no DOM, storage, network or clock reads (pass now). Objects in, new objects out.
// Shapes reused from js/perflab.js: db = { clubs, staff, athletes, tests, releases }, isStaff / isCoach, uploadGate.
// Thresholds marked [J] are our judgement.
import { CONSENT_VERSION, isStaff, athleteOf, uploadGate } from './perflab.js';

export const PAIR_TTL_MS = 10 * 60 * 1000;          // [J] a pairing code lasts ten minutes
export const MEDIA_TTL_MS = 24 * 3600 * 1000;       // [J] a replay link lasts one day
export const REVIEWING = 'Your coach is reviewing your assessment.';
const fin = v => v != null && Number.isFinite(+v);

/* ---------- A deterministic hash (placeholder signature, not security) ---------- */
// FNV-1a, 32-bit (convention). Two seeds side by side so a one-character change alters the whole value. This only
// detects tampering with the token text; the server must sign real tokens with a secret.
const fnv = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36).padStart(7, '0'); };
export const hash = (s, key = '') => fnv(`a|${key}|${s}`) + fnv(`b|${s}|${key}`);

/* ---------- The assessment ---------- */
/** A new assessment. The ID comes from the inputs and seq (no randomness), so the same call gives the same ID. */
export function makeAssessment({ orgId, squadId = null, athleteId, coachId, consent = null, protocol, sport = null, role = null, season = null, programmeVersion = null, now, seq = 0 }) {
  const id = `pa-${hash([orgId, squadId, athleteId, coachId, protocol, now, seq].join('|'))}`;
  return {
    id, orgId, squadId, athleteId, coachId, protocol, sport, role, season, programmeVersion,
    consentVersion: consent?.version ?? null, consentAt: consent?.at ?? null,
    status: 'created', createdAt: now, history: [],
    media: { keep: 'results-only', deleteAfterAnalysis: true }, // replay needs its own opt-in (replayConsent)
  };
}

export const STATES = ['created', 'capturing', 'quality-check', 'needs-retake', 'queued', 'uploading', 'processing', 'ready-for-review', 'approved', 'delivered', 'revised', 'revoked', 'failed'];
const NEXT = {
  created: ['capturing'],
  capturing: ['quality-check'],
  'quality-check': ['needs-retake', 'queued'],
  'needs-retake': ['capturing'],
  queued: ['uploading'],
  uploading: ['processing', 'queued'], // back to the queue when a transfer is interrupted
  processing: ['ready-for-review'],
  'ready-for-review': ['approved'],
  approved: ['delivered'],
  delivered: ['revised'],
  revised: ['delivered'],
  failed: ['capturing'],
  revoked: [],
};
const CAN_FAIL = new Set(['created', 'capturing', 'quality-check', 'needs-retake', 'queued', 'uploading', 'processing', 'ready-for-review']);

/** Move to state `to`. ctx: { now, by }. Returns { ok, assessment } or { ok:false, reason } and nothing changes. */
export function transition(assessment, to, ctx = {}) {
  if (!assessment) return { ok: false, reason: 'missing' };
  const from = assessment.status;
  if (!STATES.includes(to)) return { ok: false, reason: `Unknown state "${to}".` };
  const allowed = (NEXT[from] || []).includes(to) || (to === 'failed' && CAN_FAIL.has(from)) || (to === 'revoked' && from !== 'revoked');
  if (!allowed) return { ok: false, reason: `Cannot go from ${from} to ${to}.` };
  return { ok: true, assessment: { ...assessment, status: to, history: [...assessment.history, { from, to, at: ctx.now ?? null, by: ctx.by ?? null }] } };
}

/* ---------- Pairing code and replay link: expiring, tied to one assessment ---------- */
const mint = (kind, assessmentId, now, ttlMs, key) => { const exp = now + ttlMs; return `${kind}.${assessmentId}.${exp}.${hash(`${kind}|${assessmentId}|${exp}`, key)}`; };
function check(kind, token, { assessmentId, now, key = '' }) {
  const p = String(token || '').split('.');
  if (p.length !== 4 || p[0] !== kind) return { ok: false, reason: 'malformed' };
  const [, id, exp, sig] = p;
  if (sig !== hash(`${kind}|${id}|${exp}`, key)) return { ok: false, reason: 'tampered' };
  if (id !== assessmentId) return { ok: false, reason: 'other-assessment' };
  if (!(now < +exp)) return { ok: false, reason: 'expired' };
  return { ok: true, reason: null };
}
export const pairToken = ({ assessmentId, now, ttlMs = PAIR_TTL_MS, key = '' }) => mint('pt1', assessmentId, now, ttlMs, key);
export const checkPairToken = (token, { assessmentId, now, key = '' }) => check('pt1', token, { assessmentId, now, key });
export const mediaLink = ({ assessmentId, now, ttlMs = MEDIA_TTL_MS, key = '' }) => mint('ml1', assessmentId, now, ttlMs, key);
export const checkMediaLink = (token, { assessmentId, now, key = '' }) => check('ml1', token, { assessmentId, now, key });

/* ---------- Before the record button ---------- */
/**
 * cameras: [{ id, ready, permission: 'granted'|'denied'|'prompt' }]. Returns { ok, missing, cameras (ready ids),
 * singleView }. With one usable camera the result says singleView: true and lists one camera only.
 */
export function confirmBeforeRecord({ athleteConfirmed = false, cameras = [], expectedCameras = 2 } = {}) {
  const missing = [];
  if (!athleteConfirmed) missing.push('athlete-confirmation');
  const ready = cameras.filter(c => c && c.ready && c.permission === 'granted').map(c => c.id);
  for (const c of cameras) if (!(c && c.ready && c.permission === 'granted')) missing.push(`camera:${c?.id ?? '?'}`);
  if (ready.length < expectedCameras) missing.push('camera-count');
  return { ok: missing.length === 0, missing, cameras: ready, singleView: ready.length === 1 };
}

/* ---------- Upload and analysis queue ---------- */
// queue = { jobs: { [jobId]: job }, order: [jobId], reports: { [assessmentId]: report }, revoked: { [athleteId]: at },
//           deletions: [{ assessmentId, files, at }], log: [{ at, jobId, event }] }
export const emptyQueue = () => ({ jobs: {}, order: [], reports: {}, revoked: {}, deletions: [], log: [] });
const ACTIVE = new Set(['queued', 'uploading', 'interrupted', 'processing']);
const withJob = (q, job, event, at) => ({ ...q, jobs: { ...q.jobs, [job.id]: job }, log: [...q.log, { at: at ?? null, jobId: job.id, event }] });

/** Add a job { id, assessmentId, athleteId, filename?, bytesTotal?, now }. Refused for revoked consent. */
export function enqueue(queue, job) {
  const q = queue || emptyQueue();
  if (!job?.id || !job.assessmentId || !job.athleteId) return { ok: false, reason: 'A job needs an id, an assessment ID and an athlete.', queue: q };
  if (q.revoked[job.athleteId]) return { ok: false, reason: 'revoked', queue: q };
  if (q.jobs[job.id]) return { ok: true, duplicate: true, queue: q };
  const j = { id: job.id, assessmentId: job.assessmentId, athleteId: job.athleteId, filename: job.filename ?? null, bytesTotal: job.bytesTotal ?? null, bytesDone: 0, status: 'queued', attempts: 0, enqueuedAt: job.now ?? null, uploadStartedAt: null, uploadedAt: null, processingStartedAt: null, doneAt: null };
  return { ok: true, queue: { ...withJob(q, j, 'enqueued', job.now), order: [...q.order, j.id] } };
}

/** Record progress: stage 'uploading' | 'interrupted' | 'uploaded' | 'processing'. */
export function stage(queue, jobId, st, { now = null, bytesDone = null } = {}) {
  const j = queue.jobs[jobId]; if (!j) return { ok: false, reason: 'unknown-job', queue };
  if (!ACTIVE.has(j.status)) return { ok: false, reason: j.status, queue };
  const n = { ...j };
  if (st === 'uploading') { n.status = 'uploading'; n.uploadStartedAt ??= now; n.attempts++; }
  else if (st === 'interrupted') { n.status = 'interrupted'; if (fin(bytesDone)) n.bytesDone = bytesDone; }
  else if (st === 'uploaded') { n.status = 'processing'; n.uploadedAt = now; n.bytesDone = n.bytesTotal ?? n.bytesDone; }
  else if (st === 'processing') { n.status = 'processing'; n.processingStartedAt = now; }
  else return { ok: false, reason: `Unknown stage "${st}".`, queue };
  return { ok: true, queue: withJob(queue, n, st, now) };
}
/** Carry on an interrupted transfer from bytesDone (the bytes already sent are kept, not sent again). */
export function resume(queue, jobId, bytesDone, { now = null } = {}) {
  const j = queue.jobs[jobId]; if (!j) return { ok: false, reason: 'unknown-job', queue };
  if (!ACTIVE.has(j.status)) return { ok: false, reason: j.status, queue };
  const from = fin(bytesDone) ? Math.max(0, Math.min(+bytesDone, j.bytesTotal ?? +bytesDone)) : j.bytesDone;
  const n = { ...j, status: 'uploading', bytesDone: from, resumedFrom: from, attempts: j.attempts + 1, uploadStartedAt: j.uploadStartedAt ?? now };
  return { ok: true, resumeFrom: from, queue: withJob(queue, n, 'resumed', now) };
}

/**
 * The analysis finished. result must name the same assessmentId as the job (and, if it names an athlete, the same
 * athlete); file names are ignored. A second completion of the same job is ignored: one report only.
 */
export function complete(queue, jobId, result, { now = null } = {}) {
  const j = queue.jobs[jobId]; if (!j) return { ok: false, reason: 'unknown-job', queue };
  if (j.status === 'done') return { ok: true, duplicate: true, queue, report: queue.reports[j.assessmentId] };
  if (j.status === 'cancelled' || queue.revoked[j.athleteId]) return { ok: false, reason: 'cancelled', queue };
  if (!result || result.assessmentId !== j.assessmentId) return { ok: false, reason: 'assessment-mismatch', queue };
  if (result.athleteId != null && result.athleteId !== j.athleteId) return { ok: false, reason: 'athlete-mismatch', queue };
  if (queue.reports[j.assessmentId]) return { ok: true, duplicate: true, queue, report: queue.reports[j.assessmentId] };
  const report = { assessmentId: j.assessmentId, athleteId: j.athleteId, jobId, at: now, result: { ...result, athleteId: j.athleteId }, replay: 'off' };
  const n = { ...j, status: 'done', doneAt: now };
  const q = withJob(queue, n, 'completed', now);
  return { ok: true, queue: { ...q, reports: { ...q.reports, [j.assessmentId]: report } }, report };
}

/**
 * The athlete withdrew consent: their waiting jobs are cancelled, anything made from their video is marked for
 * deletion, replay is blocked and new jobs are refused.
 */
export function revokeConsent(queue, athleteId, { now = null } = {}) {
  let q = { ...queue, revoked: { ...queue.revoked, [athleteId]: now ?? true } };
  const cancelled = [], deletions = [];
  for (const id of q.order) {
    const j = q.jobs[id]; if (j.athleteId !== athleteId) continue;
    if (ACTIVE.has(j.status)) { q = withJob(q, { ...j, status: 'cancelled', cancelledAt: now }, 'cancelled', now); cancelled.push(id); }
  }
  const reports = { ...q.reports };
  for (const [aid, r] of Object.entries(reports)) {
    if (r.athleteId !== athleteId) continue;
    deletions.push({ assessmentId: aid, files: [...(r.result?.files || []), ...(r.result?.media || [])], at: now });
    reports[aid] = { ...r, replay: 'blocked', result: { ...r.result, files: [], media: [] } };
  }
  return { ok: true, cancelled, deletions, queue: { ...q, reports, deletions: [...q.deletions, ...deletions] } };
}

/** Upload, queue, processing and end-to-end times in ms; null where a stage has no time yet. No estimates. */
export function timings(job) {
  const d = (a, b) => (fin(a) && fin(b) ? b - a : null);
  return { upload: d(job?.uploadStartedAt, job?.uploadedAt), queue: d(job?.uploadedAt, job?.processingStartedAt), processing: d(job?.processingStartedAt, job?.doneAt), endToEnd: d(job?.enqueuedAt, job?.doneAt) };
}

/* ---------- Programme changes: draft vs active, then approval ---------- */
const FIELDS = ['sets', 'reps', 'load', 'rest', 'frequency'];
const pickF = e => (e ? Object.fromEntries(FIELDS.map(k => [k, e[k] ?? null])) : null);

/** Before and after for each exercise. active: { version, exercises: [{ id, name?, ...FIELDS }] }; draft: { exercises }. */
export function diffDraft(activeProgramme, draft) {
  const A = new Map((activeProgramme?.exercises || []).map(e => [e.id, e])), D = new Map((draft?.exercises || []).map(e => [e.id, e]));
  const changes = [];
  for (const id of new Set([...A.keys(), ...D.keys()])) {
    const a = A.get(id), d = D.get(id);
    const kind = !a ? 'added' : !d ? 'removed' : FIELDS.some(k => (a[k] ?? null) !== (d[k] ?? null)) ? 'changed' : null;
    if (kind) changes.push({ changeId: id, exercise: (d || a).name ?? id, kind, before: pickF(a), after: pickF(d) });
  }
  return { baseVersion: activeProgramme?.version ?? null, changes };
}

/**
 * state: { programme: { version, exercises }, drafts: { [assessmentId]: draft }, idem: {}, audit: [], pendingNotify: [] }.
 * mode 'report-only' never changes the programme; 'apply' applies only the chosen changeIds. A repeat with the same
 * idempotencyKey returns the first result without a second revision. If the programme moved since the diff, nothing
 * is applied and a fresh diff is returned to reopen. ctx.notify throwing never undoes or repeats the change.
 * Returns { ok, state, result } or { ok:false, reason, state, reopen? }.
 */
export function approveChanges(state, { assessmentId, changeIds = null, baseVersion, by, mode = 'apply', idempotencyKey, now }, ctx = {}) {
  const st = { programme: state.programme, drafts: state.drafts || {}, idem: state.idem || {}, audit: state.audit || [], pendingNotify: state.pendingNotify || [] };
  if (idempotencyKey && st.idem[idempotencyKey]) return { ok: true, replay: true, state, result: st.idem[idempotencyKey] };
  if (mode !== 'apply' && mode !== 'report-only') return { ok: false, reason: 'mode', state };
  if (ctx.db && ctx.clubId && !isStaff(ctx.db, by, ctx.clubId)) return { ok: false, reason: 'not-staff', state };
  const draft = st.drafts[assessmentId]; if (!draft) return { ok: false, reason: 'no-draft', state };
  if (baseVersion !== st.programme.version) return { ok: false, reason: 'stale', state, reopen: diffDraft(st.programme, draft) };
  const diff = diffDraft(st.programme, draft), ids = changeIds ?? diff.changes.map(c => c.changeId);
  const unknown = ids.filter(id => !diff.changes.some(c => c.changeId === id));
  if (unknown.length) return { ok: false, reason: 'unknown-change', unknown, state };
  let programme = st.programme, applied = [];
  if (mode === 'apply' && ids.length) {
    const ex = new Map(programme.exercises.map(e => [e.id, { ...e }]));
    for (const c of diff.changes.filter(c => ids.includes(c.changeId))) {
      if (c.kind === 'removed') ex.delete(c.changeId);
      else ex.set(c.changeId, { ...(ex.get(c.changeId) || { id: c.changeId, name: c.exercise }), ...c.after });
      applied.push(c.changeId);
    }
    programme = { ...programme, version: programme.version + 1, exercises: [...ex.values()] };
  }
  const entry = { v: st.audit.length + 1, at: now, by, assessmentId, mode, changeIds: applied.length ? applied : ids, fromVersion: st.programme.version, toVersion: programme.version, idempotencyKey: idempotencyKey ?? null };
  let notify = 'not-needed';
  if (ctx.notify) { try { ctx.notify({ assessmentId, version: programme.version, mode }); notify = 'sent'; } catch { notify = 'failed'; } }
  const result = { mode, applied, programmeVersion: programme.version, auditV: entry.v, notify };
  const next = { ...st, programme, audit: [...st.audit, { ...entry, notify }], idem: idempotencyKey ? { ...st.idem, [idempotencyKey]: result } : st.idem,
    pendingNotify: notify === 'failed' ? [...st.pendingNotify, { assessmentId, version: programme.version, at: now }] : st.pendingNotify };
  return { ok: true, state: next, result };
}

/* ---------- What the athlete sees ---------- */
const RELEASED = new Set(['approved', 'delivered', 'revised']);
const RAW_NUMBER = /\d\s*(°|deg|degrees)\b|\d\s*°/i;

/**
 * The athlete's version. report.lines: [{ text, audience: 'athlete'|'coach', athleteId? }]. Before approval: the
 * reviewing message only. After: plain-language athlete lines about this athlete, with no raw angles, coach-only
 * notes or flags, or anyone else.
 */
export function athletePayload(assessment, report, { viewer } = {}) {
  if (!assessment || !viewer || viewer.athleteId !== assessment.athleteId) return { status: 'Not available.' };
  if (!RELEASED.has(assessment.status)) return { status: REVIEWING };
  if (report?.assessmentId && report.assessmentId !== assessment.id) return { status: 'Not available.' };
  const lines = (report?.lines || [])
    .filter(l => l && l.audience === 'athlete' && (l.athleteId == null || l.athleteId === assessment.athleteId))
    .map(l => String(l.text || '').trim()).filter(t => t && !RAW_NUMBER.test(t));
  return { status: 'ready', assessmentId: assessment.id, lines };
}

/* ---------- Who may open it ---------- */
/** Replay is a separate opt-in: who may watch, for how long, and it can be withdrawn. */
export const replayConsent = ({ athleteId, recipients = [], retentionDays = 30, now }) => ({ athleteId, recipients: [...recipients], givenAt: now, expiresAt: now + retentionDays * 24 * 3600 * 1000, revokedAt: null }); // [J] 30-day default retention
export const revokeReplay = (c, now) => ({ ...c, revokedAt: now });
export const replayAllowed = (c, uid, now) => !!c && !c.revokedAt && now < c.expiresAt && c.recipients.includes(uid);

/**
 * May uid open this assessment? opts: { now, kind: 'report'|'media', mediaToken, replay }.
 * Refused: another club, a coach not on this squad, an old consent version, consent withdrawn, an expired or
 * wrong media link, or media without a replay opt-in. Returns { ok, as: 'staff'|'athlete', reason }.
 */
export function canView(db, uid, assessment, { now, kind = 'report', mediaToken = null, replay = null } = {}) {
  if (!assessment) return { ok: false, reason: 'missing' };
  const ath = db.athletes.find(a => a.id === assessment.athleteId);
  if (assessment.consentVersion !== CONSENT_VERSION) return { ok: false, reason: 'consent-old' };
  if (!ath || !uploadGate(ath, now).ok) return { ok: false, reason: 'consent' };
  const club = db.clubs.find(c => c.id === assessment.orgId);
  const staffRow = db.staff.find(s => s.clubId === assessment.orgId && s.userId === uid);
  const isOwner = club?.ownerId === uid;
  const staff = isStaff(db, uid, assessment.orgId) && (isOwner || uid === assessment.coachId || (staffRow && (!staffRow.squadId || staffRow.squadId === assessment.squadId)));
  const athlete = athleteOf(db, uid).some(a => a.id === assessment.athleteId);
  if (!staff && !athlete) return { ok: false, reason: isStaff(db, uid, assessment.orgId) ? 'unrelated-coach' : 'other-club' };
  if (kind === 'media') {
    if (!assessment.media || assessment.media.keep === 'results-only' && !replay) return { ok: false, reason: 'no-replay' };
    if (!replayAllowed(replay, uid, now)) return { ok: false, reason: 'no-replay' };
    const link = checkMediaLink(mediaToken, { assessmentId: assessment.id, now });
    if (!link.ok) return { ok: false, reason: `link-${link.reason}` };
  }
  return { ok: true, as: staff ? 'staff' : 'athlete', reason: null };
}

/* ---------- When the analysis service cannot help ---------- */
export const RECOVERY = ['retry', 'retake', 'manual import', 'cancel'];
const FAIL_TEXT = {
  rejected: 'The clip could not be read. Check the framing and lighting, then try again or record it again.',
  timeout: 'The analysis took too long and was stopped. Nothing was saved.',
  unavailable: 'The analysis service is not available right now. Nothing was saved.',
  'no-gpu': 'The analysis server is not running right now. Nothing was saved.',
};
/**
 * Never a stand-in result. Demo output is labelled and cannot be saved as a real assessment; any failure returns
 * no result and the recovery choices.
 */
export function serviceOutcome({ mode = 'production', gpu = true, status = 'ok' } = {}) {
  if (mode === 'demo') return { kind: 'demo', demo: true, label: 'Demo only: example numbers, not this athlete.', saveable: false, result: null, choices: [] };
  const fail = status !== 'ok' ? status : !gpu ? 'no-gpu' : null;
  if (fail) return { kind: 'no-result', demo: false, saveable: false, result: null, reason: FAIL_TEXT[fail] || FAIL_TEXT.unavailable, status: fail, choices: [...RECOVERY] };
  return { kind: 'result', demo: false, saveable: true, choices: [] };
}
