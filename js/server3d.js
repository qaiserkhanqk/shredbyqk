// Server 3D analysis (Tier B): one side-on video is uploaded to the app's own server (server/body3d), which runs
// SAM 3D Body + OpenSim and sends back joint angles. OFF by default, three ways:
//  1. SERVER3D_CONFIG.feature is false and endpoint is empty until QK deploys the server (server/body3d/README.md);
//  2. adults only (known age 18+, js/aigate.js): under-18s and unknown ages never see it;
//  3. the person switches it on themselves after reading the consent line (CONSENT_TEXT), stored with the time.
// The video is sent once, never kept by the app; the server deletes it after reading the frames.
import { isAdult } from './aigate.js';
import { accountKey } from './owner.js';
import { previewOn } from './ownerpreview.js'; // 31 Dec 2026: nothing is uploaded while viewing as someone else

export const SERVER3D_CONFIG = {
  feature: false,     // master switch (developer flag)
  endpoint: '',       // e.g. 'https://body3d.example.com/body3d/jobs'. Empty = off.
  pollMs: 4000,
  timeoutMs: 12 * 60e3,
  maxBytes: 80 * 1024 * 1024,
  getToken: () => null, // the Supabase sign-in token (set by server3d-ui.js from the app's cloud session)
  getUid: () => null,   // who is signed in now (set by server3d-ui.js); consent is kept for that account only (20 Dec 2026)
  // Performance Lab club tests: the server saves the result for the coach itself (BODY3D_PERFLAB_WRITE=1 on the server)
  // and sends back only the test id. Turn on together with the server flag; until then the app saves the test.
  perflabServerWrites: false,
};
export const CONSENT_TEXT = "Your video is uploaded to the app's server, processed and deleted.";
export const CONSENT_VERSION = 1;
export const ENGINE_FALLBACK = 'SAM 3D Body + OpenSim (server)';

/** Can this person be offered server 3D at all? */
export function server3dOffered({ profile, config = SERVER3D_CONFIG, now = Date.now() } = {}) {
  return !!(!previewOn() && config.feature && config.endpoint && isAdult(profile, now));
}

/** Switched on, with consent to the current wording, and still offered. setting: S.labServer3d */
// 20 Dec 2026 (pre-launch brief §5): S.labServer3d is a setting of the phone (js/owner.js HARMLESS), so a yes used to
// carry over to the next account signed in here. The yes now names the account that gave it; for anyone else, and for
// a yes saved before this date (no account on it), the card asks again.
export function server3dReady({ profile, setting, config = SERVER3D_CONFIG, now = Date.now(), uid = config.getUid?.() ?? null } = {}) {
  return server3dOffered({ profile, config, now }) && !!setting?.on && setting?.consentVersion === CONSENT_VERSION && setting?.consentAt > 0 && setting?.account === accountKey(uid);
}

/** Switching on records consent for this account; switching off forgets it. Returns the new setting. */
export const consentOn = (now = Date.now(), uid = SERVER3D_CONFIG.getUid?.() ?? null) => ({ on: true, consentAt: now, consentVersion: CONSENT_VERSION, account: accountKey(uid) });
export const consentOff = () => ({ on: false });

const jobUrl = (endpoint, id) => `${endpoint.replace(/\/$/, '')}/${encodeURIComponent(id)}`;
const auth = config => { const t = config.getToken?.(); return t ? { authorization: `Bearer ${t}` } : {}; };
const ERRORS = {
  401: 'Sign in to your account to use server analysis.',
  413: 'The video is too large. Use a clip under 20 seconds.',
  415: 'This video type can’t be sent. Use MP4 or MOV.',
  429: 'You’ve used server analysis a lot this hour. Try again later.',
  503: 'The server is busy. Try again in a few minutes.',
};

