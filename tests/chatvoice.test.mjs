// Muhammad's voice (server): Gemini speech → WAV, cached. Run: node tests/chatvoice.test.mjs
// 27 Dec 2026, deliberate (QK's AI scope): no paid voice now, and a key by itself switches nothing on. These checks name each service in CHAT_TTS and
// approve its exact model, the way the owner would. Before this, speak() used whichever voice key it found.
process.env.GEMINI_API_KEY = 'test-key'; for (const k of ['CHAT_AI', 'FOOD_AI', 'CHAT_TTS', 'CHAT_TTS_MODEL', 'AI_APPROVALS']) delete process.env[k];
const { speak, wav, voiceOn } = await import('../tools/chat-assistant.mjs');
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== undefined ? `  — ${JSON.stringify(got)}` : ''}`); if (!ok) fails++; };

const w = wav(Buffer.alloc(4800), 24000);
check('WAV header', w.toString('ascii', 0, 4) === 'RIFF' && w.toString('ascii', 8, 12) === 'WAVE' && w.readUInt32LE(24) === 24000 && w.length === 44 + 4800);
check('a voice key alone does not switch the voice on, and nothing is sent', !voiceOn() && await speak('x', async () => { throw new Error('SENT'); }).then(() => false, e => /voice is off/.test(e.message)));
process.env.CHAT_TTS = 'gemini'; check('named but not approved: still off', !voiceOn());
process.env.AI_APPROVALS = 'gemini/gemini-2.5-flash-preview-tts/tts/chat-voice:2026-12-27,elevenlabs/eleven_multilingual_v2/tts/chat-voice:2026-12-27';
check('named, approved and with its key: on', voiceOn());
const calls = [];
const fake = async (url, opt) => { calls.push({ url, body: JSON.parse(opt.body) }); return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'audio/L16;codec=pcm;rate=24000', data: Buffer.alloc(9600).toString('base64') } }] } }] }) }; };
const a = await speak('Shabash Sara! Aaj protein pura karo.', fake);
check('asks the speech model for audio in a male coach voice', /tts:generateContent$/.test(calls[0].url) && calls[0].body.generationConfig.responseModalities[0] === 'AUDIO' && calls[0].body.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName === 'Charon');
check('returns a playable WAV', a.toString('ascii', 0, 4) === 'RIFF' && a.length === 44 + 9600);
await speak('Shabash Sara! Aaj protein pura karo.', fake);
check('the same reply twice costs one call', calls.length === 1);
await speak('میں نے آپ کا پیغام بھیج دیا ہے', fake);
check('Urdu text goes to the voice as it is', calls[1].body.contents[0].parts[0].text.includes('میں نے آپ کا پیغام'));
let bad = false; try { await speak('  ', fake); } catch { bad = true; }
check('empty text refused', bad);
let err = ''; try { await speak('x', async () => ({ ok: false, status: 429 })); } catch (e) { err = e.message; }
check('provider error surfaces (server answers 502, app falls back to the phone voice)', /429/.test(err), err);
// QK's cloned voice (ElevenLabs): only when it is the named voice (it used to take over as soon as its key was set)
process.env.ELEVENLABS_API_KEY = 'el-test'; process.env.ELEVENLABS_VOICE_ID = 'qk-voice-123';
{ let to = ''; await speak('Naya jumla.', async (u, o) => { to = String(u); return fake(u, o); }); check('adding the ElevenLabs key does not move the voice off the named service', /googleapis/.test(to), to); }
process.env.CHAT_TTS = 'elevenlabs';
const elCalls = [];
const elFake = async (url, opt) => { elCalls.push({ url, headers: opt.headers, body: JSON.parse(opt.body) }); return { ok: true, arrayBuffer: async () => new Uint8Array(4800).buffer }; };
const el = await speak('Kaam ho gaya, boss! Aaj legs day hai.', elFake);
check("cloned voice: QK's voice id, the multilingual model, raw PCM", /text-to-speech\/qk-voice-123\?output_format=pcm_24000$/.test(elCalls[0]?.url) && elCalls[0].headers['xi-api-key'] === 'el-test' && elCalls[0].body.model_id === 'eleven_multilingual_v2', elCalls[0]?.url);
check('cloned voice: returned as a playable WAV', el.toString('ascii', 0, 4) === 'RIFF' && el.length === 44 + 4800);
check('cloned voice: cached separately from the old voice', (await speak('Shabash Sara! Aaj protein pura karo.', elFake)) && elCalls.length === 2);
process.env.CHAT_TTS = 'off'; check('off means off with every key set', !voiceOn());
delete process.env.ELEVENLABS_API_KEY; delete process.env.ELEVENLABS_VOICE_ID;
console.log(fails ? `\n${fails} FAILED` : '\nall chat voice checks passed');
process.exit(fails ? 1 : 0);
