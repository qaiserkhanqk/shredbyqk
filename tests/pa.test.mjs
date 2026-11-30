// Muhammad as PA (js/pa.js): what he understands from how people describe their sport. Run: node tests/pa.test.mjs
import { sportIntent, sportReply } from '../js/pa.js';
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
console.log(fails ? `${fails} FAILED` : 'pa: all pass'); if (fails) process.exit(1);
