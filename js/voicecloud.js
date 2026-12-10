// Better voice logging through OpenAI transcription (owner's direction, 2026-12-09: voice = OpenAI). OFF by default.
//
// Why: no iPhone can listen in Urdu, so the phone's own recogniser listens in Hindi and Indian English and often writes
// dish names wrongly. OpenAI's transcription model (gpt-4o-mini-transcribe) copes much better with mixed Urdu and English,
// and it can be told the dish and restaurant-menu names to listen for.
//
// How: the app records the clip, sends it to the app's OWN server (tools/food-vision-server.mjs, POST /voice-text),
// and the server, which holds the key, asks OpenAI and sends back the words. The key is never in the app. The server
// builds the food-word prompt from the app's own food list, never from what the app sends.
// The phone's own recogniser stays as the fallback: no server, no setting, a failed upload or no internet → on-device.
//
// Rules:
//  - Needs VOICE_CONFIG.endpoint (empty until the server is set up, so this is present but switched off).
//  - Needs the person to switch it on (Food → "Cloud voice recognition (AI)"); the note says the clip goes to OpenAI.
//  - Never for anyone under 13, or whose age the app doesn't know (OpenAI requires zero data retention for under-13s).
//  - Audio is sent once and not kept by the app; the server doesn't store it either.
export const VOICE_CONFIG = {
  // e.g. 'https://your-server:8787/voice-text'. Empty = off.
  endpoint: '',
  // Longest clip sent (seconds): a meal is said in well under a minute.
  maxSeconds: 45,
  // Set by the app when the client is signed in (same as PHOTO_CONFIG.getToken).
  getToken: () => null,
};

/** Old enough for cloud voice: a known age of 13 or more (or the 18+ answer at sign-up). Unknown age → no. */
export function oldEnough(profile = {}) {
  const age = +profile?.age;
  if (Number.isFinite(age) && age > 0) return age >= 13;
  return profile?.ageBand === '18+';
}

/** Can this phone and this person use cloud voice right now? Pure: pass `env` in tests. */
export function cloudVoiceUsable({ enabled, profile, endpoint = VOICE_CONFIG.endpoint, env = globalThis } = {}) {
  if (!endpoint || !enabled || !oldEnough(profile)) return false;
  if (env.navigator && env.navigator.onLine === false) return false;
  return !!(env.MediaRecorder && env.navigator?.mediaDevices?.getUserMedia);
}

const toDataUrl = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

/** Send a recorded clip to the server; resolves to the words heard ('' if none). Throws on any failure. */
export async function transcribe(blob, { endpoint = VOICE_CONFIG.endpoint, fetchFn = globalThis.fetch, timeoutMs = 20000, adult = false } = {}) {
  if (!endpoint) throw new Error('off');
  if (!blob || !blob.size) return '';
  if (blob.size > 2e6) throw new Error('too long');
  const audio = typeof blob.dataUrl === 'string' ? blob.dataUrl : await toDataUrl(blob);
  const token = VOICE_CONFIG.getToken?.();
  const r = await fetchFn(endpoint, {
    method: 'POST', signal: AbortSignal.timeout?.(timeoutMs),
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    // adult: the server may then use Gemini (tools/food-vision-server.mjs VOICE_STT=gemini); under 18s are never sent there.
    body: JSON.stringify({ audio, adult: adult === true }),
  });
  if (!r.ok) throw new Error(`server ${r.status}`);
  const j = await r.json();
  return typeof j?.text === 'string' ? j.text.trim() : '';
}

/**
 * Record from the microphone until stop() is called (or maxSeconds pass).
 * @returns { stop(): Promise<Blob> , cancel() }
 */
export async function record({ maxSeconds = VOICE_CONFIG.maxSeconds } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported?.(t)) || '';
  const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined), parts = [];
  rec.ondataavailable = e => { if (e.data?.size) parts.push(e.data); };
  const done = new Promise(ok => { rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); ok(new Blob(parts, { type: rec.mimeType || type || 'audio/webm' })); }; });
  rec.start();
  const cap = setTimeout(() => { if (rec.state !== 'inactive') rec.stop(); }, maxSeconds * 1000);
  return {
    stop: () => { clearTimeout(cap); if (rec.state !== 'inactive') rec.stop(); return done; },
    cancel: () => { clearTimeout(cap); parts.length = 0; if (rec.state !== 'inactive') rec.stop(); },
  };
}
