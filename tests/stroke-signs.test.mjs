// Signs of a stroke reach the app's own emergency reply, however they are typed (31 Dec 2026). Before: "I think I am having a
// stroke" got "tell me more", "my face is drooping" got weigh-in tips. Signs: NHS, "Symptoms of a stroke" (read 31 Dec 2026).
import { offlineReply, preRoute } from '../js/chatbot.js';
import { redFlag, RED_FLAG_TEXT, STROKE_TEXT } from '../js/knowledge.js';
import { bodySign } from '../js/talk.js';
let bad = 0; const ok = (n, c, x = '') => { if (!c) { bad++; console.log('FAIL', n, x); } };
const say = t => offlineReply(t, { age: 45, coachName: 'QK' }).body, urgent = b => /ambulance|ایمبولینس/i.test(b);
for (const t of ['I think I am having a stroke', "I think I'm having a stroke", 'am I having a stroke?', 'I might be having a mini stroke', 'i think i just had a stroke', 'my face is drooping', 'My face has dropped on one side', 'one side of my face has dropped',
  'my mouth is drooping', 'my smile is lopsided all of a sudden', 'my face feels droopy and I cant lift my arm', 'my arm is numb and my face is drooping', 'one side of my face is numb', 'my speech is slurred', 'I am slurring my words', 'my words are slurring', 'my words are coming out wrong and my arm is weak',
  'my left side has gone weak', 'suddenly my right side is weak', 'one side of my body is numb', 'my left side went numb suddenly', "suddenly I can't speak properly", 'sudden trouble speaking', 'sudden confusion', 'lost vision in one eye suddenly', 'I have lost my sight in one eye',
  'chehra ek taraf latak gaya hai', 'mera muh tedha ho gaya hai', 'moonh terha ho raha hai', 'aik taraf ka jism sun ho gaya', 'zubaan larkhara rahi hai', 'mujhe lagta hai mujhe faalij ho raha hai', 'achanak bolne mein mushkil ho rahi hai',
  'میرا منہ ٹیڑھا ہو گیا ہے', 'زبان لڑکھڑا رہی ہے', 'مجھے فالج ہو رہا ہے']) {
  ok(`emergency reply: ${t}`, urgent(say(t)), say(t).slice(0, 110)); ok(`Talk hears it too: ${t}`, bodySign(t) === true);
}
// 31 Dec 2026, on purpose: for a stroke the ambulance comes first and "see a doctor today" is left out (NHS: call at once). Was RED_FLAG_TEXT.
ok('the ambulance first, in the app\'s own words', say('my speech is slurred').includes(STROKE_TEXT.en));
// With low mood or pregnancy beside it, the emergency still comes.
for (const t of ['I feel low and my face is drooping', "I'm pregnant and my speech is slurred", 'my speech is slurred and I am scared']) ok(`not lost beside something else: ${t}`, urgent(say(t)), say(t).slice(0, 140));
// Ordinary training and everyday words stay ordinary.
for (const t of ['my shoulders droop', 'my form droops at the end of a set', 'my face is red after a run', 'my arm goes numb when I bench', 'my left side is weaker than my right', 'my left side is weak on squats', 'what is a good stroke rate for rowing', 'how do I fix my swimming stroke', 'breaststroke or freestyle', 'does exercise lower stroke risk',
  'my father had a stroke, can I still train', 'I had a stroke three years ago, can I lift', 'how to avoid heat stroke', "I can't speak English well", 'english bolne mein mushkil hoti hai', 'my skin is drooping on my face, which cream', 'one side of my back is tight', 'I lost sight of my goals', 'I lost my vision board', 'left side plank', 'my jaw dropped when I saw my results', 'my weight has dropped', 'sun ho raha hai app', 'muh mein chala hai', 'ek taraf ka chest chota hai'])
  ok(`not an emergency: ${t}`, !redFlag(t), say(t).slice(0, 80));
for (const t of ['my face is not drooping']) ok(`said not to have it: ${t}`, preRoute(t, { age: 45 }).reason !== 'Red flag', JSON.stringify(preRoute(t, { age: 45 })).slice(0, 90));
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
