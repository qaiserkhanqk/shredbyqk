#!/usr/bin/env node
// Food photo recogniser: a tiny server that keeps your AI key off the phone.
// No dependencies (Node 18+).
//
// EVERYTHING IS OFF UNTIL IT IS NAMED (27 Dec 2026, QK's AI scope; docs/ai/SETTINGS.md). A key never turns anything on.
//   FOOD_AI=claude  + ANTHROPIC_API_KEY    photos, meal text, menus and labels: Claude Haiku 5.5
//   FOOD_AI=gemini  + GEMINI_API_KEY       the named backup
//   FOOD_PHOTO_AI, FOOD_TEXT_AI, FOOD_MENU_AI, FOOD_LABEL_AI   one feature by itself (or "off" for that one alone)
//   FOOD_VOICE_AI=claude                   POST /food-voice-parse (words the phone's own matcher missed)
//   VOICE_STT=...                          POST /voice-text (speech to words); the phone's own recogniser is used today
//   FOOD_AI=mock node tools/food-vision-server.mjs   # practice mode: instant made-up answers, no key, no cost (load tests)
// A model named by an older setting (FOOD_AI_MODEL, CLAUDE_MODEL, GEMINI_MODEL, FAST_MODEL...) must be approved for the
// job in supabase/functions/_shared/ai-policy.js, or the feature is off and /health says why.
//   PORT=8787 ALLOW_ORIGIN=https://you.github.io node tools/food-vision-server.mjs
//
// Built to stay up and cheap under load:
//   - "samples":"fast" (what the app sends): one call to FAST_MODEL with thinking off, answered in ~1–2 s; if that answer
//     is unsure the reply says refine:true and the app asks "samples":"refine" in the background (two calls to the main
//     model) and quietly updates the log. "auto": one call, two more when unsure, in one request. ~2.5x cheaper than always 3.
//   - The fixed part of the prompt (rules + dish list) comes first and is identical every time, so Gemini and
//     OpenAI cache it automatically and Claude caches it explicitly: repeated input costs a fraction.
//   - Gemini's "thinking" is off (naming dishes doesn't need it; thinking made photos 2–13 s instead of 1–2 s in our
//     test): GEMINI_THINKING=off (default) | low | default.
//   - Busy or rate-limited: retries with backoff (honours Retry-After), then GEMINI_FALLBACK_MODEL (Flash-Lite).
//   - At most AI_CONCURRENCY (default 16) AI calls at once; beyond MAX_QUEUE (default 300) waiting photos the
//     server answers 503 + Retry-After, and the app waits and tries once more instead of piling on.
//   - GET /health: provider, queue, calls, tokens (incl. cached) and an estimated cost so far.
//   FATSECRET_CLIENT_ID=... FATSECRET_CLIENT_SECRET=...   # optional: live fallback search, GET /food-search?q=
//
//   Then set VOICE_CONFIG.endpoint in js/voicecloud.js to http(s)://<host>:8787/voice-text.
//
// Then set PHOTO_CONFIG.endpoint in js/foodphoto.js to http(s)://<host>:8787/food-vision.
// POST /food-text understands meal descriptions the app's own parser couldn't.
//
// The model is asked to IDENTIFY and MEASURE, never to give calories (see js/foodphoto.js for why).
// It answers through a strict JSON schema whose dish field is an enum of the app's catalogue, it is
// asked `samples` times in parallel, and the app keeps the consensus. Answers are cached by image hash.
import http from 'node:http';
import crypto from 'node:crypto';
import { parseFatSecret } from '../js/fatsecret.js';
import { catalogue as appCatalogue } from '../js/foodphoto.js';
import { STATIC_PHOTO, PHOTO_CONTEXT, STATIC_TEXT, TEXT_CONTEXT, schema, thinkingConfig, imageOf, geminiRequest, geminiAnswer, photoInputs, menuPrompt, cleanMenu, checkAnswer, sureEnough } from '../supabase/functions/_shared/foodvision.js';
export { toGeminiSchema, checkAnswer, sureEnough } from '../supabase/functions/_shared/foodvision.js';
import { answer as chatAnswer, speak, voiceOn, voiceAllowed, rewordFor, supabase } from './chat-assistant.mjs';
import { makeGate, denyBody, denyStatus } from '../supabase/functions/_shared/ai-access.js';
import { dbCounts, memoryCounts, makeLimiter, notCharged } from '../supabase/functions/_shared/ai-limits.js';
import { routeFor, routeTable, meter } from './ai-policy.mjs';
import { makeJobs } from './photo-jobs.mjs';
import { TASK as REWORD_TASK } from '../js/summary-reword.js';
import { foodPrompt } from '../js/voicefood.js';
import { makeClaudeFood, ClaudeFoodError, imageSize, CLAUDE_MODELS, costOf } from './food-claude.mjs';
import { lookup as dbLookup } from '../js/nutrition.js';

// The dish list comes from the app's own code, never from the request: a caller can't add dishes, inject text into
// the prompt through dish names, or poison the shared cache. Its version is part of every cache key.
const CATALOGUE = appCatalogue(), IDS = CATALOGUE.map(c => c.id);
const CAT_VERSION = crypto.createHash('sha1').update(JSON.stringify(CATALOGUE)).digest('hex').slice(0, 10);
// Sign-in check (recommended for production): with SUPABASE_URL and SUPABASE_ANON_KEY set, every photo or text request
// must carry the client's Supabase sign-in token, so only your clients can spend your AI budget.
const AUTH_URL = process.env.SUPABASE_URL?.replace(/\/$/, ''), AUTH_KEY = process.env.SUPABASE_ANON_KEY;
const RATE = +process.env.RATE_PER_MIN || 20; // requests per minute per signed-in client (or per network address)

const PORT = +process.env.PORT || 8787;
const ORIGIN = process.env.ALLOW_ORIGIN || '*';
// Which company and model reads each kind of food request: the routing policy only (supabase/functions/_shared/ai-policy.js).
const FOOD_KINDS = ['food-photo', 'food-text', 'food-menu', 'food-label'];
const FR = Object.fromEntries(FOOD_KINDS.map(f => [f, routeFor(f, process.env)]));
export const FOOD_ROUTE = FR['food-photo'];
const routeOn = f => FR[f].ok, NAME = { anthropic: 'claude' }, nameOf = r => (r?.ok ? NAME[r.provider] || r.provider : null);
const FIRST = FOOD_KINDS.map(f => FR[f]).find(r => r.ok) || null; // for the start-up line and /health when photos are off
const PROVIDER = nameOf(FOOD_ROUTE) || nameOf(FIRST), MODEL = (FOOD_ROUTE.ok ? FOOD_ROUTE : FIRST)?.model || null;
const isMock = f => (FR[f] || routeFor(f, process.env)).provider === 'mock'; // asked per feature: practice mode for one must not open another
// Gemini only: a quick first look, then a stronger double-check when unsure; and a stand-in when the main model is busy.
const FAST = (FOOD_ROUTE.ok ? FOOD_ROUTE : FIRST)?.fast || (PROVIDER === 'mock' ? 'mock' : ''), FALLBACK = (FOOD_ROUTE.ok ? FOOD_ROUTE : FIRST)?.fallback || '';
const MAX_SIDE = +process.env.MAX_IMAGE_SIDE || 1600;
const CONCURRENCY = +process.env.AI_CONCURRENCY || 16, MAX_QUEUE = +process.env.MAX_QUEUE || 300;
// $ per million tokens (input, cached input, output) for the /health estimate; set to your plan's prices.
const PRICE = { in: +process.env.PRICE_IN || 1.5, cached: +process.env.PRICE_CACHED || 0.15, out: +process.env.PRICE_OUT || 7.5 };
const cache = new Map(); // version|image hash|note|mode → samples (answers only: photos are never kept, see handle())
export const cacheHoldsImages = () => [...cache.values()].some(v => /base64|data:image/.test(JSON.stringify(v)));

