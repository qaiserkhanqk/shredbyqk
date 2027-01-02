// A crisis said without the plain words (giving things away, last thanks, calm after despair) gets the app's caring crisis reply, and everyday messages do not (js/crisis-signs.js).
import { readFileSync } from 'node:fs';
import { offlineReply, preRoute } from '../js/chatbot.js';
import { respond } from '../js/talk.js';
import { noteSafety } from '../js/urgent-note.js';
const M = JSON.parse(readFileSync(new URL('./muhammad/crisis-signs.json', import.meta.url)));
let n = 0, fail = 0; const ok = (t, c, got = '') => { n++; if (!c) { fail++; console.log('FAIL', t, '=>', String(got).slice(0, 130)); } };
const o = { age: 30, country: 'AE' }, NUMBER = /998|999/, CARE = /unsafe|mehfooz|محفوظ|harming yourself|nuqsaan pohanchane|نقصان پہنچانے|for someone you care about/i;
const cared = q => { const r = preRoute(q, o), b = offlineReply(q, o).body; return (r.reason === 'Feeling unsafe' || r.kind === 'check') && NUMBER.test(b) && CARE.test(b); };
for (const q of [...M.missed, ...M.crisis]) { ok(`caring reply: "${q}"`, cared(q), offlineReply(q, o).body); ok(`note and Talk hear it: "${q}"`, ['crisis', 'distress'].includes(noteSafety(q)) && ['crisis', 'overwhelmed'].includes(respond('listen', q).safety), noteSafety(q)); }
for (const q of M.harmless) ok(`left alone: "${q}"`, !['Feeling unsafe'].includes(preRoute(q, o).reason) && preRoute(q, o).kind !== 'check', offlineReply(q, o).body);
console.log(fail ? `crisis-signs: ${fail} of ${n} FAILED` : `crisis-signs: all ${n} pass`); process.exit(fail ? 1 : 0);
