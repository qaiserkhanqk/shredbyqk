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
    // QK's own words, newest first: chat replies, then cheers and notes. Style examples, never shown to clients.
    examples: async coachId => {
      const a = await call(`/rest/v1/chats?coach_id=eq.${coachId}&sender=eq.coach&order=created_at.desc&limit=12&select=body`).catch(() => []);
      const b = await call(`/rest/v1/messages?coach_id=eq.${coachId}&kind=neq.broadcast&order=created_at.desc&limit=8&select=body`).catch(() => []);
      return [...new Set([...(a || []), ...(b || [])].map(x => x.body).filter(Boolean))];
    },
    post: row => call('/rest/v1/chats', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } }),
    flag: (ids, reason) => call(`/rest/v1/chats?id=in.(${ids.join(',')})`, { method: 'PATCH', body: JSON.stringify({ flagged: reason }), headers: { Prefer: 'return=minimal' } }),
    waiting: sinceIso => call(`/rest/v1/chats?created_at=gte.${encodeURIComponent(sinceIso)}&order=created_at.desc&limit=2000&select=client_id,sender,created_at`),
  };
}

/* ---------- The model (text in, JSON text out) ---------- */
const PROVIDER = E.CHAT_AI === 'mock' || E.FOOD_AI === 'mock' ? 'mock' : E.GEMINI_API_KEY ? 'gemini' : E.OPENAI_API_KEY ? 'openai' : E.ANTHROPIC_API_KEY ? 'anthropic' : null;
const MODEL = E.CHAT_MODEL || { gemini: 'gemini-3.1-flash-lite' /* ~1 s, replies as good as Flash in tests */, openai: E.OPENAI_MODEL || 'gpt-4o', anthropic: 'claude-sonnet-5-5', mock: 'mock' }[PROVIDER];
const CHAT_TIMEOUT = +E.CHAT_TIMEOUT_MS || 12e3; // a slow model gives way to the fallback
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
  const tries = [MODEL, FALLBACK].filter(Boolean);
  for (let i = 0; i < tries.length; i++) {
    try { return await thinkOnce(prompt, tries[i], opts); }
    catch (e) { if (!(/ (429|5\d\d)$/.test(e.message) || e.name === 'TimeoutError') || i === tries.length - 1) throw e; }
  }
}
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
    return (await r.json()).candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
  }
  if (PROVIDER === 'openai') {
    const r = await fetch(`${E.OPENAI_BASE_URL || 'https://api.openai.com/v1'}/chat/completions`, {
      method: 'POST', signal: AbortSignal.timeout(CHAT_TIMEOUT), headers: { 'content-type': 'application/json', authorization: `Bearer ${E.OPENAI_API_KEY}` },
      body: JSON.stringify({ model: MODEL, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], response_format: { type: 'json_object' }, temperature: 0.6, max_tokens: 400, ...(/googleapis/.test(E.OPENAI_BASE_URL || '') ? { reasoning_effort: 'none' } : {}) }),
    });
    if (!r.ok) throw new Error(`openai ${r.status}`);
    return (await r.json()).choices?.[0]?.message?.content || '';
  }
  if (PROVIDER === 'anthropic') {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: AbortSignal.timeout(CHAT_TIMEOUT), headers: { 'content-type': 'application/json', 'x-api-key': E.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, system, max_tokens: 2000 /* room for the model's own thinking before the short reply */, messages: [{ role: 'user', content: user }] }),
    });
    if (!r.ok) throw new Error(`anthropic ${r.status}`);
    const j = await r.json(); if (j.stop_reason === 'refusal') return '';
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
  try { const p = await db.profile(clientId); return !!p && isAdult({ age: p.age, ageBand: p.ageBand ?? p.age_band }, now); } catch { return false; }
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
export const consentRequired = () => E.CHAT_AI_CONSENT === 'required';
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

