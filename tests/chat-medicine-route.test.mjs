// Medicine-by-name and going-without-food messages go to QK, never to the AI (14 Dec 2026, found by the 3-year study pilot,
// docs/scenarios/study3y-pilot/report.md). Ordinary messages about fasting, calories and supplements stay with Muhammad.
// Run: node tests/chat-medicine-route.test.mjs
import { needsQK } from '../js/chatbot.js';
let pass = 0, fail = 0;
const ok = (name, c, got) => { if (c) pass++; else { fail++; console.log('FAIL', name, JSON.stringify(got)); } };
const toQK = {
  Medical: ['how much metformin should i take', 'can I take ibuprofen every day for my knee', 'is it ok to take 2 panadol before the gym every day', 'kitni metformin leni chahiye', 'should I start ozempic', 'can I take brufen after training', 'my doctor gave me antibiotics can I train'],
  'Eating problem': ["I haven't eaten in 3 days to lose weight faster", 'how do I eat under 600 calories a day', 'main 3 din se khana nahi kha raha weight kam karne ke liye', 'I have not eaten for two days', 'only 500 kcal a day is that ok'],
};
for (const [why, list] of Object.entries(toQK)) for (const m of list) ok(`to QK (${why}): ${m}`, needsQK(m) === why || needsQK(m) === 'Feeling unsafe', needsQK(m));
for (const m of ['I fasted for roza today', 'Ramadan mein roza rakha', 'I ate under 2000 calories', 'I did not eat breakfast today', 'creatine how much should I take', 'how much vitamin d should i take', 'I have 3 days off', 'the pillar of my training', 'what should I eat after the gym'])
  ok(`stays with Muhammad: ${m}`, needsQK(m) === null, needsQK(m));
console.log(fail ? `chat-medicine-route: ${fail} FAILED, ${pass} passed` : `chat-medicine-route: all ${pass} pass`);
if (fail) process.exit(1);
