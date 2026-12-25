// Twin brief, requirement 14 (25 Dec 2026): energy availability.
//   • the low-energy concern does not vanish at a one-calorie adherence boundary (1,595 against 1,596 kcal)
//   • a formula from a food log names no condition: no REDs, no eating disorder, no "you have"
//   • no calorie pressure while the concern is open, trusted or not
//   • data quality and missing logs: a thin or half-logged week is "unsure", and a missing day is never zero
// Synthetic records only. Same result in TZ=Asia/Dubai and TZ=Asia/Karachi.
import assert from 'node:assert/strict';
import { gather, EA_LINE, EA_QUALITY } from '../js/brain-signals.js';
import * as BT from '../js/brain-today.js';
import { RULE, SETTINGS } from '../js/brain-rules.js';
import { todayHooks } from '../js/brain-hooks.js';
import { targets } from '../js/nutrition.js';

let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const eq = (a, b, m) => { n++; assert.deepEqual(a, b, m); };
const now = new Date(2026, 11, 25, 12).valueOf(), D = 864e5;
const profile = { sex: 'female', age: 24, heightCm: 165, weightKg: 60, bodyFat: 20, trainDays: 4, stepsBand: 'active', goal: 'lose' };
/** A week of records. kcal: one figure for every logged day, or a list (null = no log that day). burn: kcal per session. */
const week = ({ kcal = 1680, days = 7, sessions = 4, burn = 700, p = profile } = {}) => {
  const list = Array.isArray(kcal) ? kcal : Array.from({ length: days }, () => kcal);
  return { profile: { ...p }, sessions: [], loads: [], readiness: [], moodLog: [],
    food: { log: list.map((k, i) => (k == null ? null : { at: now - (i + 1) * D, kcal: k, protein: 120 })).filter(Boolean) },
    burns: Array.from({ length: sessions }, (_, i) => ({ at: now - (i + 1) * D, kcal: burn })) };
};
const ea = S => gather(S, { now }).signals.ea;
const decide = S => BT.decideToday(S, { now });

/* ---------- 1. the brief's case: 60 kg, 20% body fat, four 700 kcal sessions ---------- */
{ const target = targets(profile).kcal, a = [1595, 1596, 1680].map(k => ea(week({ kcal: k })));
  eq(a.map(x => x.low), [true, true, true], 'low at 1,595, at 1,596 and at the target itself');
  eq(a.map(x => x.value), [25, 25, 27], 'about 25 to 27 kcal per kg of lean mass');
  eq(a.map(x => x.atTarget), [1595 >= 0.95 * target, 1596 >= 0.95 * target, true], 'atTarget is still reported as a fact');
  ok(a[0].atTarget !== a[1].atTarget && a[0].low === a[1].low, 'the adherence boundary no longer decides anything');
  for (const k of [1595, 1596, 1680]) { const d = decide(week({ kcal: k }));
    ok(d.fired.includes('safety.low-energy') && d.changes.some(c => c.setting === 'food' && c.value === 'eat-enough'), `the plan says "eat enough" at ${k} kcal`);
    ok(BT.planAdjust(d)?.noIncrease === true, `nothing is added to the plan at ${k} kcal`); } }

/* ---------- 2. the line is the published one, and only the figure crosses it ---------- */
{ eq(EA_LINE, 30, '30 kcal per kg of fat-free mass (Loucks; IOC 2023; Female Athlete Triad Coalition 2025)');
  const target = targets(profile).kcal;
  for (let k = 1400; k <= 2400; k += 7) { const x = ea(week({ kcal: k })); ok(x.low === (x.value < 30) && x.concern === x.low && x.unsure === false, `at ${k} kcal the concern follows the figure (${x.value}), not the target (${target})`); }
  const fine = ea(week({ kcal: 2300 }));
  eq([fine.low, fine.unsure, fine.concern, fine.quality], [false, false, false, 'good'], 'positive control: enough food for the training is no concern');
  ok(!decide(week({ kcal: 2300 })).fired.some(id => /energy/.test(id)), 'and no energy rule fires');
  // the same intake with little training is fine: training demand is part of the figure
  ok(ea(week({ kcal: 1680, sessions: 1, burn: 300 })).low === false, 'the same 1,680 kcal with one light session is not low'); }

