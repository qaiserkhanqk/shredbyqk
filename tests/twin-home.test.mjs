// 25 Dec 2026 (Digital Twin brief, section 06): the "Why today?" sheet as text. It draws the decision and nothing else.
import assert from 'node:assert/strict';
import * as D from '../js/decision.js';
import { whyHTML, ROUTES } from '../js/twin-home.js';
import { activityGate } from '../js/activity-gate.js';
import { setUrgent } from '../js/exercise-safety.js';
import { contributions } from '../js/twin-adapters.js';
let n = 0; const t = (name, f) => { f(); n++; };
const now = new Date(2026, 11, 25, 9).getTime(), day = '2026-12-25';
const session = { id: 's1', planned: true, minutes: 45, fullMinutes: 45, exercises: 6, started: false, done: false };
const mk = (S, o = {}, perm = { version: 0, on: false, cats: {} }) => { const g = activityGate(S, { now }); return D.decide(S, { now, day, member: 'u1', planRev: '1', gate: g, session, step: { act: 'start', label: 'Upper body, about 45 min.', why: 'It is on your plan for today.' }, checkin: null, permission: perm,
  contributions: contributions({ now, member: 'u1', session, checkin: null, exerciseOff: !g.exercise, ...o }), ...o.facts }); };
const html = (d, o = {}) => { const w = D.forWhy(d); w.tasks = w.tasks.map(x => ({ ...x, op: d.tasks.find(y => y.id === x.id)?.op })); return whyHTML(w, { now, ...o }); };
t('an ordinary day: the next step, the reason, the plan by department and the quick actions', () => {
  const h = html(mk({})); assert.match(h, /Upper body, about 45 min\./); assert.match(h, /It is on your plan for today\./); assert.match(h, /Today's plan/); assert.match(h, /data-tw="time"/); assert.match(h, /data-tw="done"/);
  assert.match(h, /Training<\/b> · <span class="muted">To do/); assert.match(h, /Check-in<\/b> · <span class="muted">Waiting for you/);
});
t('what is not known is said', () => { assert.match(html(mk({})), /What is not known: No check-in today/); });
t('training off: the restriction leads, Help now is offered, no held task has an Open button, no quick "less time"', () => {
  const S = {}; setUrgent(S, 'bp', { now }); const h = html(mk(S));
  assert.match(h, /Training is off today/); assert.match(h, /data-tw="help"/); assert.ok(!/data-tw="time"/.test(h)); assert.match(h, /Held back today/); assert.ok(!/data-tw="do:/.test(h));
  assert.ok(!/pressure|blood|195|bp\b/i.test(h));
});
t('no score, no percentage, no risk colour, no body-part claim', () => { const h = html(mk({}, { sleep: { hours: 6, source: 'recorded' }, meals: 2 }, { version: 1, on: true, cats: { sleep: true, food: true } })); assert.ok(!/\bscore\b|%|risk|organ|hormone/i.test(h)); assert.match(h, /Last night: 6 hours/); });
t('a department with nothing recent says so; a withheld one says it is not used', () => {
  const on = html(mk({}, { sleep: null }, { version: 1, on: true, cats: { sleep: true } })); assert.match(on, /No sleep recorded for last night/);
  const off = html(mk({}, { sleep: { hours: 6, source: 'recorded' } })); assert.match(off, /Not used: you have not allowed this/); assert.ok(!/Last night: 6/.test(off));
});
t('the consent editor lists only the allowed categories and says what stays private', () => {
  const h = html(mk({}), { editing: true }); assert.match(h, /data-tw-cat="sleep"/); for (const x of ['cycle', 'bloods', 'longevity', 'genes', 'skin']) assert.ok(!h.includes(`data-tw-cat="${x}"`));
  assert.match(h, /never used here/); assert.match(h, /Safety advice does not depend on this choice/);
});
t('member text is escaped', () => { const d = mk({}, { also: [{ kind: 'run', title: '<img src=x onerror=1>', done: false }] }); const h = html(d); assert.ok(!h.includes('<img')); assert.match(h, /&lt;img/); });
t('every route names an action the decision knows', () => { for (const r of Object.values(ROUTES)) assert.ok(Object.prototype.hasOwnProperty.call(D.ACTIONS, r.action), r.action); });
t('no decision: a plain line, never a guess', () => { assert.match(whyHTML(null), /could not be read/); });
console.log(`twin-home: all ${n} pass`);
