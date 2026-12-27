// One explicit server-side routing policy for every outside AI call (25 Dec 2026, Brief 01 section 6).
//
// Before this, each server picked its provider from whichever API key happened to be set
// (GEMINI_API_KEY ? 'gemini' : OPENAI_API_KEY ? 'openai' : …). Adding a key for one feature could silently move another
// feature's data to a different company. Now:
//   - a feature goes to the provider NAMED for it (its own env setting), or to its approved default; never to "whichever key exists";
//   - the named provider must have its key, support the feature's kind of input and output, and take the configured model;
//   - if that fails, the feature has NO provider (the app's local and human paths answer); it never falls to another company;
//   - on a busy or failed call the only fallback is another model of the SAME provider (as before);
//   - candidates (Claude Haiku 5.5, Claude Sonnet 5.6, Groq Whisper Large V3, Google Cloud Text-to-Speech) are listed
//     but OFF until someone records that the model id, region, data terms and age policy were checked (AI_CANDIDATE_OK).
// Nothing here calls a network. tests/brief01-ai-policy.test.mjs.
export const POLICY_VERSION = '2026-12-27'; // QK, 27 Dec 2026: "Use Claude" for food photos and Muhammad's chat; Gemini is the named backup (FOOD_AI=gemini, CHAT_AI=gemini)
// What each provider can be used for here. adultsOnly: the provider's own terms bar under-18s (Google's Gemini API terms;
// owner decision 9 Dec 2026). The app's rule is stricter anyway: no AI provider for anyone not known to be 18 or over.
export const PROVIDERS = Object.freeze({
  gemini: { key: 'GEMINI_API_KEY', kinds: ['text', 'image', 'stt', 'tts'], structured: true, model: /^gemini-[\w.-]+$/, adultsOnly: true, approved: true },
  openai: { key: 'OPENAI_API_KEY', kinds: ['text', 'image', 'stt', 'tts'], structured: true, model: /^(gpt-|o\d|whisper-|tts-)[\w.-]*$/, adultsOnly: false, approved: true },
  anthropic: { key: 'ANTHROPIC_API_KEY', kinds: ['text', 'image'], structured: true, model: /^claude-[\w.-]+$/, adultsOnly: false, approved: true },
  elevenlabs: { key: 'ELEVENLABS_API_KEY', kinds: ['tts'], structured: false, model: /^eleven_[\w.-]+$/, adultsOnly: false, approved: true },
  groq: { key: 'GROQ_API_KEY', kinds: ['stt'], structured: false, model: /^whisper-[\w.-]+$/, adultsOnly: false, approved: false },
  'google-tts': { key: 'GOOGLE_TTS_API_KEY', kinds: ['tts'], structured: false, model: /^[\w.-]+$/, adultsOnly: false, approved: false },
  mock: { key: null, kinds: ['text', 'image', 'stt', 'tts'], structured: true, model: /^mock$/, adultsOnly: false, approved: true },
});
// feature → how it is routed. env: the setting that names the provider. def: the approved default (what ran before this
// change, so nothing moves by itself). kind: what is sent. structured: the reply must be machine-checkable JSON.
export const ROUTES = Object.freeze({
  chat: { env: 'CHAT_AI', def: 'anthropic', kind: 'text', structured: true, modelEnv: 'CHAT_MODEL', timeoutEnv: 'CHAT_TIMEOUT_MS', timeoutMs: 12e3,
    models: { gemini: 'gemini-3.1-flash-lite', openai: 'gpt-4o', anthropic: 'claude-haiku-5-5', mock: 'mock' } },
  'food-photo': { env: 'FOOD_AI', def: 'anthropic', kind: 'image', structured: true, modelEnv: 'FOOD_AI_MODEL', timeoutEnv: 'FOOD_TIMEOUT_MS', timeoutMs: 30e3,
    models: { gemini: 'gemini-3.8-flash', openai: 'gpt-4o', anthropic: 'claude-haiku-5-5', mock: 'mock' } },
  'chat-voice': { env: 'CHAT_TTS', def: 'gemini', kind: 'tts', structured: false, modelEnv: 'CHAT_TTS_MODEL', timeoutMs: 20e3,
    models: { gemini: 'gemini-2.5-flash-preview-tts', openai: 'gpt-4o-mini-tts', elevenlabs: 'eleven_multilingual_v2', 'google-tts': 'standard', mock: 'mock' } },
  'voice-text': { env: 'VOICE_STT', def: 'openai', kind: 'stt', structured: false, modelEnv: 'VOICE_STT_MODEL', timeoutMs: 20e3,
    models: { openai: 'gpt-4o-mini-transcribe', gemini: 'gemini-3.1-flash-lite', groq: 'whisper-large-v3', mock: 'mock' } },
});
// Candidates named in the brief. Listed so the cost model and the evaluation harness can refer to them; none is used
// until checked. The model ids are the ones this session was given; the provider's own model list has NOT been read
// from here and no contract, region or data-handling term has been verified.
export const CANDIDATES = Object.freeze({
  chat: { provider: 'anthropic', model: 'claude-haiku-5-5', role: 'routine language' },
  'chat-complex': { provider: 'anthropic', model: 'claude-sonnet-5-6', role: 'difficult permitted language tasks' },
  'food-photo': { provider: 'anthropic', model: 'claude-haiku-5-5', role: 'candidate photo recognition (Gemini stays until a like-for-like test passes)' },
  'voice-text': { provider: 'groq', model: 'whisper-large-v3', role: 'transcription' },
  'chat-voice': { provider: 'google-tts', model: 'standard', role: 'reading replies aloud' },
});
const ALIAS = { claude: 'anthropic' };
/**
 * Where a feature's data may go. Returns { feature, provider, model, timeoutMs, ok, why, problems: [], policy }.
 * provider is null (and ok false) when the route is not usable; the caller then uses its local or human path.
 */