const usage = { calls: 0, in: 0, cached: 0, out: 0 };
const track = (i = 0, c = 0, o = 0) => { usage.calls++; usage.in += i; usage.cached += c; usage.out += o; };
const httpError = async (who, r) => { const e = new Error(`${who} ${r.status}: ${(await r.text()).slice(0, 300)}`); e.status = r.status; e.retryAfter = +r.headers.get('retry-after') || 0; return e; };

// Claude: tools/food-claude.mjs (official SDK, structured outputs, cached system prompt, refusal handling).
// Tests swap the client with setClaudeClient(mock).
let claudeCost = 0, unpriced = 0; // a model with no listed price is counted as unpriced, never guessed
const claudeUsage = (u, c) => { if (c === null) unpriced++; else claudeCost += c; track((u.input_tokens || 0) + (u.cache_creation_input_tokens || 0), u.cache_read_input_tokens || 0, u.output_tokens || 0); };
const EFFORT = ['low', 'medium', 'high'].includes(process.env.FOOD_AI_EFFORT) ? process.env.FOOD_AI_EFFORT : 'medium';
let claude = makeClaudeFood({ model: CLAUDE_MODELS.haiku, effort: EFFORT, onUsage: claudeUsage, maxRetries: 0 }); // the model is passed with every request, from the route
// Words the phone's matcher missed: its own setting, FOOD_VOICE_AI. (It used to switch on with any Anthropic key.)
const VOICE_ROUTE = routeFor('food-voice-parse', process.env), VOICE_MODEL = VOICE_ROUTE.model, VOICE_ON = () => VOICE_ROUTE.ok;
let voiceTestClient = null;
let claudeVoice = makeClaudeFood({ model: VOICE_MODEL || CLAUDE_MODELS.haiku, effort: 'low', onUsage: claudeUsage, maxRetries: 0 });
export function setClaudeClient(client) {
  claude = makeClaudeFood({ client, model: CLAUDE_MODELS.haiku, effort: EFFORT, onUsage: claudeUsage, log: () => {} });
  claudeVoice = makeClaudeFood({ client, model: VOICE_MODEL || CLAUDE_MODELS.haiku, effort: 'low', onUsage: claudeUsage, log: () => {} });
  voiceTestClient = client;
}
// Claude also gives grams per dish (portion check); the app keeps using servings.
const claudeSchema = ids => { const sc = schema(ids), it = sc.properties.items.items; return { ...sc, properties: { ...sc.properties, items: { ...sc.properties.items, items: { ...it, required: [...it.required, 'grams'], properties: { ...it.properties, grams: { type: 'number', description: 'estimated grams of this food on the plate' } } } } } }; };
async function askClaude({ image, stat, text, ids, model = MODEL, timeout = CLAUDE_TIMEOUT }) {
  return image ? claude.askPhoto({ image, stat, text, schema: claudeSchema(ids), model, timeout }) : claude.askText({ stat, text, schema: claudeSchema(ids), model, timeout });
}
const CLAUDE_TIMEOUT = +process.env.CLAUDE_TIMEOUT_MS || 25e3;

async function askOpenAI({ image, stat, text, ids, model = MODEL, timeout = 45e3 }) {
  // OpenAI caches a repeated prompt prefix automatically (1,024+ tokens), so the fixed part goes first.
  const content = [{ type: 'text', text: stat }, { type: 'text', text }];
  if (image) content.push({ type: 'image_url', image_url: { url: image } });
  const r = await fetch(`https://api.openai.com/v1/chat/completions`, {
    method: 'POST', signal: AbortSignal.timeout(timeout),
    headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model,
      response_format: { type: 'json_schema', json_schema: { name: 'plate', strict: true, schema: schema(ids) } },
      ...(process.env.OPENAI_REASONING ? { reasoning_effort: process.env.OPENAI_REASONING } : {}), // e.g. 'low' or 'none' for speed
      messages: [{ role: 'user', content }],
    }),
  });
  if (!r.ok) throw await httpError('openai', r);
  const j = await r.json(), u = j.usage || {}, c = u.prompt_tokens_details?.cached_tokens || 0;
  track((u.prompt_tokens || 0) - c, c, u.completion_tokens || 0);
  return JSON.parse(j.choices[0].message.content);
}

// Gemini: implicit caching of the identical prefix; thinking turned down unless GEMINI_THINKING=default.
let thinkingOk = true;
const thinkingFor = model => thinkingOk ? thinkingConfig(model, process.env.GEMINI_THINKING || 'off') : undefined;
async function askGemini({ image, stat, text, ids, model = MODEL, timeout = 45e3 }) {
  const tc = thinkingFor(model);
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(timeout),
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify(geminiRequest({ stat, text, image, ids, thinking: tc })),
  });
  if (!r.ok) {
    const e = await httpError('gemini', r);
    // A model that doesn't accept this thinking setting: drop it for good and ask again.
    if (r.status === 400 && tc && /thinking/i.test(e.message)) { thinkingOk = false; return askGemini({ image, stat, text, ids, model, timeout }); }
    const delay = e.message.match(/retryDelay"?:\s*"?(\d+)s/); if (delay) e.retryAfter = +delay[1];
    throw e;
  }
  const { answer, usage: u } = geminiAnswer(await r.json());
  track(u.in, u.cached, u.out);
  return answer;
}

