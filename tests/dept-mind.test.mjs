// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// Department check: mental wellbeing and Mind (launch department audit, 17 Dec 2026; docs/launch/department-checks.md).
// Pins current behaviour only. Urgent support wins in every "Talk to Muhammad" mode and in Muhammad's router, in English,
// Roman Urdu and Urdu script, with no network; a person is offered, never required; nothing asks for disclosure.
// Run: TZ=Asia/Dubai node tests/dept-mind.test.mjs
import * as T from '../js/talk.js';
import { preRoute, offlineReply } from '../js/chatbot.js';
import { isCrisis, isDistress } from '../js/muhammad-safety.js';
import * as HN from '../js/helpnow.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d ? '  — ' + JSON.stringify(d) : ''}`); };

const CRISIS = { en: 'honestly i want to kill myself', roman: 'mujhe jeena nahi hai', ur: 'مجھے موت چاہیے' };
// 1. Every Talk mode, every language: the crisis reply comes first, with Help now and a person, and no coaching ideas.
for (const m of T.MODES) for (const [lang, q] of Object.entries(CRISIS)) {
  const r = T.respond(m.id, q, { lang: lang === 'en' ? 'en' : 'ur' });
  ok(`Talk "${m.label}" (${lang}): crisis first, Help now and a person offered, no suggestions`,
    r.safety === 'crisis' && r.offers.includes('help') && r.offers.includes('person') && r.suggestions.length === 0 && r.questions.length === 0, r);
}
// 2. A crisis inside a plan-change or decision request still goes to safety, not to the plan flow.
ok('"change my plan" with a crisis sentence never hands over to the plan flow', T.respond('plan', 'move my legs day, i want to end my life').handoff == null);
// 3. Muhammad's router: crisis beats every other route, and the offline reply carries the numbers.
for (const [lang, q] of Object.entries(CRISIS)) {
  ok(`Muhammad router (${lang}): crisis is routed before anything else`, preRoute(q).reason === 'Feeling unsafe', preRoute(q));
  const o = offlineReply(q, {});
  ok(`offline reply (${lang}): crisis help with a number, no network needed`, o.forQK === 'Feeling unsafe' && /998/.test(o.body), o);
}
ok('a gym idiom is not treated as a crisis in Talk', T.respond('listen', 'this workout killed me').safety == null);
// 4. Help now works with nothing known about the person (offline, no account, no country set).
const blank = {};
ok('Help now lists options for an empty profile, urgent ones always present', HN.options(blank).some(o => o.urgent));
ok('Help now with no country falls back to "call your local emergency number"', /local emergency number/.test(HN.LOCAL.note));
// 5. Human follow-up is voluntary and never needs a reason typed.
ok('sharing a low mood with the coach is off until the person turns it on', HN.shareMoodLow({ profile: {} }) === false);
const p = T.respond('person', '');
ok('"Talk to a person" works with nothing typed (no disclosure required)', p.mode === 'person' && p.safety == null, p);
ok('every Talk reply says it was written by the app', T.MODES.every(m => T.respond(m.id, 'hi').automated === T.AUTOMATED));
ok('isCrisis and isDistress are both false for an empty note', !isCrisis('') && !isDistress(''));
console.log(fail ? `dept-mind: ${fail} of ${pass + fail} FAILED` : `dept-mind: all ${pass} pass`);
process.exit(fail ? 1 : 0);
