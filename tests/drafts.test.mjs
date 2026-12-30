// Draft-keeping for typed text (reliability, 22 Dec 2026: docs/roadmap/reliability.md). Rules of js/drafts.js.
// Run: node tests/drafts.test.mjs
import { keep, offer, drop, FIELDS } from '../js/drafts.js';
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)?.slice(0, 300)}`}`); };
const mem = new Map(); let full = false;
const ls = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { if (full) throw new Error('QuotaExceededError'); mem.set(k, String(v)); }, removeItem: k => mem.delete(k) };
const T0 = Date.UTC(2026, 11, 22, 8), note = 'Left shoulder felt tight on bench, "pinchy" at the bottom';

ok('typed text is kept on the phone', keep('doneNote', note, { ls, owner: 'u1', now: T0 }) && mem.has('shred_drafts_v1'));
ok('…and offered back for the same box and account', offer('doneNote', { ls, owner: 'u1', now: T0 + 60e3 }) === note);
ok('…not for another box', offer('chatText', { ls, owner: 'u1', now: T0 }) === null);
ok('…never to another account', offer('doneNote', { ls, owner: 'u2', now: T0 }) === null && offer('doneNote', { ls, owner: null, now: T0 }) === null);
ok('…and it is still there for its owner afterwards', offer('doneNote', { ls, owner: 'u1', now: T0 }) === note);
ok('a box that is not listed is never kept', keep('wipeConfirm', 'DELETE', { ls, owner: 'u1', now: T0 }) === false && !mem.get('shred_drafts_v1').includes('DELETE'));
ok('a note that was saved in the app is recognised and not offered again', offer('doneNote', { ls, owner: 'u1', now: T0, saved: JSON.stringify({ workoutNotes: [{ at: 1, text: note }] }) }) === null && offer('doneNote', { ls, owner: 'u1', now: T0 }) === null);
keep('chatText', 'Salaam coach, my knee', { ls, owner: 'u1', now: T0 });
ok('a draft older than seven days is dropped', offer('chatText', { ls, owner: 'u1', now: T0 + 8 * 864e5 }) === null && offer('chatText', { ls, owner: 'u1', now: T0 }) === null);
keep('chatText', 'hello', { ls, owner: 'u1', now: T0 }); keep('chatText', '   ', { ls, owner: 'u1', now: T0 });
ok('emptying the box drops its draft, and the store is removed when nothing is left', offer('chatText', { ls, owner: 'u1', now: T0 }) === null && !mem.has('shred_drafts_v1'));
keep('talkText', 'private words', { ls, owner: 'u1', now: T0 }); keep('chatText', 'mine', { ls, owner: 'u2', now: T0 });
ok('when another account types, the first account\'s drafts are not kept alongside', !mem.get('shred_drafts_v1').includes('private words') && offer('chatText', { ls, owner: 'u2', now: T0 }) === 'mine');
drop('chatText', { ls }); ok('drop() removes one draft', offer('chatText', { ls, owner: 'u2', now: T0 }) === null);
full = true; ok('a phone that refuses to save does not throw', keep('chatText', 'x'.repeat(10), { ls, owner: 'u2', now: T0 }) === false); full = false;
keep('chatText', 'y'.repeat(9000), { ls, owner: 'u2', now: T0 }); ok('very long text is capped', offer('chatText', { ls, owner: 'u2', now: T0 }).length === 4000);
mem.set('shred_drafts_v1', '{broken'); ok('an unreadable draft store is ignored', offer('chatText', { ls, owner: 'u2', now: T0 }) === null && keep('chatText', 'again', { ls, owner: 'u2', now: T0 }) === true);
ok('the list of boxes names only free-text boxes', Object.keys(FIELDS).length >= 6 && !('wipeConfirm' in FIELDS));
// Double taps (js/reliability.js sameTap): the second tap of a double tap is the same press.
const { sameTap, tapDone } = await import('../js/reliability.js');
ok('a first tap counts', sameTap('t1', 700, 1000) === false);
ok('a second tap 200 ms later is the same press', sameTap('t1', 700, 1200) === true);
ok('a tap a second after that is a new press', sameTap('t1', 700, 2300) === false);
ok('another button is not affected', sameTap('t2', 700, 2350) === false);
// 29 Dec 2026: the finger's time counts, not the time the app got to it (a slow phone logged one double tap twice).
sameTap('t3', 700, 5000); tapDone('t3', 6500);
ok('two taps 100 ms apart are one press, even when the first took 1.5 s to save', sameTap('t3', 700, 5100) === true);
sameTap('t4', 700, 5000); tapDone('t4', 5080);
ok('two taps 900 ms apart are two presses', sameTap('t4', 700, 5900) === false);
sameTap('t5', 700, 5000); tapDone('t5', 6500);
ok('a tap while the screen was still busy with the first is the same press', sameTap('t5', 700, 6000) === true);
ok('…and a tap after it finished is a new one', sameTap('t5', 700, 7200) === false);
console.log(`\ndrafts: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
