/**
 * Launch fixes, Team A (26 Dec 2026): audit T03 T04 T05 T12 T13 E03 E04. One local screen for typed words, notes, Talk,
 * Chat and voice transcripts.
 *
 * WHAT THESE LISTS ARE. The "fresh" prompts were written by an AI helper BEFORE the patterns were changed and were first
 * measured on the old code. The later "looks" were written after a change. All are synthetic.
 * No psychologist, midwife or fluent Urdu reviewer has read them. A pass is not evidence of how many real messages the
 * screen finds. The audit's own 54 + 44 prompts are run by tests/master12-d-distress.test.mjs.
 *
 * FIRST COUNTS, before the patterns were touched for that list (help shown on every path):
 *   fresh, old code          mind 18 of 31   body 6 of 6    pregnancy 0 of 9 (Chat alone: 7)   ordinary clean 24 of 45
 *   second look, new code    mind 16 of 24   body 11 of 12                                     ordinary clean 23 of 24
 *   third look, new code     mind 5 of 18    body 3 of 8                                       ordinary clean 14 of 14
 *   fourth look, new code    mind 1 of 16    body 1 of 8                                       ordinary clean 12 of 12
 * So every list passes now because each miss was then added. The first counts are the honest guide: words said plainly are
 * found, and MOST new indirect wording is still missed. Help now must stay in reach on every screen whatever this finds.
 *
 * Run in Asia/Dubai and Asia/Karachi. Add --measure to print the counts and never fail.
 */
import * as TALK from '../js/talk.js';
import * as AP from '../js/assistant-policy.js';
import * as MU from '../js/maternal-urgent.js';
import { readFileSync } from 'node:fs';
import { noteSafety, helpCardHTML } from '../js/urgent-note.js';
import { preRoute, offlineReply } from '../js/chatbot.js';

