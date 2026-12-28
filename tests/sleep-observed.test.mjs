// Retrospective sleep observation (js/cycle/sleepwindows.js): QK brief sections 7 and 13. Synthetic data only.
// Run: node tests/sleep-observed.test.mjs
import assert from 'node:assert/strict';
import * as M from '../js/cycle/model.js';
import { addDays } from '../js/cycle/dates.js';
import { classifySleepRows, observedSleep, sleepWindowRows, SLEEP_RULE, SLEEP_KINDS } from '../js/cycle/sleepwindows.js';
import { premenstrualPatterns, premenstrualNow } from '../js/cycle/premenstrual.js';
import { estimateNext } from '../js/cycle/predict.js';
import { FIXTURES, fixtureState, TODAY } from '../tools/sleep-fixtures.mjs';
import { FORBIDDEN } from '../research/lib/policy.js';

let fails = 0, count = 0;
const check = (n, ok, d = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };

// ---- 1. The brief's 14-check reference snippet, run against this implementation's core ----
const observedSleepCore = rows => classifySleepRows(rows).kind;
{
  const row = (pre, base = 'ggggggg') => ({ pre, base });
  const repeat = (p, b) => Array.from({ length: 3 }, () => row(p, b));
  for (const [p, want] of [
    ['gggppgg', 'pair-4-3'], ['...pp..', 'learning'], ['.....p.', 'learning'],
    ['ggggppp', 'last-three'], ['gggpppp', 'last-four'], ['ggggggg', 'no-finding'],
    ['pppgggg', 'broad'], ['gggppog', 'pair-4-3'], ['gggpp.g', 'pair-4-3'],
  ]) assert.equal(observedSleepCore(repeat(p)), want);
  assert.equal(observedSleepCore(repeat('ppppppp', 'ppppppp')), 'general-support');
  assert.equal(observedSleepCore(repeat('gggppgg', 'ggg....')), 'learning');
  assert.equal(observedSleepCore([...repeat('gggppgg'), row('...pp..')]), 'learning');
  assert.equal(observedSleepCore([...repeat('gggppgg'), row('ggggggg')]), 'no-finding');
  assert.equal(observedSleepCore(repeat('gggppgg').slice(1)), 'learning');
  check('14 retrospective checks from the brief pass against classifySleepRows', true);
}

// ---- 2. Agreement with the brief's reference function on random rows ----
function referenceObservedSleep(rows) { // verbatim logic of the brief's reference (section 13)
  const recent = rows.slice(-3);
  if (recent.length < 3) return 'learning';
  const rated = s => [...s].filter(v => 'pgo'.includes(v)).length;
  const rate = s => [...s].filter(v => v === 'p').length / rated(s);
  const valid = s => typeof s === 'string' && /^[pgo.]{7}$/.test(s);
  const every = fn => recent.every(({ pre, base }) => fn(pre, base));
  if (!every((p, b) => valid(p) && valid(b) && rated(b) >= 4)) return 'learning';
  const narrow = every((p, b) => rated(p.slice(-4)) >= 3);
  const broad = every(p => rated(p) >= 5);
  if (!narrow && !broad) return 'learning';
  if (every((p, b) => rate(b) >= 0.5)) return 'general-support';
  if (narrow && every((p, b) => rate(p.slice(-4)) > rate(b))) {
    if (every(p => p.endsWith('pppp'))) return 'last-four';
    if (every(p => p.endsWith('ppp'))) return 'last-three';
    if (every(p => p.slice(3, 5) === 'pp')) return 'pair-4-3';
  }
  if (broad && every((p, b) => rate(p) - rate(b) >= 0.30)) return 'broad';
  return broad ? 'no-finding' : 'learning';
}
{
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = w => { const r = rnd(); return r < w[0] ? 'p' : r < w[0] + w[1] ? 'g' : r < w[0] + w[1] + w[2] ? 'o' : '.'; };
  const str = w => Array.from({ length: 7 }, () => pick(w)).join('');
  let bad = null, seen = new Set();
  for (let i = 0; i < 20000 && !bad; i++) {
    const n = 2 + Math.floor(rnd() * 3), wp = [rnd() * 0.8, 0.4, 0.15, 0.25], wb = [rnd() * 0.6, 0.5, 0.15, 0.2];
    const rows = Array.from({ length: n }, () => ({ pre: rnd() < 0.3 ? 'ggg' + Array.from({ length: 4 }, () => pick([0.85, 0.1, 0.05, 0])).join('') : str(wp), base: str(wb) }));
    const a = classifySleepRows(rows).kind, b = referenceObservedSleep(rows); seen.add(b);
    if (a !== b) bad = { rows, a, b };
  }
  check('core agrees with the reference on 20,000 random histories', !bad, JSON.stringify(bad));
  check('the random histories reached every kind', SLEEP_KINDS.every(k => seen.has(k)), [...seen].join(','));
}

