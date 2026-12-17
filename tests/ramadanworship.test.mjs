// Ramadan worship (js/ramadanworship.js): khatam planner, day count and duas, private check-in, training time.
// Run: node tests/ramadanworship.test.mjs
import { readFileSync } from 'node:fs';
import * as W from '../js/ramadanworship.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const json = p => JSON.parse(readFileSync(new URL(`../data/quran/${p}`, import.meta.url), 'utf8'));
const at = (y, m, d, h = 9, mi = 0) => new Date(y, m - 1, d, h, mi).getTime();
const T = json('pages.json');

// Page table matches the bundled surahs
check('604 pages, 30 juz', T.pages.length === 604 && T.juz.length === 30);
check('page 1 is Al-Fatiha 1:1, page 2 is Al-Baqarah 2:1', W.pageStart(T, 1).s === 1 && W.pageStart(T, 2).s === 2 && W.pageStart(T, 2).a === 1);
const s18 = json('018.json').ayahs, a10 = s18[9];
check('page of 18:10 matches the bundled data', W.pageOf(T, 18, 10) === a10.page, `${W.pageOf(T, 18, 10)} vs ${a10.page}`);
check('every page start is a real verse on that page', T.pages.every(([s, a], i) => { const v = json(`${String(s).padStart(3, '0')}.json`).ayahs[a - 1]; return v && v.page === i + 1; }));
check('juz 30 starts on page 582, page 581 is juz 29', W.juzOf(T, 582) === 30 && W.juzOf(T, 581) === 29);
check('juz label for a range', W.juzLabel(T, 20, 23) === 'Juz 1–2' && W.juzLabel(T, 2, 21) === 'Juz 1');

// Khatam: 30 days, read on schedule, finishes exactly on day 30
let plan = W.newPlan({ days: 30, now: at(2027, 2, 8) }), t = at(2027, 2, 8), total = 0, last;
for (let d = 0; d < 30; d++) {
  const now = at(2027, 2, 8 + d), p = W.todayPortion(plan, now);
  if (d === 0) check('day 1 is about 20 pages', p.day === 1 && p.from === 1 && p.pages >= 19 && p.pages <= 21, `${p.from}-${p.to}`);
  total += p.pages; plan = W.markRead(plan, p.to, now); last = p;
}
check('on schedule: every page read once, ends on page 604 on day 30', total === 604 && last.to === 604 && last.day === 30);
check('after the last page the plan is finished', W.todayPortion(plan, at(2027, 3, 10)).finished && /whole Quran/.test(W.planLine(W.todayPortion(plan, at(2027, 3, 10)))));

// Missed days spread over the days left, never all at once, never past 604
plan = W.newPlan({ days: 30, now: at(2027, 2, 8) });
plan = W.markRead(plan, 20, at(2027, 2, 8));
const p4 = W.todayPortion(plan, at(2027, 2, 11)); // days 2 and 3 skipped
check('after two quiet days the portion grows only a little', p4.from === 21 && p4.pages <= 23 && p4.daysLeft === 27, `${p4.pages} pages`);
check('plan line never mentions missing or behind', !/miss|behind|late|streak|catch up|fail/i.test(W.planLine(p4)), W.planLine(p4));
const pEnd = W.todayPortion(W.newPlan({ days: 30, now: at(2027, 2, 8) }), at(2027, 3, 9)); // day 30 with nothing read
check('last day takes the rest', pEnd.to === 604 && pEnd.daysLeft === 1);
const pOver = W.todayPortion(W.newPlan({ days: 30, now: at(2027, 2, 8) }), at(2027, 3, 20));
check('past the end: keeps the plan\'s pace, no huge day', pOver.pages === Math.ceil(604 / 30) && /own pace/.test(W.planLine(pOver)));
check('markRead never moves backwards, unmark only touches today', (() => { let q = W.markRead(W.newPlan({ now: at(2027, 2, 8) }), 30, at(2027, 2, 8)); q = W.markRead(q, 10, at(2027, 2, 8)); const a = W.reached(q) === 30; q = W.markRead(q, 45, at(2027, 2, 9)); q = W.unmarkTo(q, 20, at(2027, 2, 9)); return a && W.reached(q) === 30; })());
check('reading part of the portion shows the next page', (() => { const q = W.markRead(W.newPlan({ now: at(2027, 2, 8) }), 8, at(2027, 2, 8)), p = W.todayPortion(q, at(2027, 2, 8, 20)); return p.readToday === 8 && p.next === 9 && !p.doneToday; })());

// Split around the five prayers
const sp = W.splitAroundPrayers(101, 120);
check('20 pages → 4 after each prayer, contiguous', sp.length === 5 && sp.every(x => x.to - x.from === 3) && sp[0].from === 101 && sp[4].to === 120 && sp[0].label === 'After Fajr');
const sp2 = W.splitAroundPrayers(1, 3);
check('3 pages → only three pieces, earliest prayers first', sp2.length === 3 && sp2.map(x => x.after).join() === 'fajr,dhuhr,asr');
check('22 pages → extra pages go to the earlier prayers', W.splitAroundPrayers(1, 22).map(x => x.to - x.from + 1).join() === '5,5,4,4,4');

