// Muhammad on the phone (js/assist.js): which requests he handles himself, and what he says.
// Run: node tests/assist.test.mjs
import { may } from '../js/food-names.js';
import { assistIntent, ownFirst, mealText, answer, corrections, coachNotes } from '../js/assist.js';
import { needsQK, offlineReply, knowledgeReply } from '../js/chatbot.js';
import { navIntent } from '../js/journey.js';
import { saysUnwell } from '../js/unwell-words.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const I = assistIntent;

// What he recognises
check('"add 2 roti and chicken karahi" → log food', I('add 2 roti and chicken karahi') === 'log-food');
check('"I had a banana" → log food', I('I had a banana') === 'log-food');
check('"maine 2 anday khaye" (Roman Urdu) → log food', I('maine 2 anday khaye') === 'log-food');
check('"show me my workout" → workout', I('show me my workout') === 'workout');
check('"what\'s today\'s workout" → workout', I("what's today's workout") === 'workout');
check('"what do I need to eat" → food', I('what do I need to eat') === 'food');
check('"how much protein left" → food', I('how much protein left') === 'food');
check('"what\'s for lunch" → food', I("what's for lunch") === 'food');
check('"what\'s for today" → today', I("what's for today") === 'today');
check('"what do I need for today" → today', I('what do I need for today') === 'today');
check('"how am I doing" → check', I('how am I doing') === 'check');
check('"what am I doing wrong" → check', I('what am I doing wrong') === 'check');
check('a normal chat message is left for Muhammad/QK', I('thanks, that session was hard but good') === null);
check('"add" on its own is not a meal', I('add') === null);
check('pain still goes to QK first (the chat checks needsQK before this)', !!needsQK('I had pain in my knee'));
check('meal words: "add 2 roti and daal for lunch" → "2 roti and daal"', mealText('add 2 roti and daal for lunch') === '2 roti and daal', mealText('add 2 roti and daal for lunch'));
check('meal words: "I just ate a banana" → "banana"', mealText('I just ate a banana') === 'banana', mealText('I just ate a banana'));

// What he says
const food = { target: { kcal: 2000, protein: 150 }, eaten: { kcal: 1200, protein: 60, count: 3 }, meal: 'Dinner', planMeal: { name: 'Dinner', title: 'Chicken and rice', items: ['150 g chicken breast', '1 cup rice'] } };
const workout = { name: 'Gains Engine: Day A', items: ['Squat 3×8', 'Bench press 3×8', 'Row 3×10'], minutes: 45, done: false, rest: false };
const at = h => { const d = new Date(2026, 10, 25, h); return d; }; // a Wednesday
const ctx = { workout, food, week: { done: 1, goal: 3 }, now: at(19), daysSinceWeighIn: 3, mind: 'a 3-minute calm session on rest days.' };

