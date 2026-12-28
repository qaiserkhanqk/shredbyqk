// Hair (js/hair.js) and the shared beauty module (js/beauty/). Run: node tests/hair.test.mjs
import * as H from '../js/hair.js';
import * as E from '../js/beauty/evidence.js';
import * as PT from '../js/beauty/patterns.js';
import { readFileSync } from 'node:fs';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const DAY = 864e5, WEEK = 7 * DAY, NOW = new Date(2026, 11, 9, 9).getTime();
const ids = cards => cards.map(c => c.id);
const base = { type: 'straight', texture: 'medium', scalp: 'normal', concerns: ['none'], howLong: 'no', styling: ['none'], wash: 'few', water: 'soft', diet: 'mixed', recent: ['none'], other: ['none'] };

// Profile answers
let p = H.answer({}, 'type', 'curly');
check('a valid answer is saved', p.type === 'curly');
check('an invalid answer is ignored', H.answer(p, 'type', 'banana').type === 'curly' && H.answer(p, 'nope', 'x') === p);
p = H.toggle(p, 'concerns', 'shedding'); p = H.toggle(p, 'concerns', 'frizz');
check('ticking several options', p.concerns.join() === 'shedding,frizz');
check('"none" clears the others, and another option clears "none"', H.toggle(p, 'concerns', 'none').concerns.join() === 'none' && H.toggle(H.toggle(p, 'concerns', 'none'), 'concerns', 'frizz').concerns.join() === 'frizz');
check('missing lists unanswered questions', H.missing(base).length === 0 && H.missing({}).length === H.QUESTIONS.length);

// Location → water and climate
check('UAE country → gulf', H.regionOf({ shopsIn: 'ae' }) === 'gulf' && H.regionOf({ shopsIn: 'gulf' }) === 'gulf');
check('Gulf city name → gulf, other cities → none', H.regionOf({ city: 'Dubai' }) === 'gulf' && H.regionOf({ city: 'Doha' }) === 'gulf' && H.regionOf({ shopsIn: 'pk', city: 'Lahore' }) === null);
check('gulf pre-fills desalinated water with a reason', H.waterPrefill('gulf')?.value === 'desal' && /desalinated/.test(H.waterPrefill('gulf').why) && H.waterPrefill(null) === null);
const gulf = H.plan({ ...base, water: 'desal' }, { region: 'gulf' });
check('location → the hard-water tip and the sun tip', ids(gulf).includes('water') && ids(gulf).includes('sun'));
check('hard-water tip is honest: limited evidence, not shown to cause hair loss', gulf.find(c => c.id === 'water').level === 'limited' && /No study has shown/.test(gulf.find(c => c.id === 'water').text));
check('no hard-water tip for soft water outside the Gulf', !ids(H.plan(base, {})).includes('water'));
check('Gulf → vitamin D card mentions the UAE', /UAE/.test(gulf.find(c => c.id === 'vitD').text));

// Red flags → escalation
check('no red flags for a plain profile', H.redFlags(base).length === 0);
check('patches, sudden loss, sore scalp, eyebrows, hairline each escalate', ['patches', 'sudden', 'scalpSore', 'brows', 'hairline'].every(k => H.redFlags({ ...base, other: [k] }).includes(k)));
check('hair loss + irregular periods → hormone flag (and the text names no condition)', H.redFlags({ ...base, concerns: ['thinning'], other: ['periods'] }).includes('hormone') && !/PCOS|alopecia|polycystic/i.test(Object.values(H.DOCTOR_LINES).join(' ')));
check('irregular periods without hair loss: no hormone flag', !H.redFlags({ ...base, other: ['periods'] }).includes('hormone'));
check('3 months or more of shedding → flag', H.redFlags({ ...base, howLong: 'gt3m' }).includes('long'));
// 22 Dec 2026: the 15 weekly counts end the day before the real clock, not at the fixed NOW above. redFlags takes no
// clock and looks at "the last 12 weeks" from the real one, so counts ending on 9 Dec 2026 would have stopped raising
// the flag in January 2027 (fewer than 10 of them left inside the 12 weeks).
const END = Date.now() - DAY, high = [...Array(15)].map((_, i) => ({ at: END - (14 - i) * WEEK, n: i < 3 ? 10 : 30 }));
check('counts well above their own start for 12 weeks → flag', H.redFlags(base, high).includes('counts') && !H.redFlags(base, high.slice(0, 8)).includes('counts'));

