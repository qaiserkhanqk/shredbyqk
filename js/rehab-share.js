// Sharing a rehab programme with the physio, and exporting it (comparison doc 2026-12-06, Part 1 gaps #6 and #3).
//
// Consent first: nothing about a rehab programme leaves the phone until the patient turns sharing on, and the
// consent is recorded in the programme log with its time. Turning it off deletes the shared copy at the next sync.
// The shared record is the whole programme history (measurements with how each was taken, check-ins, questionnaire
// totals, warning-sign pauses and the clinician log), plus the report summary, so the physio sees what the app saw.
// The same record exports as JSON (complete) or CSV (one row per event) for the clinic's own system.
// Pure functions: sync.js sends the row, app.js and coach-rehab.js draw the screens.

import { reportData } from './rehab.js';
import { selfLogRows } from './joints.js';

export const SHARE_VERSION = 1;
const iso = t => (t == null ? '' : new Date(t).toISOString());

/** Turn sharing on or off, with the consent in the programme log. Returns the plan.
 *  19 Dec 2026 (follow-up Phase 3): every change of decision raises share.rev, so an upload or a removal made under an
 *  older decision is never taken for the current one. share.ack is what the server last confirmed ({ rev, on, at });
 *  share.owner is the account the consent was given under (bound at the first confirmed upload when not signed in). */
export function setShare(plan, on, now = Date.now(), { owner = null } = {}) {
  const prev = plan.share || {}, was = !!prev.on, changed = !!on !== was;
  plan.share = { on: !!on, at: now, ...(on ? { since: was ? prev.since : now } : {}), rev: (prev.rev || 0) + (changed ? 1 : 0),
    ...(prev.ack ? { ack: prev.ack } : {}), owner: on && !was ? owner || null : prev.owner || null };
  if (changed) (plan.notes ||= []).push({ at: now, kind: 'consent', text: on
    ? 'The patient agreed to share this programme with their coach or physio through the app\'s server.'
    : 'The patient stopped sharing this programme. The shared copy is deleted at the next sync.' });
  return plan;
}

/* ---- Reconciling the server with the latest decision (19 Dec 2026, follow-up brief Phase 3) ----
 * R.unshare holds removals still to be confirmed by the server: one per programme and account, { id, rev, owner, at }
 * (older versions stored a bare programme id; it still runs). The latest explicit decision controls: a removal made
 * stale by a newer "share" is dropped instead of deleting the new record, and a "stop" stops any further upload. */
const entry = e => (typeof e === 'string' ? { id: e, rev: 0, owner: null } : { id: String(e?.id ?? ''), rev: e?.rev || 0, owner: e?.owner || null, ...(e?.at ? { at: e.at } : {}) });
const mine = (e, uid) => !e.owner || !uid || e.owner === uid;

/** The patient's choice on the share screen: records the decision and, when sharing stops, queues one removal for the
 *  programme (replacing an older one for the same account). Returns the plan. */
export function decideShare(R, plan, on, { now = Date.now(), owner = null } = {}) {
  const was = !!plan.share?.on;
  setShare(plan, on, now, { owner });
  if (was && !on) {
    const id = programmeId(plan), who = plan.share.owner || owner || null;
    R.unshare = [...(R.unshare || []).map(entry).filter(e => !(e.id === id && (!e.owner || !who || e.owner === who))), { id, rev: plan.share.rev, owner: who, at: now }];
  }
  return plan;
}

/** What the server must be told now, for this account: removals first, then the upload of a shared programme.
 *  `stale` are removals a newer "share" decision replaced. Pure. */
export function shareWork(R, uid) {
  const a = R?.active, aid = a ? programmeId(a) : null, s = a?.share || {}, ops = [], stale = [];
  for (const e of (R?.unshare || []).map(entry)) {
    if (!e.id || !mine(e, uid)) continue; // another account's removal waits for that account
    if (e.id === aid && s.on && (s.rev || 0) > e.rev) { stale.push(e); continue; }
    ops.push({ op: 'delete', id: e.id, rev: e.rev, owner: e.owner });
  }
  if (a && s.on && (!s.owner || !uid || s.owner === uid)) ops.push({ op: 'upsert', id: aid, rev: s.rev || 0 });
  return { ops, stale };
}
const same = (a, b) => a.id === b.id && a.rev === b.rev && (a.owner || null) === (b.owner || null);
/** Forget removals a newer "share" decision replaced. */
export function dropStale(R, stale) { if (stale?.length) R.unshare = (R.unshare || []).map(entry).filter(e => !stale.some(x => same(x, e))); }
/** The server took an upload made under decision `op.rev`. Recorded only when that is still the current decision. */
export function ackShareUpload(R, op, uid, now = Date.now()) {
  const a = R?.active; if (!a || programmeId(a) !== op.id || !a.share?.on || (a.share.rev || 0) !== op.rev) return false;
  a.share.ack = { rev: op.rev, on: true, at: now }; if (!a.share.owner && uid) a.share.owner = uid; return true;
}
/** The server confirmed a removal made under decision `op.rev`: that removal (and older ones for the programme) is
 *  done. A newer decision made meanwhile is left for the next step. 20 Dec 2026: an ended programme (in R.history)
 *  records the confirmed removal too, so its "still shared" line goes. */
