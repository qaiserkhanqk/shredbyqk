// Performance Lab, results over time (five-star build-out, 22 Dec 2026): js/perflab-history.js, perflab-conditions.js,
// perflab-export.js and the strings of js/perflab-history-ui.js. Pure logic; the screen is tests/perflab-history-ui.cjs.
// Run: NODE_PATH=… TZ=Asia/Dubai node tests/perflab-history.test.mjs
import * as P from '../js/perflab-history.js';
import * as K from '../js/perflab-conditions.js';
import * as X from '../js/perflab-export.js';
import { viewHTML, entryHTML } from '../js/perflab-history-ui.js';
import { RETEST } from '../js/perflab-rules.js';
import { TESTS, profile } from '../js/combine/combine.js';
import { readFileSync } from 'node:fs';

let fail = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400) : ''}`); if (!ok) fail++; };
// 23 Dec 2026 (Codex regression brief, Phase 11), deliberate fixture change: these modules date things by the phone's
// own calendar day, so the fixtures are wall-clock times where the test runs (a date-time with no offset is local
// time). They carried a fixed +04:00, which only meant "local" in Dubai, so the file failed in Karachi with the
// product code unchanged. No assertion is weakened; the cross-midnight and travel checks below are added.
const D = P.DAY_MS, T0 = new Date('2026-10-01T10:00:00').getTime(), MIN = 60000;
const base = (extra = {}) => ({ sport: 'football', role: 'cm', sex: 'm', age: 24, massKg: 75, ready: true, results: {}, history: {}, checks: {}, ...extra });

/* ---------- series, test days, personal best ---------- */
{
  const c = base({ history: { cmj: [{ at: T0 + 2 * MIN, v: 37.2, p: 1, fps: 120 }, { at: T0, v: 36, p: 1, fps: 120 }, { at: T0, v: 36, p: 1, fps: 120 }, { at: T0 + 42 * D, v: 39.4, p: 1, fps: 120 }, { at: NaN, v: 50 }, { at: T0 + D, v: 'x' }, null],
    s505: [{ at: T0, v: 2.61 }, { at: T0 + 30 * D, v: 2.52 }, { at: T0 + 60 * D, v: 2.58 }], nope: [{ at: T0, v: 1 }] } });
  const s = P.seriesFor(c, 'cmj');
  check('series: sorted oldest first, duplicates and nonsense rows dropped', s.length === 3 && s[0].v === 36 && s[2].v === 39.4, s);
  check('series: an unknown test id gives nothing', P.seriesFor(c, 'nope').length === 0 && P.seriesFor(null, 'cmj').length === 0);
  check('series: the day is the local calendar day', s[0].day === '2026-10-01' && P.dayKey(new Date('2026-10-01T23:30:00').getTime()) === '2026-10-01' && P.dayKey(new Date('2026-10-02T00:10:00').getTime()) === '2026-10-02');
  { // Travel (23 Dec 2026): one instant, 23:30 in Dubai and 00:30 the next day in Karachi. The day shown is the local day of the phone reading it.
    const instant = Date.parse('2026-10-01T23:30:00+04:00'), here = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(instant));
    check('series: travel, the same instant is dated by the local day of the phone reading it', P.dayKey(instant) === here && ['2026-10-01', '2026-10-02'].includes(here), { here, key: P.dayKey(instant) }); }
  const ss = P.sessions('cmj', s);
  check('test days: two readings on one day make one row, valued at the best of them', ss.length === 2 && ss[0].v === 37.2 && ss[0].n === 2 && ss[0].min === 36 && ss[0].max === 37.2, ss);
  check('personal best: the highest jump', P.personalBest('cmj', ss).v === 39.4);
  const t5 = P.sessions('s505', P.seriesFor(c, 's505'));
  check('personal best: for a timed test the LOWEST time', P.personalBest('s505', t5).v === 2.52 && P.better('s505', 2.4, 2.5) && !P.better('cmj', 30, 31));
  check('personal best: the left/right gap has none', P.personalBest('slHop', [{ at: T0, v: 12, day: 'x' }]) === null && P.personalBest('cmj', []) === null);
  check('source: lab rows, typed-in tests and camera tests are told apart', P.sourceOf('cmj', { lab: true }) === 'lab' && P.sourceOf('pushups', {}) === 'typed' && P.sourceOf('cmj', {}) === 'camera' && P.sourceOf('imtp', {}) === 'lab');
  check('value text: RSI to 2 places, others to 1, unit attached, a dash for nothing', P.fmtValue('hops', 1.8) === '1.80 RSI' && P.fmtValue('s505', 2.58) === '2.58 s' && P.fmtValue('cmj', 39.44) === '39.4 cm' && P.fmtValue('pushups', 30) === '30 reps' && P.fmtValue('cmj', null) === '–');
}

/* ---------- own spread and "is the change bigger than the noise?" ---------- */
{
  const one = P.seriesFor(base({ history: { cmj: [{ at: T0, v: 36 }, { at: T0 + 40 * D, v: 38 }] } }), 'cmj');
  check('spread: unknown until some day has two readings', P.ownSpread('cmj', one) === null);
  const rep = P.seriesFor(base({ history: { cmj: [{ at: T0, v: 36 }, { at: T0 + MIN, v: 37.5 }, { at: T0 + 2 * MIN, v: 36.4 }, { at: T0 + 10 * D, v: 38 }, { at: T0 + 10 * D + MIN, v: 38.6 }] } }), 'cmj');
  const sp = P.ownSpread('cmj', rep);
  check('spread: the middle of the same-day ranges, with how many days it rests on', sp.days === 2 && sp.typical === 1.1 && sp.largest === 1.5, sp);
  check('spread: lab rows are left out, and the left/right gap has none', P.ownSpread('cmj', [{ day: 'a', v: 40, source: 'lab' }, { day: 'a', v: 44, source: 'lab' }]) === null && P.ownSpread('slHop', rep) === null);
  const a = { v: 36, p: 1 }, b = { v: 37.8, p: 1 };
  const within = P.changeCall('cmj', a, b, null);
  check('change: +1.8 cm against two ±1 cm recordings is inside the noise (limits added, the cautious choice)', within.call === 'within' && within.noise === 2 && within.delta === 1.8 && within.improved === true, within);
  const beyond = P.changeCall('cmj', a, { v: 39.5, p: 1 }, null);
  check('change: +3.5 cm against the same limits is beyond the noise', beyond.call === 'beyond' && beyond.improved === true);
  check('change: the larger of own spread and camera limits is used', P.changeCall('cmj', a, { v: 39.5, p: 1 }, { typical: 4, days: 1 }).call === 'within' && P.changeCall('cmj', { v: 36 }, { v: 38 }, { typical: 1.1, days: 2 }).call === 'beyond');
  const unk = P.changeCall('cmj', { v: 36 }, { v: 38 }, null);
  check('change: with nothing known about the noise there is no verdict', unk.call === 'unknown' && unk.noise === null);
  check('change: a slower 5-0-5 is a drop, a faster one an improvement', P.changeCall('s505', { v: 2.5 }, { v: 2.7 }, { typical: 0.05, days: 1 }).improved === false && P.changeCall('s505', { v: 2.7 }, { v: 2.5 }, { typical: 0.05, days: 1 }).improved === true);
  const mix = P.changeCall('cmj', { v: 43.5, source: 'lab' }, { v: 39, source: 'camera', p: 1 }, { typical: 1, days: 1 });
  check('change: lab equipment against the camera gets no verdict (like with like only)', mix.call === 'unknown' && mix.mixed.from === 'lab' && /measured differently \(lab equipment then, camera now\), so they are not like for like/.test(P.changeText('cmj', mix)) && !/improvement|drop/.test(P.changeText('cmj', mix)), P.changeText('cmj', mix));
  check('change: a missing side gives nothing', P.changeCall('cmj', null, b) === null && P.changeCall('cmj', a, { v: NaN }) === null);
  const tw = P.changeText('cmj', within), tb = P.changeText('cmj', beyond), tu = P.changeText('cmj', unk);
  check('wording: inside the noise is "no change yet", never an improvement or a drop', /no change yet/.test(tw) && !/improvement|drop|better|worse/i.test(tw), tw);
  check('wording: beyond the noise names the direction and the noise', /an improvement bigger than this test's own noise \(about 2 cm\)/.test(tb), tb);
  check('wording: unknown asks for a same-day repeat and gives no verdict', /test twice on the same day/.test(tu) && !/improvement|drop/.test(tu), tu);
  check('wording: the gap does not ask for a same-day repeat (it would not help)', !/test twice/.test(P.changeText('slHop', P.changeCall('slHop', { v: 20 }, { v: 12 }, null))));
  check('wording: no change at all', P.changeText('cmj', P.changeCall('cmj', a, { v: 36, p: 1 }, null)) === 'The same as last time.');
}

/* ---------- re-test timing uses the Performance Lab's own rule ---------- */
{
  check('re-test: the rule is the existing one (28 and 42 days), not a new number', RETEST.soonerDays === 28 && RETEST.days === 42);
  const r = d => P.retest(T0, T0 + d * D);
  check('re-test: before 28 days it is early, and says when', r(3).state === 'early' && /re-test from 29 Oct 2026/.test(r(3).text) && /4 to 6 weeks/.test(r(3).text), r(3).text);
  check('re-test: 28 to 42 days is the window; after that it is due', r(28).state === 'window' && r(42).state === 'window' && r(43).state === 'due' && r(27).state === 'early');
  check('re-test: an early repeat is welcomed for what it teaches, not forbidden', /still useful/.test(r(0).text) && /today/.test(r(0).text));
  check('re-test: nonsense in, nothing out', P.retest(NaN, T0) === null && P.retest(T0, undefined) === null);
  check('dates read the same on any device', P.fmtDate(T0) === '1 Oct 2026');
}

/* ---------- left against right ---------- */
{
  const c = base({ results: { slHop: { L: 22, R: 25, atL: T0 + 40 * D, atR: T0 + 40 * D }, nordicF: { L: 310, R: 290, value: 290, source: 'lab' }, cmj: { value: 38 } },
    history: { slHop: [{ at: T0, v: 20 }, { at: T0 + 20 * D, v: 8, L: 25, R: 23 }, { at: T0 + 40 * D, v: 12, L: 22, R: 25 }], nordicF: [{ at: T0, v: 290, lab: true, L: 310, R: 290 }] } });
  const s = P.asymmetries(c), hop = s.find(x => x.id === 'slHop'), nf = s.find(x => x.id === 'nordicF');
  check('sides: only tests that store both legs', s.length === 2 && !s.some(x => x.id === 'cmj'));
  check('sides: both numbers, the lower leg and the gap', hop.lower === 'L' && hop.gap === 12 && hop.text === 'Left 22 cm, right 25 cm: the left is 12% lower.', hop.text);
  check('sides: lab results in their own unit', nf.text === 'Left 310 N, right 290 N: the right is 6.5% lower.', nf.text);
  check('sides: an old row that kept only the gap shows the gap with no side', hop.rows[0].gap === 20 && hop.rows[0].lower === null && hop.rows[1].lower === 'R');
  check('sides: a lower leg that changed sides is pointed out', hop.swapped === true && nf.swapped === false);
  check('sides: the usual target is the Combine\'s own sentence, word for word', hop.target === TESTS.slHop.how[2]);
  check('sides: level legs say "no gap"; a missing leg says nothing', P.sideText('slHop', 24, 24) === 'Left 24 cm, right 24 cm: no gap.' && P.sideText('slHop', 24, 0) === '');
  check('history rows keep both legs and camera limits when given, and nothing invented', JSON.stringify(P.historyExtra({ L: 22, R: 25 }, { p: 1.2, fps: 119.6 })) === '{"L":22,"R":25,"p":1.2,"fps":120}' && JSON.stringify(P.historyExtra({ value: 30 }, { p: undefined, fps: 0 })) === '{}' && JSON.stringify(P.historyExtra({ L: 22 }, null)) === '{}');
}

/* ---------- recordings that were not read ---------- */
{
  const S = { trials: [{ test: 'cmj', status: 'accepted', at: T0 }, { test: 'cmj', status: 'failed', reason: 'No jump detected. Keep your feet in view and jump straight up.', at: T0 + D },
    { test: 'cmj', status: 'practice', at: T0 + D + 1 }, { test: 'cmj', status: 'held', reason: '6.7 cm is much lower than an adult jump usually reads', at: T0 + D + 2 },
    { test: 'hops', status: 'failed', reason: 'This video is 30 frames a second.', at: T0 }, { test: 'hops', status: 'accepted', at: T0 + 5 }] };
  const a = P.attempts(S, 'cmj'), h = P.attempts(S, 'hops');
  check('attempts: counted by kind, practice kept apart', a.accepted === 1 && a.notRead === 2 && a.practice === 1 && h.notRead === 1);
  check('attempts: two unread in a row bring one fix; a later accepted result clears it', a.streak === 2 && !!a.hint && h.streak === 0 && h.hint === '', [a, h]);
  check('attempts: the newest reason is the one shown', /6\.7 cm/.test(a.lastReason));
  check('fix: frame rate → slow motion; cut-off landing → keep recording; feet → move back; unknown → the filming steps', /slow motion/.test(P.fixFor('This video is 30 frames a second.')) && /two seconds after/.test(P.fixFor('A landing was cut off. Keep recording until you\'ve landed.')) && /whole body/.test(P.fixFor('Keep your feet in view')) && /filming steps/.test(P.fixFor('')));
  check('attempts: no log, no numbers', P.attempts({}, 'cmj').notRead === 0 && P.attempts(null, 'cmj').streak === 0);
}

/* ---------- the whole picture ---------- */
const FULL = base({ results: { cmj: { value: 39.4, at: T0 + 42 * D }, slHop: { L: 22, R: 25, atL: T0 + 42 * D, atR: T0 + 42 * D }, pushups: { value: 31 } },
  history: { cmj: [{ at: T0, v: 36, p: 1, fps: 120 }, { at: T0 + 2 * MIN, v: 37.2, p: 1, fps: 120 }, { at: T0 + 42 * D, v: 39.4, p: 1, fps: 120 }],
    slHop: [{ at: T0, v: 20 }, { at: T0 + 42 * D, v: 12, L: 22, R: 25 }], pushups: [{ at: T0 + 42 * D, v: 31 }] },
  checks: { sprint: { at: T0 + 42 * D, fps: 120, metrics: [{ label: 'Forward lean', value: 12, unit: '°', target: '=5+3', basis: 'coaching' }], faults: [{ title: 'Overstriding', value: 0.4, unit: 'leg lengths', threshold: '0.3' }], notes: [] } },
  conditions: { '2026-10-01': { surface: 'grass', shoes: 'boots' }, '2026-11-12': { surface: 'gym', shoes: 'boots', state: 'tired', junk: 'x' } } });
const NOW = T0 + 43 * D;
{
  const o = P.overview(FULL, { trials: [{ test: 'fly10', status: 'failed', reason: 'Tap the two cones first.', at: NOW }] }, NOW);
  const cmj = o.tests.find(t => t.id === 'cmj'), pu = o.tests.find(t => t.id === 'pushups');
  check('overview: one entry per test with a saved result, newest first', o.tests.length === 3 && o.counts.tests === 3 && o.counts.days === 2 && !o.empty);
  check('overview: latest, previous, best and the change are worked out per test', cmj.latest.v === 39.4 && cmj.previous.v === 37.2 && cmj.best.v === 39.4 && cmj.isBest && cmj.change.call === 'beyond' && cmj.spread.typical === 1.2, cmj.change);
  check('overview: a first-ever result is not called a personal best', pu.isBest === false && pu.change === null && pu.sessions.length === 1 && o.counts.bests === 1);
  check('overview: a test with only unread recordings still shows its reason', o.pending.length === 1 && o.pending[0].id === 'fly10' && /cones/.test(o.pending[0].attempts.lastReason));
  check('overview: empty for a new athlete, with the empty line', P.overview(base(), {}, NOW).empty && /No saved results yet/.test(P.summaryLine(P.overview(base(), {}, NOW))));
  check('summary line: tests, days and personal bests', P.summaryLine(o) === '3 tests over 2 days · 1 personal best on your latest test.', P.summaryLine(o));
  check('summary line: says when re-tests are due', /3 due a re-test/.test(P.summaryLine(P.overview(FULL, {}, T0 + 100 * D))));
  const tp = P.trendPoints('s505', [{ at: T0, v: 2.6 }, { at: T0 + 10 * D, v: 2.5 }, { at: T0 + 20 * D, v: 2.55 }]);
  check('trend: dates left to right; for a timed test the better (lower) end is the top', tp.length === 3 && tp[0].x === 0 && tp[2].x === 1 && tp[1].y === 1 && tp[0].y === 0 && P.trendPoints('cmj', [{ at: T0, v: 1 }]).length === 0, tp);
  check('nothing in this file scores anybody: no band or limiter in the overview', (() => { const keys = new Set(); JSON.stringify(o, (k, v) => (keys.add(k), v)); return ![...keys].some(k => /band|score|limiter|quality|weight/i.test(k)); })());
}

/* ---------- test conditions ---------- */
{
  const c = base();
  check('conditions: a valid choice is stored on the day', K.setCondition(c, '2026-12-22', 'surface', 'grass') && c.conditions['2026-12-22'].surface === 'grass');
  check('conditions: the same choice again clears it, and an empty day is removed', K.setCondition(c, '2026-12-22', 'surface', 'grass') && !('2026-12-22' in c.conditions));
  check('conditions: unknown fields, values and days are refused', !K.setCondition(c, '2026-12-22', 'mood', 'x') && !K.setCondition(c, '2026-12-22', 'surface', 'moon') && !K.setCondition(c, 'today', 'surface', 'grass') && !K.setCondition(null, '2026-12-22', 'surface', 'grass'));
  check('conditions: junk in storage is dropped when read', JSON.stringify(K.conditionsFor(FULL, '2026-11-12')) === '{"surface":"gym","shoes":"boots","state":"tired"}' && JSON.stringify(K.conditionsFor(FULL, '1999-01-01')) === '{}');
  const d = K.conditionsDiff(K.conditionsFor(FULL, '2026-10-01'), K.conditionsFor(FULL, '2026-11-12'));
  check('conditions: only fields noted on BOTH days can differ (a blank is not a difference)', d.length === 1 && d[0].field === 'surface', d);
  check('conditions: the difference in one sentence', K.diffText(d) === 'Tested differently from last time: surface (grass then, gym floor now). Read the change with that in mind.' && K.diffText([]) === '', K.diffText(d));
  check('conditions: the checklist covers time, surface and shoes, warm-up, tired legs and the camera', K.SAME_WAY.length === 5 && /time of day/.test(K.SAME_WAY[0]) && /camera/.test(K.SAME_WAY[4]));
}

/* ---------- export ---------- */
{
  check('csv cell: commas, quotes and new lines are quoted', X.csvCell('a,b') === '"a,b"' && X.csvCell('say "hi"') === '"say ""hi"""' && X.csvCell('a\r\nb') === '"a\nb"');
  check('csv cell: text a spreadsheet would run is made plain; numbers are left alone', X.csvCell('=SUM(A1)') === "'=SUM(A1)" && X.csvCell('+1') === "'+1" && X.csvCell('@x') === "'@x" && X.csvCell('-2+3') === "'-2+3" && X.csvCell(-2.5) === '-2.5' && X.csvCell(null) === '' && X.csvCell(NaN) === '');
  const rows = X.csvRows(FULL, {}, NOW), csv = X.toCsv(rows), head = rows[0];
  const col = n => head.indexOf(n), tests = rows.filter(r => r[col('type')] === 'test');
  check('csv: a header and one row per saved reading (not per day)', head.join() === X.CSV_HEADER.join() && tests.length === 6 && rows.every(r => r.length === head.length), tests.length);
  check('csv: oldest first, dates as YYYY-MM-DD and local time', tests[0][0] === '2026-10-01' && tests[0][1] === '10:00' && tests.at(-1)[0] === '2026-11-12');
  const pb = tests.filter(r => r[col('personal_best')] === 'yes');
  check('csv: the personal best is marked once per test with more than one day', pb.length === 1 && pb[0][col('value')] === 39.4 && pb[0][col('test')] === 'Countermovement jump', pb);
  check('csv: the best reading of each day is marked', tests.filter(r => r[col('test')] === 'Countermovement jump' && r[col('best_of_day')] === 'yes').map(r => r[col('value')]).join() === '37.2,39.4');
  const hop = tests.find(r => r[col('gap_pct')] === 12);
  check('csv: left, right and the gap for a two-leg test; blank legs where an old row did not keep them', hop[col('left')] === 22 && hop[col('right')] === 25 && tests.find(r => r[col('gap_pct')] === 20)[col('left')] === '');
  check('csv: the day\'s conditions ride along with each reading', tests[0][col('surface')] === 'Grass' && tests[0][col('footwear')] === 'Boots or spikes' && tests.at(-1)[col('legs')] === 'Tired');
  check('csv: frame rate, timing limit and source are kept', tests[0][col('camera_fps')] === 120 && tests[0][col('camera_timing_limit')] === 1 && tests.find(r => r[col('test')] === 'Max push-ups')[col('source')] === 'typed');
  check('csv: the latest movement check and its flags are included', rows.some(r => r[col('type')] === 'movement check' && /Forward lean/.test(r[col('test')]) && r[col('value')] === 12) && rows.some(r => r[col('type')] === 'movement flag' && /Overstriding/.test(r[col('test')])));
  check('csv: a target that starts with "=" cannot run as a formula', /'=5\+3/.test(csv) && !/,=5\+3/.test(csv));
  check('csv: ends each line with CRLF and holds no name', csv.endsWith('\r\n') && csv.split('\r\n').length === rows.length + 1 && !/Ayesha/.test(X.toCsv(X.csvRows(FULL, { profile: { name: 'Ayesha' } }, NOW))));
  check('csv: a new athlete gets the header alone', X.csvRows(base(), {}, NOW).length === 1);
  check('csv: the file name carries the date', X.csvName(NOW) === 'shred-performance-results-2026-11-13.csv');
  const txt = X.summaryText(FULL, {}, NOW, 'Ayesha');
  check('summary: names the athlete only when given, lists each test with its date and source', /^Performance results · Ayesha · 13 Nov 2026/.test(txt) && /Countermovement jump: 39.4 cm on 12 Nov 2026 \(camera\)\. A personal best\./.test(txt) && /Max push-ups: 31 reps on 12 Nov 2026 \(typed in\)/.test(txt), txt);
  check('summary: the conditions difference and left against right are in it', /surface \(grass then, gym floor now\)/.test(txt) && /Left 22 cm, right 25 cm: the left is 12% lower\./.test(txt));
  check('summary: ends with the camera line and "not a medical assessment"', txt.includes(P.CAMERA_LINE) && /not a medical assessment/.test(txt) && /No saved results yet/.test(X.summaryText(base(), {}, NOW)));
  check('summary: a best by less than the noise says so', X.bestLine({ change: { call: 'within' } }) === 'Your best reading so far, though by less than this test\'s noise.' && X.bestLine({ change: { call: 'beyond' } }) === 'A personal best.');
  const html = X.reportHtml({ ...FULL, checks: {} }, {}, NOW, s => String(s ?? '').replace(/</g, '&lt;'));
  check('printed table: results over time and left against right, nothing for a new athlete', /Results over time/.test(html) && /Left against right/.test(html) && /39\.4 cm/.test(html) && X.reportHtml(base(), {}, NOW) === '');
}

/* ---------- the view's words ---------- */
{
  const html = viewHTML(FULL, { trials: [{ test: 'fly10', status: 'failed', reason: '<b>x</b> cones', at: NOW }] }, NOW), empty = viewHTML(base(), {}, NOW);
  check('view: every test, the sides card, the conditions card and the export card', ['data-test="cmj"', 'data-test="slHop"', 'data-test="pushups"', 'id="phSides"', 'id="phSame"', 'id="phExport"', 'id="phPending"'].every(x => html.includes(x)));
  check('view: text from storage is escaped', !html.includes('<b>x</b>') && html.includes('&lt;b&gt;x&lt;/b&gt;'));
  check('view: the trend picture has a text alternative', /<svg class="ph-trend"[^>]*role="img" aria-label="Countermovement jump over 2 test days: 37\.2 cm on 1 Oct 2026, 39\.4 cm on 12 Nov 2026\."/.test(html));
  check('view: empty state says what to do, and hides the export', /No saved results yet/.test(empty) && /Go to the tests/.test(empty) && !empty.includes('id="phExport"') && empty.includes('id="phSame"'));
  check('entry card: the empty line before the first result, the summary after', /No saved results yet/.test(entryHTML(base(), NOW)) && /3 tests over 2 days/.test(entryHTML(FULL, NOW)));
  // Under-16s are not scored against adult bands (js/combine/combine.js). This view draws no band for anyone.
  const youth = { ...FULL, age: 14 };
  check('under 16: the Combine still gives no band scores, and this view shows no band word', profile(youth).youth && profile(youth).qualities.every(q => q.score == null) && !/\b(Elite|Strong|Solid|Developing|Priority)\b/.test(viewHTML(youth, {}, NOW) + X.summaryText(youth, {}, NOW) + X.reportHtml(youth, {}, NOW)));
  const BANNED = /\b(accurate\w*|accuracy|validated|diagnos\w*|treat\w*|cure[sd]?|unlock\w*|elevate\w*|revolutionis\w*|game-changer|guarantee\w*)\b/i;
  const words = [html, empty, X.summaryText(FULL, {}, NOW), X.reportHtml(FULL, {}, NOW), K.SAME_WAY.join(' '), P.CAMERA_LINE, ...[3, 30, 60].map(d => P.retest(T0, T0 + d * D).text),
    ...['', 'fps', 'cut off', 'feet', 'dark', 'cone'].map(P.fixFor), P.changeText('cmj', P.changeCall('cmj', { v: 30 }, { v: 28 }, { typical: 1, days: 1 }))].join(' ');
  check('no banned word anywhere in what the athlete reads', !BANNED.test(words), words.match(BANNED)?.[0]);
  check('says plainly that phone readings are estimates, not checked against lab equipment', /estimates/.test(P.CAMERA_LINE) && /not been checked against lab equipment/.test(P.CAMERA_LINE) && html.includes(P.CAMERA_LINE));
}

/* ---------- the hooks are in place and thin ---------- */
{
  const ui = readFileSync(new URL('../js/combine/ui.js', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  check('Combine: new history rows keep both legs and the camera limits', /\.push\(\{ at, v: valueOf\(testId, res\), \.\.\.historyExtra\(res, meta\) \}\)/.test(ui) && /store\('cmj', \{ value: v \}, \{ p: r\?\.precisionCm, fps: r\?\.fps \}, testAverage\(r\?\.jumps\)\)/.test(ui));
  // 23 Dec 2026 (build 2): the store call now also passes the average of the test's jumps (js/jump-avg.js). Limits kept as before.
  check('Combine: the entry card and the printed table are wired', /\$\{resultsEntryHTML\(c\)\}/.test(ui) && /\$\{historyReportHTML\(c, now\)\}/.test(ui) && /mountPerfHistory\(H, /.test(ui));
  check('the new files are in the offline build', ['perflab-history.js', 'perflab-conditions.js', 'perflab-export.js', 'perflab-history-ui.js'].every(f => sw.includes(`'js/${f}'`)));
  check('app.js still ends with the boot marker', app.trimEnd().endsWith('globalThis.__shredGuard?.booted();'));
}

console.log(fail ? `\nperflab-history: ${fail} FAILED` : '\nperflab-history: all pass');
process.exit(fail ? 1 : 0);
