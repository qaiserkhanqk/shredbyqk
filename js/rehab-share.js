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

/** Turn sharing on or off, with the consent in the programme log. Returns the plan. */
export function setShare(plan, on, now = Date.now()) {
  const was = !!plan.share?.on;
  plan.share = { on: !!on, at: now, ...(on ? { since: was ? plan.share.since : now } : {}) };
  if (on !== was) (plan.notes ||= []).push({ at: now, kind: 'consent', text: on
    ? 'The patient agreed to share this programme with their coach or physio through the app\'s server.'
    : 'The patient stopped sharing this programme. The shared copy is deleted at the next sync.' });
  return plan;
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
