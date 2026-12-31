// Deep analysis (server, opt-in): one or two videos go to the app's analysis server (server/deep, on Modal), which
// returns lab-style joint-angle ESTIMATES with an expected error per angle. The result goes into the Performance Lab
// as a normal club test: the coach sees the full report (with each angle's uncertainty), the app drafts findings and a
// programme (js/perflab-rules.js), and the athlete sees nothing until the coach taps Approve & send.
//
// Gated three ways (switched on by QK, with the live endpoint in js/deep-config.js):
//  1. DEEP_CONFIG.feature and endpoint (server/deep/README.md);
//  2. consent: the Performance Lab's own gate (adult consent, or a parent's for under-18s: js/perflab.js uploadGate)
//     plus this feature's own consent line, stored with its version;
//  3. test mode: an access key (Settings → Deep analysis key) is needed; strangers can't use the server.
// The video is deleted on the server after processing unless the athlete ticks "keep my video" (1–90 days).
import { uploadGate, ageOf } from './perflab.js';

export { DEEP_CONFIG } from './deep-config.js';
import { DEEP_CONFIG } from './deep-config.js';
import { previewOn } from './ownerpreview.js'; // 31 Dec 2026: viewing as someone else must not touch the phone's own reminders or send anything
export const CONSENT_VERSION = 1; // must match server/deep/deep/security.py
export const CONSENT_TEXT = 'Your video is uploaded to the app’s analysis server, turned into joint-angle estimates and deleted after processing (unless you choose to keep it). Your coach sees the report first. These are coaching and screening estimates, not a medical test.';
export const KEEP_DAYS = [7, 30, 90];

/** Test-mode access key from this phone's storage, or ''. */
export function accessKey(storage = globalThis.localStorage, config = DEEP_CONFIG) {
  try { return String(storage?.getItem(config.keyStorage) || '').trim(); } catch { return ''; }
}

/** Can Deep analysis be offered at all (switched on, server set, key present)? */
export function deepOffered({ config = DEEP_CONFIG, key = accessKey(undefined, config) } = {}) {
  return !!(!previewOn() && config.feature && config.endpoint && key);
}

/** May this athlete's videos be sent now? Reuses the Performance Lab's consent gate, plus this feature's consent. */
export function deepGate(athlete, setting, now = Date.now()) {
  const g = uploadGate(athlete || {}, now);
  if (!g.ok) return { ok: false, need: g.need, minor: g.minor };
  if (!(setting?.consentAt > 0 && setting?.consentVersion === CONSENT_VERSION)) return { ok: false, need: 'deep', minor: g.minor };
  return { ok: true, need: null, minor: g.minor };
}
export const deepConsentOn = (now = Date.now()) => ({ consentAt: now, consentVersion: CONSENT_VERSION });

/** The consent block the server checks (server/deep/deep/security.py check_consent). */
export function consentPayload(athlete, { keepVideo = false, keepDays = 30 } = {}, now = Date.now()) {
  const age = ageOf(athlete || {}, now);
  const out = { consent: true, consentVersion: CONSENT_VERSION, ageYears: age, parentConsent: !!(age < 18 && athlete?.parentConsentAt > 0), keepVideo: !!keepVideo };
  if (keepVideo) out.keepDays = KEEP_DAYS.includes(keepDays) ? keepDays : 30;
  return out;
}

/** The job request. videos: [{ uploadId, role: 'side'|'front'|'angle', startS, endS }] (side-on first). */
export function jobRequest({ videos, preset = 'squat', arm = 'R', heightCm, massKg, board = false, offsetPriorS = null, consent }) {
  if (!Array.isArray(videos) || videos.length < 1 || videos.length > 2) throw new Error('Send one or two videos.');
  const sorted = [...videos].sort((a, b) => (a.role === 'side' ? -1 : b.role === 'side' ? 1 : 0));
  const req = { uploads: sorted.map(v => ({ id: v.uploadId, ...(Number.isFinite(v.startS) ? { startS: v.startS } : {}), ...(Number.isFinite(v.endS) ? { endS: v.endS } : {}) })),
    preset, arm, board: !!board, consent };
  if (heightCm > 0) req.heightCm = Math.round(heightCm);
  if (massKg > 0) req.massKg = Math.round(massKg);
  if (Number.isFinite(offsetPriorS)) req.offsetPriorS = offsetPriorS;
  return req;
}