// Biotin and supplements
const shed = H.plan({ ...base, concerns: ['shedding'] }, {});
const bio = shed.find(c => c.id === 'biotin');
check('biotin card shown for shedding, rated "only if low", with the blood-test warning', bio && bio.level === 'ifLow' && /blood test/.test(bio.text) && bio.warning === H.BIOTIN_WARNING);
check('supplement cards come after evidence-based care (ranked by strength)', ids(shed).indexOf('biotin') > ids(shed).indexOf('ironFood'));
check('trigger card for a recent birth explains the ~3-month delay', /3 months/.test(H.plan({ ...base, recent: ['birth'] }, {}).find(c => c.id === 'trigger').text));
check('tight styles → strong-evidence card', H.plan({ ...base, styling: ['tight'] }, {}).find(c => c.id === 'tight').level === 'strong');
check('food log far below target → eat-enough card', ids(H.plan(base, { lowFood: true })).includes('eatEnough') && !ids(H.plan(base, {})).includes('eatEnough'));

// Under 18
const kid = H.plan({ ...base, concerns: ['shedding'], styling: ['colour'] }, { minor: true, region: 'gulf' });
check('under 18: no supplements, biotin, colour or product ingredients', !['supplements', 'biotin', 'colour', 'water'].some(i => ids(kid).includes(i)) && kid.every(c => !c.ingredients));
check('under-18 check from age or age band', H.isMinor({ age: 16 }) && H.isMinor({ ageBand: 'under18' }) && !H.isMinor({ age: 30 }));
check('under-18 note: check products with a parent', /parent/.test(H.MINOR_NOTE));

// Every card has a reason and a source; no banned words
const all = H.plan({ ...base, concerns: ['shedding', 'flaking', 'frizz', 'breakage'], styling: ['heat', 'tight', 'colour', 'swim'], diet: 'cutting', recent: ['stress'], water: 'desal' }, { region: 'gulf', lowFood: true });
check('every card has a why and a source', all.every(c => c.why && c.source && E.LEVELS[c.level]));
const words = all.map(c => `${c.title} ${c.text} ${c.why}`).join(' ') + Object.values(H.DOCTOR_LINES).join(' ') + H.COMB_NOTE + H.PULL_NOTE;
check('no treat/cure/prevent/diagnose/accurate words, no condition names', !/\b(cure|cures|treats?|treatment|prevents?|diagnos\w*|accurate|validated|alopecia|effluvium|PCOS)\b/i.test(words), (words.match(/\b(cure|cures|treats?|treatment|prevents?|diagnos\w*|accurate|validated|alopecia|effluvium|PCOS)\b/ig) || []).join());

