// 26 Dec 2026 (Mind and Digital Twin brief, item 1): the Twin's line for Mind never gives an all-clear while support is
// due. Synthetic data only. Run: TZ=Asia/Dubai node tests/mind-twin-support.test.mjs
import assert from 'node:assert/strict';
import { contributions } from '../js/twin-adapters.js';
import { collect } from '../js/twin-coord.js';
import { logMood, careDue } from '../js/mood.js';
import { UR } from '../js/ur-cards-dict.js';
let n = 0; const t = (name, f) => { f(); n++; console.log('ok  ', name); };
const DAY = 864e5, now = new Date(2026, 11, 25, 9).getTime(), member = 'u1';
const session = { id: 's1', planned: true, minutes: 45, fullMinutes: 45, started: false, done: false };
const mind = { version: 1, on: true, cats: { mind: true } }, none = { version: 0, on: false, cats: {} };
const days = score => { let log = []; for (let d = 4; d >= 0; d--) log = logMood(log, { mood: score }, now - d * DAY); return log; };
const run = (score, permission = mind) => { const log = days(score), e = log.at(-1); return { log, r: collect(contributions({ now, member, session, checkin: null, mood: { score: e.mood, at: e.at } }), { subject: member, now, permission }) }; };

t('five low days: care is due, and the Twin says only that a check-in was recorded', () => {
  const { log, r } = run(2); assert.ok(careDue({ moodLog: log }, now));
  assert.equal(r.byDept.mind.line, 'Mood check-in recorded.');
  assert.doesNotMatch(JSON.stringify(r.byDept.mind), /no action|all clear|fine/i);
});
t('the line is the same whatever the rating, so it gives nothing away', () => {
  const lines = [1, 2, 3, 4, 5].map(s => run(s).r.byDept.mind.line); assert.equal(new Set(lines).size, 1);
});
t('no support flag, note or rating words reach the coordinator', () => {
  const c = contributions({ now, member, session, mood: { score: 2, at: now } }).find(x => x.dept === 'mind');
  assert.deepEqual(Object.keys(c).sort(), ['at', 'dept', 'id', 'kind', 'label', 'purposes', 'quality', 'rev', 'subject', 'value'].sort());
});
t('declined sharing: the Twin uses nothing, and care on this phone is still due', () => {
  const { log, r } = run(2, none); assert.equal(r.byDept.mind.withheld, true); assert.equal(r.byDept.mind.facts.length, 0); assert.ok(careDue({ moodLog: log }, now));
});
t('no mood today is still "No recent information."', () => {
  assert.equal(collect(contributions({ now, member, session, mood: null }), { subject: member, now, permission: mind }).byDept.mind.line, 'No recent information.');
});
t('the new line has Urdu', () => assert.ok(UR['Mood check-in recorded.']));
console.log(`mind-twin-support: ${n} passed, 0 failed`);
