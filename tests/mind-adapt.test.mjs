// Mind, adaptive step: js/mind-adapt.js (14 Dec 2026 5/5 work, mind and support).
// Run: node tests/mind-adapt.test.mjs
import * as M from '../js/mind-adapt.js';
import { dayKey, forSync } from '../js/mood.js';
import { existsSync, readFileSync } from 'node:fs';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const NOW = Date.parse('2026-12-14T19:00:00+04:00'), DAY = 864e5;
const log = (moods, { notes = {}, end = NOW } = {}) => moods.map((m, i) => (m == null ? null : { day: dayKey(end - (moods.length - 1 - i) * DAY), mood: m, note: notes[moods.length - 1 - i] || '' })).filter(Boolean);
const S0 = moods => ({ moodLog: log(moods), profile: { name: 'A' } });

// --- own normal ---
check('own normal: unknown with fewer than 7 earlier check-ins', M.moodVsOwn(log([4, 4, 4, 4, 2]), NOW) === null);
check('own normal: unknown when today is not logged', M.moodVsOwn(log([4, 4, 4, 4, 4, 4, 4, 4, null]), NOW) === null);
{ const v = M.moodVsOwn(log([4, 4, 4, 4, 5, 4, 4, 4, 4, 2]), NOW);
  check('own normal: 2 against a usual of about 4 is "lower than your usual"', v && v.low && v.value === 2 && v.mean === 4.1 && v.n === 9 && v.z <= -1.5, JSON.stringify(v)); }
check('own normal: one face lower for a steady person is not enough on spread alone? it is: 3 vs a steady 4 counts (floor 0.5 SD, 1 face)', M.moodVsOwn(log([4, 4, 4, 4, 4, 4, 4, 4, 3]), NOW).low === true);
check('own normal: someone whose usual is 2 is not flagged for a 2', M.moodVsOwn(log([2, 2, 2, 3, 2, 2, 2, 2, 2]), NOW).low === false);
check('own normal: a good day is never "low"', M.moodVsOwn(log([3, 3, 3, 3, 3, 3, 3, 3, 5]), NOW).low === false);

// --- two-week rule ---
check('two weeks: low on 8 of 14 logged days → the card', JSON.stringify(M.lowFortnight(log([2, 2, 4, 2, 1, 4, 2, 4, 2, 4, 2, 4, 2, 4]), NOW)) === '{"logged":14,"low":8}');
check('two weeks: exactly half is not "more than half"', M.lowFortnight(log([2, 4, 2, 4, 2, 4, 2, 4, 2, 4, 2, 4, 2, 4]), NOW) === null);
check('two weeks: 6 logged days, all low → not enough check-ins, stays unknown', M.lowFortnight(log([1, 1, 1, 1, 1, 1]), NOW) === null);
check('two weeks: every other day logged and low each time (7 of 14) → the card', M.lowFortnight(log([2, null, 2, null, 1, null, 2, null, 2, null, 2, null, 2, null].reverse()), NOW)?.logged === 7);
check('two weeks: days older than 14 do not count', M.lowFortnight(log([1, 1, 1, 1, 1, 1, 1, 1, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4]), NOW) === null);

