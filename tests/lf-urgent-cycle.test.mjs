/**
 * Launch fixes, Team A (26 Dec 2026): audit T14. An unrelated or milder answer released an earlier pregnancy warning, and
 * a new warning after a doctor's clearance did not hold. Synthetic records only. Run in Asia/Dubai and Asia/Karachi.
 * [J] When a warning may end is a clinician's decision and is not settled here: these checks hold the cautious side.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../js/cycle/model.js';
import * as PG from '../js/cycle/pregnancy.js';
import * as MU from '../js/maternal-urgent.js';
import { clearByDoctor } from '../js/exercise-safety.js';
import { activityGate } from '../js/activity-gate.js';
let n = 0, bad = 0; const t = (name, fn) => { try { fn(); n++; console.log('ok', name); } catch (e) { bad++; console.log('FAIL', name, '·', e.message.split('\n')[0]); } };
const at = '2026-12-20T08:00:00.000Z', now = Date.parse('2026-12-26T08:00:00Z'), add = (d, k) => new Date(Date.parse(d + 'T12:00:00Z') + k * 864e5).toISOString().slice(0, 10), D = '2026-12-20';
const setup = () => { const s = M.blankState('t'), S = { profile: { sex: 'female', age: 30 } }; M.giveConsent(s, at); for (const k of ['nausea', 'headache', 'swelling', 'afterBirthBleeding']) M.setCategory(s, k, true, { at }); PG.startPregnancy(s, { dueDate: '2027-06-01', today: D, at }); return { s, S, k: 0 }; };
const log = (x, k, v) => M.logDay(x.s, add(D, k), v, { today: add(D, k), at });
const pass = (x, k) => MU.fromCycle(x.S, { urgent: PG.urgentFindingOpen(x.s, add(D, k)), now: now + ++x.k });
const free = x => activityGate(x.S, { now }).exercise;
const clear = (x, sync = true) => { clearByDoctor(x.S, now + ++x.k, 'x'); if (sync) MU.syncMaternalUrgent(x.S, now + ++x.k); };

t('fluids "No", then a mild headache next day: still held', () => { const x = setup(); log(x, 0, { keepFluids: 'no' }); pass(x, 0); assert.equal(free(x), false); log(x, 1, { headache: 'mild' }); pass(x, 1); assert.equal(free(x), false); });
t('a severe headache, then a milder one: still held; "None" to the same question ends it', () => { const x = setup(); log(x, 0, { headache: 'severe' }); pass(x, 0); for (const v of ['moderate', 'mild']) { log(x, 1, { headache: v }); pass(x, 1); assert.equal(free(x), false, v); } log(x, 2, { headache: 'none' }); pass(x, 2); assert.equal(free(x), true); });
t('two warnings: correcting one leaves the other', () => { const x = setup(); log(x, 0, { keepFluids: 'no', headache: 'severe' }); pass(x, 0); log(x, 1, { keepFluids: 'yes' }); pass(x, 1); assert.equal(free(x), false); log(x, 2, { headache: 'none' }); pass(x, 2); assert.equal(free(x), true); });
t('no entry for days never ends it; the 42-day edge is per question', () => { const x = setup(); log(x, 0, { keepFluids: 'no' }); assert.ok(PG.urgentFindingOpen(x.s, add(D, 42))); assert.equal(PG.urgentFindingOpen(x.s, add(D, 43)), false); log(x, 40, { headache: 'severe' }); assert.ok(PG.urgentFindingOpen(x.s, add(D, 43))); });
for (const sync of [true, false]) t(`after a clearance (${sync ? 'after' : 'before'} the next start): the same entry stays cleared, a different new sign holds`, () => {
  const x = setup(); log(x, 0, { keepFluids: 'no' }); pass(x, 0); clear(x, sync); pass(x, 0); pass(x, 1); assert.equal(free(x), true, 'unchanged facts stay cleared');
  log(x, 1, { headache: 'severe' }); pass(x, 1); assert.equal(free(x), false); });
t('after a clearance: the same sign logged again on a new day holds again', () => { const x = setup(); log(x, 0, { headache: 'severe' }); pass(x, 0); clear(x); log(x, 3, { headache: 'severe' }); pass(x, 3); assert.equal(free(x), false); });
t('after a clearance: a milder or unrelated answer does not hold', () => { const x = setup(); log(x, 0, { headache: 'severe' }); pass(x, 0); clear(x); log(x, 1, { headache: 'mild', nausea: 'mild' }); pass(x, 1); assert.equal(free(x), true); });
t('her own correction of the entry ends it; logging it again holds again', () => { const x = setup(); log(x, 0, { swelling: 'severe' }); pass(x, 0); log(x, 0, { swelling: 'mild' }); pass(x, 0); assert.equal(free(x), true); log(x, 0, { swelling: 'severe' }); pass(x, 0); assert.equal(free(x), false); });
t('a birth, or ending postpartum mode, does not answer an open question', () => { const x = setup(); log(x, 0, { swelling: 'severe' }); PG.endPregnancy(x.s, { outcome: 'birth', date: add(D, 1), today: add(D, 1), at }); pass(x, 1); assert.equal(free(x), false); PG.finishPostpartum(x.s, { at }); assert.ok(PG.urgentFindingOpen(x.s, add(D, 2))); });
t('withdrawing her plan permission removes what Cycle passed on', () => { const x = setup(); log(x, 0, { headache: 'severe' }); pass(x, 0); MU.fromCycle(x.S, { urgent: false, now: now + 50 }); assert.equal(free(x), true); assert.equal(x.S.profile.maternalHelp.cycleSaid, false); });
t('a record cleared on an older build: an entry it cannot match is held, not assumed cleared', () => { const x = setup(); log(x, 0, { headache: 'severe' }); x.S.profile.maternalHelp = { open: false, src: {}, cycleSaid: true }; pass(x, 0); assert.equal(free(x), false); });
t('what is shared holds no sign, answer or day, and a restart changes nothing', () => { const x = setup(); log(x, 0, { keepFluids: 'no', headache: 'severe' }); pass(x, 0); assert.ok(!/fluid|headache|severe|2026-|swell|bleed/i.test(JSON.stringify(x.S.profile))); x.S = JSON.parse(JSON.stringify(x.S)); MU.syncMaternalUrgent(x.S, now + 99); assert.equal(free(x), false); assert.equal(pass(x, 0), false); });
t('Home card: two days of "Something feels wrong"; correcting the second leaves the first', () => { const S = { profile: { sex: 'female', gender: 'woman', age: 30, pregnant: true } }, go = (feel, k) => MU.fromCard(S, { feel, day: add(D, k), now: now + k }); go('wrong', 0); go('wrong', 1); go('usual', 1); assert.equal(activityGate(S, { now }).exercise, false); go('usual', 0); assert.equal(activityGate(S, { now }).exercise, true); });
t('js/app.js passes the marks through; the permission text names the warning signal', () => { const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), ui = readFileSync(new URL('../js/cycle/ui.js', import.meta.url), 'utf8'); assert.match(app, /maternalFromCycle\(S, \{ urgent: !x\.withdraw && x\.urgent, now/); assert.equal((ui.match(/An urgent warning sign you log there pauses exercise\./g) || []).length, 2); });
console.log(`lf-urgent-cycle: ${n} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