// Evidence API: sponsorship never moves a card
const cards = [{ id: 'a', title: 'A', text: 't', level: 'limited', source: 's', ingredients: ['x'] }, { id: 'b', title: 'B', text: 't', level: 'strong', source: 's' }, { id: 'bad', title: 'no source', text: 't', level: 'strong' }];
check('rank: by evidence level; invalid cards dropped with valid()', E.rank(cards.filter(E.valid)).map(c => c.id).join() === 'b,a');
const prods = [{ id: 'p1', brand: 'X', name: 'Y', ingredients: ['x'], sponsored: true }, { id: 'p2', brand: 'Z', name: 'W', ingredients: ['q'], sponsored: true }, { id: 'p3', brand: 'M', name: 'Med', ingredients: ['x', 'minoxidil'], sponsored: true }];
// 18 Dec 2026, deliberate change: QK switched every feature on, so these switches now ship on; the off path is checked with an explicit off. Was: stays false.
// 23 Dec 2026, deliberate change (audit 04 finding 6): the owner's switch stays on, but paid placement is only in effect
// with a catalogue AND a recorded advertising approval. Neither exists, so the effective switch is off. Was: E.SPONSORED_ON true.
check('sponsored: owner switch on, effective switch off until a catalogue and an approval exist', E.SPONSORED_OWNER_SWITCH === true && E.SPONSORED_ON === false && E.SPONSORED_APPROVAL.ref === null && !E.sponsoredAllowed(prods) && !E.sponsoredAllowed([], { ref: 'x', on: '2027-01-01' }) && E.sponsoredAllowed(prods, { ref: 'x', on: '2027-01-01' }) && E.sponsoredFor(cards, prods).length === 0);
check('sponsored slot shows nothing with an empty catalogue, and is hidden with a doctor card', E.sponsoredFor(cards, []).length === 0 && E.sponsoredFor(cards, prods, { on: true, doctorCard: true }).length === 0);
check('sponsored slot never attaches to supplement or biotin cards', E.sponsoredFor([{ id: 'biotin', title: 'B', text: 't', level: 'ifLow', source: 's', ingredients: ['x'] }], prods, { on: true }).length === 0);
const sp = E.sponsoredFor(cards, prods, { on: true });
check('sponsored slot: only matching ingredients, labelled Sponsored, ranking unchanged', sp.length === 1 && sp[0].label === 'Sponsored' && E.rank(cards.filter(E.valid)).map(c => c.id).join() === 'b,a');

// Foods from the app's food list
check('foods: vegetarian gets no meat or fish', H.foods({ diet: 'veg' }).every(f => !/gosht|qeema|fish/.test(f.dish)));
check('foods: only dishes that exist in the food list', H.foods({}, id => id === 'rajma').map(f => f.dish).join() === 'rajma');
const nut = readFileSync(new URL('../js/nutrition.js', import.meta.url), 'utf8');
check('every suggested dish id exists in js/nutrition.js', H.FOODS.every(f => nut.includes(`D('${f.dish}'`)), H.FOODS.filter(f => !nut.includes(`D('${f.dish}'`)).map(f => f.dish).join());
// 13 Dec 2026 review (skin-genetics.md P1 hair): a day counts only when logged from two meals or more (a single entry is a
// partial day, unknown), so the fixture days now carry two meals.
const two = [{ meal: 'Breakfast' }, { meal: 'Dinner' }];
check('lowFood: needs 4 logged days, then most under 70% of target', H.lowFood([...Array(5)].map(() => ({ items: two, kcal: 900, protein: 30 })), { kcal: 1800, protein: 90 }) && !H.lowFood([{ items: two, kcal: 900, protein: 30 }], { kcal: 1800, protein: 90 }) && !H.lowFood([...Array(5)].map(() => ({ items: two, kcal: 1700, protein: 85 })), { kcal: 1800, protein: 90 }));
check('lowFood: single-entry days are partial, never "too little"', !H.lowFood([...Array(5)].map(() => ({ items: [1], kcal: 900, protein: 30 })), { kcal: 1800, protein: 90 }));

// Comb count
let c = H.logCount([], 12, NOW);
c = H.logCount(c, 15, NOW + 3600e3);
check('one count per week (a second count the same week replaces it)', c.length === 1 && c[0].n === 15);
check('bad numbers refused', H.logCount([], -1) === null && H.logCount([], 'x') === null && H.logCount([], 9999) === null);
check('count due until done this week', H.countDue([], NOW) && !H.countDue(c, NOW));
const counts = [10, 12, 11, 18, 20, 22].map((n, i) => ({ at: NOW - (5 - i) * WEEK, n }));
check('trend compares with their own first weeks', H.countTrend(counts).dir === 'up' && H.countTrend(counts.slice(0, 2)) === null);
check('chart points fit the box', H.chart(counts, 300, 90).every(q => q.x >= 0 && q.x <= 300 && q.y >= 0 && q.y <= 90));

