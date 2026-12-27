// One explicit server-side routing policy for every outside AI call. The ONE copy: the Node servers read it through
// tools/ai-policy.mjs and the Supabase functions import it directly. Plain JavaScript, web-standard only, no network.
//
// History: 25 Dec 2026 (Brief 01 section 6) stopped a key that happened to be set from choosing the company. 27 Dec 2026
// (QK's AI scope) closed what was left:
//   - NOTHING IS ON BY DEFAULT. A feature goes to an outside service only when its own setting names one. No setting, or
//     "off", means the app's local and human paths answer. Adding a key changes nothing.
//   - Approval is for one exact thing: company + model + kind of input + task (APPROVALS below). A model name that merely
//     starts the right way is refused, and so is an approved model doing a job it was not approved for.
//   - A model named by an older setting (CLAUDE_MODEL, GEMINI_MODEL, OPENAI_MODEL, FAST_MODEL, ...) goes through the same
//     check. If it is not approved the feature is off and says why; it is never used quietly.
//   - On a busy or failed call the only stand-in is another approved model of the SAME company. Never another company.
// tests/ai-routes.test.mjs, tests/ai-transport.test.mjs.
export const POLICY_VERSION = '2026-12-27b';
const HAIKU = 'claude-haiku-5-5', SONNET = 'claude-sonnet-5-6', G_LITE = 'gemini-3.1-flash-lite', G_FLASH = 'gemini-3.8-flash';
// What each company can do here, where its calls go, and which setting holds its key. adultsOnly: the company's own terms
// bar under-18s (Google's Gemini API terms). The app's rule is stricter anyway: adults with a recorded yes only.
export const PROVIDERS = Object.freeze({
  anthropic: { key: 'ANTHROPIC_API_KEY', host: 'api.anthropic.com', kinds: ['text', 'image'], structured: true, adultsOnly: false },
  gemini: { key: 'GEMINI_API_KEY', host: 'generativelanguage.googleapis.com', kinds: ['text', 'image', 'stt', 'tts'], structured: true, adultsOnly: true },
  openai: { key: 'OPENAI_API_KEY', host: 'api.openai.com', kinds: ['text', 'image', 'stt', 'tts'], structured: true, adultsOnly: false },
  elevenlabs: { key: 'ELEVENLABS_API_KEY', host: 'api.elevenlabs.io', kinds: ['tts'], structured: false, adultsOnly: false },
  groq: { key: 'GROQ_API_KEY', host: 'api.groq.com', kinds: ['stt'], structured: false, adultsOnly: false },
  'google-tts': { key: 'GOOGLE_TTS_API_KEY', host: 'texttospeech.googleapis.com', kinds: ['tts'], structured: false, adultsOnly: false },
  mock: { key: null, host: null, kinds: ['text', 'image', 'stt', 'tts'], structured: true, adultsOnly: false },
});
// Approved: exactly these. "why" says where the decision came from; nobody's sign-off is implied beyond that.
const SCOPE = "QK's AI scope, 27 Dec 2026", BACKUP = "QK, 27 Dec 2026: Gemini stays only as a named backup";
export const APPROVALS = Object.freeze([
  { provider: 'anthropic', model: HAIKU, kind: 'text', tasks: ['chat', 'chat-translate', 'report-reword', 'food-text', 'food-voice-parse'], why: SCOPE },
  { provider: 'anthropic', model: HAIKU, kind: 'image', tasks: ['food-photo', 'food-menu', 'food-label'], why: SCOPE + ' (photos reach clients only after the weighed-food test)' },
  { provider: 'anthropic', model: SONNET, kind: 'text', tasks: ['chat-complex'], why: SCOPE },
  ...[G_LITE, G_FLASH].flatMap(model => [
    { provider: 'gemini', model, kind: 'text', tasks: ['chat', 'chat-translate', 'food-text'], why: BACKUP },
    { provider: 'gemini', model, kind: 'image', tasks: ['food-photo', 'food-menu', 'food-label'], why: BACKUP },
  ]),
  { provider: 'gemini', model: G_LITE, kind: 'text', tasks: ['recipe-text'], why: 'the existing Instagram caption reader, behind its own switches' },
]);
// Listed, built where noted, NOT approved. The owner can approve one exact entry in the server's settings after checking the
// model id, price, region, data terms and age policy: AI_APPROVALS=company/model/kind/task:YYYY-MM-DD (comma between several).
export const CANDIDATES = Object.freeze({
  'voice-text': { provider: 'groq', model: 'whisper-large-v3', kind: 'stt', role: 'speech to words (no adapter built)' },
  'chat-voice': { provider: 'google-tts', model: 'standard', kind: 'tts', role: 'reading replies aloud (no adapter built)' },
  comparison: { provider: 'openai', model: 'gpt-6-luna', kind: 'text', role: 'second model for the blinded comparison only, never a client route' },
});
// feature → how it is routed. env: the settings that may name the company, its own first. needs: what is sent. check: what
// the reply must pass before anyone sees it.
const FOOD_MODELS = { anthropic: HAIKU, gemini: G_FLASH, openai: 'gpt-4o' }, FOOD_LEGACY = { anthropic: ['CLAUDE_MODEL', 'ANTHROPIC_MODEL'], gemini: ['GEMINI_MODEL'], openai: ['OPENAI_MODEL'] };
const food = (own, kind, check) => ({ env: [own, 'FOOD_AI'], kind, structured: true, modelEnv: 'FOOD_AI_MODEL', legacy: FOOD_LEGACY, models: FOOD_MODELS, fast: { gemini: ['FAST_MODEL', G_LITE] }, fallback: { gemini: ['GEMINI_FALLBACK_MODEL', G_LITE] }, timeoutEnv: 'FOOD_TIMEOUT_MS', timeoutMs: 30e3, effort: 'medium', maxTokens: 8000, check });
export const ROUTES = Object.freeze({
  chat: { env: ['CHAT_AI'], kind: 'text', structured: true, modelEnv: 'CHAT_MODEL', legacy: { openai: ['OPENAI_MODEL'] }, models: { anthropic: HAIKU, gemini: G_LITE, openai: 'gpt-4o' }, fallback: { gemini: ['CHAT_FALLBACK_MODEL', G_FLASH], anthropic: ['CHAT_FALLBACK_MODEL', ''], openai: ['CHAT_FALLBACK_MODEL', ''] }, timeoutEnv: 'CHAT_TIMEOUT_MS', timeoutMs: 12e3, effort: 'low', maxTokens: 2000, check: 'one reply or a handover, then the reply guard and the dose gate' },
  'chat-complex': { env: ['CHAT_COMPLEX_AI'], kind: 'text', structured: true, modelEnv: 'CHAT_COMPLEX_MODEL', models: { anthropic: SONNET }, timeoutEnv: 'CHAT_COMPLEX_TIMEOUT_MS', timeoutMs: 18e3, effort: 'medium', maxTokens: 6000, check: 'the same checks as chat' },
  'chat-translate': { env: ['CHAT_TRANSLATE_AI', 'CHAT_AI'], kind: 'text', structured: true, modelEnv: 'CHAT_MODEL', models: { anthropic: HAIKU, gemini: G_LITE, openai: 'gpt-4o' }, timeoutMs: 12e3, effort: 'low', maxTokens: 2000, check: 'a readable translation, else the English words' },
  'report-reword': { env: ['REPORT_AI'], kind: 'text', structured: true, modelEnv: 'REPORT_AI_MODEL', models: { anthropic: HAIKU }, timeoutMs: 12e3, effort: 'low', maxTokens: 4000, check: 'same lines, same facts, else the original lines' },
  'food-photo': food('FOOD_PHOTO_AI', 'image', "dishes from QK's own list; QK's food data works out the nutrition"),
  'food-text': food('FOOD_TEXT_AI', 'text', "dishes from QK's own list; QK's food data works out the nutrition"),
  'food-menu': food('FOOD_MENU_AI', 'image', 'only what is printed'),
  'food-label': food('FOOD_LABEL_AI', 'image', 'only what is printed'),
  'food-voice-parse': { env: ['FOOD_VOICE_AI'], kind: 'text', structured: true, modelEnv: 'VOICE_PARSE_MODEL', models: { anthropic: HAIKU }, timeoutMs: 12e3, effort: 'low', maxTokens: 2000, check: "ids from QK's own list only" },
  // Speech to words, and reading aloud: two separate settings, both off. The phone does both by itself today.
  'voice-text': { env: ['VOICE_STT'], kind: 'stt', structured: false, modelEnv: 'VOICE_STT_MODEL', legacy: { openai: ['OPENAI_TRANSCRIBE_MODEL'], gemini: ['GEMINI_STT_MODEL'] }, keyAlt: { openai: 'OPENAI_TRANSCRIBE_KEY' }, models: { openai: 'gpt-4o-mini-transcribe', gemini: G_LITE, groq: 'whisper-large-v3' }, timeoutMs: 20e3, check: 'the person sees the words before anything is saved' },
  'chat-voice': { env: ['CHAT_TTS'], kind: 'tts', structured: false, modelEnv: 'CHAT_TTS_MODEL', legacy: { elevenlabs: ['ELEVENLABS_MODEL'], openai: ['OPENAI_TTS_MODEL'] }, needs: { elevenlabs: ['ELEVENLABS_VOICE_ID'] }, models: { gemini: 'gemini-2.5-flash-preview-tts', openai: 'gpt-4o-mini-tts', elevenlabs: 'eleven_multilingual_v2', 'google-tts': 'standard' }, timeoutMs: 20e3, check: 'only a reply that already passed the chat checks' },
  // The Instagram caption reader (supabase/functions/ig-webhook). IG_AI_READER=1 has always meant Gemini, so it still does.
  'recipe-text': { env: ['IG_AI_READER'], names: { 1: 'gemini' }, kind: 'text', structured: true, modelEnv: 'IG_READER_MODEL', models: { gemini: G_LITE }, timeoutMs: 20e3, maxTokens: 2000, check: 'words found in the caption only' },
});
const ALIAS = { claude: 'anthropic', google: 'gemini' }, OFF = new Set(['off', 'none', 'no', '0', 'false']);
const reader = env => (typeof env === 'function' ? k => env(k) : k => env?.[k]);
const here = () => globalThis.process?.env || {};
/** Is this exact company + model + kind + task approved? extra: the owner's AI_APPROVALS setting. */
export function approved({ provider, model, kind, task }, extra = '') {
  if (provider === 'mock') return true;
  if (APPROVALS.some(a => a.provider === provider && a.model === model && a.kind === kind && a.tasks.includes(task))) return true;
  return String(extra || '').split(',').some(x => { const m = /^(.+):(\d{4}-\d{2}-\d{2})$/.exec(x.trim()); return !!m && !Number.isNaN(Date.parse(m[2])) && m[1] === [provider, model, kind, task].join('/'); });
}
/**
 * Where a feature's data may go. env: an object or a function (name → value).
 * { feature, ok, code, why, provider, model, fast, fallback, kind, timeoutMs, effort, maxTokens, setting, policy }.
 * ok false: provider is null and the caller uses its local or human path. No key value is ever returned.
 */
