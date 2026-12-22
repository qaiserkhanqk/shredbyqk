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

/* The older readiness sum (js/load.js) must not choke on a part-answered day: no NaN, no "all look good" */
{
  const { readiness, recommendToday, isFullCheck } = await import('../js/load.js');
  const part = buildCheckin({ values: { ...def, stress: 6 }, answered: { ...none, stress: true }, now: NOW }).entry;
  const full = (d, v = 2) => ({ at: NOW - d * DAY, sleepH: 7.5, sleepQ: v, fatigue: v, stress: v, soreness: v, detailed: true });
  ok('isFullCheck: all four answers or nothing', isFullCheck(full(0)) && !isFullCheck(part) && !isFullCheck(null) && !isFullCheck({ sleepQ: 2, fatigue: 2, stress: 2 }));
  const r = readiness(part, []);
  ok('readiness of a part-answered day is "no score", never NaN', r.score === null && r.basis === 'incomplete' && !Number.isNaN(r.score), r);
  const hist = Array.from({ length: 10 }, (_, i) => full(i + 1, 2 + (i % 3)));
  const withPart = readiness(full(0, 3), [...hist.slice(0, 5), { ...part, at: NOW - 3 * DAY - 1 }, ...hist.slice(5)]), without = readiness(full(0, 3), hist);
  ok('a part-answered day in the history does not move her baseline', withPart.score === without.score && Number.isFinite(withPart.score), [withPart.score, without.score]);
  const rec = recommendToday({ check: part, history: [], sessions: [], now: NOW });
  ok('today\'s advice on a part-answered day: marked incomplete, no score, no NaN', rec.incomplete === true && !/NaN|undefined/.test(JSON.stringify(rec)), rec);
  ok('…it never says everything looks good, and never "Train as planned"', !rec.reasons.some(x => /all look good/.test(x)) && rec.title !== 'Train as planned' && /Answer all four/.test(rec.reasons.join(' ')), rec);
  const sore = recommendToday({ check: { at: NOW, sleepH: null, soreness: 6, partial: true }, history: [], sessions: [], now: NOW });
  ok('an answer she did give still counts: very sore → advice to go lighter', sore.level === 'adjust' && /very sore/.test(sore.reasons.join(' ')), sore);
  const short = recommendToday({ check: { at: NOW, sleepH: 5, partial: true }, history: [], sessions: [], now: NOW });
  ok('hours of sleep alone: the short-sleep line shows, with no readiness score', /Only 5 h of sleep/.test(short.reasons.join(' ')) && !/Readiness is/.test(short.reasons.join(' ')), short.reasons);
  const fullRec = recommendToday({ check: full(0, 2), history: [], sessions: [], now: NOW });
  ok('a full check-in is unchanged: scored, complete, "Train as planned"', fullRec.incomplete === false && fullRec.title === 'Train as planned' && /all look good/.test(fullRec.reasons.join(' ')), fullRec);
}

/* A check-in by itself never changes today's weights (one-phone brief §5): it is offered, and applies on her tap */
{
  const { heldUntilAccepted, acceptedToday } = await import('../js/checkin-entry.js');
  const lighter = { level: 'easy', load: 0.95, setDelta: -1, note: 'lighter' }, tapped = { level: 'easy', load: 0.95, setDelta: 0, note: 'her own tap in the workout' };
  ok('a poor check-in, not accepted: nothing is applied, and the change is held as an offer', heldUntilAccepted({ fromCheck: lighter, accepted: false }).apply === null && heldUntilAccepted({ fromCheck: lighter, accepted: false }).offer === lighter);
  ok('accepted today: applied, no further offer', heldUntilAccepted({ fromCheck: lighter, accepted: true }).apply === lighter && heldUntilAccepted({ fromCheck: lighter, accepted: true }).offer === null);
  ok('her own "I am tired" tap inside the workout always applies (it is her choice already)', heldUntilAccepted({ explicit: tapped, fromCheck: lighter, accepted: false }).apply === tapped);
  ok('a good check-in: nothing to apply, nothing to offer', heldUntilAccepted({ fromCheck: null, accepted: false }).apply === null && heldUntilAccepted({ fromCheck: null, accepted: false }).offer === null);
  ok('acceptance is for today only', acceptedToday({ readyOffer: { day: '2026-12-22' } }, '2026-12-22') && !acceptedToday({ readyOffer: { day: '2026-12-21' } }, '2026-12-22') && !acceptedToday({}, '2026-12-22'));
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  ok('app: today\'s weights go through heldUntilAccepted', /heldUntilAccepted\(\{ explicit:/.test(app) && /id="readyEasier"|#readyEasier/.test(app));
  ok('app: answering again withdraws yesterday\'s or an earlier acceptance', /delete S\.readyOffer/.test(app));
  ok('app: Home\'s next step follows her check-in only after her tap (appliedLevel at all three readers)', (app.match(/appliedLevel\(/g) || []).length >= 4 && !/renderNext\(c \? rec\.level/.test(app) && /recommendToday\(\{ \.\.\.args, check: null \}\)/.test(app));
}

/* The screen */
{
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  ok('the check-in sliders show "–" until moved, not a default number', /scale7c\(/.test(app) && /data-unanswered/.test(app) && !/scale7\('rdS'/.test(app));
  ok('Save goes through buildCheckin, so an untouched slider cannot be stored', /buildCheckin\(\{ values:/.test(app) && !/sleepQ: \+\$\('#rdS'\)\.value, fatigue: \+\$\('#rdF'\)\.value/.test(app));
}
console.log(`checkin-entry: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
