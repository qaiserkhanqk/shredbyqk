// domaintrain, Mind: mood series × context × country × sleep through the real brain, Mind check, mood care card and
// habit cards (tools/domaintrain/mind.mjs). Fails on any violation type not in KNOWN, plus direct routing checks.
// Before the 10 Dec 2026 fixes: 1,440 violations in 6 types (clock-time caffeine for fasting and shift workers, no
// pregnancy limit, coffee advice for under-18s, fixed-wake advice for shift workers, support card lost when check-ins
// were switched off, 7 low days logged every other day never reaching support). Pure; node tests/domaintrain-mind.test.mjs.
import { runMind, summarise } from '../tools/domaintrain/mind.mjs';
import * as BT from '../js/brain-today.js';
import { moodLowFortnight, MOOD_LOW_MIN_DAYS } from '../js/brain-signals.js';
import { RULE, test as ruleTest } from '../js/brain-rules.js';
import { addDays } from '../js/health.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const KNOWN = {}; // empty: every type found on 10 Dec 2026 is fixed

const t0 = Date.now(), r = runMind({ profiles: 40 }), secs = (Date.now() - t0) / 1000;
console.log(`domaintrain mind: ${r.cases} cases, ${r.violations.length} violations, ${secs.toFixed(1)} s`);
ok('2,000+ scenarios', r.cases >= 2000, r.cases);
for (const s of summarise(r.violations)) ok(`no new violation: ${s.type}`, !!KNOWN[s.type], s.examples);
ok('support card seen', r.stats.support > 0 && r.stats.cards['mind.support'] > 0, r.stats);
ok('every caffeine variant exercised', ['habits.caffeine', 'habits.caffeine-ramadan', 'habits.caffeine-shift', 'habits.caffeine-pregnant', 'habits.caffeine-young'].every(k => r.stats.cards[k] > 0), r.stats.cards);
ok('shift-sleep card replaces fixed wake time', r.stats.cards['habits.shift-sleep'] > 0 && !r.stats.cards['habits.wake-time'], r.stats.cards);
ok('under 10 s', secs < 10, secs);

/* Direct routing checks */
const NOW = Date.parse('2026-12-10T08:00:00'), TODAY = '2026-12-10';
const log = moods => moods.map((m, i) => ({ day: addDays(TODAY, i - moods.length + 1), at: NOW, mood: m })).filter(e => e.mood != null);
ok('7 logged low days in 14 → support', !!moodLowFortnight(log([1, null, 2, null, 1, null, 2, null, 1, null, 2, null, 1, null]), NOW) && MOOD_LOW_MIN_DAYS === 7);
ok('6 logged low days → not yet', !moodLowFortnight(log([1, null, 2, null, 1, null, 2, null, 1, null, 2, null, null, null]), NOW));
ok('mostly good fortnight → no support', !moodLowFortnight(log([4, 4, 2, 4, 5, 4, 1, 4, 4, 3, 4, 4, 2, 4]), NOW));
{
  const S = { profile: { age: 30 }, sessions: [], loads: [], readiness: [], moodLog: log(Array(14).fill(2)), dayBrainPrefs: { off: { checkin: true } } };
  const d = BT.decideToday(S, { now: NOW });
  ok('check-ins switched off: support card still first', d.cards[0]?.id === 'mind.support', d.cards.map(c => c.id));
  ok('check-ins switched off: mood still not used for the plan', !d.signals.mood, Object.keys(d.signals));
}
{ // Ramadan fasting never gets a clock-time caffeine card; "not fasting today" does.
  const sig = { sleep: { value: 5 }, ramadan: { value: 'fasting', fasting: true } };
  ok('fasting: no 1 p.m. caffeine', !ruleTest(RULE['habits.caffeine'].when, sig, {}) && ruleTest(RULE['habits.caffeine-ramadan'].when, sig, {}));
  const nf = { sleep: { value: 5 }, ramadan: { value: 'not fasting today', fasting: false } };
  ok('not fasting today: normal caffeine card', ruleTest(RULE['habits.caffeine'].when, nf, {}) && !ruleTest(RULE['habits.caffeine-ramadan'].when, nf, {}));
}
ok('shift work: a moved wake time is not jet lag', !ruleTest(RULE['recovery.travel'].when, { wakeShift: { value: 8 } }, { shift: true }) && ruleTest(RULE['recovery.travel'].when, { wakeShift: { value: 8 } }, {}));
ok('shift work: travel still counts', ruleTest(RULE['recovery.travel'].when, { travel: { value: true } }, { shift: true }));

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