export function ackShareRemoval(R, op, uid, now = Date.now()) {
  R.unshare = (R.unshare || []).map(entry).filter(e => !(e.id === op.id && e.rev <= op.rev && mine(e, uid)));
  for (const a of [R?.active, ...(R?.history || [])]) {
    if (a && programmeId(a) === op.id && a.share && !a.share.on && (a.share.rev || 0) === op.rev) a.share.ack = { rev: op.rev, on: false, at: now };
  }
  return true;
}

/* ---- Ending a programme (QK decision F, 20 Dec 2026) ----
 * Reproduced before: "End programme" moved a shared programme into the history with share.on still true. Nothing more
 * was uploaded (sync only sends the running programme), but the phone still called it shared, the consent log never
 * said sharing had stopped, and the share card (the only way to remove the copy) was gone with the programme.
 * Now: ending stops all future sharing of that programme by default and says so in its log. What the coach or physio
 * already received stays under the same permissions and retention as before (it is not deleted behind the person's
 * back); the person can ask for it to be deleted when ending, or later from the rehab screen (removeEndedCopy). A new
 * programme always starts unshared. */
const queueRemoval = (R, plan, who, now) => {
  const id = programmeId(plan);
  R.unshare = [...(R.unshare || []).map(entry).filter(e => !(e.id === id && (!e.owner || !who || e.owner === who))), { id, rev: plan.share.rev, owner: who, at: now }];
};
/** Stop sharing because the programme ends. removeCopy: also delete the copy already on the server. Returns the plan. */
export function endShare(R, plan, { now = Date.now(), removeCopy = false, owner = null } = {}) {
  const s = plan?.share; if (!s?.on) return plan;
  const who = s.owner || owner || null;
  plan.share = { ...s, on: false, at: now, rev: (s.rev || 0) + 1, ended: now, owner: who };
  (plan.notes ||= []).push({ at: now, kind: 'consent', text: removeCopy
    ? 'Programme ended. Sharing stopped, and the patient asked for the shared copy to be deleted at the next sync.'
    : 'Programme ended. Sharing stopped: nothing more is sent. The copy already shared stays with the coach or physio, under the same permissions, until the patient removes it.' });
  if (removeCopy) queueRemoval(R, plan, who, now);
  return plan;
}
/** Ended programmes whose last shared copy may still be on the server (uploaded, not confirmed removed, not queued). */
export function endedCopies(R = {}) {
  const queued = new Set((R.unshare || []).map(entry).map(e => e.id));
  return (R.history || []).filter(p => p?.share?.ended && !p.share.on && p.share.ack?.on && !queued.has(programmeId(p)));
}
/** Ask for an ended programme's shared copy to be deleted at the next sync. */
export function removeEndedCopy(R, plan, { now = Date.now(), owner = null } = {}) {
  if (!plan?.share?.ended || plan.share.on) return false;
  plan.share = { ...plan.share, rev: (plan.share.rev || 0) + 1, at: now };
  (plan.notes ||= []).push({ at: now, kind: 'consent', text: 'The patient asked for the shared copy of this ended programme to be deleted at the next sync.' });
  queueRemoval(R, plan, plan.share.owner || owner || null, now);
  return true;
}
/** Plain-words state of one programme's sharing: 'shared' | 'sending' | 'removing' | 'removed' | 'off'. */
export function shareStatus(plan, R = {}) {
  const s = plan?.share || {}, id = plan ? programmeId(plan) : null, ack = s.ack;
  if (s.on) return ack?.on && ack.rev === (s.rev || 0)
    ? { state: 'shared', text: 'Updates each time the app syncs.' }
    : { state: 'sending', text: 'Waiting to send. It goes at the next sync.' };
  if ((R.unshare || []).map(entry).some(e => e.id === id)) return { state: 'removing', text: 'Sharing stopped on this phone. The copy on the server is deleted at the next sync.' };
  if (ack && !ack.on && ack.rev === (s.rev || 0)) return { state: 'removed', text: 'Not shared. The copy on the server was deleted.' };
  return { state: 'off', text: 'Not shared.' };
}