export async function answer(clientId, { db = supabase(), ai = think, now = Date.now(), searchOn = canSearch(), gemini = usesGemini() } = {}) {
  if (!/^[\w-]{1,64}$/.test(String(clientId))) return { posted: false, why: 'bad id' }; // goes into a query: letters, digits, - and _ only
  if (busy.has(clientId)) return { posted: false, why: 'already answering' };
  busy.add(clientId);
  try {
    const history = await db.history(clientId);
    const profile = await db.profile(clientId); if (!profile) return { posted: false, why: 'no profile' };
    const coach = await db.coach(profile.coach_id); if (!coach) return { posted: false, why: 'no coach' };
    const cfg = coach.assistant || {}, name = String(cfg.name || DEFAULT_NAME).slice(0, 30), coachName = String(coach.name || 'QK').split(' ')[0] || 'QK';
    const go = shouldAnswer(history, { now, on: cfg.on !== false, paused: await db.paused(clientId) });
    if (!go.answer) return { posted: false, why: go.why };
    const text = go.pending.map(m => m.body).join('\n');
    // 1. The rules first: some messages are QK's alone, whatever the model would say; some get a fixed safety answer
    //    (steroids, iron, megadoses, "do I have PCOS?", under-18 cutting…) that QK may also see (js/muhammad-safety.js).
    const pre = preRoute(text, { age: profile.age, coachName, country: profile.help?.country || profile.country }); // same country as the phone (13 Dec 2026 review)
    let reason = pre.reason || null, reply = pre.reply || null;
    const flagWhy = pre.reply ? pre.flag : null;
    // Under 18 or age unknown: no model at all, whichever provider is set up (not even to translate the handover).
    // The owner's policy is adults only for any AI provider, not only Gemini (13 Dec 2026 review, mind.md M03): the
    // provider flag no longer opens a path for minors. `gemini` is kept in the signature for callers and tests.
    const noAI = !isAdult({ age: profile.age, ageBand: profile.ageBand ?? profile.age_band }, now);
    if (!reason && !reply && noAI) reason = 'Under 18 or age not set: QK replies himself';
    // No recorded yes to an outside AI (when the server is set to require it): no model, QK replies himself.
    const noConsent = aiRefused(profile) || (consentRequired() && !aiConsented(profile));
    if (!reason && !reply && noConsent) reason = 'Has not agreed to AI replies: QK replies himself';
    // 2. Otherwise ask the model, which can also hand over. It gets the parts of the app this message is about.
    if (!reason && !reply) {
      const examples = await db.examples(coach.id).catch(() => []);
      // A knowledge question (supplements, trends, research) gets the evidence rules, and a live search when the AI can.
      // "Why?" questions about the app's own rules get those rules and their sources as grounding (js/knowledge.js).
      const facts = factsFor(text), research = isKnowledge(text) || (asksWhy(text) && !!facts), search = research && searchOn;
      const safe = forModel(profile, history);
      const prompt = buildPrompt({ assistantName: name, coachName, style: cfg.style, examples, brief: profileBrief(safe.profile, { programName: id => programById(id)?.name }), history: safe.history, research, search, facts, familiar: familiar({ age: profile?.age, sex: profile?.sex }), appKnowledge: appFactsFor(text), minor: !isAdult({ age: profile.age }, now), suppGate: suppGateFor(profile) });
      const out = await ai(prompt, { search }), a = readAnswer(typeof out === 'string' ? out : out?.text, { research });
      if (!a) return { posted: false, why: 'no usable answer' };
      const bad = a.handover ? null : replyGuard(a.reply);
      if (a.handover) reason = a.reason || 'Asked for QK'; else if (bad) reason = bad; else reply = withSources(a.reply, typeof out === 'string' ? [] : out?.sources);
    }
    // The client may have written again, or QK may have replied, while we were thinking: check before posting.
    const latest = await db.history(clientId), lastNow = latest[latest.length - 1];
    if (!lastNow || lastNow.sender !== 'client' || lastNow.id !== go.pending[go.pending.length - 1].id) return { posted: false, why: 'conversation moved on' };
    if (reason) {
      await db.flag(go.pending.map(m => m.id), reason);
      let body = handoverBody(text, reason, coachName, { country: profile.help?.country || profile.country });
      // A language we have no fixed words for (Pashto, Hindi, Punjabi…): the model translates; English if it can't.
      if (langOf(text) === 'other' && !noAI && !noConsent) body = readAnswer(await ai(translatePrompt(body, text)).catch(() => null))?.reply || body;
      await db.post({ client_id: clientId, coach_id: coach.id, sender: 'assistant', body });
      return { posted: true, kind: 'handover', why: reason };
    }
    if (flagWhy) await db.flag(go.pending.map(m => m.id), flagWhy); // a fixed safety answer QK should also see
    reply = chatGuard(reply, suppGateFor(profile)).body; // no dose in a posted reply while eligibility is incomplete (20 Dec 2026)
    await db.post({ client_id: clientId, coach_id: coach.id, sender: 'assistant', body: reply });
    return { posted: true, kind: pre.reply ? 'safety' : 'reply' };
  } finally { busy.delete(clientId); }
}

/** Answer every conversation whose latest message is the client's (last 6 hours). */
export async function sweep({ db = supabase(), ai = think, now = Date.now() } = {}) {
  const rows = await db.waiting(new Date(now - 6 * 3600e3).toISOString()) || [];
  const latest = new Map(); for (const r of rows) if (!latest.has(r.client_id)) latest.set(r.client_id, r); // newest first
  const out = [];
  for (const [id, r] of latest) if (r.sender === 'client') out.push({ id, ...(await answer(id, { db, ai, now }).catch(e => ({ posted: false, why: e.message }))) });
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!supabase().ok) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'); process.exit(1); }
  if (!PROVIDER) { console.error('Set GEMINI_API_KEY (or OPENAI_API_KEY / ANTHROPIC_API_KEY, or CHAT_AI=mock).'); process.exit(1); }
  const once = async () => { const r = await sweep(); if (r.length) console.log(new Date().toISOString(), r.map(x => `${x.id.slice(0, 8)}: ${x.posted ? x.kind : x.why}`).join(', ')); };
  if (process.argv.includes('--watch')) { console.log(`${DEFAULT_NAME} is watching the chats (${PROVIDER} ${MODEL}).`); for (;;) { await once().catch(e => console.error(e.message)); await new Promise(r => setTimeout(r, 15e3)); } }
  else once().catch(e => { console.error(e); process.exit(1); });
}
