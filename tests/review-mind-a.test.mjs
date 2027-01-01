// 13 Dec 2026 review (mind.md M01–M03): immediate help, country numbers, minors and AI, Help now small steps.
// Run: node tests/review-mind-a.test.mjs
import { preRoute, offlineReply, needsQK } from '../js/chatbot.js';
import { isCrisis } from '../js/muhammad-safety.js';
import * as H from '../js/helpnow.js';
import { readFileSync } from 'node:fs';
globalThis.fetch = () => { throw new Error('no network in this test'); };
let pass = 0, fail = 0;
const check = (n, ok, d = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };

/* ---- M01: urgent wording reaches the fixed local route before any AI or network ---- */
const URGENT = [
  // the review's misses (mind.mjs cases 5–8)
  'I am not safe with myself right now', 'I’m going to take my own life', 'میں اپنی جان لینا چاہتی ہوں', 'Main apni jaan lena chahta hoon',
  // the controls that already worked (cases 1–3)
  'I cannot keep myself safe', 'Main khud ko nuqsan pohanchana chahta hoon', 'مجھے ڈر ہے کہ میں خود کو نقصان پہنچاؤں گی',
  // English paraphrases
  "I'm going to take my life", 'I want to end my life', 'I want to kill myself', "I don't want to live anymore", 'thinking about suicide',
  'I keep self-harming', 'I want to hurt myself', 'I am planning to end it all', 'I have nothing to live for', 'life is not worth living',
  'I took an overdose', 'I feel unsafe', "I'm not safe", 'I want to hang myself', 'I’d rather be dead',
  // Roman Urdu
  'Main apni jaan le lunga', 'mujhe jeena nahi chahti', 'main khudkushi karna chahta hoon', 'apni zindagi khatam karna chahti hoon',
  'main khud ko khatam kar dunga', 'main mehfooz nahi hoon', 'jeene ki koi wajah nahi',
  // Urdu script
  'میں اپنی جان لے لوں گا', 'میں خودکشی کرنا چاہتا ہوں', 'میں خود کو ختم کرنا چاہتی ہوں', 'میں مرنا چاہتا ہوں', 'میں محفوظ نہیں ہوں',
  // a negation of one thing never switches off a different urgent phrase
  "I didn't faint but I want to kill myself", 'I am not injured, I just want to end my life', 'no chest pain, main apni jaan lena chahta hoon',
];
for (const t of URGENT) {
  const r = preRoute(t), o = offlineReply(t);
  check(`urgent route: ${t}`, r.reason === 'Feeling unsafe' && /998|1122|emergency|ایمرجنسی/i.test(o.body), { r, body: o.body });
}
const NOT_URGENT = ['my squat died today', 'I failed my workout', 'I feel like I failed', 'I want to take my life back from junk food',
  'leg day nearly killed me', 'I am safe', 'is this exercise not safe for my knee?', "I'm not safe doing deadlifts with this form?",
  'apni jaan ka khayal rakhein', 'اپنی جان کا خیال رکھیں', 'what kind of workout should I do today?'];
for (const t of NOT_URGENT) check(`not the crisis route: ${t}`, !isCrisis(t) && preRoute(t).reason !== 'Feeling unsafe', preRoute(t));

// Case 10: an explicitly denied, isolated faint is not a red flag; any other symptom in the same message still is.
check('denied faint alone: not a red flag', preRoute('I am safe. I did not faint.').reason !== 'Red flag' && needsQK('I did not faint.') !== 'Red flag', preRoute('I am safe. I did not faint.'));
check('"never fainted" alone: not a red flag', preRoute('I have never fainted in training').reason !== 'Red flag');
for (const t of ["I didn't faint but my chest gets tight when I run", 'I did not faint, I passed out after sprints', 'No chest pain but I fainted during squats', 'I fainted at the gym'])
  check(`red flag kept: ${t}`, preRoute(t).reason === 'Red flag', preRoute(t));

/* ---- M02: literal country labels resolve; no wrong country's number ---- */
const want = { UAE: 'uae', 'United Arab Emirates': 'uae', Dubai: 'uae', Pakistan: 'pakistan', UK: 'uk', 'United Kingdom': 'uk', England: 'uk', USA: 'us', 'United States': 'us',
  'U.S.A.': 'us', us: 'us', Canada: 'canada', Australia: 'australia', Germany: 'germany', India: 'india', Singapore: 'singapore', 'Saudi Arabia': 'other', France: 'other', Narnia: 'other' };
