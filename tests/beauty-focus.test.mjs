// Today's focus for hair and skin, the red-flag sources, and the false-discovery rule for patterns.
// 14 Dec 2026 5/5 work (skin and hair). Run: node tests/beauty-focus.test.mjs
import * as FO from '../js/beauty/focus.js';
import * as PT from '../js/beauty/patterns.js';
import * as H from '../js/hair.js';
import * as R from '../js/skinroutine.js';
import * as K from '../js/skin.js';
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const check = (name, ok, info = '') => { if (ok) pass++; else { fail++; console.log(`FAIL ${name}  — ${typeof info === 'string' ? info : JSON.stringify(info)}`); } };
const DAY = 864e5, NOW = new Date('2026-12-14T10:00:00').getTime();
const key = t => PT.dayKey(t);

/* ---------- gather: unknown stays unknown ---------- */
{
  const g = FO.gather({}, { now: NOW });
  check('empty state: every input is null (unknown), never false', g.sleepPoor === null && g.stress === null && g.waterLow === null && g.glycaemicHigh === null && g.uv === null && g.tempC === null && g.bloods.length === 0, g);
  const f = FO.focus('skin', g), h = FO.focus('hair', { ...g, foodLow: null });
  check('nothing known: no cards at all', f.cards.length === 0 && h.cards.length === 0, [f.cards, h.cards]);
  check('…and what is not known is listed', f.unknown.some(x => /sleep/.test(x)) && f.unknown.some(x => /UV/.test(x)) && h.unknown.some(x => /food/.test(x)), [f.unknown, h.unknown]);
  check('cycle not asked (undefined) is not listed as unknown; null is', !f.unknown.some(x => /cycle/.test(x)) && FO.focus('skin', { ...g, cycle: null }).unknown.some(x => /cycle/.test(x)));
  const old = FO.gather({ readiness: [{ at: NOW - 5 * DAY, sleepQ: 7, sleepH: 4, stress: 7 }] }, { now: NOW });
  check('a check-in from 5 days ago says nothing about today', old.sleepPoor === null && old.stress === null, old);
  const poor = FO.gather({ readiness: [{ at: NOW - DAY, sleepQ: 6, sleepH: 7, stress: 2 }] }, { now: NOW });
  check('poor sleep quality in the last 3 days → sleepPoor', poor.sleepPoor === true && poor.stress === 'ok', poor);
  check('good night → false, not null', FO.gather({ readiness: [{ at: NOW - DAY, sleepQ: 2, sleepH: 8, stress: 2 }] }, { now: NOW }).sleepPoor === false);
  const days = {}; for (let i = 0; i < 5; i++) days[key(NOW - i * DAY)] = { s: 70, l: i < 3 ? 'high' : 'moderate' };
  check('Body stress high on 3 of 5 days → run', FO.gather({ dayBrain: { bodyLoad: { days } } }, { now: NOW }).stress === 'run');
  check('no Body stress history (module absent): falls back to the check-in', FO.gather({ readiness: [{ at: NOW - DAY, sleepQ: 3, stress: 6 }] }, { now: NOW }).stress === 'high');
  const water = {}; for (let i = 1; i <= 10; i++) water[key(NOW - i * DAY)] = i === 1 ? 3 : 8;
  check('water: yesterday well under own usual → low', FO.gather({ food: { water } }, { now: NOW }).waterLow === true);
  const few = {}; for (let i = 1; i <= 4; i++) few[key(NOW - i * DAY)] = 1;
  check('water: fewer than 7 logged days → unknown', FO.gather({ food: { water: few } }, { now: NOW }).waterLow === null);
  const d = new Date(NOW), hour = `${key(NOW)}T${String(d.getHours()).padStart(2, '0')}:00`;
  check('fresh forecast gives the temperature', FO.gather({ weather: { fetchedAt: NOW - 60e3, hours: { [hour]: { t: 38, feels: 41 } } } }, { now: NOW }).tempC === 41);
  check('a forecast older than 3 hours is withheld', FO.gather({ weather: { fetchedAt: NOW - 4 * 3600e3, hours: { [hour]: { t: 38, feels: 41 } } } }, { now: NOW }).tempC === null);
}

