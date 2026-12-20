// The "Server 3D analysis" card under the 3D Lab result. Logic and rules: server3d.js.
import { SERVER3D_CONFIG, CONSENT_TEXT, server3dOffered, server3dReady, consentOn, consentOff, submitJob, pollJob, displayRows, engineName, historyEntry } from './server3d.js';
import * as OWN from './owner.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let busy = false;

/** What the card shows. Pure: tested in tests/server3d.test.mjs. */
export function cardState({ profile, setting, hasVideo, config = SERVER3D_CONFIG }) {
  if (!server3dOffered({ profile, config })) return 'hidden';
  if (!server3dReady({ profile, setting, config })) return 'consent';
  return hasVideo ? 'ready' : 'needVideo';
}

/**
 * Draw the card. opts: { file (side-on video or null), preset, heightCm, athlete, arm, scaling (js/fuse3d.js
 * scalingInput: LiDAR height and segment lengths), auto (start at once when switched on and agreed), onResult
 * (result => true when the caller combined it with the instant result; the card then shows a short line only) }
 */
export function offerServer3D(ctx, opts = {}) {
  const box = document.querySelector('#labServer3d');
  if (!box) return;
  SERVER3D_CONFIG.getToken = () => ctx.cloud?.()?.session?.access_token || null;
  SERVER3D_CONFIG.getUid = () => { const c = ctx.cloud?.(); return c?.signedIn ? c.uid : null; }; // consent per account (20 Dec 2026)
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
  const start = () => run(ctx, opts, box).catch(e => { busy = false; go.disabled = false; if (OWN.isStale(e)) return status(box, ''); status(box, `${e.message || 'The analysis failed.'} The result above is the on-phone one.`); });
  if (go) go.onclick = start;
  if (go && opts.auto && !busy) start(); // switched on and agreed: the server result follows the instant one by itself
}

const status = (box, t) => { const el = box.querySelector('#s3dStatus'); if (el) { el.textContent = t; el.hidden = !t; } };

async function run(ctx, opts, box) {
  if (busy) return;
  const S = ctx.S;
  if (!server3dReady({ profile: S.profile, setting: S.labServer3d })) return offerServer3D(ctx, opts); // re-check at the moment of upload
  busy = true; box.querySelector('#s3dGo').disabled = true;
  // Tied to the account signed in now (js/owner.js pin, 19 Dec 2026): after a sign-out, another account or "Delete all
  // my data" no more requests go to the server and the result is not added to this phone's history.
  const pinned = OWN.pin(ctx.cloud?.() || null, { anon: true }), net = { fetchFn: pinned.fetch() };
  status(box, 'Uploading the side video…');
  const sc = opts.scaling || {};
  const id = await submitJob(opts.file, { preset: opts.preset, heightCm: sc.heightCm || opts.heightCm, massKg: S.profile?.weightKg, arm: opts.arm, segments: sc.segments }, net);
  status(box, sc.source === 'lidar' ? 'Uploaded with the body size the phone measured (LiDAR). The server reads the video, then deletes it.' : 'Uploaded. The server reads it, then deletes the video.');
  const result = await pollJob(id, { ...net, onProgress: (st, p) => status(box, st === 'queued' ? 'Waiting for the server…' : `Working out the 3D body: ${Math.round(p * 100)}%`) });
  pinned.guard();
  busy = false; box.querySelector('#s3dGo').disabled = false; status(box, '');
  if (opts.onResult?.(result)) { box.querySelector('#s3dOut').innerHTML = '<p class="small" id="s3dMerged" style="margin:0">Server result arrived and is now combined with the on-phone result above.</p>'; return; }
  const rows = displayRows(result), s = result.summary || {};
  box.querySelector('#s3dOut').innerHTML = `<p class="small" style="margin:0">Engine: <b>${esc(engineName(result))}</b></p>
    <div class="lab-row head"><span>Measurement</span><span>Min</span><span>Max</span><span>${esc(s.key?.label || 'Range')}</span></div>
    ${rows.map(r => `<div class="lab-row"><span>${esc(r.name)}</span><span>${r.min}</span><span>${r.max}</span><span><b>${r.main}</b></span></div>`).join('')}
    ${(s.flags || []).map(f => `<p class="fa-note low" style="margin:0">${esc(f)}</p>`).join('')}
    ${(s.notes || []).map(n => `<p class="muted small" style="margin:0">${esc(n)}</p>`).join('')}`;
  (S.lab ||= []).push(historyEntry(result, { athlete: opts.athlete || 'Athlete', heightCm: opts.heightCm })); if (S.lab.length > 60) S.lab.splice(0, S.lab.length - 60);
  ctx.persist();
}
