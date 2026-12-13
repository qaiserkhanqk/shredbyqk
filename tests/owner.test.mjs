// Journey 10 (master brief, 13 Dec 2026): two people, one phone. One person's history is never connected to another's account.
// Run: node tests/owner.test.mjs
import * as O from '../js/owner.js';
let pass = 0, fail = 0; const ok = (n, c) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); };
const A = { sessions: [{ at: 1, name: 'Bench' }], profile: { name: 'Sara' } };
ok('first sign-in owns the phone\'s data', O.claim(A, 'uid-sara') === 'ok' && A.ownerUid === 'uid-sara');
ok('the same person signing back in is fine', O.claim(A, 'uid-sara') === 'ok');
ok('another account is refused while Sara\'s history is here', O.claim(A, 'uid-omar') === 'other' && A.ownerUid === 'uid-sara');
const wiped = { ownerUid: 'uid-sara', sessions: [], profile: { name: '' } };
ok('after "Delete all my data" the next person can connect', O.claim(wiped, 'uid-omar') === 'ok' && wiped.ownerUid === 'uid-omar');
ok('no account yet: nothing to check', O.check(A, null) === 'ok');
ok('the refusal says what to do, without naming anyone', /Sign in as that person|delete the data/.test(O.OTHER_TEXT) && !/Sara/.test(O.OTHER_TEXT));
console.log(fail ? `owner: ${fail} of ${pass + fail} FAILED` : `owner: all ${pass} pass`); process.exit(fail ? 1 : 0);
