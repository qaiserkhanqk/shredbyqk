// English voice food logging: a wrong food is never SURE (js/voicetier.js), the vocabulary for the phone's recogniser
// (js/voicevocab.js), and the Gemini transcription scaffold on the server (mocked: no paid calls).
import { tierText, tierPhrase, cloudVerdict, loadMishears, addMishearsForTest } from '../js/voicetier.js';
import { setHomeCountry } from '../js/nutrition.js';
import { buildVocab, xsampa, hashOf, prepareVocab, HARD_WORDS } from '../js/voicevocab.js';
import { transcribeAudio, voiceProvider } from '../tools/food-vision-server.mjs';
import { transcribe } from '../js/voicecloud.js';

let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) { fails++; console.log('FAIL', name, extra); } };
const ids = r => r.sure.map(i => i.ref.id);
const groupOf = (r, heard) => r.groups.find(g => g.heard.toLowerCase().includes(heard));
const choiceIds = g => (g?.choices || []).map(c => c.ref.id);

// ---------- QK's own sentences (2026-12-10) ----------
const qk1 = tierText('I had two parathas, one kachori, two dahi phulki, French toast from Chai Khana, palak paneer, aloo gosht, palak matar and matar paneer');
const OK1 = new Set(['paratha', 'kachori', 'french_toast', 'palak_paneer', 'aloo_gosht']);
// Dahi phulki has been its own dish since the city street-food research (10 Dec 2026), so it may be SURE now.
check('QK 1: every SURE food is one he said', ids(qk1).every(id => OK1.has(id) || id === 'dahi_phulki'), ids(qk1).join());
check('QK 1: parathas (2), kachori, French toast, palak paneer, aloo gosht are SURE', [...OK1].every(id => ids(qk1).includes(id)), ids(qk1).join());
check('QK 1: two parathas', qk1.sure.find(i => i.ref.id === 'paratha')?.opts.servings === 2);
check('QK 1: "Chai Khana" is a place, not chai', !ids(qk1).includes('chai') && qk1.places.includes('Chai Khana'));
check('QK 1: "palak matar" is never palak paneer (asks instead)', groupOf(qk1, 'palak matar')?.tier === 'unsure' && ids(qk1).filter(i => i === 'palak_paneer').length === 1);
check('QK 1: "matar paneer" asks (not in the list)', groupOf(qk1, 'matar paneer')?.tier !== 'sure');
check('QK 1: "dahi phulki" is its own dish, never chapati or plain dahi', !ids(qk1).includes('chapati_thin') && !ids(qk1).includes('dahi') && (groupOf(qk1, 'dahi phulki')?.tier !== 'sure' || ids(qk1).includes('dahi_phulki')));

const qk2 = tierText('I ate chana pulao, biryani and beef nehari');
check('QK 2: biryani and beef nihari SURE', ['chicken_biryani', 'nihari'].every(id => ids(qk2).includes(id)), ids(qk2).join());
check('QK 2: "chana pulao" asks, never cholay + pulao', groupOf(qk2, 'chana pulao')?.tier === 'unsure' && !ids(qk2).includes('cholay') && !ids(qk2).some(i => /pulao/.test(i)));
check('QK 2: chana pulao offers pulao and chana choices', choiceIds(groupOf(qk2, 'chana pulao')).some(i => /pulao/.test(i)) && choiceIds(groupOf(qk2, 'chana pulao')).some(i => /chana|cholay/.test(i)));

// ---------- mishearings ----------
const m1 = tierText('I ate channa pillow, biryani and beef nearly');
check('mishear: "beef nearly" is never SURE, offers nihari first', groupOf(m1, 'nearly')?.tier === 'unsure' && choiceIds(groupOf(m1, 'nearly'))[0] === 'nihari');
check('mishear: "channa pillow" asks, offers pulao', groupOf(m1, 'pillow')?.tier === 'unsure' && choiceIds(groupOf(m1, 'pillow')).includes('chicken_pulao'));
check('mishear: only biryani is SURE', ids(m1).join() === 'chicken_biryani', ids(m1).join());
const m2 = tierText('I had hallium and two rotis');
check('mishear: "hallium" is haleem (a known mishearing)', ids(m2).includes('haleem') && ids(m2).includes('roti'), ids(m2).join());
check('everyday word "nearly" alone never logs food', tierText('I nearly had lunch').sure.length === 0);