/* ---------- blood results: ask your doctor, never iron, never a dose ---------- */
const row = (id, where, rangeSource = 'lab', at = NOW - 30 * DAY) => ({ entry: { id, at }, marker: { name: id }, where, rangeSource });
{
  const g = FO.gather({}, { now: NOW, bloods: [row('ferritin', 'below'), row('vitd', 'below'), row('tsh', 'above'), row('zinc', 'below'), row('ldl', 'above')] });
  check('only ferritin, vitamin D, TSH and zinc are read', g.bloods.map(b => b.id).join() === 'ferritin,vitd,tsh,zinc', g.bloods);
  const hair = FO.focus('hair', g), skin = FO.focus('skin', g);
  check('hair: one "ask your doctor" card per out-of-range marker, first in the list', hair.cards.length === 4 && hair.cards.every(c => c.doctor && /^Ask your doctor/.test(c.title)), hair.cards.map(c => c.id));
  check('skin: zinc only', skin.cards.map(c => c.id).join() === 'blood-zinc', skin.cards.map(c => c.id));
  const all = JSON.stringify([hair, skin]);
  check('ferritin card says no iron tablets', /Do not start iron tablets/.test(hair.cards.find(c => c.id === 'blood-ferritin').text));
  check('no dose, no "take", no mg/IU anywhere', !/\b\d+\s?(mg|mcg|µg|IU)\b|\btake (iron|zinc|vitamin)|\bsupplement with\b/i.test(all));
  check('no diagnosis or cause wording', !/you have|diagnos|\bcure|\btreat|deficien|caused by|is why/i.test(all), all.match(/you have|diagnos|\bcure|\btreat|deficien|caused by|is why/i));
  check('in range → no card', FO.focus('hair', FO.gather({}, { now: NOW, bloods: [row('ferritin', 'within')] })).cards.length === 0);
  check('no range at all → no card', FO.focus('hair', FO.gather({}, { now: NOW, bloods: [row('ferritin', null, 'none')] })).cards.length === 0);
  check('a result over a year old → no card', FO.focus('hair', FO.gather({}, { now: NOW, bloods: [row('ferritin', 'below', 'lab', NOW - 400 * DAY)] })).cards.length === 0);
  check('typical range is said to be typical, not the lab\'s', /typical adult range/.test(FO.focus('hair', FO.gather({}, { now: NOW, bloods: [row('ferritin', 'below', 'typical')] })).cards[0].text));
  check('under 18: no blood cards', FO.focus('hair', { ...g, minor: true }).cards.length === 0);
}