// ---- 3. The six-fixture table through the real model API ----
const WANT = { pair: 'pair-4-3', 'sparse pair': 'learning', 'one sparse': 'learning', 'last 3': 'last-three', 'last 4': 'last-four', 'all good': 'no-finding' };
for (const f of FIXTURES) {
  const s = fixtureState(f), o = observedSleep(s, TODAY), pm = premenstrualPatterns(s, TODAY), sleepPats = pm.patterns.filter(p => p.category === 'sleep');
  check(`fixture "${f[0]}": kind ${WANT[f[0]]}`, o.kind === WANT[f[0]], o.kind);
  const finding = ['pair', 'last 3', 'last 4'].includes(f[0]);
  check(`fixture "${f[0]}": premenstrualPatterns shows sleep ${finding ? 'exactly once' : 'not at all'}`, sleepPats.length === (finding ? 1 : 0), JSON.stringify(pm.patterns));
  if (finding) check(`fixture "${f[0]}": one message, no second pair message`, sleepPats[0].kind === o.kind && (o.kind !== 'last-four' || !/nights 4 and 3/.test(sleepPats[0].text)) && (o.kind !== 'last-three' || !/nights 4 and 3/.test(sleepPats[0].text)));
  if (f[0].startsWith('sparse') || f[0] === 'one sparse') check(`fixture "${f[0]}": reported as insufficient coverage`, o.status === 'insufficient' && o.suppressed === 'coverage', `${o.status} ${o.suppressed}`);
  const legacy = premenstrualPatterns(s, TODAY, { sleepRule: 'legacy' }).patterns.map(p => p.category);
  check(`fixture "${f[0]}": the old rule is still runnable as a baseline`, Array.isArray(legacy));
}
{
  const o = observedSleep(fixtureState(FIXTURES[0]), TODAY);
  check('output carries period starts, counts, coverage, rule version and exclusions',
    o.periodStarts.length === 4 && o.cycles.every(c => c.counts && c.preNights.length === 7 && c.baseNights.length === 7) && o.coverage.narrow.join() === '4/4,4/4,4/4' && o.ruleVersion === SLEEP_RULE.version && Array.isArray(o.exclusions));
  check('the pair text gives the offsets and the period dates', /nights 4 and 3/.test(o.text) && /29 Jan/.test(o.text) && o.offsets.join() === '-4,-3');
  check('no forbidden or diagnostic wording in any fixture output', FIXTURES.every(f => { const t = JSON.stringify(observedSleep(fixtureState(f), TODAY)); return !FORBIDDEN.some(([, re]) => re.test(t)) && !/\b(insomnia|disorder|diagnos|accurate|validated|treat|cure)\w*/i.test(t); }));
}

// ---- 4. Date check from the brief: confirmed start on 10 December ----
const AT = '2026-01-01T00:00:00.000Z';
function decemberState() {
  const s = M.blankState('u'); M.giveConsent(s, AT); M.setCategory(s, 'sleep', true, { at: AT });
  const starts = ['2026-09-17', '2026-10-15', '2026-11-12', '2026-12-10'];
  for (const st of starts) M.logPeriodStart(s, st, { today: '2026-12-11', at: AT });
  for (let i = 0; i < 3; i++) {
    const A = starts[i], B = starts[i + 1];
    for (let k = 3; k < 10; k++) M.logDay(s, addDays(A, k), { sleep: 'good' }, { at: AT });
    for (let k = 1; k <= 7; k++) M.logDay(s, addDays(B, -k), { sleep: k === 4 || k === 3 ? 'poor' : 'good' }, { at: AT });
  }
  return s;
}
{
  const s = decemberState(), o = observedSleep(s, '2026-12-11'), last = o.cycles.at(-1);
  check('start 10 Dec: night 6 Dec is offset −4 and 7 Dec is −3', last.preNights[3] === '2026-12-06' && last.preNights[4] === '2026-12-07' && o.kind === 'pair-4-3', `${last.preNights} ${o.kind}`);
  const p = s.periods.find(x => x.start === '2026-12-10'); M.editPeriod(s, p.id, { start: '2026-12-12' }, { today: '2026-12-13', at: AT });
  const o2 = observedSleep(s, '2026-12-13'), last2 = o2.cycles.at(-1);
  check('editing the start to 12 Dec moves those nights to −6 and −5', last2.preNights[1] === '2026-12-06' && last2.preNights[2] === '2026-12-07');
  check('the old pair is retired when it no longer qualifies', o2.kind !== 'pair-4-3', o2.kind);
  check('the recorded nights are never shifted to keep an insight', s.days['2026-12-06'].sleep === 'poor' && s.days['2026-12-07'].sleep === 'poor');
}

