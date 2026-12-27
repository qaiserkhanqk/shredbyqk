// Food said in Hindi letters → the app's food names, then matched against the food list and restaurant menus
// (QK's phone test, 2026-12-09: items registered "in a different language"). Also the cloud-voice gate and adapter.
// Run: node tests/voicefood.test.mjs
import { voiceFoodText, closestFood, soundKey, foodPrompt } from '../js/voicefood.js';
import { hindiToRoman } from '../js/translit.js';
import { parseMeal } from '../js/foodtext.js';
import { searchPlaces } from '../js/menus.js';
import { cloudVoiceUsable, oldEnough, transcribe } from '../js/voicecloud.js';
import { transcribeAudio } from '../tools/food-vision-server.mjs';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const ids = t => parseMeal(voiceFoodText(t)).items.map(i => i.ref.id).join(',');

// Transliteration + matching fixtures: what the iPhone writes when listening in Hindi → the dish.
for (const [said, want] of [
  ['चिकन कड़ाही', 'chicken_karahi'], ['मटन कड़ाही', 'mutton_karahi'], ['दाल चावल', 'daal_masoor,plain_rice'], ['हलवा पूरी', 'halwa_puri'],
  ['नान', 'naan'], ['खीर', 'kheer'], ['सीख कबाब', 'seekh_kebab'], ['फ्राइज़', 'fries'], ['कुल्फी', 'kulfi'], ['फालूदा', 'falooda'],
  ['सजी', 'sajji'], ['चाउमीन', 'chow_mein'], ['चिकन ब्रोस्ट', 'broast'], ['फ्राइड राइस', 'egg_fried_rice'], ['क्लब सैंडविच', 'club_sandwich'],
  ['केएफसी ज़िंगर', 'zinger_burger'], ['पराठा रोल', 'paratha_roll'], ['दो रोटी और चिकन कराही', 'roti,chicken_karahi'],
])
  check(`"${said}" → ${want}`, ids(said) === want, `${voiceFoodText(said)} → ${ids(said)}`);
check('"नान" is naan, not nankhatai (the bare letters read "nan")', hindiToRoman('नान') === 'nan' && voiceFoodText('नान') === 'naan');
check('"एक कप चाय" reads "ek cup chai"', voiceFoodText('एक कप चाय') === 'ek cup chai');
// Everyday words are never "corrected" into a dish.
for (const s of ['शाम को दोस्तों के साथ बाहर गए थे', 'मैं थक गया हूँ', 'घर पर खाना बनाया', 'मुझे बहुत भूख लगी है'])
  check(`not food, left as it was: "${s}"`, voiceFoodText(s) === hindiToRoman(s) && !parseMeal(voiceFoodText(s)).items.length, voiceFoodText(s));
check('Roman text (typed, or an English recogniser) is never changed', voiceFoodText('nan khatai aur sham ki chai') === 'nan khatai aur sham ki chai');
check('mixed text: only the Hindi-letter part is respelt', voiceFoodText('2 kebab और नान') === '2 kebab aur naan', voiceFoodText('2 kebab और नान'));
check('sound key folds ph/f, z/s and doubles', soundKey('kulphi') === soundKey('kulfi') && soundKey('phalooda') === soundKey('falooda') && soundKey('bahar') !== soundKey('babar'));
check('a close menu word is found by sound ("saindwich" → sandwich)', closestFood('saindwich') === 'sandwich');
check('short unknown words are left alone', closestFood('sham') === null && closestFood('thak') === null);
// Restaurant menus: a respelt dish is found on a menu.
check('menu search finds the respelt "zinger" at a chain', searchPlaces(voiceFoodText('ज़िंगर'), [], 5).some(h => /zinger/i.test(h.item.name)));
// The prompt for cloud transcription: the app's own food words, Roman letters asked for.
{ const p = foodPrompt(); check('cloud prompt lists the app\'s dishes and asks for Roman letters', p.length <= 900 && /Chicken karahi/.test(p) && /English letters/.test(p), `${p.length} chars`); }

// Cloud voice gate: off without a server, off unless switched on, never under 13 or with no age.
const env = { MediaRecorder: function () {}, navigator: { onLine: true, mediaDevices: { getUserMedia() {} } } };
check('cloud voice: off with no server address', !cloudVoiceUsable({ enabled: true, profile: { age: 30 }, endpoint: '', env }));
check('cloud voice: off until switched on', !cloudVoiceUsable({ enabled: false, profile: { age: 30 }, endpoint: 'https://x/voice-text', env }));
check('cloud voice: on for a 30-year-old who switched it on', cloudVoiceUsable({ enabled: true, profile: { age: 30 }, endpoint: 'https://x/voice-text', env }));
check('cloud voice: never for a 12-year-old', !cloudVoiceUsable({ enabled: true, profile: { age: 12 }, endpoint: 'https://x/voice-text', env }));
check('cloud voice: never when the age is unknown', !oldEnough({}) && !oldEnough({ ageBand: 'under18' }) && oldEnough({ ageBand: '18+' }) && oldEnough({ age: 13 }));
check('cloud voice: off when the phone is offline', !cloudVoiceUsable({ enabled: true, profile: { age: 30 }, endpoint: 'https://x', env: { ...env, navigator: { ...env.navigator, onLine: false } } }));
// The adapter sends the clip to the app's server only (no key), and returns its words.
{ let sent = null; const fetchFn = async (url, o) => { sent = { url, o }; return { ok: true, json: async () => ({ text: ' do roti aur karahi ' }) }; };
  const text = await transcribe({ size: 10, dataUrl: 'data:audio/mp4;base64,AAAA' }, { endpoint: 'https://srv/voice-text', fetchFn });
  check('adapter posts to the app\'s own server and returns the words', text === 'do roti aur karahi' && sent.url === 'https://srv/voice-text' && JSON.parse(sent.o.body).audio.startsWith('data:audio/'));
  check('adapter request carries no OpenAI key', !/sk-|openai/i.test(JSON.stringify(sent.o.headers)) && !('prompt' in JSON.parse(sent.o.body)));
  let threw = false; try { await transcribe({ size: 10, dataUrl: 'x' }, { endpoint: '', fetchFn }); } catch { threw = true; }
  check('adapter is disabled when no server is set', threw); }
// Server side: the prompt is the app's own food list, the key comes from the environment.
{ let form = null; const fetchFn = async (url, o) => { form = { url, o }; return { ok: true, json: async () => ({ text: 'chicken karahi' }) }; };
  const t = await transcribeAudio(Buffer.from('abc'), 'audio/mp4', fetchFn, { env: { VOICE_STT: 'openai', OPENAI_API_KEY: 'made-up', AI_APPROVALS: 'openai/gpt-4o-mini-transcribe/stt/voice-text:2026-12-27' } }) /* 27 Dec 2026, deliberate (QK's AI scope): transcription must be named and approved; it no longer runs on a key alone */;
  check('server: OpenAI transcription with the food prompt', t === 'chicken karahi' && /audio\/transcriptions$/.test(form.url) && /Chicken karahi/.test(form.o.body.get('prompt')) && form.o.body.get('model'));
  let bad = false; try { await transcribeAudio(Buffer.alloc(0), 'audio/mp4', fetchFn); } catch { bad = true; }
  check('server: an empty clip is refused', bad); }
console.log(fails ? `${fails} FAILED` : 'voicefood: all pass'); process.exit(fails ? 1 : 0);
