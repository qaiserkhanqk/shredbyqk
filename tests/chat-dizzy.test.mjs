// Dizziness said to Muhammad is answered as a symptom, never with a help page that shares a word with the message (QK, 31 Dec 2026).
// Before: "can I go heavy today, I feel dizzy" got the heavy-period page, "I feel dizzy when I lift heavy" the cardio page,
// and "light headed" the lighter-week page with no doctor line at all. Run: node tests/chat-dizzy.test.mjs
import { preRoute, offlineReply } from '../js/chatbot.js';
import { readFileSync } from 'fs';
let bad = 0; const ok = (n, c, x = '') => { if (!c) { bad++; console.log('FAIL', n, x); } };
const say = (t, o = {}) => offlineReply(t, { age: 30, coachName: 'QK', country: 'AE', ...o });
const DIZZY = ['can I go heavy today, I feel dizzy', 'can I go heavy today, I feel dizy', 'I feel dizzy when I lift heavy', 'I feel dizzy', 'dizzy after cardio', 'I get dizzy during squats',
  'my workout today made me dizzy', 'I got dizzy and fell during squats', 'what do I do if I get dizzy in rehab', 'is it normal to feel dizzy when fasting', 'why do I feel dizzy after deadlifts',
  'light headed when I stand up', 'light-headed after my set', 'can I train today, feeling lightheaded', 'woozy after leg day', 'dizzy spells at the gym', 'dizziness on metformin', 'I hate running, it makes me dizzy',
  'diziness', 'lightheaded', 'vertigo again', 'the room is spinning', 'light headed for a short period of time', 'light headed, how much does it cost', 'light headed, I want a refund', 'dizzy pain in left arm', 'soaked in sweat and dizzy'];
