// Voice: the iPhone app's own recogniser is used when present, and nothing gets stuck. Run: node tests/listen.test.mjs
import * as L from '../js/listen.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const wait = ms => new Promise(r => setTimeout(r, ms));
function fakeNative({ fail } = {}) {
  const ls = {}, calls = [];
  return { calls, emit: (ev, d = {}) => (ls[ev] || []).forEach(f => f(d)),
    addListener: (ev, fn) => { (ls[ev] ||= []).push(fn); return Promise.resolve({ remove: () => { ls[ev] = (ls[ev] || []).filter(x => x !== fn); } }); },
    listen: o => { calls.push(['listen', o.lang]); return fail ? Promise.reject(new Error(fail)) : Promise.resolve({ lang: o.lang }); },
    stop: () => { calls.push(['stop']); return Promise.resolve(); } };
}
globalThis.Capacitor = { isNativePlatform: () => true, Plugins: { Speech: fakeNative() } };
const P = globalThis.Capacitor.Plugins.Speech;
check('in the store app, voice is available through the phone\'s own recogniser', L.canListen());
let text = '', ended = null;
L.listen({ lang: 'en-IN', onText: t => { text = t; }, onEnd: h => { ended = h; } }); await wait(10);
check('asks the phone to listen in the language given', P.calls[0]?.[0] === 'listen' && P.calls[0][1] === 'en-IN' && L.listening());
P.emit('partial', { text: 'do parathe' }); P.emit('final', { text: 'do parathe aur chai' }); P.emit('end');
check('words arrive as they are spoken, then the final sentence', text === 'do parathe aur chai' && ended === true && !L.listening());
{ let got = '', alts = []; L.listen({ onText: (t, f, a) => { if (f) { got = t; alts = a; } } }); await wait(5);
  P.emit('partial', { text: 'Yaar Mohammad Maine Do Parathe Khaya' }); P.emit('final', { text: 'Yaar Mohammad Maine Do Par Khaya' }); P.emit('end');
  check('when iOS cuts a word short in its final guess ("Par" for "Parathe"), the fuller one is kept', got === 'Yaar Mohammad Maine Do Parathe Khaya' && alts.length === 2, got); }
check('…but a genuinely longer final wins', L.fuller('do roti', 'do roti aur chai') === 'do roti aur chai');
// Two languages at once: Hindi (shown while speaking) and English (India). English won (iOS was surer of it): its words are used,
// not the longer Hindi partial; both versions are passed on.
{ const P2 = globalThis.Capacitor.Plugins.Speech; P2.listen = o => { P2.calls.push(['listen', o.lang, o.dual]); return Promise.resolve({ lang: 'hi-IN', langs: ['hi-IN', 'en-IN'] }); };
  let got = '', alts = []; L.listen({ lang: 'ur-PK', onText: (t, f, a) => { if (f) { got = t; alts = a; } } }); await wait(5);
  P2.emit('partial', { text: 'यार मुहम्मद मैंने आज वर्कआउट किया बहुत अच्छा' }); P2.emit('final', { text: 'yaar Muhammad maine aaj workout kiya', alts: ['yaar Muhammad maine aaj workout kiya', 'यार मुहम्मद मैंने आज वर्कआउट किया बहुत अच्छा'], lang: 'en-IN' }); P2.emit('end');
  check('two languages: the version iOS was surer of is used, both are kept', got === 'yaar Muhammad maine aaj workout kiya' && alts.length === 2, got);
  check('two languages: both are asked for (dual)', P2.calls.some(c => c[0] === 'listen' && c[1] === 'ur-PK' && c[2] === true)); }
// works again and again (the old one worked once)
for (let i = 0; i < 3; i++) { let got = ''; L.listen({ onText: t => { got = t; } }); await wait(5); P.emit('final', { text: 'roti ' + i }); P.emit('end'); check(`try ${i + 2}: still hears (the bug was "only the first time")`, got === 'roti ' + i && !L.listening()); }
// tapping again while listening stops it
{ let got = '', ended = false; L.listen({ onText: t => { got = t; }, onEnd: () => { ended = true; } }); await wait(5);
  P.emit('partial', { text: 'do roti aur' }); L.stopListening(); P.emit('final', { text: 'do roti aur daal' }); P.emit('end');
  check('tapping the mic while listening stops it, keeping the last words', ended && got === 'do roti aur daal' && !L.listening() && P.calls.some(c => c[0] === 'stop'), got); }
// a permission refusal is reported, and nothing is left stuck
globalThis.Capacitor.Plugins.Speech = fakeNative({ fail: 'not-allowed' }); let err = '';
L.listen({ onError: c => { err = c; } }); await wait(10);
check('if microphone or speech is not allowed, it says so and is not stuck', /not-allowed/.test(err) && !L.listening(), err);
console.log(fails ? `${fails} FAILED` : 'listen: all pass'); if (fails) process.exit(1);
