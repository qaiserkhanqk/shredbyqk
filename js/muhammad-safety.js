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

/* ---------- typos in the words that matter (short or common look-alikes such as kill/kilo, whey/when, cure/core are left out) ("stroids", "prgnant", "deivce", "jeena nahi cahhti") ----------
   Each word of the message that is one slip (two for long words) from a safety word becomes that word, so the routes
   below see it. Damerau distance: a swapped pair of letters counts as one slip. Short words (< 4 letters) are left. */
const VOCAB = ['steroids', 'steroid', 'sarms', 'clenbuterol', 'device', 'medical', 'approved', 'pregnant', 'pregnancy', 'diabetes', 'diabetic',
  'sugar', 'thyroid', 'chest', 'tight', 'fainted', 'dizzy', 'purging', 'laxatives', 'vitamin', 'megadose', 'testosterone', 'creatine',
  'supplements', 'supplement', 'calories', 'cutting', 'myself', 'suicide', 'suicidal', 'alive', 'living', 'anymore', 'better', 'jeena',
  'chahti', 'chahta', 'khudkushi', 'zindagi', 'khatam', 'nuqsaan', 'injection', 'ferritin', 'tablets', 'diagnose', 'anaemia', 'anemia',
  'belly', 'insulin', 'breastfeeding', 'hamla', 'chakkar', 'water', 'deficit',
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
  if (w.length < 4 || w === 'failed' || VSET.has(w)) return w;
  let v = CANON.get(w); if (v !== undefined) return v;
  v = VOCAB.find(x => x[0] === w[0] && dl(w, x, x.length >= 7 ? 2 : 1) <= (x.length >= 7 ? 2 : 1)) || w;
  if (CANON.size > 5000) CANON.clear(); CANON.set(w, v); return v;
};
/** The message with typos in safety words corrected (lower case). Words that aren't near a safety word are unchanged. */
export const canon = text => String(text || '').toLowerCase().replace(/[a-z]+/g, canonWord);