const ERRORS = { 401: 'The Deep analysis key is missing or wrong (Settings).', 403: null, 409: 'The upload didn’t finish. Try again.', 413: 'The video is too large. Trim it to under 20 seconds.', 415: 'Use an MP4 or MOV video.', 429: 'Deep analysis has been used a lot today. Try again later.' };
const head = key => ({ 'x-shred-key': key, 'content-type': 'application/json' });
async function errorFrom(r) { let m = null; try { m = (await r.json())?.detail; } catch {} return new Error(ERRORS[r.status] || m || `The server answered ${r.status}.`); }

/** Start the job; resolves to the job id. */
export async function startJob(req, { config = DEEP_CONFIG, key = accessKey(undefined, config), fetchFn = globalThis.fetch } = {}) {
  const r = await fetchFn(`${config.endpoint.replace(/\/$/, '')}/jobs`, { method: 'POST', headers: head(key), body: JSON.stringify(req) });
  if (!r.ok) throw await errorFrom(r);
  return (await r.json()).id;
}

/** Ask until done or failed. Resolves to the result; throws with a message to show. */
export async function waitJob(id, { config = DEEP_CONFIG, key = accessKey(undefined, config), fetchFn = globalThis.fetch, sleep = ms => new Promise(r => setTimeout(r, ms)), now = () => Date.now(), onProgress } = {}) {
  const start = now(), url = `${config.endpoint.replace(/\/$/, '')}/jobs/${encodeURIComponent(id)}`;
  // Whatever happens, ask the server to delete the job and its result (review 04E): done, failed, timed out or unreachable.
  const drop = async () => { try { await fetchFn(url, { method: 'DELETE', headers: head(key) }); } catch {} };
  const fail = async msg => { await drop(); throw new Error(msg); };
  let misses = 0;
  for (;;) {
    if (now() - start > config.timeoutMs) return fail('The server took too long. Try again later.');
    let j = null;
    try { const r = await fetchFn(url, { headers: head(key) }); if (r.status === 404) throw new Error('The job was lost. Send the videos again.'); if (r.ok) j = await r.json(); else misses++; }
    catch (e) { if (e?.stale || /lost/.test(e.message)) throw e; misses++; } // stale: the account changed (js/owner.js pin), stop at once
    if (misses > 12) return fail('Can’t reach the analysis server. Check your connection.');
    if (j?.status === 'done') { await drop(); return j.result; }
    if (j?.status === 'failed') return fail(j.error || 'The analysis failed.');
    if (j) { misses = 0; onProgress?.(j.step || j.status, j.progress || 0); }
    await sleep(config.pollMs);
  }
}

/* ---------- Showing results with their uncertainty ---------- */

const fin = v => v != null && Number.isFinite(+v);
export const LEVEL_TEXT = { good: 'steady estimate', fair: 'rough estimate', low: 'too uncertain to show' };

/** "about 92° (± 5°)" for a row with an expected error. */
export function withUncertainty(v, sd) {
  if (!fin(v)) return '–';
  return fin(sd) ? `about ${Math.round(v)}° (± ${Math.max(1, Math.round(sd))}°)` : `about ${Math.round(v)}°`;
}

/** Rows to show the coach: shown angles with value at the key moment (or max) and uncertainty; hidden ones listed. */
export function deepRows(result) {
  const rows = (result?.summary?.rows || []).map(r => ({ k: r.k, name: r.name, value: r.at ?? r.max, text: withUncertainty(r.at ?? r.max, r.sd), level: r.level || null, levelText: LEVEL_TEXT[r.level] || '' }));
  const rel = result?.deep?.reliability || {};
  const hidden = (result?.deep?.hidden || []).map(k => ({ k, sd: rel[k]?.sd ?? null, why: rel[k]?.plane === 'transverse' && (rel[k]?.sources || []).join() === 'B' ? 'Turning angles can’t be judged from one camera.' : rel[k]?.note || 'Expected error too large for this view.' }));
  return { rows, hidden, method: result?.deep?.methodText || '' };
}