// Pattern engine: hidden below its minimum
const four = counts.slice(0, 4), allWeeks = Object.fromEntries(counts.map((q, i) => [H.weekKey(q.at), i % 2 === 0]));
check('pattern engine hidden below 6 weeks', PT.compare(four.map(q => ({ at: q.at, value: q.n })), () => true) === null && H.patterns(four, { wellWeeks: allWeeks }).sleepStress === null);
const ss = H.patterns(counts, { wellWeeks: allWeeks }).sleepStress;
check('sleep/stress pattern appears at 6 weeks, with week counts and the not-a-cause note', ss && ss.weeks === 6 && ss.inGroup.n === 3 && /do not show that one thing caused/.test(ss.note));
check('pattern hidden when one side has too few weeks', H.patterns(counts, { wellWeeks: Object.fromEntries(counts.map((q, i) => [H.weekKey(q.at), i === 0])) }).sleepStress === null);
check('cycle day from logged period starts', H.cycleDay('2026-12-05', ['2026-11-01', '2026-12-01']) === 5 && H.cycleDay('2026-12-05', ['2026-01-01']) === null);
check('no cycle pattern unless period starts are given (her choice)', !('cycle' in H.patterns(counts, {})));
const st = [...Array(8)].map((_, i) => H.dayKey(NOW - (7 - i) * 28 * DAY));
const many = [...Array(12)].map((_, i) => ({ at: NOW - (11 - i) * WEEK, n: 10 + i }));
const cy = H.patterns(many, { starts: st }).cycle;
check('cycle pattern computed from start dates only when enough weeks', cy === null || (cy.weeks >= 6 && cy.inGroup.n >= 2));

// Photo light check
check('photo light: too dark, too bright, different, matching', !H.lightCheck(30).ok && !H.lightCheck(240).ok && !H.lightCheck(150, 100).ok && H.lightCheck(105, 100).ok);

// Shared beauty module matches the skin branch (superset)
import * as BP from '../js/beauty/profile.js';
const SS = {}; BP.beauty(SS).hair.counts = [1];
check('beauty(S) has skin and hair parts; wipe(S, "hair") clears hair only', SS.beauty.skin && SS.beauty.hair.counts && (BP.wipe(SS, 'hair'), !SS.beauty.hair.counts && SS.beauty.skin));
check('skin API present: skinType, isMinor, isPregnant, evidenceCard, sponsoredSlot, productsFor, lifestyleDays, patternLinks, cyclePattern', [BP.skinType, BP.isMinor, BP.isPregnant, E.evidenceCard, E.sponsoredSlot, E.productsFor, PT.lifestyleDays, PT.readingRows, PT.patternLinks, PT.cyclePattern].every(f => typeof f === 'function'));
check('hair medicines are never sponsored (minoxidil, ketoconazole, coal tar)', ['minoxidil', 'ketoconazole', 'coal-tar'].every(i => E.MEDICINE_INGREDIENTS.includes(i)));

// Storage and delete: hair data lives in the main store (backup + delete), photos in an app database that delete-all clears
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), ui = readFileSync(new URL('../js/hair-ui.js', import.meta.url), 'utf8');
check('"Delete all my data" deletes the hair photo database', /APP_DBS = \[[^\]]*'shred_hair'/.test(app));
check('hair answers and counts are kept in the shared beauty profile (S.beauty.hair), so the backup file includes them', /beauty\(X\.S\)\.hair/.test(ui) && /const backupData = \(\) => \(\{ \.\.\.S,/.test(app));
check('photos are only written to the phone database when "keep photos" is on', /if \(s\.keepPhotos\) \{ await put\(/.test(ui));
check('cycle start dates are never written to the hair store', !/s\.starts|hair\.starts|S\.hair\.periods/.test(ui));
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
check('new files are in the service worker shell', ['js/hair.js', 'js/hair-ui.js', 'js/beauty/profile.js', 'js/beauty/patterns.js', 'js/beauty/evidence.js'].every(f => sw.includes(`'${f}'`)));

console.log(fails ? `\n${fails} FAILED` : '\nall hair tests passed');
process.exit(fails ? 1 : 0);
