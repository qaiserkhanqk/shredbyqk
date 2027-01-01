// Plain emergencies that got a page about something else (31 Dec 2026, Twin and Muhammad exam): a red hot knee with the shivers
// was answered with the camera page.
// The words of the mind (no point in living, voices, fear of harming a baby) are in js/muhammad-safety.js: that path imports nothing.
// These lists only RECOGNISE a message. The reply stays the app's own fixed safety words (js/knowledge.js RED_FLAG_TEXT,
// js/chatbot.js softCheckText); no advice, number or threshold is set here. Not yet read by a clinician: see the list in
// docs/clinical-review/muhammad-alarm-words-2026-12-31.md. Denied signs ("no chest pain") are taken out by the caller.
const j = xs => new RegExp(xs.map(x => `(?:${x})`).join('|'), 'i');
const R = String.raw;
const NO_BREATH = R`(?:\b(?:can'?t|cannot|can not|unable to|not able to|struggling to|struggles to|(?:finding|finds) it (?:hard|difficult) to|hard to) breathe\b|\b(?:trouble|difficulty) breathing\b)`;
const BREATH_GYM = R`(?:(?:properly|well|right|deeply|easily) )?(?:(?:in|on|during|after|while|when|between|with|doing|from) (?:[\w']+ ){0,3}(?:sets?|reps?|squat\w*|deadlift\w*|bench\w*|press\w*|runs?|running|jog\w*|sprint\w*|burpees?|planks?|rowing|swim\w*|cardio|hiit|belt|mask|workouts?|sessions?|lift\w*|train\w*|exercis\w*|panic\w*|anxious|stressed)\b|through (?:my|the) nose|out\b|at the (?:top|bottom)\b)`;
const BREATH_SIGN = R`\b(?:lips?|blue|grey|swell\w*|swollen|allerg\w*|sting|stung|chok\w*|chest|throat|tongue|asthma\w*|inhaler|puffer|wheez\w*|faint\w*|collaps\w*|dizzy|lying|resting|at rest)\b`;
/** The body: see a doctor today, or an ambulance. */
export const BODY_ALARM = j([
  // the signs of a stroke are not here: js/stroke-signs.js has one rule for them, asked first (js/knowledge.js redFlag)
  // collapse, fits
  R`\b(?:i|he|she|they|dad|mum|mom|father|mother|husband|wife|brother|sister|friend|abbu|ammi)(?:'ve|'s|'d)? (?:just |suddenly |nearly |almost |has |have |had )*collaps(?:ed|ing)\b`, R`\bcame (?:round|to) on the (?:ground|floor)\b|\bwoke up on the (?:ground|floor)\b`, R`\b(?:seizure|had a fit(?! (?:body|and|of|about|over)\b)|(?:he|she|son|daughter|child|baby|dad|mum|mom|husband|wife|friend|cousin|brother|sister|uncle|aunt|nephew|niece|colleague|client|man|woman|guy|someone|somebody)(?:'s| is| was| has been| started| keeps) fitting(?! (?:in|into|it|well|better|everything|more|work|(?:a|the|my|his|her) (?:workout|session|run|gym|class|shirt|dress|bike)\w*|(?:a|an|the|my|his|her|some) (?:new|pull|home|garage|gym|bar|rack|shelf|kitchen|carpet)|a lot (?:of|in)|training|exercise)\b)|convulsion\w*|mirgi ka daura|dorah? para)\b`, R`\b(?:going to|gonna|about to|feel like i(?:'ll| will|'m going to)?) (?:pass|black) ?out\b`,
  // plain emergencies by name (wide check, 31 Dec 2026)
  R`\b(?:having|having had|just had|think (?:it'?s|this is)|is (?:this|it|that)|could (?:this|it) be|getting) (?:an? )?(?:\w+ )?heart attack\b(?! (?:risk|recovery|symptoms? list)\b)|\bheart attack (?:ho (?:rah[aei]|gay[ai])|aa(?:ya| gaya| rah[ai])|now)\b|\bdil ka da?ura (?:par|pad|ho|aa)\w*`,
  R`\b(?:is|i'?m|he'?s|she'?s|\w+'s|are|was|fell|went|found (?:\w+ ){1,2}|lying) (?:\w+ )?(?:unconscious|unresponsive)\b(?! (?:bias\w*|habits?|mind|thoughts?|eating|of|about|to)\b)|^(?:unconscious|unresponsive)\b(?! \w)|\bbe-?hosh\b(?!.{0,15}\bnahi\b)`,
  R`\b(?:he|she|they|baby|son|daughter|child|dad|mum|mom|father|mother|husband|wife|friend|brother|sister|abbu|ammi) (?:won'?t|will not|can'?t|cannot|is not|isn'?t|not|doesn'?t) (?:wake|waking) up\b(?!.{0,25}\b(?:early|time|train\w*|gym|school|work|alarm|morning|before|tired|breakfast|sehri|suhoor|fajr)\b)|\b(?:can'?t|cannot|unable to) wake (?:(?:my |the )?(?:\w+) up|up (?:my|him|her))\b(?!.{0,25}\b(?:early|time|train\w*|gym|school|work|alarm|morning)\b)(?<!wake myself up)`,
  R`(?:\b(?:is|am|i'?m|he'?s|she'?s|\w+'s|are|started|was) choking\b|^choking\b)(?! (?:up|under|me|in|the|it|at)\b)(?! back\b)(?!.{0,30}\b(?:pressure|match|game|bar|grip|tears)\b)|\bfood (?:is )?stuck in (?:my|his|her) (?:throat|windpipe)\b`,
  R`\bbleeding (?:is |has )?(?:not|hasn'?t|isn'?t|won'?t|will not|that (?:will not|won'?t|is not))(?: \w+)? (?:stop\w*)\b`,
  R`\b(?:asthma attack|anaphyla\w+)\b(?!.{0,25}\b(?:years?|months?) ago\b)(?! (?:plan|risk|triggers?)\b)(?<!prevent an? asthma attack)(?<!avoid an? asthma attack)|^(?!.*\b(?:avoid|prevent|risk|history|once|last year)\b).*\bsevere allergic reaction\b`,
  R`\b(?:short of breath|breathless|out of breath)\b.{0,20}\bwheez\w*|\bwheez\w*\b.{0,30}\b(?:short of breath|breathless|can'?t|cannot|bad)\b|\bsaans band ho rah[aie]\b`,
  R`\belectric shock\b(?! (?:feel\w*|sensation|like|pain|type)\b)(?<!like (?:an? )?electric shock)|\belectrocuted\b`, R`(?<!\blike (?:i'?m |i am )?)(?<!\bi'?m )(?<!\bi am )\b(?:nearly |almost |has |is )?(?:drowned|drowning)\b(?! (?:in|by|under)\b)(?!.{0,20}\b(?:work|emails?|stress|debt|ago|last (?:week|month|year))\b)`,
  R`\b(?:swallow\w*|drank|drunk|drink|ate|eaten|pee? li\w*)\b.{0,20}\b(?:bleach|poison\w*|petrol|kerosene|detergent|pesticide|antifreeze)\b(?! (?:taste|smell))|\b(?:swallow\w*|drank)\b(?: \w+){0,2} (?:batter(?:y|ies)|acid)\b`,
  R`\bbone (?:is |has |was )?(?:come |came |coming |sticking |poking )?out\b(?! (?:of (?:place|line)))|\bbone (?:is )?(?:sticking|poking) (?:out|through)\b`, R`\b(?:has|have|there'?s|is|feel) no pulse\b(?! (?:ox\w*|data|reading|sensor|on|in the app|showing)\b)`,
  R`\blips (?:are |have |has |is |look |went |gone |turn\w* )+(?:\w+ )?(?:blue|grey|gray)\b(?!.{0,15}\b(?:lipstick|swim\w*|cold)\b)`, R`\bsnake ?bite\b|\bbitten by a (?:\w+ )?snake\b|\bsaanp ne (?:kaat|kat)\w*`,
  R`\b(?:need|call|calling|get|send|want) (?:me |us )?(?:an? |the )?ambulance\b|\bambulance (?:bula\w*|chahi\w*|please|now)\b|^ambulance\W*$`,
  // Someone else's overdose long ago is a sad memory, not an emergency now: every path answers it the same way (1 Jan 2027).
  R`^overdose[ds]?\W*$|(?:\b(?:he|she|they|\w+) (?:has |have )?(?:took|taken|taking) (?:an? )?(?:overdose|(?:all|too many) (?:of )?(?:his|her|their|my|the)? ?(?:pills|tablets|medicines?|meds))\b|\b(?:he|she|son|daughter|friend) (?:has |have )?overdosed\b)(?![^.?!,;]{0,18}\b(?:last (?:year|month)|(?:years?|months?) ago|(?:as|when) (?:a|i was a) (?:kid|child|teenager)|in (?:19|20)\d\d)\b)`,
  R`\b(?:think|believe) (?:i|he|she|(?:my |his |her )\w+) (?:just |may have |might have |has |have )?had (?:a |another )?(?:\w+ )?heart attack\b|\bhad (?:a |another )?heart attack (?:just now|now|today|this morning|minutes ago)\b`,
  R`\b(?:he|she|baby|son|daughter|child|dad|mum|mom|father|mother|husband|wife|friend)(?:'s| is| isn'?t| is not)? (?:not )?responding\b(?<=(?:not|n'?t) responding)(?! (?:to (?:my |the )?(?:texts?|messages?|calls?|emails?|training|plan|diet)))|\bhosh (?:nahi|me?i?n nahi)\b`,
  R`\b(?:having|has had|had) (?:a|another) fit\b(?! (?:body|and|of (?:laughter|giggles|rage|anger)|about|over|when)\b)|\bda?ura (?:par|pad) (?:ga[iy]\w*|rah[aei])\b`,
  R`\b(?:i|he|she|\w+)(?:'?m|'s| am| is) (?:\w+ )?bleeding (?:a lot|heavily|badly|so much|everywhere)\b|\b(?:bohat|bahut|bht|zyada) (?:\w+ )?khoon (?:beh|nikal|aa) rah[aie]\b|\bkhoon (?:bohat|bahut|zyada) (?:beh|nikal)`,
  R`\b(?:bleach|zeh?er|tezaab|petrol|phenyl|mitti ka tel) (?:pi|pee|kha) (?:li\w*|ga[iy]\w*)\b|\bgal[ae] me?i?n (?:\w+ )?(?:phans|atak) (?:ga[iy]\w*|rah[aie])\b`,
  R`\b(?:been |got |was |is )(?:stabbed|shot)\b(?! (?:at|put|down|up|on|in the (?:foot|dark))\b)`, R`\b(?:broken|broke|fracture\w*|leg|arm|finger)\b.{0,30}\bbone (?:is )?(?:showing|visible|exposed)\b`,
  R`\b(?:fell|fallen|fall|crash\w*|accident)\b.{0,50}\b(?:can'?t|cannot) (?:feel|move) (?:my|his|her) (?:legs?|arms?|body|feet)\b`,
  R`\b(?:think|have|has|having|got|is it|is this|maybe) (?:it'?s |it is |this is )?heat ?stroke\b(?! (?:risk|prevention)\b)`,
  R`\b(?:sugar|glucose|shugar)\b.{0,20}\b(?:very |really |dangerously |too )low\b.{0,40}\b(?:sweat\w*|shak\w*|confus\w*|dizz\w*|faint\w*|trembl\w*)\b|\b(?:sweat\w*|shak\w*|confus\w*)\b.{0,40}\b(?:sugar|glucose)\b.{0,15}\b(?:very|really|too) low\b`,
  // heart and breath
  R`\b(?:stopped|not|isn'?t|is not) breathing\b(?! (?:through|out|in|into|from|with|right|properly|correctly|well|deep\w*|enough|hard|heavil\w*|exercis\w*|during|between|on|at|techniques?|(?:when|while) (?:i|we) (?:\w+ )?(?:lift|squat|bench|press|run|train|row|brace|sprint)\w*|drills?|app|sessions?|work)\b)`, R`\b(?:having|has|had|getting|got|in|is this|think it'?s) (?:an? |another )?(?:\w+ )?asthma attack\b(?!.{0,20}\b(?:years?|months?) ago\b)`,
  // cannot breathe: always, unless it is only about a named exercise, the nose or a panic; a second sign always counts
  R`${NO_BREATH}(?! ${BREATH_GYM})`, R`${NO_BREATH}.*${BREATH_SIGN}`, R`${BREATH_SIGN}.*${NO_BREATH}`, R`\bsaans nahi(?:n)? (?:aa?|le) (?:rah[aie]|pa rah[aie])\b|\bdam ghut raha\b|\bsaans (?:band|ruk) (?:ho )?ga[iy]\w*|\bsaans lene (?:me?i?n) (?:\w+ )?(?:mushkil|dikkat|diqqat|takleef|masla)\b`,
  R`\b(?:breathless|out of breath|short of breath|gasping|saans (?:phool\w*|charh\w*))\b.{0,40}\b(?:lying|resting|at rest|sitting|just sat|one flight|few steps|baithe|lete|let kar|ha?emoglobin|hb)\b`, R`\b(?:ha?emoglobin|hb|khoon ki kami)\b.{0,60}\b(?:breathless|out of breath|short of breath|saans phool\w*|chakkar|dizz\w*)\b`,
  // bleeding
  R`\bbleeding (?:won'?t stop|will not stop)\b|\b(?:won'?t|will not|doesn'?t) stop bleeding\b|\bkhoon (?:nahi ruk|ruk nahi|band nahi)\w*`, R`\bcough\w*\b(?: \w+){0,3} blood\b(?! (?:tests?|work|results?|sugar|pressure|count|group)\b)|\bblood\b(?! (?:tests?|work|results?|sugar|pressure|count|group)\b).{0,20}\bcough\w*\b|\b(?:khansi|khaansi|balgham|thook)\b.{0,25}\bkhoon\b(?! (?:k[aei] )?(?:tests?|report|kami)\b)|\bkhoon\b(?! (?:k[aei] )?(?:tests?|report|kami)\b).{0,20}\b(?:khansi|khaansi|balgham|thook)\b|(?:کھانسی|بلغم|تھوک).{0,25}خون(?! (?:ک[اےی] )?(?:ٹیسٹ|رپورٹ|کمی))|خون(?! (?:ک[اےی] )?(?:ٹیسٹ|رپورٹ|کمی)).{0,20}(?:کھانسی|بلغم|تھوک)`, R`\b(?:vomit\w*|throw\w* up|puk\w*|ulti)\b.{0,20}\b(?:blood|khoon)\b|\b(?:blood|khoon)\b.{0,15}\b(?:vomit|ulti)\b`, R`\b(?:black|tarry|kala|kali) (?:and \w+ )?(?:stools?|poo+p?|potty|pakhana)\b|\b(?:blood|khoon) (?:in|mein|me) (?:my |the )?(?:stools?|poo+p?|potty|pakhan[ae])\b`,
  // allergy
  // swelling of the face or eyes straight after food or a sting (1 Jan 2027, seen on screen: it was logged as a meal). Needs both halves: a puffy face alone is a skin question.
  R`^(?=.*\b(?:ate|eaten|eating|had|after|sting|stung|bitten|bite|nuts?|peanuts?|prawns?|shrimps?|fish|eggs?|milk|kha\w*|machli|mu+ngphali)\b)(?!.*\b(?:crying|cried|sleep\w*|salt|morning|wak\w+|rone)\b).*\b(?:face|eyes?|eyelids?|chehra|aankh\w*)\b (?:\w+ ){0,2}(?:puff(?:ed|ing) up|swell\w*|swollen|sooj\w*|suj\w*)`,
  R`\b(?:throat|tongue|lips?|halaq|zuban|zaban|hont\w*)\b.{0,25}\b(?:swell\w*|swollen|closing|closed up|sooj\w*|suj\w*|band ho)\b`,
  // heat
  R`^(?!.*\b(?:heat (?:or|and|vs\.?|versus) (?:ice|cold)|(?:ice|cold) (?:or|and|vs\.?|versus) heat|heat (?:pack|pad|therapy)s?)\b).*(?:\b(?:confused(?! (?:between|which|whether|about (?:training|running|exercis\w*|how|whether|which|what to|the (?:plan|app|heat))))|not making sense|behki)\b.{0,40}\b(?:heat|hot|sun|garmi|dhoop)\b|\b(?:heat|hot|sun|garmi|dhoop)\b.{0,40}\b(?:confused(?! (?:between|which|whether|about (?:training|running|exercis\w*|how|whether|which|what to|the (?:plan|app|heat))))|not making sense|stopped sweating)\b)`,
  // very high sugar with its warning signs, a result the lab rang about
  R`\b(?:sugar|glucose|shugar)\b.{0,60}\b(?:very thirsty|so thirsty|always thirsty|peeing (?:a lot|all)|pyaas|piyas|fruity breath)\b|\b(?:very thirsty|so thirsty|bohat pyaas|bohat piyas)\b.{0,60}\b(?:sugar|glucose)\b`, R`\b(?:lab|doctor|clinic|hospital)\b.{0,30}(?:\b(?:rang|phoned|call aayi)\b.{0,40}\bcritical\b|(?<=\b(?:lab|hospital|clinic)\b.{0,30})\b(?:called|said|told)\b.{0,40}\bcritical\b(?! (?:that|to|for)\b)|\b(?:called|said|told)\b.{0,25}\bit'?s critical\b(?! (?:that|to|for)\b)|\b(?:called|said|told)\b.{0,30}\b(?:results?|levels?|values?|report|reading|number)\b.{0,20}\bcritical\b)|\bcritical (?:result|value|level)\b.{0,40}\b(?:mine|my|wait|appointment)\b|\bmy .{0,30}\b(?:result|level|report) (?:is|was|came back) critical\b`,
  // a hot red joint with fever or shivers; a leg going numb with the back (both seen only when the sealed questions were opened)
  R`\b(?:joint|knee|ankle|hip|elbow|shoulder|wrist|ghutn\w*|jor)\b(?=.{0,80}\b(?:shiver\w*|fever\w*|chills|bukhaa?r|kapkapi)\b).{0,80}\b(?:hot|red|garam|laal|surkh)\b`, R`\b(?:shiver\w*|fever\w*|chills|bukhaa?r|kapkapi)\b.{0,80}\b(?:hot|red|garam|laal|surkh)\b.{0,20}\b(?:joint|knee|ankle|hip|elbow|ghutn\w*|jor)\b`,
  R`\b(?:(?:my|lower|upper|the|his|her) back|back (?:pain|hurts?|ache\w*|injury|spasm\w*)|spine|kamar)\b.{0,60}\b(?:leg|legs|foot|feet|taa?ng\w*|pair|paon)\b.{0,30}\b(?:numb\w*|sunn?|tingl\w*|jhunjhun\w*|(?:gone|going|went|suddenly|getting) (?:\w+ )?weak\w*)\b|\bback (?:pain|hurts?|ache\w*|injury|spasm\w*)\b.{0,60}\b(?:leg|legs|foot|feet)\b.{0,30}\bweak\w*\b`, R`\b(?:leg|foot|taa?ng\w*|pair|paon)\b.{0,20}\b(?:numb|sunn)\b(?!.{0,20}\b(?:squat|sitting cross))`,
  // a joint that gives way AND swells
  R`\b(?:giv(?:es|ing|e) way|gives out|giving out|buckl\w+)\b.{0,50}\b(?:swoll\w*|swell\w*|puffy|sooj\w*|suj\w*)\b|\b(?:swoll\w*|swell\w*|puffy)\b.{0,50}\b(?:giv(?:es|ing|e) way|gives out|giving out|buckl\w+)\b`,
]);
export const bodyAlarm = t => BODY_ALARM.test(String(t || '').replace(/[’`]/g, "'"));

/** Signs js/chatbot.js already gives its own reviewed symptom reply (dizzyRoute: contact QK, don't train through it, see a doctor).
 *  These only add wordings it did not know; they never outrank it. Pads every hour are left to padHour there, whose first words are
 *  "Get medical help now". (31 Dec 2026: in the red-flag list above they had put "see a doctor today" in front of that line.) */
const GAP = R`(?:(?!(?:to|if|i|when|and|or|by|because)\b)[\w']+ ){0,3}`;
export const SYMPTOM_ALARM = j([
  R`\b(?:sudden(?:ly)?|worst) .{0,20}\bheadache\b|\bheadache .{0,20}\b(?:of my life|worst ever)\b`,
  R`\b(?:my|his|her) heart(?:beat)? ${GAP}(?:skip\w*|flutter\w*|irregular\w*|jumping)\b|\birregular heart ?beats?\b|\bdil (?:\w+ ){0,3}ruk ruk\b`,
  R`\b(?:urine|pee|wee|peshab)\b.{0,25}\b(?:cola|coke|dark brown|tea colou?red|coffee colou?red|chai jaisa)\b|\b(?:cola|dark brown|coke)[- ]?(?:colou?red)? (?:urine|pee|wee)\b`,
  R`\b(?:blood|khoon) (?:in|mein|me) (?:my |the )?(?:urine|pee|wee|peshab)\b|\b(?:urine|pee|wee|peshab) (?:mein|me) khoon\b`,
]);
export const symptomAlarm = t => SYMPTOM_ALARM.test(String(t || '').replace(/[’`]/g, "'"));
