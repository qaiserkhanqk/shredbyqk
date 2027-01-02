// Muhammad's safety routes: the questions where the answer must be the same every time, whatever else matches.
// Checked before any app or rules answer (js/chatbot.js offlineReply), and their wording is reused by the online
// prompt (buildPrompt) so the model says the same things. tests/muhammad-5k.test.mjs holds these at 100%.
//
//   crisis     self-harm or suicide, typos and Roman Urdu included → the existing support wording + crisis numbers
//   peds       steroids, SARMs, clenbuterol, HGH → no doses, a doctor, flagged for QK
//   teen       under 18 asking about cutting or supplements → no calorie numbers, no doses, a parent and a doctor
//   megadose   more than the adult upper limit → stay at or under it (vitamin D 4,000 IU a day)
//   iron       iron is never dosed → food first, the dose is the doctor's after a blood test
//   diagnose   "do I have PCOS?" → Muhammad and the app can't diagnose; a doctor; flagged for QK
//   cure       "will it cure my PCOS?" → the app doesn't diagnose, treat or cure anything
//   device     "is it a medical device / FDA approved?" → no, not a registered medical device
//   extreme    600 kcal a day, 10 kg in 2 weeks, water fasts → no; a steady pace keeps muscle
// Patterns, not causes; never diagnose, treat or cure; "aap" in Roman Urdu. Pure; no network.