/** Running and jump numbers worth showing (null when the clip couldn't support them). */
export function deepEvents(result) {
  const ev = result?.deep?.events || {}, out = [];
  if (ev.reps?.length) out.push({ k: 'reps', label: 'Reps found', text: String(ev.reps.length) });
  if (ev.jump) out.push({ k: 'jump', label: 'Flight time', text: `${Math.round(ev.jump.flightS * 1000)} ms (jump height about ${Math.round(ev.jump.jumpHeightCm)} cm)` });
  const r = ev.running;
  if (r?.available) {
    out.push({ k: 'contact', label: 'Ground contact', text: `about ${Math.round(r.contactMs)} ms` });
    out.push({ k: 'overstride', label: 'Foot ahead of hips at landing', text: `about ${Math.round(r.overstrideCm)} cm` });
    out.push({ k: 'shin', label: 'Shin angle at landing', text: `about ${Math.round(r.shinDeg)}°` });
    if (r.cadence) out.push({ k: 'cadence', label: 'Cadence', text: `about ${r.cadence} steps a minute` });
  } else if (r && !r.available) out.push({ k: 'running', label: 'Running numbers', text: r.reason });
  // Frame timing (server deep-timing/2): say when a jump was withheld or only part of the clip was analysed.
  if (ev.jumpWithheld) out.push({ k: 'jumpWithheld', label: 'Flight time', text: ev.jumpWithheld.reason || 'Withheld: the frames could not support it.' });
  if (ev.clippedReps?.length) out.push({ k: 'clippedReps', label: 'Reps cut off', text: `${ev.clippedReps.length} at the end of the analysed part (not counted)` });
  if (result?.info?.timing?.truncated) out.push({ k: 'truncated', label: 'Part of the clip', text: 'Only part of the clip was analysed (frame limit). Trim the video to the movement and send it again.' });
  return out;
}

/* ---------- Plain-English cards (what we saw, why it matters, what to do) ---------- */

/** One card per approved finding. f: athleteVersion finding { text, matters, drills }. */
export function findingCards(report) {
  return (report?.findings || []).map(f => ({
    saw: f.text,
    matters: f.matters || null,
    todo: (f.drills || []).length ? f.drills.map(d => `${d.name}: ${d.sets} × ${d.reps}, ${d.perWeek}× a week`) : ['Keep doing what you’re doing.'],
  }));
}

/* ---------- Trend across repeat tests ---------- */

/** Per key number, the values over time: [{ k, label, points: [{ at, v }], change }] for tests of one movement. */
export function trend(reports, preset) {
  const rs = [...(reports || [])].filter(r => !preset || r.preset === preset).sort((a, b) => a.at - b.at);
  const by = {};
  for (const r of rs) for (const k of r.keyNumbers || []) (by[k.k] ||= { k: k.k, label: k.label, points: [] }).points.push({ at: r.at, v: k.v });
  return Object.values(by).filter(x => x.points.length >= 2).map(x => ({ ...x, change: Math.round(x.points.at(-1).v - x.points[0].v) }));
}

/** A tiny inline SVG line for a trend (no library). */
export function sparkline(points, { w = 120, h = 28 } = {}) {
  const v = points.map(p => p.v).filter(fin); if (v.length < 2) return '';
  const lo = Math.min(...v), hi = Math.max(...v), span = hi - lo || 1;
  const xy = v.map((y, i) => `${Math.round(i / (v.length - 1) * (w - 4) + 2)},${Math.round(h - 2 - (y - lo) / span * (h - 4))}`).join(' ');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width="2" points="${xy}"/></svg>`;
}
