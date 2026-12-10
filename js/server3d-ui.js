// The "Server 3D analysis" card under the 3D Lab result. Logic and rules: server3d.js.
import { SERVER3D_CONFIG, CONSENT_TEXT, server3dOffered, server3dReady, consentOn, consentOff, submitJob, pollJob, displayRows, engineName, historyEntry } from './server3d.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let busy = false;

/** What the card shows. Pure: tested in tests/server3d.test.mjs. */
export function cardState({ profile, setting, hasVideo, config = SERVER3D_CONFIG }) {
  if (!server3dOffered({ profile, config })) return 'hidden';
  if (!server3dReady({ profile, setting, config })) return 'consent';
  return hasVideo ? 'ready' : 'needVideo';
}

/** Draw the card. opts: { file (side-on video or null), preset, heightCm, athlete, arm } */
export function offerServer3D(ctx, opts = {}) {
  const box = document.querySelector('#labServer3d');
  if (!box) return;
  SERVER3D_CONFIG.getToken = () => ctx.cloud?.()?.session?.access_token || null;
  const S = ctx.S, state = cardState({ profile: S.profile, setting: S.labServer3d, hasVideo: !!opts.file });
  box.hidden = state === 'hidden';
  if (state === 'hidden') { box.innerHTML = ''; return; }
  const head = '<span class="eyebrow">Server 3D analysis (test)</span><p class="muted small" style="margin:0">A second estimate from the side-on video alone, worked out on the app\'s server with a 3D body model.</p>';
  if (state === 'consent') {
    box.innerHTML = `${head}<p class="small" style="margin:0"><b>${esc(CONSENT_TEXT)}</b> Results are kept on the server for up to an hour so the app can collect them.</p>
      <div class="btn-row"><button type="button" class="cta" id="s3dAgree">Agree and switch on</button></div>`;
    box.querySelector('#s3dAgree').onclick = () => { S.labServer3d = consentOn(); ctx.persist(); offerServer3D(ctx, opts); };
    return;
  }
  box.innerHTML = `${head}<p class="muted small" style="margin:0">${esc(CONSENT_TEXT)}</p>
    ${state === 'ready' ? '<div class="btn-row"><button type="button" class="cta" id="s3dGo">Analyse the side video on the server</button></div>' : '<p class="small" style="margin:0">Add a side-on video and analyse it to use this.</p>'}
    <p class="muted small" id="s3dStatus" hidden></p><div id="s3dOut"></div>
    <div class="btn-row"><button type="button" class="ghost" id="s3dOff">Switch server analysis off</button></div>`;
  box.querySelector('#s3dOff').onclick = () => { S.labServer3d = consentOff(); ctx.persist(); offerServer3D(ctx, opts); };
  const go = box.querySelector('#s3dGo');
  if (go) go.onclick = () => run(ctx, opts, box).catch(e => { busy = false; go.disabled = false; status(box, e.message || 'The analysis failed.'); });
}

const status = (box, t) => { const el = box.querySelector('#s3dStatus'); if (el) { el.textContent = t; el.hidden = !t; } };

async function run(ctx, opts, box) {
  if (busy) return;
  const S = ctx.S;
  if (!server3dReady({ profile: S.profile, setting: S.labServer3d })) return offerServer3D(ctx, opts); // re-check at the moment of upload
  busy = true; box.querySelector('#s3dGo').disabled = true;
  status(box, 'Uploading the side video…');
  const id = await submitJob(opts.file, { preset: opts.preset, heightCm: opts.heightCm, massKg: S.profile?.weightKg, arm: opts.arm });
  status(box, 'Uploaded. The server reads it, then deletes the video.');
  const result = await pollJob(id, { onProgress: (st, p) => status(box, st === 'queued' ? 'Waiting for the server…' : `Working out the 3D body: ${Math.round(p * 100)}%`) });
  busy = false; box.querySelector('#s3dGo').disabled = false; status(box, '');
  const rows = displayRows(result), s = result.summary || {};
  box.querySelector('#s3dOut').innerHTML = `<p class="small" style="margin:0">Engine: <b>${esc(engineName(result))}</b></p>
    <div class="lab-row head"><span>Measurement</span><span>Min</span><span>Max</span><span>${esc(s.key?.label || 'Range')}</span></div>
    ${rows.map(r => `<div class="lab-row"><span>${esc(r.name)}</span><span>${r.min}</span><span>${r.max}</span><span><b>${r.main}</b></span></div>`).join('')}
    ${(s.flags || []).map(f => `<p class="fa-note low" style="margin:0">${esc(f)}</p>`).join('')}
    ${(s.notes || []).map(n => `<p class="muted small" style="margin:0">${esc(n)}</p>`).join('')}`;
  (S.lab ||= []).push(historyEntry(result, { athlete: opts.athlete || 'Athlete', heightCm: opts.heightCm })); if (S.lab.length > 60) S.lab.splice(0, S.lab.length - 60);
  ctx.persist();
}