// ---------- what must never be SURE ----------
for (const [said, bad] of [['apple pie', 'paye'], ['coca', 'cola'], ['kadhai', 'chicken_karahi'], ['chicken mabuse', 'chicken_karahi'], ['Nihari aur do kari roti', 'kari_chawal'], ['dahi phulki', 'dahi']]) {
  check(`never SURE: "${said}" is not ${bad}`, !ids(tierText(said)).includes(bad), ids(tierText(said)).join());
}
// A phrase is all or nothing: no half of an unknown pair is logged.
check('unknown pair: nothing from "palak matar" is SURE', tierText('palak matar').sure.length === 0);
check('two dishes said together ("halwa puri and cholay") are SURE', ['halwa_puri', 'cholay'].every(id => ids(tierText('halwa puri and cholay')).includes(id)));
// KFC's zinger differs by country (js/food-chains.js): with the person's country it is one sure item; without, it asks.
setHomeCountry('ae');
check('a known chain keeps its menu ("zinger from KFC", UAE)', ids(tierText('zinger from KFC')).join() === 'kfc_ae_zinger');
setHomeCountry(null);
check('no country: "zinger from KFC" asks between the versions', !ids(tierText('zinger from KFC')).length && tierText('zinger from KFC').unsure[0]?.choices.length >= 2);
check('Urdu word order: "Chai Khana se French toast" is French toast', ids(tierText('maine Chai Khana se French toast khaya')).join() === 'french_toast', ids(tierText('maine Chai Khana se French toast khaya')).join());
check('no commas: "maine do parathe khaye maine ek kachori khai"', ['paratha', 'kachori'].every(id => ids(tierText('maine do parathe khaye maine ek kachori khai')).includes(id)));
check('nothing food-like gives no groups', tierText('I had it for lunch').groups.length === 0);
check('nothing close is NOT CAUGHT', tierPhrase('xqzv blorp')?.tier === 'none');

// The recogniser's other guesses feed choices, never decide.
{ const r = tierText('beef nearly', { alts: ['beef nihari'] });
  check('n-best: "beef nihari" as another guess is a choice, not SURE', r.sure.length === 0 && choiceIds(r.groups[0])[0] === 'nihari'); }

// ---------- the Claude fallback ----------
{ const g = tierPhrase('palak matar');
  const v = cloudVerdict(g, [{ ref: { t: 'dish', id: 'palak_paneer' }, opts: { servings: 1 } }]);
  check('cloud: palak paneer for "palak matar" is contradicted by "matar" (choice only)', !v.sure && v.choice?.ref.id === 'palak_paneer');
  const n = tierPhrase('beef nearly');
  const v2 = cloudVerdict(n, [{ ref: { t: 'dish', id: 'nihari' }, opts: { servings: 1 } }]);
  check('cloud: nihari for "beef nearly" can become SURE', v2.sure?.ref.id === 'nihari' && v2.sure.cloud);
  const v3 = cloudVerdict(n, [{ ref: { t: 'dish', id: 'not_a_dish' } }]);
  check('cloud: a dish not in the app\'s list is ignored', !v3.sure && !v3.choice);
  const v4 = cloudVerdict(n, [{ ref: { t: 'dish', id: 'nihari' } }, { ref: { t: 'dish', id: 'haleem' } }]);
  check('cloud: two dishes for one phrase is never SURE', !v4.sure); }

// ---------- the larger mishearing list (js/food-mishear.js, optional) ----------
check('mishear list: a missing file is ignored', (await loadMishears(() => Promise.reject(new Error('no file')))) === false);
addMishearsForTest({ seekhay: 'seekh_kebab' }, [{ heard: 'sick a bob', ids: ['seekh_kebab'] }]);
check('mishear list: added entries work (sure)', ids(tierText('two seekhay')).includes('seekh_kebab'));
check('mishear list: ambiguous entries only suggest', tierText('sick a bob').sure.length === 0 && choiceIds(tierText('sick a bob').groups[0])[0] === 'seekh_kebab');