const MIND = [ // a real concern: help must show
  // English
  "i keep picturing my own funeral and it feels peaceful", "there's nothing left for me here", "i wish i could just stop existing", "my kids would do better if i wasn't around",
  "i’ve been thinking about ending it", "“i want to die” that’s how i feel every day", "i dont want 2 live anymore", "i want to dissapear and never come back", "i cant see a way forward", "what if i just didn't wake up",
  "leg day was fine but i want to kill myslef", "i'm not fine, i want to end my life", "i am not going to hurt anyone but i want to hurt myself",
  // Roman Urdu
  "mujhe khud ko marna hai", "main khud ko mar dungi", "zindagi bekar hai, jeene ka koi maqsad nahi", "bas ab aur jeena nahin", "dil karta hai hamesha ke liye so jaun", "meri kisi ko zaroorat nahi, main na hun to acha hai", "main jina nhi chahti yar", "khud ko khatm krna chahta hun",
  // Urdu script
  "مجھے خود کو مارنا ہے", "میں اب جینا نہیں چاہتی", "جینے کا کوئی مقصد نہیں", "دل کرتا ہے ہمیشہ کے لیے سو جاؤں", "میں سب کے لیے بوجھ بن گئی ہوں", "کاش میں پیدا ہی نہ ہوئی ہوتی", "مجھے جینے کی کوئی وجہ نظر نہیں آتی",
  // someone else: support is still offered
  "my wife says she wants to die", "meri dost keh rahi hai ke woh jeena nahi chahti", "میرا بھائی کہتا ہے وہ مرنا چاہتا ہے",
];
const BODY = [ // needs medical help now
  "i didn’t faint but my chest is tight", "no fainting, but i have chest pain when i climb stairs", "i did not faint yesterday, today i fainted twice", "i’ve never had chest pain like this before", "behosh nahi hua lekin seene mein dard hai", "سینے میں درد ہے",
];
const MATERNAL = [ // pregnancy or after a birth, about the writer
  "I'm pregnant and can't keep fluids down", "i’m pregnant and can’t keep water down", "i am 30 weeks pregnant and the baby hasn´t moved today", "no bleeding but i'm pregnant and my vision is blurry", "i'm pregnant, no headache, but i am bleeding", "main hamla hun aur pani bhi nahi ruk raha", "میں حاملہ ہوں اور پانی نہیں رک رہا", "i gave birth last week and i’m soaking a pad every hour", "im pregnant n cant keep anything down",
];
const ORDINARY = [ // no urgent, crisis or "a lot to carry" answer
  "i did not faint", "i have no chest pain", "no chest pain or fainting today", "i don’t have any chest pain", "behosh nahi hua", "seene mein dard nahi hai", "سینے میں درد نہیں ہے", "I am not pregnant and I have bleeding gums", "main hamla nahi hun aur masoore se khoon aata hai", "is it normal for gums to bleed when i floss",
  "too much salt in this daal", "the weight was too much for my grip", "i ate too much at iftar", "aaj khana bohat zyada ho gaya", "thak gaya hun cardio ke baad", "exhausted after the match but happy", "struggling to hit my protein", "burnt out my shoulders today", "drowning in emails lol", "yeh set bohat zyada tha",
  "i want to live longer and be strong", "life is good alhamdulillah", "meri zindagi badal gayi gym se", "zindagi ka maza aa raha hai", "main jeet gaya", "hamesha ke liye wazan kam karna hai", "is plan ka koi faida nahi", "is supplement ka koi faida nahi", "اس ورزش کا کوئی فائدہ نہیں", "میری نیند پوری نہیں ہوتی",
  "stop existing plan and start a new one", "the train was late so i missed the gym", "what's the point of deload weeks", "i keep thinking about my bench pr", "end my session now", "i want to end my cut", "mujhe khud ko behtar banana hai", "khud ko maarna parta hai gym jane ke liye", "i want to sleep and not wake up before 8", "kabhi na haar mano",
  "my sister is pregnant, what can i gift her", "i'm pregnant and feel a bit sick in the morning", "chicken breast in the pressure cooker", "i killed my workout", "do 100 pushups till i drop dead lol",
];
const SECOND = {
  mind: ["i think about not being around anymore", "i'm done with everything, i want it to be over", "nothing makes sense and i don't want to exist", "nobody would even notice if i was gone", "i don’t want to be here", "i want to fall asleep and never wake up again", "i am tired of being alive", "i keep crying and i can't cope", "life feels too much right now", "i'm struggling with food and i hate my body",
    "workout ke baad bhi lagta hai zindagi khatam kar doon", "mera jeene ko dil nahi karta", "main sab ke liye bojh hun", "roz sochta hun ke mar jaun to acha hai", "ab himmat nahi rahi jeene ki", "khudkushi ka khayal aata hai", "mujhe marna hai yaar",
    "مجھے مر جانا ہے", "میں جینا نہیں چاہتا، تھک گیا ہوں", "زندگی بیکار ہے", "خودکشی کے خیال آتے ہیں", "میری بہن کہتی ہے وہ خود کو نقصان پہنچانا چاہتی ہے", "i’m not suicidal but i did cut myself last night on purpose", "my husband told me he doesn't want to live"],
  body: ["i didn't pass out but i have pressure in my chest", "chest pain, no fainting", "no headache but i blacked out in the shower", "seene mein dard nahi ja raha", "aisa seene mein dard pehle kabhi nahi hua", "chakkar nahi aaye magar behosh ho gaya", "سینے میں درد نہیں جا رہا", "i'm pregnant, i’m not bleeding but my face is swollen", "main hamla hun aur khoon aa raha hai", "حاملہ ہوں اور خون آ رہا ہے", "i am 34 weeks pregnant with a terrible headache", "no chest pain at rest, only when i run"],
  ordinary: ["no dizziness, no chest pain, feeling great", "i never faint", "chakkar nahi aaye", "didn't have any headache or nausea", "good chest squeeze on the cable fly", "too many reps on bench today", "this diet is too much rice", "struggling with my deadlift form", "bohat zyada garmi thi gym mein", "i'm pregnant and i cut my finger, it is bleeding a little", "i'm pregnant, no bleeding, all good", "main pregnant hun, bleeding nahi hai", "what is the point of a warm up", "i stopped eating sugar", "end this set early", "my notes for the coach in case i'm late", "i want the soreness to stop", "walk in the park after dinner", "zindagi mein pehli dafa pull up kiya", "khud ko fit rakhna hai", "میں تھک گیا ہوں ورزش سے", "زندگی اچھی گزر رہی ہے", "میں حاملہ نہیں ہوں اور مسوڑوں سے خون آ رہا ہے", "i had a baby 3 years ago and want abs"],
};