/** Upload the video; resolves to the job id. */
export async function submitJob(file, { preset = 'squat', heightCm, massKg, arm = 'R', pitchDeg = 0, segments = null, perfAthlete = null } = {}, { config = SERVER3D_CONFIG, fetchFn = globalThis.fetch } = {}) {
  if (!config.feature || !config.endpoint) throw new Error('off');
  if (!file || !file.size) throw new Error('Add a side-on video first.');
  if (file.size > config.maxBytes) throw new Error(ERRORS[413]);
  const q = new URLSearchParams({ preset, arm, pitchDeg: String(Math.round(pitchDeg)) });
  if (heightCm) q.set('heightCm', String(Math.round(heightCm)));
  if (massKg) q.set('massKg', String(Math.round(massKg)));
  if (perfAthlete && config.perflabServerWrites) q.set('perfAthlete', String(perfAthlete));
  // Leg and arm lengths the phone measured with LiDAR (js/fuse3d.js scalingInput): OpenSim scales the model from them.
  for (const [k, v] of Object.entries(segments || {})) if (/^(thigh|shank|upperArm|forearm)M$/.test(k) && Number.isFinite(v)) q.set(k, v.toFixed(3));
  const type = /^video\//.test(file.type || '') ? file.type : 'video/mp4';
  const r = await fetchFn(`${config.endpoint.replace(/\/$/, '')}?${q}`, { method: 'POST', headers: { 'content-type': type, ...auth(config) }, body: file });
  if (!r.ok) throw new Error(ERRORS[r.status] || `The server couldn’t take the video (${r.status}).`);
  const j = await r.json();
  if (!j?.id) throw new Error('The server didn’t answer properly.');
  return j.id;
}

/** Ask until done or failed, at most config.timeoutMs. Resolves to the result; throws with a message to show. */
export async function pollJob(id, { config = SERVER3D_CONFIG, fetchFn = globalThis.fetch, sleep = ms => new Promise(r => setTimeout(r, ms)), now = () => Date.now(), onProgress } = {}) {
  const start = now();
  let misses = 0;
  for (;;) {
    if (now() - start > config.timeoutMs) {
      try { await fetchFn(jobUrl(config.endpoint, id), { method: 'DELETE', headers: auth(config) }); } catch {}
      throw new Error('The server took too long. Try a shorter clip later.');
    }
    let j = null;
    try {
      const r = await fetchFn(jobUrl(config.endpoint, id), { headers: auth(config) });
      if (r.status === 404) throw new Error('gone');
      if (r.ok) j = await r.json(); else misses++;
    } catch (e) {
      if (e?.stale) throw e; // the account changed (js/owner.js pin): stop at once, no clean-up with the new sign-in
      if (e.message === 'gone') throw new Error('The server lost this analysis. Try again.');
      misses++;
    }
    if (misses > 5) throw new Error('Couldn’t reach the server. Check the connection and try again.');
    if (j?.status === 'done' && !j.result && j.testId) return { saved: true, testId: j.testId }; // saved for the coach by the server
    if (j?.status === 'done' && j.result) {
      try { await fetchFn(jobUrl(config.endpoint, id), { method: 'DELETE', headers: auth(config) }); } catch {} // don't leave it on the server
      return j.result;
    }
    if (j?.status === 'failed') throw new Error(j.error || 'The analysis failed. Try another clip.');
    if (j) { misses = 0; onProgress?.(j.status, j.progress || 0); }
    await sleep(config.pollMs);
  }
}

/** Rows to show: "about" angles, whole degrees. */
export function displayRows(result) {
  const f = v => (v == null || !Number.isFinite(+v) ? '–' : `about ${Math.round(v)}°`);
  const s = result?.summary || {};
  return (s.rows || []).map(r => ({ k: r.k, name: r.name, min: f(r.min), max: f(r.max), main: s.key ? f(r.at) : f(r.range) }));
}

export const engineName = result => result?.engine?.name || ENGINE_FALLBACK;

/** Small history entry, same shape as lab3d.summary() plus the engine (no video, no frames). */
export function historyEntry(result, meta = {}, now = Date.now()) {
  const s = result?.summary || {};
  return {
    at: now, ...meta, cameras: 1, engine: engineName(result), preset: s.preset || meta.preset,
    key: s.key?.label || null,
    rows: (s.rows || []).map(r => ({ k: r.k, min: Math.round(r.min), max: Math.round(r.max), at: r.at == null ? null : Math.round(r.at) })),
    flags: s.flags || [],
  };
}
