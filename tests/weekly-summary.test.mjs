// Weekly client summary (coach dashboard): every line comes from a logged number; missing data is said as missing.
// Run: node tests/weekly-summary.test.mjs
import { weeklySummary, rankSummaries, dayRegion, plannedRegions, dayKey } from '../js/weekly-summary.js';
import { sleepBaseline } from '../js/signals.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const D = 864e5, now = new Date(2026, 11, 5, 20, 0).getTime(); // Saturday 5 Dec 2026, evening
const at = (daysAgo, h = 18) => { const d = new Date(now - daysAgo * D); d.setHours(h, 0, 0, 0); return d.getTime(); };
const M = { squat: 'Quads', rdl: 'Hamstrings', legPress: 'Quads', benchPress: 'Chest', bentRow: 'Back', press: 'Shoulders' };
const muscleOf = ex => M[ex] || null;
const legDay = d => [{ at: at(d), ex: 'squat' }, { at: at(d) + 1e5, ex: 'rdl' }];
const upperDay = d => [{ at: at(d), ex: 'benchPress' }, { at: at(d) + 1e5, ex: 'bentRow' }];
const line = (s, id) => s.lines.find(l => l.id === id);

check('dayRegion: squat + rdl is a leg day', dayRegion(['squat', 'rdl'], muscleOf) === 'legs');
check('dayRegion: bench + row is upper body', dayRegion(['benchPress', 'bentRow'], muscleOf) === 'upper');
check('dayRegion: unknown exercises → null', dayRegion(['x', 'y'], muscleOf) === null);
const prog = { days: 4, plan: [{ items: [['squat', 3], ['rdl', 3]] }, { items: [['benchPress', 3], ['bentRow', 3]] }, { items: [['legPress', 3], ['squat', 3]] }, { items: [['press', 3], ['benchPress', 3]] }] };
const reg = plannedRegions(prog, muscleOf);
check('plannedRegions: 2 leg and 2 upper days a week', reg.legs === 2 && reg.upper === 2 && reg.days === 4, JSON.stringify(reg));

// Mon, Tue, Thu, Fri planned (1, 2, 4, 5). Last 7 days end Sat 5 Dec: Sun 29 Nov … Sat 5 Dec → Mon 30, Tue 1, Thu 3, Fri 4.
const sets = [...upperDay(5), ...upperDay(4), ...upperDay(1)]; // Mon 30, Tue 1, Fri 4 — no leg days
const food = [];
for (let d = 0; d < 7; d++) if (![2, 3, 6].includes(d)) food.push({ at: dayKey(now - d * D), kcal: 2000 + d * 10, protein: d === 0 ? 150 : 100 });
const s = weeklySummary({ id: 'a', name: 'Sara', goal: 'lose', weeklyGoal: 4, planDays: [1, 2, 4, 5], sets, muscleOf, regions: reg,
  food, target: { kcal: 2000, protein: 140 }, weightPerWeek: -0.4, signals: { sleepH: 6.2, rough: 1, mornings: 4 }, care: null, lastSeen: now - 3600e3 }, { now });
check('training: "Trained 3 of 4 planned days."', line(s, 'training')?.text === 'Trained 3 of 4 planned days.', line(s, 'training')?.text);
// 13 Dec 2026 review (coach.md C4): a planned day with nothing logged is "not logged", never "missed".
check('…facts list the planned and the unlogged day', line(s, 'training').facts.some(([k, v]) => k === 'Planned days not logged' && v === 'Thu 3') && !JSON.stringify(line(s, 'training').facts).includes('missed'), JSON.stringify(line(s, 'training').facts));
check('…one short is a warning, not red', line(s, 'training').level === 'warn');
check('skipped: "Skipped 2 leg days."', line(s, 'skip-legs')?.text === 'Skipped 2 leg days.', line(s, 'skip-legs')?.text);
check('…upper body was done, so no upper line', !line(s, 'skip-upper'));
check('food: "No food logged on 3 days." with the days named', line(s, 'food')?.text === 'No food logged on 3 days.' && line(s, 'food').facts.some(([k, v]) => k === 'Not logged' && /Thu 3/.test(v)), JSON.stringify(line(s, 'food')));
check('protein: under target on 3 of 4 logged days (90% rule)', line(s, 'protein')?.text === 'Protein under target on 3 of 4 logged days.', line(s, 'protein')?.text);
check('…each day\'s grams are behind the line', line(s, 'protein').facts.filter(([k]) => /^\w{3} \d+$/.test(k)).length === 4);
check('calories: within 10% on all 4', line(s, 'kcal')?.text === 'Calories within 10% of target on 4 of 4 logged days.', line(s, 'kcal')?.text);
check('weight: on track for fat loss at -0.4 kg/week', line(s, 'weight')?.text === 'Weight trend on track for fat loss (-0.4 kg/week).' && line(s, 'weight').level === 'good', line(s, 'weight')?.text);
check('sleep: "Sleep averaged 6.2 h (under 7 h)."', line(s, 'sleep')?.text === 'Sleep averaged 6.2 h (under 7 h).', line(s, 'sleep')?.text);
check('no check-in, pain or habits data → no such lines (nothing guessed)', !line(s, 'checkin') && !line(s, 'pain') && !line(s, 'habits'));
check('opened today → no "quiet" line', !line(s, 'seen'));
check('headline is three lines, most important first', s.headline.split('. ').length >= 3 && /Trained 3 of 4|Skipped 2 leg/.test(s.headline), s.headline);