export function routeFor(feature, env = here()) {
  const get = reader(env), r = Object.hasOwn(ROUTES, feature) ? ROUTES[feature] : null;
  const no = (code, why, setting = null) => ({ feature, ok: false, code, why, provider: null, model: null, fast: null, fallback: null, timeoutMs: null, setting, problems: [why], policy: POLICY_VERSION });
  if (!r) return no('unknown-feature', 'unknown feature');
  const setting = r.env.find(k => String(get(k) || '').trim()), said = String((setting && get(setting)) || '').trim().toLowerCase();
  if (!said) return no('not-named', r.env.join(' or ') + ' is not set, so ' + feature + ' is off', r.env[0]);
  if (OFF.has(said)) return no('off', setting + '=' + said, setting);
  const provider = r.names?.[said] || ALIAS[said] || said, P = Object.hasOwn(PROVIDERS, provider) ? PROVIDERS[provider] : null;
  if (!P) return no('unknown-provider', setting + ' names a company the policy does not know: ' + said.slice(0, 40), setting);
  if (!P.kinds.includes(r.kind)) return no('wrong-kind', provider + ' is not set up for ' + r.kind, setting);
  if (r.structured && !P.structured) return no('wrong-kind', provider + ' cannot give the checked JSON reply ' + feature + ' needs', setting);
  const key = P.key && ((r.keyAlt?.[provider] && get(r.keyAlt[provider]) && r.keyAlt[provider]) || P.key);
  if (key && !get(key)) return no('no-key', provider + ' is named for ' + feature + ' but ' + P.key + " is not set (another provider's key is never used instead)", setting);
  for (const n of r.needs?.[provider] || []) if (!get(n)) return no('no-key', provider + ' needs ' + n, setting);
  // OpenAI's address setting once pointed that name at Google. A company's name must mean that company.
  if (provider === 'openai' && get('OPENAI_BASE_URL')) { let h = ''; try { const u = new URL(get('OPENAI_BASE_URL')); h = u.protocol === 'https:' ? u.host : ''; } catch {} if (h !== P.host) return no('wrong-address', "OPENAI_BASE_URL does not point at OpenAI, so data would go to a company nobody named", setting); }
  const pick = names => names.map(k => [k, String(get(k) || '').trim()]).find(([, v]) => v);
  const own = pick([r.modelEnv, ...(r.legacy?.[provider] || [])]), model = provider === 'mock' ? 'mock' : own?.[1] || r.models[provider] || '';
  const side = def => { if (!def || provider === 'mock') return null; const v = get(def[0]); return (v === undefined || v === null ? def[1] : String(v).trim()) || null; };
  const fast = side(r.fast?.[provider]), fallback = side(r.fallback?.[provider]);
  for (const [what, m] of [[own?.[0] || 'model', model], ['the quick model', fast], ['the stand-in model', fallback]]) {
    if (m === null) continue;
    if (!m || !approved({ provider, model: m, kind: r.kind, task: feature }, get('AI_APPROVALS'))) return no('not-approved', what + ' (' + (provider + '/' + (m || '(empty)') + '/' + r.kind + '/' + feature).slice(0, 120) + ') is not approved for this task', setting);
  }
  const t = +(get(r.timeoutEnv) || 0) || r.timeoutMs;
  if (!(t >= 1000 && t <= 60000)) return no('timeout', 'timeout ' + t + ' ms is outside 1 to 60 seconds', setting);
  return { feature, ok: true, code: 'ok', why: setting + '=' + said, provider, model, fast: fast === model ? null : fast, fallback: fallback === model ? null : fallback, kind: r.kind, timeoutMs: t, effort: r.effort || null, maxTokens: r.maxTokens || null, keyName: key || null, setting, problems: [], adultsOnly: P.adultsOnly, policy: POLICY_VERSION };
}
/** Every route at once, for /health and the start-up line. No key values, only names. */
export const routeTable = (env = here()) => Object.keys(ROUTES).map(f => { const r = routeFor(f, env); return { feature: f, provider: r.provider, model: r.model, ok: r.ok, code: r.code, why: r.why }; });

