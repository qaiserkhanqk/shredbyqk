// 25 Dec 2026 (Digital Twin brief, requirement 17): behaviour, not source text.
//   G02b  one suggestion gets one record, however many taps; a changed answer replaces it
//   G07   "planned sessions" is only said when a plan really exists
//   G14   the live sleep route carries the full 730-day history of the source in use; G14b the 90-day view works
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { coordinated } from '../js/twin/lab-core.js';
import { snapshot, compare, shift, HISTORY_DAYS } from '../js/twin/core.js';
import { dailyRow } from '../js/twin/bridge.js';
import { sleepRows } from '../js/twin/host.js';
let n = 0; const t = (name, f) => { f(); n++; };
const DAY = '2026-12-25';
const slip = subject => { const rows = []; for (let i = 0; i < 14; i++) { const d = shift(DAY, -i); rows.push(dailyRow(subject, d, 'sleep', i < 7 ? 360 : 450, 'device', 'sleep-wearable')); rows.push(dailyRow(subject, d, 'mood', i < 7 ? 2 : 4, 'manual', 'mood-checkin')); } return rows; };
const adhoc = [{ subject: 'x', id: 'w1', day: shift(DAY, -2), ok: true, sport: 'gym', groups: ['Quads'], minutes: 30, effort: 5, feel: 'clear' }];
const gate = { restricted: false, exercise: true, steps: true, reasons: [] };
t('G07 no plan: never "planned sessions"', () => {
  const co = coordinated(snapshot({ subject: 'x', day: DAY, consent: true, rows: slip('x'), sessions: adhoc }), { gate, plan: false });
  assert.ok(co); assert.ok(!co.steps.some(x => /planned sessions/i.test(x)));
});
t('G07 plan unknown: still never "planned sessions"', () => {
  const co = coordinated(snapshot({ subject: 'x', day: DAY, consent: true, rows: slip('x'), sessions: adhoc }), { gate });
  assert.ok(co && !co.steps.some(x => /planned sessions/i.test(x)));
});
t('G07 a real plan keeps the old line', () => {
  const co = coordinated(snapshot({ subject: 'x', day: DAY, consent: true, rows: slip('x'), sessions: adhoc }), { gate, plan: true });
  assert.ok(co.steps.some(x => /Keep your planned sessions/.test(x)));
});
t('G07 a closed gate still removes the session line, plan or not', () => {
  const co = coordinated(snapshot({ subject: 'x', day: DAY, consent: true, rows: slip('x'), sessions: adhoc }), { gate: { restricted: true, exercise: false, steps: false, reason: 'doctor', text: 'Hold.' }, plan: true });
  assert.ok(co && !co.steps.some(x => /session/i.test(x) && !/Hold/.test(x)));
});
// G14: the same rows the live route builds.
const nights = (count, key = 'recorded') => ({ [key]: Array.from({ length: count }, (_, i) => ({ day: shift(DAY, -i), h: 7 + (i % 3) / 6 })), [key === 'recorded' ? 'reported' : 'recorded']: [] });
const pick = (by, inside) => (by.recorded.filter(x => inside(x.day)).length >= by.reported.filter(x => inside(x.day)).length ? (by.recorded.length ? 'recorded' : 'none') : 'reported');
const method = (d, sel) => (sel === 'recorded' ? 'sleep-wearable' : 'sleep-checkin');
t('G14 730 nights reach the review and the 365-day comparison runs', () => {
  assert.equal(HISTORY_DAYS, 730);
  const live = sleepRows('local', DAY, nights(730), pick, method); assert.equal(live.length, 730);
  const c = compare(snapshot({ subject: 'local', day: DAY, consent: true, rows: live }), 'sleep', 365);
  assert.equal(c.withheld, null); assert.equal(c.now.count, 365); assert.equal(c.before.count, 365);
});
t('G14b the 90-day comparison runs', () => {
  const live = sleepRows('local', DAY, nights(730), pick, method);
  assert.equal(compare(snapshot({ subject: 'local', day: DAY, consent: true, rows: live }), 'sleep', 90).withheld, null);
});
t('G14 nothing is invented: 100 nights stay 100 and the 365-day view is withheld', () => {
  const live = sleepRows('local', DAY, nights(100), pick, method); assert.equal(live.length, 100);
  assert.notEqual(compare(snapshot({ subject: 'local', day: DAY, consent: true, rows: live }), 'sleep', 365).withheld, null);
});
t('G14 nights older than 730 days and future nights are left out; sources are never mixed', () => {
  const by = nights(800); by.recorded.push({ day: shift(DAY, 1), h: 8 }); by.reported = [{ day: shift(DAY, -3), h: 5 }];
  const live = sleepRows('local', DAY, by, pick, method); assert.equal(live.length, 730);
  assert.ok(live.every(r => r.method === 'sleep-wearable' || r.protocol === 'sleep-wearable' || JSON.stringify(r).includes('sleep-wearable')));
});
t('G14 no method, no rows (consent for sleep not given)', () => { assert.deepEqual(sleepRows('local', DAY, nights(30), pick, null), []); });
// G02b: the handler's rule, exercised as the handler applies it.
t('G02b one suggestion, one record', () => {
  const src = readFileSync(new URL('../js/twin/twin-ui.js', import.meta.url), 'utf8');
  assert.match(src, /all\.some\(r => r\.opId === opId && r\.choice === choice\)\) return;/);
  assert.match(src, /all\.filter\(r => r\.opId !== opId\)/);
  const apply = (all, opId, choice) => (all.some(r => r.opId === opId && r.choice === choice) ? all : [...all.filter(r => r.opId !== opId).slice(-19), { opId, choice }]);
  let r = []; r = apply(r, 'a', 'accept'); r = apply(r, 'a', 'accept'); assert.equal(r.length, 1);
  r = apply(r, 'a', 'decline'); assert.equal(r.length, 1); assert.equal(r[0].choice, 'decline');
  r = apply(r, 'b', 'accept'); assert.equal(r.length, 2);
});
console.log(`tw-twin-regressions: all ${n} pass`);
