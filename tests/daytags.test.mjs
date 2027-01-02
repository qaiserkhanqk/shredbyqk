// Day tags and their patterns (js/daytags.js): storage, the 5 + 5 day rule, the noise threshold, the wording, and a
// null simulation that keeps chance "patterns" rare. Run: node tests/daytags.test.mjs
import * as T from '../js/daytags.js';
import { foodWeekSummary } from '../js/foodsync.js';
import { profileBrief } from '../js/chatbot.js';
import { dayKey } from '../js/weekly.js';
let fails = 0;
const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${got !== undefined ? `  — ${JSON.stringify(got)}` : ''}`); if (!ok) fails++; };
const D = 864e5, now = new Date('2026-12-05T10:00:00').getTime();
const keyAgo = n => dayKey(now - n * D), at = (n, h = 7) => { const d = new Date(now - n * D); d.setHours(h, 0, 0, 0); return d.getTime(); };
function lcg(seed) { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }
const gauss = r => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());

// ---- Tags: built-ins (desi, no alcohol), custom ids, toggling
check('built-in tags include late dinner, dawat, chai after 6pm, mithai, fasting', ['late-dinner', 'dawat', 'late-chai', 'mithai', 'fasting', 'sitting', 'travel', 'stress', 'poor-sleep'].every(id => T.TAGS.some(t => t.id === id)));
check('no alcohol tag', !T.TAGS.some(t => /alcohol|drink|beer|wine/i.test(t.label + t.id)));
check('custom id is a slug', T.customId('Gym at night!') === 'c:gym-at-night', T.customId('Gym at night!'));
const tags = {};
T.toggleTag(tags, '2026-12-01', 'dawat'); T.toggleTag(tags, '2026-12-01', 'late-dinner');
check('toggle adds', tags['2026-12-01'].length === 2);
T.toggleTag(tags, '2026-12-01', 'dawat'); T.toggleTag(tags, '2026-12-01', 'late-dinner');
check('toggle removes, and empty days are dropped', !('2026-12-01' in tags));
check('custom tag label reads in the line', T.tagInfo('c:gym-at-night', [{ id: 'c:gym-at-night', label: 'Gym at night' }]).day === '“Gym at night”');

// ---- Morning score
check('one-tap feel maps to 0–100', T.morningScore({ feel: 'great' }) > T.morningScore({ feel: 'ok' }) && T.morningScore({ feel: 'ok' }) > T.morningScore({ feel: 'rough' }));
check('Hooper items win over the one-tap feel', T.morningScore({ feel: 'rough', sleepQ: 1, fatigue: 1, stress: 1, soreness: 1 }) === 100);

// ---- A person whose late-dinner days are followed by a higher morning weight (+0.5 kg), with noise
function person({ tagEvery = 3, effect = 0.5, tagId = 'late-dinner', days = 60, seed = 3, noise = 0.15 } = {}) {
  const r = lcg(seed), tg = {}, weights = [];
  let base = 80;
  for (let n = days; n >= 0; n--) {
    const tagged = n > 0 && n % tagEvery === 0;
    if (tagged) tg[keyAgo(n)] = [tagId];
    // Morning weight on day n reflects the evening of day n+1.
    const prevTagged = (tg[keyAgo(n + 1)] || []).includes(tagId);
    weights.push({ at: at(n), kg: Math.round((base + (prevTagged ? effect : 0) + gauss(r) * noise) * 10) / 10 });
  }
  return { tags: tg, weights };
}
const p1 = person();
const r1 = T.patterns({ ...p1, now });
const ins = r1.insights.find(i => i.tag === 'late-dinner');
check('late-dinner pattern found on weight', ins?.outcome === 'weight' && ins.diff > 0.3, ins && { d: ins.diff, t: ins.t });
check('wording: "usually … higher", next-morning weight, no "cause"', /^On late-dinner days, your next-morning weight was usually \d(\.\d)? kg higher/.test(ins?.line || '') && !/cause/i.test(ins.line), ins?.line);

// ---- Fewer than 5 tagged days → progress, "needs N more"
const few = person({ tagEvery: 15, days: 60 }); // 4 tagged days
const r2 = T.patterns({ ...few, now });
const pr = r2.progress.find(p => p.tag === 'late-dinner');
check('4 tagged days → no insight yet', !r2.insights.length && pr, r2.insights);
check('progress says how many more tagged days', pr?.need === 1 && /needs 1 more tagged day/.test(pr.line), pr?.line);

// ---- Days older than 90 days don't count
const old = { tags: {}, weights: [] };
for (let n = 100; n <= 130; n++) { old.tags[keyAgo(n)] = ['dawat']; }
check('tags older than 90 days are ignored', !T.patterns({ ...old, now }).progress.length && !T.patterns({ ...old, now }).insights.length);

// ---- A tiny difference is never shown, even with lots of days (practical minimum)
const tiny = person({ effect: 0.1, noise: 0.02, tagEvery: 2, days: 80 });
const r3 = T.patterns({ ...tiny, now });
check('0.1 kg difference → no insight (under 0.2 kg)', !r3.insights.length, r3.insights.map(i => i.diff));
check('compare(): needs 5 and 5', T.compare([1, 1, 1, 1], [0, 0, 0, 0, 0], 'weight') === null && T.compare([1, 1, 1, 1, 1], [0, 0, 0, 0, 0], 'weight').shown === true);

// ---- Calories over target and the next morning's feel
const kc = { tags: {}, log: [], mornings: [] };
for (let n = 1; n <= 40; n++) {
  const dawat = n % 4 === 0;
  if (dawat) kc.tags[keyAgo(n)] = ['dawat'];
  kc.log.push({ at: at(n, 13), meal: 'Lunch', kcal: 900 + (dawat ? 500 : 0) + (n % 3) * 40 }, { at: at(n, 20), meal: 'Dinner', kcal: 900 + (n % 5) * 30 });
}
const over = T.kcalOverByDay(kc.log, () => 2000, {}, now);
const r4 = T.patterns({ tags: kc.tags, kcalOver: over, now });
const ik = r4.insights.find(i => i.tag === 'dawat');
check('dawat → calories over target pattern', ik?.outcome === 'kcal' && ik.diff > 400, ik && ik.line);
check('kcal wording', /On dawat or eating-out days, you usually ate about [\d,]+ kcal more against your target than on other days\./.test(ik?.line || ''), ik?.line);
check('half-logged days are left out of calories', Object.keys(T.kcalOverByDay([{ at: at(2, 13), meal: 'Lunch', kcal: 300 }], () => 2000, {}, now)).length === 0);
check('days marked "didn\'t log everything" are left out', Object.keys(T.kcalOverByDay(kc.log, () => 2000, { [keyAgo(4)]: true }, now)).length === Object.keys(over).length - 1);

// ---- Sleep isn't compared for the "poor sleep" tag (circular)
const sl = { tags: {}, mornings: [] };
for (let n = 1; n <= 40; n++) { if (n % 3 === 0) sl.tags[keyAgo(n)] = ['poor-sleep']; sl.mornings.push({ at: at(n - 1, 7), feel: 'ok', sleepH: (sl.tags[keyAgo(n)] ? 5 : 7.5) }); }
check('poor-sleep tag: no sleep "pattern"', !T.patterns({ ...sl, now }).insights.some(i => i.outcome === 'sleep'));
const sl2 = { tags: {}, mornings: sl.mornings };
for (const [k, v] of Object.entries(sl.tags)) sl2.tags[k] = v.map(() => 'late-chai');
const is2 = T.patterns({ ...sl2, now }).insights.find(i => i.tag === 'late-chai');
check('chai after 6pm → slept less (sleep wording)', is2?.outcome === 'sleep' && /you usually slept about 2\.5 hours less that night/.test(is2.line), is2?.line);

// ---- Null simulation: no real effect anywhere → chance "patterns" must be rare
{
  let shown = 0, tests = 0;
  for (let s = 0; s < 300; s++) {
    const r = lcg(1000 + s), tg = {}, weights = [], mornings = [], log = [], rhr = {};
    for (let n = 90; n >= 0; n--) {
      if (n > 0) { const t = T.TAGS.filter(() => r() < 0.2).map(x => x.id); if (t.length) tg[keyAgo(n)] = t; }
      if (r() < 0.7) weights.push({ at: at(n), kg: Math.round((75 + gauss(r) * 0.5) * 10) / 10 });
      if (r() < 0.6) mornings.push({ at: at(n), feel: ['great', 'ok', 'rough'][Math.floor(r() * 3)], sleepH: Math.round((7 + gauss(r)) * 2) / 2 });
      if (r() < 0.9) rhr[keyAgo(n)] = { value: Math.round(58 + gauss(r) * 2.5) };
      if (n > 0 && r() < 0.6) log.push({ at: at(n, 13), meal: 'Lunch', kcal: 1000 + gauss(r) * 250 }, { at: at(n, 20), meal: 'Dinner', kcal: 1000 + gauss(r) * 250 });
    }
    const res = T.patterns({ tags: tg, weights, mornings, kcalOver: T.kcalOverByDay(log, () => 2000, {}, now), rhr, now });
    shown += res.insights.length; tests += res.insights.length + res.progress.length;
  }
  const rate = shown / tests;
  check('null simulation: under 5% of tags show a chance pattern', rate < 0.05, { shown, tags: tests, rate: +rate.toFixed(3) });
}

// ---- The coach summary and Muhammad's context carry the lines
{
  const S = { profile: { name: 'Ali', weightKg: 80, heightCm: 178, age: 30, sex: 'male', dietGoal: 'lose' }, sessions: [],
    food: { log: [{ at: now - 3600e3, meal: 'Lunch', kcal: 700, protein: 30, ref: { t: 'dish', id: 'roti' }, opts: {}, name: 'Roti' }], weights: p1.weights, dayTags: p1.tags, water: {}, steps: {} } };
  const wk = foodWeekSummary(S, now);
  check('food_week.patterns has the late-dinner line', wk.patterns?.some(x => x.tag === 'late-dinner' && /usually/.test(x.line)), wk.patterns);
  const brief = profileBrief({ name: 'Ali', food_week: wk });
  check('Muhammad reads the patterns (as patterns, not causes)', /Patterns in their day tags \(patterns, not causes\): On late-dinner days/.test(brief), brief.split('\n').find(l => /Patterns/.test(l)));
}

console.log(fails ? `\n${fails} failed` : '\nall day-tag checks pass');
process.exit(fails ? 1 : 0);
