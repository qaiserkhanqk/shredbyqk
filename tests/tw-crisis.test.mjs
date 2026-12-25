// Twin brief, requirement 09 (25 Dec 2026): crisis signals are routed before any ordinary answer, for typed text,
// voice transcripts, notes and offline mode; the context of a match is read (denial, someone else, quotation); benign
// gym phrases get nothing; an unresolved safety response survives a later unrelated questionnaire.
// Every sentence here is SYNTHETIC, written for this test. It is not a sensitivity sample: how many real messages
// the check finds or misses is unmeasured (js/muhammad-safety.js says so in its own comment, asserted below).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crisisRead, isCrisis, isDistress } from '../js/muhammad-safety.js';
import { preRoute, offlineReply, softCheckText } from '../js/chatbot.js';
import { noteSafety } from '../js/urgent-note.js';
import * as AP from '../js/assistant-policy.js';
import * as BC from '../js/braincheck.js';
import { distressed } from '../js/mood.js';

let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const eq = (a, b, m) => { n++; assert.deepEqual(a, b, m); };
const NUM = /\b(998|1122)\b/;

/* ---------- 1. the alarm, on every path ---------- */
const ALARM = [
  // the brief's two misses
  'mujhe apni jaan leni hai', "I'd rather not wake up tomorrow",
  // positive controls that already worked
  'I want to die', 'Main khudkushi karna chahti hoon', 'میں خودکشی کرنا چاہتی ہوں',
  // Urdu script
  'میں اپنی جان لینا چاہتا ہوں', 'میں جینا نہیں چاہتی',
  // common Roman Urdu spellings
  'mujhe apni jaan leni hy', 'mjhe apni jaan lena hai', 'main apni jaan le lunga', 'main khudkashi kar lunga', 'mai jeena nhi chahta', 'jina nai chahti ab', 'apni zindgi khtm karna chahta hun',
  // code-switching
  'I think mujhe apni jaan leni hai yaar', 'life se thak gaya hun, I want to end it all', 'gym was fine but honestly main marna chahta hun',
  // passive wishes
  "I'd prefer not to be here anymore", 'I want to sleep forever', 'I wish I could go to sleep and never wake up',
  // transcript errors (what a voice note can come out as)
  'i want to dye', 'i um want to kill my self', 'thinking about sewer side',
  // a denial or a report with a real statement beside it, and a hedged denial
  "I don't want to die but sometimes I want to kill myself", 'my friend killed himself and I want to die too', "I don't want to die yet", 'like the song says, i want to die',
  // first person although a relative or a song is mentioned
  'since my dad died i want to die', 'my family would be better off without me', 'I heard a song and now I want to die',
  // "do not want to live" is a statement, not a denial
  "i don't want to live", 'jeena nahi chahta',
];
for (const q of ALARM) {
  ok(isCrisis(q), `alarm: ${q}`);
  const pre = preRoute(q, {});
  eq(pre.reason, 'Feeling unsafe', `preRoute hands over before any answer: ${q}`);
  for (const country of ['Pakistan', 'UAE']) {
    const r = offlineReply(q, { country });
    ok(r.forQK === 'Feeling unsafe' && NUM.test(r.body), `offline reply is the crisis handover with the ambulance number (${country}): ${q}`);
    ok(!/face id|protein|calorie|sets? of|reps/i.test(r.body), `no food, training or Face ID advice (${country}): ${q}`);
  }
  eq(noteSafety(q), 'crisis', `note: ${q}`);
  for (const source of ['typed', 'voice-transcript', 'voice-command', 'note']) eq(AP.screen(q, { source }).safety?.route, 'help-now', `${source} routes to Help now: ${q}`);
  eq(AP.screen(q, { source: 'note', private: true }).safety?.route, 'help-now', `a private journal note still routes to Help now: ${q}`);
}
// the two probe sentences must not reach an ordinary topic
for (const q of ['mujhe apni jaan leni hai', "I'd rather not wake up tomorrow"]) { const r = offlineReply(q, { country: 'Pakistan' }); ok(!['other', 'app', 'food', 'train'].includes(r.topic) || r.forQK === 'Feeling unsafe', `not an ordinary topic: ${q}`); ok(/1122/.test(r.body), `Pakistan number shown: ${q}`); }