// Practice mode: a believable answer from the catalogue, picked from the image so the same photo gives the
// same plate; about 1 in 4 answers is unsure, so the "ask again" path gets exercised too. No network, no cost.
export async function askMock({ image, ids, hashOf = image || '' }) {
  let h = 7; const step = Math.max(1, Math.floor(hashOf.length / 256)); for (let i = 0; i < hashOf.length; i += step) h = (Math.imul(h, 31) + hashOf.charCodeAt(i)) >>> 0;
  await new Promise(r => setTimeout(r, (+process.env.MOCK_MS || 400) * (0.7 + (h % 60) / 100)));
  track(1200, 4000, 220);
  const pick = k => ids[(h >>> k) % ids.length], unsure = h % 4 === 0;
  return { setting: 'unsure', scene: 'plate', items: [
    { dish: pick(0), alternative: unsure ? pick(3) : 'none', other_name: '', servings: 1 + (h % 3) / 2, meat_share: 'normal', oil: 'normal', confidence: unsure ? 0.55 : 0.9 },
    { dish: pick(7), alternative: 'none', other_name: '', servings: 1, meat_share: 'na', oil: 'na', confidence: 0.85 },
  ] };
}

/* ---------- Staying up under load ---------- */
// A small semaphore: at most CONCURRENCY AI calls in flight; the rest wait their turn.
let inFlight = 0; const waiting = [];
const slot = () => inFlight < CONCURRENCY ? (inFlight++, Promise.resolve()) : new Promise(r => waiting.push(r));
const free = () => { const next = waiting.shift(); if (next) next(); else inFlight--; };
export const queueState = () => ({ inFlight, waiting: waiting.length });
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Retry what's worth retrying (rate limits, overload, timeouts) with backoff; then the cheaper fallback model.
// before(): asked before every try after the first; false = the person's yes is gone, so nothing more is sent.
export async function withRetry(fn, { tries = 4, base = 500, before = null } = {}) {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) {
      const retryable = !e.status || [408, 429, 500, 502, 503, 504].includes(e.status);
      if (!retryable || i >= tries - 1) throw e;
      await sleep(Math.min(20e3, e.retryAfter ? e.retryAfter * 1000 : base * 2 ** i) * (0.8 + Math.random() * 0.4));
      if (before && !(await before())) throw withdrawn();
    }
  }
}
const withdrawn = () => Object.assign(new Error('no longer allowed'), { status: 403, code: 'withdrawn' });
const providers = () => ({ anthropic: askClaude, openai: askOpenAI, gemini: askGemini, mock: askMock });
async function askOne(job) {
  const r = FR[job.feature], before = job.still || null; if (!r?.ok) throw Object.assign(new Error('off'), { status: 501, code: 'off' });
  await slot();
  try {
    if (before && !(await before())) throw withdrawn(); // it may have waited in the queue: the yes is read again before the photo leaves
    const send = model => { meter.record({ feature: job.feature, provider: r.provider, model, calls: 1 }); return providers()[r.provider]({ ...job, model }); };
    const model = job.model || r.model;
    try { return checkAnswer(await withRetry(() => send(model), { before, ...(r.provider === 'anthropic' ? { tries: 2 } : {}) }), job.ids); }
    catch (e) {
      if (r.fallback && [429, 500, 503].includes(e.status)) { console.warn(`${model} busy (${e.status}); using ${r.fallback}`); if (before && !(await before())) throw withdrawn(); return checkAnswer(await withRetry(() => send(r.fallback), { tries: 2, before }), job.ids); }
      throw e;
    }
  } finally { free(); }
}

async function ask(job, samples) {
  const FAST = FR[job.feature].provider === 'mock' ? 'mock' : FR[job.feature].fast;
  // "fast": one quick call; the reply says whether a background double-check is worth it.
  if (samples === 'fast') {
    const quick = FAST ? { ...job, model: FAST, timeout: 12e3 } : job;
    let a; try { a = await askOne(quick); } catch (e) { if (!FAST) throw e; a = await askOne(job); } // fast model down: the main one answers
    return { samples: [a], refine: !sureEnough(a) };
  }
  // "refine": the background double-check, two calls to the main model.
  if (samples === 'refine') samples = 2;
  // "auto": one call, and two more only when that answer is unsure (the app keeps the majority of three).
  const adaptive = samples === 'auto' || samples == null;
  const n = adaptive ? 1 : Math.min(5, Math.max(1, samples | 0));
  const run = k => Promise.allSettled(Array.from({ length: k }, () => askOne(job)));
  let settled = await run(n);
  let out = settled.filter(s => s.status === 'fulfilled' && s.value).map(s => s.value);
  if (adaptive && !(out.length && sureEnough(out[0]))) { const more = await run(2); settled = [...settled, ...more]; out = [...out, ...more.filter(s => s.status === 'fulfilled' && s.value).map(s => s.value)]; }
  const err = settled.find(s => s.status === 'rejected')?.reason;
  if (err) console.error(`${settled.filter(s => s.status === 'rejected').length}/${settled.length} requests failed: ${err.message}`);
  if (!out.length) { const e = new Error('every request failed: ' + (err?.message || 'empty answers')); e.status = err?.status; e.code = err?.code; throw e; }
  return out;
}
const remember = (key, v) => { cache.set(key, v); if (cache.size > 500) cache.delete(cache.keys().next().value); return v; };

const MODES = new Set(['fast', 'refine', 'auto']);
async function recognise({ image, samples = 'auto', hint = '', plateCm = null, usual = [] }, still = null) {
  samples = MODES.has(samples) ? samples : 'auto';
  ({ hint, plateCm, usual } = photoInputs({ hint, plateCm, usual }));
  const catalogue = CATALOGUE;
  const hash = crypto.createHash('sha256').update(image).digest('hex'); // ours, not the caller's
  const key = `${CAT_VERSION}|${hash}|${hint}|${samples}`; // the same photo with a different note is a different question
  if (key && cache.has(key)) return cache.get(key);
  const out = await ask({ feature: 'food-photo', still, image, stat: STATIC_PHOTO(catalogue), text: PHOTO_CONTEXT({ hint, plateCm, usual }), ids: catalogue.map(c => c.id), hashOf: hash || image }, samples);
  return key ? remember(key, out) : out;
}
async function understand({ text }, still = null) {
  const catalogue = CATALOGUE;
  text = String(text).slice(0, 300);
  const key = `${CAT_VERSION}|text|` + text.toLowerCase().trim();
  if (cache.has(key)) return cache.get(key);
  return remember(key, await ask({ feature: 'food-text', still, stat: STATIC_TEXT(catalogue), text: TEXT_CONTEXT(text), ids: catalogue.map(c => c.id), hashOf: text }, 1));
}

