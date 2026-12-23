// A TEST-ONLY stand-in for a clinician's signature (build 2, item 8; 23 Dec 2026).
// It exists to prove one thing: once a rule's record names a reviewer and a date, that rule's suggestions join the
// plan, and nothing else has to change. It is NOT a review. No clinician is named here and none is implied.
// This file must never be imported by anything under js/ (tests/bloods-signature.test.mjs checks that), and the real
// register `REVIEWED` in js/bloods-rules.js stays empty until a real, named clinician signs docs/clinical-review/bloods.md.
export const STUB_MARK = 'TEST STUB, NOT A CLINICIAN';
/** A made-up register for the given rule ids. Frozen, so it cannot be changed after it is made. */
export const stubRegister = (ids = []) => Object.freeze(Object.fromEntries(ids.map(id => [id, Object.freeze({ by: STUB_MARK, on: '2000-01-01', test: true })])));
