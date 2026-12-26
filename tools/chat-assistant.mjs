#!/usr/bin/env node
// Muhammad, QK's AI assistant: answers clients' chat messages straight away (see js/chatbot.js for the rules).
//
// Two ways it runs:
//   1. Instantly: the app calls POST /chat on the food server (tools/food-vision-server.mjs) right after the client
//      sends a message; the server checks the sign-in and calls answer(clientId) from this file.
//   2. As a safety net (a message sent while the server was down, or with no food server at all):
//        node tools/chat-assistant.mjs            answers anything waiting, once
//        node tools/chat-assistant.mjs --watch    keeps checking every 15 seconds
//
// Needs: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (server only: it reads profiles and writes Muhammad's replies), and an
// AI key: GEMINI_API_KEY (default, model CHAT_MODEL or gemini-3.1-flash-lite, falling back to gemini-3.8-flash when busy), OPENAI_API_KEY or ANTHROPIC_API_KEY.
// CHAT_AI=mock gives canned replies with no AI (for testing).
import { familiar } from '../js/assist-i18n.js';
import { handoverText, handoverBody, profileBrief, buildPrompt, readAnswer, shouldAnswer, DEFAULT_NAME, langOf, translatePrompt, isKnowledge, withSources, factsFor, asksWhy, preRoute, appFactsFor } from '../js/chatbot.js';
import crypto from 'node:crypto';
import { byId as programById } from '../js/programs.js';
import { guardReword, REWORD_SYSTEM } from '../js/summary-reword.js';
import { isAdult } from '../js/aigate.js';
import { doseGate, contextOf, chatGuard } from '../js/supplements.js';
/** 20 Dec 2026 (QK's final decision, pre-launch brief §4): the shared supplement-dose gate for a server-side profile row.
 *  The server rarely holds the phone's "no conditions, no medicines" answer, so for most people this is "unconfirmed":
 *  the model is told not to give an amount, and any amount it gives anyway is taken out before posting. */
export function suppGateFor(profile = {}) {
  try { return doseGate(contextOf({ profile: { ...profile, ageBand: profile.ageBand ?? profile.age_band, healthConfirmedNone: profile.healthConfirmedNone ?? profile.health_confirmed_none } })); }
  catch { return { why: 'unknown', block: false, sentence: 'The app shows no supplement doses right now.', action: null }; }
}
import { isCrisis, isDistress } from '../js/muhammad-safety.js';
import { accessDecision } from '../supabase/functions/_shared/ai-access.js'; // the one server rule for who may be sent to an outside AI (25 Dec 2026)
import { routeFor, meter, usageOf, makeClaims, runBounded } from './ai-policy.mjs'; // explicit provider routing, usage counts, job claims

const E = process.env;

/* ---------- The database (Supabase REST with the service key) ---------- */
export function supabase(url = E.SUPABASE_URL, key = E.SUPABASE_SERVICE_ROLE_KEY, f = globalThis.fetch) {
  const base = url?.replace(/\/$/, ''), H = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const call = async (path, opt = {}) => {
    const r = await f(base + path, { ...opt, headers: { ...H, ...(opt.headers || {}) }, signal: AbortSignal.timeout(10e3) });
    if (!r.ok) throw new Error(`supabase ${r.status} ${path.split('?')[0]}`);
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  return {
    ok: !!(base && key),
    history: id => call(`/rest/v1/chats?client_id=eq.${id}&order=created_at.desc&limit=30&select=id,sender,body,created_at,flagged`).then(r => (r || []).reverse()),
    profile: id => call(`/rest/v1/profiles?id=eq.${id}&select=*`).then(r => r?.[0] || null),
    coach: id => id ? call(`/rest/v1/profiles?id=eq.${id}&select=id,name,assistant`).then(r => r?.[0] || null) : null,
    paused: id => call(`/rest/v1/assistant_off?client_id=eq.${id}&select=client_id`).then(r => !!r?.length),
    // 25 Dec 2026 (Brief 01 2A): there is no examples() here any more. It read the coach's replies to ALL his clients
    // and gave them to the model as "style examples", so one client's details could reach another client's answer.
    // The tone now comes from fixed made-up lines (js/chatbot.js STYLE_EXAMPLES). tests/brief01-chat-isolation.test.mjs.
    // One answer per waiting message across every server instance: a row in chat_claims keyed by the message id
    // (supabase/migrations/20261225_chat_claims.sql, not yet run). true = this caller holds it. An expired, unfinished
    // claim can be taken over. If the table is not there yet the server says so once and uses its in-memory claims.
    claim: async (key, owner, ttlMs = 60e3) => {
      const now = new Date(), until = new Date(now.getTime() + ttlMs).toISOString();
      const ins = await call('/rest/v1/chat_claims', { method: 'POST', body: JSON.stringify({ message_id: String(key), owner, expires_at: until }), headers: { Prefer: 'resolution=ignore-duplicates,return=representation' } });
      if (ins?.length) return true;
      const took = await call(`/rest/v1/chat_claims?message_id=eq.${encodeURIComponent(key)}&done_at=is.null&expires_at=lt.${encodeURIComponent(now.toISOString())}`, { method: 'PATCH', body: JSON.stringify({ owner, expires_at: until }), headers: { Prefer: 'return=representation' } });
      return !!took?.length;
    },
    // Hand a lease back at once (the conversation lease): expired now, so the next server can take it over.
    claimRelease: (key, owner) => call(`/rest/v1/chat_claims?message_id=eq.${encodeURIComponent(key)}&owner=eq.${encodeURIComponent(owner)}&done_at=is.null`, { method: 'PATCH', body: JSON.stringify({ expires_at: new Date(0).toISOString() }), headers: { Prefer: 'return=minimal' } }),
    claimDone: key => call(`/rest/v1/chat_claims?message_id=eq.${encodeURIComponent(key)}`, { method: 'PATCH', body: JSON.stringify({ done_at: new Date().toISOString() }), headers: { Prefer: 'return=minimal' } }),
    post: row => call('/rest/v1/chats', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } }),
    flag: (ids, reason) => call(`/rest/v1/chats?id=in.(${ids.join(',')})`, { method: 'PATCH', body: JSON.stringify({ flagged: reason }), headers: { Prefer: 'return=minimal' } }),
    waiting: sinceIso => call(`/rest/v1/chats?created_at=gte.${encodeURIComponent(sinceIso)}&order=created_at.desc&limit=2000&select=client_id,sender,created_at`),
  };
}

