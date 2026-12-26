// Journey 10 (master brief, 13 Dec 2026): two people, one phone. One person's history is never connected to another's account.
// Run: node tests/owner.test.mjs
import * as O from '../js/owner.js';
let pass = 0, fail = 0; const ok = (n, c) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}`); };
const A = { sessions: [{ at: 1, name: 'Bench' }], profile: { name: 'Sara' } };
// 26 Dec 2026 (launch audit E09, changed on purpose): entries from before this visit are no longer taken by the first
// account to sign in. She is asked, and her yes ({ mine: true }) links them. All the cases: tests/lf-privacy-guest.test.mjs.
ok('a first sign-in does not take old entries without asking', O.claim(A, 'uid-sara') === 'ask' && !A.ownerUid);
ok('first sign-in owns the phone\'s data once she says it is hers', O.claim(A, 'uid-sara', { mine: true }) === 'ok' && A.ownerUid === 'uid-sara');
ok('the same person signing back in is fine', O.claim(A, 'uid-sara') === 'ok');
ok('another account is refused while Sara\'s history is here', O.claim(A, 'uid-omar') === 'other' && A.ownerUid === 'uid-sara');
const wiped = { ownerUid: 'uid-sara', sessions: [], profile: { name: '' } };
ok('after "Delete all my data" the next person can connect', O.claim(wiped, 'uid-omar') === 'ok' && wiped.ownerUid === 'uid-omar');
ok('no account yet: nothing to check', O.check(A, null) === 'ok');
ok('the refusal says what to do, without naming anyone', /Sign in as that person|delete the data/.test(O.OTHER_TEXT) && !/Sara/.test(O.OTHER_TEXT));
// Complete brief (13 Dec 2026): a phone holding only an encrypted Cycle record (no name, food or sessions).
const onlyCycle = { ownerUid: 'uid-sara', sessions: [], profile: { name: '' } };
ok('only a Cycle record on the phone: another account is still refused', O.check(onlyCycle, 'uid-omar', { vault: true }) === 'other');
const { hasCycleRecord } = await import('../js/cycle/store.js');
const fakeLs = (o) => ({ get length() { return Object.keys(o).length; }, key: i => Object.keys(o)[i], getItem: k => o[k] ?? null });
ok('hasCycleRecord: Cycle never opened → no record', (await hasCycleRecord({ ls: fakeLs({}) })) === false);
ok('hasCycleRecord: an encrypted record → yes, without decrypting', (await hasCycleRecord({ ls: fakeLs({ shred_cycle_uid: 'u1' }), storage: { snapshot: async () => ({ gen: 1, text: 'ciphertext' }) } })) === true);
ok('hasCycleRecord: storage unreadable → fails closed (yes)', (await hasCycleRecord({ ls: fakeLs({ shred_cycle_uid: 'u1' }), storage: { snapshot: async () => { throw new Error('blocked'); } } })) === true);
const SU = await import('../js/cycle/setup-ui.js');
SU.holdPending({ contraception: 'none' }, 'dev-1');
ok('sign-up cycle answers are held in memory, not localStorage', !globalThis.localStorage);
ok('…another account cannot take them', SU.takePending('dev-2') === null && SU.takePending('dev-1') === null);
SU.holdPending({ contraception: 'none' }, 'dev-1');
ok('…the same account takes them once', SU.takePending('dev-1')?.contraception === 'none' && SU.takePending('dev-1') === null);
SU.holdPending({ contraception: 'none' }, null);
ok('…an unowned hold is never attached', SU.takePending('dev-1') === null);

console.log(fail ? `owner: ${fail} of ${pass + fail} FAILED` : `owner: all ${pass} pass`); process.exit(fail ? 1 : 0);