// Missing data: said as missing.
const empty = weeklySummary({ id: 'b', name: 'New', lastSeen: null }, { now });
check('no sets, no goal: "No training logged."', line(empty, 'training')?.text === 'No training logged.');
check('no food at all: "No food logged this week."', line(empty, 'food')?.text === 'No food logged this week.');
check('no weigh-ins: says so', line(empty, 'weight')?.text === 'No weight trend yet (not enough weigh-ins).');
check('no sleep: "No sleep logged."', line(empty, 'sleep')?.text === 'No sleep logged.');
// 17 Dec 2026 (QK master prompt rev 3, section C): deliberate change. Was a red "Has not opened the app yet." line.
check('never opened: a plain, neutral line (not red)', line(empty, 'seen')?.level === 'info' && line(empty, 'seen')?.text === 'Nothing recorded yet.');

// Optional fields from other features are read when present.
const opt = weeklySummary({ id: 'c', name: 'Omar', weeklyGoal: 3, sets: [...legDay(1), { at: at(2), ex: 'squat', name: 'Back Squat', pain: true, joint: 'knee' }], lastSeen: now,
  checkin: { note: 'Cousin\'s shaadi all week', reasons: ['shaadi', 'travelling'], at: at(1) }, painFlags: [{ at: at(3), ex: 'Bench', joint: 'shoulder' }],
  habitStats: { per: [{ label: 'Walk 8,000 steps', done: 5, possible: 7 }, { label: 'In bed by 23:00', done: 2, possible: 7 }], done: 7, possible: 14, rate: 50, streak: 0 } }, { now });
check('pain flags from sets and from a list: 2 times, joints named', line(opt, 'pain')?.text === 'Pain flagged 2 times: shoulder (Bench), knee (Back Squat).' && line(opt, 'pain').level === 'bad', line(opt, 'pain')?.text);
check('check-in note shown with reasons, the note behind it', line(opt, 'checkin')?.text === 'Week marked: shaadi, travelling.' && line(opt, 'checkin').facts.some(([k, v]) => k === 'Note' && v === 'Cousin\'s shaadi all week'), line(opt, 'checkin')?.text);
// 13 Dec 2026 review (coach.md C2): the client's own words stay in the facts (one tap), never in the line text, which can
// go to the optional rewording service.
check('a note with no reasons: the line says there is a note, the words are behind it', (() => { const l = line(weeklySummary({ checkin: { note: 'Felt flat', at: at(1) }, lastSeen: now }, { now }), 'checkin'); return l?.text === 'Left a check-in note (tap to read).' && l.facts.some(([k, v]) => k === 'Note' && v === 'Felt flat'); })());
check('habits: "Habits done 7 of 14 (50%)."', line(opt, 'habits')?.text === 'Habits done 7 of 14 (50%).', line(opt, 'habits')?.text);
check('…each habit\'s count behind it', line(opt, 'habits').facts[1][1] === '2 of 7');
check('weight goal "muscle" +0.8 → warning', line(weeklySummary({ goal: 'muscle', weightPerWeek: 0.8, lastSeen: now }, { now }), 'weight').level === 'warn');
check('no plan days: weekly goal is the plan', line(weeklySummary({ weeklyGoal: 3, sets: legDay(1), lastSeen: now }, { now }), 'training').text === 'Trained 1 of 3 planned days.');
check('a set from 8 days ago does not count', line(weeklySummary({ weeklyGoal: 3, sets: legDay(8), lastSeen: now }, { now }), 'training').text === 'Trained 0 of 3 planned days.');
check('today planned but not yet trained is not counted as missed', (() => { const sat = weeklySummary({ planDays: [6], sets: [], lastSeen: now }, { now }); return line(sat, 'training').text === 'Trained 0 days; no planned day has passed yet.'; })());

// Nutrition check-in note and food patterns (food_week from the nutrition work), read when present.
import { inputFor } from '../js/coach-summary.js';
const fw = { checkin: { last: { kind: 'unusual', day: '2026-12-04', note: { reasons: ['travel', 'period'], labels: ['travelling'], text: 'Away for work', at: new Date(at(1)).toISOString() } }, note: null },
  patterns: [{ tag: 'late', label: 'Late dinners', outcome: 'sleep', line: 'Dinner after 10 pm on 3 nights; those nights you slept less.' }, { tag: 'out', label: 'Eating out', outcome: 'weight', line: 'Weeks with 4+ meals out: weight up.' }] };