const f = answer('food', ctx);
check('food: calories and protein left, in numbers', /800 kcal left/.test(f.reply) && /90 g protein/.test(f.reply), f.reply);
check('food: the diet plan\'s next meal', /chicken breast/.test(f.reply) && f.go === 'food', f.reply);
const w = answer('workout', ctx);
check('workout: every exercise listed, numbered, with time', /1\. Squat 3×8/.test(w.reply) && /3\. Row/.test(w.reply) && /45 minutes/.test(w.reply) && w.go === 'train', w.reply);
check('workout: already trained → says so', /already trained/.test(answer('workout', { ...ctx, workout: { ...workout, done: true, nextDay: 'Friday' } }).reply));
check('workout: no program → points to Train', answer('workout', { ...ctx, workout: null }).go === 'train');
const t = answer('today', ctx);
check('today: training, food and mind in one message', /Training:/.test(t.reply) && /Food:/.test(t.reply) && /Mind:/.test(t.reply), t.reply);
check('today: adds one thing to fix when something is off', /One thing to fix/.test(t.reply), t.reply);
const lg = answer('log-food', { ...ctx, logged: { logged: ['2 × Roti', '1 plate Chicken karahi'], unknown: [], kcal: 650, protein: 40 } });
check('log food: says what was logged and what\'s left', /Logged: 2 × Roti/.test(lg.reply) && /650 kcal/.test(lg.reply) && /left today/.test(lg.reply), lg.reply);
const miss = answer('log-food', { ...ctx, logged: { logged: [], unknown: ['zzz'], kcal: 0, protein: 0 } });
check('log food: nothing recognised → says so, points to Food', /couldn't find "zzz"/.test(miss.reply) && miss.go === 'food', miss.reply);
check('no targets yet → tells them where to add them', /Your targets/.test(answer('food', { ...ctx, food: { ...food, target: null } }).reply));

// Corrections ("what am I doing wrong")
const fix = corrections(ctx);
check('1 of 3 sessions by Wednesday is on pace: no nagging', !fix.some(x => /sessions/.test(x)), fix.join(' | '));
const fri = corrections({ ...ctx, now: new Date(2026, 10, 27, 19) });
check('1 of 3 sessions by Friday → behind, said plainly', fri.some(x => /1 of 3 sessions/.test(x)), fri.join(' | '));
check('protein low in the evening → suggests a protein dinner', fix.some(x => /Protein is low/.test(x)), fix.join(' | '));
// Food allergies are entered once and used everywhere (QK, 1 Jan 2027): the protein line names only foods the member may have.
{
  const line = (mayEat, L = 'en') => corrections({ ...ctx, food: { ...food, mayEat } }, L).find(x => /Protein is low|Protein kam|پروٹین کم|प्रोटीन कम/.test(x)) || '';
  const all = { chicken: true, egg: true, dairy: true };
  check('protein line: nothing to avoid → all four foods', /\(chicken, eggs, daal, yoghurt\)/.test(line(all)), line(all));
  check('protein line: egg allergy → no eggs', /\(chicken, daal, yoghurt\)/.test(line({ ...all, egg: false })), line({ ...all, egg: false }));
  check('protein line: milk allergy → no yoghurt', /\(chicken, eggs, daal\)/.test(line({ ...all, dairy: false })), line({ ...all, dairy: false }));
  check('protein line: no answer yet → daal only, never "no allergies"', /\(daal\)/.test(line(undefined)), line(undefined));
  for (const [L, egg, daal] of [['ur', 'انڈے', 'دال'], ['roman', 'anday', 'daal'], ['hi', 'अंडे', 'दाल']]) { const x = line({ ...all, egg: false }, L); check(`protein line (${L}): egg allergy → no eggs`, x.includes(daal) && !x.includes(egg), x); }
  for (const [name, f2, want] of [['not answered', {}, [false, false]], ['not sure', { allergyAt: 1, allergyState: 'unsure' }, [false, false]], ['no allergies', { allergyAt: 1, allergyState: 'none' }, [true, true]], ['egg', { allergyAt: 1, allergyState: 'known', restrict: { avoid: ['egg'] } }, [false, true]]]) {
    const ok = may({ profile: {}, food: f2 }), got = [ok('egg'), ok('dairy')]; check(`shared rule: ${name} → eggs ${want[0]}, dairy ${want[1]}`, String(got) === String(want), String(got));
  }
}
check('at most three corrections', corrections({ ...ctx, daysSinceWeighIn: 30, rehab: { due: true, name: 'Knee' }, food: { ...food, eaten: { kcal: 2600, protein: 20, count: 4 } } }).length === 3);
check('rehab check-in comes first', /check-in first/.test(corrections({ ...ctx, rehab: { due: true, name: 'Knee' } })[0]));
check('no weigh-in for 3 weeks → asks for one', corrections({ ...ctx, week: { done: 3, goal: 3 }, food: { ...food, eaten: { ...food.eaten, protein: 140 } }, daysSinceWeighIn: 21 }).some(x => /21 days/.test(x)));
check('all good → "on track"', /on track/.test(answer('check', { ...ctx, week: { done: 3, goal: 3 }, food: { ...food, eaten: { kcal: 1500, protein: 140, count: 3 } } }).reply));
check('over calories → no guilt, just keep tomorrow on target', corrections({ ...ctx, food: { ...food, eaten: { kcal: 2400, protein: 140, count: 4 } } }).some(x => /over today/.test(x) && /tomorrow/.test(x)));

// Coach and mentor: small wins, sleep and energy, said once
const D = 864e5, T0 = new Date(2026, 10, 28, 9).getTime();
const base = { now: new Date(T0), goal: 'lose', weights: [], week: { done: 0, goal: 3, key: '2026-11-23' }, sessionsTotal: 3, proteinStreak: 0, checkins: [], feel: [] };
const notes = (o, said) => coachNotes({ ...base, ...o }, said);
check('lost 1.2 kg (goal: fat loss) → congratulated', notes({ weights: [{ at: T0 - 20 * D, kg: 80 }, { at: T0, kg: 78.8 }] }).some(x => x.kind === 'win' && /Down 1.2 kg/.test(x.text)));
check('gained 1 kg (goal: fat loss) → no congratulations', !notes({ weights: [{ at: T0 - 20 * D, kg: 80 }, { at: T0, kg: 81 }] }).some(x => /kg/.test(x.text)));
check('gained 1.5 kg (goal: muscle) → congratulated', notes({ goal: 'muscle', weights: [{ at: T0 - 30 * D, kg: 70 }, { at: T0, kg: 71.5 }] }).some(x => /Up 1.5 kg/.test(x.text)));
check('first session → celebrated', notes({ sessionsTotal: 1 }).some(x => /First session/.test(x.text)));
check('10th session → celebrated', notes({ sessionsTotal: 10 }).some(x => /10 sessions/.test(x.text)));
check('all sessions this week → perfect week', notes({ week: { done: 3, goal: 3, key: 'w48' } }).some(x => /Perfect week/.test(x.text)));
check('protein 3 days running → praised', notes({ proteinStreak: 3 }).some(x => /3 days in a row/.test(x.text)));
check('bad sleep 2 of 3 nights → caring advice, lighter day', notes({ checkins: [{ at: T0 - D, sleep: 'bad' }, { at: T0, sleep: 'bad' }, { at: T0 - 2 * D, sleep: 'good' }] }).some(x => x.kind === 'care' && /slept badly 2 of the last 3/.test(x.text) && /lighter/.test(x.text)));
check('run down for days → rest is part of the plan', notes({ checkins: [{ at: T0 - D, sleep: 'ok', energy: 'low' }], feel: [{ at: T0, feel: 'rough' }] }).some(x => /run down/.test(x.text)));
const first = notes({ sessionsTotal: 10 });
check('each note is said once: the same key is not repeated', notes({ sessionsTotal: 10 }, new Set(first.map(x => x.key))).length === 0);
check('nothing to say → nothing said', notes({}).length === 0);
check('no note claims to diagnose or treat', notes({ checkins: [{ at: T0 - D, sleep: 'bad' }, { at: T0, sleep: 'bad' }] }).every(x => !/\b(insomnia|depress|anxiety disorder|diagnos|treat)\w*/i.test(x.text)));
// Sleep and stress from sign-up
check('sleep 3/10 at sign-up → a kind, practical sleep note, once', notes({ mind: { at: 1, sleep: 3, stress: 4 } }).some(x => x.kind === 'care' && /sleep 3\/10/.test(x.text) && /bedtime/.test(x.text)));
check('stress 9/10 → a calm note that QK will reply himself if needed', notes({ mind: { at: 1, sleep: 7, stress: 9 } }).some(x => /stress 9\/10/.test(x.text) && /QK will reply himself/.test(x.text)));
check('sleep 7, stress 5 → nothing to say', !notes({ mind: { at: 1, sleep: 7, stress: 5 } }).some(x => /\/10/.test(x.text)));
// Food memory: "You usually have…"
const hab = notes({ usual: { meal: 'Breakfast', names: ['Chai', 'Paratha'] } });
check('food memory: offers their usual breakfast once a day', hab.some(x => x.kind === 'habit' && /usually have chai and paratha at breakfast/.test(x.text) && /add chai and paratha/.test(x.text)));
check('…and not again the same day', notes({ usual: { meal: 'Breakfast', names: ['Chai'] } }, new Set(hab.map(x => x.key))).filter(x => x.kind === 'habit').length === 0);
// Prayer times and water
check('"prayer times" → prayer', I('prayer times') === 'prayer' && I('when is maghrib') === 'prayer' && I('namaz ka waqt') === 'prayer' && I('iftar time?') === 'prayer');
check('"what\'s for iftar" is still about food', I("what's for iftar") === 'food');
const pr = answer('prayer', { ...ctx, prayer: { city: 'Dubai', ramadan: true, list: [{ name: 'Fajr', time: '5:24 am' }, { name: 'Maghrib', time: '5:31 pm' }], next: { name: 'Asr', time: '3:08 pm', in: 'in 38 min' }, suhoor: '5:24 am', iftar: '5:31 pm' } });
check('prayer reply: today\'s times, suhoor and iftar in Ramadan, and the next one', /Fajr 5:24 am/.test(pr.reply) && /Iftar 5:31 pm/.test(pr.reply) && /Next: Asr 3:08 pm, in 38 min/.test(pr.reply), pr.reply);
check('prayer times off → says how to turn them on', /Me, then Profile/.test(answer('prayer', { ...ctx, prayer: null }).reply));
const at15 = new Date(2026, 10, 28, 16);
check('water: far behind in the afternoon → one gentle nudge, in litres', notes({ now: at15, water: { litres: 0.5, goalL: 2.75 } }).some(x => /0\.5 L of water/.test(x.text) && /2\.75 L/.test(x.text)));
check('water: on track, or still morning → no nudge', !notes({ now: at15, water: { litres: 2, goalL: 2.75 } }).some(x => /water/.test(x.text)) && !notes({ now: new Date(2026, 10, 28, 10), water: { litres: 0, goalL: 2.75 } }).some(x => /water/.test(x.text)));
// Supplements
check('"what supplements should I take" / "should I take creatine" → supplements', I('what supplements should I take') === 'supplements' && I('should I take creatine?') === 'supplements');
const sg = answer('supplements', { ...ctx, supplements: { items: [{ name: 'Creatine monohydrate', dose: '3–5 g a day' }, { name: 'Vitamin D3', dose: '1,000–2,000 IU (25–50 µg) a day' }] } });
check('supplements reply: the list with doses, food first, and the doctor line', /1\. Creatine monohydrate: 3–5 g a day/.test(sg.reply) && /Food first/.test(sg.reply) && /check with your doctor/.test(sg.reply) && sg.go === 'food', sg.reply);
const own = answer('supplements', { ...ctx, supplements: { items: [{ name: 'Creatine monohydrate', dose: '3–5 g a day' }], mine: [{ name: 'Vitamin D3', dose: '5000 IU', takenToday: true, kind: 'above', check: '5,000 IU is above what the research used, which was 1,000–2,000 IU (25–50 µg) a day.' }] } }).reply;
check('supplements reply: their own list, taken today, and the app\'s dose check', /What you take:/.test(own) && /• Vitamin D3 5000 IU \(taken today\): 5,000 IU is above/.test(own), own);
check('supplements: pregnancy → no list, the doctor decides', /midwife/.test(answer('supplements', { ...ctx, supplements: { blocked: 'In pregnancy and while breastfeeding, your doctor or midwife decides what you take.' } }).reply));
// 31 Dec 2026 (Twin and Muhammad): "can I train today?" is answered from today's decision, hold first; being unwell never gets a workout.
for (const q of ['can i train today?', 'Should I train today', 'should i rest today', 'is my workout off today', 'bhai aaj gym jaun?', 'kya main aaj workout kar sakta hoon', 'why is my training off today'])
  check(`"${q}" → today's session, with any hold said first`, I(q) === 'workout', I(q));
check('…and on a day training is off, he says so and lists nothing', (r => r.reply === 'Training is off today.' && r.go === 'today')(answer(I('can i train today?'), { workout: { name: 'Push', items: ['Bench 3x8'], minutes: 40 }, stop: { strict: true, text: 'Training is off today.' } })));
for (const q of ["i'm sick can i train today", 'can i train today with fever', 'fever hai aaj workout karun?', 'i have a cold should i run today', 'i threw up this morning is my run today still on', 'flu, my run today?', 'feeling dizzy show me my workout', 'chakkar aa rahe hain aaj ka workout', 'tabiyat kharab hai aaj gym jaun', 'chest pain but show me my workout', 'been ill since monday, today\'s workout?']) {
  check(`"${q}" → never a workout, a run or a page`, I(q) === null && navIntent(q, { cycleOn: true }) === null, `${I(q)} ${JSON.stringify(navIntent(q))}`);
  const b = offlineReply(q, { age: 30 }).body; check('…and the reply is to rest, or to see someone', /rest today|aaram karein|doctor|ambulance/i.test(b) && !/start workout/i.test(b), b.slice(0, 120));
}
check('"sick of dieting" and "sick pump" are not illness', !saysUnwell("i'm sick of dieting") && !saysUnwell('sick pump today') && !saysUnwell('ill train later'));
// 1 Jan 2027: the member's own day comes before a written article that only shares a word with the question.
for (const q of ['what should I eat today', 'what should I eat', 'what do I need to eat', 'aaj kya khaun', "what's today's workout", 'should I train today', 'aaj ka workout kya hai', 'why is my training off today', 'how far did I run this week', 'do I have a run today',
  'what supplements should I take', 'should I take creatine?', 'any patterns in my tags?', 'namaz ka waqt', 'iftar time?', 'what am I doing wrong', 'how is my metabolic health']) check(`own day first: "${q}"`, ownFirst(q), assistIntent(q) || 'no intent');
for (const q of ['why does creatine work', 'is creatine safe', 'benefits of magnesium', 'is ashwagandha good for sleep', 'what should I eat after the gym', 'Bhai kal shaadi hai, kya khaun?', 'how much protein should I eat', 'what does a pattern mean', 'is my pattern the cause', 'how is fitness age worked out', 'what is overtraining', 'my chest hurts'])
  check(`the article, or the safety reply, keeps its place: "${q}"`, !ownFirst(q), assistIntent(q) || '');
for (const q of ['how is my health', 'what did I lift last time', 'how is my form']) check(`no article for their own record: "${q}"`, knowledgeReply(q, {}) === null, knowledgeReply(q, {})?.entry);
console.log(fails ? `${fails} FAILED` : 'assist: all pass');
process.exit(fails ? 1 : 0);