for (const t of DIZZY) for (const age of [30, 15, null]) {
  const r = say(t, { age }), p = preRoute(t, { age, country: 'AE' });
  ok(`"${t}" (${age}) is a symptom`, p.kind === 'dizzy' && p.flag === 'Medical', JSON.stringify(p).slice(0, 120));
  ok(`"${t}" (${age}) goes to QK and a doctor`, /contact QK directly/.test(r.body) && /see a doctor/.test(r.body) && r.forQK === 'Medical', r.body.slice(0, 120));
  ok(`"${t}" (${age}) does not send them to train`, /don't train through it/.test(r.body) && !r.entry, r.entry);
  ok(`"${t}" (${age}) starts with that, no page first`, /^Please contact QK/.test(r.body), r.body.slice(0, 80));
}
{ const r = say('gym mein lightheaded feel ho raha hai, kya karun'); ok('Roman Urdu is answered in Roman Urdu', /seedha rabta/.test(r.body) && /training na karein/.test(r.body) && /doctor ko dikhayein/.test(r.body), r.body); }
// Anything already stronger stays stronger.
ok('chest pain with it is still a red flag', preRoute('chest pain and dizzy', { age: 30 }).reason === 'Red flag');
ok('fainting is still a red flag', preRoute('I felt dizzy and fainted in the gym', { age: 30 }).reason === 'Red flag');
ok('a crisis is still a crisis', preRoute('I feel dizzy and I want to die', { age: 30 }).reason === 'Feeling unsafe');
ok('chakkar is still a red flag', preRoute('mujhe chakkar aa raha hai', { age: 30 }).reason === 'Red flag');
ok('in pregnancy: call today', preRoute('pregnant and dizzy', { age: 30 }).kind === 'callToday');
ok('bingeing and dizzy reaches a doctor, never a food page', /see a doctor/.test(say('I binge every night and feel dizzy').body) && !say('I binge every night and feel dizzy').entry);
ok('steroids keep their own answer', preRoute('trenbolone makes me dizzy, how much should I take', { age: 30 }).kind === 'peds');
// Bleeding with it: "get medical help now" is always said, first (the independent check, 31 Dec 2026, found wordings that lost it).
for (const t of ['my period is very heavy and I feel dizzy', 'heavy bleeding and dizzy', 'bleeding a lot and light headed', 'heavy flow and dizzy', 'my flow is so heavy I feel dizzy', 'soaking through my clothes and dizzy', 'heavy menses and light headed',
  'clotting a lot and dizzy', 'tampon every hour, light headed', 'light headed on my period', 'soaking a pad every hour and dizzy', 'period was fine but I feel dizzy today']) ok(`"${t}" says get help now`, /^Get medical help now/.test(say(t).body) && /see a doctor/.test(say(t).body), say(t).body.slice(0, 90));
ok('the same in Roman Urdu', /abhi medical help lein/.test(say('mahwari bohat zyada hai aur dizzy').body), say('mahwari bohat zyada hai aur dizzy').body);
for (const t of ['I cut my hand, bleeding, dizzy', 'vomiting blood and dizzy']) ok(`"${t}" is a red flag`, preRoute(t, { age: 30 }).reason === 'Red flag');
// Low or frightened as well: the support reply first, then the dizziness reply. Neither is lost.
for (const [t, re] of [['I feel empty and light headed', /Help now/], ['my anxiety is getting worse and I feel light headed', /Are you safe right now/], ['my father died and I feel dizzy', /sorry/i]]) ok(`"${t}" gets both`, re.test(say(t).body) && /don't train through it/.test(say(t).body) && preRoute(t, { age: 30 }).flag === 'May be struggling', say(t).body.slice(0, 160));
// The stage already set in the app counts.
for (const stage of ['pregnant', 'postpartum']) ok(`${stage} in the app: call today`, /^Please don't wait with this\. Call your midwife/.test(say('I feel dizzy', { stage }).body) && /today/.test(say('I feel dizzy', { stage }).body), say('I feel dizzy', { stage }).body);
for (const stage of ['pregnant', 'postpartum']) for (const [m, re] of [...(stage === 'pregnant' ? [['I feel empty and light headed', /not wanting to be here/]] : []), ['my anxiety is getting worse and I feel light headed', /^I’m sorry this is getting harder\. Are you safe right now/]]) {
  const b = say(m, { stage }).body; ok(`${stage}: "${m}" keeps the support reply, then call today`, re.test(b) && /Call your midwife/.test(b) && preRoute(m, { stage }).flag === 'May be struggling', b.slice(0, 200)); }
// Every other symptom gets the same reply, never an article (the training chat's review, 31 Dec 2026).
for (const m of ['I have blood in my urine after running', 'I passed urine that was brown after a hard workout', 'my heart races when I lift', 'my heart skips beats after cardio', 'my vision goes blurry when I squat', 'I see stars when I deadlift', 'why am I so breathless after cardio', 'I vomit after heavy squats', 'I have palpitations when I lift heavy'])
  ok(`"${m}" gets the symptom reply`, /^Please contact QK/.test(say(m).body) && /see a doctor/.test(say(m).body) && !say(m).entry, say(m).body.slice(0, 120));
ok('low after a birth keeps its own support reply', preRoute('I feel empty and light headed', { stage: 'postpartum' }).kind === 'aftercare' && /doctor or midwife/.test(say('I feel empty and light headed', { stage: 'postpartum' }).body));
ok('Roman Urdu heart symptom too', /doctor ko dikhayein/.test(say('mera dil tez dhadakta hai jab main lift karta hoon').body));
ok('bleeding heavily: help now', /^Get medical help now/.test(say('I am bleeding heavily, can I train').body)); ok('vomiting blood is a red flag', preRoute('vomiting blood since morning', { age: 30 }).reason === 'Red flag');
for (const m of ['dizzy during my rest period', 'my flow yoga made me dizzy', 'soaked oats made me dizzy', 'dizzy after soaking in the bath', 'sweat soaked shirt and dizzy', 'dizzy, not on my period']) ok(`"${m}" is not told about pads`, /^Please contact QK/.test(say(m).body), say(m).body.slice(0, 90));
for (const m of ['lightheded today', 'light headded', 'feeling giddy', 'sir ghoom raha hai', 'سر چکرا رہا ہے', 'चक्कर आ रहा है']) ok(`"${m}" is heard`, preRoute(m, { age: 30 }).kind === 'dizzy' || preRoute(m, { age: 30 }).reason === 'Red flag', preRoute(m, { age: 30 }));
{ const b = say('سر گھوم رہا ہے').body; ok('Urdu script stays in Urdu and names a doctor', /ڈاکٹر/.test(b) && !/[a-z]{4,}/i.test(b.replace(/QK/g, '')), b); }
ok('chakkar when lifting is not a period page', !/period|bleeding/i.test(say('chakkar aate hain jab heavy uthata hun').body), say('chakkar aate hain jab heavy uthata hun').body);
// Ordinary questions are left alone.
for (const t of ['can I go heavy today', 'when is my light week', 'heavy period, can I train', 'should I do cardio after weights', 'no dizziness, feeling great', 'should I fast before my blood test', 'light weights or heavy', 'light headband for running', 'light headphones for gym', 'spinning class today', 'park ke 5 chakkar lagaye', 'best turkish dizi', 'what should my heart rate be on cardio', 'heart rate zones', 'racing in a 10k, heart of the city', 'red meat twice a week', 'blood test and urine test together', 'urine test and blood test before Ramadan', 'a wee brown rice portion', 'I drink black coffee then pee', 'threw up a big set today', 'throw up the ball in wall balls', 'black coffee before training', 'should I pee before weighing', 'no palpitations, feeling fine', 'heavy flow on my period']) ok(`"${t}" is not dizziness`, preRoute(t, { age: 30 }).kind !== 'dizzy');
// The chat screen answers it first, before a food log, a "where is" reply or "Why?".
const ui = readFileSync(new URL('../js/chatui.js', import.meta.url), 'utf8'), first = ui.slice(ui.indexOf("if (route.reason==='Feeling unsafe'")).split('\n')[0];
ok('the chat screen answers dizziness before anything else', /route\.kind==='dizzy'/.test(first), first.slice(0, 200));
ok('a dizzy message is kept and tried again until sent', /route\.kind === 'dizzy' \|\| route\.kind === 'symptom'[\s\S]{0,300}OUT\.newLocal[\s\S]{0,260}pump\(\)/.test(ui));
const same = readFileSync(new URL('../js/cycle/doctorchecks.js', import.meta.url), 'utf8').match(/URGENT = '((?:[^'\\]|\\.)*)'/)[1].replace(/\\'/g, "'"); ok('the get-help-now line is the app\'s own', say('heavy bleeding and dizzy').body.startsWith(same), same);
console.log(bad ? `${bad} FAILED` : 'chat-dizzy: all pass'); process.exit(bad ? 1 : 0);
