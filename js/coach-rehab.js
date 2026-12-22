// Coach dashboard: the rehab programme a client chose to share (comparison doc 2026-12-06, Part 1 gap #6).
// Read-only. The physio sees what the app saw: phase and checks, warning-sign pauses, every measurement with how it
// was taken, pain ratings, questionnaire totals, the clinicians who used clinician mode, and the programme log, and can
// export it as CSV or JSON for their own clinical record. Changes to the programme are made in clinician mode on the
// patient's phone, where the PIN and the audit trail are.
// Server: public.rehab_records (shared only with the coach the client had joined). Demo: this phone's own programme,
// when sharing is on.
import { LOCAL_ID } from './dash.js';
import { clinicianWords } from './rehab.js';
import { trendWords } from './outcomes.js';
import { rehabRecord, recordCsv, exportName } from './rehab-share.js';

// 22 Dec 2026: every value from a shared record goes through esc(), numbers included. The record is JSON the client's
// own account writes, so a "number" can be text (tests/coach-escape.test.mjs).
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const day = t => (t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '–');
const METHOD = { camera: 'camera', sensor: 'phone on limb', clinician: 'clinician goniometer', entered: 'entered by the patient', tape: 'tape' };
let ctx; // { state, cloud, toast }

export function initCoachRehab(c) {
  ctx = c; c.state.rehab ||= {};
  document.querySelector('#cdDetail').addEventListener('click', e => {
    const b = e.target.closest('[data-rhexport]'); if (!b) return;
    const r = ctx.state.rehab[ctx.state.sel]?.record; if (!r) return;
    const [ext, type, text] = b.dataset.rhexport === 'csv' ? ['csv', 'text/csv', recordCsv(r)] : ['json', 'application/json', JSON.stringify(r, null, 2)];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = exportName(r, ext);
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
}

/** Load the shared records: the newest per client. */
export async function loadRehab(ids) {
  if (!ctx) return;
  const map = {};
  if (ctx.state.demo) {
    let S = null; try { S = JSON.parse(localStorage.getItem('shred_qk_v1')); } catch {}
    const p = S?.rehab?.active;
    if (p?.share?.on) map[LOCAL_ID] = { record: rehabRecord(p, S.profile || {}), updated_at: new Date().toISOString(), consent_at: new Date(p.share.since ?? p.share.at).toISOString() };
  } else {
    for (const row of await ctx.cloud.rehabRecords(ids)) map[row.client_id] ||= row;
  }
  ctx.state.rehab = map;
}

/** The rehab block in a client's detail, or '' when nothing is shared. */
export function rehabHTML(c) {
  const row = ctx?.state.rehab[c.id]; if (!row) return '';
  const r = row.record, d = r.report || {};
  const m = (d.measurements || []).map(x => `<tr><td>${esc(x.name)}${x.side ? ` (${x.side === 'L' ? 'left' : 'right'})` : ''}</td><td>${esc(`${x.first}${x.unit} → ${x.latest}${x.unit}`)}${x.change ? (x.change.real ? ' · real change' : ' · within margin') : ''}</td><td>${esc((x.methods || ['camera']).map(k => METHOD[k] || k).join(', '))}</td></tr>`).join('');
  const pauses = (r.log || []).filter(n => n.kind === 'safety').slice(-3);
  return `<div class="cd-food cd-rehab"><span class="eyebrow">Rehab · shared by the client since ${day(Date.parse(row.consent_at))} · updated ${day(Date.parse(row.updated_at))}</span>
    <p class="small" style="margin:0"><b>${esc(d.condition || r.cond)}</b> · phase ${esc(d.phase ?? '–')} of ${esc(d.phases ?? '–')}${d.phaseName ? `: ${esc(d.phaseName)}` : ''}${d.injured ? ` · ${d.injured === 'L' ? 'left' : 'right'} side` : ''} · ${d.diagnosed ? (d.confirmedBy ? `confirmed by ${esc(d.confirmedBy)}` : 'patient reports a diagnosis') : 'not confirmed by a clinician'}</p>
    ${d.paused ? `<p class="small" style="margin:0;color:var(--bad)"><b>Paused by a warning sign</b> on ${day(d.paused.at)}: ${esc(d.paused.reason || d.paused.level)}. It restarts only in clinician mode on the client's phone, with a reason.</p>` : ''}
    <div class="cd-kv">
      <span>Pain limit</span><span>${esc(d.painLimit ?? '–')}/10 · ${esc(d.doseLevel || '')} dose</span>
      <span>Flare-ups (all session days)</span><span>${esc(d.flareUps ?? 0)}</span>
      <span>Pain during exercise, last days</span><span>${esc((d.painDays || []).map(p => p.during).join(', ') || '–')}</span>
      <span>Daily activities (PSFS)</span><span>${d.psfs ? `${esc(d.psfs.first)} → ${esc(d.psfs.latest)}/10` : '–'}</span>
      ${(d.outcomes || []).map(t => `<span>${esc(t.name)}</span><span>${esc(trendWords(t))}</span>`).join('')}
    </div>
    ${m ? `<table class="rp"><tr><th>Measurement</th><th>First → latest</th><th>How</th></tr>${m}</table>` : '<p class="muted small" style="margin:0">No measurements yet.</p>'}
    ${pauses.length ? `<p class="small" style="margin:0"><b>Warning signs</b><br>${pauses.map(n => `${day(n.at)}: ${esc(n.text)}`).join('<br>')}</p>` : ''}
    ${(r.clinicians || []).length ? `<p class="muted small" style="margin:0">Clinician mode used by: ${r.clinicians.map(x => esc(clinicianWords(x))).join('; ')}</p>` : ''}
    ${selfLogHTML(r.selfLog)}
    <details><summary class="small">Programme log (${(r.log || []).length})</summary><div class="small">${[...(r.log || [])].reverse().slice(0, 30).map(n => `<div>${day(n.at)} · ${esc(n.text)}</div>`).join('')}</div></details>
    <div class="btn-row"><button class="ghost" type="button" data-rhexport="csv">Export (CSV)</button><button class="ghost" type="button" data-rhexport="json">Export everything (JSON)</button></div>
    <p class="muted small" style="margin:0">Read-only. To change the programme, use clinician mode on the client's phone, so every change is logged under your name.</p></div>`;
}

/** "Ask my physio to review me" (js/joints.js), from the client's profile row. '' when none. */
export function reviewHTML(c, profile, ack = null) {
  const r = profile?.review_request; if (!r || !r.at) return '';
  // 20 Dec 2026 (QK decision F): "Mark as received" says only that a person saw the request arrive. Reviewing it and
  // clearing the client are separate: clinician mode on the client's phone, logged under the clinician's name.
  const got = ack && ack.review_id === r.id && Number(ack.review_rev) >= (r.rev || 1);
  return `<div class="cd-food cd-review"><span class="eyebrow">Review asked for · ${day(Date.parse(r.at))}${r.rev > 1 ? ' · reason updated by the client' : ''}</span>
    <p class="small" style="margin:0">${r.reason ? esc(String(r.reason).slice(0, 300)) : 'No reason given.'}</p>
    <p class="muted small" style="margin:0">The client was told this is not urgent care.${got ? ` Marked as received ${day(Date.parse(ack.acked_at))}. Not yet a review or a clearance: those are done in clinician mode on their phone.` : ''}</p>
    ${got ? '' : `<div class="btn-row"><button type="button" class="ghost" data-ackreview="${esc(c.id)}">Mark as received</button></div>`}</div>`;
}

/** Family history the client chose to share (the client's family screen, F1 18 Dec 2026): condition names only, read-only. '' when
 *  nothing is shared or it was withdrawn. Never which relative or an age, so none can be shown. */
export function familyShareHTML(profile) {
  const f = profile?.family_share; if (!f || !Array.isArray(f.conditions) || !f.conditions.length) return '';
  return `<div class="cd-food cd-family"><span class="eyebrow">Family history · shared by the client${f.at ? ` · ${day(+f.at || Date.parse(f.at))}` : ''}</span>
    <p class="small" style="margin:0">${f.conditions.slice(0, 20).map(x => esc(String(x).slice(0, 60))).join(', ')}</p>
    <p class="muted small" style="margin:0">Condition names in close relatives, as the client noted them. Not a diagnosis or a risk figure. The client can withdraw this at any time.</p></div>`;
}

/** The client's symptom diary and joint map inside a shared record (js/joints.js selfLogSummary). */
export function selfLogHTML(s) {
  if (!s) return '';
  const last = (s.diary || []).slice(-7), joints = (s.joints || []).slice(-12);
  return `<details><summary class="small">Symptom diary and joint map (${(s.diary || []).length} days, ${(s.flares || []).length} flares)</summary><div class="small">
    ${last.map(e => `<div>${esc(e.date)} · pain ${esc(e.pain ?? '–')} · stiffness ${esc(e.stiffMin ?? '–')} min · tiredness ${esc(e.fatigue ?? '–')} · swelling ${e.swelling == null ? '–' : e.swelling ? 'yes' : 'no'} · sleep ${esc(e.sleep ?? '–')} · stress ${esc(e.stress ?? '–')}</div>`).join('')}
    ${(s.flares || []).map(f => `<div>Flare: ${esc(f.start)} to ${esc(f.end || 'ongoing')}</div>`).join('')}
    ${joints.map(j => `<div>${esc(j.date)} · ${esc(j.label)}: ${esc((j.marks || []).join(', '))}</div>`).join('')}
    ${(s.buildUp || []).length ? `<div><b>Before past flares (patterns in the client's own logs):</b> ${s.buildUp.map(esc).join(' ')}</div>` : ''}
    <div class="muted">Self-reported. No disease-activity score is worked out.</div></div></details>`;
}
