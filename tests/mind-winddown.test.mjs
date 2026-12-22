// The wind-down routine (js/mind-winddown.js, 22 Dec 2026, five-star Mind).
// Run: TZ=Asia/Dubai node tests/mind-winddown.test.mjs
import fs from 'fs';
import * as WD from '../js/mind-winddown.js';
import { JOURNAL_PROMPTS } from '../js/reflect.js';
import { GOAL } from '../js/sukoon.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d) : ''}`); };
const at = (day, h, m = 0) => new Date(`${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`).getTime();
const src = f => fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');

// Which night a moment belongs to.
ok('22:00 belongs to that evening', WD.nightKey(at('2026-12-22', 22)) === '2026-12-22');
ok('01:30 still belongs to the evening before', WD.nightKey(at('2026-12-23', 1, 30)) === '2026-12-22');
ok('03:59 still the evening before; 04:00 is the new day', WD.nightKey(at('2026-12-23', 3, 59)) === '2026-12-22' && WD.nightKey(at('2026-12-23', 4)) === '2026-12-23');
ok('night is 21:00 to 04:00, the hours Home already uses', WD.isNight(at('2026-12-22', 21)) && WD.isNight(at('2026-12-23', 3, 59)) && !WD.isNight(at('2026-12-22', 20, 59)) && !WD.isNight(at('2026-12-23', 4)));
ok('the night hours match js/todaycard.js', /hour >= 21 \|\| hour < 4/.test(src('todaycard.js')) && WD.WIND.nightFrom === 21 && WD.WIND.nightTo === 4);

// The steps.
ok('five steps in the stated order', WD.STEPS.map(s => s.id).join() === 'lights,list,breathe,good,down');
ok('only "three good things" is optional', WD.STEPS.filter(s => s.optional).map(s => s.id).join() === 'good');
ok('timed steps add up to 12 minutes, and the card says so', WD.minutes() === 12 && WD.copy({}, at('2026-12-22', 22)).sub === 'Five short steps, about 12 minutes');
ok('the list step is 5 minutes and names its source', WD.STEPS[1].minutes === 5 && WD.STEPS[1].source === 'scullin2018' && !!WD.SOURCES.scullin2018.doi && !!WD.SOURCES.scullin2018.pmid);
ok('the breathing length is one the Peace timer offers', /export const CALM_MINUTES = Object\.freeze\(\[2, 3, 5, 10\]\);/.test(src('calm.js')) && [2, 3, 5, 10].includes(WD.WIND.breatheMin));
ok('a wind-down session can ask for the night goal for that visit only', /if \(GOAL\[o\?\.goal\]\) \{ goalId = o\.goal;/.test(src('calm.js')) && !/prefs\(\)\.lastGoal = o\.goal/.test(src('calm.js')));
ok('the journal has the "tomorrow" prompt the list step opens', JOURNAL_PROMPTS.some(p => p.id === 'tomorrow'));
ok('the Peace timer has the "sleep" goal the breathing step uses', !!GOAL.sleep);

// Ticking.
const N = at('2026-12-22', 22);
let mp = WD.tick(undefined, 'lights', true, N);
ok('first tick creates tonight', JSON.stringify(mp.wind.nights) === '{"2026-12-22":["lights"]}');
ok('started, not done', WD.tonight(mp, N).started && !WD.tonight(mp, N).done && WD.tonight(mp, N).ticked === 1);
mp = WD.tick(mp, 'down', true, N); mp = WD.tick(mp, 'list', true, N);
ok('ticks are kept in step order whatever order they were tapped', mp.wind.nights['2026-12-22'].join() === 'lights,list,down');
ok('ticking twice does not double', WD.tick(mp, 'list', true, N).wind.nights['2026-12-22'].length === 3);
mp = WD.tick(mp, 'breathe', true, N);
ok('the four that count make tonight done, without the optional one', WD.tonight(mp, N).done && WD.tonight(mp, N).ticked === 4 && WD.nightDone(mp.wind.nights['2026-12-22']));
ok('a tick after midnight lands on the same night', WD.tick(mp, 'good', true, at('2026-12-23', 0, 30)).wind.nights['2026-12-22'].length === 5);
ok('unticking takes it off, and an emptied night leaves no record', WD.tick(WD.tick(undefined, 'lights', true, N), 'lights', false, N).wind.nights['2026-12-22'] === undefined);
ok('an unknown step changes nothing', JSON.stringify(WD.tick(mp, 'nope', true, N)) === JSON.stringify(mp));
ok('tick returns a new object and leaves the old one alone', (() => { const a = WD.tick(undefined, 'lights', true, N), snap = JSON.stringify(a); WD.tick(a, 'down', true, N); return JSON.stringify(a) === snap; })());
ok('other things kept in the same record survive a tick', WD.tick({ backSeen: 123 }, 'lights', true, N).backSeen === 123);
ok('the next evening starts clean', !WD.tonight(mp, at('2026-12-23', 22)).started && WD.tonight(mp, at('2026-12-23', 22)).steps.every(s => !s.done));
{ let m; for (let i = 0; i < 80; i++) m = WD.tick(m, 'lights', true, N + i * 864e5);
  const keys = Object.keys(m.wind.nights).sort();
  ok('only the last 60 nights are kept', keys.length === WD.WIND.keepNights && keys.at(-1) === WD.nightKey(N + 79 * 864e5)); }
ok('a damaged record is read as empty, not a crash', !WD.tonight({ wind: { nights: { '2026-12-22': 'x' } } }, N).started && !WD.tonight(null, N).started && !WD.nightDone('x'));

// Wording.
const c0 = WD.copy(undefined, at('2026-12-22', 15)), c1 = WD.copy(undefined, N), c2 = WD.copy(WD.tick(undefined, 'lights', true, N), N), c3 = WD.copy(mp, N);
ok('status by day, at night, part done and done', c0.status === 'For the end of the day. It will be here tonight.' && c1.status === 'Ready when you are.' && c2.status === '1 of 5 ticked tonight.' && c3.status === 'Done for tonight. Sleep well.', [c0.status, c1.status, c2.status, c3.status]);
const words = [c0, c1, c2, c3].flatMap(c => Object.values(c)).concat(WD.STEPS.flatMap(s => [s.label, s.hint, s.openLabel || ''])).join(' ');
ok('no count of nights, no run, no guilt', !/streak|in a row|nights? running|missed|skipped|you (did not|didn't)|only \d|behind|catch up/i.test(words));
ok('none of the words the app never uses, and no cure or therapy claim', !/\b(accurate|validated|diagnos\w*|cure\w*|unlock|elevate|revolutionis\w*|game-changer|insomnia|therapy|guarantee\w*|will (fall|sleep))\b/i.test(words), words.match(/\b(accurate|validated|diagnos\w*|cure\w*|insomnia|therapy|guarantee\w*)\b/i));
ok('"treatment" appears only to say this is not one', (Object.values(c1).concat(WD.STEPS.flatMap(x => [x.label, x.hint])).join(' ').match(/treat\w*/gi) || []).length === 1 && /it is not treatment for a sleep problem/.test(c1.about));
ok('the evidence is stated at its real size, with the source', /one small sleep-laboratory study/.test(c1.about) && c1.about.includes(WD.SOURCES.scullin2018.cite));
ok('says when to see a doctor', /talk to a doctor/.test(c1.about));

console.log(fail ? `mind-winddown: ${fail} of ${pass + fail} FAILED` : `mind-winddown: all ${pass} pass`);
process.exit(fail ? 1 : 0);
