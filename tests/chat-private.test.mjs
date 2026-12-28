// What the chat assistant is told (review 12 Dec 2026, item 19): a private lab, cycle, family or symptom detail is
// never in the prompt by default, even when the synced profile carries it. Run: node tests/chat-private.test.mjs
import { profileBrief, buildPrompt } from '../js/chatbot.js';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c ? '  — ' + JSON.stringify(d) : ''}`); };
const profile = { name: 'Ayesha', goal: 'strength',
  bloods: [{ id: 'ferritin', si: 18 }], longevity: { bloods: [{ id: 'ferritin', si: 18 }], family: { rows: [{ who: 'mother', k: 'diabetes' }] } },
  cycle: { phase: 'luteal', starts: ['2026-12-01'] }, reported: { items: { heavy: {}, shedding: {} } }, dayBrain: { changes: [{ rule: 'bloods.ferritin-low' }] },
  familyHistory: { status: 'reported' }, mood: [{ score: 1 }] };
const brief = profileBrief(profile);
ok('the brief keeps what the assistant needs (name, goal)', /Ayesha/.test(brief) && /strength/i.test(brief), brief);
ok('no lab result, marker or rule name', !/ferritin|bloods?\b|haemoglobin|µg|lab/i.test(brief), brief);
ok('no cycle phase or period dates', !/luteal|cycle|period|2026-12-01/i.test(brief), brief);
ok('no family history or reported symptoms', !/mother|diabetes|family|shedding|heav/i.test(brief), brief);
const prompt = buildPrompt({ brief, history: [{ sender: 'client', body: 'Why today?' }] });
ok('the full prompt for "Why today?" carries none of it either', !/ferritin|luteal|diabetes|shedding/i.test(JSON.stringify(prompt)));
console.log(fail ? `chat-private: ${fail} of ${pass + fail} FAILED` : `chat-private: all ${pass} pass`);
process.exit(fail ? 1 : 0);