/* ---------- adaptive cards ---------- */
{
  const base = { sleepPoor: null, stress: null, waterLow: null, glycaemicHigh: null, dairyHigh: null, uv: null, tempC: null, bloods: [] };
  const ids = (k, x) => FO.focus(k, { ...base, ...x }).cards.map(c => c.id);
  check('skin: UV 9 → SPF 50 card, strong evidence, first', (() => { const f = FO.focus('skin', { ...base, uv: 9, sleepPoor: true }); return f.cards[0].id === 'sun' && f.cards[0].level === 'strong' && /SPF 50/.test(f.cards[0].title); })());
  check('skin: UV 1 → no sun card', !ids('skin', { uv: 1 }).includes('sun'));
  check('skin: week before her period → cycle card', ids('skin', { cycle: { day: null, daysToNext: 4 } }).includes('cycle'));
  check('skin: 12 days to go → no cycle card', !ids('skin', { cycle: { day: null, daysToNext: 12 } }).includes('cycle'));
  check('skin: sugar card needs BOTH a breakouts concern and a high recent intake', ids('skin', { acne: true, glycaemicHigh: true }).includes('gl') && !ids('skin', { acne: false, glycaemicHigh: true }).includes('gl') && !ids('skin', { acne: true, glycaemicHigh: null }).includes('gl'));
  check('skin: water card says the evidence is weak', /weak/.test(FO.focus('skin', { ...base, waterLow: true }).cards[0].text));
  check('hair: low food → eat enough; iron-food card not doubled up', ids('hair', { foodLow: true, losing: true }).join() === 'eat');
  check('hair: first week of cycle → iron-rich FOOD, marked as judgement', (() => { const c = FO.focus('hair', { ...base, cycle: { day: 3, daysToNext: null } }).cards[0]; return c.id === 'ironFood' && c.basis === 'J' && /No iron tablets/.test(c.text); })());
  check('hair: stress run → shedding-after-stress card', ids('hair', { stress: 'run' }).includes('stress'));
  check('hair: poor sleep card admits no study', /No study/.test(FO.focus('hair', { ...base, sleepPoor: true }).cards[0].text) && FO.focus('hair', { ...base, sleepPoor: true }).cards[0].level === 'none');
  check('hair: very high UV → cover card; moderate UV → none', ids('hair', { uv: 9 }).includes('sun') && !ids('hair', { uv: 4 }).includes('sun'));
  check('never more than 4 cards', FO.focus('skin', { ...base, uv: 9, cycle: { daysToNext: 2 }, acne: true, glycaemicHigh: true, dairyHigh: true, sleepPoor: true, stress: 'run', tempC: 40, waterLow: true }).cards.length === 4);
  const every = [FO.focus('skin', { ...base, uv: 9, cycle: { daysToNext: 2 }, acne: true, glycaemicHigh: true, dairyHigh: true }), FO.focus('skin', { ...base, sleepPoor: true, stress: 'run', tempC: 40, waterLow: true }), FO.focus('hair', { ...base, stress: 'run', foodLow: true, uv: 9, tempC: 40 }), FO.focus('hair', { ...base, losing: true, sleepPoor: true })];
  const cards = every.flatMap(f => f.cards);
  check('every card has a level, a source and a basis R / C / J', cards.length >= 12 && cards.every(c => c.levelLabel && c.source && ['R', 'C', 'J'].includes(c.basis)), cards.filter(c => !c.source).map(c => c.id));
  check('a judgement card never claims a study', cards.filter(c => c.basis === 'J').every(c => /Our judgement|found no link/.test(c.source)), cards.filter(c => c.basis === 'J').map(c => c.source));
  check('every research source carries a PMID', cards.filter(c => c.basis === 'R').every(c => /PMID \d{7,8}/.test(c.source)));
  const words = JSON.stringify(every);
  check('wording: no banned or promise words', !/diagnos|\bcure|\btreat|validated|accurate|optimal|will (clear|fix|stop|grow)|guarantee|unlock|elevate/i.test(words), words.match(/diagnos|\bcure|\btreat|validated|accurate|optimal|will (clear|fix|stop|grow)|guarantee/i));
  check('honest lines: water and "cleanses pores" are said to be unsupported', FO.HONEST.skin.some(x => /water/.test(x) && /weak/.test(x)) && FO.HONEST.skin.some(x => /cleanses/.test(x)) && FO.HONEST.hair.some(x => /water/.test(x)));
}