export function routeFor(feature, env = process.env) {
  const r = ROUTES[feature], problems = [], out = p => ({ feature, provider: null, model: null, timeoutMs: null, ok: false, why: p, problems: [...problems, p], policy: POLICY_VERSION });
  if (!r) return out('unknown feature');
  const named = String(env[r.env] || '').trim().toLowerCase(), provider = ALIAS[named] || named || r.def, P = PROVIDERS[provider];
  if (!P) return out(`${r.env} names a provider the policy does not know: ${named}`);
  if (!P.approved && !new RegExp(`(^|,)${provider}:verified-\\d{4}-\\d{2}-\\d{2}(,|$)`).test(String(env.AI_CANDIDATE_OK || ''))) return out(`${provider} is a candidate: record the check in AI_CANDIDATE_OK (${provider}:verified-YYYY-MM-DD) before it is used`);
  if (P.key && !env[P.key]) return out(`${provider} is the provider for ${feature} but ${P.key} is not set (another provider's key is never used instead)`);
  if (!P.kinds.includes(r.kind)) return out(`${provider} is not set up for ${r.kind}`);
  if (r.structured && !P.structured) return out(`${provider} cannot give the checked JSON reply ${feature} needs`);
  const model = String(env[r.modelEnv] || r.models[provider] || '').trim();
  if (!model || !P.model.test(model)) return out(`${r.modelEnv}=${model || '(empty)'} is not a ${provider} model`);
  const t = +(env[r.timeoutEnv] || 0) || r.timeoutMs;
  if (!(t >= 1000 && t <= 60000)) return out(`timeout ${t} ms is outside 1 to 60 seconds`);
  return { feature, provider, model, timeoutMs: t, ok: true, why: named ? `${r.env}=${named}` : `approved default for ${feature}`, problems, adultsOnly: P.adultsOnly, policy: POLICY_VERSION };
}
/** Every route at once, for /health and the start-up line. No key values, only names. */
export const routeTable = (env = process.env) => Object.keys(ROUTES).map(f => { const r = routeFor(f, env); return { feature: f, provider: r.provider, model: r.model, ok: r.ok, why: r.why }; });

