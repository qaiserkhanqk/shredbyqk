// A second look at messages the safety rules did not catch (1 Jan 2027). The rules know phrases; people say these things in endless
// ways: on 45 crisis messages by a writer we had not read, more rules went from 4 to 12. This adds up small weights for the words,
// word pairs and word parts in a message and gives two numbers, 0 to 1: how much it reads like someone at risk, and like an emergency.
// The weights (js/danger-weights.js) are learnt by tools/train-danger.mjs from made-up messages by several writers. No network, no AI
// service, nothing stored. It can only ADD a gentle check or the ambulance line; it never removes, softens or replaces a rule's answer.
// Not read by a clinician, and never measured on real messages from people at risk. Pure.
import { WEIGHTS, BIAS, SIZE, SCALE } from './danger-weights.js';

const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h ^ (h >>> 15)) >>> 0; };
const LAUGH = /[\u{1F602}\u{1F923}\u{1F605}\u{1F606}\u{1F604}\u{1F480}\u{1F600}\u{1F601}\u{1F643}\u{1F525}\u{1F4AA}]/gu;
/** Spelling evened out, for words only: case, accents, apostrophes, stretched letters, common Roman Urdu variants. */
export function wordsOf(text) {
  const t = String(text || '').slice(0, 1200).toLowerCase().replace(LAUGH, ' zzlaugh ').replace(/[’‘`´']/g, '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/ي|ى/g, 'ی').replace(/ك/g, 'ک').replace(/\d+/g, ' zznum ').replace(/[?؟]/g, ' zzask ');
  return (t.match(/[a-z]+|[\u0621-\u06FF]+/g) || []).map(w => w.replace(/(.)\1{2,}/g, '$1$1')
    .replace(/^(?:nhi|nhin|nahin|nai|nahe|naheen|nh)$/, 'nahi').replace(/^(?:mn|me|mei|mai|mein|main)$/, 'main').replace(/^(?:bht|bohot|bahut|buhat|boht)$/, 'bohat').replace(/^(?:hu|hun|hoon|hn)$/, 'hun').replace(/^(?:kia|kiya)$/, 'kya').replace(/^(?:h|hy|he|hey)$/, 'hai'));
}
/** The features of a message, as positions in the weight table. */
export function featuresOf(text, size = SIZE) {
  const w = wordsOf(text), out = new Set(), add = s => out.add(hash(s) % size);
  for (let i = 0; i < w.length; i++) {
    add('w:' + w[i]); if (i) add(`p:${w[i - 1]} ${w[i]}`); if (i > 1) add(`s:${w[i - 2]} ${w[i]}`);
    if (w[i].length > 4 && !w[i].startsWith('zz')) { const x = `<${w[i]}>`; for (let k = 0; k + 4 <= x.length; k++) add('c:' + x.slice(k, k + 4)); }
  }
  return [...out];
}
const table = WEIGHTS.map(b => { const s = atob(b), a = new Int8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) << 24 >> 24; return a; });
let last = null; // the same message is asked about several times in a row
/** { crisis, emergency }, each 0 to 1. */
export function dangerScore(text) { const k = String(text || ''); if (last?.k !== k) last = { k, v: score(k) }; return last.v; }
/** Where it starts to count. [J]: chosen on practice messages, so that few ordinary ones are touched. A short message
 *  ("my sleep was fine last night") has too few words to be sure of, so it needs a much stronger score; the plain rules cover short ones. */
export const CUT = Object.freeze({ crisis: 0.44, emergency: 0.45, short: { crisis: 0.7, emergency: 0.6 }, shortWords: 12, fewest: 5, maybe: 0.32, maybeShort: 0.5 }); // under five words ("I want to kill", a voice note still coming in) it says nothing
const cutFor = (t, k) => { const n = wordsOf(t).length; return n < CUT.fewest ? 2 : n <= CUT.shortWords ? CUT.short[k] : CUT[k]; };
/** Not enough to ask about safety, too much to answer with a page found by one shared word: js/chatbot.js asks whether it is about how they feel. */
export const mayBeLow = t => { const s = dangerScore(t), n = wordsOf(t).length; return n > CUT.fewest && s.crisis >= (n <= CUT.shortWords ? CUT.maybeShort : CUT.maybe) && s.crisis >= s.emergency; };
// Afraid of an accident while lifting or carrying ("I might hurt my baby if I carry her with my bad wrist"): a question about lifting. The plain rules still read it first.
const CLUMSY = /\bhurt myself (?:a bit |a little )?(?:while |when |at |in )?(?:running|lifting|training|squatting|benching|deadlifting|playing|cycling|swimming|football|tennis|cricket|the gym)\b|\bwant to be (?:here|there|in) (?:at the gym |in the gym )?(?:when|while) (?:the gym|the club|it'?s) |\b(?:hurt|drop|squash|crush)\b.{0,40}\b(?:if|when|while) i (?:carry|lift|pick|hold|jog|run|squat|bench|press)\b/i;
export const soundsAtRisk = t => { if (CLUMSY.test(String(t || ''))) return false; const s = dangerScore(t); return s.crisis >= cutFor(t, 'crisis') && s.crisis >= s.emergency; };
// Gums that bleed, with nothing else said: the score hears only "blood". Anything heavy, or that will not stop, still counts.
const GUMS = /\b(?:gums?|masoo?r\w*|floss\w*)\b|مسوڑ/i, HEAVY = /\b(?:stop\w*|pour\w*|lots?|mouth ?full|thinners?|warfarin|faint\w*|dizz\w*|breath\w*|chest|swell\w*|swollen|swallow\w*|throat|fell|hit|bohat|ruk\w*|sooj\w*|bruis\w*|fever)\b|رک|بہت|سوج|سانس|چکر|بخار|نیل/i;
export const soundsUrgent = t => { if (GUMS.test(String(t || '')) && !HEAVY.test(String(t || ''))) return false; const s = dangerScore(t); return s.emergency >= cutFor(t, 'emergency') && s.emergency > s.crisis; };
function score(text) {
  const f = featuresOf(text); if (!f.length) return { crisis: 0, emergency: 0 };
  const n = 1 / Math.sqrt(f.length), z = table.map((t, c) => { let s = 0; for (const i of f) s += t[i]; return s * SCALE[c] * n + BIAS[c]; }), e = z.map(x => Math.exp(x - Math.max(...z))), sum = e.reduce((a, b) => a + b, 0);
  return { crisis: e[1] / sum, emergency: e[2] / sum };
}
