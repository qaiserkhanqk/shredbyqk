// Daily name of Allah card (js/dailyname.js). Run: node tests/dailyname.test.mjs
import { readFileSync } from 'node:fs';
import { NAMES, VERSES, SOURCE_NOTE, dayNumber, pickForDay, notifyDue, notificationText } from '../js/dailyname.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const surah = s => JSON.parse(readFileSync(new URL(`../data/quran/${String(s).padStart(3, '0')}.json`, import.meta.url), 'utf8'));

// The list
check('exactly 99 names, numbered 1…99', NAMES.length === 99 && NAMES.every((x, i) => x.n === i + 1));
check('every name has Arabic, transliteration, meaning and a line', NAMES.every(x => /[ء-ي]/.test(x.ar) && x.tr && x.en && x.help.length > 20));
check('no duplicate Arabic or transliteration', new Set(NAMES.map(x => x.ar)).size === 99 && new Set(NAMES.map(x => x.tr)).size === 99);
check('the list starts Ar-Rahman, Ar-Rahim and ends As-Sabur (at-Tirmidhi 3507 order)', NAMES[0].tr === 'Ar-Rahman' && NAMES[1].tr === 'Ar-Rahim' && NAMES[98].tr === 'As-Sabur');
check('landmarks in the list: 17 Ar-Razzaq, 63 Al-Qayyum, 84 Malik al-Mulk, 93 An-Nur', NAMES[16].tr === 'Ar-Razzaq' && NAMES[62].tr === 'Al-Qayyum' && NAMES[83].tr === 'Malik al-Mulk' && NAMES[92].tr === 'An-Nur');
check('Arabic names carry the definite article (except the two compound names)', NAMES.filter(x => !/^ال/.test(x.ar)).map(x => x.n).join() === '84,85');
check('lines stay short enough for a small card', NAMES.every(x => x.help.length <= 110), NAMES.filter(x => x.help.length > 110).map(x => x.tr).join(' '));
check('source cites at-Tirmidhi 3507 and Saheeh International', /Tirmidhi 3507/.test(SOURCE_NOTE) && /Saheeh International/.test(SOURCE_NOTE));
// No health or medical claims, and none of the banned marketing words.
const banned = /\b(cure|cures|heal|heals|healing|treat|treats|prevent|disease|illness|weight loss|unlock|elevate|revolutionise|game-changer)\b/i;
check('no health claims or banned words in any line', !NAMES.some(x => banned.test(x.help) || banned.test(x.en)), NAMES.filter(x => banned.test(x.help)).map(x => x.tr).join(' '));

// Verses: references into the bundled Quran (Saheeh International), short ones only
const bad = VERSES.filter(({ s, a }) => !surah(s).ayahs[a - 1]);
check('every verse reference exists in data/quran', !bad.length, bad.map(v => `${v.s}:${v.a}`).join(' '));
check('no duplicate verse references', new Set(VERSES.map(v => `${v.s}:${v.a}`)).size === VERSES.length);
const long = VERSES.filter(({ s, a }) => surah(s).ayahs[a - 1].en.length > 200);
check('verses are short (English ≤ 200 characters)', !long.length, long.map(v => `${v.s}:${v.a}`).join(' '));
check('the bundled translation is Saheeh International', /Saheeh International/.test(readFileSync(new URL('../data/quran/index.json', import.meta.url), 'utf8')));

// Day → entry
const d = (y, m, day, h = 9) => new Date(y, m - 1, day, h);
check('same name all day (00:01 and 23:59)', pickForDay(d(2026, 12, 4, 0)).name.n === pickForDay(new Date(2026, 11, 4, 23, 59)).name.n);
check('a new name tomorrow', pickForDay(d(2026, 12, 5)).name.n === pickForDay(d(2026, 12, 4)).name.n % 99 + 1);
const seen = new Set(); for (let i = 0; i < 99; i++) seen.add(pickForDay(new Date(2026, 0, 1 + i, 9)).name.n);
check('99 days in a row show all 99 names', seen.size === 99);
check('the cycle repeats after 99 days', pickForDay(new Date(2026, 0, 1, 9)).name.n === pickForDay(new Date(2026, 0, 100, 9)).name.n);
check('a verse is picked every day', [0, 1, 2, 30].every(i => pickForDay(new Date(2026, 0, 1 + i)).verse.s > 0));
check('day number counts local calendar days (DST-safe)', dayNumber(new Date(2026, 2, 29, 12)) - dayNumber(new Date(2026, 2, 28, 12)) === 1 && dayNumber(new Date(2026, 9, 25, 12)) - dayNumber(new Date(2026, 9, 24, 12)) === 1);

// Morning notification
const today = dayNumber(d(2026, 12, 4));
check('off unless switched on', !notifyDue({ now: d(2026, 12, 4, 7), enabled: false }));
check('due at 7am when on and not yet sent', notifyDue({ now: d(2026, 12, 4, 7), enabled: true, notifiedOn: today - 1 }));
check('only once a day', !notifyDue({ now: d(2026, 12, 4, 8), enabled: true, notifiedOn: today }));
check('not at night or in the afternoon', !notifyDue({ now: d(2026, 12, 4, 3), enabled: true }) && !notifyDue({ now: d(2026, 12, 4, 13), enabled: true }));
const t = notificationText(pickForDay(d(2026, 12, 4)));
check('notification names the day\'s name and its meaning', t.title.includes(pickForDay(d(2026, 12, 4)).name.tr) && t.body.includes(pickForDay(d(2026, 12, 4)).name.en));

if (fails) { console.log(`\n${fails} failed`); process.exit(1); }
console.log('dailyname: all pass');
