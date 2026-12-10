// Speech-to-text and text→food comparison for Shred's voice food logging (Urdu, Roman Urdu, mixed, Gulf dishes).
//
//   node tools/eval-stt/run.mjs stt   <dataDir> [--engines a,b] [--cap 2]   # transcribe every clip with each keyed engine
//   node tools/eval-stt/run.mjs score <dataDir> [--cap 1] [--no-claude]     # dish recall, wrong items and WER per engine
//   node tools/eval-stt/run.mjs text  <dataDir> [--cap 1]                   # text→food: matcher vs Claude Haiku (vs Gemini/GPT if keyed)
//
// <dataDir> (outside the repo): clips/*.wav (from tools/eval-stt/phrases.json), commons/*.wav + manifest.json (real people),
// voice-qk is read from ~/shred-eval-data/voice-qk when present (QK's own recordings: <id>.m4a|wav, id from phrases.json,
// or any name plus a <name>.txt reference), results/<engine>.jsonl ({file, text, ms}).
// Apple results come from tools/eval-stt/apple-stt.swift (see README). Keys are read from the environment only and a
// missing key just skips that engine. Every paid call is costed from the provider's usage or its per-minute price.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const ROOT = new URL('../../', import.meta.url).pathname;
const { parseMeal } = await import(ROOT + 'js/foodtext.js');
const { voiceFoodText, foodPrompt, loose } = await import(ROOT + 'js/voicefood.js');
const { hindiToRoman } = await import(ROOT + 'js/translit.js');
const N = await import(ROOT + 'js/nutrition.js');
const C = await import(ROOT + 'js/foodcloud.js');
process.env.FOOD_AI ||= 'mock';
const { evalHooks: H } = await import(ROOT + 'tools/food-vision-server.mjs');
const { makeClaudeFood, CLAUDE_MODELS, VOICE_SYSTEM, VOICE_SCHEMA, voiceContext, cleanVoice } = await import(ROOT + 'tools/food-claude.mjs');

export const PHRASES = JSON.parse(fs.readFileSync(ROOT + 'tools/eval-stt/phrases.json', 'utf8')).phrases;
const byId = Object.fromEntries(PHRASES.map(p => [p.id, p]));

/* ---------- prices (fetched 2026-12-10; URLs in the report) ---------- */
// Per minute of audio unless noted.
export const STT_PRICE = {
  'openai-gpt-4o-transcribe': 0.006, 'openai-gpt-4o-mini-transcribe': 0.003, 'openai-gpt-transcribe': 0.0045,
  'elevenlabs-scribe': 0.20 / 60, 'deepgram-nova-3': 0.0043, 'assemblyai-universal': 0.21 / 60, 'google-chirp': 0.016,
};
// Gemini: $ per 1M tokens (input all modalities, output). Audio is 32 tokens per second.
export const GEMINI_PRICE = { 'gemini-3.8-flash': { in: 0.75, out: 3.75 }, 'gemini-3.5-flash-lite': { in: 0.30, out: 2.50 }, 'gemini-4-hydrogen': { in: 1.5, out: 7.5 }, 'gemini-4-carbon': { in: 4, out: 20 } };
// OpenAI text models for text→food: $ per 1M (in, cached in, out).
export const OPENAI_TEXT_PRICE = { 'gpt-5.4-mini': { in: 0.75, cached: 0.075, out: 4.5 }, 'gpt-5.4-nano': { in: 0.2, cached: 0.02, out: 1.25 } };