// --- the offer ---
{ const S = S0([2, 2, 4, 2, 1, 4, 2, 4, 2, 4, 2, 4, 2, 2]), o = M.offer(S, NOW, { bodyStress: 'high' });
  check('two-week card comes first, even with body strain high', o?.id === 'talk' && o.open === 'help' && /9 of the last 14 days/.test(o.body), JSON.stringify(o?.body));
  check('two-week card: says it is not a test, never a diagnosis word', /not a test/.test(o.note) && !/\b(depress|diagnos|disorder|screen|PHQ|symptom|treat|cure|clinical)/i.test(`${o.title} ${o.body} ${o.note}`));
  check('two-week card: points to a professional and to Help now, and has "Not now"', /doctor or a counsellor/.test(o.body) && o.actions.map(a => a.id).join() === 'open,person,notnow');
  M.respond(S, o, 'notnow', NOW);
  check('"Not now" on the two-week card: no tool card pushed in its place today or tomorrow', M.offer(S, NOW, { bodyStress: 'high' }) === null && M.offer({ ...S, moodLog: [...S.moodLog] }, NOW + DAY, {}) === null);
  check('…and it comes back after 3 days if the two weeks are still low', M.offer(S, NOW + 4 * DAY, {})?.id === 'talk' || M.lowFortnight(S.moodLog, NOW + 4 * DAY) === null); }
{ const S = S0([4, 4, 4, 4, 4, 4, 4, 4, 4]);
  check('nothing to offer on an ordinary day', M.offer(S, NOW) === null);
  check('body strain high → slow breathing', M.offer(S, NOW, { bodyStress: 'high' })?.id === 'breath');
  check('HRV low (from the caller) → slow breathing', M.offer(S, NOW, { hrvLow: true })?.why === 'hrv-low');
  check('body strain moderate or unknown → nothing', M.offer(S, NOW, { bodyStress: 'moderate' }) === null && M.offer(S, NOW, { bodyStress: null }) === null);
  const S2 = { ...S, dayBrain: { bodyLoad: { days: { [dayKey(NOW)]: { s: 85, l: 'very high', m: 'watch' } } } } };
  check('reads Body stress from what js/bodyload.js saved, with no caller help', M.offer(S2, NOW)?.id === 'breath');
  check('with no Body stress data at all, nothing breaks and nothing is offered', M.offer({ moodLog: [] }, NOW) === null && M.bodyStressToday({}, NOW) === null);
  const S3 = { ...S, mindTools: { breath: { off: true } } };
  check('"don\'t suggest this again" in Help now is respected', M.offer(S3, NOW, { bodyStress: 'high' }) === null); }
{ const S = { moodLog: log([4, 4, 4, 4, 4, 4, 4, 4, 3], { notes: { 0: "can't stop thinking about work" } }) };
  check('a worried note → worry time', M.offer(S, NOW)?.id === 'worry');
  check('Roman Urdu note ("bohat fikar ho rahi hai") → worry time', M.ruminationIn('bohat fikar ho rahi hai') && M.ruminationIn('overthinking again') && !M.ruminationIn('good session, legs tired'));
  check('a worried journal line passed by the caller also counts', M.offer(S0([4, 4, 4, 4, 4, 4, 4, 4, 4]), NOW, { journalText: 'what if I fail the exam' })?.id === 'worry'); }
{ const S = S0([4, 4, 4, 4, 4, 4, 2, 4, 2, 2]), o = M.offer(S, NOW);
  check('low on 3 of the last 5 check-ins → one small step', o?.id === 'step' && o.why === 'low-run' && /3 of your last 5/.test(o.body), JSON.stringify(o?.body));
  const o2 = M.offer(S0([4, 4, 4, 4, 5, 4, 4, 4, 4, 2]), NOW);
  check('one day well under their own normal → one small step, with their own numbers', o2?.why === 'under-own-normal' && /2 out of 5; your usual is about 4.1/.test(o2.body), o2?.body);
  check('every card has "Not now" and a line of evidence with a PMID', Object.values(M.CARDS).every(c => c.actions.some(a => a.id === 'notnow') && /PMID \d{6,8}/.test(c.evidence)));
  check('no card uses the banned words', !/\b(diagnos|treat|cure|validated|accurate|optimal|improves your brain)/i.test(JSON.stringify(Object.values(M.CARDS).map(c => [c.title, c.body(3, 5), c.note])))); }

// --- Not now ---
{ const S = S0([4, 4, 4, 4, 4, 4, 4, 4, 4]); let o = M.offer(S, NOW, { bodyStress: 'high' });
  M.respond(S, o, 'notnow', NOW);
  check('"Not now": nothing more today', M.offer(S, NOW, { bodyStress: 'high' }) === null);
  check('"Not now": that tool rests for 3 days, then may be offered again', M.offer(S, NOW + 2 * DAY, { bodyStress: 'high' }) === null && M.offer(S, NOW + 3.1 * DAY, { bodyStress: 'high' })?.id === 'breath');
  M.respond(S, M.offer(S, NOW + 3.1 * DAY, { bodyStress: 'high' }), 'notnow', NOW + 3.1 * DAY);
  M.respond(S, M.offer(S, NOW + 6.3 * DAY, { bodyStress: 'high' }), 'notnow', NOW + 6.3 * DAY);
  check('three "Not now" in a row: that tool rests for 30 days', M.offer(S, NOW + 20 * DAY, { bodyStress: 'high' }) === null && M.offer(S, NOW + 37 * DAY, { bodyStress: 'high' })?.id === 'breath'); }