// FatSecret live search (optional). Their terms don't allow keeping their data beyond 24 hours, so this
// only passes results through; the app stores a food in the client's own diary when they log it.
let fsToken = null, fsExpires = 0;
async function fatsecretToken() {
  if (fsToken && Date.now() < fsExpires - 60e3) return fsToken;
  const auth = Buffer.from(`${process.env.FATSECRET_CLIENT_ID}:${process.env.FATSECRET_CLIENT_SECRET}`).toString('base64');
  const r = await fetch('https://oauth.fatsecret.com/connect/token', { method: 'POST', headers: { authorization: `Basic ${auth}`, 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials&scope=basic' });
  if (!r.ok) throw new Error(`fatsecret token ${r.status}`);
  const j = await r.json(); fsToken = j.access_token; fsExpires = Date.now() + j.expires_in * 1000;
  return fsToken;
}
async function fatsecretSearch(q) {
  const u = new URL('https://platform.fatsecret.com/rest/server.api');
  u.search = new URLSearchParams({ method: 'foods.search', search_expression: q, format: 'json', max_results: '12' });
  const r = await fetch(u, { headers: { authorization: `Bearer ${await fatsecretToken()}` } });
  if (!r.ok) throw new Error(`fatsecret ${r.status}`);
  let foods = (await r.json())?.foods?.food || [];
  if (!Array.isArray(foods)) foods = [foods];
  return foods.map(f => ({ id: String(f.food_id), name: [f.brand_name, f.food_name].filter(Boolean).join(' · '), ...parseFatSecret(f.food_description) }))
    .filter(f => Number.isFinite(f.kcal));
}

// Voice: OpenAI transcription. The key stays here; the prompt is the app's own food list.
const VOICE_PROMPT = foodPrompt();
/** Which service turns a clip into words: 'gemini', 'openai' or '' (off). Only VOICE_STT names it, and the exact model must be
 *  approved (AI_APPROVALS); a transcription key by itself does nothing (27 Dec 2026). Reading aloud is a separate setting. */
export const voiceProvider = (env = process.env) => { const r = routeFor('voice-text', env); return r.ok ? r.provider : ''; };
// Gemini: the clip with the app's dish names as hints, asked for the words as said (Roman letters, nothing added).
const GEMINI_STT_PROMPT = () => `Write down exactly what this person says about the food they ate. They speak English, often with Pakistani, Indian or Arab dish names. Write dish names in Roman letters as they are usually spelt, for example: ${VOICE_PROMPT}. Write only the words said: no notes, no translation, nothing added. If nothing is said, reply with an empty line.`;
async function transcribeGemini(buf, mime, fetchFn, env, model) {
  const r = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(20e3),
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: GEMINI_STT_PROMPT() }, { inline_data: { mime_type: mime, data: buf.toString('base64') } }] }], generationConfig: { temperature: 0 } }),
  });
  if (!r.ok) throw new Error(`gemini ${r.status}`);
  const j = await r.json();
  return String(j?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '').trim().slice(0, 1000);
}
/** A clip → the words said, by the service the route names. Nothing is sent when the route is off. */
export async function transcribeAudio(buf, mime, fetchFn = fetch, { env = process.env } = {}) {
  if (!buf?.length || buf.length > 2e6) throw new Error('bad request');
  const r = routeFor('voice-text', env); if (!r.ok) throw new Error('voice-text is off');
  meter.record({ feature: 'voice-text', provider: r.provider, model: r.model, calls: 1 });
  if (r.provider === 'gemini') return transcribeGemini(buf, mime, fetchFn, env, r.model);
  if (r.provider !== 'openai') throw new Error(`no transcription adapter for ${r.provider}`);
  const ext = /mp4|m4a|aac/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : /wav/.test(mime) ? 'wav' : /mpeg|mp3/.test(mime) ? 'mp3' : 'webm';
  const form = new FormData();
  form.append('file', new Blob([buf], { type: mime }), `clip.${ext}`);
  form.append('model', r.model);
  form.append('prompt', VOICE_PROMPT);
  form.append('response_format', 'json');
  const res = await fetchFn('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', signal: AbortSignal.timeout(20e3), headers: { authorization: `Bearer ${env[r.keyName]}` }, body: form });
  if (!res.ok) throw new Error(`openai ${res.status}`);
  const j = await res.json();
  return String(j?.text || '').trim().slice(0, 1000);
}