/* ---------- Routine or complex? Decided here, before sending, by counting. No model is asked. ---------- */
// Complex = several different kinds of constraint in one message, or two or more with a "but". [J: the counts are our
// judgement; the 300-case harness reports how often each reason fires.] A safety worry is never a reason to use a bigger
// model: those messages are answered by fixed rules or QK before this is reached.
const PARTS = {
  travel: /\b(travel\w*|trip|flight|fly(?:ing)?|hotel|airport|safar|dubai for|in (?:dubai|karachi|lahore|london|riyadh|doha) for)\b|سفر|ہوٹل/i,
  time: /\b(meetings?|shift|night duty|late night|evenings?|mornings?|before work|after work|office|schedule|subah|shaam|raat|dopahar|busy|exam)\b|شام|صبح|رات|میٹنگ|دفتر/i,
  equipment: /\b(no gym|without (?:a )?gym|home workout|dumbbells?|bands?|no equipment|gym nahi|gym band|bina gym)\b|جم/i,
  food: /\b(meals?|diet|khana|khane|protein|calories|lunch|dinner|breakfast|nashta|snacks?|cook(?:ing)?|roti|chawal|rice)\b|کھان|پروٹین|ناشت|روٹی/i,
  fasting: /\b(fast(?:ing)?|ramadan|ramzan|roza|roze|iftar|sehri|suhoor)\b|روز[ہےو]|رمضان|افطار|سحری/i,
  training: /\b(training|workouts?|leg day|sets?|reps?|cardio|run(?:ning)?|steps|exercise|kasrat|warzish)\b|ورزش|ٹریننگ/i,
  budget: /\b(budget|cheap|afford|sasta|mehenga|paise)\b|سست|بجٹ/i,
  family: /\b(family|kids|children|husband|wife|in-?laws|guests|mehman|ghar wale|bachay|bachon)\b|مہمان|گھر والے|بچ/i,
  sleep: /\b(sleep|slept|neend|insomnia|jet ?lag)\b|نیند/i,
}, BUT = /\b(but|however|except|instead|unless|lekin|magar|par|warna)\b|لیکن|مگر/i;
export const REASONS = Object.freeze(['routine', 'several-constraints', 'mixed-instructions', 'complex-route-off']);
export function complexityOf(text) {
  const t = String(text || '').slice(0, 2000), n = Object.values(PARTS).filter(re => re.test(t)).length, words = t.split(/\s+/).filter(Boolean).length;
  if (n >= 4 || (n >= 3 && words >= 12)) return { complex: true, reason: 'several-constraints', parts: n };
  if (n >= 2 && words >= 30 && BUT.test(t)) return { complex: true, reason: 'mixed-instructions', parts: n };
  return { complex: false, reason: 'routine', parts: n };
}