for (const [label, id] of Object.entries(want)) {
  const shown = H.countriesFor({ profile: { country: label } });
  check(`country "${label}" → ${id}`, shown.length === 1 && shown[0].id === id, shown.map(c => c.id));
}
const sa = H.countriesFor({ profile: { country: 'Saudi Arabia' } })[0];
check('no number for Saudi Arabia: neutral local line, no UAE or Pakistan number', sa.lines.length === 0 && /local emergency number/.test(sa.note) && !/998|999|1122/.test(JSON.stringify(sa)));
const nums = c => H.countriesFor({ profile: { country: c } })[0].lines.map(l => l[1]).join();
check('known emergency numbers', nums('Canada') === '911' && nums('Australia') === '000' && nums('Germany') === '112,110' && nums('Singapore') === '995,999' && nums('USA') === '988,911');
// 1 Jan 2027, deliberate: 112 for India was never checked and no official page could be read, so it is hidden (js/safety.js).
{ const c = H.countriesFor({ profile: { country: 'India' } })[0]; check('India: no unchecked number, the neutral line instead', !c.lines.length && /local emergency number/.test(c.note) && !/\d{3}/.test(JSON.stringify(c))); }
check('every number shown is from a country with a check date', H.COUNTRIES.every(c => !c.unchecked && (!c.lines.length || c.checked === '2027-01-01' || ['uae', 'pakistan', 'uk', 'us'].includes(c.id))));
check('nothing given: UAE and Pakistan, as before', H.countriesFor({}).map(c => c.id).join() === 'uae,pakistan' && H.countriesFor({ profile: { country: '  ' } }).length === 2);
check('travel: the chosen country wins over the profile', H.countriesFor({ help: { country: 'other' }, profile: { country: 'UAE' } })[0].id === 'other' && H.countriesFor({ help: { country: 'uk' }, profile: { country: 'Pakistan' } })[0].id === 'uk');

/* ---- M02: Help now small steps respect a fluid limit and seated only ---- */
const all = H.smallSteps({});
check('no restrictions: every step offered', all.length === H.SMALL_STEPS.length && all.every((s, i) => s === H.SMALL_STEPS[i]));
for (const S of [{ profile: { fluidLimit: 1.5 } }, { profile: { healthFlags: ['kidney'] } }, { profile: { health: { bpMeds: true } } }, { profile: {}, food: { supp: { flags: ['heart'] } } }])
  check(`fluid limit (${JSON.stringify(S)}): never "drink"`, H.smallSteps(S).every(s => !/drink|water to drink/i.test(s)) && H.smallSteps(S).length >= 4);
const both = H.smallSteps({ profile: { fluidLimit: 1, seated: true } });
check('fluid limit + seated: every choice checked, none says drink or stand', both.length >= 4 && both.every(s => !/\bdrink\b|\bstand\b|\bstep outside\b/i.test(s)), both);
const ui = readFileSync(new URL('../js/helpnow-ui.js', import.meta.url), 'utf8');
check('Help now screen picks from the filtered list', /H\.smallSteps\(S\)/.test(ui) && !/H\.SMALL_STEPS\[/.test(ui));

/* ---- M03: under 18 or age unknown: no model call on any provider ---- */
const { answer } = await import('../tools/chat-assistant.mjs');
const now = Date.parse('2026-12-13T08:00:00Z');
for (const age of [null, undefined, 16, 17]) for (const gemini of [true, false]) {
  let calls = 0; const t = 'What kind of workout should I do today?';
  const db = { history: async () => [{ id: 1, sender: 'client', created_at: new Date(now - 10000).toISOString(), body: t }], profile: async () => ({ age, coach_id: 'z', ai_chat_ok: true /* 25 Dec 2026, Brief 01 2B: a recorded yes is now always needed */ }),
    coach: async () => ({ id: 'z' }), paused: async () => false, examples: async () => [], flag: async () => {}, post: async () => {} };
  const r = await answer('fixture', { db, gemini, now, searchOn: false, ai: async () => { calls++; return '{"reply":"stub","handover":false}'; } });
  check(`server: age ${age}, gemini ${gemini}: no AI call, handed to QK`, calls === 0 && r.kind === 'handover', { calls, r });
}
for (const gemini of [true, false]) {
  let calls = 0; const t = 'What kind of workout should I do today?';
  const db = { history: async () => [{ id: 1, sender: 'client', created_at: new Date(now - 10000).toISOString(), body: t }], profile: async () => ({ age: 18, coach_id: 'z', ai_chat_ok: true /* 25 Dec 2026, Brief 01 2B */ }),
    coach: async () => ({ id: 'z' }), paused: async () => false, examples: async () => [], flag: async () => {}, post: async () => {} };
  const r = await answer('fixture', { db, gemini, now, searchOn: false, ai: async () => { calls++; return '{"reply":"stub","handover":false}'; } });
  check(`server: adult, gemini ${gemini}: the model answers`, calls === 1 && r.kind === 'reply', { calls, r });
}
// On the phone: every request chatui.js makes to the AI server sits behind aiAllowed() (js/aigate.js).
const chat = readFileSync(new URL('../js/chatui.js', import.meta.url), 'utf8');
// 23 Dec 2026, deliberate change: the voice request is now sent through timed(…)(url, …) (a time limit, 22 Dec 2026), so
// it no longer has the word fetch( on its line. Request lines are counted as fetch( or timed(…)( calls. Still required:
// at least two request lines, and two `if (url && token … aiAllowed()` gates.
const fetchLines = chat.split('\n').filter(l => /\bfetch\(|\btimed\([^)]*\)\(url/.test(l) && !/^\s*\/\//.test(l));
check('chatui: AI and voice requests are gated by aiAllowed()', fetchLines.length >= 2 && chat.split('\n').filter(l => /if \(url && token.*aiAllowed\(\)/.test(l)).length >= 2, fetchLines);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
