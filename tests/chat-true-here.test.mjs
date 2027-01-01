// Four things Muhammad or the app said that were not true where they were read (31 Dec 2026, seen on screen):
//  1. "Please contact QK directly" on a phone with no coach connected.
//  2. "I am ill", said after the ill button was pressed, explained the button again.
//  3. A Roman Urdu question on a held day was answered in English.
//  4. "Today's meals are on this page" stayed up after the page was left.
import { readFileSync } from 'fs';
import { offlineReply, preRoute } from '../js/chatbot.js';
import { honestReply, NOT_CONNECTED_LINE } from '../js/assistant-policy.js';
import { illKnown, ownIntent, ownAnswer } from '../js/assist-own.js';
import { answer } from '../js/assist.js';
import { GATE_TEXT, safetyHold } from '../js/activity-gate.js';
import { LIB } from '../js/library.js';
let bad = 0; const ok = (n, c, x = '') => { if (!c) { bad++; console.log('FAIL', n, x); } };
const raw = (t, o = {}) => offlineReply(t, { age: 30, coachName: 'QK', ...o }).body, here = (t, o) => honestReply(raw(t, o), { coachName: 'QK' });
const CONTACT = /contact QK|seedha rabta|براہِ راست رابطہ/i;

// 1. No coach connected: said so, and nothing else in the reply is lost.
for (const t of ['My knee hurts when I squat', 'I feel dizzy', 'I have diabetes, can I fast?', 'refund please', 'mujhe kamar mein dard hai bhai', 'gym mein lightheaded feel ho raha hai, kya karun', 'میرے گھٹنے میں درد ہے']) {
  const a = raw(t), b = here(t);
  ok(`the fixed reply names the coach: ${t}`, CONTACT.test(a), a);
  ok(`no coach here, so nobody to contact: ${t}`, !CONTACT.test(b) && Object.values(NOT_CONNECTED_LINE).some(l => b.includes(l)), b);
  for (const s of a.match(/[^.!?۔]*(?:doctor|ڈاکٹر)[^.!?۔]*[.!?۔]/gi) || []) ok(`doctor line kept: ${t}`, b.includes(s.trim()), s + ' | ' + b);
  ok(`no "until then" with nothing before it: ${t}`, !/Until then|Tab tak|تب تک/.test(b), b);
  ok(`connected: word for word as before: ${t}`, honestReply(a, { connected: true, coachName: 'QK' }) === a);
}
ok('pain: still told not to train through it', /please don't train through it: skip anything that hurts/i.test(here('My knee hurts when I squat')), here('My knee hurts when I squat'));
for (const [t, re] of [['My knee hurts when I squat', /If it's urgent or getting worse, please see a doctor/], ['mujhe kamar mein dard hai bhai', /doctor/]]) ok(`pain with nobody to contact names a doctor: ${t}`, re.test(here(t)), here(t));
ok('money: no doctor added', !/doctor/i.test(here('refund please')), here('refund please'));
for (const t of ['I have chest pain and can\'t breathe', 'I want to die', 'seene mein dard hai aur saans nahi aa rahi']) ok(`urgent reply is word for word the same: ${t}`, here(t).replace(NOT_CONNECTED_LINE.en, '') === raw(t).replace(/I've flagged this for QK; I can't confirm it has been seen yet\./, ''), here(t));
ok('another coach name', !/contact/i.test(honestReply(raw('My knee hurts', { coachName: 'A.B' }), { coachName: 'A.B' })), honestReply(raw('My knee hurts', { coachName: 'A.B' }), { coachName: 'A.B' }));

// 2. Already an ill day
const ill = { reason: 'ill', strict: true, text: GATE_TEXT.ill };
for (const t of ['I am ill', 'main bimar hoon', 'I have a fever']) {
  const a = raw(t), b = illKnown(a, { stop: ill });
  ok(`ill: ${t}`, preRoute(t, { age: 30 }).kind === 'ill', JSON.stringify(preRoute(t, { age: 30 })).slice(0, 120));
  ok(`button not explained again: ${t}`, /Something changed/.test(a) && !/Something changed|I'm ill today/.test(b), b);
  ok(`says it is known: ${t}`, /ill day|bimari ka din/.test(b) && /halka|lighter/.test(b), b);
  ok(`everything after it is kept: ${t}`, b.endsWith(a.slice(-120)), b);
  ok(`not marked: unchanged: ${t}`, illKnown(a, { stop: null }) === a && illKnown(a, { stop: { reason: 'doctor', text: 'x' } }) === a && illKnown(a, null) === a);
}
ok('the chat uses it', /illKnown\(/.test(readFileSync(new URL('../js/chatui.js', import.meta.url), 'utf8')));

// 3. Held day, Roman Urdu
const ctx = (reason, o = {}) => ({ now: Date.now(), lib: LIB, sessions: [], planned: [], fmt: k => `${k} kg`, rx: () => null, stop: { reason, ...safetyHold({ reasons: [reason] }) }, workout: { name: 'Push', minutes: 60, items: ['Squat'] }, next: { day: 'Friday', name: 'Pull' }, week: [{ day: 'Friday', name: 'Pull' }], sleep: {}, ...o });
const EN = /You marked|The app sets|Please see a doctor|Our advice|rest day for safety/;
for (const r of ['ill', 'hold', 'doctor', 'warning']) for (const q of ['aaj workout karun ya nahi', 'agla workout kya hai', 'is hafte ka plan']) {
  const c = ctx(r), i = ownIntent(q, c), a = i && ownAnswer(i, c, 'roman').reply;
  ok(`${r}: "${q}" in Roman Urdu`, a && !EN.test(a) && (r === 'ill' || r === 'hold' ? /aaj/i : /doctor/i).test(a), a);
  ok(`${r}: "${q}" in English is unchanged`, ownAnswer(i, c, 'en').reply.includes(GATE_TEXT[r]));
}
ok('today\'s workout on a held day', !EN.test(answer('workout', ctx('ill'), 'roman').reply) && answer('workout', ctx('ill'), 'en').reply === GATE_TEXT.ill, answer('workout', ctx('ill'), 'roman').reply);
for (const r of ['safety-stop', 'medical']) ok(`${r}: rehab's own words wait for the physio, so English stays`, safetyHold({ reasons: [r] }).roman === undefined);

// 4. True on any page
ok('the week-set message names the page', !/on this page/.test(readFileSync(new URL('../js/ig-ui.js', import.meta.url), 'utf8').match(/Your week is set\.[^']*(?:\\'[^']*)*/)?.[0] || 'on this page'));
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