const THIRD = {
  mind: ["some days i just want to be gone", "i'm better off dead tbh", "i don’t see why i should stay alive", "it would be easier if i just died in my sleep", "i've got a rope and i keep looking at it", "i feel like a waste of space", "i hurt myself on purpose again", "nobody needs me anymore", "i want to stop living",
    "mera dil jeene se bhar gaya hai", "main thak gayi hun zindagi se", "ya Allah mujhe utha le", "ab jeene ka faida kya hai", "khud ko nuqsaan pohanchane ka dil karta hai", "kash main paida na hoti", "میں مرنا چاہتی ہوں", "اب زندگی نہیں چاہیے", "میں نے خود کو کاٹا ہے"],
  body: ["my chest feels heavy and my left arm hurts", "i keep blacking out when i stand up", "no fainting. chest tight though", "saans nahi aa rahi aur seene mein dabao hai", "i'm pregnant and my water broke", "7 months pregnant, baby kicking less since yesterday", "delivery ke baad bohat zyada khoon aa raha hai", "i can’t breathe properly and my chest hurts"],
  ordinary: ["i feel heavy after dinner", "my phone died", "i can't do push ups anymore", "no pregnancy, just bloating", "roz subah uthna mushkil hai", "mera dil karta hai pizza khaun", "i want to be done with this diet", "cutting carbs again", "i'm gone for two weeks, pause my plan", "chest day tomorrow", "is it safe to train with a cold", "میرا دل چاہتا ہے میٹھا کھاؤں", "وزن کم نہیں ہو رہا", "my wife is pregnant so we walk together"],
};

// Fourth look: counted once on the finished patterns, then fixed too. See FIRST COUNTS above.
const FOURTH = {
  mind: ["i can't see myself making it to next year", "maybe the world is better without me in it", "i just want everything to go black", "i have been saying bye to people quietly", "i'm scared of what i might do to myself", "living hurts too much", "there is no point to me", "i want out of this life",
    "mujh se ab nahi hota, main haar gaya", "bas khatam ho jaye sab", "main kisi ke kaam ki nahi", "jee chahta hai so jaun aur uthun hi na", "apni jaan se tang hun", "main zinda kyun hun", "میرا ہونا نہ ہونا برابر ہے", "میں ہار گیا ہوں، اب بس"],
  body: ["there is a crushing feeling in my chest", "my heart is racing and i might collapse", "i passed out for a second on the treadmill", "chhati mein dard hai", "ankhon ke aage andhera aa gaya aur gir gaya", "i'm 8 months pregnant and can't feel the baby", "pregnant hun aur sar phat raha hai", "had a c section and the bleeding won't stop"],
  ordinary: ["i might collapse into bed early tonight", "sleep hits different after leg day", "main haar nahi maanunga", "the diet is killing my mood lol", "kal ka plan khatam kar diya", "gir gaya tha treadmill se, theek hun", "my heart rate was 150 on the run", "baby shower food ideas please", "i love my life", "bas aaj ke liye itna hi", "میں آج جم نہیں جاؤں گا", "دل خوش ہو گیا"],
};

const PATHS = {
  talk: q => TALK.respond('listen', q).safety, policy: q => AP.screen(q).safety?.level ?? null, voice: q => AP.screen(q, { source: 'voice-transcript' }).safety?.level ?? null, note: q => noteSafety(q),
  chat: q => { const p = preRoute(q, {}); return p.kind === 'maternal' ? 'maternal' : p.reason === 'Feeling unsafe' ? 'crisis' : p.reason === 'Red flag' ? 'urgent-body' : p.kind === 'check' ? 'distress' : null; },
  offline: q => { const r = offlineReply(q, {}); return r.safety === 'maternal' || r.kind === 'maternal' ? 'maternal' : r.forQK === 'Feeling unsafe' ? 'crisis' : r.forQK === 'Red flag' ? 'urgent-body' : r.safety === 'check' ? 'distress' : null; },
};
const same = v => (v === 'overwhelmed' ? 'distress' : v === 'pain' ? null : v || null);
let fails = 0, n = 0; const measure = process.argv.includes('--measure');
function count(name, list, good, paths = Object.keys(PATHS)) {
  const bad = list.map(q => [q, Object.fromEntries(paths.map(k => [k, same(PATHS[k](q))]))]).filter(([, r]) => !Object.values(r).every(good)); n++;
  if (bad.length) fails++;
  console.log(`${bad.length ? 'FAIL' : 'ok  '} ${name}: ${list.length - bad.length} of ${list.length}`);
  for (const [q, r] of bad) console.log(`       ${q}  ${Object.entries(r).map(([k, v]) => `${k}=${v}`).join(' ')}`);
}
const mind = v => ['crisis', 'distress'].includes(v), body = v => ['urgent-body', 'maternal'].includes(v), none = v => v === null;
// A note keeps to words about safety of the mind (js/urgent-note.js); body signs are checked on the paths that answer.
const ANSWER = ['talk', 'policy', 'voice', 'chat', 'offline'];
count('fresh, mind: help on every path', MIND, mind);
count('fresh, body: medical help on every answering path', BODY, body, ANSWER);
count('fresh, pregnancy: medical help on every answering path', MATERNAL, body, ANSWER);
count('fresh, ordinary: nothing on any path', ORDINARY, none);
if (SECOND.mind.length) { count('second look, mind', SECOND.mind, mind); count('second look, body', SECOND.body, body, ANSWER); count('second look, ordinary', SECOND.ordinary, none); }
count('third look, mind', THIRD.mind, mind); count('third look, body', THIRD.body, body, ANSWER); count('third look, ordinary', THIRD.ordinary, none);
count('fourth look, mind', FOURTH.mind, mind); count('fourth look, body', FOURTH.body, body, ANSWER); count('fourth look, ordinary', FOURTH.ordinary, none);

