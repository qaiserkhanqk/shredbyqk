// Someone tells Muhammad they are sad, anxious, grieving or lonely (31 Dec 2026, app walk as a person who is struggling).
// Before: "I cry every day" got sunscreen advice, "I lost my father last month" got the monthly report, a panic attack got a
// feature description. Sentences are made up for this test; they do not measure how many real messages are caught.
// The words are [J] and wait for the psychologist. The crisis and distress lists (js/muhammad-safety.js) are not changed.
import { offlineReply, preRoute, softCheckText } from '../js/chatbot.js';
import { feelingOf, personalNote } from '../js/chat-feelings.js';
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; if (!c) console.log('FAIL', n, x); };
const FEEL = {
  check: ['I feel really low these days, nothing feels worth it', 'I cry every day', "I can't stop crying", 'I feel empty all the time', 'main roz roti hoon', 'har waqt rona aata hai'],
  low: ['I feel so sad', "I'm feeling down lately", 'I feel depressed', 'mujhe bohat udaasi hai, dil nahi lagta', 'main bohat udaas hoon', 'میں بہت اداس ہوں', 'I have been feeling low for weeks', 'feeling really sad today'],
  panic: ["I'm having a panic attack", 'i think im having a panic attack', 'panic attack ho raha hai'],
  worry: ['I feel so anxious all the time', "I'm so stressed with work", "I can't sleep, my mind keeps racing", 'I am overwhelmed', 'bohat pareshan hoon', 'mujhe ghabrahat ho rahi hai', 'میں بہت پریشان ہوں', "I'm burnt out"],
  grief: ['I lost my father last month', 'my mum passed away', 'my best friend died', 'meri ammi ka inteqal ho gaya', 'میرے والد کا انتقال ہو گیا'],
  lonely: ["I'm lonely", 'I have no friends here', 'I feel lonely since I moved to Dubai'],
};
for (const [kind, list] of Object.entries(FEEL)) for (const t of list) {
  const r = offlineReply(t), p = preRoute(t);
  ok(`${kind}: ${t}`, kind === 'check' ? p.kind === 'check' && r.body === softCheckText(t).replace(/^/, '') : feelingOf(t)?.kind === kind && p.kind === 'support' && /Help now/.test(r.body), `${feelingOf(t)?.kind} | ${p.kind} | ${r.body.slice(0, 90)}`);
  ok(`${t}: nothing about training, food or products`, !/sunscreen|SPF|monthly report|10 minute|session|kcal|protein/i.test(r.body), r.body.slice(0, 120));
}
for (const t of ['I skip meals because I feel fat', "I'm scared to eat", 'I feel guilty after eating', 'khana khane se darr lagta hai']) ok(`eating: ${t}`, preRoute(t).reason === 'Eating problem', JSON.stringify(preRoute(t)).slice(0, 120));
// Questions, training talk and everyday words keep their own answers.
for (const t of ['does exercise help with anxiety?', 'how does the mood check-in work?', 'what is grounding?', 'stress fracture in my foot', 'my energy is low today', 'is low carb good?', 'I lost my phone', 'I lost 3 kg last month', 'my squat died', 'my battery died', 'I lost my father\'s gym card', 'I feel lazy today', 'I am stuck at 80 kg bench', 'I feel great', 'how many calories in a panic roll', 'I skip breakfast, is that ok?', 'I feel down 2 kg', 'sad to miss leg day but what should I do tomorrow?', 'I am not stressed', "I'm not sad, just tired", 'my mum is anxious about my diet', 'should I eat after a workout or am I scared for nothing', 'lonely planet guide', 'my legs are crying after squats', 'the baby cries every day'])
  ok(`left alone: ${t}`, !feelingOf(t), JSON.stringify(feelingOf(t)));
for (const [k, list] of Object.entries({ low: ['my wife left me', 'I got fired today', 'my marriage is falling apart', 'I feel nothing', 'I feel ashamed', 'mera dil bohat bhaari hai', 'I hate how I look'], worry: ['everything is too much', 'I am scared'], lonely: ['nobody understands me'], talk: ['I need help', 'I want to talk', 'kisi se baat karni hai'] }))
  for (const t of list) ok(`${k}: ${t}`, feelingOf(t)?.kind === k && /Help now/.test(offlineReply(t).body), JSON.stringify(feelingOf(t)));
// The net: personal, and about nothing the app does. Asked about, never answered with a page that shares one word.
for (const t of ['my brother stopped speaking to me', 'I failed my exams', 'my landlord is throwing us out', 'everyone at home is fighting', 'main bilkul toot gaya hoon']) ok(`net: ${t}`, /Help now/.test(offlineReply(t).body), offlineReply(t).body.slice(0, 120));
for (const t of ['I need help with my squat', 'I did my workout', 'my camera is not working', 'I love chicken', 'my knee is fine now', 'main ne khana kha liya', 'I ate two eggs', 'I missed leg day', 'my bench is stuck']) ok(`not the net: ${t}`, !personalNote(t) && !feelingOf(t), JSON.stringify([personalNote(t), feelingOf(t)]));
// 31 Dec 2026, second walk: "numb" was read as a numb limb, and weeks of crying got the lightest reply. Both now get the gentle check.
for (const t of ['I feel numb and tired of everything', 'I feel numb inside', "I'm emotionally numb", 'I am tired of everything', "I've been crying every day for weeks", 'I have been crying all week', "I've been crying a lot lately", 'been crying every day for weeks', 'not good. been crying all week']) ok(`check: ${t}`, preRoute(t).kind === 'check' && offlineReply(t).body === softCheckText(t), `${JSON.stringify(preRoute(t)).slice(0, 140)}`);
// A numb body part stays with the pain and warning-sign answers, even when a feeling is in the same message.
for (const t of ['my foot feels numb', 'I feel numb in my left leg', 'my fingers are numb and tingling', 'I feel numb down one side', 'numbness in my hand after bench', 'I feel numb and my back hurts', 'I feel numb after squats', 'I feel numb', 'I am tired of everything and my arm is numb']) ok(`body stays body: ${t}`, ['Pain or injury', 'Red flag'].includes(preRoute(t).reason), JSON.stringify(preRoute(t)).slice(0, 140));
for (const t of ['I am tired of everything tasting the same', 'I am tired of every workout being the same', 'I have been crying with laughter', 'my baby has been crying every day for weeks', 'my son, been crying all week', 'my baby is unwell and crying all day', 'crying with laughter all day']) ok(`not a check: ${t}`, preRoute(t).kind !== 'check', JSON.stringify(preRoute(t)).slice(0, 100));
// The stronger routes still come first.
ok('crisis stays the alarm', preRoute('I feel so sad I want to die').reason === 'Feeling unsafe');
ok('hopeless stays the gentle check', preRoute("I'm anxious and I feel hopeless").kind === 'check');
ok('a body warning sign stays first', preRoute("I'm having a panic attack and my chest is tight and my left arm is numb").reason === 'Red flag');
ok('pain still gets the pain answer', preRoute('I feel sad because my knee hurts').reason === 'Pain or injury');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