/* ---------- red flags: every line has a source; wording sends to a dermatologist ---------- */
{
  check('every hair doctor line has a source', Object.keys(H.DOCTOR_LINES).every(k => FO.RED_FLAG_SOURCES.hair[k]?.source), Object.keys(H.DOCTOR_LINES).filter(k => !FO.RED_FLAG_SOURCES.hair[k]));
  check('every skin doctor line has a source (Skin log and Skin routine)', K.SEE_A_DOCTOR_KEYS.length === K.SEE_A_DOCTOR.length && R.RED_FLAG_KEYS.length === R.RED_FLAGS.length && [...K.SEE_A_DOCTOR_KEYS, ...R.RED_FLAG_KEYS].every(k => FO.RED_FLAG_SOURCES.skin[k]?.source));
  check('the changing-mole line rests on the ABCDE paper', /15585738/.test(FO.RED_FLAG_SOURCES.skin.mole.source) && /mole/i.test(K.SEE_A_DOCTOR[0]) && /mole/i.test(R.RED_FLAGS[0]));
  check('patchy hair loss rests on a cited review', /29241771/.test(FO.RED_FLAG_SOURCES.hair.patches.source));
  check('"see a dermatologist", and the app says it cannot tell what it is', /dermatologist/.test(FO.SEE_WHO) && /cannot tell/.test(FO.SEE_WHO));
  check('convention lines are labelled as convention', Object.values({ ...FO.RED_FLAG_SOURCES.hair, ...FO.RED_FLAG_SOURCES.skin }).filter(x => x.basis === 'C').every(x => /convention/.test(x.source)));
  check('no condition is named in a doctor line', !/alopecia|melanoma|cancer|PCOS|eczema|psoriasis|thyroid disease/i.test(JSON.stringify([H.DOCTOR_LINES, K.SEE_A_DOCTOR, R.RED_FLAGS])));
  for (const f of ['hair-ui.js', 'skin-ui.js', 'skinroutine-ui.js']) check(`${f} shows the dermatologist line and the sources`, /FO\.SEE_WHO/.test(readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8')) && /RED_FLAG_SOURCES|srcOf/.test(readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8')));
}