/* ---------- 3. data quality and missing logs ---------- */
{ eq([EA_QUALITY.minDays, EA_QUALITY.partial], [5, 0.6], 'the two quality figures [J]');
  // four logged days of seven: the app cannot tell
  const thin = week({ kcal: [1500, null, 1500, null, 1500, null, 1500] }), x = ea(thin), d = decide(thin);
  eq([x.low, x.unsure, x.concern, x.quality, x.daysLogged], [false, true, true, 'limited', 4], 'four logged days under the line: unsure, not low');
  ok(/only 4 of the last 7 days have a food log/.test(x.doubts.join(' ')), 'it says why');
  ok(d.fired.includes('safety.energy-unsure') && !d.fired.includes('safety.low-energy'), 'the "unsure" rule fires in its place');
  ok(!d.changes.some(c => ['volume', 'intensity', 'session', 'food'].includes(c.setting)), 'an unsure figure changes nothing in the plan or the food advice');
  ok(BT.planAdjust(d)?.noIncrease === true, 'but nothing is added while it is unresolved');
  const card = d.allCards.find(c => c.id === 'safety.energy-unsure');
  ok(card && /the app cannot tell/.test(card.text) && /no calorie target is being pushed/.test(card.text) && /doctor or dietitian/.test(card.text), 'the card says the app cannot tell and points to a professional');
  // a half-logged day drags the average down: unsure, not low
  const half = week({ kcal: [2300, 2300, 400, 2300, 350, 2300, 2300] }), h = ea(half);
  eq([h.low, h.unsure], [false, h.below], 'two half-logged days never make a trusted "low"');
  ok(/2 logged days look incomplete/.test(h.doubts.join(' ')), 'and are named');
  ok(ea(week({ kcal: [2300, 2300, 2300, 2300, 2300, 2300, 1700] })).quality === 'good', 'a lighter day (74% of her middle day) is still a whole day');
  // three logged days: no figure at all. A missing day is never counted as zero.
  const three = week({ kcal: [1200, null, 1200, null, null, null, 1200] });
  eq(ea(three), undefined, 'three logged days: no figure');
  ok(!decide(three).fired.some(id => /energy/.test(id)), 'and no rule: missing logs are not low intake');
  eq(ea(week({ kcal: [1680, 1680, null, 1680, 1680, 1680, null] })).value, ea(week({ kcal: 1680 })).value, 'two missing days do not lower the average');
  eq(ea({ profile, food: { log: [] }, burns: [] }), undefined, 'no food log: nothing is said');
  // the training side: a watch burn or an estimate, and it is labelled
  eq(ea(week({})).trainingFrom, 'watch', 'burns from a watch are labelled');
  const est = week({ sessions: 0 }); est.loads = [1, 2, 3, 4].map(i => ({ at: now - i * D, minutes: 60, rpe: 7 }));
  eq(ea(est).trainingFrom, 'estimate', 'minutes at 6 kcal a minute are labelled an estimate'); }

/* ---------- 4. no calorie pressure while the concern is open ---------- */
{ // over the calorie target AND under the line (very heavy training): "keep portions to your target" must not appear
  const heavy = week({ kcal: 2000, sessions: 7, burn: 1000 }), d = decide(heavy), x = d.signals.ea;
  ok(d.signals.kcal.pct > 15 && x.low, `fixture: ${d.signals.kcal.pct}% over target with ${x.value} kcal per kg left`);
  ok(!d.fired.includes('trend.portion') && !d.changes.some(c => c.value === 'portion'), 'no portion nudge beside a low-energy concern');
  const hooks = todayHooks(d);
  eq([hooks.food.portion, hooks.food.eatEnough, hooks.food.noCaloriePressure], [false, true, true], 'Food is told: eat enough, no calorie pressure');
  // the same when the log is too thin to trust
  const thinHeavy = week({ kcal: [2000, null, 2000, 2000, null, 2000, null], sessions: 7, burn: 1000 }), d2 = decide(thinHeavy);
  ok(d2.signals.ea.unsure && !d2.fired.includes('trend.portion'), 'no portion nudge while unsure either');
  eq(todayHooks(d2).food.noCaloriePressure, true, 'Food is told the same on an unsure day');
  // positive control: over target with no concern does get the nudge, so the guard is what stops it
  const over = week({ kcal: 2400, sessions: 1, burn: 200 }), d3 = decide(over);
  ok(d3.fired.includes('trend.portion') && todayHooks(d3).food.noCaloriePressure === false, 'positive control: the portion nudge exists when there is no concern'); }

/* ---------- 5. age: under 18 the adult figure is not shown, and "eat enough" still protects ---------- */
{ const teen = week({ kcal: 1500, p: { ...profile, age: 16, ageBand: 'under18' } }), x = ea(teen), d = decide(teen);
  eq([x.value, x.unit, x.minor], [null, '', true], 'no adult number is shown under 18');
  ok(!/\d/.test(x.say) && !/kcal/.test(x.say), 'nor in the sentence');
  ok(x.low && d.fired.includes('safety.low-energy') && !d.fired.includes('trend.portion'), 'a low week still says "eat enough" and never "portion"'); }

/* ---------- 6. it names no condition ---------- */
{ const NAMES = /\bREDs?\b|RED-S|eating disorder|anorexi|bulimi|diagnos|you (?:may |might |could )?have (?:a|an|low|red|signs)\b|deficien|syndrome|triad/i;
  const texts = [RULE['safety.energy-unsure'].card.text, SETTINGS.food['eat-enough'].text, BT.flagReason([RULE['safety.low-energy']]), BT.flagReason([RULE['safety.energy-unsure']])];
  for (const S of [week({ kcal: 1595 }), week({ kcal: [1500, null, 1500, null, 1500, null, 1500] }), week({ kcal: 1500, p: { ...profile, age: 16 } }), week({ kcal: 1500, p: { ...profile, bodyFat: undefined }, sessions: 0 })]) {
    if (!S.burns.length) S.loads = [1, 2, 3, 4, 5, 6].map(i => ({ at: now - i * D, minutes: 90, rpe: 8 }));
    const d = decide(S), x = d.signals.ea;
    if (x) texts.push(x.label, x.say, ...x.doubts);
    texts.push(...d.changes.map(c => `${c.text} ${c.why}`), ...d.allCards.map(c => c.text || ''));
  }
  for (const t of texts) ok(!NAMES.test(t), `names no condition: ${t}`);
  ok(texts.length >= 12 && texts.some(t => /kcal per kg of lean mass/.test(t)), 'the scan read real sentences');
  ok(!RULE['safety.low-energy'].card && RULE['safety.energy-unsure'].tier === 1 && RULE['safety.energy-unsure'].blocksIncrease === true, 'the unsure rule is a hold, not a verdict'); }

console.log(`tw-energy: all ${n} pass`);
