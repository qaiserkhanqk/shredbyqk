// Deep analysis card in the Performance Lab (js/perflab-ui.js). Only shown when js/deep.js deepOffered() is true
// (developer flag + server address + this phone's access key) and the athlete has passed the Performance Lab consent
// gate. It hands a result to perflab-ui's own send() so it becomes an ordinary club test: the coach reviews it first.
import * as D from './deep.js';
import { modalTransport, uploadResumable } from './deep-upload.js';
import { readMeta, clipPlan, shrink, recorderType } from './deep-clip.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = el => { const v = parseFloat(el?.value); return Number.isFinite(v) ? v : null; };

/** The card's HTML. setting: ctx.S.deep ({ consentAt, consentVersion }). */
export function deepCard(setting) {
  const consented = setting?.consentAt > 0 && setting?.consentVersion === D.CONSENT_VERSION;
  const fileRow = (id, label) => `<label class="field">${label}<input id="${id}" type="file" accept="video/*"></label>
    <div class="grid2"><label class="field">Start at (seconds)<input id="${id}S" type="number" min="0" step="0.1" inputmode="decimal" placeholder="0"></label>
      <label class="field">Stop at (seconds)<input id="${id}E" type="number" min="0" step="0.1" inputmode="decimal" placeholder="end"></label></div>`;
  return `<div class="card stack" id="dpCard"><span class="eyebrow">Deep analysis · test</span><h2 class="display h3" style="margin:0">Two-camera estimate</h2>
    <p class="small" style="margin:0">Film the same reps from the side and from a front corner at the same time (two phones), or send one side-on video. Slow-motion side-on clips also give running numbers: foot strike, ground contact time, overstride and shin angle.</p>
    ${fileRow('dpA', 'Side-on video')}
    <details><summary class="small">Second camera (optional)</summary><div class="stack" style="margin-top:8px">
      ${fileRow('dpB', 'Second video')}
      <label class="field">Where was the second phone?<select id="dpBRole"><option value="angle">Front corner (about 45°)</option><option value="front">Straight in front</option></select></label>
      <label class="check"><input type="checkbox" id="dpBoard"> A printed checkerboard (8 × 6, 3 cm squares) was held up at the start</label>
    </div></details>
    <label class="check"><input type="checkbox" id="dpKeep"> Keep my videos on the server for <select id="dpKeepDays" aria-label="How many days">${D.KEEP_DAYS.map(d => `<option value="${d}"${d === 30 ? ' selected' : ''}>${d} days</option>`).join('')}</select> (otherwise they’re deleted after processing)</label>
    ${consented ? '' : `<label class="check"><input type="checkbox" id="dpConsent"> ${esc(D.CONSENT_TEXT)}</label>`}
    <div class="btn-row"><button type="button" class="cta" id="dpSend">Send for deep analysis</button></div>
    <progress id="dpProg" max="1" value="0" hidden style="width:100%"></progress>
    <p class="muted small" style="margin:0">Coaching and screening grade estimates, each with an expected error taken from published studies (not yet checked on Shred's own tests). Angles the cameras can’t judge well are left out. Your coach sees the report before you do.</p>
    ${(setting?.kept || []).length ? `<div class="btn-row"><button type="button" class="ghost" id="dpDeleteKept">Delete my kept videos now (${setting.kept.length})</button></div>` : ''}
    ${consented ? '<div class="btn-row"><button type="button" class="ghost" id="dpWithdraw">Withdraw my agreement for deep analysis</button></div>' : ''}</div>`;
}

/** One video: trim, shrink on the phone if large, then resumable upload. Resolves to { uploadId, role, startS, endS }. */
async function prepare(file, role, startS, endS, { transport, onStep, onBytes }) {
  const meta = await readMeta(file);
  const plan = clipPlan(meta, { startS, endS, maxSeconds: D.DEEP_CONFIG.maxSeconds, canRecord: !!recorderType() });
  let blob = file, s = plan.startS, e = plan.endS;
  if (plan.shrink) {
    onStep('Making the video smaller on this phone…');
    const small = await shrink(file, plan, { onProgress: f => onBytes(f, 1) });
    if (small) { blob = small; s = 0; e = null; } // the shrunk copy already starts at the trim point
  }
  onStep('Uploading… (it carries on if the signal drops)');
  const uploadId = await uploadResumable(blob, { transport, onProgress: onBytes });
  return { uploadId, role, startS: s, endS: e };
}

/**
 * Wire the card. send: perflab-ui's send(getResult) (consent re-check, addTest for the coach, status line).
 * me: the Performance Lab athlete. ctx: the app context (S, persist, toast).
 */
