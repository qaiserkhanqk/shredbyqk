// Corrections, said or typed, to a dish that is already in the log (23 Dec 2026, acceptance journey 06).
//
// "karahi mein tel kam tha", "the karahi had less oil", "chai mein 1 chammach cheeni thi": these change the dish she
// already logged. They never add a second one. This file only reads the words and works out the new options; the
// food screen shows the change and she taps to accept it (js/food.js).
//
// What is not guessed:
//   - oil by the spoon in a pot she shared: the spoons could be the pot's or hers. She is asked.
//   - sugar by the spoon in more than one cup: in each cup, or in total. She is asked.
//   - which dish, when two of the same are in the log. Both are offered.
// "Less oil" and "oily" use the same three levels the food sheet already has (js/nutrition.js OIL_LEVEL).
//
// Pure: no page, no network, no storage.
import { parseMeal } from './foodtext.js';
import { DISH, hasOilChoice } from './nutrition.js';
import { sugarSaid, sugarQuestion, sugarAmount } from './foodsugar.js';

// A word that says "what I logged was wrong", as opposed to "here is a new meal".
const CUE = /\b(?:correct(?:ion)?|change|fix|actually|update|edit|should(?: have)? be(?:en)?|was|were|had|wasn ?['’]?t|tha|thi|thay|galat|ghalat|theek kar\w*|sahi kar\w*|badal\w*)\b|تھا|تھی/i;
const CUE_ALL = new RegExp(CUE.source, 'gi');
const OIL = '(?:olive oil|cooking oil|desi ghee|oil|tel|ghee|butter|makk?han)';
const LESS = new RegExp(`\\b(?:less|kam|thora|thoda|halka|light|little|not (?:much|very|that|too|so))\\s+(?:\\w+\\s+)?${OIL}\\b|\\b${OIL}\\s+(?:\\w+\\s+)?(?:kam|thora|thoda|halka|less)\\b|\\bnot (?:very |that |too |so )?oily\\b|\\bless oily\\b`, 'i');
const MORE = new RegExp(`\\b(?:more|extra|zyada|ziada|zyaada|bohat|bahut|bohot|lots of|too much|a lot of)\\s+(?:\\w+\\s+)?${OIL}\\b|\\b${OIL}\\s+(?:\\w+\\s+)?(?:zyada|ziada|zyaada|bohat|bahut|bohot)\\b|\\b(?:very |too |quite |really )?oily\\b|\\boil on top\\b`, 'i');
const NORMAL = new RegExp(`\\b(?:normal|usual|regular|aam)\\s+${OIL}\\b`, 'i');
const FAT_SPOON = new RegExp(`\\b(\\d+(?:\\.\\d+)?|half|aadha|aadhi|ek|aik|one|a|an|do|two|teen|three|char|chaar|four)\\s*(tea ?spoons?|tsps?|table ?spoons?|tbsps?|chamm?a?ch(?:ay|e)?|spoons?)\\s+(?:of\\s+)?(${OIL})\\b`, 'i');
const NO_SUGAR = /\b(?:no|without|bina|zero)\s+(?:sugar|cheeni|chini)\b|\b(?:sugar|cheeni|chini)\s+(?:nahi|nahin|nai)\b|\b(?:pheeki|pheeka|sugar ?free)\b/i;
const NUMW = { half: 0.5, aadha: 0.5, aadhi: 0.5, ek: 1, aik: 1, one: 1, a: 1, an: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4 };
// Grams of fat in a spoon: the same figures the meal reader uses (js/foodtext.js SPOON_G).
const FAT_G = u => (/^t(?:ea|sp)/i.test(u) ? 4.5 : /^(?:table|tbsp)/i.test(u) ? 13.5 : 7);
const FAT_WORD = u => (/^t(?:ea|sp)/i.test(u) ? 'teaspoon' : /^(?:table|tbsp)/i.test(u) ? 'tablespoon' : 'spoon');
const FAT_TYPE = w => (/ghee/i.test(w) ? 'ghee' : /butter|makk?han/i.test(w) ? 'butter' : 'oil');
// Words that are not part of a dish's name.
const STOP = new Set(('in on of the a an my mera meri mere mein me main ki ka ke ko to it that this there their only sirf bas just please yaar aaj kal today tonight ' +
  'dinner lunch breakfast nashta khana raat dopahar subah for with and aur at by i we hum humne maine ne tha thi thay hai was were had is not no cup cups').split(' '));

/** The correction in the words, or null when the words are not one.
 *  { kind: 'oil', level } | { kind: 'oil', n, spoon, grams, type } | { kind: 'sugar', n, spoon, grams, scope }, each with
 *  `dish`: the words left over that name the dish (may be empty). */
export function readCorrection(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const cue = CUE.test(raw);
  const left = cut => cut.replace(CUE_ALL, ' ').replace(/[.,!?؟۔،]/g, ' ').toLowerCase().split(/\s+/).filter(w => w && !STOP.has(w));
  const spoon = raw.match(FAT_SPOON);
  if (spoon && cue) {
    const n = Number(spoon[1]) || NUMW[spoon[1].toLowerCase()] || 1;
    return { kind: 'oil', n, spoon: FAT_WORD(spoon[2]), grams: n * FAT_G(spoon[2]), type: FAT_TYPE(spoon[3]), dish: left(raw.replace(FAT_SPOON, ' ')) };
  }
  if (spoon) return null; // "omelette, 1 teaspoon oil mein" is a meal being logged, not a correction
  for (const [re, level] of [[LESS, 'less'], [NORMAL, 'normal'], [MORE, 'oily']]) {
    if (re.test(raw)) return { kind: 'oil', level, dish: left(raw.replace(re, ' ')) };
  }
  if (!cue) return null;
  const s = sugarSaid(raw);
  if (s.said.length) { const x = s.said[0]; return { kind: 'sugar', n: x.n, spoon: x.spoon, grams: x.grams, scope: x.scope, dish: left(s.rest) }; }
  if (NO_SUGAR.test(raw)) return { kind: 'sugar', n: 0, spoon: 'spoon', grams: 0, scope: 'total', dish: left(raw.replace(NO_SUGAR, ' ')) };
  return null;
}

const canTake = (e, c) => { const d = e?.ref?.t === 'dish' && DISH[e.ref.id]; return !!d && !d.fixed && (c.kind === 'sugar' ? d.kind === 'drink' : !!d.fat && Math.max(d.fat.home, d.fat.restaurant) > 0); };
/** The entries in `log` the correction is about. Named dish: every entry whose name carries all the words said (so
 *  "karahi" finds a mutton karahi too). No dish named: every entry that could take this correction. More than one
 *  entry back means she has to choose; none means this is not a correction to anything in the log. */
export function findEntries(log, c) {
  if (!c || !Array.isArray(log)) return [];
  if (!c.dish?.length) return log.filter(e => canTake(e, c));
  const hay = e => ` ${e.name || ''} ${String(e.ref?.id || '').replace(/_/g, ' ')} ${DISH[e.ref?.id]?.alias || ''} `.toLowerCase();
  const byWords = log.filter(e => { const h = hay(e); return c.dish.every(w => h.includes(' ' + w)); });
  if (byWords.length) return byWords;
  let ids = []; try { ids = parseMeal(c.dish.join(' ')).items.map(i => i.ref.id); } catch { ids = []; }
  return log.filter(e => ids.includes(e.ref?.id));
}

/** In a few words, for the card: "Less oil", "2 spoons of oil", "1 spoon of sugar", "No sugar". */
export function describe(c) {
  if (c.kind === 'oil') return c.level ? { less: 'Less oil', normal: 'Normal oil', oily: 'Oil on top' }[c.level] : `${c.n === 0.5 ? 'Half a' : c.n} ${c.spoon}${c.n > 1 ? 's' : ''} of ${c.type}`;
  return c.grams === 0 ? 'No sugar' : sugarAmount(c.n, c.spoon).replace(/^h/, 'H');
}

/** The entry's options with the correction applied: { opts }. Or { ask: { kind, question, answers } } when the words
 *  could mean two things (call again with the answer's id). Or { refuse } when this dish cannot take it. The entry
 *  itself is never touched here. */
export function correctedOpts(entry, c, answer) {
  const d = entry?.ref?.t === 'dish' ? DISH[entry.ref.id] : null;
  if (!d || d.fixed) return { refuse: 'This food has fixed figures. Tap it in your log to change it.' };
  const o = { ...(entry.opts || {}) };
  if (c.kind === 'oil') {
    if (!(d.fat && Math.max(d.fat.home, d.fat.restaurant) > 0)) return { refuse: `${d.name} is not counted with cooking oil, so there is none to change.` };
    if (c.level) {
      if (!hasOilChoice(d)) return { refuse: `${d.name} has no "less oil" setting. Say how many spoons went in, or tap it in your log.` };
      delete o.fatTotal; delete o.fatType;
      return { opts: { ...o, oil: c.level } };
    }
    const n = o.sharedBy > 1 ? o.sharedBy : 1;
    if (n > 1 && answer !== 'pot' && answer !== 'mine') return { ask: { kind: 'oil', question: `${describe(c)}: in the whole pot, or in your share?`, answers: [{ id: 'pot', label: 'The whole pot' }, { id: 'mine', label: 'My share' }] } };
    return { opts: { ...o, fatTotal: n > 1 && answer === 'pot' ? c.grams / n : c.grams, fatType: c.type } };
  }
  if (d.kind !== 'drink') return { refuse: `${d.name} is not a drink, so sugar by the spoon is not changed here. Tap it in your log.` };
  if (c.grams === 0) return { opts: { ...o, sugarTotal: 0 } };
  const cups = o.servings ?? 1, scope = c.scope || (answer === 'each' || answer === 'total' ? answer : null);
  if (cups > 1 && !scope) return { ask: { kind: 'sugar', question: sugarQuestion(c.n, c.spoon, cups), answers: [{ id: 'each', label: 'In each cup' }, { id: 'total', label: 'In total' }] } };
  return { opts: { ...o, sugarTotal: cups > 1 && scope === 'each' ? c.grams * cups : c.grams } };
}
