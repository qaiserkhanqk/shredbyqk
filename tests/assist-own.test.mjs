// Muhammad answers from the member's own record (31 Dec 2026, everyday questions asked in the app on an ill day). Before: "What did
// I bench last time?" got heavy periods, "how much should I squat?" got cardio, "plan this week" got camera correctives.
import { ownIntent, ownAnswer, liftIn, weekRows, restDays } from '../js/assist-own.js';
import { LIB } from '../js/library.js';
import { readFileSync } from 'fs';
let bad = 0; const ok = (n, c, x = '') => { if (!c) { bad++; console.log('FAIL', n, x); } };
const D = 864e5, now = new Date(2026, 11, 30, 10).getTime(); // Wednesday
const S = (ex, kg, reps, ago, o = {}) => ({ ex, kg, reps, at: now - ago * D, ...o });
const base = () => ({ now, lib: LIB, sessions: [S('benchPress', 40, 8, 9), S('benchPress', 42.5, 8, 2), S('benchPress', 42.5, 7, 2), S('squat', 60, 5, 3), S('benchPress', 100, 5, 1, { demo: true })],
  planned: ['benchPress', 'squat'], fmt: kg => `${kg} kg`, rx: k => ({ benchPress: { kg: 45, reps: 8, sets: 3 }, squat: { kg: 60, reps: 5, sets: 3, held: true } })[k] || null,
  sleep: { last: 4, avg: 5.8, n: 5 }, stop: null, hold: false, lighter: null, workout: { name: 'Push', minutes: 60, done: false, rest: false }, next: { day: 'Thursday', name: 'Pull' }, week: [{ day: 'Monday', name: 'Legs', done: true }, { day: 'Wednesday', name: 'Push', today: true }, { day: 'Thursday', name: 'Pull' }] });
const say = (t, o = {}, L = 'en') => { const c = { ...base(), ...o }, i = ownIntent(t, c); return i ? ownAnswer(i, c, L)?.reply || '' : null; };
const has = (t, re, o, L) => ok(t, re.test(say(t, o, L) ?? 'null'), say(t, o, L));