/** A stable id for one programme: when it started. */
export const programmeId = plan => String(plan.startedAt || 0);

/** The full record the physio sees and the export holds. */
export function rehabRecord(plan, profile = {}, now = Date.now()) {
  const pick = (a, keys) => (a || []).map(x => Object.fromEntries(keys.filter(k => x[k] !== undefined).map(k => [k, x[k]])));
  return {
    v: SHARE_VERSION, programmeId: programmeId(plan), cond: plan.cond, generatedAt: now, sharedSince: plan.share?.since ?? null,
    report: reportData(plan, profile, now),
    tests: pick(plan.tests, ['at', 'test', 'side', 'value', 'L', 'R', 'method', 'by', 'quality', 'spread']),
    checkins: pick(plan.checkins, ['at', 'during', 'after', 'nextMorning']),
    outcomes: pick(plan.outcomes, ['at', 'id', 'value', 'method', 'by']),
    strength: pick(plan.strength, ['at', 'test', 'value', 'L', 'R', 'method', 'by']),
    validation: pick(plan.validation, ['at', 'test', 'side', 'method', 'app', 'ref', 'role']),
    clinicians: Object.entries(plan.clinicians || {}).map(([name, c]) => ({ name, ...c })),
    log: pick(plan.notes, ['at', 'by', 'kind', 'text']),
    // Symptom diary, joint map, function ratings and review requests (js/joints.js selfLogSummary; never medicines).
    ...(plan.selfLog ? { selfLog: plan.selfLog } : {}),
  };
}

/** The database row (supabase/schema.sql rehab_records). Null when the patient hasn't agreed to share. */
export function shareRow(uid, plan, profile = {}, now = Date.now()) {
  if (!uid || !plan?.share?.on) return null;
  return { client_id: uid, programme_id: programmeId(plan), cond: plan.cond, record: rehabRecord(plan, profile, now), consent_at: iso(plan.share.since ?? plan.share.at), updated_at: iso(now) };
}

/** One row per event, oldest first, for a spreadsheet or the clinic's system. */
export function recordRows(r) {
  const rows = [];
  for (const t of r.tests) {
    if (t.value != null) rows.push({ at: t.at, type: 'measurement', item: t.test, side: t.side || '', value: t.value, method: t.method || 'camera', by: t.by || '' });
    else for (const s of ['L', 'R']) if (t[s] != null) rows.push({ at: t.at, type: 'measurement', item: t.test, side: s, value: t[s], method: t.method || 'camera', by: t.by || '' });
  }
  for (const k of r.checkins) rows.push({ at: k.at, type: 'checkin', item: 'pain during exercise', side: '', value: k.during ?? '', method: 'self', by: '', detail: k.nextMorning != null ? `next morning ${k.nextMorning}` : '' });
  for (const o of r.outcomes) rows.push({ at: o.at, type: 'questionnaire', item: o.id, side: '', value: o.value, method: o.method, by: o.by || '' });
  for (const s of r.strength) rows.push({ at: s.at, type: 'strength', item: s.test, side: s.value != null ? '' : 'L/R', value: s.value ?? `${s.L ?? ''}/${s.R ?? ''}`, method: s.method || '', by: s.by || '' });
  rows.push(...selfLogRows(r.selfLog));
  for (const n of r.log) rows.push({ at: n.at, type: n.kind === 'safety' ? 'warning sign' : n.kind === 'consent' ? 'consent' : 'log', item: '', side: '', value: '', method: '', by: n.by || '', detail: n.text });
  return rows.sort((a, b) => a.at - b.at);
}

const CSV_COLS = ['at', 'type', 'item', 'side', 'value', 'method', 'by', 'detail'];
const cell = v => {
  const s = String(v ?? ''), formula = typeof v === 'string' && /^[=+\-@\t\r]/.test(s); // numbers stay numbers, even negative
  return formula || /[",\n\r]/.test(s) ? `"${(formula ? "'" : '') + s.replace(/"/g, '""')}"` : s;
};
/** CSV with a header, times in ISO 8601 UTC. Cells that a spreadsheet would run as a formula are quoted and escaped. */
export function recordCsv(r) {
  return [CSV_COLS.join(','), ...recordRows(r).map(x => CSV_COLS.map(k => cell(k === 'at' ? iso(x.at) : x[k])).join(','))].join('\n');
}

/** File name for an export: no patient name in it. */
export const exportName = (r, ext) => `shred-rehab-${r.cond}-${new Date(r.generatedAt).toISOString().slice(0, 10)}.${ext}`;
