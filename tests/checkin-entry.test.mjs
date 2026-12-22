// The morning check-in never saves an untouched slider as an answer (QK one-phone brief §2, 22 Dec 2026).
// Run: TZ=Asia/Dubai node tests/checkin-entry.test.mjs
import { buildCheckin, answeredFrom, KEYS } from '../js/checkin-entry.js';
import { recoveryHealth, localDate } from '../js/lg-core.js';
import { recoveryScore } from '../js/scores.js';
import * as BT from '../js/brain-today.js';
import { readFileSync } from 'node:fs';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; if (!c) console.log(`FAIL ${n}${d !== '' ? '  — ' + JSON.stringify(d).slice(0, 400) : ''}`); };
const NOW = new Date('2026-12-22T08:00:00').getTime(), DAY = 864e5, def = { sleepQ: 3, fatigue: 3, stress: 3, soreness: 3 };
const none = { sleepQ: false, fatigue: false, stress: false, soreness: false }, all = { sleepQ: true, fatigue: true, stress: true, soreness: true };

{ const r = buildCheckin({ values: def, answered: none, now: NOW });
  ok('Save with nothing touched saves nothing (was: 3, 3, 3, 3 as a full answer)', r.entry === null && r.full === false && /Nothing to save yet/.test(r.message)); }
{ const r = buildCheckin({ values: { ...def, stress: 6 }, answered: { ...none, stress: true }, now: NOW });
  ok('one slider moved: only that answer is saved', r.entry.stress === 6 && !('sleepQ' in r.entry) && !('fatigue' in r.entry) && !('soreness' in r.entry), r.entry);
  ok('…it is marked part-answered, never a full check-in', r.entry.partial === true && r.entry.detailed === undefined && r.full === false);
  ok('…and the message says which are not answered', /Saved 1 of 4 answers/.test(r.message) && /sleep quality, tiredness, muscle soreness/.test(r.message)); }
{ const r = buildCheckin({ values: { sleepQ: 3, fatigue: 3, stress: 3, soreness: 3 }, answered: all, now: NOW });
  ok('all four moved (even to 3): a full check-in', r.full && r.entry.detailed === true && KEYS.every(k => r.entry[k] === 3) && !r.entry.partial); }
{ const r = buildCheckin({ values: def, answered: none, sleepH: 7.5, now: NOW });
  ok('hours of sleep alone are kept, with no made-up answers', r.entry.sleepH === 7.5 && KEYS.every(k => !(k in r.entry)) && r.entry.partial === true); }
ok('a saved answer from earlier today counts as answered; the display default does not', JSON.stringify(answeredFrom({ sleepQ: 2, stress: 5 })) === JSON.stringify({ sleepQ: true, fatigue: false, stress: true, soreness: false }) && Object.values(answeredFrom(null)).every(v => v === false));
ok('an out-of-range or non-number value is never saved', buildCheckin({ values: { ...def, stress: 9, fatigue: NaN }, answered: all, now: NOW }).missing.join() === 'fatigue,stress');

/* Downstream: a part-answered day is not a full day, not a zero, and changes nothing it has no answer for */
{
  const part = d => buildCheckin({ values: { ...def, stress: 2 }, answered: { ...none, stress: true }, now: NOW - d * DAY }).entry;
  const full = d => buildCheckin({ values: { sleepQ: 2, fatigue: 2, stress: 2, soreness: 2 }, answered: all, now: NOW - d * DAY }).entry;
  const today = localDate(NOW, 'Asia/Dubai');
  const three = recoveryHealth([part(0), part(1), part(2)], { today, tz: 'Asia/Dubai' });
  ok('three part-answered days do not make a weekly Recovery number', three.status !== 'ready' && three.value == null && three.coverage.have === 0, three);
  const mix = recoveryHealth([full(0), full(1), full(2), part(3)], { today, tz: 'Asia/Dubai' }), only = recoveryHealth([full(0), full(1), full(2)], { today, tz: 'Asia/Dubai' });
  ok('a part-answered day neither lowers nor raises the number from the full days', mix.status === 'ready' && mix.value === only.value, [mix.value, only.value]);
  const S = { profile: { tz: 'Asia/Dubai', sex: 'female', age: 35 }, readiness: [part(0), part(1), part(2)], sessions: [], loads: [], moodLog: [] };
  const sc = recoveryScore(S, NOW);
  ok('Home shows "0 of 3 full check-ins", grey, not a low score', sc.score === null && sc.band.id === 'none' && /0 of 3 full check-ins/.test(sc.why), sc);
  const d = BT.decideToday(S, { now: NOW });
  ok('today\'s plan reads only the answered question; nothing is assumed for the other three', !('soreness' in d.signals) && !('fatigue' in d.signals) && !d.signals.wellness, Object.keys(d.signals));
}

/* The screen */
{
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  ok('the check-in sliders show "–" until moved, not a default number', /scale7c\(/.test(app) && /data-unanswered/.test(app) && !/scale7\('rdS'/.test(app));
  ok('Save goes through buildCheckin, so an untouched slider cannot be stored', /buildCheckin\(\{ values:/.test(app) && !/sleepQ: \+\$\('#rdS'\)\.value, fatigue: \+\$\('#rdF'\)\.value/.test(app));
}
console.log(`checkin-entry: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
