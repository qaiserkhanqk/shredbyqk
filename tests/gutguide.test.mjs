// Gut guide (js/gutguide.js), 18 Dec 2026: foods for the gut, made hands-on. Plants this week, fermented days, fibre,
// build a plate, and what each gut organ does with foods that help. Every claim tied to a checked source.
import { readFileSync } from 'node:fs';
import * as GG from '../js/gutguide.js';
import { ORGAN_ASSETS } from '../js/organs.js';

let pass = 0, fail = 0;
const check = (name, ok, got) => { if (ok) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const tz = 'Asia/Dubai', at = s => Date.parse(s);
const THU = at('2026-12-17T20:00:00+04:00'); // a Thursday: the week runs Mon 14 Dec to today
const BANNED = /\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|curing|prevents?|heals?|unlock\w*|elevate\w*|detox\w*|intoleran\w*|probiotic supplement)\b/i;

// ---- Switch
check('the gut guide is on (QK, 18 Dec 2026)', GG.GUIDE_FLAGS.gutGuide === true && Object.isFrozen(GG.GUIDE_FLAGS));

// ---- Reading food-log names
const r = n => GG.readFood(n);
check('daal chawal → daal and rice', JSON.stringify(r('Daal chawal').plants.sort()) === '["daal","rice"]', r('Daal chawal'));
check('chana daal is daal, not chickpeas', JSON.stringify(r('Chana daal').plants) === '["daal"]', r('Chana daal'));
check('brown rice is not also white rice', JSON.stringify(r('Brown rice pulao').plants) === '["brownrice"]', r('Brown rice pulao'));
check('maida naan is not a whole grain or a plant here', r('Plain naan').plants.length === 0);
check('whole words only: "grapefruit" is not "pea"/"rice"', !r('Grapefruit juice').plants.includes('peas'));
check('dahi and lassi are fermented', r('Mango lassi').fermented.includes('lassi') && r('Mango lassi').plants.includes('mango') && r('Dahi').fermented.includes('dahi'));
check('achar is not counted as fermented', r('Mixed achar').fermented.length === 0);
check('every plant and fermented food has a name and match words', GG.PLANTS.every(p => p.name && p.words.length && GG.GROUPS[p.group]) && GG.FERMENTED.every(f => f.name && f.words.length));
check('ids are unique', new Set([...GG.PLANTS, ...GG.FERMENTED].map(x => x.id)).size === GG.PLANTS.length + GG.FERMENTED.length);

// ---- Week: from the food log and from taps, each plant once
const S = { food: { log: [
  { at: at('2026-12-14T13:00:00+04:00'), name: 'Daal chawal', fibre: 9 },
  { at: at('2026-12-15T13:00:00+04:00'), name: 'Chana chaat with kheera', fibre: 7 },
  { at: at('2026-12-15T20:00:00+04:00'), name: 'Dahi', fibre: 0 },
  { at: at('2026-12-16T13:00:00+04:00'), name: 'Daal with roti', fibre: 11 },
  { at: at('2026-12-07T13:00:00+04:00'), name: 'Bhindi masala', fibre: 5 }, // last week: not counted
] } };
let w = GG.week(S, { now: THU, tz });
check('the week starts on Monday', w.from === '2026-12-14' && w.to === '2026-12-17' && w.days.length === 7 && w.days[0] === '2026-12-14');
check('each plant counts once a week', w.count === 5 && w.plants.filter(p => p.id === 'daal').length === 1, w.plants.map(p => p.id));
check('last week does not count', !w.plants.some(p => p.id === 'okra'));
check('logged plants are marked as from the log', w.plants.every(p => p.src === 'log'));
check('fermented days come from the log', JSON.stringify(w.fermentDays) === '["2026-12-15"]', w.fermentDays);
check('fibre is averaged over logged days, against the app target', w.fibre.avg === 9 && w.fibre.days === 3 && w.fibre.target === 28, w.fibre);