/* ---------- normalising and scoring ---------- */
const DEVA = /[ऀ-ॿ]/, ARAB = /[؀-ۿ]/;
export const scriptOf = t => DEVA.test(t) ? 'deva' : ARAB.test(t) ? 'urdu' : 'roman';
const DIGITS = { roman: ['', 'ek', 'do', 'teen', 'chaar', 'paanch'], deva: ['', 'एक', 'दो', 'तीन', 'चार', 'पांच'], urdu: ['', 'ایک', 'دو', 'تین', 'چار', 'پانچ'] };
function words(t, script) {
  let x = String(t || '').toLowerCase().replace(/[۔،।.,!?;:"'()\-–]/g, ' ');
  x = x.replace(/\b([1-5])\b/g, (_, d) => DIGITS[script][+d]).replace(/(^|\s)([1-5])(?=\s|$)/g, (_, s, d) => s + DIGITS[script][+d]);
  x = x.replace(/[ً-ٰٟ]/g, '').replace(/़/g, ''); // Urdu diacritics, Hindi nukta: spelling, not words
  let w = x.split(/\s+/).filter(Boolean);
  if (script === 'roman') w = w.map(v => loose(v).replace(/(ay|ae|ai|ein|en|ein)$/, 'e').replace(/h/g, '').replace(/[aeiou]+$/, 'a').replace(/([aeiou])\1+/g, '$1'));
  return w;
}
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
/** WER against the reference in the script the engine wrote (Roman / Hindi / Urdu letters). Hindi letters on a phrase that
 * has no Hindi reference are turned into Roman first. Roman words are compared loosely (parathe = parathay). */
export function wer(hyp, p) {
  let s = scriptOf(hyp), ref = p[s];
  if (!ref && s === 'deva') { hyp = hindiToRoman(hyp); s = 'roman'; ref = p.roman; }
  if (!ref) return null; // Urdu letters for an English phrase: no fair reference
  const r = words(ref, s), h = words(hyp, s);
  return { wer: lev(r, h) / r.length, n: r.length, script: s };
}
/** Dish recall (share of foods said that came back), wrong items (ids not said), and forbidden hits. */
export function scoreIds(ids, p) {
  const ok = new Set(p.expect.flat()), got = new Set(ids);
  const hit = p.expect.filter(g => g.some(i => got.has(i))).length;
  const wrong = [...got].filter(i => !ok.has(i));
  return { recall: hit / p.expect.length, hit, of: p.expect.length, wrong, forbidden: wrong.filter(i => (p.forbid || []).includes(i)) };
}
export const matcherIds = text => [...new Set(parseMeal(voiceFoodText(text)).items.filter(i => i.ref.t === 'dish').map(i => i.ref.id))];

/* ---------- Claude Haiku text→food (the production prompt and schema) ---------- */
let spent = 0;
const haiku = makeClaudeFood({ model: CLAUDE_MODELS.haiku, effort: 'low', onUsage: (u, c) => { spent += c; }, log: () => {} });
const dishKeys = H.IDS.map(i => 'dish:' + i);
const hcache = new Map();
export async function haikuIds(text, cap) {
  if (!text.trim()) return { ids: [], usd: 0, ms: 0 };
  if (hcache.has(text)) return hcache.get(text);
  if (spent >= cap) throw new Error('cap reached');
  const local = parseMeal(voiceFoodText(text));
  const sl = H.resolveShortlist(C.shortlistFor(local, N.search)), allowed = new Set([...dishKeys, ...sl.map(s => s.key)]);
  const b = spent, t0 = Date.now();
  const { items } = await haiku.parseVoice({ text, shortlist: sl, catalogueText: H.CATALOGUE_TEXT, allowed, model: CLAUDE_MODELS.haiku, timeout: 30e3 });
  const out = { ids: [...new Set(items.filter(i => i.id.startsWith('dish:') && i.confidence >= 0.4).map(i => i.id.slice(5)))], usd: spent - b, ms: Date.now() - t0 };
  hcache.set(text, out);
  return out;
}

/* ---------- text→food with Gemini / OpenAI (same prompt and schema), only when keyed ---------- */
async function geminiTextIds(text, model = process.env.GEMINI_TEXT_MODEL || 'gemini-3.8-flash') {
  const { toGeminiSchema } = await import(ROOT + 'tools/food-vision-server.mjs');
  const local = parseMeal(voiceFoodText(text)), sl = H.resolveShortlist(C.shortlistFor(local, N.search)), allowed = new Set([...dishKeys, ...sl.map(s => s.key)]);
  const t0 = Date.now();
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY }, body: JSON.stringify({ systemInstruction: { parts: [{ text: VOICE_SYSTEM(H.CATALOGUE_TEXT) }] }, contents: [{ role: 'user', parts: [{ text: voiceContext(text, sl) }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: toGeminiSchema(VOICE_SCHEMA), thinkingConfig: { thinkingLevel: 'minimal' } } }) });
  if (!r.ok) throw new Error('gemini ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const j = await r.json(), u = j.usageMetadata || {}, p = GEMINI_PRICE[model] || GEMINI_PRICE['gemini-3.8-flash'];
  const items = cleanVoice(JSON.parse(j.candidates[0].content.parts.map(x => x.text || '').join('')), allowed);
  return { ids: [...new Set(items.filter(i => i.id.startsWith('dish:') && i.confidence >= 0.4).map(i => i.id.slice(5)))], usd: ((u.promptTokenCount || 0) * p.in + ((u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0)) * p.out) / 1e6, ms: Date.now() - t0 };
}
async function openaiTextIds(text, model = process.env.OPENAI_TEXT_MODEL || 'gpt-5.4-mini') {
  const local = parseMeal(voiceFoodText(text)), sl = H.resolveShortlist(C.shortlistFor(local, N.search)), allowed = new Set([...dishKeys, ...sl.map(s => s.key)]);
  const t0 = Date.now();
  const r = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: JSON.stringify({ model, reasoning_effort: 'low', response_format: { type: 'json_schema', json_schema: { name: 'meal', strict: true, schema: VOICE_SCHEMA } }, messages: [{ role: 'system', content: VOICE_SYSTEM(H.CATALOGUE_TEXT) }, { role: 'user', content: voiceContext(text, sl) }] }) });
  if (!r.ok) throw new Error('openai ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const j = await r.json(), u = j.usage || {}, c = u.prompt_tokens_details?.cached_tokens || 0, p = OPENAI_TEXT_PRICE[model] || OPENAI_TEXT_PRICE['gpt-5.4-mini'];
  const items = cleanVoice(JSON.parse(j.choices[0].message.content), allowed);
  return { ids: [...new Set(items.filter(i => i.id.startsWith('dish:') && i.confidence >= 0.4).map(i => i.id.slice(5)))], usd: (((u.prompt_tokens || 0) - c) * p.in + c * p.cached + (u.completion_tokens || 0) * p.out) / 1e6, ms: Date.now() - t0 };
}

/* ---------- speech-to-text engines (each runs only when its key is set) ---------- */
const PROMPT = foodPrompt();
const wavSeconds = buf => (buf.length - 44) / 32000; // 16 kHz mono 16-bit
const form = (buf, name, fields) => { const f = new FormData(); f.append('file', new Blob([buf], { type: 'audio/wav' }), name); for (const [k, v] of Object.entries(fields)) f.append(k, v); return f; };
const openai = (model, prompt) => ({
  key: 'OPENAI_API_KEY', price: STT_PRICE['openai-' + model],
  async run(buf) { const r = await fetch('https://api.openai.com/v1/audio/transcriptions', { method: 'POST', headers: { authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: form(buf, 'clip.wav', { model, response_format: 'json', ...(prompt ? { prompt: PROMPT } : {}) }) }); if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`); return (await r.json()).text || ''; },
});
export const ENGINES = {
  'openai-gpt-4o-transcribe': openai('gpt-4o-transcribe', false),
  'openai-gpt-4o-transcribe+prompt': openai('gpt-4o-transcribe', true),
  'openai-gpt-4o-mini-transcribe': openai('gpt-4o-mini-transcribe', false),
  'openai-gpt-4o-mini-transcribe+prompt': openai('gpt-4o-mini-transcribe', true),
  'openai-gpt-transcribe+prompt': openai('gpt-transcribe', true),
  'gemini-audio': {
    key: 'GEMINI_API_KEY',
    async run(buf, sec) {
      const model = process.env.GEMINI_AUDIO_MODEL || 'gemini-3.8-flash', p = GEMINI_PRICE[model] || GEMINI_PRICE['gemini-3.8-flash'];
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Transcribe this meal log exactly as spoken. ' + PROMPT + ' Reply with the transcript only.' }, { inline_data: { mime_type: 'audio/wav', data: buf.toString('base64') } }] }], generationConfig: { thinkingConfig: { thinkingLevel: 'minimal' } } }) });
      if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`);
      const j = await r.json(), u = j.usageMetadata || {};
      return { text: j.candidates?.[0]?.content?.parts?.map(x => x.text || '').join('').trim() || '', usd: ((u.promptTokenCount || 0) * p.in + ((u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0)) * p.out) / 1e6 };
    },
  },
  'elevenlabs-scribe': {
    key: 'ELEVENLABS_API_KEY', price: STT_PRICE['elevenlabs-scribe'],
    async run(buf) { const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY }, body: form(buf, 'clip.wav', { model_id: process.env.ELEVENLABS_STT_MODEL || 'scribe_v2', language_code: 'urd' }) }); if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`); return (await r.json()).text || ''; },
  },
  'deepgram-nova-3': {
    key: 'DEEPGRAM_API_KEY', price: STT_PRICE['deepgram-nova-3'],
    async run(buf) { const r = await fetch('https://api.deepgram.com/v1/listen?model=nova-3&language=ur', { method: 'POST', headers: { authorization: `Token ${process.env.DEEPGRAM_API_KEY}`, 'content-type': 'audio/wav' }, body: buf }); if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`); return (await r.json()).results?.channels?.[0]?.alternatives?.[0]?.transcript || ''; },
  },
  'assemblyai-universal': {
    key: 'ASSEMBLYAI_API_KEY', price: STT_PRICE['assemblyai-universal'],
    async run(buf) {
      const h = { authorization: process.env.ASSEMBLYAI_API_KEY };
      const up = await (await fetch('https://api.assemblyai.com/v2/upload', { method: 'POST', headers: h, body: buf })).json();
      let t = await (await fetch('https://api.assemblyai.com/v2/transcript', { method: 'POST', headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify({ audio_url: up.upload_url, language_code: 'ur' }) })).json();
      while (!['completed', 'error'].includes(t.status)) { await new Promise(r => setTimeout(r, 1500)); t = await (await fetch(`https://api.assemblyai.com/v2/transcript/${t.id}`, { headers: h })).json(); }
      if (t.status === 'error') throw new Error(t.error); return t.text || '';
    },
  },
  // Google Cloud Speech-to-Text v2 (Chirp 3, ur-PK). Needs a project and an OAuth token, not just an API key:
  //   GOOGLE_STT_PROJECT=<project> GOOGLE_STT_TOKEN=$(gcloud auth print-access-token)
  'google-chirp': {
    key: 'GOOGLE_STT_TOKEN', price: STT_PRICE['google-chirp'],
    async run(buf) {
      const region = process.env.GOOGLE_STT_REGION || 'eu', model = process.env.GOOGLE_STT_MODEL || 'chirp_3';
      const r = await fetch(`https://${region}-speech.googleapis.com/v2/projects/${process.env.GOOGLE_STT_PROJECT}/locations/${region}/recognizers/_:recognize`, { method: 'POST', headers: { authorization: `Bearer ${process.env.GOOGLE_STT_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify({ config: { autoDecodingConfig: {}, model, languageCodes: ['ur-PK'] }, content: buf.toString('base64') }) });
      if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`); return ((await r.json()).results || []).map(x => x.alternatives?.[0]?.transcript || '').join(' ');
    },
  },
};

/* ---------- the clip sets ---------- */
export function clipSets(dir) {
  const sets = [];
  const qk = path.join(os.homedir(), 'shred-eval-data/voice-qk');
  if (fs.existsSync(qk)) for (const f of fs.readdirSync(qk).filter(f => /\.(wav|m4a|mp3|ogg|webm)$/i.test(f))) {
    const id = f.replace(/\.[^.]+$/, ''), txt = path.join(qk, id + '.txt');
    const p = byId[id] || (fs.existsSync(txt) ? { id, group: 'qk-real', roman: fs.readFileSync(txt, 'utf8').trim(), expect: [] } : null);
    if (p) sets.push({ set: 'qk-real', file: path.join(qk, f), p: { ...p, group: 'qk-real' } });
  }
  for (const p of PHRASES) { const f = path.join(dir, 'clips', p.id + '.wav'); if (fs.existsSync(f)) sets.push({ set: 'synthetic', file: f, p }); }
  const mf = path.join(dir, 'commons/manifest.json');
  if (fs.existsSync(mf)) for (const m of JSON.parse(fs.readFileSync(mf, 'utf8'))) sets.push({ set: 'commons-words', file: path.join(dir, 'commons', m.file), p: { id: m.file.replace('.wav', ''), group: 'commons-words', roman: m.roman, expect: [] } });
  return sets;
}

async function stt(dir, { engines, cap }) {
  let usd = 0;
  fs.mkdirSync(path.join(dir, 'results'), { recursive: true });
  for (const name of engines) {
    const e = ENGINES[name];
    if (!e) { console.log(`${name}: unknown`); continue; }
    if (!process.env[e.key]) { console.log(`${name}: skipped, no ${e.key}`); continue; }
    const out = path.join(dir, 'results', name + '.jsonl'), done = new Set(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l).file) : []);
    for (const c of clipSets(dir)) {
      const base = path.basename(c.file); if (done.has(base)) continue;
      if (usd >= cap) { console.log('cap reached'); return; }
      const buf = fs.readFileSync(c.file), sec = wavSeconds(buf), t0 = Date.now();
      try {
        const r = await e.run(buf, sec), text = typeof r === 'string' ? r : r.text, cost = typeof r === 'string' ? (e.price || 0) * sec / 60 : r.usd;
        usd += cost; fs.appendFileSync(out, JSON.stringify({ file: base, text, ms: Date.now() - t0, usd: cost, sec }) + '\n');
      } catch (err) { fs.appendFileSync(out, JSON.stringify({ file: base, text: '', error: String(err.message).slice(0, 200), ms: Date.now() - t0 }) + '\n'); }
    }
    console.log(`${name}: done, total so far $${usd.toFixed(4)}`);
  }
}

