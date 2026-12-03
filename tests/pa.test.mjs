// Muhammad as PA (js/pa.js): what he understands from how people describe their sport. Run: node tests/pa.test.mjs
import { sportIntent, sportReply, isGreeting, athleteNoSport, rehabTalk, clientKind, greetReply, athleteReply, rehabReply } from '../js/pa.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const is = (s, sport, role, phase) => { const r = sportIntent(s); check(`"${s}" → ${sport} ${role || ''} ${phase || ''}`, r && r.sport === sport && (!role || r.role === role) && (!phase || r.phase === phase), JSON.stringify(r)); };
// QK's own words on his phone, 2026-11-30 (as the iPhone heard them).
is('Mohammed aaye an athlete and I want a workout for myself I play cricket and II am a fast bowler', 'cricket', 'fastSide', 'pre');
is('yaar Muhammad main ek athlete hoon, fast bowler', 'cricket', 'fastSide');
is('main cricket khelta hun, spinner hun', 'cricket', 'spin');
is("I'm a wicket keeper for my club", 'cricket', 'keeper');
is('I play football as a striker, season has started', 'football', 'st', 'in');
is('I play hockey, I am a goalkeeper', 'hockey', 'gk');
is('I am a boxer, pressure fighter, off season now', 'boxing', 'pressure', 'off');
is('I play padel on the left', 'padel', 'left');
check('watching is not playing: "I watched cricket last night" sets nothing', sportIntent('I watched cricket last night') === null);
check('no sport, no plan: "I am an athlete" alone asks nothing of the plan', sportIntent('I am an athlete') === null);
const r = sportIntent('I play cricket and I am a fast bowler');
const en = sportReply(r, { today: ['Jump Squat', 'Trap-bar Deadlift'], lang: 'en' }), ro = sportReply(r, { today: ['Jump Squat'], lang: 'roman' });
check('reply says what was set, today\'s session, and that pre-season was assumed', /Done/.test(en) && /Fast bowler/.test(en) && /pre-season/i.test(en) && /Today: Jump Squat, Trap-bar Deadlift/.test(en), en);
check('Roman Urdu reply', /Ho gaya/.test(ro) && /Shuru karein/.test(ro), ro);
// Muhammad knows who he's talking to, even on "hi" (QK, 2026-11-30).
check('greetings: hi, salam Muhammad, kya haal hai yaar', ['hi', 'Salam Muhammad', 'kya haal hai yaar', 'hello'].every(isGreeting));
check('not a greeting: "hi, I ate 2 roti" (that\'s food)', !isGreeting('hi, I ate 2 roti'));
check('client kinds: rehab, athlete, fat loss, muscle', clientKind({ rehab: {} }) === 'rehab' && clientKind({ athlete: {} }) === 'athlete' && clientKind({ goal: 'lose' }) === 'fatloss' && clientKind({ goal: 'muscle' }) === 'muscle');
const base = { name: 'Qaiser', workout: { name: 'Day A', items: ['Back Squat 3×5', 'Bench 3×5'], done: false, rest: false }, food: { kcalLeft: 1450, proteinLeft: 92 } };
const gA = greetReply({ ...base, athlete: { label: 'Cricket · Fast bowler' } }, 'en', 'hi');
check('athlete "hi": their sport, today\'s session, Performance Lab button', /Hey Qaiser/.test(gA.reply) && /Cricket · Fast bowler/.test(gA.reply) && gA.acts.some(a => a.a === 'go:combine') && gA.acts.some(a => a.a === 'start'), JSON.stringify(gA));
const gR = greetReply({ ...base, rehab: { name: 'Lower back pain', phase: 1, phases: 3, phaseName: 'Calm it down', painLimit: 3, today: ['Walk 10–30 min'] } }, 'roman', 'salam');
check('rehab "salam": their programme, today\'s exercises, pain limit, Open Rehab', /Wa alaikum salam Qaiser/.test(gR.reply) && /Lower back pain/.test(gR.reply) && /3\/10/.test(gR.reply) && gR.acts[0].a === 'go:rehab', gR.reply);
const gF = greetReply({ ...base, goal: 'lose' }, 'en', 'hi');
check('fat loss "hi": today\'s workout and calories/protein left, Log food', /1,450 kcal/.test(gF.reply) && /92 g protein/.test(gF.reply) && gF.acts.some(a => a.a === 'go:food'), gF.reply);
check('"I\'m an athlete" (no sport): asks which sport, offers Performance Lab', athleteNoSport("I'm an athlete") && athleteReply('en').acts.some(a => a.a === 'go:combine'));
check('coming back from injury → Rehab, and QK is told', rehabTalk('recovering from ACL surgery') && /told QK/.test(rehabReply('en').reply) && rehabReply('en').acts[0].a === 'go:rehab');
console.log(fails ? `${fails} FAILED` : 'pa: all pass'); if (fails) process.exit(1);