has('What did I bench last time?', /42\.5 kg.*8/); ok('a made-up demo set is never read back', !/100/.test(say('What did I bench last time?')));
has('my last squat', /60 kg.*5/); has('what was my last bench press', /42\.5 kg/);
has('How much should I squat?', /60 kg.*held|60 kg.*same/i); has('what weight for bench today', /45 kg.*3.*8|3 .*8.*45 kg/); has('how heavy should I bench', /45 kg/);
has('what is my best bench', /42\.5 kg/); has('is my bench going up?', /40 kg.*42\.5 kg/);
has('what did I deadlift last time', /not logged|no deadlift/i); ok('no number is made up', !/\d+ ?kg/.test(say('what did I deadlift last time')));
has('How did I sleep?', /4 h.*5\.8|4 h/); has('how many hours did I sleep last night', /4 h/); has('how did I sleep', /no sleep|not logged/i, { sleep: { last: null, avg: null, n: 0 } });
has('What is my next workout?', /Push/); has("what's my next workout", /Thursday.*Pull|Pull.*Thursday/, { workout: { name: 'Push', done: true } }); has("what's my workout tomorrow", /Thursday.*Pull|Pull.*Thursday/);
has('what am I training tomorrow', /rest day|no gym/i, { next: { day: 'Friday', name: 'Pull' } });
has('Plan this week', /Monday.*Legs.*done[\s\S]*Wednesday.*Push[\s\S]*Thursday.*Pull/); has('what does my week look like', /Thursday/);
has('Should I train today?', /Yes.*Push/); has('should i train today', /ill day/, { stop: { reason: 'ill', text: 'You marked today as an ill day.' } }); has('Should I train today?', /rest day/, { workout: { name: 'Push', rest: true } });
has('Should I train today?', /lighter/i, { lighter: { reason: 'You said you feel rough.' } }); has('should I go to the gym', /already/i, { workout: { name: 'Push', done: true } });
has('should I train today', /not today/i, { hold: true });
has('Why is it lighter today?', /feel rough/, { lighter: { reason: 'You said you feel rough.' } }); has('why is my workout lighter', /ill day/, { stop: { reason: 'ill', text: 'You marked today as an ill day.' } }); has('why are my weights lower today', /Nothing/);
has('kitna bench karun', /45 kg/, {}, 'roman'); has('pichli baar bench kitna kiya', /42\.5 kg/, {}, 'roman'); has('aaj workout karun ya nahi', /Push/, {}, 'roman'); has('kal raat kitna soya', /4/, {}, 'roman');
// 31 Dec 2026, asked in the app on a man with 12 weeks of workouts: these six got heavy periods, hair care, a menu tip and "Let's go!".
const R = { rests: [false, false, false, true, true, false, false, false] };
has('when is my next rest day', /Saturday/, R); has("when's my next rest day?", /tomorrow/i, { rests: [false, true] }); has('is today a rest day', /^No.*Push/, R); has('is today a rest day', /^Yes/, { rests: [true], workout: { name: 'Push', rest: true } });
ok('no plan, no guess about rest', !/undefined|null/.test(say('when is my next rest day', { rests: null }))); has('when is my next rest day', /ill day/, { ...R, stop: { reason: 'ill', text: 'You marked today as an ill day.' } });
has('how long is my workout', /60 min/); has('how long is my session today', /60 min/); has('how long is my workout', /already/i, { workout: { name: 'Push', minutes: 60, done: true } }); has('how long is my workout', /ill day/, { stop: { reason: 'ill', text: 'You marked today as an ill day.' } }); has('how long is my workout', /rest day/i, { workout: { name: 'Push', minutes: 60, rest: true } });
has('did I train yesterday', /^No.*Monday/); has('did I train yesterday', /^Yes.*Squat/, { sessions: [S('squat', 60, 5, 1), S('plank', 0, 30, 1)] }); has('did I work out today', /^Yes/, { sessions: [S('squat', 60, 5, 0)] }); has('did I train yesterday', /nothing.*logged/i, { sessions: [] });
ok('a made-up demo workout is not training', /^No|nothing/i.test(say('did I train yesterday', { sessions: [S('squat', 60, 5, 1, { demo: true })] })));
has('what did I eat today', /Roti, Daal.*640 kcal/, { eatenToday: { count: 2, kcal: 640, protein: 30, names: ['Roti', 'Daal'] } }); has('what have I eaten today', /nothing/i, { eatenToday: { count: 0 } }); ok('calories stay hidden when they are hidden', !/kcal/.test(say('what did I eat today', { eatenToday: { count: 1, kcal: 640, protein: 30, names: ['Roti'] }, food: { hidden: true } })));
const WT = o => ({ weight: { show: true, latest: 80, first: 82, perWeek: -0.4, ...o } });
has('am I losing weight', /^Yes.*0\.4 kg a week/, WT()); has('am I losing weight?', /^No.*up/, WT({ perWeek: 0.3 })); has('am i losing weight', /steady/i, WT({ perWeek: 0.01 })); has('am I gaining weight', /^Yes.*0\.3 kg/, WT({ perWeek: 0.3 })); has('am I losing weight', /week apart/, WT({ perWeek: null })); has('am I losing weight', /faster than/i, WT({ perWeek: -1.2 }));
ok('weight kept quiet stays quiet', !/\d/.test(say('am I losing weight', { weight: { show: false } }))); has('am I losing weight too fast', /inside/, WT());
has('what is my personal best on bench press', /42\.5 kg/); has('what did I deadlift last time', /Trap-Bar.*60 kg/i, { sessions: [S('trapBarDeadlift', 60, 2, 2)] });
for (const t of ['am I losing weight, I feel dizzy', 'did I train yesterday, my chest hurts', 'when is my next rest day I am so tired of life', 'how long is my workout if I am pregnant', 'am I losing weight from being ill', 'what did I eat today that made me sick', 'should I be losing weight']) ok(`goes to the careful route: ${t}`, say(t, { ...R, ...WT() }) === null, say(t, { ...R, ...WT() }));
// "Why am I losing weight" opened the hair page. Weight that goes without meaning to is for a doctor, whatever the app has on record.
for (const o of [WT(), WT({ perWeek: 0.3 }), { weight: { show: false } }, { weight: null }]) has('why am I losing weight', /see your doctor/, o);
// Second review, 31 Dec 2026. 1: weight kept quiet (pregnant, after a birth, eating trouble) hears the doctor sentence and nothing about pace.
for (const w of [{ show: false }, null]) ok('why losing, weight kept quiet: only the doctor', say('why am I losing weight', { weight: w }) === 'If you did not mean to lose it, see your doctor.', say('why am I losing weight', { weight: w }));
has('why am I losing weight', /see your doctor\..*Nutrition shows your pace/, WT());
// 2: a runner with no gym programme has a plan. 3: a run day is not "Push".
const RUN = [{ title: 'Easy run', done: false }], none = { workout: null, mixed: true };
has('how long is my workout', /Easy run/, { ...none, runsToday: RUN }); has('how long is my workout', /already.*Easy run/i, { ...none, runsToday: [{ title: 'Easy run', done: true }] }); has('how long is my workout', /nothing.*planned today/i, { ...none, runsToday: [] });
for (const q of ['how long is my workout', 'is today a rest day']) ok(`a runner is never told to pick a programme: ${q}`, !/no programme/i.test(say(q, { ...none, runsToday: RUN })) && /Easy run/.test(say(q, { ...none, runsToday: RUN })), say(q, { ...none, runsToday: RUN }));
has('how long is my workout', /no programme yet/, { workout: null });
const RD = { workout: { name: 'Push', minutes: 60, rest: true }, runsToday: RUN, rests: [false, true] };
has('is today a rest day', /^No\. Today is Easy run\.$/, RD); has('how long is my workout', /Easy run/, RD); ok('no gym session on a run day', !/Push/.test(say('is today a rest day', RD) + say('how long is my workout', RD)));
has('is today a rest day', /^No\. Today is Push and Easy run\.$/, { ...RD, workout: { name: 'Push', minutes: 60 } }); has('how long is my workout', /60 min: Push.*Easy run/, { ...RD, workout: { name: 'Push', minutes: 60 } });
ok('a held day still comes first for a runner', /ill day/.test(say('how long is my workout', { ...none, runsToday: RUN, stop: { reason: 'ill', text: 'You marked today as an ill day.' } })));
// 4: a video class, or anything the library does not know, by its own name and never by its code.
has('did I train today', /^Yes: Morning flow\.$/, { sessions: [{ ex: 'video:ab12', name: 'Morning flow', reps: 0, at: now }] }); has('did I train today', /^Yes: a workout\.$/, { sessions: [{ ex: 'video:ab12', reps: 0, at: now }] });
// 5: someone new on a day that is not a training day. Training says "Optional today · rest day" beside Start, so the chat says both too.
has('is today a rest day', /^Yes, but Push is there if you want it\.$/, { rests: [true, false], workout: { name: 'Push', minutes: 60, rest: false } }); has('how long is my workout', /60 min: Push/, { rests: [true, false], workout: { name: 'Push', minutes: 60, rest: false } });
has('is today a rest day', /^Yes\. If you feel good/, { rests: [true, false], workout: { name: 'Push', rest: true } }); has('is today a rest day', /^Yes\. If you feel good/, { rests: [true, false], workout: { name: 'Push', done: true } });
{ const o = { now, weekdays: [1, 5], rest: () => false, runs: () => [] }; // now is a Wednesday
  ok('rest days follow the chosen week', restDays(o).length === 8 && restDays(o)[0] === true && restDays(o)[2] === false); ok('a rest they chose is one', restDays({ ...o, weekdays: [3], rest: () => true })[0] === true); ok('a run day is not', restDays({ ...o, runs: d => (d.getDay() === 3 ? ['Run'] : []) })[0] === false); }
{ const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'); ok('Home and chat ask the same question about someone new', (app.match(/neverTrained\(\)/g) || []).length >= 3 && !/\|\| !real\.length/.test(app)); }
// While training is stopped, no lift number is given to go and do.
for (const o of [{ stop: { reason: 'ill', text: 'You marked today as an ill day.' } }, { hold: true }]) ok('stopped: no weight to lift today', !/\d ?kg/.test(say('How much should I squat?', o)), say('How much should I squat?', o));
ok('stopped: next workout does not send them to train today', !/^Today/.test(say('What is my next workout?', { stop: { reason: 'ill', text: 'You marked today as an ill day.' } })), say('What is my next workout?', { stop: { reason: 'ill', text: 'x' } }));
// The second forty questions (31 Dec 2026): weight, goal, steps, water, yesterday, bests, muscles, lighter week, programme, short of time.
const M = { weight: { show: true, latest: 77.2, first: 80, firstAt: now - 60 * D, perWeek: -0.4, goal: 72, dir: 'lose' }, food: { hidden: false, target: { kcal: 1900, protein: 120 }, eaten: { kcal: 900, protein: 60, count: 2 } }, yesterday: { count: 3, kcal: 1850, protein: 112, names: ['Roti', 'Daal', 'Chicken karahi'] },
  water: { litres: 1.25, goalL: 2.5 }, steps: { today: 6200, goal: 8000 }, month: 11, promise: { done: 3, goal: 5 }, ready: { word: 'OK', level: 'go' }, light: { now: false, week: 2, inDays: 9 }, programme: { name: 'Mass Monster', days: 5 }, muscles: [['Chest', 9], ['Back', 6]] };
has("what is my weight now", /77\.2 kg/, M); has('how much weight have I lost', /2\.8 kg.*80/, M); has('am I losing weight too fast', /0\.4 kg a week.*see your doctor/, M); has('am I losing weight too fast', /^Yes.*(more food|eat)/i, { ...M, weight: { ...M.weight, perWeek: -1.1 } });
has('what is my goal weight', /72 kg/, M); has('how long until I reach my goal', /13 weeks/, M); has('how long until I reach my goal', /not moving/i, { ...M, weight: { ...M.weight, perWeek: 0.02 } }); has('what is my weight now', /not logged|no weigh/i, { ...M, weight: { show: true } });
for (const t of ['what is my weight now', 'how much weight have I lost', 'am I losing weight too fast', 'how long until I reach my goal']) ok(`weight kept quiet when the app keeps it quiet: ${t}`, !/\d/.test(say(t, { ...M, weight: { show: false, latest: 77.2 } })), say(t, { ...M, weight: { show: false, latest: 77.2 } }));
has('how many steps today', /6,200.*8,000/, M); has('how many steps today', /no steps/i, { ...M, steps: { today: null } }); has('how much water have I had', /1\.25 L.*2\.5 L/, M);
has('did I hit my protein yesterday', /112 g.*120/, M); has('what did I eat yesterday', /Roti, Daal, Chicken karahi/, M); has('what did I eat yesterday', /nothing/i, { ...M, yesterday: { count: 0 } });
{ const t = say('what did I eat yesterday', { ...M, food: { ...M.food, hidden: true } }); ok('hidden calories stay hidden', !/kcal|1,850/.test(t), t); }
has('how many workouts did I do this month', /11/, M); has('what is my streak', /3 of 5/, M); has('what are my personal bests', /Bench Press.*42\.5 kg/, M);
has('which muscles did I train this week', /Chest.*9.*Back.*6/, M); has('when is my deload', /9 days/, M); has('when is my lighter week', /this week/i, { ...M, light: { now: true } }); has('what is my programme', /Mass Monster/, M);
has('what is my readiness', /OK/, M); has('how is my recovery', /check-in/i, { ...M, ready: null }); has('am I ready for a heavy day', /Yes.*Push/, { ...M, mayHeavy: true }); has('can I go heavy today', /ill day/, { ...M, stop: { reason: 'ill', text: 'You marked today as an ill day.' } });
{ const c = { ...base(), ...M }, f = t => ownAnswer(ownIntent(t, c), c); ok('short of time: a button that opens the shorter version', f('I only have 20 minutes').acts?.[0]?.a === 'min:20' && f('change my workout to 45 minutes').acts?.[0]?.a === 'min:45');
  ok('no kit: opens the same sheet as Home', f('I have no equipment today').acts?.[0]?.a === 'changed'); }
has('swap squats for something else', /Swap/, M); has('how do I do a deadlift', /mid-foot/, M); has('how do I squat properly', /./, M); has('how do I warm up', /warm-up/i, M); has('I am bored of this programme', /Training/, M); has('set a reminder for the gym', /Training/, M);
has('log 3 sets of bench at 60', /in your workout/, M); has('I ate too much yesterday', /no need to eat less/, M); has('what does RPE mean', /2 left/, M); has('what is a superset', /back to back/, M); has('what is a drop set', /weight off/, M); has('how many rest days do I need', /has 2 a week/, M);
for (const t of ['log 2 eggs and toast', 'I ate 2 rotis', 'add 1 banana', 'I set too much pressure on myself']) ok(`left alone: ${t}`, say(t, M) === null, String(say(t, M)));
for (const t of ['what is my period date', 'when is my next period', 'what are my blood results', 'how much weight should I lose', 'is my weight healthy', 'how long does it take to lose 5 kg', 'I have no motivation', 'I have only 2 friends', 'how many steps should I do', 'how much water should I drink']) ok(`left alone: ${t}`, say(t, M) === null, String(say(t, M)));
// Questions that belong to something else are left alone.
for (const t of ['how much should I eat today', 'why are my calories lower', 'how much sleep do I need', 'plan my meals this week', 'what is a deload', 'why is squat good for me', 'how much protein should I have', 'should I train fasted', 'should I take creatine', 'is bench press safe', 'how much did I run this week', 'should I train with a sore knee', 'what is a good squat for a beginner', 'my bench hurts my shoulder', 'why is sleep important', 'I slept badly', 'should I train twice a day', 'can I train my abs every day']) ok(`left alone: ${t}`, say(t) === null, String(say(t)));
ok('the lift they really do wins', liftIn('bench', { ...base(), sessions: [S('dbBench', 20, 10, 1)], planned: ['dbBench'] }) === 'dbBench');
ok('a full name beats the short one', liftIn('my last incline dumbbell press', base()) === 'inclinePress');
for (const t of ['What did I bench last time?', 'Should I train today?', 'Plan this week']) ok(`no banned words: ${t}`, !/accurate|validated|diagnos|unlock|risk/i.test(say(t)));
// The week, in the order the rotation gives it.
const plan = ['Push', 'Pull', 'Legs', 'Upper', 'Lower'].map(name => ({ name })).concat({ name: 'Extra arms', optional: true });
const at = d => new Date(2026, 11, d, 9).getTime(), W = o => weekRows({ now, plan, weekdays: [1, 2, 3, 4, 5], log: [{ day: 0, at: at(28) }, { day: 1, at: at(29) }], from: { index: 2, done: false }, ...o });
const str = w => w.week.map(d => `${d.day.slice(0, 3)} ${d.name}${d.done ? '*' : ''}`).join(', ');
ok('week in order', str(W()) === 'Mon Push*, Tue Pull*, Wed Legs, Thu Upper, Fri Lower', str(W())); ok('next is tomorrow', W().next.day === 'Thursday' && W().next.name === 'Upper');
{ const w = W({ log: [{ day: 0, at: at(28) }, { day: 2, at: at(30) }], from: { index: 2, done: true } }); ok('today done, Tuesday missed', str(w) === 'Mon Push*, Wed Legs*, Thu Upper, Fri Lower', str(w)); }
ok('a day moved away is left out and nothing is skipped', str(W({ rest: d => d.getDay() === 4 })) === 'Mon Push*, Tue Pull*, Wed Legs, Fri Upper', str(W({ rest: d => d.getDay() === 4 })));
ok('runs sit beside the gym day', /Thu Upper \+ Easy run/.test(str(W({ runs: d => (d.getDay() === 4 ? ['Easy run'] : []) }))));
{ const w = weekRows({ now: at(33), plan, weekdays: [1, 2, 3, 4, 5], log: [], from: { index: 3, done: false } }); ok('at the weekend the next one is Monday', w.next?.day === 'Monday' && w.next.name === 'Upper' && !w.week.length, JSON.stringify(w)); }
ok('no programme: nothing made up', !weekRows({ now }).week.length && weekRows({ now }).next === null);
ok('a hybrid week keeps its own answer', say('What is my next workout?', { mixed: true }) === null && /42\.5/.test(say('what did I bench last time', { mixed: true })));
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
