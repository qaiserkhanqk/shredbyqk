// Sleep insight: the week's one takeaway, sleep owed against her own usual, the short-night offer (js/sleep-insight.js).
// 23 Dec 2026. Synthetic data only. Run: NODE_PATH=... TZ=Asia/Dubai node tests/sleep-insight.test.mjs
import fs from 'fs';
import * as I from '../js/sleep-insight.js';
import * as C from '../js/sleep-core.js';
import * as DIN from '../js/daily-inputs.js';
import { recoveryScore } from '../js/scores.js';
let pass = 0, fail = 0; const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || d === undefined ? '' : '  — ' + JSON.stringify(d).slice(0, 500)}`); };
const NOW = new Date(2026, 11, 22, 10, 0).getTime(), today = DIN.localDay(NOW), day = n => DIN.addDay(today, -n);
const src = f => fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
/** A person whose typed nights are `hours(n)` for the night waking n days ago (n = 0 is last night). */
function person(hours, { times = null, days = 40 } = {}) {
  const S = { sleepLog: { nights: {} } };
  for (let n = 0; n < days; n++) { const h = hours(n); if (h == null) continue; const t = times?.(n); S.sleepLog.nights[day(n)] = { sleepH: h, at: NOW - n * 864e5, ...(t ? { bed: t[0], wake: t[1] } : {}) }; }
  return S;
}
const week = S => C.weekSummary(S, { now: NOW });

/* ---------- sleep owed, against her own usual ---------- */
{ const S = person(n => (n < 7 ? 6 : 7.5)), w = week(S), o = I.owed(w.rows, w.usual);
  ok('her usual comes from her own earlier nights, not from 8 hours', w.usual.status === 'ready' && w.usual.h === 7.5);
  ok('seven nights 1.5 h under her usual: 10.5 h owed', o.status === 'ready' && o.owedH === 10.5 && o.nights === 7, o);
  ok('the takeaway says so in one sentence, against HER usual', I.takeaway(w).id === 'owed' && I.takeaway(w).line === 'You are about 10 h 30 min short of your own usual this week. An earlier night or two brings it back.', I.takeaway(w));
  ok('the list line names the hours and the nights', I.owedLine(w.rows, w.usual) === 'Sleep owed against your own usual: about 10 h 30 min, from 7 nights.'); }
{ const S = person(() => 6), w = week(S), o = I.owed(w.rows, w.usual);
  ok('a short sleeper who slept her usual 6 h owes nothing: no fixed 8-hour target', o.owedH === 0 && I.owedLine(w.rows, w.usual) === null && I.takeaway(w).id !== 'owed', I.takeaway(w)); }
{ const S = person(n => (n < 7 ? (n % 2 ? 9 : 6) : 7.5)), w = week(S), o = I.owed(w.rows, w.usual);
  ok('long nights do not cancel short ones here', o.owedH === 6 && o.nights === 4, o); }
{ const S = person(n => (n < 7 ? 7.3 : 7.5)), w = week(S);
  ok('within 20 minutes of her usual is not counted as owed', I.owed(w.rows, w.usual).owedH === 0); }
{ const S = person(n => (n < 7 ? 7.2 : 7.5)), w = week(S);
  ok('under an hour owed in the week is not mentioned', I.owed(w.rows, w.usual).owedH === 0 || I.owedLine(w.rows, w.usual) === null); }
{ const S = person(n => (n < 7 ? 6 : null)), w = week(S);
  ok('no earlier nights: still learning her usual, nothing owed is claimed', I.owed(w.rows, w.usual).status === 'learning' && I.owedLine(w.rows, w.usual) === null && I.takeaway(w).id === 'learning'); }
{ const S = person(n => (n === 1 || n === 3 ? 5 : n < 7 ? null : 7.5)), w = week(S);
  ok('a night with no record adds nothing; under 4 nights says how many more', I.owed(w.rows, w.usual).status === 'few' && I.takeaway(w).id === 'few' && /2 more nights/.test(I.takeaway(w).line), I.takeaway(w)); }
ok('nothing at all: no takeaway', I.takeaway(week({})) === null && I.takeaway(null) === null);

/* ---------- regularity in the takeaway ---------- */
{ const beds = ['22:00', '01:30', '23:00', '02:00', '21:30', '00:45', '23:15'];
  const S = person(() => 7.5, { times: n => (n < 7 ? [beds[n], '07:00'] : ['23:00', '06:30']) }), w = week(S);
  ok('an uneven bed time is the takeaway when nothing is owed', w.reg.status === 'ready' && /Uneven|Very uneven/.test(w.reg.label) && I.takeaway(w).id === 'uneven', [w.reg.label, I.takeaway(w)]); }
{ const S = person(() => 7.5, { times: () => ['23:00', '06:30'] }), w = week(S);
  ok('a steady week close to her usual says so', I.takeaway(w).id === 'steady' && I.takeaway(w).line === 'A steady week, close to your own usual.'); }
{ const S = person(() => 7.5), w = week(S);
  ok('no times typed: still one plain line', I.takeaway(w).id === 'usual'); }
ok('every takeaway is one sentence or two, under 20 words each', [person(n => (n < 7 ? 6 : 7.5)), person(() => 7.5), person(n => (n < 7 ? 6 : null))].every(S => I.takeaway(week(S)).line.split(/(?<=\.)\s+/).every(s => s.split(/\s+/).length <= 20)));

/* ---------- one short night: an offer, never a change ---------- */
{ const S = person(n => (n === 0 ? 5.5 : 7.5)), n = I.shortNight(S, { now: NOW });
  ok('2 hours under her usual is short for her', n.short && n.line === 'Last night was short for you: 5 h 30 min, against your usual 7 h 30 min. An easier session is there if you want it.', n);
  const before = JSON.stringify(S); I.shortNight(S, { now: NOW }); I.takeaway(week(S));
  ok('reading it changes nothing: no offer accepted, no plan touched', JSON.stringify(S) === before && !S.readyOffer && !S.checkin); }
{ const S = person(n => (n === 0 ? 6.8 : 7.5));
  ok('40 minutes under her usual is not short', !I.shortNight(S, { now: NOW }).short); }
{ const S = person(() => 5.5);
  ok('5.5 h for someone whose usual is 5.5 h is not short for her', !I.shortNight(S, { now: NOW }).short); }
{ const S = person(n => (n === 0 ? 5 : null));
  ok('no usual yet: the app\'s existing 6-hour line is used', I.shortNight(S, { now: NOW }).short && /Last night was short: 5 h 00 min\./.test(I.shortNight(S, { now: NOW }).line));
  ok('and 6.5 h with no usual is not short', !I.shortNight(person(n => (n === 0 ? 6.5 : null)), { now: NOW }).short); }
ok('last night not in yet: no offer', !I.shortNight(person(n => (n === 0 ? null : 7.5)), { now: NOW }).short && I.shortNight({}, { now: NOW }).h === null);
ok('the offer never sets the easier session itself: the file writes nothing', !/readyOffer|S\.\w+\s*=[^=]|persist/.test(src('sleep-insight.js').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')));
ok('on screen the offer is a link to the check-in, not a filled button', /id="slShortGo"/.test(src('sleep-ui.js')) && /class="ghost" data-go="today" id="slShortGo"/.test(src('sleep-ui.js')));

/* ---------- Recovery is untouched ---------- */
{ const mk = () => ({ readiness: [1, 2, 3].map(n => ({ at: NOW - n * 864e5, sleepQ: 4, fatigue: 2, stress: 2, soreness: 2, hours: 7 })) });
  const a = mk(), b = { ...mk(), ...person(n => (n < 7 ? 4 : 8)) };
  let ra, rb; const num = r => JSON.stringify([r.status, r.value ?? null, r.score ?? null, r.detail?.components ?? null]);
  try { ra = num(recoveryScore(a, NOW)); rb = num(recoveryScore(b, NOW)); } catch (e) { ra = 'x'; rb = 'y' + e.message; }
  ok('a week of short typed nights does not move the weekly Recovery number', ra === rb, [ra, rb]); }
ok('one line says why Recovery and today\'s offer can differ', I.WHY_DIFFER === 'Recovery looks back over your week of full check-ins. Today\'s offer looks at this morning only. So the two can differ.');
ok('that line is on the Sleep screen and on the Recovery detail', /I\.WHY_DIFFER/.test(src('sleep-ui.js')) && /WHY_DIFFER/.test(src('lg-ui.js')));
ok('sources: the consensus the brief names, with its PMID', I.SOURCES.some(s => /33144349/.test(s)) && I.SOURCES.some(s => /own choices/.test(s)));
ok('no banned word', !/\b(accurate|validated|diagnos|treat|cure)/i.test([I.WHY_DIFFER, ...I.SOURCES].join(' ')));

console.log(fail ? `sleep-insight: ${fail} of ${pass + fail} FAILED` : `sleep-insight: all ${pass} pass`);
process.exit(fail ? 1 : 0);
