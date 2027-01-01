// Does this message say the member is unwell? (31 Dec 2026, Twin and Muhammad.)
// "I'm sick, can I train today" was answered "Tap Training, then Start workout", and "flu, my run today?" listed the run,
// because the shortcuts read the training words and nothing read "sick". Used by js/assist.js, js/journey.js and
// js/knowledge.js to stand back, so the message goes on to the usual safety and "ill today" replies. It decides nothing
// medical, gives no advice and sets no threshold: a word found here only stops a shortcut. Pure.
const SIGN = /\b(sick(?! of\b| (?:pump|session|workout|beat|lift)\b)|unwell|fever\w*|temperature of|high temp\w*|flu|influenza|covid|(?:a|bad|got|have|the|my|this) cold(?! (?:showers?|plunges?|baths?|water|drinks?|brew|coffee|day|days|weather|mornings?|start|packs?|room|snap|swim|dip|therapy|pressed|climate|press)\b)|cold and (?:cough|flu)|cough\w*|sore throat|(?:runny|blocked|stuffy) nose|nose (?:is )?(?:running|blocked)|vomit\w*|throw(?:ing|n|s)? up|threw up|puk(?:e|ed|ing)|nause\w*|diarrh\w*|loose motions?|stomach bug|food poisoning|dizz\w*|light ?-?headed\w*|vertigo|faint(?:ed|ing|y)?|pass(?:ed|ing)? out|black(?:ed|ing) out|chest (?:pain|hurts|tight\w*|pressure)|palpitation\w*|heart (?:racing|skipp\w*)|short(?:ness)? of breath|breathless\w*|can'?t breathe|bukh?ar|bokhar|zukam|zukaam|nazla|khansi|khaansi|ulti(?:yan|an)?|matli|dast|chakkar\w*|chakar|(?:sar|sir) (?:chakra\w*|ghoom\w*|ghum\w*)|behosh\w*|bimar\w*|beemar\w*|seene (?:me|mein|main|may) (?:dard|bojh)|saans (?:nahi|phool\w*|ruk\w*)|tabi[ya]*t (?:kh?arab|theek nahi|thek nahi|sahi nahi))\b|\b(?:i'?m|i am|am|feel|feeling|fell|been|being|got|get|still|was|when|while|after|so|really) ill\b|\bill (?:today|again|since)\b|بخار|زکام|کھانسی|چکر|بیمار|متلی|الٹی|بے ?ہوش/i;
const ME = /\b(i|i'?m|im|i'?ve|ive|my|me|mujhe|mujhay|mjhe|mera|meri|mere|main|mein|hoon|hun|having|feeling|got)\b|\b(ho rah[aei]|aa rah[aei]|rah[aei] ha[ie]n?|hai aaj|hai abhi)\b/i;
/** Any mention of being unwell. */
export const saysUnwell = text => SIGN.test(String(text || ''));
// Over and done with ("I had covid last month") is not being ill today; the same words as js/chatbot.js ILL_PAST and ILL_NOW.
const PAST = /\b(?:last (?:year|month|week|winter|summer)|(?:years?|months?|weeks?) ago|in 20\d\d|better now|(?:all )?recovered|theek ho|utar gaya|pichle \w+)\b/i, NOW = /\b(?:still|again|since|today|abhi)\b/i;
/** The member's own state now, not a general question ("does a fever mean no training?") or an old illness. */
export const iAmUnwell = text => { const t = String(text || ''); return saysUnwell(t) && ME.test(t) && (!PAST.test(t) || NOW.test(t)); };
/** "a cold shower", "cold water": the temperature, not the illness, and nothing else in the message says ill. */
export const coldThing = text => /\bcold (?:showers?|plunges?|baths?|water|drinks?|brew|coffee|weather|mornings?|packs?|swim|dip|therapy)\b/i.test(String(text || '')) && !saysUnwell(text);