/* ---------- false-discovery rule (Benjamini–Hochberg) ---------- */
{
  check('permP: identical groups → 1', PT.permP([5, 5, 5], [5, 5, 5]) === 1);
  check('permP: exact value for 3 v 3 fully separated = 2/20', Math.abs(PT.permP([1, 2, 3], [7, 8, 9]) - 0.1) < 1e-9, PT.permP([1, 2, 3], [7, 8, 9]));
  check('permP: empty side → 1', PT.permP([], [1, 2]) === 1);
  check('permP: large samples (approximation) agree in direction', PT.permP(Array.from({ length: 30 }, (_, i) => i), Array.from({ length: 30 }, (_, i) => i + 40)) < 0.001 && PT.permP(Array.from({ length: 30 }, (_, i) => i), Array.from({ length: 30 }, (_, i) => i + 0.5)) > 0.5);
  check('fisherP: 5/5 v 0/5 = 2/252', Math.abs(PT.fisherP(5, 5, 0, 5) - 2 / 252) < 1e-9, PT.fisherP(5, 5, 0, 5));
  check('fisherP: equal rates → 1', Math.abs(PT.fisherP(2, 4, 2, 4) - 1) < 1e-9);
  check('bhThreshold: textbook case', PT.bhThreshold([0.01, 0.02, 0.03, 0.5], 0.05) === 0.03 && PT.bhThreshold([0.04, 0.5], 0.05) === 0, [PT.bhThreshold([0.01, 0.02, 0.03, 0.5], 0.05), PT.bhThreshold([0.04, 0.5], 0.05)]);
  check('bhThreshold: counting untested comparisons makes it stricter', PT.bhThreshold([0.03], 0.05, 1) === 0.03 && PT.bhThreshold([0.03], 0.05, 4) === 0);
  check('q is 0.05, the same as the daily brain', PT.FDR_Q === 0.05 && /fdrQ:\s*0\.05/.test(readFileSync(new URL('../js/brain-patterns.js', import.meta.url), 'utf8')));

  // patternLinks: a 3 v 3 split can never be "clear" (its smallest possible p is 0.1), however big the gap looks.
  const signs = [{ id: 'red', label: 'Redness' }];
  const rows = (n, gap) => [...Array(2 * n)].map((_, i) => ({ at: NOW - (2 * n - i) * 3 * DAY, key: key(NOW - (2 * n - i) * 3 * DAY), values: { red: i < n ? 20 + (i % 3) : 20 + gap + (i % 3) }, factors: { glycaemic: i < n ? 10 + i : 100 + i, dairy: null, water: null, sleep: null, training: null } }));
  const small = PT.patternLinks(rows(3, 40), signs).find(l => l.factor === 'glycaemic');
  check('3 checks a side: big gap, but NOT called clear', small && small.big === true && small.clear === false && /no clear difference/.test(small.text), small);
  const big = PT.patternLinks(rows(12, 40), signs).find(l => l.factor === 'glycaemic');
  check('12 checks a side with the same gap: clear', big && big.clear === true && big.p < 0.001 && /about/.test(big.text), big);
  const none = PT.patternLinks(rows(12, 0), signs).find(l => l.factor === 'glycaemic');
  check('no gap: not clear', none && none.clear === false, none);
  // Chance alone: with random data across many people, few "clear" patterns appear.
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  let clear = 0, tried = 0;
  for (let p = 0; p < 300; p++) {
    const rs = [...Array(16)].map((_, i) => ({ at: NOW - (16 - i) * 3 * DAY, key: key(NOW - (16 - i) * 3 * DAY), values: { red: rnd() * 100, oil: rnd() * 100, spots: Math.round(rnd() * 10) }, factors: { glycaemic: rnd(), dairy: rnd(), water: rnd(), sleep: rnd(), training: rnd() } }));
    const ls = PT.patternLinks(rs, [{ id: 'red', label: 'Redness' }, { id: 'oil', label: 'Oiliness' }, { id: 'spots', label: 'Spots', counted: true }]);
    tried += ls.length; clear += ls.filter(l => l.clear).length;
  }
  check(`random data, 300 people: almost no "clear" patterns (${clear} of ${tried})`, tried > 1000 && clear / tried < 0.01, { clear, tried });

  // Hair: the weekly comb count patterns carry p and clear; an unclear gap is not called a pattern.
  const WEEK = 7 * DAY, counts = [...Array(16)].map((_, i) => ({ at: NOW - (16 - i) * WEEK, n: 40 + (i % 2 ? 30 : 0) }));
  const well = Object.fromEntries(counts.map((c, i) => [H.weekKey(c.at), i % 2 === 1]));
  const pat = H.patterns(counts, { wellWeeks: well });
  check('hair: strong, consistent gap over 16 weeks → clear', pat.sleepStress && pat.sleepStress.clear === true && pat.sleepStress.p < 0.01, pat.sleepStress);
  const noisy = [...Array(16)].map((_, i) => ({ at: NOW - (16 - i) * WEEK, n: 40 + ((i * 7) % 11) }));
  const pat2 = H.patterns(noisy, { wellWeeks: well });
  check('hair: noise → not clear', pat2.sleepStress && pat2.sleepStress.clear === false, pat2.sleepStress);
  check('hair: Body stress weeks are one of the comparisons counted', H.PATTERN_KINDS.includes('bodyStress') && H.PATTERN_KINDS.length === 4);

  // Skin routine "not great" days: counts always shown, "clear" only when it passes.
  const feel = {}, life = {};
  for (let i = 0; i < 30; i++) { const k = key(NOW - (30 - i) * DAY), hi = i % 2 === 0; feel[k] = { v: hi ? 2 : 0 }; life[k] = { water: 5, glycaemic: 50, dairy: 50, sleep: hi ? 3 : 8 }; }
  const fp = R.feelPatterns(feel, life, null), sl = fp?.lines.find(l => l.factor === 'sleep');
  check('skin routine: a consistent sleep gap over 30 days → clear, and said so', sl && sl.clear === true && /A clear gap/.test(sl.text), sl);
  const feel2 = {}; Object.keys(feel).forEach((k, i) => { feel2[k] = { v: i % 7 === 0 ? 2 : 0 }; });
  const fp2 = R.feelPatterns(feel2, life, null), sl2 = fp2?.lines.find(l => l.factor === 'sleep');
  check('skin routine: a small gap → "could be chance"', !sl2 || (sl2.clear === false && /could be chance/.test(sl2.text)), sl2);
}

console.log(`beauty-focus: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
