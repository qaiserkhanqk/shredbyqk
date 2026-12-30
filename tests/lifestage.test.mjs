// Wiring (11 Dec 2026): breastfeeding from the skin routine or cycle set-up reaches the food targets; Ramadan Iftar and
// Sehri logged for an earlier day use that day's prayer times when a place is set (js/lifestage.js).
import { setBreastfeeding, skinSays, cycleSays, fastHours } from '../js/lifestage.js';
import { targets } from '../js/nutrition.js';
import { timeFor } from '../js/foodquick.js';
import { city, methodFor } from '../js/prayer.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };

/* ---- Breastfeeding ---- */
const base = () => ({ sex: 'female', age: 30, heightCm: 165, weightKg: 75, goal: 'lose', dietGoal: 'lose', activity: 'moderate' });
const cut = targets(base());
ok('a cut is set normally', cut && cut.kcal < cut.tdee, cut);
ok('answers read', skinSays({ preg: 'breastfeeding' }) === true && skinSays({ preg: 'no' }) === false && skinSays(null) === undefined
  && cycleSays({ affects: ['breastfeeding'] }) === true && cycleSays({ affects: [] }) === false && cycleSays(null) === undefined);
{ const p = base();
  ok('skin says breastfeeding → changed', setBreastfeeding(p, 'skin', skinSays({ preg: 'breastfeeding' })) && p.breastfeeding === true);
  const t = targets(p);
  ok('…and the targets hold the cut (maintenance)', t && Math.round(t.kcal) >= Math.round(t.tdee) - 1, t);
  ok('cycle with no answer leaves it', !setBreastfeeding(p, 'cycle', cycleSays(null)) && p.breastfeeding === true);
  ok('cycle says no, skin still yes → still held', (setBreastfeeding(p, 'cycle', false), p.breastfeeding === true));
  setBreastfeeding(p, 'skin', false);
  ok('both say no → the cut is back', p.breastfeeding === false && targets(p).kcal < targets(p).tdee, targets(p));
  ok('same answer again → no change reported', !setBreastfeeding(p, 'skin', false));
  ok('cycle alone yes → held', setBreastfeeding(p, 'cycle', true) && targets(p).kcal >= targets(p).tdee - 1);
}

/* ---- Fasting times ---- */
const dubai = city('Dubai'), opts = { lat: dubai.lat, lng: dubai.lng, ...methodFor(dubai.lat, dubai.lng), ramadan: true };
const day = new Date(2027, 1, 20, 12); // 20 Feb 2027, in Ramadan
const fh = fastHours(day, opts);
// 17 Dec 2026: fastHours gives the phone's own clock hours. The ranges below are Dubai wall-clock times, so convert
// from the machine's zone to Dubai (UTC+4) first; before, the check failed on any machine not set to UTC+4 (Karachi).
// 22 Dec 2026: the conversion must wrap round midnight. On a machine far from Dubai (Los Angeles, Kiritimati) Dubai's
// Fajr or Maghrib falls on the other side of the machine's midnight, so the plain subtraction gave 28.5 or -5.7.
const wrap24 = h => ((h % 24) + 24) % 24;
const toDubai = -new Date(2027, 1, 20, 12).getTimezoneOffset() / 60 - 4, fhD = fh && { suhoorEnds: wrap24(fh.suhoorEnds - toDubai), iftar: wrap24(fh.iftar - toDubai) };
ok('Dubai fasting hours look like Fajr and Maghrib', fhD && fhD.suhoorEnds > 4 && fhD.suhoorEnds < 6 && fhD.iftar > 17.5 && fhD.iftar < 19, fhD);
ok('no place, or not Ramadan → null (defaults)', fastHours(day, null) === null && fastHours(day, { ...opts, ramadan: false }) === null);
const now = new Date(2027, 1, 21, 12).getTime(), hm = t => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60; };
const ift = timeFor('Iftar', 1, now, true, fh), seh = timeFor('Sehri', 1, now, true, fh);
ok('yesterday\'s Iftar is stamped after Maghrib', hm(ift) >= fh.iftar && hm(ift) <= fh.iftar + 0.5, hm(ift));
ok('yesterday\'s Sehri is stamped before Fajr', hm(seh) < fh.suhoorEnds && hm(seh) >= fh.suhoorEnds - 1, hm(seh));
ok('without times → 19:00 and 03:30', hm(timeFor('Iftar', 1, now, true, null)) === 19 && hm(timeFor('Sehri', 1, now, true, null)) === 3.5);

/* ---- The app passes them on (source checks: these screens need a browser) ---- */
import { readFileSync } from 'node:fs';
const src = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
ok('food.js stamps back-logged meals with that day\'s fasting times', (src('js/food.js').match(/timeFor\(meal, \w+, Date\.now\(\), ramadan\(\), fastOn\(/g) || []).length === 2);
ok('app.js gives food.js the prayer-time place', /initFood\(\{[^\n]*fast: d => lifestage\.fastHours/.test(src('js/app.js')));
ok('cycle screen and skin routine report breastfeeding', /onLifeStage: x => \{[\s\S]{0,700}lifestage\.setBreastfeeding\(S\.profile, 'cycle', x\.breastfeeding\)/.test(src('js/app.js')) /* 23 Dec 2026 (female brief): the callback now also carries her "use for my plan" answer, so the call moved a few lines down; it is still the same call */ && /setBreastfeeding\(X\.S\.profile, 'skin'/.test(src('js/skinroutine-ui.js')) && /const said = safetySaid\(s\); onLifeStage\(\{ permission: null, breastfeeding: said\.breastfeeding/.test(src('js/cycle/ui.js')) /* 29 Dec 2026: the same answer, from js/cycle/outside.js */);
ok('breastfeeding stays on this phone (not in the coach sync)', !/breastfeeding/.test(src('js/dash.js')));

console.log(`lifestage: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