/* ---------- The model (text in, JSON text out) ---------- */
// 25 Dec 2026 (Brief 01 section 6): the provider is the one NAMED for chat (CHAT_AI=gemini|openai|anthropic|mock) or the
// approved default, Gemini. A key for another company that happens to be set is never picked up (tools/ai-policy.mjs).
// CHAT_AI=mock (or FOOD_AI=mock, as before) gives canned replies with no network.
export const CHAT_ROUTE = routeFor('chat', E.CHAT_AI ? E : E.FOOD_AI === 'mock' ? { ...E, CHAT_AI: 'mock' } : E);
const PROVIDER = CHAT_ROUTE.provider;
const MODEL = CHAT_ROUTE.model === 'gpt-4o' && E.OPENAI_MODEL && !E.CHAT_MODEL ? E.OPENAI_MODEL : CHAT_ROUTE.model;
const CHAT_TIMEOUT = CHAT_ROUTE.timeoutMs || 12e3; // a slow model gives way to the fallback
// A harder question (a knowledge question that needs sources) may use a stronger model of the SAME provider, when one is
// named. One request either way: a message is never sent through two models. Unset = the same model for everything.
const COMPLEX_MODEL = E.CHAT_COMPLEX_MODEL || '';
// The whole answer, model included, must finish inside this or the person gets the honest human fallback [J]: 20 s is
// the chat timeout (12 s) plus one same-provider retry, and still inside the app's own 45 s "no reply yet" note.
const CHAT_DEADLINE = +E.CHAT_DEADLINE_MS || 20e3;
const FALLBACK = E.CHAT_FALLBACK_MODEL ?? (PROVIDER === 'gemini' || /googleapis/.test(E.OPENAI_BASE_URL || '') ? (MODEL === 'gemini-3.8-flash' ? 'gemini-3.1-flash-lite' : 'gemini-3.8-flash') : '');
// Live research lookup for knowledge questions (supplements, trends, "what does the research say"): Gemini's Google
// Search grounding or Claude's web search. CHAT_SEARCH=off turns it off (answers then come from the model's own
// knowledge and say so). OpenAI's chat endpoint has no search here, so it also answers without.
// Google's Gemini API terms bar users under 18 (owner decision, 9 Dec 2026): with Gemini, a client whose profile age is
// under 18 or missing is never sent to the model; QK answers them himself.
export const usesGemini = () => PROVIDER === 'gemini' || /googleapis/.test(E.OPENAI_BASE_URL || '');
export const canSearch = () => E.CHAT_SEARCH !== 'off' && (PROVIDER === 'gemini' || PROVIDER === 'anthropic' || PROVIDER === 'mock');
const SEARCH_TIMEOUT = +E.CHAT_SEARCH_TIMEOUT_MS || 40e3, SEARCH_MAX = +E.CHAT_SEARCH_MAX || 3;
/** Ask the model; when it's busy (429/5xx), wait a moment and try again, then try the lighter fallback model.
 *  With { search: true } it returns { text, sources: [{ title, url }] } (sources come from the search tool, not the model). */