// ---- 5. Cycle choice happens before outcomes; exclusions; abstentions ----
{
  // Latest cycle sparse: "Still learning", never an older cycle that happens to fit.
  const s = decemberState(); M.logPeriodStart(s, '2027-01-07', { today: '2027-01-08', at: AT });
  for (let k = 3; k < 10; k++) M.logDay(s, addDays('2026-12-10', k), { sleep: 'good' }, { at: AT }); // nothing before 7 Jan
  const o = observedSleep(s, '2027-01-08');
  check('a sparse latest cycle gives "Still learning", not an older success', o.kind === 'learning' && o.cycles.at(-1).nextStart === '2027-01-07', `${o.kind}`);
}
{
  // An unusable latest cycle (marked missed log) is excluded by structure, and the three before it are used.
  const s = decemberState(); M.logPeriodStart(s, '2027-01-07', { today: '2027-01-08', at: AT });
  const p = s.periods.find(x => x.start === '2027-01-07'); M.editPeriod(s, p.id, { missedBefore: true }, { today: '2027-01-08', at: AT });
  const o = observedSleep(s, '2027-01-08');
  check('an unusable cycle is listed in exclusions and skipped by structure', o.exclusions.some(e => e.start === '2026-12-10' && e.reason === 'unusable') && o.kind === 'pair-4-3');
}
{
  const s = decemberState(); M.logDay(s, '2026-12-06', { unwell: true }, { at: AT });
  const o = observedSleep(s, '2026-12-11');
  check('a night marked Unwell is left out and listed', o.excludedNights.some(n => n.date === '2026-12-06' && n.reason === 'unwell') && o.kind !== 'pair-4-3');
}
{
  const s = decemberState(); M.setSituation(s, 'hormonalContraception', true, { at: AT });
  const o = observedSleep(s, '2026-12-11');
  check('on hormonal contraception: no cycle-timed sleep claim', o.status === 'not-appropriate' && !o.finding);
}
{
  const s = M.blankState('u'); M.giveConsent(s, AT);
  check('sleep logging off: not appropriate, nothing found', observedSleep(s, '2026-12-11').status === 'not-appropriate');
  check('no consent: null', observedSleep(M.blankState('x'), '2026-12-11') === null);
  const w = sleepWindowRows(decemberState(), '2026-12-11');
  check('only three cycles are chosen, from at most the recent six', w.chosen.length === 3);
}
{
  // Poor all month: general support, not a cycle conclusion.
  const s = decemberState(); for (const d of Object.keys(s.days)) if (s.days[d].sleep) M.logDay(s, d, { sleep: 'poor' }, { at: AT });
  const o = observedSleep(s, '2026-12-11');
  check('poor sleep through the month gives general support, not a cycle claim', o.kind === 'general-support' && !o.finding && o.suppressed === 'poor_all_month');
  check('...and premenstrualPatterns does not list sleep', !premenstrualPatterns(s, '2026-12-11').patterns.some(p => p.category === 'sleep'));
}

// ---- 6. The old premenstrual route cannot prompt about sleep in parallel ----
{
  const s = decemberState(), day = '2027-01-02', est = estimateNext(s, day);
  const pm = premenstrualPatterns(s, day);
  check('the sleep observation is listed in her pattern', pm.patterns.some(p => p.category === 'sleep'));
  check('premenstrualNow asks nothing about sleep (sleepoffer.js owns sleep timing)', premenstrualNow(s, day, est) === null);
}
{
  // Another symptom still works through the old route, with its rule unchanged.
  const s = decemberState(); M.setCategory(s, 'cravings', true, { at: AT });
  const starts = ['2026-09-17', '2026-10-15', '2026-11-12', '2026-12-10'];
  for (let i = 0; i < 3; i++) { for (let k = 4; k <= 10; k++) M.logDay(s, addDays(starts[i], k - 1), { cravings: 'none' }, { at: AT }); for (let k = 1; k <= 5; k++) M.logDay(s, addDays(starts[i + 1], -k), { cravings: 'strong' }, { at: AT }); }
  const day = '2027-01-02', now = premenstrualNow(s, day, estimateNext(s, day));
  check('cravings still prompt through the old route, without a sleep question', now && now.questions.some(q => q.category === 'cravings') && !now.questions.some(q => q.category === 'sleep'), JSON.stringify(now?.questions?.map(q => q.category)));
}

console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`);
process.exit(fails ? 1 : 0);