/* ---------- score every engine's transcripts ---------- */
async function score(dir, { cap, claude }) {
  const res = path.join(dir, 'results'), clips = clipSets(dir), byBase = Object.fromEntries(clips.map(c => [path.basename(c.file), c]));
  const read = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
  const engines = {};
  for (const f of fs.readdirSync(res).filter(f => f.endsWith('.jsonl'))) {
    const name = f.replace(/\.jsonl$/, '').replace(/-commons$/, '');
    (engines[name] ||= []).push(...read(path.join(res, f)));
  }
  // The app's own choice: both Apple lanes, keep the one whose words name more dishes (SpeechPlugin "dual").
  if (engines['apple-app-hi-IN'] && engines['apple-app-en-IN']) {
    const en = Object.fromEntries(engines['apple-app-en-IN'].map(r => [r.file, r]));
    engines['apple-app-dual'] = engines['apple-app-hi-IN'].map(h => { const e = en[h.file]; if (!e) return h; return matcherIds(e.text).length > matcherIds(h.text).length ? e : h; });
  }
  const table = {};
  for (const [name, rows] of Object.entries(engines)) {
    const per = [];
    for (const r of rows) {
      const c = byBase[r.file]; if (!c) continue;
      const w = wer(r.text, c.p), m = c.p.expect.length ? scoreIds(matcherIds(r.text), c.p) : null;
      let hk = null;
      if (claude && c.p.expect.length) { try { const h = await haikuIds(r.text, cap); hk = { ...scoreIds(h.ids, c.p), usd: h.usd }; } catch (e) { if (e.message === 'cap reached') claude = false; } }
      per.push({ file: r.file, set: c.set, group: c.p.group, text: r.text, wer: w?.wer ?? null, script: w?.script, matcher: m, haiku: hk, usd: r.usd || 0, sec: r.sec || 0, ms: r.ms });
    }
    const agg = (rows, k) => { const xs = rows.filter(x => x[k]); const sum = (f) => xs.reduce((a, x) => a + f(x[k]), 0); return xs.length ? { recall: sum(x => x.hit) / sum(x => x.of), wrong: sum(x => x.wrong.length), forbidden: sum(x => x.forbidden.length), n: xs.length } : null; };
    const W = rs => { const xs = rs.filter(x => x.wer != null); return xs.length ? xs.reduce((a, x) => a + x.wer, 0) / xs.length : null; };
    const groups = {};
    for (const g of [...new Set(per.map(x => x.group))]) { const rs = per.filter(x => x.group === g); groups[g] = { n: rs.length, wer: W(rs), matcher: agg(rs, 'matcher'), haiku: agg(rs, 'haiku') }; }
    table[name] = { n: per.length, wer: W(per.filter(x => x.set === 'synthetic')), werReal: W(per.filter(x => x.set !== 'synthetic')), matcher: agg(per, 'matcher'), haiku: agg(per, 'haiku'), groups, usdPerMin: per.reduce((a, x) => a + x.usd, 0) / Math.max(1e-9, per.reduce((a, x) => a + x.sec, 0) / 60), msP50: per.map(x => x.ms).sort((a, b) => a - b)[Math.floor(per.length / 2)], rows: per };
    const t = table[name], pc = x => x == null ? '  -' : (x * 100).toFixed(0).padStart(3) + '%';
    console.log(`${name.padEnd(38)} WER synth ${pc(t.wer)} real ${pc(t.werReal)} | dishes: matcher ${pc(t.matcher?.recall)} (${t.matcher?.wrong} wrong) Haiku ${pc(t.haiku?.recall)} (${t.haiku?.wrong ?? '-'} wrong)`);
  }
  fs.writeFileSync(path.join(dir, 'stt-score.json'), JSON.stringify({ date: new Date().toISOString().slice(0, 10), spentClaude: spent, table }, null, 2));
  console.log(`Claude spend $${spent.toFixed(4)}`);
}