// Ramadan day count
const R = { start: at(2027, 2, 8, 0), until: at(2027, 2, 8, 0) + 30 * 864e5 };
check('day 1 · 29 days left', W.ramadanDay(R, at(2027, 2, 8)).label === 'Day 1 of Ramadan · 29 days left');
check('day 12 · 18 days left', W.ramadanDay(R, at(2027, 2, 19)).label === 'Day 12 of Ramadan · 18 days left');
check('day 29 says Eid comes with the moon (29 or 30 days)', /new moon/.test(W.ramadanDay(R, at(2027, 3, 8)).label));
check('older profiles without start: counts from until − 30 days', W.ramadanDay({ until: at(2027, 3, 10, 14) }, at(2027, 2, 8)).day === 1);
check('last ten nights start at Maghrib on day 20', !W.ramadanDay(R, at(2027, 2, 27, 12)).lastTen && W.ramadanDay(R, at(2027, 2, 27, 19), { afterMaghrib: true }).lastTen && W.ramadanDay(R, at(2027, 2, 28)).lastTen);

// Duas
const mg = new Date(at(2027, 2, 19, 18, 20));
check('iftar dua from 30 min before Maghrib to an hour after', W.duaNow(W.ramadanDay(R, mg), at(2027, 2, 19, 17, 55), mg)?.id === 'iftar' && W.duaNow(W.ramadanDay(R, mg), at(2027, 2, 19, 19, 15), mg)?.id === 'iftar' && W.duaNow(W.ramadanDay(R, mg), at(2027, 2, 19, 13), mg) === null);
const d25 = W.ramadanDay(R, at(2027, 3, 4, 13));
check('in the last ten, the Laylat al-Qadr dua outside iftar time', W.duaNow(d25, at(2027, 3, 4, 13), mg)?.id === 'qadr');
check('every dua has Arabic, transliteration, English and a source', Object.values(W.DUAS).every(d => /[ء-ي]/.test(d.ar) && d.tr && d.en && d.source));
check('sources: Abu Dawud 2357, Tirmidhi 3513', /Abi Dawud 2357/.test(W.DUAS.iftar.source) && /Tirmidhi 3513/.test(W.DUAS.qadr.source));
check('Eid shows for three days after a full month', W.eidOn(R, R.until + 3600e3) && !W.eidOn(R, R.until + 4 * 864e5) && !W.eidOn(R, R.until - 1));
check('no Eid if Ramadan mode was switched off early', !W.eidOn({ start: R.start, until: at(2027, 2, 14) }, at(2027, 2, 14, 12)));

// Check-in: private, today only, no streaks
let log = W.toggleCheck({}, 'fasted', at(2027, 2, 8));
log = W.toggleCheck(log, 'fajr', at(2027, 2, 8)); log = W.toggleCheck(log, 'fajr', at(2027, 2, 8));
check('toggle on and off', log['2027-02-08'].fasted && !log['2027-02-08'].fajr);
check('unknown ids are ignored', W.toggleCheck(log, 'zakat', at(2027, 2, 8)) === log);
check('old days are dropped after 60 days', !W.toggleCheck(log, 'quran', at(2027, 5, 1))['2027-02-08']);
check('nine items: fasted, five prayers, Quran, taraweeh, charity', W.CHECKS.map(c => c.id).join() === 'fasted,fajr,dhuhr,asr,maghrib,isha,quran,taraweeh,charity');
const lines = [W.checkLine({}), W.checkLine({ fasted: true }), W.planLine(p4)];
check('no streak or guilt wording anywhere', !lines.some(l => /streak|miss|behind|should|must|fail|broke/i.test(l)), lines.join(' | '));

// Training time
const tw = W.trainingWindow({ maghrib: new Date(at(2027, 2, 19, 18, 20)), isha: new Date(at(2027, 2, 19, 20, 20)) });
check('Isha two hours after Maghrib: train in the iftar window', tw.kind === 'iftar' && new Date(tw.from).getHours() === 19 && /taraweeh/.test(tw.line));
const tw2 = W.trainingWindow({ maghrib: new Date(at(2027, 2, 19, 18, 20)), isha: new Date(at(2027, 2, 19, 19, 35)) });
check('Isha soon after Maghrib (UAE): light session after taraweeh', tw2.kind === 'taraweeh' && /8:35 pm/.test(tw2.line), tw2.line);
check('no prayer times: no suggestion', W.trainingWindow(null) === null);

// No health claims or fiqh rulings in any text
const all = JSON.stringify(W.DUAS) + lines.join() + tw.line + tw2.line;
check('no health claims, rulings or banned words', !/\b(cure|heal|detox|burn fat|weight loss|obligatory|haram|invalid|must fast|breaks the fast|zakat|unlock|elevate)\b/i.test(all));

if (fails) { console.log(`\n${fails} failed`); process.exit(1); }
console.log('\nramadanworship: all passed');
