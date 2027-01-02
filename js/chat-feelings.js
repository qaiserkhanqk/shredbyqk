// An ordinary human feeling said to Muhammad: sadness, worry, panic, grief, loneliness (31 Dec 2026). It is heard first, with
// one small thing to do and a person to turn to, instead of whatever app page the words happened to match ("I cry every day"
// was answered with sunscreen). This is the quiet level BELOW the crisis alarm and the gentle check in js/muhammad-safety.js,
// which always run first and are not changed here. It assesses nothing, stores nothing and names no condition.
// Phrase lists and words are [J], not reviewed: on the psychologist's list (docs/clinical-review/mind.md). Pure; no network.
import { plain } from './muhammad-safety.js';

const norm = t => plain(t).toLowerCase().replace(/\bim\b/g, "i'm").replace(/\bcant\b/g, "can't").replace(/\bive\b/g, "i've").replace(/\s+/g, ' ').trim();
const ME = String.raw`(?:i'?m|i am|i feel|i'?ve been|i have been|i'?ve been feeling|i have been feeling|i keep feeling|i get|i'?m feeling|i am feeling|^feeling|^feel|^so|^really|^very)`;
const VERY = String.raw`(?: (?:so|very|really|just|always|quite|too|a bit|all|extremely|constantly|completely|pretty|feeling|getting|and|bohat|bahut)){0,3}`;
const re = (...a) => new RegExp(a.join('|'), 'i');
const TESTS = [
  // Said about most days, or everything: the gentle check, with the numbers (softCheckText).
  ['check', re(String.raw`\bnothing (?:feels|is|seems) worth (?:it|anything|doing)\b`, String.raw`\bi (?:keep |just )?cry(?:ing)? (?:every ?day|every night|all the time|all day|myself to sleep|daily|constantly)\b`, String.raw`\bcan'?t stop crying\b`,
    // Said about weeks or most days (31 Dec 2026, second walk): "I've been crying every day for weeks" had the lightest reply.
    String.raw`\bi(?:'ve| have) (?:just )?been crying (?:every ?day|every night|all (?:day|week|month|the time)|a lot|so much|non ?stop|for (?:days|weeks|months)|constantly|myself to sleep)\b`,
    // The same with "I've" left out, only where a sentence starts: "my baby has been crying" is not about them.
    String.raw`(?:^|[.!?\n])\s*(?:just |also )?been crying (?:every ?day|every night|all (?:day|week|month|the time)|a lot|so much|non ?stop|for (?:days|weeks|months)|constantly|myself to sleep)\b`,
    String.raw`\b(?:tired|sick|exhausted) of (?:everything|life)\W*$`,
    String.raw`${ME}${VERY} empty\b(?!.{0,12}\bstomach\b)`, String.raw`\b(?:roz|har waqt|har roz|sara din) (?:rona|rota|roti)\b`, 'ہر وقت رونا|روز روت[اےی]')],
  ['panic', re(String.raw`\b(?:hav(?:e|ing)|had|getting|get) (?:a |an |another )?(?:panic|anxiety) attacks?\b`, String.raw`\bpanic attack (?:ho|aa|a) ?rah[aei]\b`, String.raw`\bi'?m panicking\b`)],
  ['grief', re(String.raw`\b(?:i |we |just |i'?ve |have )(?:just |recently )?lost my (?:dad|father|mum|mom|mother|brother|sister|son|daughter|husband|wife|baby|child|grand\w+|friend|best friend|uncle|aunt|cousin|partner)\b(?!'s?\b)`,
    String.raw`\bmy (?:dad|father|mum|mom|mother|brother|sister|son|daughter|husband|wife|child|grand\w+|friend|best friend|uncle|aunt|cousin|partner|dog|cat) (?:has |just |recently )*(?:died|passed away|passed)\b`,
    String.raw`\b(?:inteqal|intiqal|intaqal) ho ga\w+`, 'انتقال ہو گی|وفات پا گ')],
  ['lonely', re(String.raw`${ME}${VERY} (?:lonely|isolated)\b`, String.raw`\bi (?:have|'ve got|got) (?:no|zero) friends\b|\bno one to talk to\b|\bnobody to talk to\b|\b(?:nobody|no one) (?:understands|listens to|talks to) me\b`, String.raw`\bmain ?${VERY} akel[ai]\b`, 'میں (?:بہت )?اکیل')],
  ['worry', re(String.raw`${ME}${VERY} (?:anxious|stressed(?: out)?|overwhelmed|burn(?:t|ed) out|worried sick|panicky|on edge)\b`, String.raw`\bmy (?:mind|thoughts|head) (?:keeps? |is |are |won'?t )?(?:stop )?(?:racing|spinning|stop)\b`, String.raw`\bcan'?t stop worrying\b|\beverything (?:is|feels) (?:just |all )?too much\b|${ME}${VERY} (?:scared|afraid|frightened|terrified)\W*$`,
    String.raw`\b(?:bohat|bahut|bht|main|mein) ?${VERY} (?:pareshan|tension)\b|\bghabrahat\b`, 'پریشان ہوں|گھبراہٹ|ٹینشن')],
  ['low', re(String.raw`${ME}${VERY} (?:sad|depressed|miserable|heartbroken|unhappy|feeling low|low|down)\b(?! (?:(?:on|in|to|by|carb|fat|energy|kg|weight)\b|\d))`, String.raw`\budaa?s\w*\b|\bdil (?:\w+ )?bha+ri\b`, String.raw`${ME}${VERY} (?:nothing|numb|ashamed|useless|broken|lost|like a failure)\W*$|\bhate (?:how|the way) i look\b|\bi (?:have )?relapsed\b`,
    String.raw`\bmy (?:wife|husband|partner|boyfriend|girlfriend|fianc\w+) (?:just |has )?(?:left|dumped|cheated on) me\b|\bmy (?:marriage|relationship|family) is (?:falling apart|over|ending|breaking)\b|\b(?:we|i) (?:just )?(?:broke up|got divorced|got dumped)\b|\bi (?:just |have |'ve )?(?:got fired|been fired|lost my job|was fired|been laid off|got laid off)\b`, 'اداس')],
  ['talk', re(String.raw`^i (?:really |just )?(?:need|want) (?:to talk|help|someone|someone to talk to|to talk to someone)\W*$`, String.raw`^(?:mujhe )?kisi se baat karn[ai] hai\W*$|^mujhe madad chahi?ye\W*$`)],
];
// Not a feeling of theirs: a denial, a question about the app or the science, or someone else's.
const NOT = /\b(?:i'?m|i am|not|never|isn'?t) (?:not |never )(?:\w+ )?(?:sad|low|down|stressed|anxious|depressed|lonely|worried)\b|\b(?:i'?m|i am) not\b|^(?:does|do|can|how|what|why|is|are|which|will|should)\b(?!.{0,40}\b(?:i feel|i'?m|am i) (?:so |always |this )*(?:sad|low|anxious|depressed|lonely|stressed|down))/i;
const EATING = re(String.raw`\b(?:skip\w*|stopp?\w*|avoid\w*|not) (?:my |all |most )?(?:meals?|eating|food|lunch|dinner)\b.{0,30}\b(?:feel|look|i'?m|am|being|so|too) ?(?:so |too |like i'?m )?(?:fat|ugly|disgusting|huge)\b`, String.raw`\b(?:scared|afraid|terrified) (?:to eat|of (?:eating|food))\b`,
  String.raw`\b(?:guilty|disgusted|ashamed) (?:after|when|every time|whenever) (?:i )?(?:eat\w*|i'?ve eaten|meals?)\b`, String.raw`\bkhana khane se dar+\b`);