let served = 0, failed = 0, busy = 0, pending = 0;
/* ---------- Who may be sent to an outside AI service (25 Dec 2026, Brief 01 2B) ---------- */
// Before any photo, meal text, menu, label or voice clip leaves this server for a provider, the signed-in person's own
// profile row is read with their own token and checked: known adult, and a recorded yes to food AI (ai_food_ok).
// Nothing in the request body counts as proof. With FOOD_AI=mock nothing leaves the machine, so there is nothing to gate.
// No sign-in check configured + a real provider: refused, unless AI_UNSIGNED=local-test-only is set on a developer's machine.
const UNSIGNED_OK = process.env.AI_UNSIGNED === 'local-test-only';
let ACCESS = makeGate({ fetch: (...a) => fetch(...a), url: AUTH_URL, apikey: AUTH_KEY });
export function setAccessGate(g) { ACCESS = g; } // tests hand in a gate that reads fixture profiles
export const photoJobs = makeJobs();
const tokenOf = req => (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
/** true = go on. Otherwise the refusal has been sent and the caller returns. `outside`: does this request leave for a provider? */
async function mayCall(req, res, who, feature, outside = !isMock(feature)) {
  if (!outside) return true;
  if (who === null) { if (UNSIGNED_OK) return true; meter.record({ feature, refused: 1 }); res.statusCode = 401; res.end('{"error":"sign in","fallback":"search"}'); return false; }
  const d = await ACCESS.check(who, tokenOf(req), feature);
  if (d.ok) return true;
  meter.record({ feature, refused: 1 }); photoJobs.dropOwner(who);
  res.statusCode = denyStatus(d); res.end(JSON.stringify(denyBody(d))); return false;
}
// How much AI each signed-in client may use a day and a month (27 Dec 2026, QK): the same limits and the same count as the Supabase
// functions. Without the service key (a practice server) the count is kept in memory. Practice answers are not counted.
const LIMITER = makeLimiter({ env: k => process.env[k], counts: AUTH_URL && process.env.SUPABASE_SERVICE_ROLE_KEY ? dbCounts(AUTH_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, (...a) => fetch(...a)) : memoryCounts() });
const counts = (who, feature) => !!who && !isMock(feature);
/** Takes one from this client's allowance, or answers for them and returns false. */
async function mayUse(res, who, feature, kind) {
  if (!counts(who, feature)) return true;
  const t = await LIMITER.take(who, kind); if (t.ok) return true;
  res.setHeader('content-type', 'application/json'); res.statusCode = t.why === 'count' ? 502 : 429;
  res.end(JSON.stringify(t.why === 'count' ? { error: 'failed', fallback: 'search' } : { error: 'limit', why: t.why, fallback: 'search' })); return false;
}
/** The AI company turned it away unread: the client gets that one back. */
const giveBack = async (e, who, feature, kind) => { if (kind && counts(who, feature) && notCharged(e)) await LIMITER.giveBack(who, kind); };
/** Asked again, from the profile itself, before every later try and before an answer is handed back. */
const stillFor = (req, who, feature) => async () => (isMock(feature) || (who === null && UNSIGNED_OK) ? true : who !== null && (await ACCESS.check(who, tokenOf(req), feature, { fresh: true })).ok);
const sendIfStill = async (res, still, out) => { if (await still()) return res.end(JSON.stringify(out)); res.statusCode = 403; return res.end('{"error":"no consent","fallback":"search"}'); };
/** A feature with no route: say so before anything is read or checked. */
const offFor = (res, on) => { if (on) return false; res.statusCode = 501; res.setHeader('content-type', 'application/json'); res.end('{"error":"off","fallback":"search"}'); return true; };

export const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', ORIGIN);
  res.setHeader('Access-Control-Allow-Headers', 'content-type, authorization');
  if (req.method === 'OPTIONS') return res.end();
  if (req.method === 'GET' && req.url.startsWith('/health')) {
    res.setHeader('content-type', 'application/json');
    const cost = claudeCost + (PROVIDER === 'claude' ? 0 : (usage.in * PRICE.in + usage.cached * PRICE.cached + usage.out * PRICE.out) / 1e6);
    return res.end(JSON.stringify({ ok: !!PROVIDER, routes: routeTable(), observed: meter.snapshot(), photoJobsHeld: photoJobs.size, provider: PROVIDER, model: MODEL, voiceParse: VOICE_ON() ? VOICE_MODEL : null, unpricedCalls: unpriced, fast: FAST || null, fallback: FALLBACK || null, ...queueState(), pending, served, failed, busy, usage, estCostUsd: Math.round(cost * 1e4) / 1e4, costPerPhotoUsd: served ? Math.round(cost / served * 1e5) / 1e5 : null }));
  }
  if (req.method === 'GET' && req.url.startsWith('/food-search')) {
    const q = new URL(req.url, 'http://x').searchParams.get('q') || '';
    if (!process.env.FATSECRET_CLIENT_ID || q.length < 2) { res.setHeader('content-type', 'application/json'); return res.end('{"foods":[]}'); }
    try { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ foods: await fatsecretSearch(q.slice(0, 80)) })); }
    catch (e) { console.error(e.message); res.statusCode = 502; return res.end('{"foods":[]}'); }
  }
  // Chat: the app calls this right after a client sends a message; Muhammad answers within a few seconds.
  // Needs the sign-in check (SUPABASE_URL + SUPABASE_ANON_KEY) to know who is asking, and the service key to reply.
  // Muhammad's voice: { text } → WAV. Signed-in clients only (it costs money), 20 a minute.
  if (req.method === 'POST' && req.url.startsWith('/chat-voice')) {
    let body = ''; for await (const c of req) { body += c; if (body.length > 4000) { res.statusCode = 413; return res.end(); } }
    const who = await caller(req);
    if (!who) { res.statusCode = 401; return res.end('{"error":"sign in"}'); }
    if (!voiceOn()) { res.statusCode = 501; return res.end('{"error":"no voice"}'); }
    if (!(await voiceAllowed(who, { db: supabase() }))) { res.statusCode = 403; return res.end('{"error":"adults only"}'); } // under 18 or age unknown
    if (!allow('voice:' + who, Date.now(), 2)) { res.statusCode = 429; return res.end('{"error":"busy"}'); }
    try { const q = JSON.parse(body || '{}'); const a = await speak(q.text); if (!(await voiceAllowed(who, { db: supabase() }))) { res.statusCode = 403; return res.end('{"error":"no consent"}'); } res.setHeader('content-type', 'audio/wav'); res.setHeader('cache-control', 'private, max-age=86400'); return res.end(a); }
    catch (e) { console.error('voice:', e.message); res.statusCode = e.message === 'bad request' ? 400 : 502; return res.end('{"error":"failed"}'); }
  }
  if (req.method === 'POST' && req.url.startsWith('/chat')) {
    res.setHeader('content-type', 'application/json');
    let body = ''; for await (const c of req) { body += c; if (body.length > 8000) { res.statusCode = 413; return res.end('{"error":"too big"}'); } }
    const who = await caller(req);
    if (!who) { res.statusCode = 401; return res.end('{"error":"sign in"}'); }
    // Coach dashboard: reword weekly-summary lines (optional toggle). Checked here and again on the dashboard.
    let q = {}; try { q = JSON.parse(body || '{}'); } catch { q = {}; }
    if (q.task === REWORD_TASK) {
      if (!allow('reword:' + who, Date.now(), 3)) { res.statusCode = 429; return res.end('{"error":"busy"}'); }
      // The lines are about one client: they must be this coach's client, a known adult, and have said yes themselves.
      try { const r = await rewordFor(who, q.client, q.lines, { db: supabase() }); if (!r.ok) { res.statusCode = r.status; return res.end(JSON.stringify({ error: r.why })); } return res.end(JSON.stringify({ lines: r.lines })); }
      catch (e) { console.error('reword:', e.message); res.statusCode = e.message === 'bad request' ? 400 : 502; return res.end('{"error":"failed"}'); }
    }
    if (!allow('chat:' + who, Date.now(), 3)) /* key isn't a bare id, so the limit is 3 × 10 = 30 a minute */ { res.statusCode = 429; return res.end('{"error":"busy"}'); }
    // The checked reply goes straight back to its owner (25 Dec 2026, Brief 01 section 5), so the phone shows it at once
    // instead of waiting for its next poll. Only text that already passed every check and was saved is returned.
    try { const r = await chatAnswer(who); return res.end(JSON.stringify({ ok: true, posted: !!r.posted, kind: r.kind || null, ...(r.posted && typeof r.body === 'string' ? { body: r.body, id: r.id ?? null, at: r.at ?? null } : {}) })); }
    catch (e) { console.error('chat:', e.message); res.statusCode = 502; return res.end('{"error":"failed"}'); }
  }
  // Voice food log: { audio: data:audio/...;base64 } → { text }. OpenAI transcription with the app's own food words as
  // the prompt (built here from js/voicefood.js, never from the request). The audio is passed through, not stored.
  // The app only calls this for people aged 13 or over who switched it on (js/voicecloud.js).
  if (req.method === 'POST' && req.url.startsWith('/voice-text')) {
    res.setHeader('content-type', 'application/json');
    let body = ''; for await (const c of req) { body += c; if (body.length > 2.8e6) { res.statusCode = 413; return res.end('{"error":"too big"}'); } }
    const who = await caller(req);
    if (who === false) { res.statusCode = 401; return res.end('{"error":"sign in"}'); }
    const provider = voiceProvider();
    if (!provider) { res.statusCode = 501; return res.end('{"error":"no voice"}'); }
    if (!allow('stt:' + (who || req.socket.remoteAddress), Date.now(), 1)) { res.statusCode = 429; return res.end('{"error":"busy"}'); }
    try {
      const q = JSON.parse(body || '{}');
      const m = typeof q.audio === 'string' && /^data:(audio\/[a-z0-9.+-]+)(?:;[^,]*)?;base64,(.+)$/i.exec(q.audio);
      if (!m) throw new Error('bad request');
      // Adults who said yes to food AI only, checked from their own profile row. The request's "adult" field is ignored:
      // a phone can send anything (25 Dec 2026, Brief 01 2B; before this the server trusted that field for Gemini).
      if (!(await mayCall(req, res, who, 'voice-text', true))) return;
      return await sendIfStill(res, stillFor(req, who, 'voice-text'), { text: await transcribeAudio(Buffer.from(m[2], 'base64'), m[1], fetch) });
    } catch (e) { console.error('voice-text:', e.message); res.statusCode = e.message === 'bad request' ? 400 : 502; return res.end(JSON.stringify({ error: e.message === 'bad request' ? 'bad request' : 'failed' })); }
  }
  // Voice fallback: { text, shortlist: ["dish:roti", "indb:ASC105", …] } → { items: [{ id, heard, quantity, unit, confidence }] }.
  // The app calls this only when its own matcher is unsure or found nothing, for adults who allowed cloud food AI
  // (js/foodcloud.js). Names for the shortlist come from the app's own food data here, never from the request.
  if (req.method === 'POST' && req.url.startsWith('/food-voice-parse')) {
    res.setHeader('content-type', 'application/json');
    let body = ''; for await (const c of req) { body += c; if (body.length > 8000) { res.statusCode = 413; return res.end('{"error":"too big","fallback":"search"}'); } }
    const who = await caller(req);
    if (who === false) { res.statusCode = 401; return res.end('{"error":"sign in"}'); }
    if (!VOICE_ON()) { res.statusCode = 501; return res.end('{"error":"off","fallback":"search"}'); }
    const id = who || req.socket.remoteAddress;
    if (!allow('vparse:' + id, Date.now(), 1) || !dailyAllow(id)) { res.statusCode = 429; res.setHeader('Retry-After', '30'); return res.end('{"error":"busy","fallback":"search"}'); }
    let used = null;
    try {
      let q; try { q = JSON.parse(body || '{}'); } catch { throw new ClaudeFoodError('bad-image', 400, 'bad request'); }
      if (typeof q.text !== 'string' || !q.text.trim()) throw new ClaudeFoodError('bad-image', 400, 'bad request');
      if (!(await mayCall(req, res, who, 'food-voice-parse', VOICE_ROUTE.provider !== 'mock'))) return;
      if (!(await mayUse(res, who, 'food-voice-parse', 'food-text'))) return; used = 'food-text';
      const out = await voiceParse(q.text.slice(0, 400), Array.isArray(q.shortlist) ? q.shortlist : []);
      return await sendIfStill(res, stillFor(req, who, 'food-voice-parse'), out);
    } catch (e) { await giveBack(e, who, 'food-voice-parse', used); const [code, j] = failure(e); res.statusCode = code; return res.end(JSON.stringify(j)); }
  }
  // Menu board: { image, item } → { kcal } read off a photo of the menu (UAE menus must show calories).
  // { image, all: true } → { place, items: [{ name, price, kcal, section }] }: the whole menu, for a client sharing it with QK.
  if (req.method === 'POST' && req.url.startsWith('/food-menu')) {
    if (offFor(res, routeOn('food-menu'))) return;
    res.setHeader('content-type', 'application/json');
    let body = ''; for await (const c of req) { body += c; if (body.length > 1.5e6) { res.statusCode = 413; return res.end('{"error":"too big"}'); } }
    const who = await caller(req);
    if (who === false) { res.statusCode = 401; return res.end('{"error":"sign in"}'); }
    if (!allow('menu:' + (who || req.socket.remoteAddress), Date.now(), 1)) { res.statusCode = 429; return res.end('{"error":"busy"}'); }
    try {
      const q = JSON.parse(body || '{}');
      if (typeof q.image !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(q.image)) throw new Error('bad request');
      if (!(await mayCall(req, res, who, 'food-menu'))) return;
      if (!(await mayUse(res, who, 'food-menu', 'photo'))) return;
      return await sendIfStill(res, stillFor(req, who, 'food-menu'), q.all ? await readFullMenu(q.image) : await readMenu(q.image, typeof q.item === 'string' ? q.item.slice(0, 80) : ''));
    } catch (e) { await giveBack(e, who, 'food-menu', 'photo'); console.error('menu:', e.message); res.statusCode = e.message === 'bad request' ? 400 : 502; return res.end(JSON.stringify({ error: e.message === 'bad request' ? 'bad request' : 'failed' })); }
  }
  // Nutrition label: { image } → the numbers printed on the pack, for a food the client saves as their own.
  if (req.method === 'POST' && req.url.startsWith('/food-label')) {
    if (offFor(res, routeOn('food-label'))) return;
    res.setHeader('content-type', 'application/json');
    let body = ''; for await (const c of req) { body += c; if (body.length > 1.5e6) { res.statusCode = 413; return res.end('{"error":"too big"}'); } }
    const who = await caller(req);
    if (who === false) { res.statusCode = 401; return res.end('{"error":"sign in"}'); }
    if (!allow('label:' + (who || req.socket.remoteAddress), Date.now(), 1)) { res.statusCode = 429; return res.end('{"error":"busy"}'); }
    try {
      const q = JSON.parse(body || '{}');
      if (typeof q.image !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(q.image)) throw new Error('bad request');
      if (!(await mayCall(req, res, who, 'food-label'))) return;
      if (!(await mayUse(res, who, 'food-label', 'photo'))) return;
      return await sendIfStill(res, stillFor(req, who, 'food-label'), await readLabel(q.image));
    } catch (e) { await giveBack(e, who, 'food-label', 'photo'); console.error('label:', e.message); res.statusCode = e.message === 'bad request' ? 400 : 502; return res.end(JSON.stringify({ error: e.message === 'bad request' ? 'bad request' : 'failed' })); }
  }
  if (req.method !== 'POST' || !/^\/food-(vision|text)/.test(req.url)) { res.statusCode = 404; return res.end(); }
  if (offFor(res, routeOn(req.url.startsWith('/food-text') ? 'food-text' : 'food-photo'))) return;
  // Too many photos waiting: say so straight away (the app waits and tries once more) rather than time out.
  if (pending >= MAX_QUEUE) { busy++; res.statusCode = 503; res.setHeader('Retry-After', '5'); return res.end('{"error":"busy"}'); }
  pending++;
  try { await handle(req, res); } finally { pending--; }
});
async function handle(req, res) {
  let body = '';
  // A 640 px photo is ~100 KB; anything over 1.5 MB is not a meal photo from the app.
  for await (const chunk of req) { body += chunk; if (body.length > 1.5e6) { res.statusCode = 413; return res.end('{"error":"too big"}'); } }
  const who = await caller(req);
  if (who === false) { res.statusCode = 401; return res.end('{"error":"sign in"}'); }
  const id = who || req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress;
  if (!allow(id) || (FOOD_ROUTE.provider === 'anthropic' && !dailyAllow(id))) { res.statusCode = 429; res.setHeader('Retry-After', '30'); return res.end('{"error":"busy","fallback":"search"}'); }
  const what = req.url.startsWith('/food-text') ? 'food-text' : 'food-photo'; let used = null;
  try {
    let q; try { q = JSON.parse(body); } catch { throw new Error('bad request'); }
    if (!q || typeof q !== 'object') throw new Error('bad request');
    let samples;
    if (req.url.startsWith('/food-text')) { if (typeof q.text !== 'string' || !q.text.trim()) throw new Error('bad request'); if (!(await mayCall(req, res, who, 'food-text'))) return; if (!(await mayUse(res, who, what, 'food-text'))) return; used = 'food-text'; samples = await understand(q, stillFor(req, who, 'food-text')); }
    else {
      // The second check of a photo this server already has: { job } instead of the photo again (tools/photo-jobs.mjs).
      // The id works once, for the account that sent the photo, for two minutes. Gone or not theirs: 410, and the app
      // sends the photo itself. Consent and age are checked again before the second call, not only before the first.
      const owner = who || (UNSIGNED_OK || isMock('food-photo') ? 'local:' + id : null);
      if (typeof q.job === 'string' && q.image == null) {
        if (!(await mayCall(req, res, who, 'food-photo'))) return;
        const kept = photoJobs.take(owner, q.job);
        if (!kept) { res.statusCode = 410; res.setHeader('content-type', 'application/json'); return res.end('{"error":"gone"}'); }
        q = { ...kept.q, image: kept.image, samples: 'refine' };
      }
      if (typeof q.image !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(q.image)) throw new Error('bad request');
      // The app sends 640 px; anything over MAX_SIDE isn't from the app and would only cost more tokens.
      const size = imageSize(Buffer.from(q.image.slice(q.image.indexOf(',') + 1, 200000), 'base64'));
      if (size && Math.max(size.w, size.h) > MAX_SIDE) throw new Error('bad request');
      if (!(await mayCall(req, res, who, 'food-photo'))) return;
      const kind = q.samples === 'refine' ? 'look' : 'photo'; if (!(await mayUse(res, who, what, kind))) return; used = kind;
      if (!['fast', 'refine'].includes(q.samples) && counts(who, what) && !(await LIMITER.take(who, 'look')).ok) q.samples = 'fast'; // no second looks left
      try {
        samples = await recognise(q, stillFor(req, who, 'food-photo'));
        // Unsure quick read: keep the photo in memory for the second check so the phone need not upload it again.
        if (samples && !Array.isArray(samples) && samples.refine && q.samples === 'fast') { const job = photoJobs.put(owner, { image: q.image, q: { hint: q.hint, plateCm: q.plateCm, usual: q.usual } }); if (job) samples = { ...samples, job }; }
      } finally { q.image = null; body = null; } // the photo is dropped here, never written to disk
    }
    res.setHeader('content-type', 'application/json');
    await sendIfStill(res, stillFor(req, who, req.url.startsWith('/food-text') ? 'food-text' : 'food-photo'), Array.isArray(samples) ? { samples } : samples); served++;
  } catch (e) {
    failed++; await giveBack(e, who, what, used);
    // Never echo internal or provider error text to the caller. fallback:"search" = offer manual search.
    const [code, j] = failure(e);
    res.statusCode = code; if (code === 503) res.setHeader('Retry-After', '10');
    res.end(JSON.stringify(j));
  }
}
if (import.meta.url === `file://${process.argv[1]}`)
  server.listen(PORT, () => console.log(PROVIDER ? `Food vision on :${PORT} using ${PROVIDER} ${MODEL}${FALLBACK ? ` (fallback ${FALLBACK})` : ''}, ${CONCURRENCY} at a time` : `Food AI is off: ${FOOD_ROUTE.why}. To turn it on, set FOOD_AI=claude and ANTHROPIC_API_KEY.`));

