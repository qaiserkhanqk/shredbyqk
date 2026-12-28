// Deep analysis card in the Performance Lab (js/perflab-ui.js). Only shown when js/deep.js deepOffered() is true
// (developer flag + server address + this phone's access key) and the athlete has passed the Performance Lab consent
// gate. It hands a result to perflab-ui's own send() so it becomes an ordinary club test: the coach reviews it first.
import * as D from './deep.js';
import { modalTransport, uploadResumable } from './deep-upload.js';
import { readMeta, clipPlan, shrink, recorderType } from './deep-clip.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = el => { const v = parseFloat(el?.value); return Number.isFinite(v) ? v : null; };

/* ---------- Deleting kept videos (26 Dec 2026, launch audit M15) ----------
 * S.deep.kept = [{ id, until, owner?, del? }]. del: she asked for this one to be deleted (when) and the server has not
 * confirmed it yet. It is tried again when the card opens, when the signal returns and when the app starts, for the
 * account that made it only. Nothing is called deleted without the server's own receipt. */
const GRACE = 2 * 864e5; // [J] the server's daily clean-up removes a video after its keep period; its id is forgotten two days later
const mine = (S, k) => !k.owner || !S.ownerUid || k.owner === S.ownerUid;
const keptList = (S, now = Date.now()) => (S.deep?.kept || []).filter(k => (k.del ? k.until + GRACE : k.until) > now);
export const waitingDeletes = (setting, now = Date.now()) => (setting?.kept || []).filter(k => k.del && k.until + GRACE > now);
let dropping = null, live = null;
/** Ask the server to delete kept videos. all: true = every one (she tapped), false = only those still waiting. */
export function dropKept(ctx, { all = false, fetchFn } = {}) {
  if (dropping) return dropping.then(() => dropKept(ctx, { all, fetchFn }));
  return (dropping = (async () => {
    const S = ctx.S, uid = S.ownerUid || null, same = () => (S.ownerUid || null) === uid && !!S.deep;
    if (!S.deep) return { asked: 0, deleted: 0, waiting: 0 };
    S.deep.kept = keptList(S);
    if (all) { for (const k of S.deep.kept) if (mine(S, k)) { k.del ||= Date.now(); if (uid) k.owner = uid; } ctx.persist?.(); } // asked for before the network, so a restart remembers
    const todo = S.deep.kept.filter(k => k.del && mine(S, k)).map(k => k.id); let deleted = 0;
    const t = todo.length ? modalTransport({ endpoint: D.DEEP_CONFIG.endpoint, key: D.accessKey(), ...(fetchFn ? { fetchFn } : {}) }) : null;
    for (const id of todo) {
      const r = await t.remove(id);
      if (!same()) return { asked: todo.length, deleted, waiting: 0, stopped: true }; // the account changed meanwhile: its record is not touched
      if (r.deleted) { deleted++; S.deep.kept = S.deep.kept.filter(k => k.id !== id); ctx.persist?.(); }
    }
    const waiting = waitingDeletes(S.deep).length;
    if (!S.deep.kept.length) { delete S.deep.kept; if (!Object.keys(S.deep).length) S.deep = null; ctx.persist?.(); }
    return { asked: todo.length, deleted, waiting };
  })().finally(() => { dropping = null; }));
}
const plural = n => `${n} video${n === 1 ? '' : 's'}`;
export function dropLine({ asked, deleted, waiting }) {
  if (!asked) return 'No kept videos left on the server.';
  if (!waiting) return `The server confirmed: ${plural(deleted)} deleted.`;
  return `${deleted ? `${plural(deleted)} deleted. ` : ''}${plural(waiting)} not confirmed deleted yet. The app will ask the server again.`;
}
/** The delete control and what is still waiting. Shown with or without an agreement, so it never goes out of reach. */
export function keptBlock(setting, now = Date.now()) {
  const kept = (setting?.kept || []).filter(k => (k.del ? k.until + GRACE : k.until) > now), wait = waitingDeletes(setting, now); if (!kept.length) return '';
  const last = wait.length ? new Date(Math.max(...wait.map(k => k.until))).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  return `${wait.length ? `<p class="small" id="dpWaiting" role="status" style="margin:0">Waiting for the server to confirm that ${plural(wait.length)} ${wait.length === 1 ? 'is' : 'are'} deleted. The app tries again by itself. The server is set to remove ${wait.length === 1 ? 'it' : 'them'} by ${esc(last)} in any case.</p>` : ''}
    <div class="btn-row"><button type="button" class="ghost" id="dpDeleteKept">${wait.length === kept.length ? 'Try deleting again now' : `Delete my kept videos now (${kept.length})`}</button></div>`;
}
/** At app start and when the signal returns: finish deletions that were not confirmed. */
export async function retryDeletes(ctx) {
  if (!waitingDeletes(ctx.S.deep).length || !D.DEEP_CONFIG.endpoint || !D.accessKey()) return null;
  return dropKept(ctx);
}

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
    <label class="check"><input type="checkbox" id="dpKeep"${waitingDeletes(setting).length ? ' disabled' : ''}> Keep my videos on the server for <select id="dpKeepDays" aria-label="How many days">${D.KEEP_DAYS.map(d => `<option value="${d}"${d === 30 ? ' selected' : ''}>${d} days</option>`).join('')}</select> (otherwise they’re deleted after processing)</label>${waitingDeletes(setting).length ? '<p class="muted small" style="margin:0">Keeping new videos is paused until the server confirms the earlier deletion.</p>' : ''}
    ${consented ? '' : `<label class="check"><input type="checkbox" id="dpConsent"> ${esc(D.CONSENT_TEXT)}</label>`}
    <div class="btn-row"><button type="button" class="cta" id="dpSend">Send for deep analysis</button></div>
    <progress id="dpProg" max="1" value="0" hidden style="width:100%"></progress>
    <p class="muted small" style="margin:0">Coaching and screening grade estimates, each with an expected error taken from published studies (not yet checked on Shred's own tests). Angles the cameras can’t judge well are left out. Your coach sees the report before you do.</p>
    ${keptBlock(setting)}
    ${consented ? '<div class="btn-row"><button type="button" class="ghost" id="dpWithdraw">Withdraw my agreement for deep analysis</button></div>' : ''}</div>`;
}

/** One video: trim, shrink on the phone if large, then resumable upload. Resolves to { uploadId, role, startS, endS }. */
async function prepare(file, role, startS, endS, { transport, onStep, onBytes, signal }) {
  const meta = await readMeta(file);
  const plan = clipPlan(meta, { startS, endS, maxSeconds: D.DEEP_CONFIG.maxSeconds, canRecord: !!recorderType() });
  let blob = file, s = plan.startS, e = plan.endS;
  if (plan.shrink) {
    onStep('Making the video smaller on this phone…');
    const small = await shrink(file, plan, { onProgress: f => onBytes(f, 1) });
    if (small) { blob = small; s = 0; e = null; } // the shrunk copy already starts at the trim point
  }
  onStep('Uploading… (it carries on if the signal drops)');
  const uploadId = await uploadResumable(blob, { transport, onProgress: onBytes, signal });
  return { uploadId, role, startS: s, endS: e };
}

/**
 * Wire the card. send: perflab-ui's send(getResult) (consent re-check, addTest for the coach, status line).
 * me: the Performance Lab athlete. ctx: the app context (S, persist, toast).
 */
export function wireDeep({ ctx, me, send, status }) {
  // Delete kept videos early, or withdraw this feature's agreement (which also deletes them).
  const del = $('#dpDeleteKept'); if (del) del.onclick = async () => { const r = await dropKept(ctx, { all: true }); if (r.stopped) return; ctx.toast(dropLine(r)); ctx.rerender?.(); };
  const wd = $('#dpWithdraw'); if (wd) wd.onclick = async () => {
    // Use stops first, before any request: the agreement goes and an upload under way is cancelled. Then the deletions.
    const kept = keptList(ctx.S); ctx.S.deep = kept.length ? { kept } : null; ctx.persist?.(); live?.abort();
    const r = await dropKept(ctx, { all: true }); if (r.stopped) return;
    ctx.toast(`Agreement withdrawn. Nothing more is sent for deep analysis.${r.asked ? ` ${dropLine(r)}` : ''}`); ctx.rerender?.();
  };
  if (waitingDeletes(ctx.S.deep).length) retryDeletes(ctx).then(r => { if (r?.deleted) ctx.rerender?.(); });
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
    if (box) { ctx.S.deep = { ...(ctx.S.deep || {}), ...D.deepConsentOn() }; ctx.persist?.(); }
    const keep = $('#dpKeep').checked && !waitingDeletes(ctx.S.deep).length, keepDays = +$('#dpKeepDays').value, board = !!$('#dpBoard')?.checked && !!b;
    send(async (preset, arm, pinned) => {
      // pinned: the session the screen was drawn in (js/owner.js). Every upload chunk, the job start and every poll
      // re-check it, so after a sign-out, another account or "Delete all my data" nothing more is sent (19 Dec 2026).
      const fetchFn = pinned?.fetch() || globalThis.fetch, ctl = (live = new AbortController()), guard = () => { pinned?.guard(); if (ctl.signal.aborted || !(ctx.S.deep?.consentAt > 0)) throw new Error('Stopped: you withdrew your agreement for deep analysis.'); };
      const transport = modalTransport({ endpoint: D.DEEP_CONFIG.endpoint, key: D.accessKey(), fetchFn });
      const opts = { transport, onStep: status, onBytes: bar, signal: ctl.signal }, videos = [];
      try {
        videos.push(await prepare(a, 'side', num($('#dpAS')), num($('#dpAE')), opts)); guard();
        if (b) videos.push(await prepare(b, $('#dpBRole').value, num($('#dpBS')), num($('#dpBE')), opts));
        guard();
      } catch (e) {
        if (ctl.signal.aborted && videos.length) { // withdrawn part-way: a video already sent is deleted too
          pinned?.guard(); const at = Date.now(), owner = ctx.S.ownerUid;
          ctx.S.deep = { ...(ctx.S.deep || {}), kept: [...(ctx.S.deep?.kept || []), ...videos.map(v => ({ id: v.uploadId, until: at + 864e5, del: at, ...(owner ? { owner } : {}) }))] };
          ctx.persist?.(); await dropKept(ctx, { fetchFn });
        }
        throw e;
      }
      $('#dpA').value = ''; if ($('#dpB')) $('#dpB').value = ''; // the app keeps no copy
      const p = ctx.S.profile || {};
      const req = D.jobRequest({ videos, preset, arm, heightCm: p.heightCm, massKg: p.weightKg, board, consent: D.consentPayload(me, { keepVideo: keep, keepDays }) });
      // Kept videos are remembered on the phone so the athlete can delete them early (ChatGPT review 04E, 2026-12-12).
      guard(); // before anything is written to the phone or the job is started
      if (keep) { const until = Date.now() + keepDays * 864e5; ctx.S.deep = { ...(ctx.S.deep || {}), kept: [...keptList(ctx.S), ...videos.map(v => ({ id: v.uploadId, until, ...(ctx.S.ownerUid ? { owner: ctx.S.ownerUid } : {}) }))] }; ctx.persist?.(); }
      const id = await D.startJob(req, { fetchFn });
      status(keep ? `Uploaded. The server works it out and keeps the videos for ${keepDays} days.` : 'Uploaded. The server works it out, then deletes the videos. This can take a few minutes.');
      const result = await D.waitJob(id, { fetchFn, onProgress: (step, f) => { status(`Working it out: ${esc(step)}`); bar(f, 1); } });
      if (prog) prog.hidden = true;
      guard(); // withdrawn while the server worked: the result is not used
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
