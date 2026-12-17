// Monthly awards rules (js/awards.js, brief §7). Synthetic members only. Run: TZ=Asia/Dubai node tests/awards.test.mjs
import assert from 'node:assert/strict';
import { phaseOf, eligibility, proposeAwards, act, awardKey, MAX_PLACES } from '../js/awards.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const at = s => new Date(s).getTime();
// LM2026-12 = the weeks whose Thursday is in December: Mon 30 Nov 2026 to Sun 3 Jan 2027 (closes 4 Jan 00:00 Dubai).
ok(phaseOf('LM2026-12', at('2026-11-20T12:00:00+04:00')) === 'published', 'before the month');
ok(phaseOf('LM2026-12', at('2026-12-15T12:00:00+04:00')) === 'open', 'during');
ok(phaseOf('LM2026-12', at('2027-01-03T23:59:00+04:00')) === 'open', 'last minute of the board month (3 Jan)');
ok(phaseOf('LM2026-12', at('2027-01-04T10:00:00+04:00')) === 'grace', 'grace for late syncs');
ok(phaseOf('LM2026-12', at('2027-01-05T00:01:00+04:00')) === 'review', 'review after 24 h');
ok(phaseOf('LM2026-12', at('2026-12-15T12:00:00+04:00'), { published: false }) === 'draft', 'unpublished rules: draft');
ok(phaseOf('M2027-02', at('2027-03-01T00:30:00+04:00')) === 'grace', 'calendar February (not a leap year) ends 1 March');
ok(phaseOf('nonsense') === 'invalid', 'bad id');

const good = { optedIn: true, joinedKey: '2026-11-01', activeWeeks: 4 };
ok(eligibility(good, 'LM2026-12').ok, 'eligible');
ok(!eligibility({ ...good, role: 'coach' }, 'LM2026-12').ok, 'coach not eligible');
ok(!eligibility({ ...good, optedIn: false }, 'LM2026-12').ok, 'private not eligible');
ok(!eligibility({ ...good, joinedKey: '2026-12-28' }, 'LM2026-12').ok, 'joined in the last 14 days');
ok(eligibility({ ...good, joinedKey: '2026-12-20' }, 'LM2026-12').ok, 'joined 15 days before the board month ended (4 Jan)');
ok(!eligibility({ ...good, activeWeeks: 1 }, 'LM2026-12').ok, 'one active week');
ok(!eligibility({ ...good, flagged: true }, 'LM2026-12').ok, 'flagged score waits');

const M = { a: good, b: good, c: good, d: good, e: { ...good, optedIn: false }, f: good };
let r = proposeAwards([{ client_id: 'a', score: 90 }, { client_id: 'e', score: 99 }, { client_id: 'b', score: 80 }, { client_id: 'c', score: 70 }, { client_id: 'd', score: 60 }], M, 'LM2026-12');
ok(r.slots.map(s => s.client_id).join() === 'a,b,c', 'top 3 eligible, private member skipped');
ok(r.skipped.length === 1 && r.skipped[0].client_id === 'e', 'skipped with reason');
ok(new Set(r.slots.map(s => s.client_id)).size === r.slots.length, 'one recipient per place');
r = proposeAwards([{ client_id: 'a', score: 90 }, { client_id: 'b', score: 80 }, { client_id: 'c', score: 80 }, { client_id: 'd', score: 70 }], M, 'LM2026-12');
ok(r.slots[0].state === 'proposed' && r.slots[1].state === 'tie' && r.slots[1].candidates.join() === 'b,c' && r.slots[2].state === 'waiting', 'tie for 2nd: coach decides; 3rd waits');
r = proposeAwards([{ client_id: 'a', score: 90 }], M, 'LM2026-12', { places: 9 });
ok(r.slots.length === 1, 'fewer members than places');
r = proposeAwards([{ client_id: 'a', score: 9 }, { client_id: 'b', score: 8 }, { client_id: 'c', score: 7 }, { client_id: 'd', score: 6 }, { client_id: 'f', score: 5 }], M, 'LM2026-12', { places: 9 });
ok(r.slots.length === MAX_PLACES, 'never more than 3 places');

