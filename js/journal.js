// "I've been having a ginger shot every morning. Can I track that?" (1 Jan 2027): reads the item to add to the member's own
// daily list (js/daytags.js custom tags). Pure: no network, no storage. The chat asks the safety check (preRoute) first, and a
// medicine, alcohol, a drug or self-harm is never an item here, typed or added by button. tests/journal.test.mjs.
const NEVER = new RegExp('\\b(?:' + [
  // medicines
  'medicines?', 'medications?', 'meds?', 'dawa\\w*', 'dawai\\w*', 'goli(?:yan)?', 'pills?', 'tablets?', 'capsules?', 'injections?', 'inject\\w*', 'doses?', 'prescri\\w*', 'antibiotics?', 'antidepress\\w*', 'painkillers?', 'panadol', 'paracetamol', 'acetaminophen', 'tylenol', 'ibuprofen', 'brufen', 'advil', 'aspirin', 'disprin', 'naproxen', 'diclofenac', 'metformin', 'insulin', 'ozempic', 'wegovy', 'mounjaro', 'semaglutide', 'tirzepatide', 'statins?', 'thyroxine', 'beta.?blockers?', 'xanax', 'valium', 'ritalin', 'adderall', 'tramadol', 'codeine', 'inhalers?',
  // alcohol
  'alcohol\\w*', 'beers?', 'wines?', 'whisk(?:e)?y', 'vodka', 'gin', 'rum', 'tequila', 'champagne', 'cocktails?', 'booze', 'drunk', 'hangover', 'sharab\\w*',
  // drugs and nicotine
  'drugs?', 'weed', 'cannabis', 'marijuana', 'hash(?:ish)?', 'charas', 'bhang', 'ganja', 'cocaine', 'heroin', 'mdma', 'ecstasy', 'opium', 'afeem', 'meth', 'ketamine', 'steroids?', 'sarms?', 'clen\\w*', 'hgh', 'testosterone', 'trt', 'peptides?', 'fat.?burners?', 'vap(?:e|es|ing)', 'cigar\\w*', 'smok\\w*', 'nicotine', 'sheesha', 'shisha', 'hookah', 'naswar', 'snus',
  // self-harm and eating problems
  'cut(?:ting)? (?:myself|my)', 'hurt(?:ing)? myself', 'harm\\w*', 'suicid\\w*', 'kill\\w*', 'burn(?:ing)? myself', 'vomit\\w*', 'throw(?:ing)? up', 'purg\\w*', 'laxatives?', 'diuretics?', 'starv\\w*', 'not eating', 'skip(?:ping)? meals?', 'binge\\w*'].join('|') + ')\\b', 'i');
// What the app already records somewhere else, or words that name nothing.
const ELSEWHERE = /^(?:body ?)?(?:weight|sleep|steps?|calories|kcal|macros?|protein|carbs|fat|water|food|meals?|breakfast|lunch|dinner|snacks?|period|cycle|mood|stress|workouts?|training|exercise|gym|runs?|running|walks?|walking|progress|goals?|habits?|heart ?rate|blood pressure|blood sugar|glucose|bp|hrv|recovery|pain|symptoms?|injury|skin|hair|lifts?|weights|everything|things?|stuff|something|that|this|it|these|those|them|time|day|week|myself|me|journal|wazan|neend|khana|pani)$/i;
const OFTEN = /\b(?:every|each) (?:single )?(?:day|morning|evening|night|afternoon)\b|\b(?:daily|everyday|roz(?:ana)?|har (?:roz|subah|raat|shaam|din))\b/i;

/** May this name be a daily item? */
export const allowed = label => { const t = String(label || '').trim(); return /\p{L}{2}/u.test(t) && t.length <= 30 && !NEVER.test(t); };
const clean = s => { const t = String(s || '').replace(OFTEN, ' ').replace(/\b(?:in|to|on|into) (?:my|the) journal\b/i, ' ').replace(/\b(?:please|too|as well|now|from now on|for me)\b/gi, ' ').replace(/^[\s,]*(?:(?:my|a|an|the|some|one|when i have|whether i have|if i have|having|drinking|eating|taking|doing)\s+)+/i, '').replace(/[?.!,]+/g, ' ').replace(/\s+/g, ' ').trim(); return t && t[0].toUpperCase() + t.slice(1); };

/** → null, or { label }. */
export function journalOf(text) {
  const t = String(text || '').trim(); if (!t || t.length > 160 || NEVER.test(t)) return null;
  const often = OFTEN.test(t), book = /\bjournal\b/i.test(t); let m, got = null;
  if ((m = /\bi(?:'ve| have)? (?:been )?(?:started )?(?:having|have|drinking|drink|eating|eat|taking|take|doing|do|using)\s+([^.,?!]+)[.,?!\s]+(?:and )?(?:can|could|may|please|i want|i'd like|how)\b.*\b(?:track|log|journal)\b/i.exec(t)) && often) got = m[1];
  else if ((m = /^(?:kya )?(?:main |mein |mai )?(.+?) (?:ko )?track (?:kar\w*|karna)\b/i.exec(t))) got = m[1];
  else if ((m = /^(?:hey |hi |salam )?(?:muhammad,? )?(?:please )?(?:(?:can|could|may) (?:i|you|we) |i(?:'d| would)? (?:want|like) to |help me )?(?:please )?(?:start(?:ing)? )?(?:to )?(track|log|add|note|record)(?:ing)? (.+)$/i.exec(t)) && (m[1].toLowerCase() === 'track' || book || (often && m[1].toLowerCase() === 'log'))) got = m[2];
  if (!got) return null;
  const label = clean(got);
  if (!allowed(label) || ELSEWHERE.test(label) || label.split(' ').length > 5 || /\b(?:how|what|why|where|of)\b/i.test(label)) return null;
  return { label };
}
/** What Muhammad says before anything is added. */
export const journalReply = (j, lang = 'en') => (lang === 'en' ? `Yes. I'll put "${j.label}" in your journal: one tap on the days you have it. Shall I add it?` : `Ji haan. Main "${j.label}" aap ke journal mein daal deta hun: jis din ho, bas ek tap. Add kar dun?`);