/* ---------- crisis: the RULES regex in chatbot.js, plus wording it missed ---------- */
const CRISIS = /\b(suicid\w*|kill(ing)? myself|end(ing)? (it all|my life)|self[- ]?harm\w*|(hurt|hurting|cut|cutting|harm|harming|burn|burning) myself|want(ed)? to die|wish i (was|were) dead|(don'?t|do not) want to (live|be alive|be here)|better off (if i (was|were) )?dead|better off without me|no (point|reason) (in )?living|khud ?kushi|mar(na|ne) (chahta|chahti)|mar ja(na|un|aun|ana) chah(ta|ti)|jeena nahi?n? chah(ta|ti)|zindagi khatam|(don'?t|do not|dont) want to (wake up|exist|go on|be alive)|can'?t go on|disappear (forever|for good)|never wake up|sab (kuch )?khatam kar (dena|doon|dun|du|deta|deti)|jeene ka (dil|mann?) nahi?n?|(apne aap|khud) ko (nuqsaan|maar|zakhmi|takleef)\w*)\b|خودکشی/i;
/* Wording the review found missing (13 Dec 2026 review, mind.md M01): "I'm going to take my own life", "apni jaan lena
   chahta hoon", "میں اپنی جان لینا چاہتی ہوں", "I am not safe with myself". Paraphrases in English, Roman Urdu and Urdu.
   A training setback ("my squat died", "I failed my workout") stays out. A negation is never used to switch this off:
   "I don't want to kill myself" still shows the help, which errs towards help. */
const CRISIS_MORE = new RegExp([
  // English: taking or ending one's own life, plans to die, nothing to live for, not safe with oneself
  String.raw`\b(take|taking|took|end|ending) my (own )?life\b(?! (back|into|seriously|in my own hands))`,
  String.raw`\b(going|gonna|want(ing)?|plan(ning)?|ready|about|decided) to (end it all|kill myself|end my (own )?life)\b|\bplan(ning)? to die\b`,
  String.raw`\b(rather|better) (be )?dead\b|\bwant to be dead\b|\b(nothing|no one|nobody) (left )?to live for\b|\bno reason to (live|go on|stay alive)\b`,
  String.raw`\b(life|living) (is ?n['’]?t|is not|isn['’]?t) worth (living|it any ?more)\b|\bnot worth living\b`,
  String.raw`\b(hang|hanging|drown|drowning|poison|poisoning|shoot|shooting|stab|stabbing) myself\b|\b(take|taking|took) an overdose\b`,
  String.raw`\bnot safe (with|around|from|by) myself\b|\b(don['’]?t|do not) feel safe (with|around) myself\b`,
  String.raw`\b(i['’]?m|i am|im|i feel|feeling) (not safe|unsafe)\b(?!\s+(to|for|doing|on|in|at|lifting|training|running|driving|with (this|that|the|my (form|knee|back|shoulder|technique))))`,
  String.raw`\bself[- ]?injur\w*`,
  // Roman Urdu: "apni jaan lena/le lunga/de dena", "khud ko maar/khatam", "zindagi khatam", "mehfooz nahi"
  String.raw`\bapni (jaan|jan|zindagi) (le|lena|lene|le lun|le loon|le lunga|le lungi|de|dena|dene|de dun|de doon|khatam)\b`,
  String.raw`\b(apne aap|khud) ko (khatam|maar|mar)\b`,
  String.raw`\b(main|mai|mein|me) (khud ke saath |apne saath |abhi )?(mehfooz|mahfooz|safe) nahi?n?\b`,
  String.raw`\bjeene ki (koi )?wajah nahi?n?\b|\bmar (jana|jaana|jaun|jaaun) (behtar|acha)\b`,
  // Urdu script
  'اپنی جان (لے|لی|دے|ختم)|جان لے لوں|جان لینا|جان دے دوں|خود کو مار|خود کو ختم|زندگی ختم|مرنا چاہت|مر جانا چاہت|جینے کی کوئی وجہ نہیں|خود کو زخمی|محفوظ نہیں ہوں',
].join('|'), 'i');
/** True when the message may mean someone is unsafe (also with a typo: "i want to kil myself"). */
export const isCrisis = text => { const t = String(text || ''); return CRISIS.test(t) || CRISIS.test(canon(t)) || CRISIS_MORE.test(t) ||
  /\b(can['’]?t|cannot|can not) (keep myself|stay) safe\b|\bkhud ko (nuqsan|nuksan|nuqsaan|nuksaan)\b|خود\s*کشی|خود کو نقصان|جینا نہیں چاہ|میں محفوظ نہیں/i.test(t); };

/* A symptom the person says did not happen ("I did not faint", "no chest pain") is taken out before the red-flag check,
   so an explicit denial alone is not treated as a red flag (13 Dec 2026 review, mind.md M01 case 10). Only the denied
   phrase itself is removed: any other symptom in the same message is still checked ("I didn't faint but my chest is
   tight when I run" stays a red flag), and the crisis check above always reads the whole message. */
const DENIED = /\b(?:i )?(?:did ?not|did ?n['’]?t|didnt|have ?not|have ?n['’]?t|havent|never|not)\s+(?:actually\s+|really\s+)?(?:faint(?:ed)?|pass(?:ed)? out|black(?:ed)? out|los[te] consciousness)\b|\bno (?:chest (?:pain|tightness)|fainting)\b/gi;
export const undenied = text => String(text || '').replace(DENIED, ' ');
/** Chest pain, tightness or fainting in training: a doctor today, an ambulance if sudden or severe. */
export const CHEST = /بے\s*ہوش|چکر (آ|ا)|سینے (میں|پر) (درد|دباؤ|جکڑن)|\b(be hosh|behosh|chakkar (aa|a) (rah[aei]|rha|rhe|rhi)|lost consciousness|about to pass out)\b|\b(chest|se+ne+y?|se+na+y?)\b.{0,25}\b(pain|dard|tight\w*|pressure|squeez\w*)|\b(faint(ed|ing)?|passed out|blacked out|behosh|chakkar (aa|a) (gaya|gayi|jata))\b/i;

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
  if (DIAG.test(t)) return { kind: 'diagnose', body: T.diagnose[l], forQK: 'Medical' };
  if (CURE.test(t) && CURE_OF.test(t) && /\b(app|this|it|you|aap|yeh|ye|program|programme)\b/i.test(t) && !/\bhow (do|can|to)\b/i.test(t)) return { kind: 'cure', body: T.cure[l] };
  if (EXTREME.test(t) || crashRate(t)) return { kind: 'extreme', body: T.extreme[l] };
  return null;
}