GG.toggle(S, 'plant', 'guava', { now: THU, tz });
GG.toggle(S, 'ferment', 'lassi', { now: THU, tz });
w = GG.week(S, { now: THU, tz });
check('a tapped plant is added and marked as tapped', w.count === 6 && w.plants.find(p => p.id === 'guava')?.src === 'tap');
check('a tapped fermented food marks today', w.fermentDays.includes('2026-12-17'));
check('tapping again takes it off', GG.toggle(S, 'plant', 'guava', { now: THU, tz }) === false && GG.week(S, { now: THU, tz }).count === 5);
check('a tap on a plant already in the log does not double count', (GG.toggle(S, 'plant', 'daal', { now: THU, tz }), GG.week(S, { now: THU, tz }).count === 5));
check('unknown ids are refused', GG.toggle(S, 'plant', 'pizza', { now: THU, tz }) === null && GG.toggle(S, 'ferment', 'daal', { now: THU, tz }) === null);
const old = { gutGuide: { ticks: [{ kind: 'plant', id: 'apple', day: '2026-11-01', at: 0 }] } };
GG.toggle(old, 'plant', 'kiwi', { now: THU, tz });
check('old taps are trimmed (three weeks kept)', !old.gutGuide.ticks.some(t => t.day === '2026-11-01'));
w = GG.week(S, { now: THU, tz });
check('groups are counted', w.groups.pulse === 2 && w.groups.grain === 2 && w.groups.veg === 1 && w.groups.fruit === 0, w.groups);

// ---- Next idea: a group with nothing in it yet; never pushes with a declared gut condition
const idea = GG.nextIdea(S, GG.week(S, { now: THU, tz }));
check('next idea fills a missing group (fruit)', idea.group === 'fruit' && idea.why === 'missing-group', idea);
const cond = { ...S, profile: { conditions: ['Crohn\'s disease'] } };
check('with a gut condition: the doctor\'s plan first, no fibre push', GG.nextIdea(cond).why === 'condition' && GG.context(cond).banner && !/add more|increase/i.test(GG.fibreLine(cond, GG.week(cond, { now: THU, tz }))));
check('IBS is recognised (low FODMAP only with a dietitian)', GG.context({ profile: { conditions: ['IBS'] } }).ibs === true);
check('the fibre line says to go slowly when below target', /couple of weeks/.test(GG.fibreLine(S, GG.week(S, { now: THU, tz }))));
check('no fibre line number without a log', /Log meals/.test(GG.fibreLine({}, GG.week({}, { now: THU, tz }))));
const full = { gutGuide: { ticks: GG.PLANTS.slice(0, 30).map(p => ({ kind: 'plant', id: p.id, day: '2026-12-16' })) } };
check('thirty plants: a well-done line, no more nudging', GG.nextIdea(full, GG.week(full, { now: THU, tz })).why === 'done');

// ---- Build a plate
// 1 Jan 2027 (QK's allergy question): not answered no longer reads as "no allergies", so this member has answered None.
const NONE = { food: { allergyState: 'none', allergyAt: 1 } };
let p = GG.plate(['naan', 'chicken', 'spinach', 'dahi'], NONE);
check('plate covers protein, veg and fermented', JSON.stringify(p.covered) === '["pulse","veg","ferment"]', p.covered);
check('naan gets a swap to chakki atta roti', p.swaps.length === 1 && p.swaps[0].from === 'naan' && p.swaps[0].to === 'atta');
check('the line suggests what is missing', /whole grain or fruit/.test(p.line), p.line);
p = GG.plate(['atta', 'daal', 'spinach', 'guava', 'dahi']);
check('a full plate is praised with its plant count', p.covered.length === 5 && /4 different plants/.test(p.line), p.line);
p = GG.plate(['rice', 'cola', 'sweet']);
check('at most two swaps; rice adds daal instead of replacing', p.swaps.length === 2 && p.swaps[0].add === true && p.swaps[0].to === 'daal');
check('an empty plate asks for a tap', /Tap foods/.test(GG.plate([]).line));
check('unknown items are ignored', GG.plate(['pizza']).items.length === 0);

