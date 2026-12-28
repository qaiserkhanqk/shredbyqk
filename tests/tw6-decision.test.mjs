// Six-month Twin brief, sections 1 and 4 (27 Dec 2026): one decision, "What's up to date?" and the safe preview.
// Synthetic data only. Run: TZ=Asia/Karachi node tests/tw6-decision.test.mjs, and again in Asia/Dubai.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as D from '../js/decision.js';
import { proposal, resolve } from '../js/twin-proposals.js';
import { freshRows, AREAS } from '../js/twin-fresh.js';
import { weekIf, bedWindow, walkWeek } from '../js/twin-whatif.js';
import * as TWC from '../js/twin-consent.js';
import { whyHTML } from '../js/twin-home.js';
let n = 0; const t = (name, f) => { try { f(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
const now = new Date(2026, 11, 25, 9).getTime(), day = '2026-12-25', H = 36e5, DAY = 864e5;

/* One decision */
const prop = (o = {}) => ({ id: 'p1', dept: 'training', kind: 'reduce', basis: 'observation', issue: 'tired', subject: 'u1', at: now, expiresAt: now + DAY, effective: { from: day, to: day }, fields: ['minutes'], reason: 'Short night', uncertainty: 'low', consent: 'granted', evidence: [{ what: 'sleep 5 h', source: 'measured' }], ...o });
t('one measured fact beside a model\'s words does not lift the suggestion', () => {
  const mixed = prop({ evidence: [{ what: 'sleep 5 h', source: 'measured' }, { what: 'the chat said so', source: 'model' }] });
  const r = proposal(mixed, { subject: 'u1', now }); assert.equal(r.proposal.basis, 'preference'); assert.equal(r.proposal.uncertainty, 'medium');
  assert.equal(proposal(prop(), { subject: 'u1', now }).proposal.basis, 'observation');
  for (const basis of ['hard-safety', 'clinician', 'coach', 'client-choice']) assert.equal(proposal({ ...mixed, basis }, { subject: 'u1', now }).proposal.basis, 'preference');
  const out = resolve([mixed], { subject: 'u1', now, restrictions: [{ basis: 'coach', why: 'Coach set it', blocks: ['*'] }] }); assert.equal(out.accepted.length, 0);
});

/* The preview */
const session = { id: 's1', planned: true, minutes: 45, fullMinutes: 45, exercises: 6, started: false, done: false }, items = [{ id: 'squat', sets: 3 }, { id: 'row', sets: 3 }];
const ctx = (o = {}) => ({ now, day, account: 'u1', planRev: '1', gate: { exercise: true }, session, items, locked: false, permission: { version: 1 }, ...o });
const fresh = () => ({ sessions: [{ at: now - DAY, workoutId: 'w1' }], longevity: { bloods: [{ id: 'alt', value: 20 }] }, lg: { fitLog: [1] }, plan: { days: [1, 3, 5] } });
t('looking at a shorter day, changing it and closing it leave every saved record exactly as it was', () => {
  const S = fresh(), was = JSON.stringify(S), hold = { pending: null };
  const a = D.timeProposal(S, 20, ctx({ hold })), b = D.timeProposal(S, 30, ctx({ hold, now: now + 5 })); assert.ok(a.ok && b.ok); assert.equal(JSON.stringify(S), was);
  assert.equal(D.invalidate(S, ctx({ hold })), null); assert.equal(D.applyTime(S, b.proposal, 'keep', ctx({ hold })).ok, true); assert.equal(hold.pending, null); assert.equal(JSON.stringify(S), was);
});
t('accept once; the second tap changes nothing; undo keeps logged sets', () => {
  const S = fresh(), hold = { pending: null }, p = D.timeProposal(S, 20, ctx({ hold })).proposal;
  assert.ok(D.applyTime(S, p, 'accept', ctx({ hold })).ok); const once = JSON.stringify(S);
  assert.equal(D.applyTime(S, p, 'accept', ctx({ hold })).already, true); assert.equal(JSON.stringify(S), once);
  const sets = JSON.stringify(S.sessions); assert.ok(D.undoTime(S, { now: now + H, day, session }).ok); assert.equal(JSON.stringify(S.sessions), sets);
});
t('the same ID with other content is refused, whichever part was changed', () => {
  for (const edit of [p => { p.to = { minutes: 60 }; }, p => { p.day = '2026-12-26'; }, p => { p.account = 'u2'; }, p => { p.expiresAt += DAY; }, p => { p.extra = 1; }]) for (const hold of [{ pending: null }, undefined]) {
    const S = fresh(), p = structuredClone(D.timeProposal(S, 20, ctx({ hold })).proposal); edit(p); D.state(S); const was = JSON.stringify(S);
    const r = D.applyTime(S, p, 'accept', ctx({ hold })); assert.equal(r.ok, false); assert.equal(r.reason, 'changed'); assert.equal(JSON.stringify(S), was);
  }
});
t('a later hold, another day, another account, a coach lock, a consent change or another change today all refuse it', () => {
  const cases = { restricted: { gate: { exercise: false, text: 'off' } }, expired: { now: now + 2 * DAY, day: '2026-12-27' }, account: { account: 'u2' }, 'coach-lock': { locked: true }, stale: { permission: { version: 2 } }, started: { session: { ...session, started: true } } };
  for (const [why, o] of Object.entries(cases)) { const S = fresh(), hold = { pending: null }, p = D.timeProposal(S, 20, ctx({ hold })).proposal, r = D.applyTime(S, p, 'accept', ctx({ hold, ...o })); assert.equal(r.reason, why); assert.equal(hold.pending, null); assert.equal(S.opps?.ex?.[day], undefined); }
  const S = fresh(), h1 = { pending: null }, h2 = { pending: null }, p1 = D.timeProposal(S, 20, ctx({ hold: h1 })).proposal, p2 = D.timeProposal(S, 30, ctx({ hold: h2, now: now + 9 })).proposal;
  assert.ok(D.applyTime(S, p1, 'accept', ctx({ hold: h1 })).ok); assert.equal(D.applyTime(S, p2, 'accept', ctx({ hold: h2 })).reason, 'stale'); // another window
});
t('the sheet keeps its preview apart and only saves on an accepted change', () => {
  const src = readFileSync(new URL('../js/decision-ui.js', import.meta.url), 'utf8'), open = src.slice(src.indexOf('export function openTimeToday'), src.indexOf('function draw('));
  assert.ok(!/persist/.test(open)); assert.match(src, /if \(r\.ok && r\.change\) X\.persist\(\)/); assert.equal((src.match(/, hold \}/g) || []).length, 3);
});

/* The week sum */
const week = [{ day: '2026-12-21', minutes: 45, status: 'planned' }, { day: '2026-12-23', minutes: 45, status: 'planned' }, { day: '2026-12-25', minutes: 45, status: 'planned' }];
t('three 45-minute sessions are 135; one at 20 makes 110, and it says which one', () => {
  const was = JSON.stringify(week), r = weekIf(week, { day, minutes: 20 }); assert.deepEqual([r.planned, r.after, r.delta], [135, 110, -25]); assert.deepEqual(r.changed, { day, from: 45, to: 20 }); assert.deepEqual(r.same, ['2026-12-21', '2026-12-23']); assert.equal(r.deferred, null); assert.equal(JSON.stringify(week), was);
  const d = weekIf(week, { day, defer: true }); assert.equal(d.after, 90); assert.equal(d.deferred, day);
});
t('finished sessions are apart and cannot be changed; an unknown length is not guessed', () => {
  const w = [{ ...week[0], status: 'completed' }, ...week.slice(1)], r = weekIf(w, { day, minutes: 20 }); assert.equal(r.planned, 90); assert.deepEqual(r.done, ['2026-12-21']);
  assert.equal(weekIf(w, { day: '2026-12-21', minutes: 20 }).reason, 'no-session'); assert.equal(weekIf([...week.slice(0, 2), { day, minutes: null, status: 'planned' }], { day, minutes: 20 }).reason, 'unknown-minutes');
  assert.equal(weekIf(week, { day, minutes: -1 }).reason, 'bad-minutes'); assert.equal(weekIf(week, { day, minutes: 1e9 }).reason, 'bad-minutes'); assert.equal(weekIf([...week, week[2]], { day, minutes: 20 }).reason, 'two-on-a-day'); assert.equal(weekIf(null, null).ok, false);
});
t('time in bed over midnight and walking minutes', () => { assert.equal(bedWindow('23:00', '06:30'), 450); assert.equal(bedWindow('00:30', '06:30'), 360); assert.equal(bedWindow('25:00', '06:30'), null); assert.equal(bedWindow('07:00', '07:00'), null); assert.equal(walkWeek(5, 20), 100); assert.equal(walkWeek(8, 20), null); });

/* What's up to date? */
const perm = cats => { const S = {}; TWC.grant(S, cats, now); return TWC.permission(S); };
const data = { readiness: [{ at: now - 3 * DAY, sleepQ: 3 }], sessions: [{ at: now - 30 * DAY }], moodLog: [{ at: now, mood: 4 }], food: { log: [{ at: now - DAY }] }, longevity: { bloods: [{ id: 'alt', value: 41 }] }, cycle: { on: true } };
t('only allowed areas, with the day each record was made, its source and one thing to add', () => {
  const rows = freshRows(data, { now, permission: perm(['checkin', 'training', 'mind']) }); assert.deepEqual(rows.map(r => r.id), ['checkin', 'training', 'mind']);
  assert.deepEqual([rows[0].day, rows[0].state, rows[0].add.label], ['2026-12-22', 'recent', 'Check in']); assert.deepEqual([rows[1].state, rows[1].add], ['old', null]); assert.deepEqual([rows[2].state, rows[2].add], ['today', null]);
  assert.ok(rows.every(r => r.source));
});
t('no permission, no rows; reading it again gives the same dates and writes nothing', () => {
  assert.deepEqual(freshRows(data, { now, permission: { version: 0, on: false, cats: {} } }), []); const was = JSON.stringify(data), p = perm(TWC.CATEGORIES.map(c => c.id));
  assert.deepEqual(freshRows(data, { now, permission: p }), freshRows(data, { now, permission: p })); assert.equal(JSON.stringify(data), was);
  assert.equal(freshRows(data, { now: now + 2 * DAY, permission: p }).find(r => r.id === 'mind').day, day);
});
t('private areas can never be listed, even with a forged permission', () => { assert.ok(!AREAS.some(a => TWC.NEVER_JOINED.includes(a.id))); const all = Object.fromEntries([...TWC.NEVER_JOINED, 'checkin'].map(k => [k, true])); assert.deepEqual(freshRows(data, { now, permission: { on: true, cats: all } }).map(r => r.id), ['checkin']); });
t('the sheet: dates and buttons, no percentage or total; a future record is not used', () => {
  const w = { restricted: false, next: { label: 'x' }, reason: 'y', limits: [], departments: [], tasks: [], changes: [] }, h = whyHTML(w, { now, fresh: freshRows(data, { now, permission: perm(['checkin', 'training']) }) });
  assert.match(h, /What's up to date\?/); assert.match(h, /22 Dec 2026/); assert.match(h, /Out of date/); assert.match(h, /data-tw="add:checkin"/); assert.ok(!/%|\d+ of \d+|complete/i.test(h)); assert.ok(!/What's up to date/.test(whyHTML(w, { now })));
  assert.equal(freshRows({ sessions: [{ at: now + 5 * DAY }] }, { now, permission: perm(['training']) })[0].state, 'none');
});
console.log(`tw6-decision: all ${n} pass`);