/* ---------- text→food on transcripts typed correctly (no speech errors) ---------- */
async function text(dir, { cap }) {
  const { voiceSet } = await import(ROOT + 'tools/eval-food-claude.mjs');
  const cases = voiceSet().map((v, i) => ({ id: 'v' + i, set: 'synthetic-100', script: 'roman', text: v.text, p: { expect: v.expect.map(e => [e.slice(5)]) } }));
  for (const p of PHRASES) for (const s of ['roman', 'deva', 'urdu']) if (p[s]) cases.push({ id: p.id + '-' + s, set: 'phrases', script: s, text: p[s], p });
  const lanes = { matcher: async t => ({ ids: matcherIds(t), usd: 0, ms: 0 }), haiku: t => haikuIds(t, cap), 'app (matcher, Haiku when unsure)': async t => { const local = parseMeal(voiceFoodText(t)); if (!C.needsCloud(local)) return { ids: matcherIds(t), usd: 0, ms: 0, called: false }; const h = await haikuIds(t, cap); return { ids: [...new Set([...matcherIds(t), ...h.ids])], usd: h.usd, ms: h.ms, called: true }; } };
  if (process.env.GEMINI_API_KEY) lanes['gemini-flash'] = t => geminiTextIds(t);
  if (process.env.OPENAI_API_KEY) lanes['gpt-mini'] = t => openaiTextIds(t);
  const out = {};
  for (const [name, fn] of Object.entries(lanes)) {
    const rows = [];
    for (let i = 0; i < cases.length; i += 6) { if (i % 60 === 0) console.log(name, i, '/', cases.length, '$' + spent.toFixed(4)); await Promise.all(cases.slice(i, i + 6).map(async c => { try { const r = await fn(c.text); rows.push({ ...c, p: undefined, ...scoreIds(r.ids, c.p), ids: r.ids, usd: r.usd, ms: r.ms, called: r.called }); } catch (e) { rows.push({ ...c, p: undefined, err: e.message, recall: 0, hit: 0, of: c.p.expect.length, wrong: [], forbidden: [] }); } })); }
    const agg = rs => ({ n: rs.length, recall: rs.reduce((a, r) => a + r.hit, 0) / rs.reduce((a, r) => a + r.of, 0), wrong: rs.reduce((a, r) => a + r.wrong.length, 0), forbidden: rs.reduce((a, r) => a + r.forbidden.length, 0), usd: rs.reduce((a, r) => a + (r.usd || 0), 0), errs: rs.filter(r => r.err).length });
    const by = {}; for (const k of ['synthetic-100', 'phrases:roman', 'phrases:deva', 'phrases:urdu']) { const [s, sc] = k.split(':'); by[k] = agg(rows.filter(r => r.set === s && (!sc || r.script === sc))); }
    const calls = rows.filter(r => r.usd > 0), ms = calls.map(r => r.ms).sort((a, b) => a - b);
    out[name] = { ...by, usdPerCall: calls.length ? calls.reduce((a, r) => a + r.usd, 0) / calls.length : 0, msP50: ms[Math.floor(ms.length / 2)] || 0, called: rows.filter(r => r.called).length, rows };
    console.log(name.padEnd(34), Object.entries(by).map(([k, v]) => `${k} ${(v.recall * 100).toFixed(0)}% (${v.wrong} wrong${v.forbidden ? `, ${v.forbidden} forbidden` : ''})`).join(' | '));
  }
  fs.writeFileSync(path.join(dir, 'text-score.json'), JSON.stringify({ date: new Date().toISOString().slice(0, 10), spentClaude: spent, lanes: out }, null, 2));
  console.log(`Claude spend $${spent.toFixed(4)}`);
}

const [cmd, dir, ...rest] = process.argv.slice(2);
const opt = k => { const i = rest.indexOf('--' + k); return i >= 0 ? rest[i + 1] : undefined; };
if (import.meta.url === `file://${process.argv[1]}`) {
  if (!dir || path.resolve(dir).startsWith(path.resolve(ROOT))) { console.log('usage: node tools/eval-stt/run.mjs stt|score|text <data dir outside the repo>'); process.exit(1); }
  if (cmd === 'stt') await stt(dir, { engines: (opt('engines') || Object.keys(ENGINES).join(',')).split(','), cap: +(opt('cap') || 2) });
  else if (cmd === 'score') await score(dir, { cap: +(opt('cap') || 1), claude: !rest.includes('--no-claude') });
  else if (cmd === 'text') await text(dir, { cap: +(opt('cap') || 1) });
}