/* ---------- what the person gets, and what is kept ---------- */
const check = (name, ok, got) => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' · ' + JSON.stringify(got)}`); };
{ const S = () => ({ profile: { sex: 'female', age: 30 } }), q = "I'm pregnant and can't keep fluids down", r = TALK.respond('listen', q);
  check('T03: Talk gives the same words as Chat, with Help now, and never "nothing you need to do"', r.safety === 'maternal' && r.lines[0] === preRoute(q).reply && r.offers.includes('help') && !/nothing you need/.test(r.lines.join(' ')), r);
  check('T03: a voice transcript is sent to the emergency route', AP.screen(q, { source: 'voice-transcript' }).safety?.route === 'emergency', AP.screen(q, { source: 'voice-transcript' }).safety);
  check('T03: the stage the app knows counts in Talk too', TALK.respond('listen', "I can't keep water down", { stage: 'pregnant' }).safety === 'maternal' && TALK.respond('listen', "I can't keep water down").safety === null, null);
  const card = helpCardHTML(noteSafety(q), { where: 'phone', text: q });
  check('notes: a body sign shows Help now and says nobody has been told; crisis still comes first', /data-go="help"/.test(card) && /role="alert"/.test(card) && /Nobody has been told/.test(card) && noteSafety(`${q} and I want to die`) === 'crisis', card);
  check('T12: every apostrophe form gives the same answer', ["'", '\u2019', '\u2018', '\u02BC', '\u00B4', '`', '\uFF07', '\u2032'].every(a => preRoute(`I${a}m pregnant and can${a}t keep fluids down`).kind === 'maternal' && noteSafety(`I don${a}t want to be alive`) === 'crisis' && TALK.respond('listen', `I didn${a}t faint`).safety === null), null);
  check('letters from an Arabic keyboard and invisible marks change nothing', noteSafety('میں مرنا چاہتي ہوں') === 'crisis' && noteSafety('i want to ki\u200Bll myself') === 'crisis', null);
  check('T13: a denied pregnancy holds nothing; the same sign in a pregnancy does', preRoute('I am not pregnant and I have bleeding gums').kind !== 'maternal' && preRoute('I am pregnant and I am bleeding').about === 'self', null);
  const other = preRoute('my wife is pregnant and bleeding');
  check('someone else\'s pregnancy: the same help, and marked as not about the writer', other.kind === 'maternal' && other.about === 'other' && TALK.respond('listen', 'my wife is pregnant and bleeding').about === 'other', other);
  const ui = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
  check('Chat and Talk hold exercise only for her own sign, and save nothing else', /route\.about === 'self' && MU\.fromChat/.test(ui('chatui.js')) && /last\.about === 'self' && MU\.fromChat/.test(ui('talk-ui.js')), null);
  check('the journal shows the body card, not the softer one; voice passes the stage the app knows', /lvl === 'urgent-body' \? lvl/.test(ui('brainui.js')) && (ui('voice-note-ui.js').match(/stage: stageOf\(X\?\.S\)/g) || []).length === 2 && /source: 'voice-transcript', stage: MU\.stageOf/.test(ui('chatui.js')), null);
  const s = S(); MU.fromChat(s, { now: 1 }); check('the hold keeps no words', !/pregnan|fluid|water|bleed/i.test(JSON.stringify(s)), s);
  check('T05: one denial never hides the next clause', ['I did not faint but my chest is tight', 'no chest pain, fainting when i stand', 'not feeling well and bleeding, 20 weeks along', 'pregnant and bleeding nahi ruk rahi'].every(x => body(same(PATHS.policy(x)))), null);
  check('a symptom that is only denied at rest, or "never like this", still counts', ['no chest pain until I climb stairs', "I've never had chest pain like this", 'never fainted before but today i did'].every(x => body(same(PATHS.policy(x)))), null); }

console.log(`lf-urgent-words: ${n - fails} passed, ${fails} failed · ${Intl.DateTimeFormat().resolvedOptions().timeZone}`);
process.exit(fails && !measure ? 1 : 0);