export async function think(prompt, opts = {}) {
  const first = opts.complex && COMPLEX_MODEL ? COMPLEX_MODEL : MODEL, tries = [first, FALLBACK].filter(Boolean), t0 = Date.now();
  for (let i = 0; i < tries.length; i++) {
    try { const out = await thinkOnce(prompt, tries[i], opts); meter.record({ feature: opts.feature || 'chat', provider: PROVIDER, model: tries[i], calls: 1, retries: i, totalMs: Date.now() - t0, ...(lastUsage || {}) }); lastUsage = null; return out; }
    catch (e) { meter.record({ feature: opts.feature || 'chat', provider: PROVIDER, model: tries[i], calls: 1, failed: 1 }); if (!(/ (429|5\d\d)$/.test(e.message) || e.name === 'TimeoutError') || i === tries.length - 1) throw e; }
  }
}
let lastUsage = null; // token counts of the call just made (numbers only), read by think() for the usage meter
const noteUsage = j => { try { lastUsage = usageOf(PROVIDER, j); } catch { lastUsage = null; } return j; };
/** Gemini search grounding → [{ title, url }]. */
export const geminiSources = j => (j?.candidates?.[0]?.groundingMetadata?.groundingChunks || []).map(c => c.web && { title: c.web.title, url: c.web.uri }).filter(Boolean);
/** Claude web search → [{ title, url }]: the pages it cited first, then the other results. */
export function claudeSources(content = []) {
  const cited = content.flatMap(c => (c.type === 'text' ? c.citations || [] : [])).filter(c => c.url).map(c => ({ title: c.title, url: c.url }));
  const found = content.filter(c => c.type === 'web_search_tool_result' && Array.isArray(c.content)).flatMap(c => c.content).filter(r => r.type === 'web_search_result' && r.url).map(r => ({ title: r.title, url: r.url }));
  return [...cited, ...found];
}
async function thinkOnce({ system, user }, MODEL, { search = false } = {}) {
  if (PROVIDER === 'mock' && search) return { text: JSON.stringify({ reply: 'Creatine monohydrate has strong evidence for strength and muscle with training. The research used 3 to 5 g a day, any time. It can add a little water weight. Not for anyone with kidney disease unless their doctor agrees.', handover: false }), sources: [{ title: 'ISSN position stand: creatine', url: 'https://example.org/creatine' }] };
  if (search && PROVIDER === 'gemini') {
    // Search grounding cannot be combined with JSON mode, so the JSON is asked for in the prompt and read from the text.
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: 'POST', signal: AbortSignal.timeout(SEARCH_TIMEOUT), headers: { 'content-type': 'application/json', 'x-goog-api-key': E.GEMINI_API_KEY },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], tools: [{ google_search: {} }], generationConfig: { temperature: 0.3, maxOutputTokens: 1200 } }),
    });
    if (!r.ok) throw new Error(`gemini ${r.status}`);
    const j = await r.json();
    return { text: j.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '', sources: geminiSources(j) };
  }
  if (search && PROVIDER === 'anthropic') {
    // Server-side web search: Claude runs the searches itself and cites the pages. A long turn can pause; resume it.
    const messages = [{ role: 'user', content: user }]; let content = [];
    for (let turn = 0; turn < 3; turn++) {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', signal: AbortSignal.timeout(SEARCH_TIMEOUT), headers: { 'content-type': 'application/json', 'x-api-key': E.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: MODEL, system, max_tokens: 4000, messages, tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: SEARCH_MAX }] }),
      });
      if (!r.ok) throw new Error(`anthropic ${r.status}`);
      const j = await r.json(); content = [...content, ...(j.content || [])];
      if (j.stop_reason === 'refusal') return { text: '', sources: [] };
      if (j.stop_reason !== 'pause_turn') break;
      messages.push({ role: 'assistant', content: j.content });
    }
    return { text: content.map(c => (c.type === 'text' ? c.text : '')).join(''), sources: claudeSources(content) };
  }
  if (PROVIDER === 'mock') return JSON.stringify({ reply: /protein/i.test(user) ? 'Add 2 eggs at breakfast and a katori of daal at lunch. Easy 25 g more protein.' : 'Got it. Keep logging every meal this week and we\'ll see the full picture at your check-in.', handover: false });
  if (PROVIDER === 'gemini') {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: 'POST', signal: AbortSignal.timeout(CHAT_TIMEOUT), headers: { 'content-type': 'application/json', 'x-goog-api-key': E.GEMINI_API_KEY },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.6, maxOutputTokens: 400, ...(/^gemini-[3-9]/.test(MODEL) ? { thinkingConfig: { thinkingLevel: 'minimal' } } : {}) } }),
    });
    if (!r.ok) throw new Error(`gemini ${r.status}`);
    return noteUsage(await r.json()).candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
  }
  if (PROVIDER === 'openai') {
    const r = await fetch(`${E.OPENAI_BASE_URL || 'https://api.openai.com/v1'}/chat/completions`, {
      method: 'POST', signal: AbortSignal.timeout(CHAT_TIMEOUT), headers: { 'content-type': 'application/json', authorization: `Bearer ${E.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: MODEL, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], response_format: { type: 'json_object' }, temperature: 0.6, max_tokens: 400, ...(/googleapis/.test(E.OPENAI_BASE_URL || '') ? { reasoning_effort: 'none' } : {}) }),
    });
    if (!r.ok) throw new Error(`openai ${r.status}`);
    return noteUsage(await r.json()).choices?.[0]?.message?.content || '';
  }
  if (PROVIDER === 'anthropic') {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: AbortSignal.timeout(CHAT_TIMEOUT), headers: { 'content-type': 'application/json', 'x-api-key': E.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, system, max_tokens: 2000 /* room for the model's own thinking before the short reply */, messages: [{ role: 'user', content: user }] }),
    });
    if (!r.ok) throw new Error(`anthropic ${r.status}`);
    const j = noteUsage(await r.json()); if (j.stop_reason === 'refusal') return '';
    return j.content?.map(c => (c.type === 'text' ? c.text : '')).join('') || '';
  }
  throw new Error('no AI key');
}

/* ---------- Muhammad's voice ---------- */
// Replies read aloud in any language. Gemini's speech model (a calm male voice, VOICE_NAME) or OpenAI's; returns a WAV.
// Same text → same audio, so a reply played twice costs once.
const TTS_MODEL = E.CHAT_TTS_MODEL || 'gemini-2.5-flash-preview-tts', VOICE = E.VOICE_NAME || 'Charon';
const voiceCache = new Map();
/** 16-bit mono PCM → WAV. */
export function wav(pcm, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
// QK's own cloned voice (product owner, 2026-11-28): ElevenLabs, when ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID are set.
// Clone it once in ElevenLabs (Voices → Add voice → Instant clone, ~1 minute of QK speaking; only QK may clone QK's voice),
// then put the voice id here. It's used before the other voices. Replies still say they come from QK's assistant.
const CLONED = () => !!(E.ELEVENLABS_API_KEY && E.ELEVENLABS_VOICE_ID);
export const voiceOn = () => !!(PROVIDER === 'mock' || CLONED() || E.GEMINI_API_KEY || (E.OPENAI_API_KEY && !/googleapis/.test(E.OPENAI_BASE_URL || '')));
export async function speak(text, f = globalThis.fetch) {
  text = String(text || '').slice(0, 700).trim(); if (!text) throw new Error('bad request');
  const key = crypto.createHash('sha1').update((CLONED() ? 'el:' + E.ELEVENLABS_VOICE_ID : VOICE) + '|' + text).digest('hex');
  if (voiceCache.has(key)) return voiceCache.get(key);
  let audio;
  if (PROVIDER === 'mock' && !CLONED()) audio = wav(Buffer.alloc(4800)); // 0.1 s of silence
  else if (CLONED()) {
    // Raw 24 kHz PCM back, wrapped as WAV like the other voices. eleven_multilingual_v2 speaks English, Hindi and
    // Arabic-script languages; check Urdu sounds right with QK's voice before switching it on for everyone.
    const r = await f(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(E.ELEVENLABS_VOICE_ID)}?output_format=pcm_24000`, {
      method: 'POST', signal: AbortSignal.timeout(20e3), headers: { 'content-type': 'application/json', 'xi-api-key': E.ELEVENLABS_API_KEY },
      body: JSON.stringify({ text, model_id: E.ELEVENLABS_MODEL || 'eleven_multilingual_v2', voice_settings: { stability: 0.5, similarity_boost: 0.8 } }),
    });
    if (!r.ok) throw new Error(`elevenlabs tts ${r.status}`);
    audio = wav(Buffer.from(await r.arrayBuffer()), 24000);
  }
  else if (E.GEMINI_API_KEY) {
    const r = await f(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(TTS_MODEL)}:generateContent`, {
      method: 'POST', signal: AbortSignal.timeout(20e3), headers: { 'content-type': 'application/json', 'x-goog-api-key': E.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: `Say warmly, like a friendly coach on a voice note: ${text}` }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } } }),
    });
    if (!r.ok) throw new Error(`gemini tts ${r.status}`);
    const part = (await r.json()).candidates?.[0]?.content?.parts?.find(p => p.inlineData || p.inline_data);
    const d = part?.inlineData || part?.inline_data; if (!d?.data) throw new Error('no audio');
    const rate = +(String(d.mimeType || d.mime_type).match(/rate=(\d+)/)?.[1] || 24000);
    audio = wav(Buffer.from(d.data, 'base64'), rate);
  } else if (E.OPENAI_API_KEY) {
    const r = await f(`${E.OPENAI_BASE_URL || 'https://api.openai.com/v1'}/audio/speech`, {
      method: 'POST', signal: AbortSignal.timeout(20e3), headers: { 'content-type': 'application/json', authorization: `Bearer ${E.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: E.OPENAI_TTS_MODEL || 'gpt-4o-mini-tts', voice: E.VOICE_NAME || 'onyx', input: text, response_format: 'wav' }),
    });
    if (!r.ok) throw new Error(`openai tts ${r.status}`);
    audio = Buffer.from(await r.arrayBuffer());
  } else throw new Error('no voice key');
  meter.record({ feature: 'chat-voice', provider: CLONED() ? 'elevenlabs' : PROVIDER === 'mock' ? 'mock' : E.GEMINI_API_KEY ? 'gemini' : 'openai', model: CLONED() ? 'cloned' : TTS_MODEL, calls: 1, ttsChars: text.length });
  voiceCache.set(key, audio); if (voiceCache.size > 500) voiceCache.delete(voiceCache.keys().next().value);
  return audio;
}