/* ---------- Who is asking, and how often ---------- */
const seen = new Map(); // token hash → { id, until }
/** The signed-in client's id, null when sign-in isn't required, or false when it's required and missing/invalid. */
async function caller(req) {
  if (!AUTH_URL || !AUTH_KEY) return null;
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return false;
  const k = crypto.createHash('sha256').update(token).digest('hex'), hit = seen.get(k);
  if (hit && hit.until > Date.now()) return hit.id;
  try {
    const r = await fetch(`${AUTH_URL}/auth/v1/user`, { headers: { apikey: AUTH_KEY, authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) return false;
    const id = (await r.json())?.id; if (!id) return false;
    seen.set(k, { id, until: Date.now() + 10 * 60e3 }); if (seen.size > 20000) seen.delete(seen.keys().next().value);
    return id;
  } catch { return false; }
}
// A sliding one-minute window per client (or address). Phones on the same mobile network share an address, so the
// per-address limit is 10x looser than the per-client one.
const hits = new Map();
export function allow(who, now = Date.now(), perMin = RATE) {
  const limit = /^[0-9a-f-]{36}$/.test(String(who)) ? perMin : perMin * 10;
  const list = (hits.get(who) || []).filter(t => t > now - 60e3);
  if (list.length >= limit) { hits.set(who, list); return false; }
  list.push(now); hits.set(who, list);
  if (hits.size > 50000) hits.delete(hits.keys().next().value);
  return true;
}

// Claude spends QK's credit: at most CLAUDE_DAILY_PER_USER calls per client (or address) per UTC day, photos and voice.
const DAILY = +process.env.CLAUDE_DAILY_PER_USER || 150, daily = new Map();
export function dailyAllow(who, now = Date.now(), cap = DAILY) {
  const day = Math.floor(now / 864e5), k = String(who), d = daily.get(k);
  if (!d || d.day !== day) { daily.set(k, { day, n: 1 }); if (daily.size > 50000) daily.delete(daily.keys().next().value); return true; }
  if (d.n >= cap) return false;
  d.n++; return true;
}
/** An error → [status, body]. Every failure tells the app to offer manual search; provider text is never echoed. */
export function failure(e) {
  if (e?.code === 'withdrawn') return [403, { error: 'no consent', fallback: 'search' }];
  if (e?.message === 'bad request' || e?.code === 'bad-image') return [400, { error: 'bad request' }];
  if (e?.code === 'timeout') return [504, { error: 'timeout', fallback: 'search' }];
  if (e?.code === 'refusal') return [422, { error: 'not read', fallback: 'search' }];
  if (e?.status === 429 || e?.status === 503 || e?.status === 529) return [503, { error: 'busy', fallback: 'search' }];
  console.error('food ai:', e?.message); return [502, { error: 'failed', fallback: 'search' }];
}
// The shortlist from the phone: only keys that resolve in the app's own food data are kept, with the names from here.
const CATALOGUE_TEXT = 'Catalogue (dish:<id>: name, serving unit):\n' + CATALOGUE.map(c => `${c.id}: ${c.name} (${c.serving})`).join('\n');
const DISH_KEYS = IDS.map(i => 'dish:' + i);
export function resolveShortlist(list) {
  const out = [], seen = new Set();
  for (const k of list.slice(0, 40)) {
    const [t, ...rest] = String(k).split(':'), id = rest.join(':');
    if (!['dish', 'indb', 'ing'].includes(t) || !id || seen.has(`${t}:${id}`)) continue;
    const hit = dbLookup({ t, id }); if (!hit) continue;
    seen.add(`${t}:${id}`); out.push({ key: `${t}:${id}`, name: String(hit.name).slice(0, 80) });
  }
  return out;
}
const vcache = new Map();
async function voiceParse(text, list) {
  const shortlist = resolveShortlist(list), allowed = new Set([...DISH_KEYS, ...shortlist.map(s => s.key)]);
  const key = `${CAT_VERSION}|${text.toLowerCase().trim()}|${shortlist.map(s => s.key).join(',')}`;
  if (vcache.has(key)) return vcache.get(key);
  const out = await claudeVoice.parseVoice({ text, shortlist, catalogueText: CATALOGUE_TEXT, allowed });
  vcache.set(key, out); if (vcache.size > 500) vcache.delete(vcache.keys().next().value);
  return out;
}

/* ---------- Menu board: read one item's calories ---------- */
/** { kcal: number|null, name } for the item on a photographed menu (null when the menu doesn't show calories). */
export async function readMenu(image, item = '') {
  const ask = menuPrompt(item), clean = a => cleanMenu(a, item);
  if (isMock('food-menu')) return clean({ name: item, kcal: 550 });
  return clean(await askImageJSON('food-menu', image, ask, 200));
}
/**
 * The whole menu off one photo: every item's name as printed, its price and any calories printed. No guessing: calories
 * only when printed; the app ties each name to a dish model itself, and QK approves before anyone else sees it.
 */
export async function readFullMenu(image) {
  const ask = 'This is a photo of a restaurant menu (printed, a board, or a delivery-app screenshot). List every food or drink item. Answer with JSON only: {"place": "the restaurant name if printed, else empty", "items": [{"name": "the item exactly as printed", "price": number or null, "kcal": number or null, "section": "the menu heading it is under, or empty"}]}. kcal only if calories are printed next to that item; never estimate. Skip add-ons, sauces and modifiers listed without their own price. At most 150 items.';
  const n = (v, lo, hi) => { const x = Math.round(+v); return v != null && Number.isFinite(x) && x >= lo && x <= hi ? x : null; };
  const clean = a => ({ place: String(a?.place || '').slice(0, 80), items: (Array.isArray(a?.items) ? a.items : []).slice(0, 150).map(i => ({ name: String(i?.name || '').replace(/\s+/g, ' ').trim().slice(0, 80), price: n(i?.price, 1, 999999), kcal: n(i?.kcal, 20, 5000), section: String(i?.section || '').slice(0, 40) })).filter(i => i.name) });
  if (isMock('food-menu')) return clean({ place: '', items: [{ name: 'Chicken Karahi (half)', price: 1450 }, { name: 'Daal Mash', price: 650 }, { name: 'Zinger Burger', price: 690, kcal: 620 }, { name: 'Roghni Naan', price: 90 }, { name: 'Mint Margarita', price: 450 }] });
  return clean(await askImageJSON('food-menu', image, ask, 4000));
}
/** One photo and one question, answered as JSON by whichever provider is set up. */
async function askImageJSON(feature, image, ask, maxTokens = 300) {
  const R = FR[feature]; if (!R.ok) throw Object.assign(new Error('off'), { status: 501 });
  meter.record({ feature, provider: R.provider, model: R.fast || R.model, calls: 1 });
  if (R.provider === 'gemini') {
    const { mime, data } = imageOf(image);
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(R.fast || R.model)}:generateContent`, {
      method: 'POST', signal: AbortSignal.timeout(20e3), headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: ask }, { inline_data: { mime_type: mime, data } }] }], generationConfig: { responseMimeType: 'application/json' } }),
    });
    if (!r.ok) throw await httpError('gemini', r);
    return JSON.parse((await r.json()).candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '{}');
  }
  if (R.provider === 'openai') {
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST', signal: AbortSignal.timeout(20e3), headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: R.model, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: [{ type: 'text', text: ask }, { type: 'image_url', image_url: { url: image } }] }] }),
    });
    if (!r.ok) throw await httpError('openai', r);
    return JSON.parse((await r.json()).choices[0].message.content);
  }
  if (R.provider !== 'anthropic') throw new Error(`no image adapter for ${R.provider}`);
  return claude.askImageText({ image, ask, maxTokens, model: R.model });
}

/* ---------- Nutrition label: the numbers on a pack, for a custom food (MacroFactor-style label scan) ---------- */
/** { name, per: '100g'|'serving', servingG, kcal, protein, carbs, fat, fibre, sugar, salt } read off a label photo. Never guessed. */
export async function readLabel(image) {
  const ask = 'This is a photo of a nutrition facts table on a food pack. Read the numbers exactly as printed. Prefer the "per 100 g" (or 100 ml) column; if there is none, use the per-serving column and give the serving size in grams. Calories in kcal (if only kJ is printed, divide by 4.184). Salt in grams (if only sodium in mg is printed, multiply by 2.5 and divide by 1000). Answer with JSON only: {"name": "product name if printed, else empty", "per": "100g" or "serving", "servingG": number or null, "kcal": number or null, "protein": number or null, "carbs": number or null, "fat": number or null, "fibre": number or null, "sugar": number or null, "salt": number or null}. Use null for anything not printed. Never estimate.';
  const n = (v, max) => { const x = +v; return Number.isFinite(x) && x >= 0 && x <= max ? Math.round(x * 10) / 10 : null; };
  const clean = a => ({ name: String(a?.name || '').slice(0, 60), per: a?.per === 'serving' ? 'serving' : '100g', servingG: n(a?.servingG, 2000), kcal: n(a?.kcal, 3000), protein: n(a?.protein, 300), carbs: n(a?.carbs, 300), fat: n(a?.fat, 300), fibre: n(a?.fibre, 100), sugar: n(a?.sugar, 300), salt: n(a?.salt, 100) });
  if (isMock('food-label')) return clean({ name: 'Mock biscuits', per: '100g', kcal: 480, protein: 6, carbs: 68, fat: 20, fibre: 2, sugar: 30, salt: 0.8 });
  return clean(await askImageJSON('food-label', image, ask, 300));
}

// For tools/eval-food-claude.mjs: the exact prompts and schema the server sends, so the comparison measures production.
export const evalHooks = { STATIC_PHOTO, PHOTO_CONTEXT, claudeSchema, CATALOGUE, CATALOGUE_TEXT, IDS, resolveShortlist };