const nIn = inputFor({ id: 'n', name: 'Nida', food_week: fw }, { name: 'Nida', lastSeen: now }, { sets: [], food: [], checks: [] });
const ns = weeklySummary(nIn, { now });
check('nutrition check-in note: "Week marked: travelling — targets held."', line(ns, 'checkin')?.text === 'Week marked: travelling — targets held.', line(ns, 'checkin')?.text);
check('…the note text and reasons behind it; "period" never shown', line(ns, 'checkin').facts.some(([k, v]) => k === 'Note' && v === 'Away for work') && !JSON.stringify(ns).includes('period'));
check('food patterns: count on the line, each pattern line in the detail', line(ns, 'patterns')?.text === '2 food patterns found in their logs.' && line(ns, 'patterns').facts[0][0] === 'Late dinners' && /slept less/.test(line(ns, 'patterns').facts[0][1]), JSON.stringify(line(ns, 'patterns')));
const open1 = weeklySummary(inputFor({ id: 'o', food_week: { checkin: { note: { reasons: ['sick'], labels: ['sick'], text: '', at: new Date(at(0)).toISOString() }, last: null } } }, { lastSeen: now }, { sets: [], food: [], checks: [] }), { now });
check('week still open: "Week marked: sick." (no "held" claimed), last can be null', line(open1, 'checkin')?.text === 'Week marked: sick.', line(open1, 'checkin')?.text);
check('no food_week at all: no check-in or pattern line', (() => { const z = weeklySummary(inputFor({ id: 'z' }, { lastSeen: now }, { sets: [], food: [], checks: [] }), { now }); return !line(z, 'checkin') && !line(z, 'patterns'); })());

// Sleep against the client's usual (profiles.sleep from js/signals.js sleepBaseline).
const card = (d, h) => ({ at: at(d, 7), sleepH: h });
const nights = [...[0, 1, 2, 3, 4].map(d => card(d, 6)), ...Array.from({ length: 15 }, (_, i) => card(8 + i, 7.5))];
const bl = sleepBaseline({ readiness: [...nights, card(1, 5) /* earlier card the same day */, { at: at(1, 9), sleepH: 6 }, card(40, 9) /* too old */] }, now);
check('sleepBaseline: 5 nights this week, 20 in 28 days, one per day, old cards out', bl.n7 === 5 && bl.n28 === 20 && bl.avg7 === 6 && bl.avg28 === 7.13, JSON.stringify(bl));
check('sleepBaseline: nothing logged → null', sleepBaseline({ readiness: [] }, now) === null && sleepBaseline({}, now) === null);
const sl = b => line(weeklySummary({ id: 'q', sleep: b, lastSeen: now }, { now }), 'sleep-usual');
check('slept less than usual: 6 h vs 7.1 h (68 min gap)', sl(bl)?.text === 'Slept less than usual: 6 h a night vs 7.1 h over 4 weeks.' && sl(bl).level === 'warn' && sl(bl).facts.some(([k, v]) => k === 'Difference' && v === '68 min a night'), JSON.stringify(sl(bl)));
check('slept more than usual: 8 h vs 7.5 h (exactly 30 min counts)', sl({ avg7: 8, n7: 4, avg28: 7.5, n28: 12 })?.text === 'Slept more than usual: 8 h a night vs 7.5 h over 4 weeks.', JSON.stringify(sl({ avg7: 8, n7: 4, avg28: 7.5, n28: 12 })));
check('gap under 30 min → no line', !sl({ avg7: 7, n7: 6, avg28: 7.48, n28: 20 }));
check('fewer than 4 nights this week → no line', !sl({ avg7: 5, n7: 3, avg28: 7.5, n28: 20 }));
check('fewer than 4 nights in 28 days → no line', !sl({ avg7: 5, n7: 3, avg28: 5, n28: 3 }) && !sl({ avg7: 5, n7: 4, avg28: 7, n28: 3 }));
check('no baseline synced → no line', !sl(null) && !sl(undefined));

// Ranking: needs attention first.
const ranked = rankSummaries([s, empty, opt, weeklySummary({ id: 'd', name: 'Ace', weeklyGoal: 1, sets: legDay(0), food: [{ at: dayKey(now), kcal: 2000, protein: 150 }], target: { protein: 140, kcal: 2000 }, weightPerWeek: 0, signals: { sleepH: 8 }, lastSeen: now }, { now })]);
// 17 Dec 2026 (section C): deliberate change. "Never opened" is no longer a red line, so it no longer jumps the queue on
// its own; ranking still puts the most to look at first and the best week last.
check('rank: most to look at first, best week last', ranked.every((r, i) => !i || ranked[i - 1].score >= r.score) && ranked[ranked.length - 1].id === 'd', ranked.map(r => `${r.id}:${r.score}`).join(' '));
check('same input → same output (deterministic)', JSON.stringify(weeklySummary({ id: 'a', sets, food, lastSeen: now }, { now })) === JSON.stringify(weeklySummary({ id: 'a', sets, food, lastSeen: now }, { now })));
const banned = /accurate|validated|approved|unlock|elevate|revolutionis|game-changer|guarantee/i;
check('no banned or promise words in any line', ![s, empty, opt, weeklySummary({ sleep: bl, lastSeen: now }, { now })].some(x => x.lines.some(l => banned.test(l.text))));

if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('weekly-summary: all pass');