/* ---------- Coach dashboard: reword a weekly summary (optional, QK turns it on) ---------- */
/**
 * Reword the deterministic weekly-summary lines. The same guard as the dashboard runs here first, so a reply that
 * drops a line or changes a number never leaves the server. Returns { lines }; throws when the reply fails the guard.
 * CHAT_AI=mock echoes the lines unchanged.
 */
export async function rewordSummary(lines, { ai = think } = {}) {
  const src = (Array.isArray(lines) ? lines : []).slice(0, 20).map(l => String(l).slice(0, 300));
  if (!src.length) throw new Error('bad request');
  if (PROVIDER === 'mock' && ai === think) return { lines: src };
  const text = await ai({ system: REWORD_SYSTEM, user: JSON.stringify({ lines: src }) });
  let reply = null;
  try { reply = JSON.parse(String(text?.text ?? text).replace(/^\s*```(?:json)?|```\s*$/g, '').trim()); } catch { throw new Error('reply was not JSON'); }
  const g = guardReword(src, reply);
  if (!g.ok) throw new Error('reword rejected: ' + g.reason);
  return { lines: g.lines };
}

/* ---------- Answer one client ---------- */
const busy = new Set(); // one answer per client at a time (a client often sends two messages quickly)
/**
 * Answer what the client is waiting for, if Muhammad should. Returns { posted, kind: 'reply'|'handover'|null, why }.
 * deps lets the tests swap the database and the model.
 */