/** Food said with fear, guilt or shame: the existing "Eating problem" route, not a tip. */
export const eatingWorry = text => EATING.test(norm(text));

const WORDS = {
  panic: { en: 'That feels awful, and it does pass. Put both feet on the floor. Breathe in gently, then out slowly, a little longer than in. I will be here. When you can, open Mind and tap Ground myself.',
    roman: 'Yeh bohat bura lagta hai, aur yeh guzar jata hai. Dono paon zameen par rakhein. Aaram se saans andar lein, phir ahista bahar, thori lambi. Jab ho sake, Mind kholein aur Ground myself dabayein.',
    ur: 'یہ بہت برا لگتا ہے، اور یہ گزر جاتا ہے۔ دونوں پاؤں زمین پر رکھیں۔ آرام سے سانس اندر لیں، پھر آہستہ باہر، تھوڑی لمبی۔ جب ہو سکے، Mind کھولیں اور Ground myself دبائیں۔' },
  grief: { en: 'I am so sorry. There is nothing you need to do or fix today. Be with people who knew them if you can, and eat and rest a little.',
    roman: 'Mujhe bohat afsos hai. Aaj kuch karna ya theek karna zaroori nahi. Ho sake to apnon ke saath rahein, thora khayein aur aaram karein.',
    ur: 'مجھے بہت افسوس ہے۔ آج کچھ کرنا یا ٹھیک کرنا ضروری نہیں۔ ہو سکے تو اپنوں کے ساتھ رہیں، تھوڑا کھائیں اور آرام کریں۔' },
  lonely: { en: 'That is a hard feeling, and I am glad you said it. Is there one person you could message today, even just hello? In Mind, Reach someone I trust opens a message for you.',
    roman: 'Yeh ehsaas mushkil hota hai, aur acha kiya ke aap ne bataya. Kya aaj kisi ek apne ko message ho sakta hai, sirf salam hi sahi? Mind mein Reach someone I trust se message khul jata hai.',
    ur: 'یہ احساس مشکل ہوتا ہے، اور اچھا کیا کہ آپ نے بتایا۔ کیا آج کسی ایک اپنے کو پیغام ہو سکتا ہے، صرف سلام ہی سہی؟ Mind میں Reach someone I trust سے پیغام کھل جاتا ہے۔' },
  worry: { en: 'That sounds like a lot to carry. You do not have to solve it now. Take one slow breath out. Then open Mind: Write it down gets it out of your head, and Peace slows your breathing.',
    roman: 'Lagta hai aap par bohat kuch hai. Abhi sab hal karna zaroori nahi. Ek lambi saans bahar chorein. Phir Mind kholein: Write it down se baat dimagh se nikal jati hai, aur Peace saans ko ahista karta hai.',
    ur: 'لگتا ہے آپ پر بہت کچھ ہے۔ ابھی سب حل کرنا ضروری نہیں۔ ایک لمبی سانس باہر چھوڑیں۔ پھر Mind کھولیں: Write it down سے بات دماغ سے نکل جاتی ہے، اور Peace سانس کو آہستہ کرتا ہے۔' },
  talk: { en: 'I am here. Tell me what is going on, in your own words. If you would rather have a person, Reach someone I trust in Mind opens a message for you.',
    roman: 'Main yahan hoon. Apne alfaz mein batayein ke kya ho raha hai. Agar kisi insaan se baat karni ho to Mind mein Reach someone I trust se message khul jata hai.',
    ur: 'میں یہاں ہوں۔ اپنے الفاظ میں بتائیں کہ کیا ہو رہا ہے۔ اگر کسی انسان سے بات کرنی ہو تو Mind میں Reach someone I trust سے پیغام کھل جاتا ہے۔' },
  low: { en: 'I am sorry it feels like this, and I am glad you told me. You do not have to do anything big today. Would it help to tell one person you trust, or to write it down in Mind?',
    roman: 'Afsos hai ke aisa lag raha hai, aur acha kiya ke aap ne bataya. Aaj kuch bara karna zaroori nahi. Kya kisi ek apne ko batana, ya Mind mein likh lena madad karega?',
    ur: 'افسوس ہے کہ ایسا لگ رہا ہے، اور اچھا کیا کہ آپ نے بتایا۔ آج کچھ بڑا کرنا ضروری نہیں۔ کیا کسی ایک اپنے کو بتانا، یا Mind میں لکھ لینا مدد کرے گا؟' },
};
// Always said, whichever feeling it was.
const LINE = { en: 'If it keeps on, a doctor or counsellor can help. If you ever feel unsafe, open Help now.', roman: 'Agar yeh chalta rahe to doctor ya counsellor madad kar sakte hain. Agar kabhi khud ko mehfooz na lagein to Help now kholein.', ur: 'اگر یہ چلتا رہے تو ڈاکٹر یا کاؤنسلر مدد کر سکتے ہیں۔ اگر کبھی خود کو محفوظ نہ لگیں تو Help now کھولیں۔' };
// "Numb" about a feeling, not a limb. True only with a feeling beside it and no body part, pain or exercise anywhere in the message;
// a numb arm, or "numb" on its own, keeps the injury and warning-sign answers (js/chatbot.js preRoute asks bodySign first).
const NUMB_FELT = /\b(?:emotionally|mentally) numb\b|\bnumb (?:inside|to everything|to it all)\b|\bnumb and (?:\w+ )?(?:empty|sad|alone|lonely|hopeless|lost|tired of (?:everything|life|it all))\b|\b(?:empty|sad|alone|lonely|tired of (?:everything|life)) and numb\b/i;
const BODY_WORD = /\b(?:arms?|legs?|foot|feet|toes?|hands?|fingers?|thumbs?|wrists?|elbows?|shoulders?|neck|back|spine|hips?|thighs?|knees?|shins?|calf|calves|ankles?|heels?|face|lips?|tongue|jaw|chest|groin|saddle|bottom|bum|skin|side|body|muscles?|pain\w*|hurts?|ache\w*|tingl\w*|weak\w*|inject\w*|squats?|bench|dead ?lifts?|sets?|reps?|runs?|running|training|workout|gym)\b/i;
export const numbFeeling = text => { const t = norm(text); return NUMB_FELT.test(t) && !BODY_WORD.test(t); };
// Low mood said beside something else ("nauseous and hopeless", "bimar hoon aur akela hoon"), theirs and not denied. js/chatbot.js preRoute puts
// the kind words first for these, whatever else the reply is about (31 Dec 2026: separate word lists kept missing one). [J], as above.
const LOW_WORDS = new RegExp([String.raw`\b(?:feel(?:ing|s)?|felt|been) (?:(?:so|very|really|quite|pretty|just) )?(?:low|down|flat|empty) (?:for|since|every|most|all)\b(?! (?:carb|energy|fat|sodium))`, String.raw`(?<!\bmy (?!life\b)\w+(?: \w+)? (?:is|are|was|looks?|feels?) (?:so |just |really )?)\b(?:hopeless(?! (?:at|with|on|in|form)\b)|worthless|miserable(?! (?:weather|day|rain|run|session|workout|time|at|with|in)\b)|heartbroken)\b`, String.raw`\b(?:can'?t|cannot|won'?t) stop crying\b`, String.raw`\bcrying (?:(?:all|every) ?(?:day|night|the time|morning)|non ?stop)\b`, String.raw`\b(?:i|been|just|^)\W*(?:\w+ )?(?:in tears|cried (?:myself|all (?:day|night)|non ?stop))\b|^cried\b`, String.raw`\bterrified\W*$|\bno hope\b(?! of)|\blost (?:all |any )?interest in (?:everything|life|anything)\b|(?<!\b(?:pr|pb|1rm|lift|squat|bench|deadlift|set|reps?|race|workout)\b.{0,30})\bfeel(?:ing)? like a (?:total |complete )?failure\b`, String.raw`\bdil toot\w*\b|\bro ro ke\b|\bkuch (?:bhi )?ach[ah]a? nah[ie]n? lag\w*`,
  String.raw`\b(?:so|feel|feeling|sick and|ill and|unwell and|all|and) (?:(?:so|very|really|completely|totally|all|just) )*(?:lonely\b|alone\b(?! (?:time|(?:at|in) (?:home|the gym))\b))`, String.raw`\b(?:no ?one|nobody) (?:to talk to|cares(?: about me)?\W*$|understands me)\b|\b(?:no ?one|nobody) cares\W*$`, String.raw`\bno point (?:any ?more|in anything)\b|\bnothing matters\b|\b(?:tired|fed up) (?:of|with) (?:life|everything)\W*$`,
  String.raw`(?<!\b(?:gym|park|class) (?:mein|me|main|par|pe) )\bakel[aie] (?:hoon|hun|hu|mehsoos|feel)\b`, String.raw`\brona aa? ?rah[ai]\b|\bro rah[aei] ho+n\b|\bmayoos\b|\budaa?s\b|\b(?:bohat|bahut|bht) pareshan\b`, 'اکیل[اےی] (?:ہوں|محسوس)|رونا (?:آ|نہیں رک)|رو رہ[اےی] ہوں|مایوس|اداس|بہت پریشان|پریشان ہوں'].join('|'), 'i');