/* ---------- Usage: counts only, by feature and day. No message text, no ids, no media, no links, no keys. ---------- */
const FIELDS = ['calls', 'failed', 'retries', 'tokensIn', 'tokensOut', 'cacheWrite', 'cacheRead', 'sttSeconds', 'sttBilledSeconds', 'ttsChars', 'queueMs', 'totalMs', 'localAnswers', 'refused'];
const day = t => new Date(t).toISOString().slice(0, 10);
export function makeMeter({ now = () => Date.now(), keepDays = 40 } = {}) {
  const rows = new Map(), lat = new Map(), why = {}; // "day|feature|provider|model" → totals; feature → last 500 end-to-end times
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
    /** Why a message went to the routine or the complex model: a count per fixed code, never any words. */
    reason(code) { if (REASONS.includes(code)) why[code] = (why[code] || 0) + 1; },
    /** Speech is billed with a minimum per clip on some services: billed = max(seconds, minimum). */
    stt(seconds, { minimumSeconds = 0 } = {}) { const s = Math.max(0, +seconds || 0); return { sttSeconds: s, sttBilledSeconds: Math.max(s, +minimumSeconds || 0) }; },
    snapshot() {
      const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
      return { observed: true, policy: POLICY_VERSION, reasons: { ...why }, rows: [...rows].map(([k, v]) => { const [d, feature, provider, model] = k.split('|'); return { day: d, feature, provider, model, ...v }; }),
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