/** May this client's text go to a voice provider? Adults only, the same rule as the model (13 Dec 2026 review, mind.md
 *  M03: /chat-voice had no server-side age check). Unknown age or no profile → no. */
export async function voiceAllowed(clientId, { db = supabase(), now = Date.now() } = {}) {
  // 25 Dec 2026 (Brief 01 2B): the reply text goes to a voice company, so the same recorded yes as AI replies is needed.
  try { return accessDecision(await db.profile(clientId), 'chat-voice', { now }).ok; } catch { return false; }
}
/* ---------- what may go to the AI company (14 Dec 2026 5/5 work, mind and support) ----------
   Apple App Review guideline 5.1.2(i): personal data may be shared with a third-party AI only after the app says so
   plainly and the person agrees. The model here runs at an outside company (Gemini, OpenAI or Anthropic), so:
   - consentRequired(): CHAT_AI_CONSENT=required makes the server refuse to call the model for a client whose profile
     has no recorded yes (profiles.ai_chat_ok = true). It is NOT the default yet, because the app has no screen that
     asks (js/app.js, not built): switching it on first would silence Muhammad for everyone. See
     docs/research/mind-support-audit-2026-12-14.md, "Online AI path".
   - forModel(): what the model is given is cut down whatever the consent: no "rough days" count (mood), nothing about
     the cycle (profileBrief never reads it), and any earlier message that was a crisis or distress message is replaced
     by a placeholder, so a disclosure of self-harm is never sent to an AI company. */
// 25 Dec 2026 (Brief 01 2B): a recorded yes is ALWAYS needed now, whether or not CHAT_AI_CONSENT is set. The app has had
// its consent screen since 14 Dec (js/chatui.js aiChatOk) and the column defaults to false, so the old reason for an
// off-by-default switch is gone. There is deliberately no setting that turns the check off.
export const consentRequired = () => true;
export const aiConsented = p => p?.ai_chat_ok === true;
// A recorded no (profiles.ai_chat_ok = false) is honoured whatever CHAT_AI_CONSENT says: the app asks now
// (js/chatui.js aiChatOk), so a message waiting on the server after she said no is never given to the model
// (23 Dec 2026, acceptance journey 12). Only "never asked" (null) still depends on the setting.
export const aiRefused = p => p?.ai_chat_ok === false;
export const PRIVATE_LINE = '[a private message, not shared with the AI]';
export function forModel(profile, history) {
  const p = { ...profile }; if (p.care && typeof p.care === 'object') { p.care = { ...p.care }; delete p.care.rough; }
  for (const k of ['cycle', 'cycle_log', 'mood', 'moods', 'journal', 'mind', 'email', 'phone']) delete p[k];
  const h = (history || []).map(m => (m.sender === 'client' && (isCrisis(m.body) || isDistress(m.body))) || /^(Feeling unsafe|May be struggling)$/.test(m.flagged || '') ? { ...m, body: PRIVATE_LINE } : m);
  return { profile: p, history: h };
}

/** A last look at what the model wrote, before it is posted (our judgement; a net, not a guarantee: the prompt rules
 *  and the pre-routing come first). Returns a reason to hand over to the coach instead, or null. */
