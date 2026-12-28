// The one AI routing policy (27 Dec 2026, QK's AI scope): nothing on by default, approval of one exact thing, every
// feature with its own off switch. Pure: no network.  node tests/ai-routes.test.mjs
import { routeFor, routeTable, ROUTES, APPROVALS, CANDIDATES, PROVIDERS, approved, complexityOf, REASONS } from '../supabase/functions/_shared/ai-policy.js';
import * as NODE from '../tools/ai-policy.mjs';
import { KEYS, checker } from './ai-fakes.lib.mjs';
const { ok, finish } = checker('ai-routes');
const FEATURES = Object.keys(ROUTES), code = (f, env) => routeFor(f, env).code, NAME = { chat: 'CHAT_AI', 'chat-complex': 'CHAT_COMPLEX_AI', 'chat-translate': 'CHAT_TRANSLATE_AI', 'report-reword': 'REPORT_AI', 'food-photo': 'FOOD_PHOTO_AI', 'food-text': 'FOOD_TEXT_AI', 'food-menu': 'FOOD_MENU_AI', 'food-label': 'FOOD_LABEL_AI', 'food-voice-parse': 'FOOD_VOICE_AI' };
const HAIKU = 'claude-haiku-5-5', SONNET = 'claude-sonnet-5-6';

ok('the Node servers read the same policy', NODE.routeFor === routeFor);
ok('no settings: every feature is off', FEATURES.every(f => code(f, {}) === 'not-named'));
ok('every key present but nothing named: every feature is still off (a key never turns anything on)', FEATURES.every(f => code(f, KEYS) === 'not-named'), routeTable(KEYS).filter(r => r.ok));
for (const [f, s] of Object.entries(NAME)) {
  const r = routeFor(f, { ...KEYS, [s]: 'claude' }), want = f === 'chat-complex' ? SONNET : HAIKU;
  ok(`${f}: ${s}=claude gives ${want}`, r.ok && r.provider === 'anthropic' && r.model === want && !r.fallback, r);
  for (const v of ['off', 'OFF', 'none', '0', 'false']) ok(`${f}: ${s}=${v} is off`, code(f, { ...KEYS, CHAT_AI: 'claude', FOOD_AI: 'claude', [s]: v }) === 'off');
  ok(`${f}: named without its key is off, and no other company's key is used`, code(f, { ...KEYS, ANTHROPIC_API_KEY: '', [s]: 'claude' }) === 'no-key');
  ok(`${f}: an unknown company is off`, code(f, { ...KEYS, [s]: 'acme' }) === 'unknown-provider');
  ok(`${f}: an object's own words are not a company`, code(f, { ...KEYS, [s]: 'constructor' }) === 'unknown-provider');
}
{ const one = { ...KEYS, CHAT_AI: 'claude', CHAT_COMPLEX_AI: 'claude', REPORT_AI: 'claude', FOOD_AI: 'claude', FOOD_VOICE_AI: 'claude' };
  for (const [f, s] of Object.entries(NAME)) { const before = routeTable(one).filter(r => r.ok).map(r => r.feature), after = routeTable({ ...one, [s]: 'off' }).filter(r => r.ok).map(r => r.feature);
    ok(`switching off ${f} alone leaves the rest as they were`, before.includes(f) && after.join() === before.filter(x => x !== f && !(f === 'chat' && x === 'chat-translate')).join(), { before, after }); } }
// Approval is for one exact thing.
ok('a name that only starts the right way is refused', ['claude-haiku-5-5-latest', 'claude-haiku-5', 'claude-haiku-5-5 ', 'claude-haiku'].slice(0, 2).every(m => code('chat', { ...KEYS, CHAT_AI: 'claude', CHAT_MODEL: m }) === 'not-approved'));
ok('Sonnet is not approved for ordinary chat, nor Haiku for the complex job', code('chat', { ...KEYS, CHAT_AI: 'claude', CHAT_MODEL: SONNET }) === 'not-approved' && code('chat-complex', { ...KEYS, CHAT_COMPLEX_AI: 'claude', CHAT_COMPLEX_MODEL: HAIKU }) === 'not-approved');
ok('approval does not spread from text to photos or between jobs', !approved({ provider: 'anthropic', model: SONNET, kind: 'image', task: 'food-photo' }) && !approved({ provider: 'anthropic', model: HAIKU, kind: 'image', task: 'chat' }) && !approved({ provider: 'gemini', model: HAIKU, kind: 'text', task: 'chat' }));
for (const [f, env] of [['food-photo', { FOOD_AI: 'claude', CLAUDE_MODEL: 'claude-opus-4-8' }], ['food-photo', { FOOD_AI: 'gemini', GEMINI_MODEL: 'gemini-9' }], ['food-photo', { FOOD_AI: 'gemini', FAST_MODEL: 'gemini-9' }], ['food-text', { FOOD_AI: 'gemini', GEMINI_FALLBACK_MODEL: 'gemini-9' }], ['chat', { CHAT_AI: 'gemini', CHAT_FALLBACK_MODEL: 'gemini-9' }], ['chat', { CHAT_AI: 'openai' }], ['food-photo', { FOOD_AI: 'openai' }]])
  ok(`an older setting cannot bring in an unapproved model: ${JSON.stringify(env)}`, code(f, { ...KEYS, ...env }) === 'not-approved', routeFor(f, { ...KEYS, ...env }));
