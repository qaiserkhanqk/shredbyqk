#!/usr/bin/env node
// Muhammad, QK's AI assistant, on the Node server. The rules, the model call and every check are in one shared file,
// supabase/functions/_shared/chat-core.js, which the Supabase function (supabase/functions/chat) also runs. This file
// hands it the server's settings, and adds the parts only the Node server has: the optional voice and the recovery worker.
//
//   1. Instantly: the app calls POST /chat right after a client sends a message (tools/food-vision-server.mjs, or the
//      Supabase function); the server checks the sign-in and calls answer(clientId).
//   2. As a safety net (a message sent while the server was down):
//        node tools/chat-assistant.mjs            answers anything waiting, once
//        node tools/chat-assistant.mjs --watch    keeps checking, more slowly when it is quiet
//
// Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (server only). AI answers are OFF until they are named (27 Dec 2026):
//   CHAT_AI=claude            ordinary questions, Claude Haiku 5.5 (needs ANTHROPIC_API_KEY)
//   CHAT_COMPLEX_AI=claude    questions with several constraints, Claude Sonnet 5.6; unset = Haiku answers those too
//   CHAT_AI=gemini            the named backup (needs GEMINI_API_KEY)
//   CHAT_AI=mock              canned replies, no AI, no cost (testing)
// All settings: docs/ai/SETTINGS.md.
import crypto from 'node:crypto';
import { DEFAULT_NAME } from '../js/chatbot.js';
import { makeChat, supabaseDb, nextSweepDelay } from '../supabase/functions/_shared/chat-core.js';
import { routeFor, meter } from './ai-policy.mjs';
export { suppGateFor, voiceAllowed, consentRequired, aiConsented, aiRefused, PRIVATE_LINE, forModel, replyGuard, geminiSources, claudeSources, MOVED_RETRIES, nextSweepDelay } from '../supabase/functions/_shared/chat-core.js';

const E = process.env;
/** The database with this server's own settings (Supabase REST, service key). */
export const supabase = (url = E.SUPABASE_URL, key = E.SUPABASE_SERVICE_ROLE_KEY, f = globalThis.fetch) => supabaseDb(url, key, f);
const chat = makeChat({ env: k => E[k] });
export const { answer, sweep, think, rewordSummary, rewordFor, canSearch, usesGemini, SETTLE_MS, SETTLE_CAP_MS, SWEEP_LIMIT } = chat;
export const CHAT_ROUTE = chat.ROUTE;

/* ---------- Reading a reply aloud with a paid voice: OFF. The phone's own voice does it (QK's AI scope, 27 Dec 2026). ---------- */
// CHAT_TTS names the company (elevenlabs, gemini or openai) and AI_APPROVALS must approve the exact voice model. A voice
// key by itself does nothing: before 27 Dec 2026 speak() used whichever voice key it found.
// Same text and voice → same audio, so a reply played twice costs once. Up to 500 kept, in this server's memory only.
const voiceCache = new Map();
/** 16-bit mono PCM → WAV. */
export function wav(pcm, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
/** The voice route right now. CHAT_AI=mock (or FOOD_AI=mock) with no CHAT_TTS gives practice silence, no network. */
export const voiceRoute = () => routeFor('chat-voice', !E.CHAT_TTS && CHAT_ROUTE.provider === 'mock' ? { ...E, CHAT_TTS: 'mock' } : E);
export const voiceOn = () => voiceRoute().ok;
export async function speak(text, f = globalThis.fetch) {
  text = String(text || '').slice(0, 700).trim(); if (!text) throw new Error('bad request');
  const r = voiceRoute(); if (!r.ok) throw new Error('voice is off');
  const voice = r.provider === 'elevenlabs' ? E.ELEVENLABS_VOICE_ID : E.VOICE_NAME || (r.provider === 'openai' ? 'onyx' : 'Charon');
  const key = crypto.createHash('sha1').update([r.provider, r.model, voice, text].join('|')).digest('hex');
  if (voiceCache.has(key)) return voiceCache.get(key);
  const post = async (url, headers, body) => { const x = await f(url, { method: 'POST', signal: AbortSignal.timeout(r.timeoutMs), headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }); if (!x.ok) throw new Error(`${r.provider} tts ${x.status}`); return x; };
  let audio;
  if (r.provider === 'mock') audio = wav(Buffer.alloc(4800)); // 0.1 s of silence
  else if (r.provider === 'elevenlabs') { // QK's own cloned voice (28 Nov 2026): only QK may clone QK's voice. Raw 24 kHz sound back, wrapped as WAV.
    const x = await post(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=pcm_24000`, { 'xi-api-key': E.ELEVENLABS_API_KEY }, { text, model_id: r.model, voice_settings: { stability: 0.5, similarity_boost: 0.8 } });
    audio = wav(Buffer.from(await x.arrayBuffer()), 24000);
  } else if (r.provider === 'gemini') {
    const x = await post(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(r.model)}:generateContent`, { 'x-goog-api-key': E.GEMINI_API_KEY }, { contents: [{ parts: [{ text: `Say warmly, like a friendly coach on a voice note: ${text}` }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } });
    const part = (await x.json()).candidates?.[0]?.content?.parts?.find(p => p.inlineData || p.inline_data), d = part?.inlineData || part?.inline_data; if (!d?.data) throw new Error('no audio');
    audio = wav(Buffer.from(d.data, 'base64'), +(String(d.mimeType || d.mime_type).match(/rate=(\d+)/)?.[1] || 24000));
  } else if (r.provider === 'openai') audio = Buffer.from(await (await post('https://api.openai.com/v1/audio/speech', { authorization: `Bearer ${E.OPENAI_API_KEY}` }, { model: r.model, voice, input: text, response_format: 'wav' })).arrayBuffer());
  else throw new Error(`no voice adapter for ${r.provider}`);
  meter.record({ feature: 'chat-voice', provider: r.provider, model: r.model, calls: 1, ttsChars: text.length });
  voiceCache.set(key, audio); if (voiceCache.size > 500) voiceCache.delete(voiceCache.keys().next().value);
  return audio;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!supabase().ok) { console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'); process.exit(1); }
  if (!CHAT_ROUTE.ok) { console.error(`AI chat is off: ${CHAT_ROUTE.why}. To turn it on, set CHAT_AI=claude and ANTHROPIC_API_KEY on this server.`); process.exit(1); }
  const once = async () => { const r = await sweep(); if (r.length) console.log(new Date().toISOString(), r.map(x => `${x.id.slice(0, 8)}: ${x.posted ? x.kind : x.why}`).join(', ')); };
  if (process.argv.includes('--watch')) { console.log(`${DEFAULT_NAME} is watching the chats (${CHAT_ROUTE.provider} ${CHAT_ROUTE.model}; ${CHAT_ROUTE.why}; up to ${SWEEP_LIMIT} at once).`); let wait = 3e3; for (;;) { let n = 0; try { n = (await sweep()).filter(x => x.posted).length; } catch (e) { console.error(e.message); } wait = nextSweepDelay(wait, n > 0); await new Promise(r => setTimeout(r, wait)); } }
  else once().catch(e => { console.error(e); process.exit(1); });
}