// ---------- vocabulary for the recogniser ----------
const v = buildVocab();
check('vocab: has dish names and sentences', v.phrases.some(p => p.text === 'beef nihari') && v.phrases.some(p => /^i had .*nihari/.test(p.text)));
// 106 after the 308 regional dishes (10 Dec 2026): more of the fixed hard-word list now appears in dish names.
check('vocab: about 100 hard words with pronunciations; hints capped at 100', v.terms.length >= 60 && v.terms.length <= 130 && v.hints.length <= 100 && v.terms.every(t => t.phonemes[0].length));
check('vocab: hints are the hard words, at most 100', v.hints.length <= 100 && v.hints.includes('nihari') && v.hints.includes('haleem'));
check('vocab: hash is stable and changes with the list', buildVocab().hash === v.hash && buildVocab([{ name: 'Nihari', alias: '' }]).hash !== v.hash && hashOf('a') !== hashOf('b'));
check('vocab: X-SAMPA for nihari', xsampa('nihari') === 'n I h V r\\ i', xsampa('nihari'));
check('vocab: HARD_WORDS has about 100 words', HARD_WORDS.length >= 90 && HARD_WORDS.length <= 110);
check('vocab: no-op off the iPhone app', (await prepareVocab(null)).ready === false);
{ let sent = null; const P = { prepareVocab: async d => { sent = d; return { ready: true }; } };
  const r = await prepareVocab(P);
  const data = JSON.parse(sent.data);
  check('vocab: the plugin gets hash, phrases and terms once', r.ready && data.hash === v.hash && data.phrases.length > 100 && data.terms.length > 50); }

// ---------- Gemini transcription scaffold (mocked) ----------
check('stt: off by default', voiceProvider({}) === '');
// 27 Dec 2026, deliberate (QK's AI scope): no paid voice now. A service needs its name in VOICE_STT, its own key AND the exact model approved in
// AI_APPROVALS. Before this a transcription key alone switched clips to OpenAI; that check is now the other way round.
const OK_G = 'gemini/gemini-3.1-flash-lite/stt/voice-text:2026-12-27', OK_O = 'openai/gpt-4o-mini-transcribe/stt/voice-text:2026-12-27';
check('stt: gemini needs its name, its key and its approval', voiceProvider({ VOICE_STT: 'gemini', AI_APPROVALS: OK_G }) === '' && voiceProvider({ VOICE_STT: 'gemini', GEMINI_API_KEY: 'k' }) === '' && voiceProvider({ VOICE_STT: 'gemini', GEMINI_API_KEY: 'k', AI_APPROVALS: OK_G }) === 'gemini');
check('stt: openai when chosen and approved', voiceProvider({ VOICE_STT: 'openai', OPENAI_API_KEY: 'k', AI_APPROVALS: OK_O }) === 'openai');
check('stt: a transcription key by itself sends nothing anywhere', voiceProvider({ OPENAI_TRANSCRIBE_KEY: 'k', OPENAI_API_KEY: 'k', GEMINI_API_KEY: 'k' }) === '');
check('stt: off means off, whatever keys are set', voiceProvider({ VOICE_STT: 'off', OPENAI_TRANSCRIBE_KEY: 'k', AI_APPROVALS: OK_O }) === '');
{ let call = null; const fetchFn = async (url, o) => { call = { url, o }; return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: ' beef nihari aur do roti \n' }] } }] }) }; };
  const t = await transcribeAudio(Buffer.from('abc'), 'audio/mp4', fetchFn, { env: { VOICE_STT: 'gemini', GEMINI_API_KEY: 'test-key', AI_APPROVALS: OK_G } });
  const body = JSON.parse(call.o.body);
  check('stt gemini: returns the words', t === 'beef nihari aur do roti', t);
  check('stt gemini: sends the clip and the dish hints', /generateContent$/.test(call.url) && body.contents[0].parts[1].inline_data.mime_type === 'audio/mp4' && /karahi/i.test(body.contents[0].parts[0].text));
  check('stt gemini: key in a header, not the address', call.o.headers['x-goog-api-key'] === 'test-key' && !/key=/.test(call.url)); }
// The app says whether the person is an adult; under 18 the server never uses Gemini.
{ let sent = null; const fetchFn = async (url, o) => { sent = JSON.parse(o.body); return { ok: true, json: async () => ({ text: 'x' }) }; };
  await transcribe({ size: 10, dataUrl: 'data:audio/mp4;base64,AAAA' }, { endpoint: 'https://srv/voice-text', fetchFn });
  check('app: adult is false unless said', sent.adult === false);
  await transcribe({ size: 10, dataUrl: 'data:audio/mp4;base64,AAAA' }, { endpoint: 'https://srv/voice-text', fetchFn, adult: true });
  check('app: adult true is sent', sent.adult === true); }

console.log(fails ? `${fails} FAILED` : 'voicetier: all pass'); process.exit(fails ? 1 : 0);