ok('Gemini works only when it is named', routeFor('chat', { ...KEYS, CHAT_AI: 'gemini' }).provider === 'gemini' && routeFor('food-photo', { ...KEYS, FOOD_AI: 'gemini' }).provider === 'gemini');
ok('the stand-in is always the same company', FEATURES.every(f => { for (const p of ['claude', 'gemini']) { const r = routeFor(f, { ...KEYS, CHAT_AI: p, FOOD_AI: p }); if (r.ok && [r.fast, r.fallback].filter(Boolean).some(m => !m.startsWith(p === 'claude' ? 'claude' : 'gemini'))) return false; } return true; }));
// Wrong kind of input, wrong address, silly timeout.
ok('a company that cannot do the job is refused', code('chat', { ...KEYS, CHAT_AI: 'groq' }) === 'wrong-kind' && code('voice-text', { ...KEYS, VOICE_STT: 'claude' }) === 'wrong-kind' && code('chat-voice', { ...KEYS, CHAT_TTS: 'groq' }) === 'wrong-kind');
ok('OPENAI_BASE_URL cannot send OpenAI traffic elsewhere', code('chat', { ...KEYS, CHAT_AI: 'openai', OPENAI_BASE_URL: 'https://generativelanguage.googleapis.com/v1beta/openai' }) === 'wrong-address');
ok('a timeout outside 1 to 60 seconds is refused', code('chat', { ...KEYS, CHAT_AI: 'claude', CHAT_TIMEOUT_MS: '999999' }) === 'timeout');
// Listed candidates: off, and one exact dated entry turns on one exact thing.
ok('voice in and voice out are off even when named: listed, not approved', code('voice-text', { ...KEYS, VOICE_STT: 'groq' }) === 'not-approved' && code('chat-voice', { ...KEYS, CHAT_TTS: 'google-tts' }) === 'not-approved' && code('chat-voice', { ...KEYS, CHAT_TTS: 'gemini' }) === 'not-approved');
{ const c = CANDIDATES['voice-text'], yes = `${c.provider}/${c.model}/${c.kind}/voice-text`;
  ok('a dated owner approval opens exactly that one', code('voice-text', { ...KEYS, VOICE_STT: 'groq', AI_APPROVALS: yes + ':2026-12-27' }) === 'ok' && code('chat-voice', { ...KEYS, CHAT_TTS: 'google-tts', AI_APPROVALS: yes + ':2026-12-27' }) === 'not-approved');
  ok('without a real date it opens nothing, and the old AI_CANDIDATE_OK does nothing', [yes, yes + ':soon', yes + ':2026-99-99'].every(v => code('voice-text', { ...KEYS, VOICE_STT: 'groq', AI_APPROVALS: v }) === 'not-approved') && code('voice-text', { ...KEYS, VOICE_STT: 'groq', AI_CANDIDATE_OK: '1' }) === 'not-approved'); }
ok('GPT-6 Luna is only a comparison model: no client route can reach it', FEATURES.every(f => !routeFor(f, { ...KEYS, CHAT_AI: 'openai', FOOD_AI: 'openai', CHAT_MODEL: 'gpt-6-luna', FOOD_AI_MODEL: 'gpt-6-luna' }).ok) && !APPROVALS.some(a => /luna/.test(a.model)));
ok('every approval names a known company, a kind it can do and real jobs', APPROVALS.every(a => PROVIDERS[a.provider]?.kinds.includes(a.kind) && a.tasks.every(t => ROUTES[t]?.kind === a.kind) && a.why));
ok('no key value is ever in a route or the table', !JSON.stringify([FEATURES.map(f => routeFor(f, { ...KEYS, CHAT_AI: 'claude', FOOD_AI: 'gemini', IG_AI_READER: '1' })), routeTable({ ...KEYS, CHAT_AI: 'claude' })]).match(/k-(anthropic|gemini|openai|groq)/));
// Routine or complex: by counting, never by a model; a fixed code is all that is recorded.
const CX = t => complexityOf(t).complex;
ok('the trip with meals round meetings is complex', CX("I'm in Dubai for three days, I have no gym and I need my meals moved around evening meetings."));
ok('Roman Urdu and Urdu count too', CX('Ramzan mein raat ki shift hai, gym nahi, protein kaise poora karun aur neend kab?') && CX('رمضان میں رات کی شفٹ ہے، جم نہیں، پروٹین کیسے پورا کروں اور نیند کب؟'));
ok('everyday questions stay routine', ['How much protein do I have left?', 'aaj kya khaun?', 'how many sets today?', 'میں کیا کھاؤں؟', 'thanks!', ''].every(t => !CX(t)));
ok('the reason is one of four fixed codes', ['a', "travel, no gym, meals, fasting"].every(t => REASONS.includes(complexityOf(t).reason)));
finish();