export function replyGuard(reply) {
  const r = String(reply || '');
  if (/<\/?[a-z][^>]*>|```/i.test(r)) return 'AI reply was not plain text';
  if (/\byou (?:have|probably have|likely have|might have|may have|are suffering from) (?:pcos|pmos|diabetes|depression|an anxiety disorder|a thyroid|hypothyroid\w*|anaemia|anemia|adhd|an eating disorder|bipolar)\b/i.test(r)) return 'AI reply sounded like a diagnosis';
  if (/\b\d+\s?mg\b[^.]{0,25}\biron\b|\biron\b[^.]{0,40}\b\d+\s?mg\b/i.test(r)) return 'AI reply gave an iron dose';
  if (/\b(?:tren\w*|anavar|dianabol|clenbuterol|sarms?)\b[^.]{0,60}\b\d+\s?(?:mg|mcg|ml)\b/i.test(r)) return 'AI reply dosed a banned drug';
  return null;
}

// In-memory claims are kept per database handle, so two servers' claims (and two tests' fake databases) never mix.
const claimSets = new WeakMap(); let claimWarned = false;
const claimsOf = db => { let c = claimSets.get(db); if (!c) { c = makeClaims(); claimSets.set(db, c); } return c; };
/** One holder per waiting message: the database claim when the table is there, the in-memory one otherwise (and always, as a first check). */
async function claimFor(db, key, owner, ttlMs) {
  const localClaims = claimsOf(db);
  if (!localClaims.claim(key, owner, ttlMs)) return false;
  if (typeof db.claim !== 'function') return true;
  try { const ok = await db.claim(key, owner, ttlMs); if (!ok) localClaims.release(key); return ok; }
  catch (e) { if (!claimWarned) { claimWarned = true; console.warn('chat_claims not available (' + e.message + '): using in-memory claims on this instance only'); } return true; }
}
const OWNER = `${process.pid}-${crypto.randomBytes(4).toString('hex')}`;
/** Reject after ms, and tell the caller's AbortSignal users to stop. */
const within = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej(Object.assign(new Error('deadline'), { name: 'TimeoutError', deadline: true })), ms); Promise.resolve(p).then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });
// 25 Dec 2026 (Brief 01 section 5, found by tests/brief01-chat-load.test.mjs): the claim on a MESSAGE did not stop two
// servers thinking about the same CONVERSATION when the person wrote again mid-answer (a new message id, so a new
// claim). Both paid for a model call and one was thrown away. Now one server holds a short lease on the conversation
// while it answers; if the person writes again meanwhile it waits for them to stop, then answers everything together.
export const SETTLE_MS = Math.max(0, +E.CHAT_SETTLE_MS || 800);        // [J] quiet time after the newest message before a re-answer; only used when the conversation moved on mid-answer, never on a first answer
export const SETTLE_CAP_MS = Math.max(SETTLE_MS, +E.CHAT_SETTLE_CAP_MS || 4000); // [J] longest wait for someone who keeps typing
export const MOVED_RETRIES = 2;                                        // [J] re-answers in one call before the recovery worker takes over
async function settle(db, clientId, clock) {
  const t0 = clock();
  for (;;) {
    const h = await db.history(clientId).catch(() => []), last = h[h.length - 1], age = last ? clock() - Date.parse(last.created_at) : Infinity;
    if (!(age < SETTLE_MS) || clock() - t0 >= SETTLE_CAP_MS) return;
    await new Promise(r => setTimeout(r, Math.max(20, Math.min(SETTLE_MS - age + 20, 500))));
  }
}
export async function answer(clientId, opts = {}) {
  const { db = supabase(), deadlineMs = CHAT_DEADLINE, clock = () => Date.now() } = opts;
  if (!/^[\w-]{1,64}$/.test(String(clientId))) return { posted: false, why: 'bad id' }; // goes into a query: letters, digits, - and _ only
  if (busy.has(clientId)) return { posted: false, why: 'already answering' };
  busy.add(clientId);
  // The lease outlives the slowest answer (a searched one, re-answered) and is handed back the moment this call ends.
  // A database without claimRelease keeps the lease on this instance only, so a finished call can never block the next.
  const lease = `conv:${clientId}`, shared = typeof db.claim === 'function' && typeof db.claimRelease === 'function';
  let held = false;
  try {
    held = shared ? await claimFor(db, lease, OWNER, (MOVED_RETRIES + 1) * (Math.max(deadlineMs, SEARCH_TIMEOUT + 2e3) + SETTLE_CAP_MS) + 15e3) : claimsOf(db).claim(lease, OWNER, 10 * 60e3);
    if (!held) return { posted: false, why: 'claimed elsewhere' };
    for (let tries = 0; ; tries++) {
      const r = await answerOnce(clientId, { ...opts, db });
      if (r.why !== 'conversation moved on' || tries >= MOVED_RETRIES) return r;
      await settle(db, clientId, clock);
    }
  } finally {
    busy.delete(clientId);
    if (held) { claimsOf(db).release(lease); if (shared) db.claimRelease(lease, OWNER).catch(() => {}); }
  }
}
async function answerOnce(clientId, { db, ai = think, now = Date.now(), searchOn = canSearch(), gemini = usesGemini(), deadlineMs = CHAT_DEADLINE, clock = () => Date.now() } = {}) {
  const t0 = clock(), localClaims = claimsOf(db); let claimKey = null, finished = false;
  try {
    // The three reads do not depend on each other: asked together (25 Dec 2026; they ran one after another).
    const [history, profile, paused] = await Promise.all([db.history(clientId), db.profile(clientId), db.paused(clientId)]);
    if (!profile) return { posted: false, why: 'no profile' };
    if (String(profile.id ?? clientId) !== String(clientId)) return { posted: false, why: 'profile is not this client' };
    const coach = await db.coach(profile.coach_id); if (!coach) return { posted: false, why: 'no coach' };
    const cfg = coach.assistant || {}, name = String(cfg.name || DEFAULT_NAME).slice(0, 30), coachName = String(coach.name || 'QK').split(' ')[0] || 'QK';
    const go = shouldAnswer(history.filter(m => m.client_id == null || String(m.client_id) === String(clientId)), { now, on: cfg.on !== false, paused });
    if (!go.answer) return { posted: false, why: go.why };
    // One answer per waiting message, whoever gets there first: the immediate call, the recovery sweep, or another server.
    claimKey = `${clientId}:${go.pending[go.pending.length - 1].id}`;
    if (!(await claimFor(db, claimKey, OWNER, deadlineMs + 15e3))) { claimKey = null; return { posted: false, why: 'claimed elsewhere' }; }
    const text = go.pending.map(m => m.body).join('\n');
    // 1. The rules first: some messages are QK's alone, whatever the model would say; some get a fixed safety answer
    //    (steroids, iron, megadoses, "do I have PCOS?", under-18 cutting…) that QK may also see (js/muhammad-safety.js).
    const pre = preRoute(text, { age: profile.age, coachName, country: profile.help?.country || profile.country }); // same country as the phone (13 Dec 2026 review)
    let reason = pre.reason || null, reply = pre.reply || null;
    const flagWhy = pre.reply ? pre.flag : null;
    // Under 18 or age unknown: no model at all, whichever provider is set up (not even to translate the handover).
    // The owner's policy is adults only for any AI provider, not only Gemini (13 Dec 2026 review, mind.md M03): the
    // provider flag no longer opens a path for minors. `gemini` is kept in the signature for callers and tests.
    // 25 Dec 2026 (Brief 01 2B): one server rule decides (supabase/functions/_shared/ai-access.js): known adult AND a
    // recorded yes. Missing age, never asked, refused and withdrawn all mean no model; QK replies himself.
    const gate = accessDecision(profile, 'chat', { now });
    const noAI = gate.why === 'age' || !isAdult({ age: profile.age, ageBand: profile.ageBand ?? profile.age_band }, now);
    if (!reason && !reply && noAI) reason = 'Under 18 or age not set: QK replies himself';
    const noConsent = !gate.ok && !noAI;
    if (!reason && !reply && noConsent) reason = 'Has not agreed to AI replies: QK replies himself';
    // No provider routed for chat (tools/ai-policy.mjs): the honest human fallback, never another company's key.
    if (!reason && !reply && ai === think && !PROVIDER) reason = 'AI replies are not set up: QK replies himself';
    // 2. Otherwise ask the model, which can also hand over. It gets the parts of the app this message is about.
    let usedModel = false;
    if (!reason && !reply) {
      // A knowledge question (supplements, trends, research) gets the evidence rules, and a live search when the AI can.
      // "Why?" questions about the app's own rules get those rules and their sources as grounding (js/knowledge.js).
      const facts = factsFor(text), research = isKnowledge(text) || (asksWhy(text) && !!facts), search = research && searchOn;
      const safe = forModel(profile, history);
      const prompt = buildPrompt({ assistantName: name, coachName, style: cfg.style, brief: profileBrief(safe.profile, { programName: id => programById(id)?.name }), history: safe.history, research, search, facts, familiar: familiar({ age: profile?.age, sex: profile?.sex }), appKnowledge: appFactsFor(text), minor: !isAdult({ age: profile.age }, now), suppGate: suppGateFor(profile) });
      usedModel = true;
      // One request, with an overall limit. Nothing the model writes is shown until it has been read and checked below:
      // no partial text is ever streamed to the phone.
      let out = null;
      try { out = await within(ai(prompt, { search, complex: research, feature: 'chat' }), search ? Math.max(deadlineMs, SEARCH_TIMEOUT + 2e3) : deadlineMs); }
      catch (e) { if (!e?.deadline && e?.name !== 'TimeoutError' && !/ (429|5\d\d)$/.test(String(e?.message))) throw e; reason = 'The AI did not answer in time: QK replies himself'; }
      if (!reason) {
        const a = readAnswer(typeof out === 'string' ? out : out?.text, { research });
        if (!a) { localClaims.release(claimKey); claimKey = null; return { posted: false, why: 'no usable answer' }; }
        const bad = a.handover ? null : replyGuard(a.reply);
        if (a.handover) reason = a.reason || 'Asked for QK'; else if (bad) reason = bad; else reply = withSources(a.reply, typeof out === 'string' ? [] : out?.sources);
      }
    }
    // The client may have written again, QK may have replied or paused Muhammad, or the person may have withdrawn
    // their yes while we were thinking: everything is read again before anything is posted (25 Dec 2026).
    const [latest, profileNow, pausedNow] = await Promise.all([db.history(clientId), usedModel ? db.profile(clientId) : profile, db.paused(clientId)]);
    const lastNow = latest[latest.length - 1];
    if (!lastNow || lastNow.sender !== 'client' || lastNow.id !== go.pending[go.pending.length - 1].id) { localClaims.release(claimKey); claimKey = null; return { posted: false, why: 'conversation moved on' }; }
    if (pausedNow && !paused) { localClaims.release(claimKey); claimKey = null; return { posted: false, why: 'paused while answering' }; }
    if (usedModel && reply && !accessDecision(profileNow, 'chat', { now }).ok) { reply = null; reason = 'Withdrew AI replies while this was being written: QK replies himself'; } // the model's words are dropped, not posted
    if (reason) {
      await db.flag(go.pending.map(m => m.id), reason);
      let body = handoverBody(text, reason, coachName, { country: profile.help?.country || profile.country });
      // A language we have no fixed words for (Pashto, Hindi, Punjabi…): the model translates; English if it can't.
      if (langOf(text) === 'other' && !noAI && !noConsent && accessDecision(profileNow, 'chat-translate', { now }).ok && (ai !== think || PROVIDER)) body = readAnswer(await within(ai(translatePrompt(body, text), { feature: 'chat-translate' }), deadlineMs).catch(() => null))?.reply || body;
      await db.post({ client_id: clientId, coach_id: coach.id, sender: 'assistant', body });
      finished = true; meter.record({ feature: 'chat-answer', provider: 'local', localAnswers: usedModel ? 0 : 1, totalMs: clock() - t0 });
      return { posted: true, kind: 'handover', why: reason, body };
    }
    if (flagWhy) await db.flag(go.pending.map(m => m.id), flagWhy); // a fixed safety answer QK should also see
    reply = chatGuard(reply, suppGateFor(profile)).body; // no dose in a posted reply while eligibility is incomplete (20 Dec 2026)
    await db.post({ client_id: clientId, coach_id: coach.id, sender: 'assistant', body: reply });
    finished = true; meter.record({ feature: 'chat-answer', provider: 'local', localAnswers: usedModel ? 0 : 1, totalMs: clock() - t0 });
    return { posted: true, kind: pre.reply ? 'safety' : 'reply', body: reply };
  } catch (e) { if (claimKey) { localClaims.release(claimKey); claimKey = null; } throw e; } // a failed try frees the message for the recovery worker
  finally {
    if (claimKey && finished) { localClaims.done(claimKey); if (typeof db.claimDone === 'function') db.claimDone(claimKey).catch(() => {}); }
  }
}

/** Answer every conversation whose latest message is the client's (last 6 hours). */
// 25 Dec 2026 (Brief 01 section 5): the sweep is the RECOVERY path (the app asks POST /chat the moment a message is
// sent). It used to answer clients one after another, so twelve people waiting on a 100 ms model took 1.2 s and one slow
// answer held everyone behind it. Now up to SWEEP_LIMIT conversations are answered at once [J: 6, well under a provider's
// per-minute limits for one coach's clients]; one conversation is never answered twice at the same time (the claim and
// the per-client lock), the longest-waiting person goes first, and a failure in one never stops the others.
export const SWEEP_LIMIT = Math.max(1, Math.min(32, +E.CHAT_SWEEP_CONCURRENCY || 6));
export async function sweep({ db = supabase(), ai = think, now = Date.now(), limit = SWEEP_LIMIT, sequential = false } = {}) {
  const rows = await db.waiting(new Date(now - 6 * 3600e3).toISOString()) || [];
  const latest = new Map(); for (const r of rows) if (!latest.has(r.client_id)) latest.set(r.client_id, r); // newest first
  const due = [...latest].filter(([, r]) => r.sender === 'client').sort((a, b) => String(a[1].created_at).localeCompare(String(b[1].created_at))).map(([id]) => id); // waited longest first
  const one = id => answer(id, { db, ai, now }).then(r => ({ id, ...r }), e => ({ id, posted: false, why: e.message }));
  if (sequential) { const out = []; for (const id of due) out.push(await one(id)); return out; } // the old behaviour, kept for the before/after timing test
  return runBounded(due, one, { limit, keyOf: id => id });
}
/** The recovery worker's wait between passes: short while there is work, backing off to a minute when it is quiet, with a little jitter so two instances do not move in step. */
export function nextSweepDelay(prevMs, found, { min = 3e3, max = 60e3, rand = Math.random } = {}) { const base = found ? min : Math.min(max, Math.max(min, (prevMs || min) * 2)); return Math.round(base * (0.85 + 0.3 * rand())); }

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!supabase().ok) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'); process.exit(1); }
  if (!PROVIDER) { console.error(`No AI provider for chat: ${CHAT_ROUTE.why}. Set CHAT_AI (gemini, openai, anthropic or mock) and that provider's key.`); process.exit(1); }
  const once = async () => { const r = await sweep(); if (r.length) console.log(new Date().toISOString(), r.map(x => `${x.id.slice(0, 8)}: ${x.posted ? x.kind : x.why}`).join(', ')); };
  if (process.argv.includes('--watch')) { console.log(`${DEFAULT_NAME} is watching the chats (${PROVIDER} ${MODEL}; ${CHAT_ROUTE.why}; up to ${SWEEP_LIMIT} at once).`); let wait = 3e3; for (;;) { let n = 0; try { n = (await sweep()).filter(x => x.posted).length; } catch (e) { console.error(e.message); } wait = nextSweepDelay(wait, n > 0); await new Promise(r => setTimeout(r, wait)); } }
  else once().catch(e => { console.error(e); process.exit(1); });
}
