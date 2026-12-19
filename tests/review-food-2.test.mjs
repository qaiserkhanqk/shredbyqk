// 13 Dec 2026 review, second food pass: weekly adaptation and fasting (food.md F5), barcode macros (food.md F4),
// unit-less blood report results (clinical.md), the chat's crisis numbers for the Help Now country (mind.md M02),
// and the chat's reply to a food rule or a food not eaten.
// Run: TZ=Asia/Dubai node tests/review-food-2.test.mjs
process.env.TZ = 'Asia/Dubai';
import * as N from '../js/nutrition.js';
import { evaluate, sortWeights, MIN_LOG_DAYS_FOR_CUT } from '../js/adapt.js';
import { timeFor, mealFor } from '../js/foodquick.js';
import { fromOFF } from '../js/barcode.js';
import { readReport } from '../js/bloodread.js';
import { readResult } from '../js/bloods.js';
import { offlineReply, preRoute, handoverText, crisisLineFor, helpCountryOf } from '../js/chatbot.js';
import { readFileSync } from 'node:fs';
globalThis.fetch = () => { throw new Error('no network in this test'); };
let pass = 0, fail = 0;
const check = (n, ok, d = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + JSON.stringify(d) : ''}`); };
const DAY = 864e5, now = Date.parse('2026-02-24T15:00:00+04:00');

/* ---- F5: the same weigh-ins give the same decision in any order ---- */
const target = N.targets({ sex: 'female', weightKg: 70, heightCm: 160, age: 33, dietGoal: 'lose', activity: 'mid' });
const flat = [14, 7, 0].map(d => ({ kg: 70, at: now - d * DAY }));
const sig = d => JSON.stringify({ kind: d.kind, choices: d.choices.map(c => [c.id, c.delta ?? null]) });
const fwd = evaluate({ weights: flat, goal: 'lose', now, target }), rev = evaluate({ weights: flat.slice().reverse(), goal: 'lose', now, target });
check('flat weights reversed: same decision (was "weigh")', sig(fwd) === sig(rev) && fwd.kind === 'stalled', { fwd: sig(fwd), rev: sig(rev) });
const shuffled = [flat[1], flat[2], flat[0], flat[1]]; // a late import and an exact repeat
check('shuffled with a repeated entry: same decision', sig(evaluate({ weights: shuffled, goal: 'lose', now, target })) === sig(fwd));
check('sortWeights: oldest first, exact repeats once', JSON.stringify(sortWeights(shuffled)) === JSON.stringify(flat));
const losing = [21, 14, 7, 0].map((d, i) => ({ kg: 80 - i * 0.4, at: now - d * DAY }));
check('a losing trend reversed: same decision', sig(evaluate({ weights: losing.slice().reverse(), goal: 'lose', now, target })) === sig(evaluate({ weights: losing, goal: 'lose', now, target })));

/* ---- F5: no calorie cut without enough logged food days ---- */
const cut = d => d.choices.some(c => c.delta < 0);
for (const days of [0, 1, 3, MIN_LOG_DAYS_FOR_CUT - 1]) {
  const d = evaluate({ weights: flat, goal: 'lose', now, target, signals: { engagement: { foodDays14: days } } });
  check(`${days} logged food days: no "eat less"`, !cut(d) && d.choices.some(c => c.id === 'keep'), sig(d));
}
const gaining = [14, 7, 0].map((d, i) => ({ kg: 70 + i * 0.4, at: now - d * DAY }));
check('scale up on a cut with 0 logged days: no "eat less"', !cut(evaluate({ weights: gaining, goal: 'lose', now, target, signals: { engagement: { foodDays14: 0 } } })));
const fewMsg = evaluate({ weights: flat, goal: 'lose', now, target, signals: { engagement: { foodDays14: 5 } } }).message;
check('5 logged days: the message says why eating less is not offered', /5 of the last 14 days/.test(fewMsg) && /eating less only once/.test(fewMsg), fewMsg);
check(`${MIN_LOG_DAYS_FOR_CUT} logged days: "eat less" can be offered`, cut(evaluate({ weights: flat, goal: 'lose', now, target, signals: { engagement: { foodDays14: MIN_LOG_DAYS_FOR_CUT } } })));
check('Ramadan control still keeps', evaluate({ weights: flat, goal: 'lose', now, target, ramadan: true }).choices.map(c => c.id).join() === 'keep');
check('rehab control: no cut', !cut(evaluate({ weights: flat, goal: 'lose', now, target, rehab: true })));
check('losing fast with 0 logged days: "eat more" still offered', evaluate({ weights: [14, 7, 0].map((d, i) => ({ kg: 80 - i * 1.2, at: now - d * DAY })), goal: 'lose', now, target, signals: { engagement: { foodDays14: 0 } } }).choices.some(c => c.delta > 0));

/* ---- F5: today's Iftar is never stamped inside the fast ---- */
const hm = t => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60; };
check('3 pm in Ramadan is in the Iftar slot', mealFor(now, true) === 'Iftar');
check('today\'s Iftar at 3 pm with sunset 18:30 → 18:30, not now', hm(timeFor('Iftar', 0, now, true, { iftar: 18.5 })) === 18.5);
check('today\'s Iftar at 3 pm without prayer times → 19:00', hm(timeFor('Iftar', 0, now, true, null)) === 19);
const after = Date.parse('2026-02-24T19:10:00+04:00');
check('today\'s Iftar after sunset → now', timeFor('Iftar', 0, after, true, { iftar: 18.5 }) === after);
check('yesterday\'s Iftar still just after sunset (18:45)', hm(timeFor('Iftar', 1, now, true, { iftar: 18.5 })) === 18.75);
const morning = Date.parse('2026-02-24T07:00:00+04:00');
check('Sehri logged at 7 am, after Fajr 5:20 → just before Fajr', hm(timeFor('Sehri', 0, morning, true, { suhoorEnds: 5 + 20 / 60, iftar: 18.5 })) < 5.34);
check('outside Ramadan, the current meal is still now', timeFor('Lunch', 0, Date.parse('2026-02-24T13:00:00+04:00'), false) === Date.parse('2026-02-24T13:00:00+04:00'));
const foodSrc = readFileSync(new URL('../js/food.js', import.meta.url), 'utf8');
check('food.js: a new entry takes timeFor (no bare Date.now() for the current meal)', /const at = extra\.at \?\? timeFor\(meal, viewDays, Date\.now\(\), ramadan\(\), fastOn\(viewDays\)\);/.test(foodSrc));

/* ---- F4: missing barcode macros stay unknown ---- */
const off = fromOFF('fixture', { product: { product_name: 'Bar', nutriments: { 'energy-kcal_100g': 280, proteins_100g: 10 }, serving_quantity: 40, serving_quantity_unit: 'g' } });
const est = N.estimateProduct(off);
check('protein given: kept', Math.abs(est.protein - 4) < 1e-9, est);
check('carbs, fat, fibre missing: null, not 0', est.carbs === null && est.fat === null && est.fibre === null, est);
check('estimate lists the unknown nutrients', JSON.stringify(est.unknown) === '["carbs","fat","fibre"]', est.unknown);
check('calories still counted', Math.abs(est.kcal - 112) < 1e-9);
const full = N.estimateProduct({ per100: { kcal: 100, protein: 5, carbs: 10, fat: 2, fibre: 0 }, servingG: 100 });
check('a complete label: no unknown list, a real 0 stays 0', !('unknown' in full) && full.fibre === 0 && full.fat === 2);
const absent = N.estimateProduct({ per100: { kcal: 100 }, servingG: 50 });
check('macros absent from per100: null too', absent.protein === null && absent.carbs === null && JSON.stringify(absent.unknown) === '["protein","carbs","fat","fibre"]');

/* ---- clinical.md: a result with no printed unit is not given the stored unit ---- */
const r1 = readReport(['Ferritin 45']);
check('no unit printed: not in found', !r1.found.length, r1.found);
check('no unit printed: in needUnit with an empty unit and the choices', r1.needUnit.length === 1 && r1.needUnit[0].id === 'ferritin' && r1.needUnit[0].unit === '' && r1.needUnit[0].units.length >= 1, r1.needUnit);
check('no unit printed: named so the person types it', r1.unreadable.includes('Ferritin'));
const r2 = readReport(['Vitamin D 30  20 - 50']);
check('Vitamin D with no unit: never assumed nmol/L', !r2.found.length && r2.needUnit[0]?.id === 'vitd' && r2.needUnit[0].labLow === 20, r2);
const r3 = readReport(['Ferritin 45 ng/mL 15 - 150']);
check('unit printed: read as before', r3.found.length === 1 && r3.found[0].unit && !r3.needUnit.length);
check('bloods.js refuses the empty unit it would get', readResult({ id: 'ferritin', value: 45, unit: r1.needUnit[0].unit }).ok === false);

/* ---- mind.md M02: crisis numbers follow the Help Now country ---- */
const CRISIS = 'I want to kill myself', ROMAN = 'mujhe lagta hai main khud ko khatam kar doon', RED = 'I fainted during exercise and have chest pain';
const body = (t, country) => offlineReply(t, { country }).body;
check('no country: UAE and Pakistan as before', /998/.test(body(CRISIS)) && /1122/.test(body(CRISIS)));
check('UAE: UAE numbers only', /998/.test(body(CRISIS, 'UAE')) && !/1122/.test(body(CRISIS, 'UAE')));
check('Pakistan: Pakistan numbers only', /1122/.test(body(CRISIS, 'Pakistan')) && /\b15\b/.test(body(CRISIS, 'Pakistan')) && !/998/.test(body(CRISIS, 'Pakistan')));
check('UK: 999 and Samaritans, no UAE/Pakistan', /999/.test(body(CRISIS, 'uk')) && /116 123/.test(body(CRISIS, 'uk')) && !/998|1122/.test(body(CRISIS, 'uk')));
check('USA: 911 and 988', /911/.test(body(CRISIS, 'United States')) && /988/.test(body(CRISIS, 'United States')) && !/998|1122/.test(body(CRISIS, 'United States')));
for (const c of ['Saudi Arabia', 'Canada', 'other']) {
  const b = body(CRISIS, c);
  check(`${c}: neutral local line, no other country's number`, /local emergency number/.test(b) && !/\d{2,}/.test(b), b);
}
check('Roman Urdu, UK: UK numbers in Roman Urdu', /UK mein emergency ke liye 999/.test(body(ROMAN, 'uk')) && !/1122/.test(body(ROMAN, 'uk')));
check('Roman Urdu, unknown place: neutral line', /apne mulk ka emergency number/.test(body(ROMAN, 'Saudi Arabia')) && !/998|1122/.test(body(ROMAN, 'Saudi Arabia')));
check('red flag, UK: ambulance on 999 only', /\(UK 999\)/.test(body(RED, 'uk')) && !/998|1122/.test(body(RED, 'uk')));
check('red flag, no country: UAE and Pakistan as before', /UAE 998, Pakistan 1122/.test(body(RED)));
check('red flag, unchecked country: no number', !/\d{3}/.test(body(RED, 'Canada')) && /call an ambulance now/.test(body(RED, 'Canada')));
check('preRoute still routes the crisis first, whatever the country', preRoute(CRISIS, { country: 'uk' }).reason === 'Feeling unsafe');
check('handoverText without a country: unchanged default', handoverText(CRISIS, 'Feeling unsafe') === handoverText(CRISIS, 'Feeling unsafe', 'QK', {}));
check('crisisLineFor: verified country, default, local', /999/.test(crisisLineFor('en', 'uk')) && /1122/.test(crisisLineFor('en')) && crisisLineFor('en', 'Germany') === null);
check('helpCountryOf: Help Now choice wins over the profile', helpCountryOf({ help: { country: 'uk' }, profile: { country: 'Pakistan' } }) === 'uk' && helpCountryOf({ profile: { country: 'Dubai' } }) === 'uae' && helpCountryOf({}) === null);
const chat = readFileSync(new URL('../js/chatui.js', import.meta.url), 'utf8');
check('chatui passes the Help Now country to preRoute and offlineReply', /preRoute\(text, \{age:X\.S\.profile\?\.age, country\}\)/.test(chat) && (chat.match(/country: helpCountryOf\(X\.S\)|coachName:coachName\(\),country\}/g) || []).length >= 2);

/* ---- chat: a food rule or a food not eaten is not "couldn't find that food" ---- */
check('chatui answers a food rule or a negated meal itself', /pm\.rule \|\| pm\.negated/.test(chat) && /Nothing logged\./.test(chat) && /Noted, kept out of your plan/.test(chat));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