export function wireDeep({ ctx, me, send, status }) {
  // Delete kept videos early, or withdraw this feature's agreement (which also deletes them).
  const dropKept = async () => {
    const kept = (ctx.S.deep?.kept || []).filter(k => k.until > Date.now());
    if (kept.length) { const t = modalTransport({ endpoint: D.DEEP_CONFIG.endpoint, key: D.accessKey() }); for (const k of kept) await t.remove(k.id); }
    if (ctx.S.deep) delete ctx.S.deep.kept;
    return kept.length;
  };
  const del = $('#dpDeleteKept'); if (del) del.onclick = async () => { const n = await dropKept(); ctx.persist?.(); ctx.toast(n ? 'Deleted your kept videos from the server.' : 'No kept videos left on the server.'); ctx.rerender?.(); };
  const wd = $('#dpWithdraw'); if (wd) wd.onclick = async () => { await dropKept(); ctx.S.deep = null; ctx.persist?.(); ctx.toast('Agreement withdrawn. Nothing more is sent for deep analysis.'); ctx.rerender?.(); };
  const go = $('#dpSend'); if (!go) return;
  const prog = $('#dpProg');
  const bar = (a, b) => { if (prog) { prog.hidden = false; prog.value = b ? a / b : 0; } };
  go.onclick = () => {
    const a = $('#dpA').files?.[0], b = $('#dpB')?.files?.[0];
    if (!a) return ctx.toast('Add the side-on video first.');
    const box = $('#dpConsent');
    if (box && !box.checked) return ctx.toast('Tick the box to agree first.');
    const gate = D.deepGate(me, box ? D.deepConsentOn() : ctx.S.deep);
    if (!gate.ok && gate.need !== 'deep') return ctx.toast('Agreement for club tests is needed first.');
    if (box) { ctx.S.deep = D.deepConsentOn(); ctx.persist?.(); }
    const keep = $('#dpKeep').checked, keepDays = +$('#dpKeepDays').value, board = !!$('#dpBoard')?.checked && !!b;
    send(async (preset, arm, pinned) => {
      // pinned: the session the screen was drawn in (js/owner.js). Every upload chunk, the job start and every poll
      // re-check it, so after a sign-out, another account or "Delete all my data" nothing more is sent (19 Dec 2026).
      const fetchFn = pinned?.fetch() || globalThis.fetch, guard = () => pinned?.guard();
      const transport = modalTransport({ endpoint: D.DEEP_CONFIG.endpoint, key: D.accessKey(), fetchFn });
      const opts = { transport, onStep: status, onBytes: bar };
      const videos = [await prepare(a, 'side', num($('#dpAS')), num($('#dpAE')), opts)];
      guard();
      if (b) videos.push(await prepare(b, $('#dpBRole').value, num($('#dpBS')), num($('#dpBE')), opts));
      $('#dpA').value = ''; if ($('#dpB')) $('#dpB').value = ''; // the app keeps no copy
      const p = ctx.S.profile || {};
      const req = D.jobRequest({ videos, preset, arm, heightCm: p.heightCm, massKg: p.weightKg, board, consent: D.consentPayload(me, { keepVideo: keep, keepDays }) });
      // Kept videos are remembered on the phone so the athlete can delete them early (ChatGPT review 04E, 2026-12-12).
      guard(); // before anything is written to the phone or the job is started
      if (keep) { const until = Date.now() + keepDays * 864e5; ctx.S.deep = { ...(ctx.S.deep || {}), kept: [...(ctx.S.deep?.kept || []).filter(k => k.until > Date.now()), ...videos.map(v => ({ id: v.uploadId, until }))] }; ctx.persist?.(); }
      const id = await D.startJob(req, { fetchFn });
      status(keep ? `Uploaded. The server works it out and keeps the videos for ${keepDays} days.` : 'Uploaded. The server works it out, then deletes the videos. This can take a few minutes.');
      const result = await D.waitJob(id, { fetchFn, onProgress: (step, f) => { status(`Working it out: ${esc(step)}`); bar(f, 1); } });
      if (prog) prog.hidden = true;
      return result;
    });
  };
}

/** Plain-English cards for an approved report: what we saw, what it means, what to do. */
export function findingCardsHtml(report) {
  const cards = D.findingCards(report);
  if (!cards.length) return '';
  return `<div class="stack" style="gap:10px">${cards.map(c => `<div class="pf-finding stack" style="gap:4px">
    <p class="small" style="margin:0"><b>What we saw.</b> ${esc(c.saw)}</p>
    ${c.matters ? `<p class="small" style="margin:0"><b>What it means.</b> ${esc(c.matters)}</p>` : ''}
    <div class="small"><b>What to do.</b><ul class="muted" style="margin:4px 0 0;padding-left:16px">${c.todo.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div></div>`).join('')}</div>`;
}

/** Trend lines across repeat tests of one movement (needs two or more approved tests). */
export function trendHtml(reports) {
  const presets = [...new Set((reports || []).map(r => r.preset))];
  const blocks = presets.map(p => ({ p, name: (reports.find(r => r.preset === p) || {}).presetName || p, lines: D.trend(reports, p) })).filter(x => x.lines.length);
  if (!blocks.length) return '';
  return `<div class="card stack" id="dpTrend"><span class="eyebrow">Trend</span>${blocks.map(b => `<div><b class="small">${esc(b.name)}</b>
    ${b.lines.map(l => `<div class="lab-row"><span>${esc(l.label)}</span><span>${D.sparkline(l.points)}</span><span class="muted">${l.change > 0 ? '+' : ''}${l.change}° over ${l.points.length} tests</span></div>`).join('')}</div>`).join('')}</div>`;
}