// Published tie order (brief §7): exact score, then weeks active, then planned share. Only a true tie goes to QK.
r = proposeAwards([{ client_id: 'a', score: 91, exact: 91.4 }, { client_id: 'b', score: 91, exact: 90.6 }, { client_id: 'c', score: 80 }], M, 'LM2026-12');
ok(r.slots[0].client_id === 'a' && r.slots[1].client_id === 'b', 'rounded tie broken by the unrounded score');
r = proposeAwards([{ client_id: 'a', score: 91, weeks: 3 }, { client_id: 'b', score: 91, weeks: 4 }], M, 'LM2026-12');
ok(r.slots[0].client_id === 'b', 'then by weeks active');
r = proposeAwards([{ client_id: 'a', score: 91, weeks: 4, planShare: 0.8 }, { client_id: 'b', score: 91, weeks: 4, planShare: 0.9 }], M, 'LM2026-12');
ok(r.slots[0].client_id === 'b', 'then by share of planned sessions');
r = proposeAwards([{ client_id: 'a', score: 100 }, { client_id: 'b', score: 94 }, { client_id: 'c', score: 91 }, { client_id: 'd', score: 91 }], M, 'LM2026-12');
ok(r.slots[2].state === 'tie' && r.slots.length === 3, 'baseline [100,94,91,91]: third place is a documented tie, never two 3rds');
r = proposeAwards([{ client_id: 'a', score: 50 }, { client_id: 'b', score: 50 }, { client_id: 'c', score: 50 }, { client_id: 'd', score: 50 }], M, 'LM2026-12');
ok(r.slots[0].state === 'tie' && r.slots[0].candidates.length === 4 && r.slots.every(s => s.state !== 'proposed'), 'all tied: nothing proposed');
const aw = { state: 'review', place: 1, client_id: 'a', period: 'LM2026-12' };
ok(!act(aw, 'confirm', { role: 'client', phase: 'review' }).ok, 'clients cannot confirm');
ok(!act(aw, 'confirm', { role: 'coach', phase: 'grace' }).ok, 'not during grace');
ok(!act(aw, 'confirm', { role: 'coach', phase: 'open' }).ok, 'not before the month ends');
const c1 = act(aw, 'confirm', { role: 'coach', phase: 'review', now: 5, by: 'qk' });
ok(c1.ok && c1.award.state === 'confirmed' && c1.audit.from === 'review' && c1.audit.to === 'confirmed' && aw.state === 'review', 'confirm, audited, input untouched');
ok(!act({ ...aw, client_id: 'b' }, 'confirm', { role: 'coach', phase: 'review', others: [c1.award] }).ok, 'place 1 already taken');
ok(!act({ ...aw, place: 2 }, 'confirm', { role: 'coach', phase: 'review', others: [c1.award] }).ok, 'same member cannot take two places');
ok(!act(c1.award, 'confirm', { role: 'coach', phase: 'review' }).ok, 'confirming twice is refused');
const f = act(c1.award, 'fulfil', { role: 'coach' }); ok(f.ok && f.award.state === 'fulfilled', 'fulfil');
ok(!act(f.award, 'withdraw', { role: 'coach' }).ok, 'a given prize cannot be withdrawn from the app');
ok(act(c1.award, 'withdraw', { role: 'coach', note: 'score corrected' }).award.state === 'withdrawn', 'withdraw before giving');
ok(awardKey('qk', 'LM2026-12', 1) === awardKey('qk', 'LM2026-12', 1) && awardKey('qk', 'LM2026-12', 1) !== awardKey('qk', 'LM2026-12', 2), 'idempotency key');
console.log(`awards: all pass (${n})`);
