// "Your week" and the mood history (js/mind-week.js, 22 Dec 2026, five-star Mind).
// Run: TZ=Asia/Dubai node tests/mind-week.test.mjs
import * as WK from '../js/mind-week.js';
import * as MD from '../js/mood.js';
let pass = 0, fail = 0;
const ok = (n, c, d) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== undefined ? '  — ' + JSON.stringify(d) : ''}`); };
const at = (day, h = 12) => new Date(`${day}T${String(h).padStart(2, '0')}:00:00`).getTime();
const NOW = at('2026-12-23', 10); // a Wednesday
const e = (day, mood, energy, note) => ({ day, at: at(day), mood, ...(energy ? { energy } : {}), ...(note ? { note } : {}) });

// Week boundaries: Monday to Sunday.
ok('this week starts on Monday', WK.weekStart(NOW) === '2026-12-21');
ok('a Sunday belongs to the week that began the Monday before', WK.weekStart(at('2026-12-27', 23)) === '2026-12-21');
ok('a Monday at 00:30 starts a new week', WK.weekStart(new Date('2026-12-28T00:30:00').getTime()) === '2026-12-28');
ok('one week back', WK.weekStart(NOW, 1) === '2026-12-14');
ok('weeks cross a year end', WK.weekStart(at('2027-01-02')) === '2026-12-28');

// Empty.
const empty = WK.week({}, 0, NOW);
ok('empty: seven days, none logged, one plain line', empty.days.length === 7 && empty.logged === 0 && empty.lines.length === 1 && /No check-ins yet this week/.test(empty.lines[0]), empty.lines);
ok('empty: an earlier week says so without comment', WK.week({}, 2, NOW).lines.join() === 'No check-ins that week.');
ok('empty: days after today are marked as not yet here', empty.days.map(d => +d.future).join('') === '0001111');
ok('empty log reaches back 0 weeks', WK.oldestOffset([], NOW) === 0 && WK.oldestOffset(undefined, NOW) === 0);

// A week with entries.
const S = { moodLog: [e('2026-12-21', 3, 2), e('2026-12-22', 3, 1, 'Long day at work'), e('2026-12-23', 4), e('2026-12-15', 2, 1, 'Slept badly'), e('2026-12-16', 2), e('2026-12-18', 5, 3), e('2026-11-02', 1)],
  calm: [{ at: at('2026-12-22', 21) }, { at: at('2026-12-23', 8), aborted: true }, { at: at('2026-12-16') }],
  reflect: { notes: [{ id: 'a', at: at('2026-12-21'), text: 'x' }], gratitude: [{ day: '2026-12-22', at: at('2026-12-22'), items: ['a'] }] },
  mindPlus: { wind: { nights: { '2026-12-22': ['lights', 'list', 'breathe', 'down'], '2026-12-21': ['lights'] } } } };
const w = WK.week(S, 0, NOW);
ok('this week: three check-ins, in the right days', w.logged === 3 && w.days.map(d => d.mood ?? '-').join('') === '334----', w.days.map(d => d.mood));
ok('this week: words, not numbers', w.days[0].word === 'Okay' && w.days[2].word === 'Good' && w.days[1].energyWord === 'Low' && w.days[2].energyWord === null);
ok('this week: the note is shown on its day', w.days[1].note === 'Long day at work' && w.days[0].note === '');
ok('this week: says how many so far, most often, and the range', w.lines[0] === '3 check-ins so far this week.' && w.lines[1] === 'Most often: Okay (2 days).' && w.lines[2] === 'From Okay (Mon) to Good (Wed).', w.lines);
ok('this week: other Mind practice is counted; a stopped timer and a part-done wind-down are not', w.also.calm === 1 && w.also.notes === 1 && w.also.goodThings === 1 && w.also.wind === 1, w.also);
ok('this week: the "also" line reads naturally', w.lines[3] === 'Also this week: 1 breathing session, 1 journal note, three good things on 1 day and a wind-down on 1 night.', w.lines[3]);
ok('label names the week', w.label === 'This week · 21 to 27 Dec', w.label);
const last = WK.week(S, 1, NOW);
ok('last week: n of 7, range from low to great, label', last.lines[0] === '3 of 7 days checked in.' && last.lines.includes('From Low (Tue) to Great (Fri).') && last.label === 'Last week · 14 to 20 Dec', [last.lines, last.label]);
ok('one check-in: just the day and the word', WK.week({ moodLog: [e('2026-12-21', 2)] }, 0, NOW).lines.join(' | ') === '1 check-in so far this week. | Low on Monday.');
ok('same answer every day: says so once', WK.week({ moodLog: [e('2026-12-21', 4), e('2026-12-22', 4)] }, 0, NOW).lines.includes('Good each time.'));
ok('three-way tie: no "most often" line', !WK.week({ moodLog: [e('2026-12-21', 1), e('2026-12-22', 3), e('2026-12-23', 5)] }, 0, NOW).lines.some(l => /Most often/.test(l)));
ok('a label across two months names both', WK.week({}, 0, at('2026-12-01')).label === 'This week · 30 Nov to 6 Dec', WK.week({}, 0, at('2026-12-01')).label);
ok('how far back the log reaches: 7 weeks', WK.oldestOffset(S.moodLog, NOW) === 7, WK.oldestOffset(S.moodLog, NOW));
ok('a damaged entry (mood 9, or none) is ignored, not drawn', WK.week({ moodLog: [{ day: '2026-12-21', mood: 9 }, { day: '2026-12-22' }, e('2026-12-23', 3)] }, 0, NOW).logged === 1);

// No verdicts: the week is described, never judged. Every sentence the module can make, across many logs.
const all = [];
for (let seed = 0; seed < 400; seed++) {
  const log = []; let x = seed * 7919 + 13;
  for (let i = 0; i < 14; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; if (x % 3) log.push(e(MD.dayKey(NOW - i * 864e5), 1 + (x >> 4) % 5, 1 + (x >> 8) % 3)); }
  for (const off of [0, 1]) all.push(...WK.week({ moodLog: log, calm: S.calm, reflect: S.reflect, mindPlus: S.mindPlus }, off, NOW).lines);
}
const bad = all.filter(l => /\b(good week|bad week|tough|rough|great week|better|worse|improv\w*|declin\w*|should|must|need to|only|just \d|missed|streak|in a row|average|score|depress\w*|anxi\w*|disorder|risk|normal|healthy|unhealthy|concern\w*|warning|accurate|validated|diagnos\w*|treat\w*|cure\w*)\b/i.test(l));
ok(`no verdict, advice, guilt or clinical word in any of ${all.length} generated lines`, bad.length === 0, bad.slice(0, 3));
ok('every line is a full sentence', all.every(l => /^[A-Z0-9].*\.$/.test(l)));

// Removing a note keeps the check-in, so no mood rule can change.
const before = structuredClone(S.moodLog), after = WK.removeNote(S.moodLog, '2026-12-22');
ok('remove note: the words go', !('note' in after.find(x => x.day === '2026-12-22')));
ok('remove note: mood, energy, day and time stay', (() => { const a = after.find(x => x.day === '2026-12-22'), b = before.find(x => x.day === '2026-12-22'); return a.mood === b.mood && a.energy === b.energy && a.at === b.at; })());
ok('remove note: every other day is untouched and the input is not changed', JSON.stringify(S.moodLog) === JSON.stringify(before) && after.length === before.length && after.find(x => x.day === '2026-12-15').note === 'Slept badly');
ok('remove note: a day with no note, or an unknown day, changes nothing', JSON.stringify(WK.removeNote(S.moodLog, '2026-12-21')) === JSON.stringify(before) && JSON.stringify(WK.removeNote(S.moodLog, '1999-01-01')) === JSON.stringify(before));
{ // The rules that read the log give the same answers before and after.
  const low = { moodLog: [0, 1, 2, 3].map(i => ({ day: MD.dayKey(NOW - i * 864e5), at: NOW - i * 864e5, mood: 1, energy: 1, note: 'n' + i })) };
  const cut = { moodLog: WK.removeNote(low.moodLog, MD.dayKey(NOW - 864e5)) };
  ok('remove note: the low-mood run, the care card and what a coach may see are identical', JSON.stringify(MD.lowStreak(low.moodLog, NOW)) === JSON.stringify(MD.lowStreak(cut.moodLog, NOW)) && JSON.stringify(MD.careDue(low, NOW)) === JSON.stringify(MD.careDue(cut, NOW)) && JSON.stringify(MD.forSync(low, NOW)) === JSON.stringify(MD.forSync(cut, NOW)) && MD.lowStreak(low.moodLog, NOW).days === 4 && !!MD.careDue(low, NOW), [MD.lowStreak(low.moodLog, NOW), MD.careDue(low, NOW)]);
}

// The person's own copy.
const csv = WK.exportCsv(S).trim().split('\n');
ok('csv: a header and one row per check-in, oldest first', csv.length === 8 && csv[0].startsWith('date,') && csv[1].startsWith('2026-11-02,1,Very low') && csv.at(-1).startsWith('2026-12-23,4,Good'), csv);
ok('csv: notes are included', csv.some(r => r.endsWith(',Long day at work')));
const tricky = WK.exportCsv({ moodLog: [e('2026-12-21', 3, 2, '=HYPERLINK("http://x","y")'), e('2026-12-22', 3, 2, 'a, "b"\nc'), e('2026-12-23', 3, 2, '+1 -2 @x')] });
ok('csv: a note that looks like a formula is made plain text', tricky.includes(`"'=HYPERLINK(""http://x"",""y"")"`) && tricky.includes(`'+1 -2 @x`), tricky);
ok('csv: commas, quotes and line breaks are quoted', tricky.includes('"a, ""b""\nc"'));
const txt = WK.exportText(S, NOW);
ok('text: newest first, with words and notes', txt.indexOf('Wed 23 Dec 2026: Good') < txt.indexOf('Tue 22 Dec 2026: Okay, energy low') && txt.includes('  Long day at work') && txt.includes('Mon 2 Nov 2026: Very low'));
ok('text: says what it is and is not', /my own one-tap answers, not a test result or an assessment/.test(txt) && /7 days\./.test(txt));
ok('empty export is still a valid file', WK.exportCsv({}).split('\n').length === 2 && /0 days\./.test(WK.exportText({}, NOW)));
ok('file names carry the date and no app storage prefix', WK.exportName('csv', NOW) === 'mood-log-2026-12-23.csv' && WK.exportName('txt', NOW) === 'mood-log-2026-12-23.txt');

console.log(fail ? `mind-week: ${fail} of ${pass + fail} FAILED` : `mind-week: all ${pass} pass`);
process.exit(fail ? 1 : 0);
