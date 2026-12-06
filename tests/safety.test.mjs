// Crisis and emergency numbers come from one module (js/safety.js), so Mind, Sukoon and the chat can't disagree again.
// 2026-12-06: Mind said 998, the chat said "UAE 999" (docs/research/feature-flow-comparison-2026-12-06.md).
import { readFileSync, readdirSync } from 'node:fs';
import { CRISIS_LINE, AMBULANCE_LINE, CRISIS_FULL, crisisLine } from '../js/safety.js';
import { handoverText } from '../js/chatbot.js';
import { reply } from '../js/mind.js';
import { RED_FLAG_TEXT } from '../js/knowledge.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const both = t => /998/.test(t) && /999/.test(t) && /1122/.test(t) && /\b15\b/.test(t);

for (const [lang, t] of Object.entries(CRISIS_LINE)) check(`crisis line (${lang}): UAE 998 and 999, Pakistan 1122 and 15`, both(t), t);
for (const [lang, t] of Object.entries(AMBULANCE_LINE)) check(`ambulance line (${lang}): 998 and 1122, never 999`, /998/.test(t) && /1122/.test(t) && !/999/.test(t), t);
check('support sheet list: UAE, Pakistan, UK, US and a helpline finder', both(CRISIS_FULL) && /116 123/.test(CRISIS_FULL) && /988/.test(CRISIS_FULL) && /findahelpline/.test(CRISIS_FULL));
check('unknown language falls back to English', crisisLine('xx') === CRISIS_LINE.en);
check('mind "struggling" reply uses the shared line', reply('struggling', { readiness: [] }).text.includes(CRISIS_LINE.en));
for (const [lang, msg] of [['en', 'i want to die'], ['roman', 'mujhe marna hai yaar abhi']]) {
  const t = handoverText(msg, 'Feeling unsafe');
  check(`chat "feeling unsafe" (${lang}) shows both UAE numbers with labels`, both(t), t);
}
for (const [lang, t] of Object.entries(RED_FLAG_TEXT)) check(`chat red flag (${lang}) gives the ambulance numbers`, t.includes(AMBULANCE_LINE[lang]), t);

// No screen writes its own UAE number for a crisis: the bare "UAE 999" / "999 in the UAE" pattern is gone from app code.
const js = new URL('../js/', import.meta.url);
const offenders = readdirSync(js).filter(f => f.endsWith('.js') && f !== 'safety.js')
  .filter(f => /UAE 999|999 in the UAE|الإمارات 999|یو اے ای 999/.test(readFileSync(new URL(f, js), 'utf8')));
check('no file outside safety.js writes "UAE 999" as the number to call', !offenders.length, offenders.join(' '));

if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('safety: all pass');