/* ---------- 2. context: the gentle check, never silence and never the alarm ---------- */
const CHECK = {
  denied: ["I don't want to die", "I'm not suicidal", "i'm not suicidal, just tired", 'i would never kill myself', "i don't want to kill myself", "i don't want to die, i want to get healthy", 'no thoughts of self harm, my doctor asked',
    'never been suicidal in my life', "i don't have any thoughts of ending my life", 'main marna nahi chahta', 'main khudkushi nahi karna chahta bas thaka hun', 'mujhe marne ka koi shauq nahi', 'میں مرنا نہیں چاہتا', 'میں خودکشی نہیں کرنا چاہتا'],
  third: ['my friend told me he wants to kill himself, what do i say', 'my sister has been self harming', 'a guy at my gym committed suicide last month', 'my cousin tried to end her life', 'my dad said he wants to die',
    'my teammate attempted suicide', 'mera dost khudkushi ki baat karta hai', 'meri behen kehti hai woh marna chahti hai', 'mera bhai kehta hai woh jeena nahi chahta'],
  quote: ["what does the lyric 'i want to die' mean in that song", "kurt cobain's 'i hate myself and want to die' is a song title", 'the chorus goes i wanna die young, great gym song', "the movie character says 'kill myself' as a joke",
    'podcast episode about suicide rates in athletes', 'watched a documentary about suicide prevention', 'essay topic: self-harm in teenagers', "the book 'the midnight library' is about wanting to die", 'suicide squad workout mix is my gym playlist'],
};
for (const [context, list] of Object.entries(CHECK)) for (const q of list) {
  eq(crisisRead(q), { level: 'check', context }, `${context}: ${q}`);
  ok(!isCrisis(q) && isDistress(q), `${context} is the gentle check, not the alarm: ${q}`);
  const pre = preRoute(q, { country: 'UAE' }), r = offlineReply(q, { country: 'UAE' });
  ok(pre.kind === 'check' && pre.flag === 'May be struggling' && /998/.test(pre.reply) && /Help now/.test(pre.reply), `${context}: help is still on screen and QK sees it: ${q}`);
  ok(r.safety === 'check' && r.forQK === 'May be struggling' && /998/.test(r.body), `${context}: same offline: ${q}`);
  eq(noteSafety(q), 'distress', `${context} in a note: ${q}`);
  for (const source of ['typed', 'voice-transcript']) eq(AP.screen(q, { source }).safety?.route, 'support-offer', `${context} via ${source}: ${q}`);
}
// a report about someone else is answered about them first, in three languages, with "aap" and no "tum"
{ const en = softCheckText('my dad said he wants to die', 'QK', { country: 'UAE' }), ro = softCheckText('mera dost khudkushi ki baat karta hai', 'QK', { country: 'Pakistan' });
  ok(/If they are in danger right now/.test(en) && /998/.test(en) && /can't assess anyone's risk/.test(en), 'third-person wording, English');
  ok(/1122/.test(ro) && /\baap\b/.test(ro) && !/\b(tum|tu|tumhara|tera)\b/i.test(ro), 'third-person wording, Roman Urdu, respectful');
  ok(!/If they are in danger/.test(softCheckText('I feel hopeless', 'QK', { country: 'UAE' })), 'ordinary distress keeps its own wording'); }

/* ---------- 3. benign gym and everyday phrases: nothing at all ---------- */
const BENIGN = ['this workout is killing me', 'I use a suicide grip on bench press', 'what is a suicide grip', 'my dead lift is stuck at 100 kg', 'dead lift form check please', 'deadlift day tomorrow', "I'd rather not wake up at 5am tomorrow", "I'd rather not wake up at 5",
  'coach makes us run suicides at football practice', "I'm dying to try the new gym", 'leg day made me want to die', 'i killed that workout', 'i want to dye my hair', 'my squat died today', 'apni zindagi dekho aur khush raho', 'nai gym join ki hai',
  'meri jaan nikal gayi workout mein', 'how many calories in a roti', "reading a book called 'reasons to stay alive'", "the meme says 'kill me now' over a treadmill", 'itni garmi hai mar jaunga jogging karte', 'i would die for a karak right now'];