/* ---------- Usage: counts only, by feature and day. No message text, no ids, no media, no links, no keys. ---------- */
const FIELDS = ['calls', 'failed', 'retries', 'tokensIn', 'tokensOut', 'cacheWrite', 'cacheRead', 'sttSeconds', 'sttBilledSeconds', 'ttsChars', 'queueMs', 'totalMs', 'localAnswers', 'refused'];
const day = t => new Date(t).toISOString().slice(0, 10);
export function makeMeter({ now = () => Date.now(), keepDays = 40 } = {}) {
  const rows = new Map(), lat = new Map(); // "day|feature|provider|model" → totals; feature → last 500 end-to-end times
  return {
    /** rec: { feature, provider, model, + any FIELDS }. Unknown keys are dropped, so content can never ride along. */
    record(rec = {}) {
      const k = [day(now()), String(rec.feature || 'unknown').slice(0, 40), String(rec.provider || 'local').slice(0, 20), String(rec.model || '').slice(0, 60)].join('|');
      const row = rows.get(k) || Object.fromEntries(FIELDS.map(f => [f, 0]));
      for (const f of FIELDS) if (Number.isFinite(+rec[f])) row[f] += +rec[f];
      if (!Number.isFinite(+rec.calls) && rec.provider && rec.provider !== 'local') row.calls += 1;
      rows.set(k, row);
      if (Number.isFinite(+rec.totalMs)) { const a = lat.get(rec.feature) || []; a.push(+rec.totalMs); if (a.length > 500) a.shift(); lat.set(rec.feature, a); }
      if (rows.size > keepDays * 40) rows.delete(rows.keys().next().value);
    },
    /** Speech is billed with a minimum per clip on some services: billed = max(seconds, minimum). */
    stt(seconds, { minimumSeconds = 0 } = {}) { const s = Math.max(0, +seconds || 0); return { sttSeconds: s, sttBilledSeconds: Math.max(s, +minimumSeconds || 0) }; },
    snapshot() {
      const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
      return { observed: true, policy: POLICY_VERSION, rows: [...rows].map(([k, v]) => { const [d, feature, provider, model] = k.split('|'); return { day: d, feature, provider, model, ...v }; }),
        latency: Object.fromEntries([...lat].map(([f, a]) => [f, { n: a.length, p50: pct(a, 0.5), p95: pct(a, 0.95) }])) };
    },
  };
}
export const meter = makeMeter();
/** Token counts from a provider's reply, whichever provider it was. Missing counts stay 0 (and the report says "not measured"). */
export function usageOf(provider, j = {}) {
  if (provider === 'gemini') { const u = j.usageMetadata || {}; const cached = +u.cachedContentTokenCount || 0; return { tokensIn: Math.max(0, (+u.promptTokenCount || 0) - cached), tokensOut: +u.candidatesTokenCount || 0, cacheRead: cached, cacheWrite: 0 }; }
  if (provider === 'anthropic') { const u = j.usage || {}; return { tokensIn: +u.input_tokens || 0, tokensOut: +u.output_tokens || 0, cacheRead: +u.cache_read_input_tokens || 0, cacheWrite: +u.cache_creation_input_tokens || 0 }; }
  if (provider === 'openai') { const u = j.usage || {}; const cached = +u.prompt_tokens_details?.cached_tokens || 0; return { tokensIn: Math.max(0, (+u.prompt_tokens || 0) - cached), tokensOut: +u.completion_tokens || 0, cacheRead: cached, cacheWrite: 0 }; }
  return { tokensIn: 0, tokensOut: 0, cacheRead: 0, cacheWrite: 0 };
}

/* ---------- Jobs: one durable key per piece of work, a short claim, and bounded parallel running ---------- */
/**
 * In-process claims with the same shape as the database ones (tools/chat-assistant.mjs db.claim): claim(key, owner, ttlMs)
 * is true for exactly one caller until done(key) or the claim expires. Brief 02 can reuse this for its import jobs.
 */
export function makeClaims({ now = () => Date.now() } = {}) {
  const m = new Map();
  return {
    claim(key, owner = 'local', ttlMs = 60e3) { const c = m.get(key), t = now(); if (c && (c.done || c.until > t)) return false; m.set(key, { owner, until: t + ttlMs, done: false }); if (m.size > 20000) m.delete(m.keys().next().value); return true; },
    done(key) { const c = m.get(key); if (c) c.done = true; else m.set(key, { owner: 'local', until: 0, done: true }); },
    release(key) { const c = m.get(key); if (c && !c.done) m.delete(key); },
    state(key) { const c = m.get(key); return !c ? 'free' : c.done ? 'done' : c.until > now() ? 'claimed' : 'expired'; },
  };
}
/**
 * Run fn(item) over items with at most `limit` running at once. Items that share keyOf(item) never overlap and keep
 * their order (one conversation is never answered twice at the same time); different keys take turns fairly (round
 * robin by key, so one noisy account cannot hold every slot). Returns results in the order given. Never throws.
 */
export async function runBounded(items, fn, { limit = 4, keyOf = x => x } = {}) {
  const queues = new Map(); items.forEach((it, i) => { const k = keyOf(it); (queues.get(k) || queues.set(k, []).get(k)).push([it, i]); });
  const out = new Array(items.length), ready = [...queues.keys()]; let running = 0;
  return new Promise(resolve => {
    const pump = () => {
      if (!ready.length && !running) return resolve(out);
      while (running < Math.max(1, limit) && ready.length) {
        const k = ready.shift(), q = queues.get(k), [it, i] = q.shift(); running++;
        Promise.resolve().then(() => fn(it)).then(v => { out[i] = v; }, e => { out[i] = { error: String(e?.message || e) }; })
          .finally(() => { running--; if (q.length) ready.push(k); pump(); }); // back of the line: other keys go first
      }
    };
    pump();
  });
}