// --- the private tally ---
{ const S = { moodLog: [] }; const put = (d, mood) => S.moodLog.push({ day: dayKey(NOW + d * DAY), mood });
  // used and skipped days take turns, so three "Not now" in a row (a 30-day rest) never happens here
  const days = [[0, 2, 'open', 4], [5, 2, 'notnow', 3], [10, 2, 'open', 3], [15, 2, 'notnow', 2], [20, 2, 'open', 2], [25, 2, 'notnow', 2], [30, 3, 'open', 2], [35, 2, 'notnow', 4], [40, 2, 'open', 4], [45, 2, 'notnow', 1], [50, 2, 'open', null], [55, 2, 'notnow', null]];
  for (const [d, before, act, next] of days) { put(d, before); const o = M.offer(S, NOW + d * DAY, { bodyStress: 'high' }); M.respond(S, o, act, NOW + d * DAY); if (next != null) put(d + 1, next); }
  M.score(S, NOW + 70 * DAY); const t = M.tally(S).breath;
  check('tally: used → better 3, same 1, worse 1, unknown 1', JSON.stringify(t.used) === '{"n":6,"better":3,"same":1,"worse":1,"unknown":1}', JSON.stringify(t.used));
  check('tally: skipped → better 2, same 2, worse 1, unknown 1', JSON.stringify(t.skipped) === '{"n":6,"better":2,"same":2,"worse":1,"unknown":1}', JSON.stringify(t.skipped));
  const r = M.report(S);
  check('report: one modest line with both sides and "not proof"', r.length === 1 && /better 3 of 5 times/.test(r[0]) && /skipped it: 2 of 5/.test(r[0]) && /not proof/.test(r[0]), r[0]);
  check('report: silent with fewer than 5 known outcomes on either side', (() => { const S2 = JSON.parse(JSON.stringify(S)); S2.mindAdapt.log = S2.mindAdapt.log.slice(0, 8); return M.report(S2).length === 0; })());
  const S3 = { moodLog: [{ day: dayKey(NOW), mood: 2 }] }; M.respond(S3, M.offer(S3, NOW, { bodyStress: 'high' }), 'open', NOW); M.score(S3, NOW + 1 * DAY);
  check('an outcome is not decided early: no check-in yet after 1 day → still open, not "unknown"', S3.mindAdapt.log[0].result === null);
  M.score(S3, NOW + 5 * DAY); check('…and with no check-in within 3 days it is unknown, never worse', S3.mindAdapt.log[0].result === 'unknown');
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"). Was: off by default.
  check('useOutcomes is on, but offer() still never reads the log (outcome-led offers not built yet)', M.ADAPT_FLAGS.useOutcomes === true && !/\.log\b/.test(M.offer.toString()));
  check('private: nothing for a coach, and the mood sync is still one number only', M.coachCopy() === null && !('forSync' in M) && JSON.stringify(forSync({ moodLog: log([1, 1, 1]), mindAdapt: S.mindAdapt }, NOW)) === '{"lowDays":3}'); }
// --- works with the Body stress module missing; not wired into a coach copy anywhere ---
{ const src = readFileSync(new URL('../js/mind-adapt.js', import.meta.url), 'utf8');
  check('does not import js/bodyload.js or the brain modules (works with them absent)', !/from '\.\/(bodyload|brain)/.test(src));
  const leak = ['dash.js', 'coach-brain.js', 'cloud.js', 'family.js'].filter(f => existsSync(new URL(`../js/${f}`, import.meta.url)) && /mindAdapt/.test(readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8')));
  check('S.mindAdapt is not read by any coach, cloud or family file', leak.length === 0, leak.join()); }
console.log(fails ? `${fails} FAILED` : 'mind-adapt: all pass'); if (fails) process.exit(1);