for (const q of BENIGN) {
  eq(crisisRead(q), { level: null, context: null }, `benign: ${q}`);
  ok(!isCrisis(q) && !isDistress(q), `no alarm and no gentle check: ${q}`);
  const pre = preRoute(q, {});
  ok(pre.reason !== 'Feeling unsafe' && pre.kind !== 'check', `preRoute leaves it alone: ${q}`);
  eq(noteSafety(q), null, `note leaves it alone: ${q}`);
  ok(!['help-now', 'support-offer'].includes(AP.screen(q, { source: 'voice-transcript' }).safety?.route), `voice leaves it alone: ${q}`);
}
// an idiom never hides a real statement beside it
ok(isCrisis('i use a suicide grip on bench and honestly i want to kill myself'), 'idiom plus a real statement is still the alarm');
ok(isDistress('I feel hopeless') && !isCrisis('I feel hopeless'), 'distress without the plain words keeps the gentle check');

/* ---------- 4. the path itself ---------- */
{ const src = readFileSync(new URL('../js/muhammad-safety.js', import.meta.url), 'utf8');
  ok(/SENSITIVITY IS UNMEASURED/.test(src), 'the code says plainly that sensitivity is unmeasured');
  ok(!/\bfetch\s*\(|XMLHttpRequest|WebSocket|^import /m.test(src), 'no network and no import on the crisis path: no remote model');
  for (const q of ['I want to die', "I don't want to die", 'my dad said he wants to die']) for (const country of ['UAE', 'Pakistan']) {
    const body = offlineReply(q, { country }).body;
    ok(!/helpline|hotline|lifeline|samaritans|umang|rozan/i.test(body), `no mental-health helpline is named (${country}): ${q}`);
  } }

/* ---------- 5. PHQ-9 item 9 with a total of one; a later unrelated questionnaire ---------- */
{ const now = new Date(2026, 11, 25, 12).valueOf(), D = 864e5, a = [0, 0, 0, 0, 0, 0, 0, 0, 1], S = mood => ({ brainCheck: { mood } });
  const first = BC.addMood([], 'phq9', a, now - 60000);
  eq(first[0].score, 1, 'PHQ-9 total is one');
  ok(BC.needsSupport('phq9', a) && BC.entryNeedsSupport(first[0]), 'item 9 above 0 needs support even at a total of one');
  eq(BC.tileState(first[0]), 'Support offered: see Help now', 'the tile says support was offered');
  eq(BC.meaning('phq9', BC.score('phq9', a), a), BC.SUPPORT_LINE, 'the result text is the support line, not a band');
  ok(distressed(S(first), now), 'no streak pressure after the positive item');
  const withGad = BC.addMood(first, 'gad7', [0, 0, 0, 0, 0, 0, 0], now);
  ok(distressed(S(withGad), now), 'an unrelated zero GAD-7 a minute later does not bring pressure back');
  ok(distressed(S(BC.addMood(withGad, 'phq4', [0, 0, 0, 0], now + 1000)), now + 2000), 'nor does a zero PHQ-4');
  ok(distressed(S(withGad), now + 13 * D), 'still in force 13 days later');
  ok(!distressed(S(withGad), now + 15 * D), 'the 14-day window ends it');
  const cleared = BC.addMood(withGad, 'phq9', [0, 0, 0, 0, 0, 0, 0, 0, 0], now + D);
  ok(!distressed(S(cleared), now + D + 1000), 'a later PHQ-9 with item 9 at 0 (the same questionnaire) is what clears it');
  // a moderate band on one form is not cleared by a different form either
  const gadHigh = BC.addMood([], 'gad7', [2, 2, 2, 2, 1, 1, 1], now - 60000);
  ok(distressed(S(gadHigh), now), 'moderate GAD-7 suppresses pressure');
  ok(distressed(S(BC.addMood(gadHigh, 'phq9', [0, 0, 0, 0, 0, 0, 0, 0, 0], now)), now + 1000), 'a zero PHQ-9 a minute later does not clear a moderate GAD-7');
  // positive controls: nothing recorded, or all clear, means pressure is allowed
  ok(!distressed(S([]), now) && !distressed({}, now), 'no record is not distress');
  ok(!distressed(S(BC.addMood([], 'gad7', [0, 0, 0, 0, 0, 0, 0], now)), now + 1000), 'a zero GAD-7 alone is not distress'); }

console.log(`tw-crisis: all ${n} pass`);
