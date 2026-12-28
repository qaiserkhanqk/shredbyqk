// Recent sleep streak (js/cycle/sleepstreak.js) and sleep episode labels (js/cycle/sleepdates.js): QK brief sections
// 6 and 7. Synthetic data only. Run: node tests/sleep-streak.test.mjs
import { recentSleepStreak, dedupeEpisodes, episodesFromCycleDays, STREAK_ROWS } from '../js/cycle/sleepstreak.js';
import { labelEpisode, nightForMorningOf } from '../js/cycle/sleepdates.js';
import * as M from '../js/cycle/model.js';

let fails = 0, count = 0;
const check = (n, ok, d = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const ep = (night, quality, extra = {}) => ({ id: `m:${night}`, night, quality, source: 'manual', ...extra });
const L = '2026-12-12'; // night of the latest due morning (morning of 13 Dec)
const run = (eps, o = {}) => recentSleepStreak(eps, { latestNight: L, ...o });

// Rows of the table
check('no poor nights: row none, keep the session', run([ep('2026-12-12', 'good'), ep('2026-12-11', 'ok')]).row === 'none' && run([ep(L, 'good')]).firstAction === 'keep-session');
check('one poor night: row one, evening support', (r => r.row === 'one' && r.firstAction === 'offer-evening-support')(run([ep(L, 'poor'), ep('2026-12-11', 'good')])));
check('two poor nights: row two, check energy', (r => r.row === 'two' && r.askEnergy)(run([ep(L, 'poor'), ep('2026-12-11', 'poor')])));
check('three in a row: row three-four, one "Review today" action', (r => r.row === 'three-four' && r.firstAction === 'review-today' && r.consecutivePoor === 3)(run([ep(L, 'poor'), ep('2026-12-11', 'poor'), ep('2026-12-10', 'poor'), ep('2026-12-09', 'good')])));
check('four in a row: still three-four', run(['2026-12-12', '2026-12-11', '2026-12-10', '2026-12-09'].map(d => ep(d, 'poor'))).row === 'three-four');
check('five or more in a row: severe (prolonged)', run(['2026-12-12', '2026-12-11', '2026-12-10', '2026-12-09', '2026-12-08'].map(d => ep(d, 'poor'))).row === 'severe');
check('rows are only prominence: nothing edits a plan', STREAK_ROWS.every(r => r) && run([ep(L, 'poor')]).editsPlan === false);

// Streak breaks
{
  const r = run([ep(L, 'poor'), ep('2026-12-10', 'poor'), ep('2026-12-09', 'poor'), ep('2026-12-11', null)]);
  check('a missing night breaks the streak', r.consecutivePoor === 1 && r.brokenAt.night === '2026-12-11' && r.brokenAt.reason === 'not_rated');
  check('"3 of 4 logged" is reported separately from "3 in a row"', r.window.logged === 3 && r.window.poor === 3 && r.mixed.startsWith('3 of 3 logged') && r.row === 'one', r.mixed);
}
check('an ambiguous night breaks the streak', run([ep(L, 'poor'), ep('2026-12-11', 'poor', { ambiguous: true }), ep('2026-12-10', 'poor')]).consecutivePoor === 1);
check('a stale night breaks the streak', run([ep(L, 'poor'), ep('2026-12-11', 'poor', { stale: true })]).brokenAt.reason === 'stale');
check('no entry for the latest due night: no streak', run([ep('2026-12-11', 'poor'), ep('2026-12-10', 'poor')]).consecutivePoor === 0);

// Dedupe
{
  const dup = [ep(L, 'poor'), { ...ep(L, 'poor'), rev: 1 }, { id: 'watch:1', night: L, quality: 'poor', source: 'import' }, { id: 'phone:1', night: L, quality: 'poor', source: 'import' }, ep('2026-12-11', 'poor')];
  check('duplicate imports of one night count once', run(dup).consecutivePoor === 2 && dedupeEpisodes(dup).length === 2);
  check('naps are not main sleep', dedupeEpisodes([ep(L, 'poor', { nap: true })]).length === 0);
  const conflict = dedupeEpisodes([{ id: 'w', night: L, quality: 'good', source: 'import' }, { id: 'm', night: L, quality: 'poor', source: 'manual' }]);
  check('her own rating wins over an import, and the conflict is kept', conflict[0].quality === 'poor' && conflict[0].conflict === true);
  check('a watch reporting 8 hours never overrides Poor', run([ep(L, 'poor', { asleepMin: 480 })]).row === 'one');
}

// Reported, not fabricated
{
  const r = run([], { reported: { nights: 3 } });
  check('"three nights" said by her gives support now, labelled reported', r.row === 'three-four' && r.basis === 'reported' && r.reported.label === 'reported' && /You told us/.test(r.text));
  check('...and no dated entries are invented', r.reported.datedEntries === 0 && r.consecutivePoor === 0 && r.window.logged === 0);
}
check('very little sleep: prompt professional support without waiting for a counter', (r => r.row === 'severe' && r.veryLittleSleep && /doctor or nurse/.test(r.text) && !/push through\b(?!\.)/.test(r.text.replace("don't need to push through", '')))(run([ep(L, 'poor', { asleepMin: 60 })])));
check('reported severe impairment: clinician support first', run([ep(L, 'ok')], { impairment: 'severe' }).firstAction === 'clinician-support');
check('the energy question is not asked again once answered', (r => !r.askEnergy && !/energy/.test(r.text))(run([ep(L, 'poor'), ep('2026-12-11', 'poor')], { energyAnsweredToday: true })));
check('better the following day: offer to resume', (r => r.recovered && r.row === 'none' && /usual plan/.test(r.text))(run([ep(L, 'good'), ep('2026-12-11', 'poor'), ep('2026-12-10', 'poor')])));
check('works with no cycle at all (any person)', run([ep(L, 'poor'), ep('2026-12-11', 'poor'), ep('2026-12-10', 'poor')]).row === 'three-four');
{
  const s = M.blankState('u'); M.giveConsent(s); M.setCategory(s, 'sleep', true);
  for (const d of ['2026-12-10', '2026-12-11', '2026-12-12']) M.logDay(s, d, { sleep: 'poor' });
  check('private Cycle diary nights can feed the streak (private screen only)', run(episodesFromCycleDays(s)).consecutivePoor === 3);
}
check('no diagnostic or "inevitable" wording', ['none', 'one', 'two', 'three-four', 'severe'].length && [run([ep(L, 'poor')]), run([], { reported: { nights: 3 } }), run([ep(L, 'poor', { asleepMin: 30 })])].every(r => !/\b(insomnia|disorder|diagnos\w*|inevitable|treat|cure)\b/i.test(r.text || '')));

// Episode labels (section 6 point 1)
const T = (iso, off = 0) => Date.parse(iso) - off * 60e3; // local wall time at offset `off` minutes → epoch
{
  const a = labelEpisode({ start: T('2026-12-06T23:30:00Z', 240), end: T('2026-12-07T07:00:00Z', 240), tzOffsetMin: 240 });
  check('ordinary night sleep ending on the morning of 7 Dec is night 6 Dec; wake date 7 Dec', a.night === '2026-12-06' && a.wakeDate === '2026-12-07' && !a.ambiguous);
  const b = labelEpisode({ start: T('2026-12-07T00:40:00Z', 240), end: T('2026-12-07T08:00:00Z', 240), tzOffsetMin: 240 });
  check('a start after midnight still belongs to the evening before', b.night === '2026-12-06');
  const c = labelEpisode({ start: T('2026-12-07T08:30:00Z', 300), end: T('2026-12-07T15:30:00Z', 300), tzOffsetMin: 300 });
  check('night shift: day sleep 08:30–15:30 on 7 Dec is labelled after the 6 Dec night shift, woke 7 Dec', c.night === '2026-12-06' && c.wakeDate === '2026-12-07' && !c.ambiguous, JSON.stringify(c));
  const d = labelEpisode({ start: T('2026-12-07T11:30:00Z', 0), end: T('2026-12-07T18:00:00Z', 0), tzOffsetMin: 0 });
  check('a start near local noon is marked ambiguous', d.ambiguous && d.reasons.includes('near_boundary'));
  const e = labelEpisode({ start: T('2026-12-07T08:30:00Z', 300), end: T('2026-12-07T15:30:00Z', 300), tzOffsetMin: 300, explicitNight: '2026-12-07' });
  check('an explicit date wins', e.night === '2026-12-07' && e.source === 'explicit' && !e.ambiguous);
  const f = labelEpisode({ start: Date.parse('2026-12-07T10:30:00Z'), end: Date.parse('2026-12-07T18:00:00Z'), tzOffsetMin: -300, endTzOffsetMin: 240 }); // flight west→east
  check('travel where the label differs by time zone is marked ambiguous', f.ambiguous && f.reasons.includes('time_zone_changed'), JSON.stringify(f.reasons));
  check('a morning answer on 7 Dec refers to night 6 Dec', nightForMorningOf('2026-12-07') === '2026-12-06');
  check('bad times are ambiguous, never guessed', labelEpisode({ start: 5, end: 1 }).ambiguous === true);
}

console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`);
process.exit(fails ? 1 : 0);