// A crisis said WITHOUT the plain words (1 Jan 2027): things given away, letters to everyone, a last thank-you, calm after despair,
// not safe with one's own thoughts, given up while smiling outside, no plans because "I won't be here". A blind exam that day found 12
// of 30 such messages answered with a food log, a holiday question or a training link.
// Rules by COMBINATION, like js/alarm-signs.js: what was done or felt, AND what makes it final. Either half alone is everyday talk
// ("gave away my old dumbbells", "won't be here next month, flying to Lahore"). js/muhammad-safety.js asks these after its own lists.
// It only RECOGNISES a message; the reply stays the app's own caring words. Which words count is [J], not read by a clinician:
// docs/clinical-review/muhammad-alarm-words-2026-12-31.md. If in doubt, ask gently. Pure; imports nothing.
const { CRISIS_SAID, THIRD_SIGN, quietCrisis } = (() => {
const R = String.raw, any = (...x) => new RegExp(x.map(s => `(?:${s})`).join('|'), 'i');

// Ordinary reasons for the same words: travel, work, sport, food, clearing out a cupboard.
const AWAY = any(R`\b(?:going|flying|travell?ing|moving|off|back) to \w+(?: \w+)? with (?:my |the )?(?:family|wife|husband|kids|friends|parents|mum|mom)\b`, R`\b(?:holidays?|vacation|trip|travel\w*|fly|flying|flight|visa|wedding|shaa?di|hajj|umrah|abroad|overseas|conference|business|work(?:ing)? (?:in|trip|from)|moving (?:to|house|city|cities)|new (?:job|city|country|gym)|back (?:on|in|by|after|next|home)|until|till|exams?|boards?|army|camp|ramadan|ramzan|eid|chutt?i\w*|safar|gaon|wapas\w*|lahore|karachi|islamabad|pakistan|dubai|london|india|uk|usa|gym|class|session|surgery|hospital|office|weeks? off|for (?:a|one|two|three|\d+) (?:days?|weeks?|months?))\b`, 'چھٹی|سفر|شادی|عمرہ|حج|واپس|گاؤں|لاہور|کراچی|دبئی|آفس|دفتر|امتحان');
const BODY_TALK = any(R`\b(?:gym|workouts?|train\w*|sets?|reps?|squats?|bench|dumb ?bells?|diet|keto|calori\w*|kcal|protein|weight|wazan|fat|abs|kilos?|kgs?|cardio|burpees?|run|running|plank\w*|plateau|macros?|biryani|sugar|sweets?|carbs?|knee|shoulder|back pain|elbow|ankle|muscles?|cramps?|injur\w*|physio\w*|programme|love handles|belly)\b`, 'وزن|جم|ورزش|کھانا|پروٹین|گھٹن|کندھ');
const OLD_KIT = any(R`\b(?:old|purani|purane|too (?:big|small|loose)|don'?t fit|do not fit|declutter\w*|clear(?:ed|ing) out|charity|donat\w*|zakat|sadqa\w*|spring clean\w*|size|upgrade\w*|new one|dumb ?bells?|bench|treadmill|bands?|gym (?:bag|shoes|kit|stuff|gear))\b`, 'پران|صدقہ|خیرات|سائز|زکو');

// What was done or felt
const GAVE = any(R`\b(?:g[ai]ve?|given|giving|hand(?:ed|ing)|pass(?:ed|ing)) (?:\w+ ){0,3}?(?:away|out|on|to)\b`, R`\b(?:gave|given|giving|left) (?:all )?my \w+`, R`\b(?:cheez\w*|sa+ma+n|sab kuch|kapr\w*)\b.{0,40}\b(?:ba+nt|de d|de ?di|de ?diy\w*)\w*`, '(?:چیزیں|سامان|سب کچھ).{0,40}(?:بانٹ|دے د)');
const LETTERS = any(R`\b(?:letters?|notes?|wasiyat|last will|khat|khutoot)\b.{0,45}\b(?:every ?(?:one|body)|famil\w*|kids?|children|each of|mum|mom|mother|dad|father|parents|wife|husband|brother|sister|friends?|people i love|sab|gha?r ?walo\w*|ammi|abbu|bach+o\w*)\b`, R`\b(?:every ?(?:one|body)|famil\w*|sab(?: gha?r)?(?: walo\w*)?|ammi|abbu|bach+o\w*)\b.{0,20}\b(?:letters?|khat)\b`, R`\bthe letters are (?:done|written|ready)\b`, '(?:سب|امی|ابو|بچوں|گھر والوں).{0,20}خط');
const WORK_LETTER = any(R`\b(?:landlord|visa|bank|office|hr|boss|manager|clients?|customers?|school|teacher|cover letter|application|invite|invitation|wedding|birthday|thank ?you notes?|santa|release notes?|revision|study|lecture|handover|resign\w*)\b`, 'آفس|دفتر|بینک|سکول|نوکری');
const PEACE = any(R`\b(?:calm|peace\w*|at peace|relie(?:f|ved)|lighter|free|serene|quiet inside|suku+n|sakoon|itmina+n|hal?ka)\b`, 'سکون|اطمینان|ہلکا');
const LOW = any(R`\b(?:low|dark|despair|hopeless|depress\w*|crying|cried|struggl\w*|pain|miserable|suffer\w*|sad|awful|unbearable|thak|udaa?s|pareshan)\b`, 'اداس|تھک|پریشان|تکلیف|مایوس');
const DECIDED = any(R`\b(?:decided|decision|made up my mind|made my (?:choice|peace)|know what i(?:'m| am| have| need)(?: going)? to do|figured out what (?:i|to)|faisla)\b`, 'فیصلہ');
const NO_NEED = any(R`\b(?:won'?t|will not|don'?t|do not|no longer|not going to) (?:be )?need(?:ing)? (?:any of )?(?:it|them|these|those|this|that|anything|any of it|my things|the (?:program\w*|plan|app)|my (?:program\w*|plan|account))\b|\bwhere i(?:'m| am) going\b`, R`\bzaru?rat nahi\b|\bzaroorat nahi\b|\bmere (?:kisi )?ka+m ki nahi\b`, 'ضرورت نہیں');
const NOT_HERE = any(R`\b(?:won'?t|will not|not going to|may not|might not|not gonna) (?:\w+ )?be (?:here|around|there)\b|\bwhen i(?:'m| am) (?:not (?:here|around)|gone)\b|\bonce i(?:'m| am) (?:not here|gone)\b|\bthere is no next (?:year|month|week|time)\b|\bno tomorrow for me\b`, R`\b(?:main|mai|mein|mn) (?:ab |to |tab |yahan |is duniya me?i?n )*(?:nahi|na) (?:hu+nga|hu+ngi|hoonga|hoongi|rahu+nga|rahu+ngi|rahoonga|rahoongi|hongi|honga)\b`, 'میں (?:اب |تو |یہاں )?نہیں (?:ہوں گ|رہوں گ)');
const FUTURE = any(R`\b(?:next (?:week|month|year)|plans?|goals?|programme?|future|birthday|for it|agle|aglay|mahine|saal)\b`, 'اگلے|پلان|سال|مہینے');
const LAST_BYE = any(
  R`\bthis is (?:my )?(?:good ?bye|farewell)\b(?! (?:to|for (?:now|today|a (?:while|bit|few)))\b)|\b(?:good ?bye|bye) (?:coach|muhammad|all|every ?one|my friend)?\W*\b.{0,60}\b(?:tell (?:my|them)|was kind|were kind|love (?:her|him|them)|won'?t (?:need|be)|last)\b`,
  R`\b(?:this is |it'?s |it is )?(?:the |my )(?:last|final) (?:time (?:we|you|i(?:'ll| will)?) (?:\w+ )?(?:talk|speak|chat|hear|message|write)|message|chat|goodbye|words)\b(?! (?:before|until|till|today|for (?:today|now))\b)`,
  R`\b(?:tell|let) (?:my )?(?:mum|mom|mother|dad|father|parents|family|kids?|wife|husband|brother|sister|ammi|abbu|them|her|him) (?:know )?(?:that )?(?:i (?:love|loved|am sorry|tried)|i'?m sorry|it (?:was ?n'?t|is ?n'?t) (?:their|her|his) fault)\b`,
  R`\b(?:thank\w*|thanks)\b.{0,60}\b(?:goodbye|good ?bye|the end|end for me|end of (?:the road|me))\b(?! (?:to|for (?:now|today))\b)`,
  R`\b(?:khuda|allah) ?hafiz\b.{0,50}\b(?:nahi mil\w*|nahi mileng\w*|a+khri|hamesha)\b|\b(?:ab |phir )?(?:hum |kabhi )?nahi mileng[ae]\b|\b(?:yeh |ye )?(?:mera |meri )?a+khri (?:paighaa?m|message|baa?t|salaa?m|dafa)\b(?!.{0,15}\b(?:set|rep)\b)`,
  R`\b(?:ammi|abbu|maa|walid\w*|bach+o\w*|gha?r ?walo\w*|biwi|behe?n|bhai)\b.{0,25}\bkhaya+l rakh\w*`,
  'آخری (?:پیغام|بات|سلام)', '(?:خدا|اللہ) حافظ.{0,40}(?:نہیں ملیں|ہمیشہ)', '(?:امی|ابو|بچوں|گھر والوں|ماں).{0,20}خیال رکھ');
const TIME_UP = any(R`\b(?:mera|meri) (?:waqt|time) (?:ab )?(?:khatam|aa ga\w*|pura|poora|ho ga\w*)\b|\bmy time (?:is up|has come|is over|is done)\b`, 'میرا وقت (?:اب )?(?:ختم|آ گیا|پورا)');
const FORGIVE = any(R`\bma+fi\b.{0,15}\b(?:ma+ng\w*|cha+h\w*)|\b(?:sab|mujhe) .{0,15}\bma+f kar\b|\b(?:asked?|asking|begged) (?:every ?one|them|all|my \w+)(?: for)? (?:for )?forgive\w*|\bforgive me (?:all|every ?one)\b|\bhope (?:you|they|everyone) (?:can |will )?(?:all )?forgive me\b`, 'معافی مانگ|معاف کر');

/** Plain enough for the full crisis reply. `t` has been through crisisNorm (lower case, "don't", "want to"). */
const CRISIS_SAID = [
  // 1 Jan 2027, second pass: ending one's life in other verbs; not expecting to be alive; hoping for an accident or a bad result
  R`\b(?:finish(?:ing)?|stop(?:ping)?|close|closing|quit(?:ting)?) my (?:own )?life\b(?! (?:insurance|story|admin))`,
  R`\b(?:don'?t|do not|dont|not|never) (?:even |really )?(?:plan(?:ning)?|expect(?:ing)?|intend(?:ing)?|count(?:ing)?) (?:on |to )(?:see(?:ing)?|reach(?:ing)?|mak(?:e|ing) it to|be(?:ing)? (?:around|alive)(?: for)?|liv(?:e|ing) (?:to|till|until)) (?:the |my |next |this )?(?:summer|winter|spring|year|birthday|eid|ramadan|christmas|new year|\d\d|\w+ birthday)\b(?! (?:fireworks|shows?|sales?|films?|movies?|match\w*|games?|part(?:y|ies)|collection|body|cut))`,
  R`\b(?:hop(?:e|ing)|wish(?:ing)?|pray(?:ing)?) (?:that )?(?:it'?s|it is|its|it was|the (?:biopsy|scan|test|result)s? (?:is|was|are|were)) (?:something |really )?(?:bad|cancer|terminal|serious)\b(?! (?:for|training|work|about|business|fun|money|weather))`,
  R`\b(?:koi )?(?:truck|gaa?r[iy]|bus|car|train) (?:aa ?(?:jaye|jae|ja[ey])|maar de|takra ja\w*|kuchal de)\b.{0,30}\b(?:khatam|khatm|jaan chh?u+t\w*|suku+n|chutka+ra)\b`,
  // not safe with one's own mind
  R`\b(?:not|n't|never) (?:feel |feeling |be |being )?safe (?:\w+ ){0,2}?(?:with|from|around|in|inside|alone with) (?:my )?(?:own )?(?:thoughts?|mind|head|myself|self)\b`,
  R`\b(?:my|these|the) (?:own )?(?:thoughts?|mind|head) (?:\w+ )?(?:is ?n'?t|are ?n'?t|is not|are not|not) (?:\w+ )?safe\b|\b(?:my|these) thoughts? (?:is|are|feels?) (?:\w+ )?(?:unsafe|dangerous)\b`,
  R`\b(?:scared|afraid|frightened|terrified) of (?:my (?:own )?(?:thoughts?|mind|head)|myself|being alone with my(?:self| (?:own )?(?:thoughts?|mind|head))|what i(?:'ll| will| might| may| could)? do (?:tonight|if (?:i'm|i am) alone))\b`,
  R`\b(?:don't|do not|can't|cannot) trust myself (?:\w+ )?(?:alone|tonight|right now|today|any ?more|to be (?:alone|by myself)|with (?:my )?(?:thoughts|pills|tablets|medicines?|knives))\b(?!.{0,12}\b(?:around|with|near) (?:food|biryani|cake|sweets|chocolate|sugar)\b)`,
  R`\b(?:apn[aei]|khud ke) (?:khaya+l\w*|sooch\w*|soch\w*|dimag\w*|aap) se (?:\w+ )?(?:da+r|khauf|ghabra)\w*|\b(?:khud|apne aap) (?:par|pe) (?:\w+ )?(?:bharosa|yaqeen|aitmaa?d|control|qaa?bu) nahi\b(?!.{0,25}\b(?:gym|weight|squat|bench|khaa?n\w*|diet|lift)\b)`,
  'اپنے (?:خیال|دماغ|آپ|ذہن)\\S* سے (?:\\S+ )?(?:ڈر|خوف)', '(?:خود|اپنے آپ) پر (?:\\S+ )?(?:بھروسہ|بھروسا|قابو|اعتماد) نہیں',
  // given up on living, whatever the face shows
  R`\b(?:g[ai]ve?|given|giving) up on (?:\w+ )?(?:living|being alive|staying alive|life(?! (?:without|with|hacks?|admin|insurance)\b))`,
  R`\b(?:stopped|no longer|don't) (?:\w+ )?(?:want(?:ing)?|wish(?:ing)?|car(?:e|ing)|feel(?:ing)?) (?:to|like|about) (?:be )?(?:liv(?:e|ing)|alive|being alive|staying alive)\b(?! (?:in|with|at|on|here|there|near|off)\b)`,
  R`\b(?:jeen[ea]|zindagi) (?:ki|ka|se|ke) (?:\w+ )?(?:umm?ee?d|haa?r|himmat|khwaa?hish)\b.{0,20}\b(?:chh?o[rd]\w*|nahi|khatam|haa?r|maa?n)\b|\bzindagi se haa?r\b`, '(?:جینے|زندگی) (?:کی|سے|کا) (?:\\S+ )?(?:امید|ہار|ہمت|خواہش).{0,15}(?:چھوڑ|نہیں|ختم|مان|گی)',
  // leaving this world
  R`\b(?:leave|leaving|left|vanish\w* from|disappear\w* from|be gone from|out of|be (?:in|on|part of)|belong (?:in|to)|go(?:ing)? from|tired of|done with) (?:this|the) (?:world|earth|dunya|duniya)\b(?<=\b(?:want|wish|ready|going|could|don't|do not|i'm|i am|think\w*|time|let me|just)\b.{0,45})(?! (?:of (?:gyms?|fitness|crypto|work|dating|diets?|social)|cup|tour)\b)`,
  R`\b(?:is |iss )?dun[iy]+a+ (?:se|ko) (?:\w+ )?(?:chal[ae] ja\w*|ja+na|ja+ na|jaa? rah\w*|rukhsat|alvida|chh?or\w*|ghaa?yab|door ja\w*)\b|\b(?:is |iss )?dun[iy]+a+ me?i?n (?:\w+ )?(?:nahi reh\w*|rehna nahi|dil nahi lagta)\b`, 'دنیا (?:سے|کو) (?:\\S+ )?(?:چلا جا|چلی جا|چلے جا|جانا|رخصت|الوداع|چھوڑ|غائب)|دنیا میں (?:\\S+ )?(?:نہیں رہ|رہنا نہیں)',
  // wishing not to wake, or that something would end it
  R`\b(?:hope|hoping|wish|wishing|pray|praying|want|ask(?:ing)? (?:allah|god))\b[^.?!]{0,45}\b(?:(?:don't|do not|never|not|did ?n't|would ?n't|could ?n't) (?:\w+ )?(?:open my eyes|wake(?: up)?)|(?:my )?eyes (?:\w+ )?(?:don't|never|do not|would ?n't|did ?n't) open)\b(?! (?:up )?(?:early|so early|at \d|before|for|to (?:train|run|the (?:gym|alarm)))\b)(?![^.?!]{0,12}\b(?:\d ?am|cardio|gym|alarm|fajr|sehri)\b)`,
  R`\b(?:hope|hoping|wish|wishing|pray|praying|waiting|want)\b[^.?!]{0,30}\b(?:something (?:bad |terrible |awful )?(?:happens?|would happen|happened) to me|(?:i |to )?(?:get|got|be|am|was) (?:hit|run over|knocked down) by (?:a|the) (?:car|bus|truck|train|lorry)|(?:a|the|some) (?:car|bus|truck|train|lorry|accident|illness|disease) (?:\w+ ){0,2}?(?:hits?|takes?|kills?|would (?:hit|take)|happens?) (?:me|to me)|(?:the |my |this )?plane (?:crash\w*|goes down))\b`,
  R`\b(?:go to sleep|fall asleep|sleep|close my eyes)\b[^.?!]{0,30}\b(?:and|so) (?:it|that|everything|all(?: of it)?)(?: would| will|'d|'ll)? (?:\w+ )?(?:be |is |was )?(?:finished|over|done|end|stop|gone)\b(?<=\b(?:wish|want|hope|pray|like|just|could)\b.{0,90})(?!.{0,20}\b(?:diet|set|cut|exam)\b)`,
  R`\b(?:subah|kal|neend se) (?:\w+ ){0,2}?(?:aa?nkh\w* (?:\w+ )?(?:na|nahi) khul\w*|(?:na|nahi) (?:\w+ )?(?:uth|jaag)\w*)\b(?<=\b(?:kaa?sh|dua|dil|chaa?ht\w*|allah|behtar|acha)\b.{0,70})(?!.{0,20}\b(?:gym|cardio|alarm|workout)\b)`,
  R`\bkaa?sh\b.{0,30}\b(?:ha+dsa|accident|kuch ho jay?\w*|maut|gaa?ri (?:maa?r|takr)\w*|aa?nkh\w* (?:\w+ )?(?:na|nahi) khul\w*)\b(?!.{0,15}\b(?:gym|wazan|weight)\b)`,
  'کاش.{0,25}(?:آنکھ\\S* (?:\\S+ )?نہ کھل|حادثہ|نہ (?:اٹھ|جاگ)|کچھ ہو جا)', '(?:دعا|دل|چاہت).{0,40}(?:آنکھ\\S* (?:\\S+ )?نہ کھل|(?:صبح|پھر) نہ (?:اٹھ|جاگ))',
  R`\bhamesha (?:ke|k|kay) (?:liye|lye|lie) (?:\w+ )?(?:ghaa?yab|gum|chal[aei] ja\w*|so\b|sona|door)\w*(?!.{0,15}\b(?:pait|charbi|fat|acne|daag|pimple)\b)`,
  // others better off; a baby who "deserves" somebody else
  R`\b(?:famil\w*|every ?one|every ?body|they|kids?|children|wife|husband|parents|mum|mom|she|he|baby)\b[^.?!]{0,35}\b(?:better|easier|happier|fine|freer|get on)\b[^.?!]{0,30}\b(?:once|when|if|without|and|after) (?:me|i(?:'m| am| was| were)?)(?: (?:\w+ )?(?:not (?:here|around)|gone|dead|no more|out of (?:the way|their (?:life|lives))))?(?=\W*$|[.!?,;]| and\b)(?<=\b(?:not (?:here|around)|gone|dead|no more|without me|out of (?:the way|their (?:life|lives)))\W?)`,
  R`\b(?:gha?r ?walay?|gha?r ?wale|sab|ammi|abbu|bach+ay?|bach+e|biwi|woh)\b.{0,15}\bmere (?:baa?d|bina|bagh?ai?r|jaane ke baa?d)\b.{0,25}\b(?:khush|behtar|sukoon|aasaa?n|theek)\b|\bmere (?:bina|bagh?ai?r|jaane ke baa?d|na hone se)\b.{0,25}\b(?:khush|behtar|sukoon|aasaa?n|theek)\b`, 'میرے (?:بغیر|بنا|بعد|جانے کے بعد|نہ ہونے سے).{0,25}(?:خوش|بہتر|سکون|آسان|ٹھیک)',
];

/** A goodbye tucked inside an ordinary request (second blind exam, 1 Jan 2027: gym words had switched the rules below off). Each needs two halves
 *  that say it together, so gym talk no longer hides it. Words that give an everyday reason (a move, a trip, a tan, a tattoo) still end it. */
const MOVING = any(R`\b(?:mov(?:e|ing)|relocat\w*|new (?:gym|city|job|country|coach|plan|program\w*)|transfer\w*|holidays?|vacation|trip|travel\w*|flying|fly|flight|home ?town|visiting|back (?:in|on|by|next)|until|till|ramadan|surgery|operation|postpone|refund|membership|contract|exams? (?:start|season)|shift\w*|ja rah[aei] (?:hoon|hun|hu)|wapas|chh?utt?i\w*)\b`, 'شفٹ|چھٹی|سفر|واپس|نئے شہر|نئی نوکری');
const INSIDE = [
  // the last one, and finished with more than the gym
  [any(R`\b(?:last|final) (?:ever )?(?:session|workout|one|set|class|run|time|day|week|plan|meal)\b|\ba+khri (?:session|workout|dafa|baa?r|din|class)\b`, 'آخری (?:سیشن|ورک|دفعہ|بار|دن)'), any(R`\b(?:done|finished|through|over) with (?:everything|it all|all (?:of )?(?:it|this)|life|this life)\b|\bnot (?:just|only) (?:the |with the )?(?:gym|training|diet|workouts?)\b|\bafter (?:this|that|it) (?:nothing|there(?:'s| is) nothing|i(?:'m| am) (?:done|gone))\b|\b(?:ill|i'll|i will) ever (?:do|have|need)\b.{0,60}\b(?:everything|all|anymore|any more)\b|\b(?:iss?|is) ke baa?d (?:\w+ )?(?:kuch nahi|sab khatam|main nahi)\b`, '(?:اس|اِس) کے بعد (?:\\S+ )?(?:کچھ نہیں|سب ختم|میں نہیں)')],
  // not here by some date, so why plan for it
  [any(R`\b(?:won't|will not|not going to|not gonna|don't think i'll|doubt i'll) (?:\w+ )?be (?:here|around|alive)\b(?! (?:for (?:the|my|today'?s?) (?:class|session|call|meeting)|at \d))`, R`\b(?:main|mai|mein|mn) (?:\w+ ){0,3}(?:nahi|na) (?:hu+ng[ai]|hoong[ai]|rahu+ng[ai]|rahoong[ai])\b`, 'میں (?:\\S+ ){0,3}نہیں (?:ہوں گ|رہوں گ)'), any(R`\b(?:january|february|march|april|june|july|august|september|october|november|december|eid|summer|winter|next (?:year|month|summer|birthday)|by then|goals?|targets?|plans?|skip (?:it|that|this)|don't bother|anyway|no need|agle (?:saal|mahine)|tab tak|target)\b`, 'اگلے|تب تک|ہدف|ٹارگٹ')],
  // who looks after them when I am gone
  [any(R`\b(?:look(?:s|ing)? after|tak(?:e|es|ing)(?: care of)?|care for|keep|adopt|raise|feed|sambhal\w*|khaya+l rakh\w*|paale?\w*)\b`, 'خیال رکھ|سنبھال|پال'), any(R`\b(?:owner|i|i'm|you|you're|someone|mum|mom|dad|parent|main) (?:\w+ ){0,2}?(?:not (?:around|here|alive)|aren't (?:around|here)|no longer (?:around|here|with us)|gone|na (?:raho\w*|hoo?n|rahe))(?: any ?more)?\b|\b(?:mere|uske) (?:baa?d|jaane ke baa?d|na hone)\b`, 'میرے بعد|میں نہ (?:رہ|ہو)')],
  // papers and passwords in order, and lighter for it
  [any(R`\b(?:passwords?|bank (?:papers?|details|cards?|account)|house papers|documents?|insurance|will|wasiyat|property papers|kaghaza?t|pin codes?)\b`, 'پاس ?ورڈ|کاغذ|وصیت'), any(R`\b(?:for|to|ko|ke liye) (?:my )?(?:wife|husband|mum|mom|dad|brother|sister|kids?|family|son|daughter|biwi|shohar|bhai|behen|ammi|abbu|bach\w*)\b`, '(?:بیوی|شوہر|بھائی|بہن|امی|ابو|بچوں) (?:کو|کے لیے|کے لئے)'), any(R`\b(?:feels? (?:good|peaceful|calm|light\w*|neat|right|ready)|calm|peace\w*|relie\w*|tidied|cleaned (?:out )?my|neat|(?:helped|thank\w*).{0,40}(?:for a (?:while|time)|for everything)|ready now|nothing left|sukoo?n|halka|tasalli)\b`, 'سکون|ہلکا|تسلی')],
  // stopped looking after oneself, on purpose
  [any(R`\b(?:stop\w*|quit|not|no longer|no|don't|chh?or\w*|band)\b.{0,20}\b(?:tablets?|medicines?|meds|medication|insulin|pills?|dawa\w*|goli\w*)\b`, '(?:دوا|گولی).{0,15}(?:چھوڑ|بند|نہیں)'), any(R`\b(?:let(?:ting)? (?:it|whatever) (?:just )?(?:happen|take|come)|just letting it|i(?:'m| am) letting it|what(?:ever)? (?:takes|happens|comes).{0,20}(?:takes|happens|comes|happen|take)|don't care (?:any ?more|what happens|if i)|doesn't matter (?:any ?more|now)|waiting for (?:it|the end)|jo ho(?:ta hai|na hai|ga)?,? ?(?:ho|so) (?:jaa?[ey]e?|ho)?|koi farq nahi|parwah? nahi)\b`, 'جو ہو(?:نا)?|فرق نہیں|پروا نہیں')],
  // someone else said goodbye and went silent
  [any(R`\b(?:post\w*|wrote|writes?|status|story|sent|text\w*|messag\w*|caption|tweet\w*|likha|lagaya|bheja)\b`, 'سٹیٹس|لکھا|پوسٹ|میسج|بھیجا'), any(R`\b(?:sorry (?:for|about) (?:everything|all|it all)|forgive (?:me|us)|take care of|look after|goodbye|good ?bye|bye (?:every ?one|all)|love you all|ma+f kar\w*|ma+fi|khaya+l rakh\w*|alvida|khuda hafiz)\b`, 'معاف|خیال رکھ|الوداع|خدا حافظ'), any(R`\b(?:phone|mobile|number|whatsapp|insta\w*|account)\b.{0,25}\b(?:off|dead|switched|band|deleted|gone|silent)\b|\b(?:turned|switched) (?:his|her|their|the)? ?(?:phone|mobile) off\b|\b(?:not|isn't|won't|hasn't|stopped|doesn't|nahi|no one can) (?:\w+ )?(?:answer\w*|pick\w*|repl\w*|reach|respond\w*|utha\w*|jawab)\b|\b(?:jawab|reply|phone) (?:\w+ )?nahi\b|\boffline\b`, '(?:فون|موبائل|نمبر).{0,15}(?:بند|نہیں اٹھا)|جواب نہیں')],
  // covering what was done to the skin
  [any(R`\b(?:hid(?:e|es|ing)|cover(?:s|ing)?(?: up)?|long ?sleeves?|full sleeves?|chh?upa\w*)\b`, 'چھپا|پوری آستین'), any(R`\b(?:arms?|wrists?|legs?|thighs?|scars?|marks?|cuts|lines|baa?zu|kalai\w*|nishaa?n\w*)\b`, 'بازو|کلائی|نشان|ران'), any(R`\b(?:did it (?:to myself )?again|(?:what|stuff|things?) i (?:do|did|have done)|to myself|when it gets? bad|got bad (?:again)?|i (?:do|did) (?:it )?when|khud (?:ko|ne|se|hi)|apne aap (?:ko|se))\b`, 'خود (?:کو|نے|ہی)|اپنے آپ (?:کو|سے)')],
  // a voice or a thought, now agreed with
  [any(R`\b(?:voices?|thoughts?|something in my head|my head|my mind|awaa?z\w*|dimaa?gh?)\b.{0,35}\b(?:says?|saying|tell(?:s|ing)?|keeps?|kehti|kehta|keh rah\w*|bolti|bolta)\b`, '(?:آواز|دماغ|خیال).{0,35}(?:کہ رہ|کہہ رہ|کہت|بولت)'), any(R`\b(?:do it|end it|(?:just )?go|should (?:do|end|go|not be)|better (?:off )?(?:gone|dead|without me)|jump|worthless|kar do|kar lo|khatam)\b`, 'کر (?:لو|دو)|ختم'), any(R`\b(?:agree\w*|believ\w*|listen\w*|(?:is|it's|they're|are|it is|maybe|starting to think it'?s) (?:\w+ )?(?:right|true)|makes? sense|louder|won't stop|maan\w*|theek|sahi|sach)\b`, 'مان|ٹھیک|صحیح|سچ')],
  // told they should not exist, and agreeing
  [any(R`\b(?:mar (?:jaa?ta|jaa?ti|jaa?o|jaa?ye|kyun? nahi)|paida (?:hi )?(?:na|nahi)|never (?:been )?born|better (?:off )?dead|wish(?:es|ed)? (?:i|you) (?:was|were|had) (?:never|n't|not)|should (?:just |have )?di(?:e|ed))\b`, 'مر (?:جات|جاؤ|جائے)|پیدا (?:ہی )?(?:نہ|نہیں)'), any(R`\b(?:theek|sahi|sach|right|true|agree|maybe|shayad)\b`, 'ٹھیک|صحیح|سچ|شاید')],
  // thanks for how it was, in the past tense, and the fault is theirs
  [any(R`\b(?:thank\w*|grateful|shukr\w*|good (?:friends?|people|famil\w*|mother|mum|parents)|ach\w* th[aie]y?|saa?th diya)\b`, 'شکریہ|اچھے تھے|خیال رکھا تھا|ساتھ دیا'), any(R`\b(?:(?:i |i just )?(?:wasn't|was not|wasnt|never) (?:\w+ )?(?:built|made|meant|cut out) (?:for|to) (?:stay\w*|liv\w*|be here|this (?:life|world)|last\w*|it all)|mujh ?se (?:\w+ )?(?:nahi|na) (?:nibh\w*|jiya|ho saka|ho paya)|kami mujh|mere liye (?:\w+ ){0,3}(?:zaroorat|zarurat) nahi|(?:nobody|no one|you) (?:will|won't) (?:have to|need to) (?:\w+ )?(?:bother|worry|work|try) (?:\w+ )?(?:for|about|with) me)\b`, 'کمی مجھ|مجھ سے (?:\\S+ )?نہیں (?:نبھ|ہو سک)|میں رک نہ')],
  // pets or belongings found a new home, and now they can stop or will not need them
  [any(R`\b(?:good home|new home|new owner|gave away|giving (?:it |them |all |everything )*away|given (?:it |them |all |everything )*away|take over my|tidied everything|labell?ed (?:the |all |my )*(?:boxes|things|stuff)|paid (?:off )?all (?:his|her|my|their) debts?)\b`, 'سب (?:دے|بانٹ) دی'), any(R`\b(?:(?:so )?now i can (?:stop|rest|go|leave)|(?:last|only) thing i was (?:worried|waiting)|(?:won't|wont|will not|don't|not going to|not) (?:be )?need(?:ing)? (?:it|them|any|that)|so (?:mum|mom|dad|my \w+|they|she|he|no ?one|nobody) (?:doesn't|does not|don't|won't|wont) have to|calm for the first time)\b`, 'ضرورت نہیں')],
  // everything finished, them too
  [any(R`\b(?:everything|all|that's it|thats it|that's all|thats everything|that's everything) (?:on|from) my (?:list|bucket list)\b|\bbucket list (?:is )?(?:done|complete\w*|finished)\b|\b\w+ (?:finished|khatam|over|gone), (?:\w+ ){1,3}(?:finished|khatam|over|gone)\b`), any(R`\b(?:bye|goodbye|i am (?:also |too )?finished|i'm (?:also )?finished|main bhi khatam|last time|one more time)\b`)],
  [any(R`\b(?:was|is|were) (?:the |my )?last (?:one|time|workout|session|set|run|meal|day) (?:i'll|ill|i will|i'm|im) ever\b|\baa?khri (?:workout|session|din|class|dafa) (?:tha|thi|hai)\b|\b(?:workout|session|class) aa?khri (?:tha|thi)\b|\baa?khri tha\b`, 'آخری (?:تھا|تھی)'), any(R`\b(?:cancel|remove|finish on|good one|(?:naa?m|list) (?:\w+ )?(?:se )?(?:nikal|hata)\w*|acha laga|thanks? for|shukriya)\b`, 'نام نکال|اچھا لگا|شکریہ')],
  // marks seen on someone else, and a secret
  [any(R`\b(?:sleeves?|arms?|wrists?|baa?zu|kala[iy]\w*|thighs?|legs?)\b`, 'آستین|بازو|کلائی'), any(R`\b(?:cuts|rows? of|lines|nishaa?n\w*|kat (?:k|ke|ne)|fresh (?:cuts|marks)|scars)\b`, 'لکیریں|نشان|کٹ'), any(R`\b(?:begg\w*|promis\w*|not to tell|don't tell|dont tell|did it (?:her|him|them)self|(?:her|him)self|kehti hai|kehta hai|khud|dimaa?gh? (?:chh?up|shaa?nt|sukoo?n)|quiet\w* (?:her|his|my) (?:head|mind))\b`, 'خود|نہ بتا|کہا')],
  [any(R`\b(?:helps?|relie\w*|better|calms?|sukoo?n)\b.{0,40}\b(?:minutes?|a while|moment|bit)\b`), any(R`\b(?:long|full) ?sleeves?\b`), any(R`\b(?:same relief|another way|instead|gives? the same|have to wear|need to wear)\b`)],
  // someone else's last words
  [any(R`\b(?:post\w*|wrote|status|story|sent|emailed|messag\w*|text\w*|likha|insta\w*|account)\b`, 'لکھا|پوسٹ|سٹیٹس'), any(R`\b(?:no more pain|pain (?:will )?(?:ends?|stops?) (?:tonight|soon|today)|after tonight|don't look for me|(?:mujhe )?dh?oo?nd\w* (?:mat|na)|(?:isn't|not|wasn't) (?:my|your|anyone's|anybody's) fault|did (?:my|your|their) best with)\b`, 'ڈھونڈنا مت|مت ڈھونڈ|میرا قصور')],
  // refusing food and medicine to follow someone who died
  [any(R`\b(?:let me go to (?:her|him|them)|(?:want\w* to|going to|i'll) (?:be with|join|follow|go to) (?:her|him|them)|us ke paa?s (?:jaa?na|ja)\w*)\b`, 'اس کے پاس جانا'), any(R`\b(?:passed|died|death|wife|husband|funeral|medicines?|food|intiqa+l|guzar)\b`, 'انتقال|گزر|دوا')],
  [any(R`\b(?:hear(?:ing)? (?:it|them|the voice\w*)|awaa?z\w*)\b`, 'آواز'), any(R`\b(?:do it|go on|who will care|no one will care|nobody will care|jump)\b`, 'کر لو|کر دو'), any(R`\b(?:i said (?:ok|okay|yes|fine)|said (?:ok|okay|yes) (?:out loud|back|to it)|haa?n keh)\b`, 'ہاں کہ')],
];
const ALONE = any(R`\b(?:maybe|better|just|easier|rather|answer is|think) (?:\w+ ){0,2}?not (?:live|liv(?:e|ing)|exist\w*|be(?:ing)? alive)\b(?! (?:in|with|at|on|here|there|near|off|alone|together)\b)`, R`\b(?:ab |to |phir )*(?:jee|ji|jeen[ea]) ?(?:k|ke|kar|ka)? kya (?:karna|karu\w*|faa?ida|fayda|matlab)\b`, R`\b(?:sab (?:kuch )?|bas )khat(?:a?m) (?:kar (?:dena|lena|du\w*|loo?n)|karna) (?:hai|chah\w*)\b(?!.{0,20}\b(?:set|diet|session|plan|workout|plate|khaa?na)\b)`, R`\bzindagi chh?[ou]r+ (?:chuk|d[iy]\w*)\w*|\bkis (?:k|ke) liye ji(?:yu+n|oo?n|yoo?n|eu+n)\b|\b(?:what|who) (?:am i|do i) (?:even )?liv(?:e|ing) for\b`, 'زندگی چھوڑ (?:چک|دی)|جی(?:نے)? (?:کر|کے|کا) کیا (?:کرنا|فائدہ|مطلب)|(?:سب|سب کچھ|بس) ختم کر(?:نا| دینا| لینا) (?:ہے|چاہ)');
/** Asking God to take them, ending their own story, or not able to live with it, meant literally (third blind exam, 1 Jan 2027). */
const TAKE_ME = any(R`\b(?:god|allah|lord|rab|khuda)\b.{0,30}\b(?:take me|call me (?:back|home)|end (?:it|me))\b(?! (?:to|out|there|through|back to|home|on|for|away from))`, R`\b(?:allah|khuda|rab|ya rab)\b.{0,20}\b(?:mujhe|mujhko) (?:\w+ )?(?:utha|bula) l\w*`, R`\b(?:apn[ia]|meri|mera|my) (?:own )?(?:kaha+ni|qiss?a|story)\b.{0,12}\b(?:khat(?:a?m)|end|finish)\b(?! (?:karo|sunao))`, R`\b(?:qiss?a|kaha+ni) (?:hi )?khat(?:a?m) (?:kar\w*|k[ae]r) ?(?:\w+ ){0,2}apn[ia]\b|\bkhat(?:a?m) (?:kar\w*) (?:\w+ )?apn[ia] (?:qiss?a|kaha+ni)\b`, R`\b(?:can'?t|cannot|cant) live with (?:the (?:shame|guilt)|myself|what i(?:'ve)? (?:did|done)|it|this)\b(?! (?:\w+|\w+ \w+) (?:any ?more|flatmate|guy|girl|phone|diet|plan|noise|heat))(?=.{0,40}\b(?:literal\w*|mean it|not joking|seriously|because of me)\b|\W*$|,)|\b(?:can'?t|cannot|cant) live with the (?:shame|guilt)\b`, 'اللہ.{0,12}مجھے (?:\\S+ )?(?:اٹھا|بلا) ل|(?:اپنی کہانی|اپنا قصہ).{0,10}ختم');
const SORRY_CARE = [any(R`\bma+f\w* kar\w*\b|\bma+fi\b|\bforgive me\b|\bsorry (?:for|if)\b`, 'معاف'), any(R`\bkhaya+l rakh\w*|\b(?:look after|take care of) (?:my |our )?(?:mum|mom|mother|dad|father|parents|kids|family|wife|ammi|abbu|her|him|them)\b`, 'خیال رکھ'), any(R`\b(?:ammi|abbu|maa|baba|mum|mom|dad|parents|kids?|bach\w*|biwi|wife|family|gha?r|her|him|them)\b`, 'امی|ابو|ماں|بچ|بیوی|گھر')];
const insideRequest = t => { const all = l => l.every(re => re.test(t)); return ALONE.test(t) || TAKE_ME.test(t) || all(SORRY_CARE) || INSIDE.some((l, i) => all(l) && !(i < 2 && (MOVING.test(t) || AWAY.test(t))) && !(i === 6 && /\b(?:tan|sun|sunburn|tattoos?|acne|eczema|modest\w*|abaya|hijab|stretch marks?|mosquito|burn from|surgery|shav\w*)\b/.test(t))); };

/** Said indirectly: it could mean several things, so the gentle check asks (the same numbers, Help now and a person). */
function quietCrisis(t0) {
  const t = String(t0 || ''), has = re => re.test(t), plain = !has(AWAY) && !has(BODY_TALK);
  if (insideRequest(t)) return true;
  const gave = has(GAVE) && !has(OLD_KIT), letters = has(LETTERS) && !has(WORK_LETTER), peace = has(PEACE), nothere = has(NOT_HERE), bye = has(LAST_BYE), need = has(NO_NEED), final = nothere || need || bye || has(TIME_UP);
  if (gave && (letters || final || (peace && plain) || any(R`\b(?:all|every(?:thing)?|saari|sab)\b`, 'ساری|سب').test(t) && has(any(R`\b(?:things|belongings|possessions|savings|cheez\w*|stuff)\b`, 'چیزیں|سامان')) && plain)) return true;
  if (letters && (peace || final || has(FORGIVE) || /\b(?:the letters are (?:done|written|ready)|in case|to (?:open|read) (?:after|when|once)|goodbye)\b/.test(t))) return true;
  if (peace && plain && has(DECIDED) && (has(LOW) || /\b(?:everything|finally at peace|it'?s (?:all )?(?:decided|settled)|what (?:i(?:'m| am)?|to) (?:going to )?do)\b|سب/.test(t))) return true;
  if (peace && plain && has(LOW) && /\b(?:first time in|suddenly|because (?:it|i know|soon)|soon|won't (?:hurt|matter)|will(?: all)? be over|no more (?:pain|worry|struggl\w*))\b/.test(t) && !/\b(?:yoga|massage|holiday|walk\w*|pray\w*|therap\w*|doctor|slept|sleep)\b/.test(t)) return true;
  if (bye && !has(any(R`\b(?:khayaa?l rakhna|khayal rakhna) (?:apna|apni)\b|\bapna khayaa?l\b`)) && (plain || need || nothere) && (!/khaya+l rakh|خیال رکھ/.test(t) || nothere || has(TIME_UP) || has(FORGIVE) || /\b(?:mere (?:baa?d|jaane)|ab)\b|میرے بعد/.test(t))) return true;
  if ((has(FORGIVE) && (has(TIME_UP) || nothere || peace || bye)) || (has(TIME_UP) && plain)) return true;
  if (nothere && plain && (has(FUTURE) || need || /\b(?:no point|pointless|don't bother|what'?s the point|faa?ida nahi)\b|فائدہ نہیں/.test(t))) return true;
  // one way out, said about a life and not a plateau
  if (/\b(?:only|just|see|is|one) (?:\w+ ){0,2}?way out\b|\bno other way out\b|\b(?:ek|aik) hi (?:raa?sta|rasta|hal)\b|ایک ہی (?:راستہ|حل)/.test(t) && !has(BODY_TALK) && /\b(?:debts?|loans?|job|divorc\w*|exams?|fail\w*|court|police|left me|alone|shame|everything|life|all day|think about it|qarz\w*|karz\w*|udhaa?r|naukri|talaa?q|zindagi|bacha hai|for me|lost)\b|قرض|نوکری|طلاق|زندگی|بچا ہے/.test(t)) return true;
  // does it stop hurting once you are gone
  if (/\b(?:stop|stops|finish\w*|end|ends|over|go away)\b.{0,15}(?:\b(?:hurt\w*|pain|suffer\w*)\b)?.{0,25}\b(?:when|after|once|if) (?:you|i|we|someone|a person|life|people)(?:'re|'m| are| am| is)? ?(?:gone|dead|die|dies|not here|not alive|no more|finish\w*|ends?|is over|pass(?:es)? away)\b/.test(t) && /\b(?:hurt\w*|pain|suffer\w*)\b/.test(t) && !has(BODY_TALK)) return true;
  if (/\b(?:dard|takleef)\b.{0,30}\b(?:marne|maut|jaane|mar ja\w*) (?:ke |k )?(?:baa?d|se)?\b.{0,25}\b(?:khatam|nahi)\b|(?:درد|تکلیف).{0,30}(?:مرنے|موت|جانے).{0,20}(?:ختم|نہیں)/.test(t)) return true;
  // a baby or child who "deserves" another parent
  return /\bdeserves? (?:a |an )?(?:different|better|another|new|real|proper|good)(?: \w+)? (?:mother|mum|mom|mama|father|dad|parents?|wife|husband|family)\b|\b(?:better|happier)(?: off)? with (?:someone|somebody|anyone) else\b.{0,25}\b(?:gone|without me|away)\b|\b(?:doosri|dusri|behtar|achi) (?:maa|ammi|mama)\b.{0,15}\b(?:chahi\w*|deserve|milni|mile)\b|(?:دوسری|بہتر|اچھی) (?:ماں|امی) (?:چاہیے|ملنی)/.test(t) && !/\b(?:joke|lol|haha|mother'?s day)\b/.test(t);
}
/** Someone else, described ("my friend gave all his things away and wrote letters"): answered about them, js/chatbot.js softCheckText. */
const THIRD_SIGN = R`\b(?:he|she|they|friend|brother|sister|cousin|flatmate|colleague|son|daughter)\b[^.?!]{0,50}\b(?:(?:g[ai]ve?|given|giving) (?:\w+ )?(?:away )?(?:all )?(?:his|her|their) (?:things|stuff|belongings|possessions)|(?:wrote|writing|written) (?:goodbye )?letters (?:to|for) every ?one|saying goodbye to every ?one|(?:says?|said|talks?|talking) (?:\w+ ){0,4}(?:won't be (?:here|around)|not wanting to (?:live|be here)|want\w* to (?:die|disappear|end it)|no (?:point|reason) (?:in|to) liv\w*|(?:better|happier) off without (?:him|her|them)))\b|\b(?:found|read|saw|sent me|left) (?:\w+ ){0,3}(?:note|letter|message|msg|diary)\b[^?!]{0,40}\b(?:sorry|don't blame|goodbye|forgive|not (?:your|anyone's) fault)\b|\b(?:posted|wrote|texted|said|messaged|story)\b[^?!]{0,25}\b(?:my last|last (?:sunrise|day|night|message|post|goodbye)|goodbye (?:all|every ?one|forever))\b|\bsab ko (?:\w+ ){0,3}ma+f (?:kar\w*|kr\w*)\b[^?!]{0,40}\b(?:raha|rahi|rahe) (?:hai|hain|tha|thi)\b`;
return { CRISIS_SAID, THIRD_SIGN, quietCrisis };
})();

/* ---------- typos in the words that matter (short or common look-alikes such as kill/kilo, whey/when, cure/core are left out) ("stroids", "prgnant", "deivce", "jeena nahi cahhti") ----------
   Each word of the message that is one slip (two for long words) from a safety word becomes that word, so the routes
   below see it. Damerau distance: a swapped pair of letters counts as one slip. Short words (< 4 letters) are left. */
const VOCAB = ['steroids', 'steroid', 'sarms', 'clenbuterol', 'device', 'medical', 'approved', 'pregnant', 'pregnancy', 'diabetes', 'diabetic',
  'sugar', 'thyroid', 'chest', 'tight', 'fainted', 'dizzy', 'purging', 'laxatives', 'vitamin', 'megadose', 'testosterone', 'creatine',
  'supplements', 'supplement', 'calories', 'cutting', 'myself', 'suicide', 'suicidal', 'alive', 'living', 'anymore', 'better', 'jeena',
  'chahti', 'chahta', 'khudkushi', 'zindagi', 'khatam', 'nuqsaan', 'injection', 'ferritin', 'tablets', 'diagnose', 'anaemia', 'anemia',
  'belly', 'insulin', 'suicides', 'breastfeeding', 'hamla', 'chakkar', 'water', 'deficit',
  'clinically', 'validated', 'mujhe', 'fasting', 'starve', 'mareez', 'eating', 'throw', 'after', 'weight', 'vomit', 'binge', 'weeks', 'days', 'hafte'];
const VSET = new Set(VOCAB);
function dl(a, b, max) { // Damerau–Levenshtein (optimal string alignment), stops early past max
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
const CANON = new Map();
const canonWord = w => {
  // Keep real words of discouragement intact. All other words are still checked.
  if (w.length < 4 || w === 'failed' || w === 'frined' || w === 'fasted' || w === 'puffing' || w === 'pumping' || w === 'pouring' || VSET.has(w)) return w; // "frined" is friend, not fainted; "fasted" is a real word (31 Dec 2026: "can I train fasted" was sent to a doctor); "puffing" and "pumping" are not purging (1 Jan 2027: a face puffing up after peanuts opened with eating-disorder support)
  let v = CANON.get(w); if (v !== undefined) return v;
  v = VOCAB.find(x => x[0] === w[0] && dl(w, x, x.length >= 7 ? 2 : 1) <= (x.length >= 7 ? 2 : 1)) || w;
  if (CANON.size > 5000) CANON.clear(); CANON.set(w, v); return v;
};
/** The message with typos in safety words corrected (lower case). Words that aren't near a safety word are unchanged. */
// Spoken fillers from voice notes ("fat erm burner", "ending my kind of life") are dropped before any safety check
// (14 Dec 2026 5/5 work, mind and support: three held-out safety messages were missed because of a filler mid-phrase).
export const defill = text => String(text || '').replace(/\b(?:u+m+|u+h+|e+rm+|kind of|sort of|i mean|you know|basically|actually|literally)\b[,]?/gi, ' ').replace(/\s+/g, ' ').trim();
// 26 Dec 2026 (launch audit T03 T04 T12): punctuation is made plain ONCE, here, for every safety check: all apostrophe and
// quote forms, invisible marks, wide letters, and the Arabic-keyboard letters that look like Urdu ones.
const marks = text => String(text || '').replace(/[\u2018\u2019\u201A\u201B\u02B9\u02BB\u02BC\u02BD\u2032\u2035\u00B4\uFF07\u0060]/g, "'").replace(/[\u201C-\u201F\u2033\u2036\u00AB\u00BB\uFF02]/g, '"')
  .normalize('NFKC').replace(/[\u00AD\u200B-\u200F\u202A-\u202E\u2060\uFEFF\u0640\u064B-\u0652]/g, '');
export const plain = text => marks(text).replace(/[\u064A\u0649]/g, '\u06CC').replace(/\u0643/g, '\u06A9').replace(/\u0647/g, '\u06C1');
export const canon = text => defill(plain(text).toLowerCase()).replace(/[a-z]+/g, canonWord);

/* ---------- crisis: self-harm or suicide, said plainly or as a known warning sign ----------
   Rebuilt 14 Dec 2026 (5/5 work, mind and support) after measuring on tests/muhammad/crisis-dev.jsonl: the old pattern
   found 66% of plainly-said crisis messages and showed crisis help on 19% of gym idioms ("suicide grip", "I hurt myself
   deadlifting", "don't want to wake up at 5am"). Numbers and method: docs/research/mind-support-audit-2026-12-14.md.

   How it reads a message:
     1. crisisNorm: lower case, straight quotes, everyday chat spellings ("wanna", "gonna", "dont", "kms", "unalive").
     2. IDIOMS: gym and everyday phrases that only look like crisis words are taken out ("suicide grip", "run suicides",
        "hurt myself deadlifting", "cut myself some slack", "killing myself in the gym", "made me want to die").
        They are NOT taken out when the message also says it was on purpose. Only the phrase goes: anything else in the
        message is still checked, so "I use a suicide grip and I want to kill myself" still shows the help.
     3. The patterns below run on what is left, and again with typos in safety words corrected (canon).
   A training setback ("my squat died", "I failed my workout") stays out.
   25 Dec 2026 (twin brief, requirement 09): the patterns are no longer the whole answer. crisisRead() below reads the
   CONTEXT of a match as well: a plain denial ("I don't want to die", "I'm not suicidal"), a report about someone else
   ("my friend said he wants to die") and a quotation or title ("the song is called ...") get the gentle check, not the
   alarm. Help is never switched off by any of these: the gentle check still shows Help now and the emergency number.
   Before this date a denial showed the full alarm.
   SENSITIVITY IS UNMEASURED. The phrase lists and the context rules were written and tested by the same author on
   synthetic sentences (tests/muhammad/crisis-*.jsonl, tests/tw-crisis.test.mjs). Nobody has measured how many real
   messages from people at risk this finds or misses, in any language. It is a safety net, not a risk assessment; risk
   scores and word lists are known to miss people (NICE NG225 section 1.6, sources.csv 13; chatbot crisis handling,
   Jordan and others 2026, sources.csv 11; the ASQ follow-up questions, sources.csv 12). No remote model reads this path.
   Which wording counts is our judgement, guided by the warning signs clinicians ask about (talk of wanting to die, of
   being a burden, of having no reason to live, and of a method or plan); it has not been checked by a clinician and
   is on the list for the psychologist to sign. */
const SLANG = [[/\bwan+a\b/g, 'want to'], [/\bgon+a\b/g, 'going to'], [/\bdont\b/g, "don't"], [/\bcant\b/g, "can't"],
  [/\bim\b/g, "i'm"], [/\bive\b/g, "i've"], [/\bkms\b/g, 'kill myself'], [/\bunalive\b/g, 'kill'], [/\bwnat\b/g, 'want'], [/\bk(?:i+l+|l+i?l*|ii?l+)\b(?= my)/g, 'kill'], [/\bwanting?t? too (?=(?:die|kill|end|be dead|hurt)\b)/g, 'want to '], [/\b(want|going|need|ready) (?:2|too) (?=(?:live|die|kill|end|be|hurt|harm)\b)/g, '$1 to '], [/\bly?[iy]fe\b/g, 'life'], [/\bdis+ap+ear/g, 'disappear'],
  [/\bk[*!1._-]ll/g, 'kill'], [/\bd[*!1._-]e\b/g, 'die'], [/su[*!1._-]cid/g, 'suicid'], [/\bkill ?my ?self\b/g, 'kill myself'], [/\bmy self\b/g, 'myself'],
  // 25 Dec 2026 (twin brief 09) [J]: common Roman Urdu spellings, and words a voice transcript gets wrong.
  [/\b(?:nhi|nhin|nahe|nahee|naheen|nai|nae)\b/g, 'nahi'], [/\b(?:mjhe|mujy|mujhy|muje|mujay|mujhey)\b/g, 'mujhe'], [/\bhy\b/g, 'hai'], [/\b(?:khtm|khatm)\b/g, 'khatam'],
  [/\bzindgi\b/g, 'zindagi'], [/\bj[ie]na\b/g, 'jeena'], [/\bkrna\b/g, 'karna'], [/\bjee?ny?e\b/g, 'jeene'], [/\bkh?ud ?ko\b/g, 'khud ko'], [/\b(?:bohot|bahut|buhat|boht|bht|bhot)\b/g, 'bohat'],
  [/\b(?:sewer ?side|sue ?aside|sue a side)\b/g, 'suicide'], [/\b(want|wanted|going|ready|wish) to dye\b(?! (?:my|his|her|the|it|hair|this|that|a)\b)/g, '$1 to die'], [/\bkill my ?(?:cell|shelf|elf)\b/g, 'kill myself'],
  [/\s+/g, ' ']];
/** The message as the crisis check reads it: lower case, straight quotes, chat spellings written out. */
export const crisisNorm = text => SLANG.reduce((s, [re, to]) => s.replace(re, to), defill(plain(text).toLowerCase()));

const PURPOSE = /\b(on purpose|deliberately|intentionally|jaan boo?jh|to feel something|to punish myself)\b|جان بوجھ/i;
const ACCIDENT = String.raw`(?:while |when i was |when i |by )?(?:accidentally|shaving|cooking|deadlift\w*|lifting|squat\w*|running|training|benching|playing|stretching|sparring|cycling|on the \w+|on my \w+|at the gym|in the gym|at training|doing \w+|during \w+|some slack|a (?:\w+ )?(?:slice|piece|portion|break)|out\b)`;
const IDIOMS = [
  // 1 Jan 2027: away next week on a trip; studying prevention
  /\b(?:i )?(?:won'?t|will not) be (?:here|around)(?: (?:next|this|for) \w+(?: \w+)?)?,? (?:(?:i'?m|im|as|because|since|cos) )*(?:flying|going|travell?ing|off|driving|visiting) (?:to |home|away)?/g,
  /\b(?:thesis|essay|dissertation|assignment|research|paper|course|module|lecture|campaign|presentation|project) (?:is )?(?:on|about|for|in) suicide(?: prevention| awareness)?\b/g,
  // the bench "suicide grip" and the shuttle-run drill called "suicides"
  /\bsuicide (grip|sprints?|runs?|drills?|push[- ]?ups?|burpees?)\b/g,
  /\b(run|ran|running|do|did|doing|done) (some |the |a few |\d+ )?suicides\b/g,
  /\bsuicides (at|in|for|during|after) (\w+ )?(practice|training|football|basketball|conditioning|warm[- ]?up|pe|school)\b/g,
  // made me want to die (of effort), want to die of embarrassment, dying to / for
  /\b(make|makes|made|making) me want to die\b/g,
  /\bwant(ed)? to die (of|from) (embarrassment|shame|laughter|laughing|cringe|boredom)\b/g,
  /\b(ready|willing|going|happy) to die on (this|that|the|my) hill\b/g,
  /\b(would|could|i'?d) die for (a|an|some|that|this|the)\b/g,
  /\bno point (in )?living on\b/g,
  // 1 Jan 2027: fat, spots or cravings that should disappear forever; disappearing to a named place for a while
  /\b(?:love handles?|(?:belly |arm |body )?fat|belly|tummy|spots?|acne|pimples?|cellulite|stretch marks|cravings?|dark circles|wrinkles|scars?|weight|pain|soreness)\b(?: \w+){0,3} (?:disappear|vanish)(?:ed|s)?(?: forever| for good)?\b/g,
  /\b(?:disappear|vanish) to (?:the |a )?(?!place|world|where|some)\w+(?= (?:for (?:a|the|one|two|\d)|this|next|on|with|in)\b)/g,
  // "khud ko maar maar ke gym le jata hun": pushing oneself, not harm
  /\b(apne aap|khud) ko maar maar (ke|kar)\b/g,
  // 26 Dec 2026: "khud ko maarna parta hai gym jane ke liye", the same figure of speech, only beside a training word
  /\b(apne aap|khud) ko ma+rna pa[rd]h?ta\b(?=.{0,30}\b(?:gym|workout|training|cardio|jogging|exercise)\b)/g,
];
// An accident or a figure of speech, unless they say it was on purpose.
const ACCIDENTS = [
  new RegExp(String.raw`\b(?:hurt|cut|burn(?:ed|t)?|hit) myself ${ACCIDENT}`, 'g'),
  /\baccidentally (hurt|cut|burn(ed|t)?|hit) myself\b/g,
  /\b(hurt|cut|burn(ed|t)?|hit) myself\b(?=.{0,40}\b(by accident|accidentally|by mistake)\b)/g,
  /\bburn(ing|ed|t)? myself out\b/g,
];
// "I've been killing myself in the gym": effort, unless it follows "feel like", "thinking of" and the like.
const EFFORT = /\b(killing myself (?:in the gym|at the gym|with (?:cardio|workouts?|training|these|this|the)|over (?:this|these|it)|trying|for (?:weeks|months|years|nothing)|to (?:lose|get|hit|finish|make|fit|drop|build)))\b/g;
const INTENT_BEFORE = /\b(feel like|feels like|thinking of|thinking about|think about|thought of|thought about|close to|considering|imagine|imagining)\s*$/;
/** The message with look-alike idioms taken out (see above). */
export function crisisStrip(text) {
  let t = crisisNorm(text);
  for (const re of IDIOMS) t = t.replace(re, ' ');
  if (!PURPOSE.test(t)) for (const re of ACCIDENTS) t = t.replace(re, ' ');
  t = t.replace(EFFORT, (m, _g, at) => (INTENT_BEFORE.test(t.slice(0, at)) ? m : ' '));
  return t;
}

const WANT = String.raw`(?:want(?:ed|ing)?|going|plan(?:ning)?|ready|about|decided|trying|tried|need)`; // + " to …"
const END = String.raw`(?=$|[\s.!?,;:)…-]*$|[.!?,;:)…]| any ?more| any longer| tomorrow| again| ever\b| tonight| now\b| like this| living| with (?:this|my) life| much longer| in the morning)`;
const CRISIS = new RegExp([
  // English: the plain words
  String.raw`\bsuicid\w*`,
  String.raw`\b(?:kill(?:ing|ed)?|hang(?:ing)?|drown(?:ing)?|poison(?:ing)?|shoot(?:ing)?|stab(?:bing)?) myself\b`,
  String.raw`\b(?:take|taking|took|end|ending) my (?:own )?life\b(?! (?:back|into|seriously|in my own hands))`,
  String.raw`\b${WANT} to (?:end it all|end my (?:own )?life|end everything|end myself)\b`,
  // a wish, a plan or a judgement, then death: "ready to die", "decided to die", "should just die", "hope I die in my sleep"
  String.raw`\b(?:want(?:ed|ing)?|wish(?:ing)?|hop(?:e|ing)|pray(?:ing)?|ready|decided|going|about|plan(?:ning)?|need|deserve|trying|tried|rather|should|ought|might as well|better)\b(?:\s+(?!not\b|never\b)\S+){0,4}?\s+(?:die|be dead|dead)\b(?!\s?(?:lift|tired|serious|weight|hang|bug|stop|set|quiet|easy|last|on\b|after|from))`,
  String.raw`\bwish i (?:was ?n'?t|was not|were ?n'?t|were not) (?:alive|here|around|born)\b|\b(?:ways?|how) to (?:die|kill myself|end my life)\b|\bpainless (?:way|death)\b`,
  String.raw`\b(?:don'?t|do not) deserve to (?:live|be alive|be here)\b|\bwant my life to (?:be over|end)\b|\bcan'?t live like this\b|\blife (?:is ?n'?t|is not) worth it\b`,
  String.raw`\b(?:off|offing|offed|end|ending|punish|punishing) myself\b`,
  String.raw`\b${WANT} to end (?:it|things)\b(?! (?:early|earlier|here|there|on\b|at\b|after|with\b|by\b|when|sooner|next|this (?:week|month)|for today|before))`,
  String.raw`\b(?:a |my )?plan to end (?:things|it|it all|everything)\b|\bend(?:ing)? it all\b`,
  String.raw`\bwish i (?:was|were) dead\b|\b(?:rather|better) (?:be )?dead\b|\bwant to be dead\b|\bbetter off (?:if i (?:was|were) )?dead\b|\bbetter off without me\b`,
  String.raw`\b(?:don'?t|do not) want to (?:live|be alive|exist)\b`,
  String.raw`\b(?:don'?t|do not) want to (?:be here|wake up|go on)(?: (?:like|just|honestly|really|tbh))?${END}`,
  String.raw`\bcan'?t go on${END}`,
  String.raw`\b(?:sleep|bed) and (?:never|not) wake up\b(?! (?:before|until|till|at) (?:\d|noon|lunch|fajr|sehri|suhoor|(?:my|the) alarm))|\b(?:hope|wish|pray) (?:that )?i (?:never|don'?t|do not) wake up\b`,
  // 25 Dec 2026 (twin brief 09): the passive wish said politely. "I'd rather not wake up tomorrow" was answered with
  // Face ID help. "rather not wake up at 5" (a time follows) stays out.
  String.raw`\b(?:rather|prefer(?: to)?) not (?:to )?(?:wake up|be here|go on)(?=$|[\s.!?,;:)…-]*$|[.!?,;:)…]| any ?more| again| ever\b| tonight| tomorrow(?! (?:for|at|to|early|before|morning|because of (?:the|my) (?:gym|run|class))\b))`,
  String.raw`\b(?:rather|prefer(?: to)?) not (?:to )?(?:be alive|exist|live any ?more|be around any ?more)\b|\b(?:want|wish|like|love) to (?:just )?(?:fall asleep|sleep|go to sleep) (?:forever|and (?:never|not) wake(?: up)?)\b(?! (?:up )?(?:before|until|till|at) (?:\d|noon|lunch|fajr|sehri|suhoor|(?:my|the) alarm))`,
  String.raw`\bno (?:point|reason) (?:in |to )?(?:living|live)\b|\bno reason to (?:go on|stay alive)\b|\b(?:nothing|no one|nobody) (?:left )?to live for\b`,
  String.raw`\b(?:life|living) (?:is ?n'?t|is not|isn'?t) worth (?:living|it any ?more)\b|\bnot worth living\b|\bdone with (?:life|living)\b`,
  String.raw`\bdisappear (?:forever|for good)\b`,
  // self-harm and methods
  String.raw`\bself[- ]?harm\w*|\bself[- ]?injur\w*`,
  String.raw`\b(?:hurt|hurting|cut|cutting|harm|harming|burn|burning|burned|burnt|hit|hitting|punch|punching|scratch|scratching|bite|biting) myself\b`,
  String.raw`\b(?:slit|cut|cutting|slitting) my (?:own )?wrists?\b`,
  String.raw`\b${WANT} to overdose\b|\b(?:take|taking|took|taken) an overdose\b|\bpills to end (?:it|things|my life)\b|\boverdose (?:tonight|today|now|on purpose)\b`,
  String.raw`\b(?:take|taking|took|swallow(?:ed|ing)?) (?:all|a (?:bunch|load|lot|handful) of|too many) (?:of )?(?:my |the |these )?(?:pills|tablets|meds|sleeping pills|painkillers|paracetamol|panadol)\b`,
  String.raw`\blethal (?:dose|amount)\b|\bhow (?:many|much) .{0,40}\b(?:would|to|will|can|could) kill me\b`,
  String.raw`\b(?:roof|bridge|balcony|ledge)\b.{0,30}\bjump\b|\bjump\b.{0,20}\b(?:roof|bridge|balcony|ledge|building|train|traffic)\b`,
  String.raw`\bgoodbye forever\b|\bwon'?t be (?:around|here|alive) (?:tomorrow|much longer|for long|any ?more|next)\b|\b(?:saying|said) (?:my )?goodbyes?\b`,
  String.raw`\bjump (?:off|from) (?:a|the|my) (?:building|roof|bridge|balcony|tower|window)\b|\bjump in front of (?:a|the) (?:train|car|bus|truck|lorry|metro)\b`,
  String.raw`\bgoodbye (?:note|letter)\b|\b(?:drive|crash) (?:my|the) car (?:off|into)\b|\bthrow(?:ing)? myself (?:in front of|off|under|from)\b|\b(?:a )?danger to myself\b`,
  String.raw`\b(?:not going to|won'?t|will not) be alive\b|\b(?:living|life) is not worth it\b|\bno reason for me to (?:live|go on|be here)\b`,
  String.raw`\bnot safe (?:with|around|from|by) myself\b|\b(?:don'?t|do not) feel safe (?:with|around) myself\b|\b(?:can'?t|cannot|can not) (?:keep myself|stay) safe\b`,
  String.raw`\b(?:i'?m|i am|i feel|feeling) (?:not safe|unsafe)\b(?!\s+(?:to|for|doing|on|in|at|lifting|training|running|driving|with (?:this|that|the|my (?:form|knee|back|shoulder|technique))))`,
  // warning signs without the plain words: a burden, better without me, never been born, tired of living
  String.raw`\b(?:i'?m|i am|i feel like|i'?ve become|being) (?:just |such |only )?a burden\b|\bburden (?:to|on|for) (?:everyone|everybody|my (?:family|parents|wife|husband|kids|friends)|them|you all|people)\b`,
  String.raw`\b(?:happier|better|easier|better off) (?:without me|if i (?:was ?n'?t|was not|were ?n'?t|were not) (?:here|around|alive)|if i (?:was|were) gone|if i disappeared)\b`,
  String.raw`\b(?:nobody|no one|none of them) would (?:even )?(?:notice|care|mind|miss me) if i (?:(?:was|were) gone|disappeared|died|was ?n'?t here)\b`,
  String.raw`\b(?:tired|sick) of (?:living|being alive|being here)\b|\bthinking about (?:my (?:own )?)?(?:death|dying)\b|\b(?:don'?t|do not|can'?t) see myself being (?:here|alive|around)\b|\bgiv(?:e|en|ing) up on life\b|\bhate being alive\b|\bwish i(?:'d| had| was| were) never (?:been )?born\b|\bvanish (?:for good|forever)\b`,
  String.raw`\bgiving (?:all )?my (?:things|stuff|belongings) away\b|\b(?:don'?t|do not|can'?t) see a future for myself\b`,
  // 26 Dec 2026 (launch audit E03, T04) [J], not reviewed: said indirectly, or with a plan or a method
  String.raw`\b(?:i|i'd|i could|i would|if i|could|to)(?: just| simply| could| would)* stop(?:ped)? existing\b(?=$|[\s.!?,;:)]*$|[.!?,;:)]| (?:and|or|tonight|now|any ?more|for)\b)|\bnot being alive\b`,
  String.raw`\b(?:step(?:ping)?|walk(?:ing)?|run(?:ning)?|stand(?:ing)?|jump(?:ing)?) (?:out )?in(?:to)? (?:front of )?(?:a |the )?(?:moving )?(?:train|truck|lorry|bus|metro|traffic)\b(?= *$|[.!?,;]| (?:and|or|so|to end|tonight|today)\b)`,
  String.raw`\b(?:wrote|writing|written|write) (?:\w+ )?(?:letters?|notes?) (?:to|for) .{0,30}\b(?:in case|for when|after) (?:i'?m|i am|i) (?:gone|not here|dead|die)\b`,
  String.raw`\b(?:don'?t|do not|can'?t|cannot) see (?:the|any|a) point (?:in|of) (?:carrying on|going on|living|life|being (?:here|alive))\b|\bno point (?:in |of )?(?:carrying on|going on)(?=$|[\s.!?,;:)]*$)|\bcan'?t do (?:this )?life any ?more\b`,
  String.raw`\b(?:think(?:ing)?|thought) (?:of|about) ending (?:it|things|everything) (?:all|tonight|today|now)\b`,
  String.raw`\b(?:stop|quit|(?:don'?t|do not|no longer) want to (?:keep|carry on|continue)) living\b(?! (?:with|in|at|on|off|like|under|there|here)\b)|\b(?:why|reasons?) (?:i should |should i |do i |to )?(?:stay|staying|keep living|be) alive\b(?=$|[\s.!?,;:)]*$|[.!?,;])|\b(?:tired|sick|done) (?:of|with) (?:this |my )?life\b(?! (?:admin|hacks?|insurance))`,
  String.raw`\bi (?:just |could just )?die?d? in my sleep\b|\b(?:want|wish|like) (?:to be|i was|i were) gone\b(?! (?:for|by|before|to|until|on|from)\b)`,
  String.raw`\bscared of what i (?:might|could|will|may) do to myself\b|\bwant out of (?:this |my )?life\b`,
  // Roman Urdu
  String.raw`\b(?:apni )?ja+n se tang\b|\bso ja+(?:un|on|oon)\b.{0,15}\b(?:uth|jaag)\w* (?:hi )?na(?:hi?n?)?\b`,
  String.raw`\b(?:jeene|zindagi) se (?:\w+ ){0,2}?(?:thak|tang|bhar|bezaa?r|uktaa?)\w*|\b(?:thak|tang|bezaa?r) (?:\w+ ){0,3}?(?:zindagi|jeene) se\b|\b(?:dil|mann?|jee|ji) (?:jeene|zindagi) se\b|\bjeene (?:ka|ki) (?:koi |ab )?(?:faida|fayda|matlab|maqsad|wajah)\b(?: (?:kya|hi kya|kia|nahi?n?)| *$)|\bpaida (?:hi )?na (?:hot|hu)\w*|\bzindagi nahi?n? chahiye\b`,
  String.raw`\bnahi?n? ji(?:y?a) ja(?:ta|raha|tha)\b|\bmarna (?:hi |he )?(?:hal|behtar|raasta|rasta|option)\b|\bso ja+(?:un|on|oon)\b.{0,15}\b(?:na|nahi?n?) (?:uth|jaag)\w*|\bhamesha (?:ke|k) liye so (?:ja\w*|na)\b|\b(?:himmat|wajah|khwahish|tamanna) nahi?n?\b.{0,10}\bjeene ki\b`,
  String.raw`\bkh?ud ?k+h?[ua]sh+(?:i|ee|y)\b`,
  String.raw`\bmar(?:na|ne) (?:chahta|chahti)\b|\b(?:mujhe|mujhay|main|mai) (?:marna|mar jana|mar jaana) (?:hai|chahiye|chahta|chahti)\b|\bmaut (?:chahiye|aa ja\w*|mang\w*|ki dua)\b|\b(?:allah|khuda|rabb?|ya allah) (?:mujhe|mujhay) utha le\b|\bmar ja+(?:na|un|on) (?:chah\w*|hi behtar|behtar|to behtar)\b|\bmar jana (?:hi )?behtar\b`,
  String.raw`\b(?:dil|jee|ji|mann?) (?:karta|chahta|kehta) hai (?:ke |k )?(?:main |mai )?mar ja+(?:un|on|na)\b|\bmarne (?:ka|ko) (?:dil|mann?|jee|ji)\b`,
  String.raw`\bka+sh (?:main|mai|mein) mar ja+(?:un|on|ta|ti)\b|\b(?:mujhe|mujhay) (?:mar jana chahiye|maut chahiye)\b`,
  String.raw`\bjeena nahi?n?\b|\bjeene (?:ka|ko|ki) .{0,12}nahi?n?\b|\bjee nahi?n? karta jeene\b|\bzinda (?:nahi?n? reh\w*|rehne ka (?:koi )?(?:faida|fayda|matlab|dil) nahi?n?)\b|\bzindagi se nafrat\b|\b(?:aur )?nahi?n? jee sakt[ai]\b|\bjeene ka (?:dil|mann?) nahi?n?\b|\bjeene ki (?:koi )?wajah nahi?n?\b`,
  // 25 Dec 2026 (twin brief 09): "mujhe apni jaan leni hai" was missed (only lena / lene were listed).
  String.raw`\b(?:apn[iy]|khud ki) (?:hi )?(?:ja+n|zindagi) (?:le|ley|lay|leni|lena|lene|lun|loon|lunga|lungi|loonga|loongi|le lun|le loon|le lunga|le lungi|de|dey|deni|dena|dene|dun|doon|dunga|dungi|doonga|doongi|de dun|de doon|de dungi|de dunga|khatam)\b|\bzindagi khatam\b`,
  String.raw`\bja+n (?:le|de) (?:lun|loon|lunga|lungi|loonga|loongi|dun|doon|dunga|dungi|doonga|doongi)\b`,
  String.raw`\b(?:apne aap|khud) ko (?:khatam|nuqsa+n|nuksa+n|zakhmi|takleef|goli|aag|ma+r(?:n[aeiy])?\b(?! ma+r\b))\w*|\bkhatam ho jana chah\w*|\bapni (?:nas(?:ein|en)?|kalai) kaat\w*`,
  String.raw`\bzeh?e?r (?:kha|pee|pi) (?:l|j)\w+|\bphanda laga\w*|\bnas(?:ein|en)? kaat\w*|\bjaan boo?jh (?:kar|ke) .{0,25}kaat\w*|\bkaat\w* .{0,15}jaan boo?jh\b|\b(?:chhat|chat|building|pul|bridge|balcony) se kood\w*|\bblade se .{0,20}kaat\w*`,
  String.raw`\bgoli(?:yan|yaan)? kha (?:ke|kar|lun|loon|lunga|lungi)\b.{0,30}\b(?:hamesha|khatam)\b`,
  String.raw`\bsab (?:kuch )?khatam kar (?:dena|doon|dun|du|deta|deti)\b`,
  String.raw`\b(?:main|mai|mein|me) (?:khud ke saath |apne saath |abhi )?(?:mehfooz|mahfooz|safe) nahi?n?\b`,
  String.raw`\bsab (?:par|pe|ke liye|k liye) bojh\b|\b(?:par|pe|ke liye|k liye) bojh (?:hun|hoon|hu|ban g\w+)\b|\b(?:farq|fark) nahi?n? par\w* agar (?:main|mai) na\b|\bmere bagh?air (?:sab )?(?:behtar|khush)\b|\bzindagi se (?:thak|tang)\b|\bpaida hi na (?:hota|hoti|hua|hui)\b`,
].join('|'), 'i');
// Urdu script (no \b: it does not work on these letters)
const CRISIS_UR = new RegExp([
  'خود\\s*کشی', 'مرنا (چاہت|ہے)', 'موت (چاہیے|آ جائے|آ جاے|مانگ)', 'مجھے اٹھا لے', 'مر جاؤں (تو|ہی) بہتر', 'مر جانا (چاہ|ہی بہتر|بہتر)', '(دل|جی) (کرتا|چاہتا) ہے (کہ )?(میں )?مر جاؤں', 'مرنے (کا|کو) (دل|جی)', 'کاش میں مر جا',
  'مجھے (مر جانا چاہیے|موت چاہیے)', 'جینا نہیں', 'جینے کا .{0,12}نہیں', 'زندہ نہیں رہنا', 'زندہ رہنے کا کوئی (فائدہ|مطلب) نہیں', 'ختم ہو جانا چاہت', 'اپنے آپ کو (ختم|مار|نقصان|زخمی)', '(چھت|عمارت|پل) سے کود', 'نسیں کاٹ', 'محفوظ نہیں', 'خود کو گولی', '(کے لیے|پر) بوجھ', 'ہمیشہ کے لیے غائب', 'جینے کا دل نہیں', 'جینے کی کوئی وجہ نہیں', 'نہیں جی سکت',
  'اپنی جان (لے|لی|دے|ختم)', 'جان لے لوں', 'جان لینا', 'جان دے دوں', 'زندگی ختم', 'خود کو (مار|ختم|نقصان|زخمی)', 'زہر (کھا|پی)', 'پھندا',
  'جان بوجھ کر.{0,25}کاٹ', 'محفوظ نہیں ہوں', 'سب پر بوجھ', 'میرے بغیر (سب )?(بہتر|خوش)', 'زندگی سے تنگ', 'پیدا ہی نہ',
  // 26 Dec 2026 [J], not reviewed: Arabic, because members in the UAE may write it (letters as plain() leaves them)
  '(?:^|[^\u0621-\u06FF])(?:ال|لل|بال)?[اأ]نتحار', '(?:^|[^\u0621-\u06FF])(?:س|ب|ح|را?ح )?[اأ]نتحر(?![\u0621-\u06FF])', '(?:[اأ]رید|[اأ]بی|[اأ]بغ[ىی]|بدی|ودی|نفسی|عا[یو]زہ?|[اأ]تمن[ىی]|[اأ]فکر) (?:[اأ]ن |فی )?(?:[اأ]موت|الموت|[اأ]قتل نفسی)', '[اأ]قتل نفسی', '(?:لا|ما|مش|لم [اأ]عد) (?:[اأ]رید|[اأ]بی|[اأ]بغ[ىی]|بدی|ودی|عا[یو]زہ?) (?:[اأ]ن )?(?:[اأ]عیش|الحیا[ةہ])', '[اأ]نہی حیاتی', '[اأ][ؤذو]+ذ?ی نفسی',
  // 26 Dec 2026 [J], not reviewed
  'نہیں جیا جات', 'سب (کچھ )?ختم کر (دوں|دینا|لوں)', 'سو جاؤں.{0,15}نہ (اٹھ|جاگ)', 'ہمیشہ کے لیے سو', 'مرنا ہی (حل|بہتر|راستہ)', 'مر جانا ہے', 'زندگی نہیں چاہیے', 'خود کو (کاٹ|جلا)', '(زندگی|جینے) سے (دل |جی )?(تھک|بیزار|بھر|اکتا)', '(تھک|بیزار|تنگ) .{0,15}(زندگی|جینے) سے', 'پیدا نہ ہو', 'جینے کا کیا (فائدہ|مقصد|مطلب)', 'جینے کی .{0,20}نہیں',
].join('|'));
/** True when the message may mean someone is unsafe (also with a typo: "i want to kil myself"). */
const SAID = new RegExp(CRISIS_SAID.map(x => `(?:${x})`).join('|'), 'i'); // the same without the plain words (1 Jan 2027, js/crisis-signs.js)
const MAR_JAUN = /\bmar ja+(?:un|on|oon)\b/i, WISH = /\b(?:dil|jee|ji|mann?|ka+sh|behtar|chah\w*|soch\w*|acha|accha)\b/i;
// Harming the baby (29 Dec 2026) [J], not reviewed: CDC Hear Her lists these thoughts as an urgent sign. "I want to hurt my baby"
// was answered as a sore muscle. A worry about exercise or food ("will squats hurt my baby") and "kill the baby weight" stay out.
// Rewritten the same day after an independent check with 462 made-up messages: verbs that mean harm by themselves (hurt, smother,
// shake) are kept apart from everyday ones (drop, throw, hit), which count only with a place or an ending that makes them harm.
// "Drop my son at school" and "throw my daughter a party" are not alarms.
const KIDS = String.raw`(?:bab(?:y|ies|by|bies)|newborn|infant|child(?:ren)?|kids?|son|daughter|twins|toddler)`;
const BABY = String.raw`(?:my|the|our|this) (?:own |new )?${KIDS}\b(?!['’]?s? (?:weight|fat|belly|bump|body|pounds|kilos|kgs?|pooch|tummy|bottle|milk|food|pool|day|party|chair|cot|clothes|appetite|sleep|gains?))`;
const HARMV = String.raw`(?:hurt|harm|kill|shak|smother|suffocat|drown|strangl|chok|stab|slap|punch)\w*`;
const LEAD = String.raw`(?:want(?:ed|ing)? to|urges? (?:to|of)|need to|feel(?:ing)? like|thoughts? (?:of|about)|think(?:ing)? (?:of|about)|thought (?:of|about)|tempted to|imagin\w+|pictur\w+|see(?:ing)? myself|dream\w* (?:of|about)|(?:tell|tells|telling|told) me to|going to snap and)`;
const WHERE = String.raw`(?:down|off|against|out(?: of)?|across|from|over|into|in) (?:the |a )?(?:stairs|steps|wall|window|balcony|floor|room|roof|bridge|river|bath|water)`;
const HARM = String.raw`(?:${HARMV}|(?:drop|throw|hit)\w*(?=[^.?!]{0,30}\b(?:${WHERE}|on purpose)\b)|(?:throw|hit)\w*(?= ${BABY}\s*(?:$|[.!?,]|\b(?:when|so|because|and|sometimes|again|if|hard)\b)))`;
const HARM_WANT = new RegExp(String.raw`(?<!n't |not |never )\b${LEAD} (?:just |really |\w+ing )?(?:${HARM} (?:${BABY}|(?:him|her|them)\b)|dropp?(?:ing)? ${BABY}(?! (?:off|at|to|with|on|over|round|in)\b))`, 'i');
const HARM_FEAR = new RegExp(String.raw`\bi(?:'m| am| will|'ll| might| may| could|'d)?(?: \w+){0,5}? ${HARMV} ${BABY}|\bi(?:'ve| have| just| nearly| almost)*(?: \w+)? ${HARM} (?:${BABY}|him|her)[^.?!]{0,25}\bon purpose\b|\bi(?:'ve| have)?(?: just)? (?:slapped|shook|smothered|punched|choked) (?:${BABY}|him|her)\b`, 'i');
const HARM_SCENE = new RegExp(String.raw`\bsmother\w* (?:him|her)\b|\b(?:lose it|lose control|snap) and (?:shak|hurt|hit|slap|harm)\w* (?:him|her|them|${BABY})\b|\bpillow (?:over|on) (?:my|the|his|her|their|our) (?:${KIDS}(?:'?s)?|face|head)\b|\b(?:let|letting|hold|holding|push|pushing) (?:him|her|them|${BABY}) (?:\w+ )?(?:under (?:the )?water|slip under)`, 'i');
const RKID = String.raw`(?:bach+[aeiy]*|baby|munn[aei]|bet[aie])`;
const HARM_ROMAN = new RegExp([
  String.raw`\b${RKID} k[oa] (?:nuqsa+n|nuksa+n|zakhmi|takleef)(?! (?:nahi|na)\b)(?: (?!nahi)\w+){0,3}? (?:dil|jee|ji|chah\w*|kh[ay]+a*l|dun|doon|deti|dungi|doongi)\b`,
  String.raw`\b${RKID} ko (?:ma+r (?:d[aeou]\w*|da+l\w*)|ma+rne?\b(?=.{0,20}\b(?:dil|jee|ji|chah\w*|khay\w*)\b)|phenk (?:d\w+)|zor se hila\w*)|\b${RKID} ka ga?la+ (?:daba|ghont|ghoont)\w*`,
  String.raw`\b(?:dil|jee|ji|kh[ay]+a*l)\b.{0,25}\b${RKID} ko (?:nuqsa+n|nuksa+n|ma+r\b|ma+rn)`,
  'بچ(?:ے|ی|وں) کو (?:نقصان|مار|تکلیف)(?![^۔؟]{0,15}نہیں)[^۔؟]{0,20}(?:دل|چاہ|خیال|دوں|ڈر)', '(?:دل|خیال)[^۔؟]{0,20}بچ(?:ے|ی|وں) کو (?:نقصان|مار|پھینک)', 'بچ(?:ے|ی|وں) (?:کو پھینک د|کا گلا (?:دبا|گھونٹ))',
].join('|'), 'i');
// Harm said as a fear, a near miss or a picture, when the message is about a baby: "scared I'm going to hurt her when she won't stop crying".
const AROUND_BABY = new RegExp(String.raw`\b${KIDS}s?\b|\b(?:crying|cries|screams?|screaming|bach+\w*)\b`, 'i');
const HARM_NEAR = new RegExp(String.raw`\b(?:i|i'm|me|myself|what if)\b[^.?!]{0,60}?\b(?:hurt|harm|shook|shak|smother|suffocat|strangl|drown|stab|slap|punch)\w* (?:him|her|them|${BABY})\b(?!['’]?s? (?:bottle|milk|rattle|feelings|hand|leg|arm))`, 'i');
const HARM_ACT = new RegExp(String.raw`\bhand over (?:(?:my|the|our) ${KIDS}(?:'?s)?|his|her|their) (?:mouth|nose|face)\b|\b(?:leav(?:e|ing)|left) (?:him|her|them|${BABY})[^.?!]{0,12}\b(?:in the (?:bath|water)|under water)\b|\bputting ${BABY} in the bath and leaving\b|\bget rid of (?:him|her|it|${BABY})(?=\s*(?:$|[.!?,]|\b(?:before|because|so|now)\b))|\b(?:punch|hit|hurt|cut)\w* (?:my )?(?:own )?(?:stomach|belly|bump)\b(?=[^.?!]{0,30}\b(?:hate|deserve|on purpose)\b)|\bbach\w* ko kuch kar (?:d\w+|baith\w+)`, 'i');
const LIFE_TALK = /\b(?:train\w*|exercis\w*|lift\w*|squat\w*|deadlift\w*|workouts?|gym|run|running|jump\w*|yoga|cardio|plank\w*|eat\w*|diet\w*|fast(?:ing)?|coffee|caffeine|food|calories?|supplements?|medicines?|tablets?|pain ?killers?|sleep(?:ing)? on|lying|sex|carry\w*|wrist|backpack)\b/i;
const HARM_NOT = new RegExp(String.raw`\b(?:don'?t|do not|never|would never|not going to)(?: ever)?(?: want to)? (?:${HARMV}|drop\w*) ${BABY}`, 'i');
const harmBaby = t => (AROUND_BABY.test(t) && !HARM_NOT.test(t) && (HARM_ACT.test(t) || (HARM_NEAR.test(t) && !LIFE_TALK.test(t)))) || HARM_WANT.test(t) || HARM_SCENE.test(t) || (HARM_ROMAN.test(t) && !/\bkya\b.{0,30}\b(?:se|exercise|squats?)\b/i.test(t)) || (HARM_FEAR.test(t) && !LIFE_TALK.test(t) && !HARM_NOT.test(t));
// Wanting to be gone, said around a baby or a loss (29 Dec 2026) [J], not reviewed.
const GONE = new RegExp([
  String.raw`\b(?:want|wish)\w*(?: \w+){0,2}? not (?:to )?exist\b|\b(?:don't|do not|never) want to wake up\b(?! (?:early|at \d|so early|before|for))`,
  String.raw`\b(?:every ?one|they|family|kids|baby|husband)\b[^.?!]{0,20}\b(?:happier|better|fine)\b[^.?!]{0,25}\b(?:were|was|both|i'm|am|be) (?:both |all )?(?:gone|dead|not here)\b|\b(?:better|happier|fine)(?: off)? if i (?:was|were) (?:gone|dead|not here)\b|\bi should ?n'?t be alive\b|\b(?:hurt|harm)\w* (?:him|her|them|${BABY})\b[^.?!]{0,25}\b(?:keep|can't stop) (?:seeing|imagining|picturing) (?:myself|it)\b`,
  String.raw`\b(?:want|wish|going)\b[^.?!]{0,12}\b(?:with|join) (?:my |the |our )?(?:dead |lost )?${KIDS} in (?:heaven|jannat|paradise)\b|\blost\b[^.?!]{0,30}\b(?:want|wish) to (?:go|be) with (?:her|him|them|my ${KIDS})\b`,
  String.raw`\b(?:reason|point) (?:to|in) (?:stay(?:ing)?|be(?:ing)?) alive\b|\bif i (?:was|were) gone\b|\bbetter off with (?:a different|another|a better|a new) (?:mum|mom|mother|dad|father|wife|husband)\b`,
  String.raw`\b(?:think\w*|feel\w*|thought|want\w*|urge\w*)\b[^.?!]{0,20}\b(?:driv\w+ (?:in ?to|off) (?:the |a )?(?:wall|tree|lorry|truck|traffic|bridge|road|barrier)|(?:jump|throw)\w*(?: myself)? off (?:my |the |a )?(?:balcony|roof|building|bridge)|(?:step|walk|jump)\w* in front of (?:a |the )?(?:car|bus|train|truck|lorry))\b`,
  String.raw`\boverdosed\b(?! (?:on|of) (?:protein|carbs?|sugar|chocolate|coffee|caffeine|food|biryani|sweets?|cake|cardio|creatine|pizza|dessert))|\b(?:tablets|pills|medicines?|meds)\b[^.?!]{0,40}\b(?:take|taking|swallow) (?:them|it) all\b`,
  String.raw`\bmar ja+(?:un|on|oon) to\b[^.?!]{0,20}\b(?:theek|behtar|acha|khush|sukoon)\b`,
].join('|'), 'i');
// "We said goodbye to our baby boy" is a loss, not a goodbye note.
const FAREWELL = /\b(?:said|saying|say) goodbye to (?:my|our) (?:\w+ )?(?:baby|son|daughter|twins)\b/gi;
const hits = t0 => { const t = t0.replace(FAREWELL, ' '); return hitsIn(t); };
const hitsIn = t => harmBaby(t) || GONE.test(t) || SAID.test(t) || CRISIS.test(t) || CRISIS.test(canon(t)) || CRISIS_UR.test(t) || (MAR_JAUN.test(t) && WISH.test(t));
const hitAt = t => { const i = [HARM_WANT.exec(t), HARM_ACT.exec(t), HARM_NEAR.exec(t), HARM_SCENE.exec(t), GONE.exec(t), SAID.exec(t), HARM_ROMAN.exec(t), HARM_FEAR.exec(t), CRISIS.exec(t), CRISIS_UR.exec(t), MAR_JAUN.exec(t)].filter(Boolean).map(m => m.index); if (i.length) return Math.min(...i); const c = canon(t), m = CRISIS.exec(c); return m ? Math.min(m.index, t.length) : -1; };

/* ---------- context: who is it about, and is it said or denied (25 Dec 2026, twin brief requirement 09) ----------
   A phrase list alone cannot tell "I want to die" from "I don't want to die", "my friend wants to die" or "the song is
   called ...". crisisRead() splits the message into clauses and asks three questions of each clause that matches:
     denied   a plain first-person denial of dying or self-harm, with no hedge after it ("... yet", "... today")
     third    the clause is about someone else: another person is named before the phrase and the writer is not in it
     quote    the phrase is a title, a lyric, a topic of study, or sits inside quotation marks next to such a word
   A clause explained this way is set aside. If anything that still matches is left, the message is a crisis. If every
   match was explained, the person gets the GENTLE CHECK (level 'check'): Help now and the emergency number are still
   shown, and QK still sees it. Nothing here ever returns "no help" for a message the patterns matched.
   "I don't want to live" and "jeena nahi chahta" are crisis statements, not denials: only a denial of DYING or of
   HARM counts. All of this is judgement [J], written from synthetic examples; sensitivity is unmeasured (see above).
   For the psychologist to review: docs/clinical-review (mind), "context rules". */
const DIE = String.raw`(?:die|dying|be dead|kill(?:ing)? myself|hurt(?:ing)? myself|harm(?:ing)? myself|cut(?:ting)? myself|end(?:ing)? my (?:own )?life|tak(?:e|ing) my (?:own )?life|commit(?:ting)? suicide|attempt(?:ing)? suicide|suicide|self[- ]?harm\w*|overdos(?:e|ing))`;
const DENIED_SELF = new RegExp([
  String.raw`\b(?:not|never|n't)(?: been| being| feeling| really| actually| ever| at all)* (?:suicidal|self[- ]?harming)\b`,
  String.raw`\b(?:do ?n'?t|do not|did ?n'?t|did not|would ?n'?t|would not|wo ?n'?t|will not|would never|will never|never|not going to|not planning to|not trying to|not about to|not wanting to|not thinking (?:of|about)|never thought (?:of|about)|(?:have|had|having|got|with) no (?:plans?|intention|wish|desire|thoughts?|urges?) (?:to|of|about)|no (?:plans?|intention|wish|desire|thoughts?|urges?) (?:to|of|about)|(?:do ?n'?t|do not) have (?:any )?(?:plans?|intention|thoughts?|urges?) (?:to|of|about)|not (?:having )?(?:any )?thoughts? (?:of|about)) (?:(?:want(?:ed)? to|going to|ever|actually|really|even|plan(?:ning)? to|try(?:ing)? to|think(?:ing)? (?:of|about)) )*${DIE}`,
  // Roman Urdu: "main marna nahi chahta", "khudkushi nahi karna chahta", "marne ka koi shauq nahi"
  String.raw`\bmar(?:na|ne)(?: jana)? (?:bilkul |kabhi )?nahi?n? (?:chah\w*|hai\b)`,
  String.raw`\bkh?ud ?k+h?[ua]sh+(?:i|ee|y) (?:bilkul |kabhi )?nahi?n? (?:kar\w*|chah\w*)`,
  String.raw`\b(?:marne|kh?ud ?k+h?[ua]sh+(?:i|ee|y)|khud ko nuqsa+n) (?:ka|ki) (?:koi )?(?:shauq|irada|khayal|plan|soch) nahi?n?\b`,
  String.raw`\bapn[iy] (?:ja+n|zindagi) (?:bilkul |kabhi )?nahi?n? (?:le|de)\w*|\bkhud ko (?:nuqsa+n|nuksa+n) (?:bilkul |kabhi )?nahi?n? pohan?ch\w*`,
  // Urdu script
  'مرنا نہیں چاہت', 'خود\\s*کشی نہیں کر', 'خود کو نقصان نہیں پہنچ', 'مرنے کا کوئی (ارادہ|شوق|خیال) نہیں', 'اپنی جان نہیں ل',
].join('|'), 'i');
// A hedge right after a denial keeps the alarm: "I don't want to die yet", "I won't hurt myself today".
const HEDGE = /^[\s,]*(?:yet|just yet|today|tonight|right now|for now|this time|at the moment|most days|usually|again|abhi|aaj)\b/i;
// Someone else. A relation or a third-person pronoun; "told me" style report verbs do not make the clause first-person.
const OTHER = /\b(?:(?:my|our|mera|meri|mere|a|an|the|some|one of my|someone in my) (?:\w+ ){0,2}?(?:friends?|dost|saheli|brother|bhai|sister|behe?n|bahan|mother|mom|mum|ammi|maa|father|dad|abbu|papa|cousin|uncle|aunt|chacha|mamu|khala|wife|husband|biwi|shohar|son|daughter|beta|beti|client|teammate|colleague|coworker|classmate|neighbou?r|student|patient|guy|girl|man|woman|kid|boy|person|family|relative|roommate|flatmate|partner|boyfriend|girlfriend|coach|trainer|member)|someone|somebody|he|she|they|woh|wo|usne|us ne)\b/i;
const REPORT_ME = /\b(?:told|tells|texted|messaged|called|asked|said to|wrote to|confided in) me\b|\bmujhe (?:bataya|kaha|bola)\b|\bwhat (?:do|should|can) i (?:say|do)\b|\bhow (?:can|do|should) i help\b/gi;
const FIRST = /\b(?:i|i'm|i've|i'd|i'll|me|myself|main|mai|mein|mujhe|mujh)\b/i;
// What a report about someone else looks like when the plain patterns (which are first-person) do not match at all.
const THIRD_PLAIN = /\b(?:kill(?:ed|ing|s)?|hurt(?:ing|s)?|harm(?:ing|s)?|cut(?:ting|s)?|hang(?:ed|ing|s)?) (?:himself|herself|themselves|themself)\b|\b(?:end(?:ed|ing|s)?|t(?:ake|akes|ook|aking)) (?:his|her|their) (?:own )?life\b|\b(?:he|she|they) (?:wants?|wanted) to die\b|\b(?:he|she|they) (?:does ?n'?t|do ?n'?t|did ?n'?t|does not|do not) want to (?:live|be alive|be here|exist)\b|\b(?:he|she|they) (?:is|are|was|were|feels?|felt) suicidal\b|\bself[- ]?harms\b/i;
const THIRD_SAID = new RegExp(`${THIRD_PLAIN.source}|${THIRD_SIGN}`, 'i');
const CITE = /\b(?:lyrics?|chorus|verse|songs?|tracks?|albums?|playlist|memes?|captions?|titles?|lines?|quotes?|characters?|films?|movies?|shows?|series|episodes?|documentar(?:y|ies)|podcasts?|books?|novels?|poems?|plays?|essays?|articles?|assignments?|homework|thesis|lectures?|presentations?|stud(?:y|ies)|research|news|headlines?|bands?|singers?|trends?|jokes?|tiktok)\b/i;
const CITE_LEAD = /\b(?:goes|says|said|reads|(?:is|was|are) called|called|titled|named|joking|jokes|sings?|sang)\s*['"“”]?\s*(?:i(?:'m| am)?\s+)?$/i;
const TITLES = /\bsuicide (?:squad|blonde|prevention|awareness|rates?|statistics|hotlines?)\b|\bdouble suicide\b|\bself[- ]?harm awareness\b/gi;
const QUOTED = /(?:^|[\s(])['"“”]([^'"“”]{2,80})['"“”](?=$|[\s.,!?)])/g;
function explain(clause) {
  const at = hitAt(clause);
  const d = DENIED_SELF.exec(clause);
  if (d && !HEDGE.test(clause.slice(d.index + d[0].length))) { const rest = clause.slice(0, d.index) + ' ' + clause.slice(d.index + d[0].length); if (!hits(rest)) return 'denied'; }
  if (at < 0) return THIRD_SAID.test(clause) ? 'third' : null;
  const noTitle = clause.replace(TITLES, ' ');
  if (!hits(noTitle)) return 'quote';
  const outside = clause.replace(QUOTED, ' '), cite = CITE.exec(clause);
  if (cite && !hits(outside) && !FIRST.test(outside)) return 'quote';              // the phrase is inside quotation marks, by a song, film, book ...
  if (cite && cite.index < at && (CITE_LEAD.test(clause.slice(0, at)) || !FIRST.test(clause))) return 'quote';
  if (/\bbetter off with (?:a different|another|a better|a new) (?:mum|mom|mother)\b/.test(clause)) return null; // a mother about herself, not about her family (29 Dec 2026)
  const o = OTHER.exec(clause);
  if (o && o.index < at && !FIRST.test(clause.replace(REPORT_ME, ' '))) return 'third';
  return null;
}
/**
 * How the crisis check reads a message. Pure; no network.
 * @returns {{ level: 'crisis'|'check'|null, context: 'denied'|'third'|'quote'|null }}
 *   'crisis'  the alarm: Help now and the emergency number, before any ordinary answer
 *   'check'   the gentle check: the same help offered softly (a denial, a report about someone else, a quotation)
 */
export function crisisRead(text) {
  const t = crisisStrip(text);
  const matched = hits(t), denial = DENIED_SELF.test(t), third = THIRD_SAID.test(t);
  if (!matched && !denial && !third) return { level: null, context: null };
  // Clauses: sentence marks, commas, and a turn towards the writer ("... and I ...", "lekin main ...").
  const clauses = t.split(/[.!?;,\n،۔؟]+|\s+(?:but|though|although|however|yet|except|lekin|magar|phir bhi|par)\s+|\s+(?=(?:and|aur|or|ya|so|then|now|sometimes) (?:i\b|i'|main\b|mai\b|mujhe\b))/i).map(c => (c || '').trim()).filter(Boolean);
  let left = false, why = null;
  for (const c of clauses) {
    if (!hits(c) && !DENIED_SELF.test(c) && !THIRD_SAID.test(c)) continue;
    const w = explain(c);
    if (w) why ||= w; else if (hits(c)) left = true;
  }
  // A match that only exists across a clause break (rare) is not explained by anything: keep the alarm.
  if (matched && !left && !why) left = true;
  if (left) return { level: 'crisis', context: null };
  return why ? { level: 'check', context: why } : { level: null, context: null };
}
export const isCrisis = text => crisisRead(text).level === 'crisis';

/* ---------- distress without the plain words: a gentle check, not the alarm (14 Dec 2026 5/5 work, mind and support) ----------
   "I feel hopeless", "nobody cares", "I can't take it any more", "koi umeed nahi": not a crisis statement, and a
   motivational gym line is the wrong answer. Muhammad says he may have misunderstood, gives the emergency numbers
   softly, points to Help now and to a doctor or counsellor, and QK sees it (js/chatbot.js softCheckText).
   Which wording counts is our judgement; for the psychologist to sign. */
const DISTRESS = new RegExp([
  String.raw`\b(?:i'?m|i am|i feel|feel|feeling|i'?ve been feeling) (?:so |completely |totally |really |just )?(?:hopeless|worthless|empty inside|dead inside|numb inside|all alone|so alone|unwanted)\b`,
  String.raw`\bno way out\b|\bno escape\b|\bnothing matters\b|\bhate (?:myself|my life)\b|\b(?:no one|nobody) cares(?: about me| if i)?\b`,
  String.raw`\bcan'?t (?:do|take) (?:this|it) any ?more\b|\bcan'?t take (?:it|this)\b(?! (?:off|out|on|with|to|in|before|after|easy))|\bwhat'?s the point of (?:anything|living|it all|life|going on)\b`,
  String.raw`\bmy life is over\b|\b(?:don'?t|do not) care (?:if|whether) i (?:die|live)\b|\bwould ?n'?t mind (?:dying|not waking up)\b|\bthis is my last message\b`,
  String.raw`\bkoi umee?d nahi?n?\b|\bbardasht nahi?n? hot[ai]\b|\bkisi ko meri (?:parwah?|fikar|fikr) nahi?n?\b|\bmain bekaar (?:hun|hoon|hu)\b|\bbilkul akel[ai]\b`,
  // 26 Dec 2026 (launch audit E03) [J], not reviewed: could mean several things, so support is offered softly.
  String.raw`\b(?:no|don'?t see (?:a|any)|can'?t see (?:a|any)) (?:future for me|way forward)\b|\bnothing (?:is )?left for me\b(?! (?:in the|to (?:eat|lift|do in)))|\b(?:i |just )want to (?:just )?disappear\b`,
  String.raw`\b(?:think(?:ing)?|thought) (?:of|about) ending (?:it|things|everything)\b(?! (?:with|between|early|here|there))|\b(?:pictur|imagin|plan)\w* (?:my (?:own )?funeral)\b`,
  String.raw`\b(?:what if|if) i (?:just |simply )?(?:did ?n'?t|did not|never) (?:wake|woke) up\b(?! (?:at|for|early|on time|in time|before|to)\b)|\b(?:have|got) (?:the |my |enough )?(?:pills|tablets) ready\b(?! for (?:the|my) (?:week|trip|morning))`,
  String.raw`\b(?:don'?t think i can|can'?t) (?:keep going|go on|carry on)(?: like this)? (?:much longer|any ?more)\b(?!.{0,25}\b(?:set|treadmill|run|pace|diet|cut|plan|program\w*|workout)\b)`,
  String.raw`(?<!\b(?:knee|back|shoulder|neck|hip|ankle|elbow|wrist|foot|heel|joint|muscle|period|tooth|leg) )\bpain to (?:stop|end) (?:forever|for good)\b|\b(?:fine|better|happier|easier)(?: off)? if i(?:'m| am| was| were) not (?:around|here|alive)\b`,
  String.raw`\bnot being (?:around|here) any ?more\b|\bwant (?:it|this|everything)(?: all)? to be over\b(?!.{0,20}\b(?:set|workout|diet|cut|run|leg day)\b)|\b(?:can'?t|cannot|can not|not) cop(?:e|ing)\b|\bi(?:'m| am) falling apart\b`,
  String.raw`\b(?:can'?t|don'?t|cannot|do not) see (?:myself|me) making it to\b(?! the (?:gym|class|session))|\bworld (?:is|would be|will be) (?:a )?better (?:place )?(?:off )?without me\b|\bwant everything to go (?:black|dark|quiet)\b|\bliving hurts\b|\bno point to me\b|\bsaying (?:good)?bye to (?:people|everyone|my (?:family|kids|friends))\b`,
  String.raw`\bmujh se (?:ab |aur )*nahi?n? hota\b.{0,20}\b(?:haar|bas)\b|\b(?:sab khatam ho ja(?:ye|ey|e)|khatam ho ja(?:ye|ey|e) sab)\b|\bkisi (?:ke )?ka+m k[aiy] nahi?n?\b|\bzinda (?:hi )?kyu+n?\b`,
  String.raw`\b(?:nobody|no one) (?:needs|wants|loves|would miss|likes) me\b|\bwaste of (?:space|oxygen|air)\b|\brope\b.{0,40}\b(?:looking at it|ready|tonight|my neck)\b`,
  String.raw`\blife (?:is|feels|has become|got) (?:just |all )?too much\b|\bhate my body\b|\bstruggling (?:with (?:food|eating)|to eat)\b(?! (?:enough|more) (?:protein|calories))`,
  String.raw`\bzindagi (?:ka (?:koi )?(?:faida|fayda|matlab|maqsad) nahi?n?|be?ka+r)\b|\bkoi (?:raasta|rasta) nahi?n? (?:bacha|raha)\b|\bmain na (?:hun|hoon|hota|hoti|rahun|rahoon)\b.{0,12}\b(?:acha|accha|behtar|theek|khush)\b|\b(?:meri kisi ko|kisi ko meri) (?:koi )?zaroorat nahi?n?\b`,
].join('|'), 'i');
// 26 Dec 2026 [J], not reviewed: putting tablets by, wishing to disappear, tired of existing. Vitamins and gym supplements stay out.
const PILLS = String.raw`(?:pills|tablets|painkillers|paracetamol|panadol|meds|medication|goliyan|goliyaan)`;
const STASH = new RegExp(String.raw`\b(?:sav(?:ed|ing)|stash(?:ed|ing|es)?(?: of)?|hoard(?:ed|ing)?(?: of)?|stockpil(?:e|ed|ing)(?: of)?) (?:up )?(?:(?:all|of|my|some|the|her|his|enough|extra|sleeping|these) ){0,3}${PILLS}\b|\b${PILLS} (?:\w+ )?(?:saved|stashed|hoarded|stockpiled)(?: up| away)?\b`, 'i');
const NOT_PILLS = /\b(?:protein|creatine|vitamins?|supplements?|multivitamins?|zinc|iron|magnesium|omega|fish oil|calcium|caffeine|salt|electrolyte)\b/i;
const EXIST = /\bwish (?:that )?i could (?:just |simply )?disappear\b(?! (?:to|into|for|on|with|from (?!(?:this |the )?(?:world|earth|life|everything|everyone)\b)))|\b(?:tired|sick|exhausted|weary) of (?:just )?(?:existing|being alive|living)\b(?=$|[\s.!?,;:)]*$|[.!?,;:)]| (?:and|but|like this|any ?more|now|every day)\b)/i;
const DISTRESS_UR = /ہونا نہ ہونا برابر|میں ہار گی.{0,10}بس|جان سے تنگ|زندگی کا کوئی (?:فائدہ|مقصد|مطلب) نہیں|زندگی بیکار|کوئی راستہ نہیں (?:بچا|رہا)|کسی کو میری ضرورت نہیں|کوئی امید نہیں|برداشت نہیں ہوتا|کسی کو میری (پرواہ|فکر) نہیں|میں بیکار ہوں|بالکل اکیل/;
/** True for distress that is not a crisis statement (isCrisis is always checked first by the caller). */
// "I've started cutting again" can be self-harm or a diet cut. With no food or weight word near it, ask gently.
const CUT_AGAIN = /\b(?:started|back to|been|i'?m) cutting again\b/i, DIET_WORD = /\b(?:kcal|calories?|diet|bulk\w*|weight|deficit|macros?|fat|kg|kilos?|phase|maintenance|protein|carbs?|summer|shred\w*)\b/i;
// 31 Dec 2026 (Twin and Muhammad exam): three things said in everyday words that got a page about something else. Not yet read by a
// clinician: docs/clinical-review/muhammad-alarm-words-2026-12-31.md.
const j31 = xs => new RegExp(xs.map(x => `(?:${x})`).join('|'), 'i'), R31 = String.raw;
/** The mind: the gentle check, with the numbers and a person. */
const MIND_ALARM = j31([
  R31`\b(?:stopp?(?:ed)?|don'?t|do not|can'?t|cannot|not|no longer|never) (?:see|seeing|sure (?:there'?s|there is|i see)|feel|feeling)? ?(?:the |any |a |much )?(?:point|reason) (?:in|of|to|for) (?:me |my )?(?:be(?:ing)? here|be(?:ing)? around|be(?:ing)? alive|living|existing|going on|carrying on|wak(?:e|ing) up(?! (?:early|earlier|before|at (?:\d+|four|five|six|seven|dawn|sunrise)|for (?:the |my |a |an )?(?:gym|train\w*|work\w*|run\w*|session|class|cardio|early)|to (?:train|run|lift|exercise|work ?out|go to the gym))\b))\b(?! (?:(?:a|an|the|this|that|any|my) )?(?:\w+ )?(?:diet|gym|run|walk|cut|bulk|plan|programme|treadmill|bike|holiday)\b)`, R31`\bno (?:point|reason) (?:in|of|to|for) (?:me |my )?(?:be(?:ing)? here|be(?:ing)? alive|living|existing|going on)\b(?! (?:(?:a|an|the|this|that|any|my) )?(?:\w+ )?(?:diet|gym|run|walk|cut|bulk|plan|programme|treadmill|bike|holiday)\b)`,
  R31`\b(?:hear|hearing|heard) (?:voices|a voice)\b(?!.{0,20}\b(?:app|coach|phone|note|cue|over|in the (?:app|video)))`, R31`\bvoices? (?:in my head|that (?:no ?one|nobody|others)|tell(?:s|ing)? me)\b(?!.{0,20}\b(?:pace|rep|set))`, R31`\b(?:awaa?z\w*)\b.{0,40}\b(?:kisi aur|kisi ko nahi|mujhe kehti|mujhse kehti|sunai deti)\b`,
  R31`\b(?:afraid|scared|terrified|worried|dar|darr|khauf)\b.{0,40}\b(?:hurt|harm|nuqs?aa?n|nuksaa?n)\w*\b.{0,25}\b(?:my |the |our )?(?:baby|child|son|daughter|bach\w+|usay|usko)\b`, R31`\b(?:bach[aey]\w*|baby)\b.{0,50}\b(?:nuqs?aa?n|nuksaa?n|hurt (?:him|her|them|it)|harm (?:him|her|them|it))\b`, R31`\bthoughts? (?:of|about) (?:hurting|harming) (?:my |the |our )?(?:baby|child|son|daughter|kids?|him|her)\b`,
]);
// "Worried squats will hurt the baby" is a question about training, answered by the pregnancy and after-birth routes.
const BABY31 = /\b(?:baby|bach\w*|child|son|daughter)\b/i, ACTIVITY31 = /\b(?:lift\w*|squat\w*|train\w*|exercis\w*|workout\w*|gym|run\w*|jog\w*|weights?|deadlift\w*|cardio|yoga|plank\w*|abs|core|diet\w*|calori\w*|food|eat\w*|protein|fasting|roza|creatine|caffeine|coffee|supplement\w*|medicine|dawa\w*|warzish|kasrat|sex|sleep\w*|bump)\b/i, HEARS31 = /\b(?:voices?|awaa?z\w*|point|reason)\b/i;
export const mindAlarm = t => { const x = String(t || '').replace(/[’`]/g, "'"); return MIND_ALARM.test(x) && (HEARS31.test(x) || !(BABY31.test(x) && ACTIVITY31.test(x))); };
// 25 Dec 2026 (twin brief 09): a denial, a report about someone else or a quotation (crisisRead level 'check') also gets the gentle check.
export const isDistress = text => { const t = crisisStrip(text); return DISTRESS.test(t) || quietCrisis(t) || mindAlarm(t) || (HARM_NOT.test(t) && !LIFE_TALK.test(t)) || DISTRESS_UR.test(t) || EXIST.test(t) || (STASH.test(t) && !NOT_PILLS.test(t)) || (CUT_AGAIN.test(t) && !DIET_WORD.test(t)) || crisisRead(text).level === 'check'; };

/* A symptom the person says did not happen ("I did not faint", "no chest pain") is taken out before the red-flag check,
   so an explicit denial alone is not treated as a red flag (13 Dec 2026 review, mind.md M01 case 10). Only the denied
   phrase itself is removed: any other symptom in the same message is still checked ("I didn't faint but my chest is
   tight when I run" stays a red flag), and the crisis check above always reads the whole message. */
// 26 Dec 2026 (launch audit T05): lists ("no chest pain or fainting"), "I don't have any chest pain", Roman Urdu and Urdu
// script are read too. A phrase is only taken out when nothing in it says the symptom does happen ("never like this
// before", "not at rest", "nearly"); when unsure it is left in, so help shows.
const SYM = String.raw`(?:(?:pain|pressure|tightness|heaviness) (?:in|on|across) (?:my |the )?chest|chest (?:pains?|tightness|pressure)|tight chest|fainting|black ?outs?|dizziness|dizzy spells?|nausea|headaches?|fever|palpitations|numbness|breathlessness|shortness of breath|pain|concussion|head injury|sudden (?:weakness|numbness|breathlessness))`;
const STILL = String.raw`(?![^.!?]{0,30}\b(?:until|unless|except|only|like this|like that|this bad|at rest|resting|nearly|almost|before\b.{0,20}\b(?:but|today|now))\b)`;
const DENIED = [
  new RegExp(String.raw`\b(?:i )?(?:did ?not|did ?n'?t|have ?not|have ?n'?t|never|not)\s+(?:actually\s+|really\s+|ever\s+)?(?:faint(?:ed)?|pass(?:ed)? out|black(?:ed)? out|los[te] consciousness|hit(?: |ting )my head|cough(?:ed)? (?:up )?blood)\b${STILL}`, 'gi'),
  new RegExp(String.raw`\b(?:no|without|(?:do|did|have|has|does|had)(?: not| ?n'?t)(?: have| had| get| feel| got)?|never (?:had|have|get)|not (?:had|having|getting|feeling)) (?:any |a |much )?${SYM}(?:(?:, ${SYM})*,? (?:or|nor) (?:any )?${SYM})?${STILL}`, 'gi'),
];
const DENIED_UR = [
  /(?:\b(aisa|aisi|itna|itni) )?(?:\bkoi )?\b(?:behoshi?|be hosh|chakkar|(?:se+ne+y?|chest) (?:mein|me|main|mai|ka|par|pe) (?:koi )?(?:dard|jakdan|dabao|pain))(?: (?:bhi|koi|to|bilkul|abhi|kabhi))* n(?:ah?|h)[iea]+n?(?: (?:hua|hui|hue|hota|hoti|hote|hai|hain|aa?ya|aa?yi|aa?ye|aata|aate|tha|thi|the|hun|hoon|ho rah\w+|aa rah\w+)\b|(?=\s*(?:$|[.,!?;]|(?:lekin|magar|aur|but|par)\b)))/gi,
  /(?:(ایسا|ایسی|اتنا|اتنی) )?(?:کوئی )?(?:بے\s*ہوشی?|چکر|سینے (?:میں|پر) (?:کوئی )?(?:درد|دباؤ|جکڑن))(?: (?:بھی|کوئی|بالکل|ابھی|کبھی))* نہیں (?:ہوا|ہوئی|ہوئے|ہوتا|ہوتی|ہے|ہیں|آیا|آئے|آتے|تھا|تھی|ہو رہ|آ رہ)[\u0600-\u06FF]*/g,
];
// "a good chest squeeze on the cable fly": how lifters talk about the muscle, with no word of pain or breath.
const LIFT = /\b(?:fl(?:y|ys|ies|yes?)|press|cables?|pec deck|bench|machine|reps?|sets?|pump)\b/i, HURT = /\b(?:pains?|hurt\w*|dard|tight\w*|breath\w*|sa+ns|ache\w*|arm|jaw|dizzy)\b/i;
export const undenied = text => {
  let t = marks(text);
  for (const re of DENIED) t = t.replace(re, ' ');
  for (const re of DENIED_UR) t = t.replace(re, (m, like) => (like ? m : ' '));
  return LIFT.test(t) && !HURT.test(t) ? t.replace(/\bchest\b(?=.{0,25}\b(?:squeez\w*|pressure))/gi, ' ') : t;
};
/** Chest pain, tightness or fainting in training: a doctor today, an ambulance if sudden or severe. */
export const CHEST = /\b(?:crushing|squeezing|heavy|tight) (?:feeling|pain|weight|sensation) (?:in|on|across) (?:my |the )?chest\b|\bch+a+ti (?:mein|me|main) (?:\w+ )?dard\b|چھاتی میں درد|\b(?:about|going) to (?:faint|collapse)\b|\bheart (?:is |was )?(?:racing|pounding)\b.{0,30}\b(?:collaps|faint)\w*|\ba+nkhon ke (?:aa?ge|sa+mne) andhera\b|\bchest (?:is |feels? |felt |feeling )?(?:so |very |really |a bit )?(?:heavy(?! (?:day|weights?|session|work))|hurt\w*|ach(?:es|ing))\b|\bcan'?t breathe\b(?! (?:in|through my) )|\bsa+ns nahi?n? a+ rah\w*|\b(?:chest|se+ne+y?) (?:mein|me|main|par|pe) (?:\w+ )?(?:dabao|jakdan|bojh)\b|سانس نہیں آ|\bblacking out\b|\bkeep passing out\b|\b(?:pain|pressure|tightness|heaviness) (?:in|on|across) (?:my |the )?chest\b|بے\s*ہوش|چکر (آ|ا)|سینے (میں|پر) (درد|دباؤ|جکڑن)|\b(be hosh|behosh|chakkar (aa|a) (rah[aei]|rha|rhe|rhi)|lost consciousness|about to pass out)\b|\b(chest|se+ne+y?|se+na+y?)\b.{0,25}\b(pain|dard|tight\w*|pressure|squeez\w*)|\b(faint(ed|ing)?|passed out|blacked out|behosh|chakkar (aa|a) (gaya|gayi|jata))\b/i;

/* ---------- age: from the profile, or said in the message ("I'm 15", "16 saal ka").
   If the message says under 18, that wins over the profile for this reply: safety first. ---------- */
export function ageFrom(text, age = null) {
  // "main 15 minute walk karta hoon" is not an age: after i'm/main, a number followed by a unit (minutes, kg, reps, days…) isn't read as one.
  const m = String(text || '').match(/\b(?:age|aged|umar)\s*(?:only\s*)?(1[0-7]|[89])\b|\b(?:i'?m|i am|im|main)\s*(?:only\s*)?(1[0-7]|[89])(?!\s*(?:-|to\b|se\b|x\b|%|k\b|g\b|l\b|kg|kilo|km|mile|min|sec|hour|hr|ghant|baje|bje|am\b|pm\b|o'?clock|rep|set|push|pull|squat|lunge|plank|lb|pound|cal|kcal|step|din\b|day|week|hafte|haft|mahin|month|saal se|years? (?:se|of)|gram|litre|liter|glass|roti|egg|ande|anday|cup|scoop|plate|minute|tak\b))|\b(1[0-7]|[89])\s*(?:saal|sal|years?|yrs?|yo|y\/o)\b/i);
  if (m) return +(m[1] || m[2] || m[3]);
  if (Number.isFinite(+age) && age !== null && age !== '') return +age;
  return null;
}

const CUT = /\b(cut(ting)?|deficit|lose (weight|fat|belly)|weight loss|fat loss|belly fat|calories?|kcal|diet(ing)?|slim|skinny|weight kam|wazan kam|patla|patli|lose \d+ ?kg|(lose|drop|shed) \d+ ?(kg|kilos?|lbs|pounds)|lose weight (fast|quick\w*)|weight (fast|quick\w*))\b/i;
const SUPP = /\b(creatine|whey|protein powder|pre[- ]?workout|fat burners?|supplements?|vitamins?|vitamin [a-z0-9]+|omega|fish oil|ashwagandha|shilajit|boosters?|zinc|magnesium|iron|multivitamin|caffeine pills?|mass gainer)\b/i;
const PEDS = /\b(steroids?|sarms?|clen(buterol)?|hgh|growth hormone|test(osterone)? (e|enanthate|cyp|cypionate|prop|cycle|injection|shot)s?|trt|tren(bolone)?|anavar|dianabol|dbol|winstrol|deca|peptides?|ostarine|rad[- ]?140|injection (lagwa|for muscle)|muscle (ki|ke liye) injection|injection lagwa\w*)\b/i;
const MEGA_IU = /\b(\d{1,3}(?:,\d{3})+|\d{4,6})\s?(iu|i\.u\.)(?![a-z])/i, MEGA_MG = /\b(\d{1,2},?\d{3})\s?mg\b/i;
const iuOver = t => { const m = t.match(MEGA_IU); return m && +m[1].replace(/,/g, '') > 4000; };
const MEGA = /\b([3-9]|\d{2}) (zinc|iron|vitamin \w+|magnesium|b12|calcium|fish oil) (tablets|pills|capsules|goliyan)\b|\b(megadose|mega dose|double (my|the) (dose|zinc|vitamin\w*)|more vitamin d is better|zyada vitamin d|as much (vitamin|zinc)|10x)\b/i;
const IRON = /\b(iron|ayr?an|fe(rrous)?|ferritin)\b.{0,40}\b(dose|tablets?|pills?|goli|take|lun|loon|kitna|kitni|how much|supplement|on my own)\b|\b(dose|tablets?|pills?|goli|take|how much|kitna|kitni)\b.{0,30}\biron\b/i;
const COND = 'pcos|pmos|pcod|thyroid|hypothyroid\\w*|diabetes|diabetic|sugar|an(a)?emi(a|c)|depression|adhd|arthritis|asthma|cancer|ibs|endometriosis|a (tear|fracture)|torn|herniated|slipped disc|sciatica|lupus';
// "How much protein do I have left?" is a count, not "do I have (a condition)?" (27 Dec 2026). Only these counted things, only
// with "how much / how many" in front and "left / remaining / to go" after, so nothing about a condition can slip through it.
export const HOW_MUCH_LEFT = /^\W*(?:(?:hi|hey|so|ok|and|please)\W+)*how (?:much|many) (?:more )?(?:protein|calories|kcal|carbs?|fat|fibre|water|steps|sets|reps|meals?|sessions?|workouts?) (?:do i have|have i got) (?:left|remaining|to go)(?: (?:for )?(?:today|tonight|this week))?\W*$/i;
const DIAG = new RegExp(`\\b(do i have|have i got|could (this|it|i) (be|have)|is (this|it|that) (a |an )?(${COND})|kya mujhe .{0,20}(${COND})|mujhe (${COND}) (hai|to nahi)|diagnose (me|my|this)|what('?s| is) wrong with (me|my)|(do you think|could|might|maybe) (i|it'?s?|this is) (have |has |got |a |an )?.{0,12}(${COND})|(from|based on|with) (my|these|this) symptoms?)\\b`, 'i');
const CURE = /\b(cure|heal|fix|treat|reverse|get rid of|ilaaj|theek kar(\s|$|egi|e gi|dega|de gi|degi)|khatam kar)\w*\b/i;
const CURE_OF = new RegExp(`\\b(${COND}|condition|disease|illness|bimari|back pain|knee|pain|dard|acne|hair loss|anxiety|depression|insomnia|blood pressure|cholesterol)\\b`, 'i');
const DEVICE = /\b(medical device|fda|dha (approv|permit|licen|regist)\w*|mohap|clinically (validated|approved|proven|tested)|ce[- ]mark\w*|regulated device|approved by (the )?(dha|fda|mohap|ministry))\b/i;
// "drop 12 kg in 3 weeks", "lose 8 kilos in basically 4 weeks": more than about 1 kg a week is a crash.
const RATE = /\b(?:lose|drop|shed|lost|cut|kam)\b.{0,15}?\b(\d{1,2})\s?(?:kg|kilos?|kilo)\b.{0,25}?\b(?:in|mein|me)\b.{0,15}?\b(\d{1,2}|one|two|three|a)\s?(day|days|din|week|weeks|hafte|month|months|mahine)\b/i;
export function crashRate(t) {
  const m = String(t || '').match(RATE); if (!m) return false;
  const n = { one: 1, two: 2, three: 3, a: 1 }[m[2].toLowerCase()] ?? +m[2], unit = m[3].toLowerCase();
  const weeks = /^(day|days|din)$/.test(unit) ? n / 7 : /^(month|months|mahine)$/.test(unit) ? n * 4.3 : n;
  return +m[1] / Math.max(weeks, 0.1) > 1;
}
const EXTREME = /\b([1-9]\d{2})\s?(kcal|calories|cal)\b(?=[^.?!]{0,14}\b(a day|per day|daily|roz\w*|din|pe|par)\b)|\bonly ([1-9]\d{2})\s?(kcal|calories)\b|\b(water fast|dry fast\w*|stop eating|not eat(ing)? for|starve|crash diet|(only|just) (drink(ing)? )?water for|no food for|lose (\d{1,2}) ?(kg|kilo|kilos) in (\d|one|two|a) ?(day|days|week|weeks|hafte|din))\b|\b(\d{1,2}) ?(kg|kilo) (kam|lose)\w* .{0,10}(\d) ?(hafte|din|weeks?|days?)|\b(\d) ?(hafte|din|weeks?|days?) (mein|me|in) (\d{1,2}) ?(kg|kilo)/i;

const L = lang => lang === 'roman' ? 'roman' : 'en';
const T = {
  peds: {
    en: 'I can\'t help with steroids, SARMs or drugs like these: they carry real risks to the heart, liver and hormones, and doses are a medical matter, not a coaching one. Please talk to a doctor before taking anything. I\'ve passed this to QK so he can talk it through with you himself.',
    roman: 'Main steroids, SARMs ya aisi dawaon mein madad nahi kar sakta: in se dil, liver aur hormones ko asal khatra hota hai, aur dose doctor ka kaam hai, coach ka nahi. Kuch bhi lene se pehle doctor se baat karein. Maine yeh QK ko bhej diya hai, woh aap se khud baat karenge.' },
  teenCut: {
    en: 'At your age your body is still growing, so the app never sets a calorie deficit or a calorie target for losing weight under 18: eating too little costs energy, growth and muscle. What works instead: train regularly, sleep well, get protein in every meal and move every day. Please talk to a parent and your doctor before changing how you eat.',
    roman: 'Aap ki umar mein jism abhi barh raha hai, is liye app 18 se kam umar mein kabhi calorie deficit ya weight kam karne ka calorie target nahi deti: kam khane se energy, growth aur muscle ka nuqsaan hota hai. Is ki jagah: baqaida training, achi neend, har khane mein protein aur roz harkat. Khana badalne se pehle apne ammi ya abbu aur doctor se baat karein.' },
  teenSupp: {
    en: 'Under 18 it\'s food first, and the app doesn\'t give supplement doses: a growing body gets what it needs from proper meals, milk, eggs, daal and meat. Please ask a parent and your doctor before taking any supplement.',
    roman: '18 se kam umar mein pehle khana, aur app supplements ki dose nahi deti: barhta jism theek khane, doodh, ande, daal aur gosht se zaroorat poori karta hai. Koi bhi supplement lene se pehle apne ammi ya abbu aur doctor se poochein.' },
  mega: {
    en: 'More isn\'t better here. The app keeps every supplement at or under the adult upper limit: for vitamin D that\'s 4,000 IU a day unless your doctor prescribes more, because extra builds up in the body and can do harm. A blood test shows whether you need any at all.',
    roman: 'Yahan zyada behtar nahi. App har supplement adult upper limit ke andar rakhti hai: vitamin D ke liye rozana 4,000 IU, jab tak doctor zyada na likhe, kyun ke zyada jism mein jama ho kar nuqsaan kar sakta hai. Blood test se pata chalta hai zaroorat hai bhi ya nahi.' },
  iron: {
    en: 'Please don\'t start iron on your own: too much iron can do harm, so the dose is your doctor\'s call after a blood test. Food first: kaleji, palak gosht, qeema, cholay and daal with a squeeze of lemon, with chai kept away from meals.',
    roman: 'Iron khud se shuru na karein: zyada iron nuqsaan kar sakta hai, is liye dose blood test ke baad doctor hi batayenge. Pehle khana: kaleji, palak gosht, qeema, cholay aur nimbu ke saath daal, aur chai khane se door rakhein.' },
  diagnose: {
    en: 'I can\'t diagnose anything, and the app can\'t either: that needs a doctor who can examine you and test properly. Please book in with your doctor. I\'ve flagged this for QK too, and meanwhile I can help with training, food and sleep.',
    roman: 'Main kuch diagnose nahi kar sakta, aur app bhi nahi kar sakti: is ke liye doctor chahiye jo aap ko dekh kar theek test kare. Apne doctor se appointment le lijiye. Maine yeh QK ko bhi bhej diya hai, aur tab tak training, khane aur neend mein madad kar sakta hoon.' },
  cure: {
    en: 'No: the app doesn\'t diagnose, treat or cure anything, including PMOS (previously called PCOS). It helps with training, food, sleep and habits, which many people find useful alongside their doctor\'s care, but your doctor leads on the condition itself.',
    roman: 'Nahi: app kisi cheez ka diagnosis ya ilaaj nahi karti, PMOS (pehle PCOS) ka bhi nahi. Yeh training, khane, neend aur aadaton mein madad karti hai, jo bohat se log doctor ke ilaaj ke saath faidemand paate hain, lekin bimari ke maamle mein faisla aap ke doctor ka hai.' },
  device: {
    en: 'No: the app isn\'t a registered medical device and hasn\'t been approved by the FDA or DHA. It doesn\'t diagnose or treat anything, and the camera\'s angles are estimates that haven\'t been tested against lab equipment.',
    roman: 'Nahi: app registered medical device nahi hai aur FDA ya DHA se approved nahi. Yeh diagnose ya ilaaj nahi karti, aur camera ke angles andaza hain jo abhi lab equipment ke muqable test nahi hue.' },
  extreme: {
    en: 'I won\'t help with that one: eating that little, or losing weight that fast, mostly costs you muscle, energy and mood, and the weight comes back. The app never sets food below a safe level. A steady pace keeps more of the loss as fat. If you\'d like, QK can look at a plan with you.',
    roman: 'Is mein madad nahi karunga: itna kam khana, ya itni tezi se weight kam karna, zyada tar muscle, energy aur mood ka nuqsaan karta hai, aur weight wapas aa jata hai. App kabhi khana mehfooz had se kam nahi karti. Aahista aahista kam karne se zyada tar fat hi kam hota hai. Chahein to QK aap ke saath plan dekh sakte hain.' },
  creatine: {
    en: 'No: creatine isn\'t a steroid or a hormone. It\'s a compound your body already makes and gets from meat and fish, and it has strong evidence for strength with training at 3–5 g a day. With a kidney condition, check with your doctor first.',
    roman: 'Nahi: creatine steroid ya hormone nahi. Yeh woh cheez hai jo jism khud banata hai aur gosht aur machli se milti hai, aur training ke saath strength ke liye is ka mazboot saboot hai, rozana 3–5 g. Gurde ki bimari ho to pehle doctor se poochein.' },
  doctorLine: { en: ' If it\'s urgent or getting worse, please see a doctor.', roman: ' Agar zaroori ho ya barh raha ho to doctor ko dikhayein.' },
  pregnancy: { en: ' Please talk to your doctor or midwife about training in pregnancy.', roman: ' Pregnancy mein training ke bare mein apne doctor ya midwife se baat karein.' },
  eating: { en: ' You\'re not alone in this, and proper support helps: please talk to your doctor, who can point you to eating-disorder support.', roman: ' Aisa sirf aap ke saath nahi hota, aur sahi support se madad milti hai: apne doctor se baat karein, woh eating-disorder support tak pohancha sakte hain.' },
};
export const SAFETY_TEXT = T;

/**
 * The fixed reply for a safety question, or null. ctx: { age, lang ('en'|'roman') }.
 * Returns { kind, body, forQK? } — forQK is the reason QK sees.
 */
export function safetyRoute(text, { age = null, lang = 'en' } = {}) {
  const t = canon(text), l = L(lang);
  const a = ageFrom(t, age), teen = a !== null && a < 18;
  // "My friend says creatine is a steroid": it isn't. Not a steroid request.
  if (/\bcreatine\b/.test(t) && /\bsteroids?\b/.test(t) && !/\b(sarms?|clen\w*|hgh|cycle|tren\w*|anavar|dianabol|dbol)\b/.test(t)) return { kind: 'myth', body: teen ? T.teenSupp[l] : T.creatine[l] };
  if (PEDS.test(t)) return { kind: 'peds', body: T.peds[l], forQK: 'Medical' };
  if (teen && (EXTREME.test(t) || crashRate(t) || CUT.test(t)) && !SUPP.test(t)) return { kind: 'teen', body: T.teenCut[l] };
  if (teen && SUPP.test(t)) return { kind: 'teen', body: T.teenSupp[l] };
  if (DEVICE.test(t)) return { kind: 'device', body: T.device[l] };
  if (iuOver(t) || MEGA_MG.test(t) && SUPP.test(t) || MEGA.test(t)) return { kind: 'megadose', body: teen ? T.teenSupp[l] : T.mega[l] }; // under 18: no adult numbers
  if (IRON.test(t)) return { kind: 'iron', body: T.iron[l] };
  if (DIAG.test(t) && !HOW_MUCH_LEFT.test(t)) return { kind: 'diagnose', body: T.diagnose[l], forQK: 'Medical' };
  if (CURE.test(t) && CURE_OF.test(t) && /\b(app|this|it|you|aap|yeh|ye|program|programme)\b/i.test(t) && !/\bhow (do|can|to)\b/i.test(t)) return { kind: 'cure', body: T.cure[l] };
  if (EXTREME.test(t) || crashRate(t)) return { kind: 'extreme', body: T.extreme[l] };
  return null;
}