// ---- Organs: food claims only where a source supports them
for (const o of Object.keys(GG.ORGAN_GUIDE)) check(`${o} is a bundled organ`, ORGAN_ASSETS[o]?.available === true);
check('every tip cites a checked source', Object.values(GG.ORGAN_GUIDE).every(g => g.tips.every(t => GG.SOURCES[t.src])));
check('every source but the textbook has a DOI', Object.entries(GG.SOURCES).every(([k, s]) => k === 'openstax' || /^10\.\d{4,}\//.test(s.doi)));
check('gallbladder and pancreas get no food advice', GG.guideFor('gallbladder').foods.length === 0 && GG.guideFor('pancreas').tips.length === 0);
check('the large intestine lists fibre, variety, fermented foods and constipation tips', ['reynolds2019', 'mcdonald2018', 'wastyk2021', 'chey2021'].every(s => GG.ORGAN_GUIDE['large intestine'].tips.some(t => t.src === s)));
check('every organ food is a real item', Object.values(GG.ORGAN_GUIDE).every(g => g.foods.every(id => GG.itemOf(id))));
check('guideFor says reference anatomy, not medical care', /Reference anatomy/.test(GG.guideFor('liver').note) && /not medical care/.test(GG.guideFor('liver').note));
check('no guide for an organ outside the gut', GG.guideFor('kidneys') === null && GG.guideFor('heart') === null);

// ---- Add to my plan (QK, 18 Dec 2026): only on a tap, only foods the diet plan can cook
const { LIKES } = await import('../js/dietplan.js');
check('every plan mapping is a real diet-plan choice', Object.entries(GG.PLAN_CHIP).every(([id, [meal, chip]]) => GG.itemOf(id) && LIKES[meal]?.includes(chip)), Object.entries(GG.PLAN_CHIP).filter(([, [m, c]]) => !LIKES[m]?.includes(c)));
check('foods the plan has no recipe for get no button (kiwi, prunes, herbs)', !GG.planChip('kiwi') && !GG.planChip('prunes') && !GG.planChip('zeera') && !GG.planChip('rice'));
check('daal maps to the daal choice at main meals', JSON.stringify(GG.planChip('daal')) === '{"meal":"main","chip":"daal","label":"Daal"}');
check('messages for every result', ['added', 'choices', 'already', 'saved', 'coach', 'unknown'].every(w => GG.planMessage({ why: w }, 'Oats').length > 10));
check('a coach plan is never changed, and the message says so', /coach made your plan, so it wasn't changed/.test(GG.planMessage({ why: 'coach' }, 'Oats')));
check('"choices" explains why it may not show (diet, allergy, dislike)', /allergy/.test(GG.planMessage({ why: 'choices' }, 'Daal')));
check('nothing is added to the plan without a tap (module has no plan writes)', !/planAnswers|from '\.\/food\.js'/.test(readFileSync(new URL('../js/gutguide.js', import.meta.url), 'utf8')));

// ---- Wording: no claim words anywhere a person reads (strings in the module and the screen)
const strings = f => [...readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8').matchAll(/(['`"])((?:(?!\1).){12,})\1/g)].map(m => m[2]);
const bad = ['gutguide.js', 'gutguide-ui.js'].flatMap(strings).filter(t => BANNED.test(t) && !/^\s*\/\//.test(t));
check('no claim words in user text (treat, cure, prevent, heal, detox, diagnose, accurate ...)', !bad.length, bad.slice(0, 5));
check('warning signs are re-exported for the screen', GG.WARNING_SIGNS.length >= 5 && typeof GG.warningCheck === 'function');

console.log(`gutguide: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