const NOT_THEIRS = /\b(?:baby|babies|newborn|infant|toddler|bacha|bachi|bache)\b(?!.{0,80}\b(?:i am|i'm|i feel|i can'?t|main|mujhe)\b)(?<!\b(?:i am|i'm|i feel|i can'?t)\b.{0,80})|\bmy (?:\w+ )?(?:son|daughter|kids?|child|children|wife|husband|partner|friend|mum|mom|mother|dad|father|brother|sister|dog|cat)\b(?!.{0,60}\b(?:i am|i'm|i feel|i can'?t)\b)|\bmer[aei] (?:bacha|bachi|beta|beti|biwi|shohar|dost|ammi|abbu)\b|\b(?:not|never|no longer|isn'?t) (?:\w+ )?(?:hopeless|worthless|miserable|alone|lonely|heartbroken)\b/i;
export const lowWords = text => { const t = norm(text); return LOW_WORDS.test(t) && !NOT_THEIRS.test(t); };
/** null | { kind: 'check' } | { kind, body }. lang: 'en' | 'roman' | 'ur' (the caller's langOf). */
export function feelingOf(text, lang = 'en') {
  const t = norm(text); if (!t || NOT.test(t)) return null;
  const hit = TESTS.find(([, r]) => r.test(t)); if (!hit) return null;
  if (hit[0] === 'check') return { kind: 'check' };
  const l = WORDS.low[lang] ? lang : 'en';
  return { kind: hit[0], body: `${WORDS[hit[0]][l]} ${LINE[l]}` };
}

/* THE NET [J]. Word lists miss most of what people really say. So a personal statement (not a question) with no word about
   training, food, the body or the app is asked about kindly, never answered with whichever page matched one of its words. */
const PERSONAL = /^(?:so |and |but |well |honestly |today |hey |hi )?(?:i|i'?m|i'?ve|my|me|we|nobody|no one|everyone|everything|nothing|life|mera|meri|mere|main|mein|mujhe|hum|sab)\b/i;
const ASKS = /\?|\b(?:how|what|when|where|which|why|who|can (?:i|you)|could|should|would|do (?:i|you)|does|is it|are there|tell me|show|explain|give me|help me|remind|want|need|like|love|prefer|kaise|kya|kab|kahan|kyun?|kitn\w+|chahi?ye|batao|bata\w*|karna|karni|sakt\w+)\b/i;
const TOPIC = /\d|\b(?:train\w*|work(?:ing|ed)? ?outs?|gym|exercis\w*|lift\w*|squat\w*|bench\w*|dead ?lifts?|press\w*|curl\w*|cardio|run\w*|ran|walk\w*|steps?|sets?|reps?|weights?|kg|kilos?|lbs?|programm?e?s?|plan\w*|session\w*|rest\w*|recover\w*|sore\w*|muscle\w*|strength|strong\w*|weak\w*|power|sport\w*|football|cricket|hyrox|marathon|race\w*|play\w*|match|coach\w*|trainer|form|warm\w*|stretch\w*|mobil\w*|yoga|pilates|swim\w*|cycl\w*|bike|goal\w*|progress\w*|streak\w*|miss\w*|skip\w*|finish\w*|complet\w*|log\w*|track\w*|food|eat\w*|ate|meals?|diet\w*|calorie\w*|kcal|protein|carbs?|fat|fats|sugar\w*|salt|water|drink\w*|drank|tea|chai|coffee|breakfast|lunch|dinner|snack\w*|fast\w*|ramadan|ramzan|roza|iftar\w*|sehri|suhoor|hungry|hunger|craving\w*|bloat\w*|stomach|gut|digest\w*|vegan|vegetarian|halal|chicken|rice|roti|daal|eggs?|milk|sleep\w*|slept|tired\w*|energy|nap|bed|body|belly|arms?|legs?|knees?|back|shoulders?|hips?|neck|ankles?|wrists?|chest|abs|core|glutes?|pain\w*|hurt\w*|injur\w*|skin|acne|face|hair|scalp|teeth|eyes?|nails?|heart|blood|bp|pressure|test\w*|results?|report\w*|vitamin\w*|iron|ferritin|cholesterol|glucose|hba1c|thyroid|tsh|liver|kidney\w*|uric|h(?:a)?emoglobin|lab\w*|genes?|dna|supplement\w*|creatine|whey|doctor|medic\w*|sick|ill|cold|flu|fever|cough|head\w*|migraine\w*|period\w*|cycle\w*|pregnan\w*|baby|birth|menopaus\w*|cramp\w*|hormon\w*|height|size\w*|waist|bmi|age|app|apps|phone|camera|video\w*|photo\w*|screen\w*|button\w*|scan\w*|account|password|login|email|name|data|privacy|settings?|notification\w*|reminder\w*|sound|voice|music|watch|garmin|whoop|fitbit|apple|android|iphone|website|update\w*|crash\w*|bugs?|broken|load\w*|sync\w*|internet|download\w*|pay\w*|price|cost\w*|subscri\w*|cancel\w*|prayer|namaz|salah|quran|dua|allah|umrah|hajj|travel\w*|holiday\w*|trip|hotel|office|desk|motivat\w*|lazy|bored|excited|happy|great|good|fine|ok|okay|better|thanks?|done|ready|back|khana|khaya|neend|dard|wazan|vazan|sehat|jism|pani|paani|mann?)\b/i;
export const personalNote = text => { const t = norm(text); return PERSONAL.test(t) && !ASKS.test(t) && !TOPIC.test(t) && t.split(' ').length >= 2; };
export const NOTE = Object.freeze({
  en: 'Thank you for telling me. Is it about how you feel, or about your training or food? If it feels heavy, Help now in Mind is there any time.',
  roman: 'Batane ka shukriya. Kya yeh dil ki baat hai, ya training ya khane ki? Agar dil bhaari ho to Mind mein Help now har waqt maujood hai.',
  ur: 'بتانے کا شکریہ۔ کیا یہ دل کی بات ہے، یا ٹریننگ یا کھانے کی؟ اگر دل بھاری ہو تو Mind میں Help now ہر وقت موجود ہے۔',
});
