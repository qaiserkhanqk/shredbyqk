// Help now and "What would help right now?" (js/helpnow.js). Run: node tests/helpnow.test.mjs
import * as H from '../js/helpnow.js';
import { NUMBERS } from '../js/safety.js';
import { careSummary } from '../js/dash.js';
import { readFileSync } from 'node:fs';
let pass = 0, fail = 0;
const check = (n, ok, d = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };

check('no country chosen: UAE and Pakistan both shown', H.countriesFor({}).map(c => c.id).join() === 'uae,pakistan');
check('chosen country wins', H.countriesFor({ help: { country: 'uk' } })[0].id === 'uk' && H.countriesFor({ help: { country: 'uk' } }).length === 1);
// 1 Jan 2027: one country rule for the Help now page and the chat's emergency button.
{ const ids = (S, z) => H.helpCountries(S, z).map(c => c.id).join(), at = (shopsIn, z) => ids({ profile: { shopsIn } }, z), DXB = 'Asia/Dubai', KHI = 'Asia/Karachi';
  check('UAE or Pakistan, saved and now: that country', at('ae', DXB) === 'uae' && at('pk', KHI) === 'pakistan');
  check('the two disagree, or only one is known: both', [at('pk', DXB), at('ae', KHI), at('ae', ''), ids({}, DXB), ids({}, KHI), ids({}, ''), ids(null, '')].every(x => x === 'uae,pakistan'));
  check('anywhere else, saved or now: not known, so no number', [at('gulf', 'Asia/Riyadh'), at('uk', 'Europe/Paris'), at('uk', 'Europe/London'), at('na', 'America/New_York'), at('ae', 'Europe/Paris'), at('uk', DXB), ids({}, 'Europe/Paris')].every(x => x === ''));
  check('a chosen country wins anywhere', ids({ help: { country: 'uk' }, profile: { shopsIn: 'ae' } }, DXB) === 'uk' && ids({ help: { country: 'other' } }, DXB) === 'other');
  check('the 1122 note stays', /only parts of other provinces/.test(H.helpCountries({ profile: { shopsIn: 'pk' } }, KHI)[0].note));
  const src = f => readFileSync(f, 'utf8'); check('page and button use the one rule and no other', ['js/helpnow-ui.js', 'js/chat-emergency.js'].every(f => /helpCountries\(S/.test(src(f)) && !/countriesFor\(|shopsIn|Asia\//.test(src(f)))); }
// 23 Dec 2026, deliberate change: a mental-health line was added after the emergency numbers (js/safety.js has the page
// and date it was read on). Was: ambulance and police only.
// 23 Dec 2026: the UAE and Pakistan mental-health lines added on 22 Dec were removed on QK's instruction; emergency numbers only.
check('numbers come from the one safety list', H.COUNTRIES.find(c => c.id === 'uae').lines.map(l => l[1]).join() === `${NUMBERS.uae.ambulance},${NUMBERS.uae.police}` && H.COUNTRIES.find(c => c.id === 'pakistan').lines.some(l => l[1] === '15'));
check('UAE and Pakistan show emergency numbers only, and no helpline number is in the list', ['uae', 'pakistan'].every(id => { const l = H.COUNTRIES.find(c => c.id === id).lines; return l.length === 2 && l[0][1] === NUMBERS[id].ambulance && l[1][1] === NUMBERS[id].police; }) && !NUMBERS.uae.mentalHealth && !NUMBERS.pakistan.mentalHealth && !NUMBERS.pakistan.counselling);
check('tel links are dialable', H.tel('116 123') === 'tel:116123');
check('"I need help now" is first and can never be hidden', H.OPTIONS[0].id === 'help' && (() => { const S = {}; H.answer(S, 'help', 'off'); return H.options(S)[0].id === 'help'; })());
check('seven ways in, no questionnaire', H.OPTIONS.length === 7 && H.OPTIONS.every(o => o.open));
{ const S = {}; H.started(S, 'ground', 1000);
  check('"Did this help?" is asked once after a tool', H.pending(S, 2000) === 'ground');
  const r = H.answer(S, 'ground', 'worse', 3000);
  check('"Worse" stops it and offers a person, help now, and something different', r.next[0] === 'person' && r.next[1] === 'help' && !r.next.includes('ground') && r.next.length >= 3, r);
  check('…and does not ask again', H.pending(S, 4000) === null); }
{ const S = {}; H.started(S, 'worry', 0); check('not asked after 6 hours', H.pending(S, 7 * 36e5) === null); }
{ const S = {}; H.answer(S, 'step', 'off');
  check('"Don\'t suggest this again" hides it from the list', !H.options(S).some(o => o.id === 'step') && H.hidden(S).some(o => o.id === 'step'));
  H.answer(S, 'step', 'on'); check('…and it can be brought back', H.options(S).some(o => o.id === 'step')); }
check('unknown answers are refused', H.answer({}, 'ground', 'maybe') === null && H.answer({}, 'nope', 'better') === null);
// Privacy: a coach link is not consent for mood.
const S = { moodLog: [28, 29, 30].map(d => ({ day: `2026-12-${d}`, mood: 1, note: 'x' })), profile: {} }, NOW = new Date(2026, 11, 30, 20).getTime();
check('low-mood streak is not sent to the coach by default', careSummary(S, NOW)?.moodLow === undefined);
check('…only when the person turns it on', careSummary({ ...S, profile: { shareMoodLow: true } }, NOW)?.moodLow === 3);
const code = readFileSync('js/helpnow.js', 'utf8') + readFileSync('js/helpnow-ui.js', 'utf8');
check('help code makes no network calls and reads no notes', !/fetch\(|XMLHttpRequest|sendBeacon|moodLog|journal\b.*text/.test(code));
check('help modules are in the offline cache', ['js/helpnow.js', 'js/helpnow-ui.js'].every(f => readFileSync('sw.js', 'utf8').includes(`'${f}'`)));
check('the help screen has offline fallback numbers in the page itself', /id="helpRoot"[\s\S]{0,400}tel:998[\s\S]{0,200}tel:1122/.test(readFileSync('index.html', 'utf8')));
check('no claims of monitoring or rescue in the wording', !/we will call|we are watching|someone will come|monitor(ed|ing) your/i.test(code));
console.log(`helpnow: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
