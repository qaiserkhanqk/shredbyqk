// Daily brain: signals, rules, decideToday, patterns, DNA slot, context rules (js/brain-*.js).
import * as BS from '../js/brain-signals.js';
import * as BT from '../js/brain-today.js';
import * as BR from '../js/brain-rules.js';
import * as BP from '../js/brain-patterns.js';
import { setExtra } from '../js/brain-checkin.js';
import { addDays } from '../js/health.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const DAY = 864e5, NOW = Date.parse('2026-12-10T08:00:00'), TODAY = '2026-12-10', LAST = '2026-12-09';
const at = (k, h = 8) => Date.parse(`${k}T${String(h).padStart(2, '0')}:00:00`);
const back = n => addDays(TODAY, -n);

/** A person with 28 nights of normal Apple Health data. Override last night / today with opts. */
function health({ sleepH = 7.5, hrv = 60, rhr = 55, temp = 34.0, days = 28, lastSync = LAST, wakeShiftH = 0 } = {}) {
  const nights = {}, nightly = { hrv_sdnn: {}, skin_temp: {} }, daily = { resting_hr: {} };
  for (let i = 1; i <= days; i++) {
    const k = back(i + 1), wob = (i % 3) - 1; // small day-to-day wobble so the SD is real
    if (k > lastSync) continue;
    nights[k] = { asleepMin: (7.5 + wob * 0.3) * 60, start: at(k, 23), end: at(addDays(k, 1), 7), source: 'w', sourceName: 'Apple Watch' };
    nightly.hrv_sdnn[k] = { value: 60 + wob * 4, source: 'w' };
    nightly.skin_temp[k] = { value: 34 + wob * 0.1, source: 'w' };
    daily.resting_hr[addDays(k, 1)] = { value: 55 + wob, source: 'w' };
  }
  if (LAST <= lastSync) {
    nights[LAST] = { asleepMin: sleepH * 60, start: at(LAST, 23), end: at(TODAY, 7 + wakeShiftH), source: 'w', sourceName: 'Apple Watch' };
    nightly.hrv_sdnn[LAST] = { value: hrv, source: 'w' };
    nightly.skin_temp[LAST] = { value: temp, source: 'w' };
    daily.resting_hr[TODAY] = { value: rhr, source: 'w' };
  }
  return { data: { nights, nightly, daily } };
}
const base = (extra = {}) => ({ profile: { sex: 'male', age: 32, goal: 'muscle' }, sessions: [], loads: [], readiness: [], moodLog: [], health: health(), ...extra });
const decide = (S, o = {}) => BT.decideToday(S, { now: NOW, ...o });
const setOf = d => Object.fromEntries(d.changes.map(c => [c.setting, c.value]));
const fired = (d, id) => d.fired.includes(id);
const mood = (S, m = 3) => { S.moodLog.push({ day: TODAY, at: NOW, mood: m }); return S; };
const extra = (S, k, v) => { S.moodLog = setExtra(S.moodLog, TODAY, k, v); return S; };

/* ---- Missing signals mean no action ---- */
{
  const d = decide({ profile: {} });
  ok('empty person: no changes', d.changes.length === 0, d.changes);
  ok('empty person: no cards', d.cards.length === 0, d.cards);
  ok('empty person: no plan adjust', BT.planAdjust(d) === null);
  const g = BS.gather({ profile: {} }, { now: NOW });
  ok('empty person: no signals guessed', Object.keys(g.signals).filter(k => k !== 'mindSessions').length === 0, Object.keys(g.signals));
  const n = decide(base());
  ok('normal data: no changes', n.changes.length === 0, n.changes);
  ok('normal data: signals have baselines', n.signals.hrv?.baseline?.n >= 14 && n.signals.rhr?.baseline && n.signals.sleep?.baseline, n.signals.hrv);
  ok('signal carries freshness and source', n.signals.hrv.at === LAST && /Apple/.test(n.signals.hrv.source));
}

/* ---- Illness needs temperature AND resting HR ---- */
{
  ok('temp only: no illness', !fired(decide(base({ health: health({ temp: 35 }) })), 'safety.illness'));
  ok('RHR only: no illness', !fired(decide(base({ health: health({ rhr: 63 }) })), 'safety.illness'));
  const d = decide(base({ health: health({ temp: 35, rhr: 63 }) }));
  ok('temp + RHR: illness fires', fired(d, 'safety.illness'), d.fired);
  ok('illness: rest day', setOf(d).intensity === 'rest' && setOf(d).session === 'rest-day', setOf(d));
  ok('illness why has real numbers', /°C above your normal/.test(d.changes[0].why) && /bpm above your normal/.test(d.changes[0].why), d.changes[0].why);
  const c = decide(extra(mood(base()), 'ill'));
  ok('"feeling ill" check-in alone fires', fired(c, 'safety.ill-checkin'), c.fired);
}

/* ---- Priority: safety beats bloods beats cycle ---- */
{
  const bloods = { ferritin: { band: 'out', dir: 'low', date: back(30), label: 'Ferritin' } };
  const cycle = { status: 'natural', phase: 'menstrual', evidence: 'observed' };
  const S = extra(extra(mood(base({ profile: { sex: 'female', age: 30 } })), 'cramps', 3), 'ill');
  const d = decide(S, { bloods, cycle });
  ok('safety wins intensity over cycle', setOf(d).intensity === 'rest', setOf(d));
  ok('safety wins session over bloods', setOf(d).session === 'rest-day', setOf(d));
  ok('isolated ferritin is private and cannot prescribe a session', !fired(d, 'bloods.ferritin-low'));
  const S2 = extra(mood(base({ profile: { sex: 'female', age: 30 } })), 'cramps', 3);
  const d2 = decide(S2, { bloods, cycle });
  ok('isolated ferritin cannot drive a food change', !d2.changes.some(c => c.rule === 'bloods.ferritin-low'));
  ok('with ferritin withheld, the eligible cycle rule can still run', fired(d2, 'cycle.period-cramps'));
  const d3 = decide(S2, { cycle: { ...cycle, status: 'hormonal-contraception' } });
  ok('cycle rules only for natural cycles', !fired(d3, 'cycle.period-cramps'), d3.fired);
  const d4 = decide(S2, { cycle: { ...cycle, evidence: 'estimate' } });
  ok('cycle rule needs enough evidence', !fired(d4, 'cycle.period-cramps'), d4.fired);
  ok('cycle reasons are private for the coach', BT.forSync(S2, decide(S2, { cycle })).changes.every(c => c.rule !== 'cycle.period-cramps' || c.why === 'A private signal on their phone'));
}

/* ---- Caps: 2 changes a day, never raise on a flag day ---- */
{
  const S = base({ health: health({ sleepH: 4.5, hrv: 35 }) });
  S.readiness.push({ at: NOW, soreness: 7, fatigue: 6, stress: 6, sleepQ: 6 });
  for (let i = 1; i <= 10; i++) S.readiness.push({ at: NOW - i * DAY, soreness: 2, fatigue: 2, stress: 2, sleepQ: 2 });
  const d = decide(S);
  ok('at most 2 plan changes', d.changes.length <= 2, d.changes);
  // 22 Dec 2026 (QK one-phone brief §5): expected behaviour changed. Her own check-in answers no longer change the
  // session by themselves (they are offered, tests/onephone-devicefree.test.mjs), so this day no longer reaches the cap
  // of 2 through them. Was: ok('the cap is recorded', rejected has 'cap'). The cap itself is checked just below with
  // changes that come from a device and the weather, which are still applied.
  ok('her own check-in answers wait for her confirmation instead of changing the session', d.rejected.some(r => r.reason === 'needs-confirmation' && r.rule === 'recovery.soreness') && d.cards.concat(d.allCards).some(c => c.id === 'recovery.checkin-offer'), d.rejected);
  { const C = base({ health: health({ sleepH: 4.5, wakeShiftH: 5 }) }), dc = decide(C, { tempC: 41 });
    ok('the cap is recorded (3 device or weather changes → 2 kept, 1 recorded as capped)', dc.changes.length === 2 && dc.rejected.some(r => r.reason === 'cap'), { c: dc.changes.map(x => [x.setting, x.rule]), r: dc.rejected.map(x => [x.setting, x.reason]) }); }
  ok('no more than 3 cards', d.cards.length <= 3, d.cards);
  // Progress would add a set, but high stress (recovery tier) blocks any increase.
  const P = base(); P.profile.weeklyGoal = 3;
  for (let i = 0; i < 3; i++) P.sessions.push({ at: NOW - (i + 1) * DAY, ex: 'squat', kg: 100, reps: 5 });
  for (let i = 0; i < 6; i++) { P.sessions.push({ at: NOW - (25 + i * 2) * DAY, ex: i % 2 ? 'bench' : 'squat', kg: 80, reps: 5 }); P.sessions.push({ at: NOW - (3 + i * 2) * DAY, ex: i % 2 ? 'bench' : 'squat', kg: 90, reps: 5 }); }
  const good = decide(P);
  ok('progress adds a set on a good day', setOf(good).volume === 'more', { s: setOf(good), f: good.fired });
  P.readiness.push({ at: NOW, stress: 7 }); for (let i = 1; i <= 8; i++) P.readiness.push({ at: NOW - i * DAY, stress: 2 });
  const blocked = decide(P);
  ok('never raise when a recovery flag is active', setOf(blocked).volume !== 'more' && blocked.rejected.some(r => r.reason === 'no-increase'), { s: setOf(blocked), r: blocked.rejected });
}

/* ---- No flip-flopping within 3 days (unless safety) ---- */
{
  // 22 Dec 2026 (QK one-phone brief §5): expected behaviour changed. This used soreness 7 from a check-in to ask for
  // "volume: less"; a check-in alone now only offers that. The no-flip rule is unchanged and is checked here with a
  // device signal instead (a training-load spike from logged sessions is not available in this fixture, so: a body
  // clock shift from the watch, which asks for a lighter session the day after a "harder" one).
  const S = base({ health: health({ wakeShiftH: 5 }) });
  BT.state(S, NOW).days[back(1)] = { set: { intensity: 'harder' }, rules: { intensity: 'trend.progress' }, undone: {} };
  const d = decide(S);
  ok('no flip-flop: intensity stays', setOf(d).intensity == null && d.rejected.some(r => r.reason === 'no-flip'), { s: setOf(d), r: d.rejected });
  BT.state(S).days[back(4)] = BT.state(S).days[back(1)]; delete BT.state(S).days[back(1)];
  ok('after 3 days it can change', setOf(decide(S)).intensity === 'lighter', setOf(decide(S)));
  { const C = base(); C.readiness.push({ at: NOW, soreness: 7 }); for (let i = 1; i <= 8; i++) C.readiness.push({ at: NOW - i * DAY, soreness: 2 });
    ok('a sore check-in alone: volume is offered, never changed', setOf(decide(C)).volume == null && decide(C).rejected.some(r => r.reason === 'needs-confirmation' && r.setting === 'volume')); }
  // Safety may flip: low energy availability sets volume less even right after "more".
  const E = lowEA(); BT.state(E, NOW).days[back(1)] = { set: { volume: 'more' }, rules: {}, undone: {} };
  ok('safety may flip within 3 days', setOf(decide(E)).volume === 'less', setOf(decide(E)));
}
function lowEA({ minor = false } = {}) {
  const S = base({ profile: { sex: 'female', age: minor ? 16 : 28, weightKg: 60, heightCm: 165, goal: 'lose', bodyFat: 25 }, food: { log: [] } });
  for (let i = 1; i <= 6; i++) S.food.log.push({ at: NOW - i * DAY, kcal: 1300, protein: 70 });
  for (let i = 1; i <= 5; i++) S.loads.push({ at: NOW - i * DAY, rpe: 7, minutes: 90 });
  return S;
}

/* ---- Coach lock respected, but never over a safety rule (ChatGPT review 02B, 2026-12-12) ---- */
{
  const S = extra(mood(base()), 'ill'); BT.state(S, NOW).coach = { at: '2026-12-10', locks: { [TODAY]: { lock: true } } };
  const d = decide(S);
  ok('coach lock: illness rest still applies', d.locked && setOf(d).intensity === 'rest' && setOf(d).session === 'rest-day', d.changes);
  ok('coach lock: only non-safety changes are rejected as coach-lock', d.rejected.filter(r => r.reason === 'coach-lock').every(r => r.tier > 1));
  ok('coach lock + illness: the plan is a hold (no loaded session)', BT.planAdjust(d)?.hold === true);
  BT.state(S).coach.locks[TODAY] = { intensity: 'lighter' };
  const o = decide(S);
  ok('coach "lighter" on an illness day: the illness rest wins', setOf(o).intensity === 'rest' && setOf(o).session === 'rest-day' && BT.planAdjust(o)?.hold, o.changes);
  BT.state(S).coach.locks[TODAY] = { intensity: 'harder' };
  const h = decide(S);
  ok('coach "harder" on an illness day: not raised, and the rest stays', setOf(h).intensity === 'rest' && /^Not raised/.test(h.coachNote || ''), h.changes);
  BT.applyToday(S, h, NOW); ok('safety changes cannot be undone', BT.undo(S, TODAY, 'intensity') === false && !BT.state(S).days[TODAY].undone?.intensity);
  ok('applyCoach takes a newer row only', BT.applyCoach(S, { at: '2026-12-11', locks: {} }) && !BT.applyCoach(S, { at: '2026-12-01', locks: { x: 1 } }));
}
{
  // No safety rule: the lock keeps the plan as written and the coach's override replaces the brain's changes.
  const S = mood(base()); BT.state(S, NOW).coach = { at: '2026-12-10', locks: { [TODAY]: { lock: true } } };
  const d = decide(S);
  ok('coach lock, no safety flag: no brain changes', d.changes.length === 0 && d.locked, d.changes);
  BT.state(S).coach.locks[TODAY] = { intensity: 'lighter' };
  const o = decide(S);
  ok('coach override replaces the decision', o.changes.length === 1 && o.changes[0].rule === 'coach.override' && setOf(o).intensity === 'lighter', o.changes);
}

/* ---- Low energy availability is a safety-level flag ---- */
{
  const d = decide(lowEA());
  ok('low EA fires', fired(d, 'safety.low-energy'), d.fired);
  ok('low EA is tier 1', BR.RULE['safety.low-energy'].tier === BR.TIER.safety);
  ok('low EA: eat enough', setOf(d).food === 'eat-enough', setOf(d));
  ok('low EA why has numbers', /kcal per kg/.test(d.changes.find(c => c.rule === 'safety.low-energy').why));
  ok('low EA blocks portion nudge', !d.changes.some(c => c.value === 'portion'));
}

/* ---- Area coverage: each area gives a signal and an action ---- */
{
  const cases = {
    recovery: [base({ health: health({ sleepH: 4.5 }) }), 'recovery.very-short-sleep'],
    load: [(() => { const S = base(); for (let i = 0; i < 28; i++) S.loads.push({ at: NOW - (i + 1) * DAY, rpe: i < 7 ? 9 : 4, minutes: i < 7 ? 90 : 30 }); return S; })(), 'recovery.load-spike'],
    nutrition: [lowEA(), 'safety.low-energy'],
    training: [(() => { const S = base(); S.profile.weeklyGoal = 3; S.weakLinks = { active: { a: { due: true } } }; return S; })(), 'trend.recheck'],
    mind: [mood(base(), 1), 'mind.low-mood'],
    habits: [base({ health: health({ wakeShiftH: 5 }) }), 'recovery.travel'],
    skin: [(() => { const S = base(); for (let i = 0; i < 12; i++) S.moodLog.push({ day: back(i), mood: 3, x: { breakouts: true } }); return S; })(), 'skin.persistent'],
    hair: [(() => { const S = base(); S.beauty = { hair: { counts: Array.from({ length: 10 }, (_, i) => ({ at: NOW - (70 - i * 7) * DAY, n: i < 3 ? 40 : 90 })) } }; return S; })(), 'hair.persistent'],
    bloods: [base(), 'bloods.vitd-low', { bloods: { vitd: { band: 'borderline', dir: 'low', date: back(20) } } }],
    cycle: [extra(mood(base({ profile: { sex: 'female' } })), 'cramps', 3), 'cycle.period-cramps', { cycle: { status: 'natural', phase: 'menstrual', evidence: 'logged' } }],
  };
  for (const [area, [S, rule, o]] of Object.entries(cases)) {
    const d = decide(S, o || {});
    ok(`${area}: signal present`, Object.values(d.signals).some(s => s.area === area || (area === 'habits' && s.key === 'wakeShift') || (area === 'load' && s.key === 'acwr')), Object.values(d.signals).map(s => s.area));
    ok(`${area}: action ${rule}`, fired(d, rule), d.fired);
  }
}

/* ---- Low-priority cards: never change the plan, at most 3 cards in all ---- */
{
  ok('low-priority rules never set the plan', BR.RULES.filter(r => r.tier === BR.TIER.low).every(r => !r.set));
  const S = base({ health: health({ sleepH: 6.2 }) }); S.beauty = { skin: { routine: {} } }; S.skin = { done: {} }; S.weakLinks = { active: { a: { due: true } } };
  S.readiness.push({ at: NOW, sleepQ: 6 }); for (let i = 1; i <= 8; i++) S.readiness.push({ at: NOW - i * DAY, sleepQ: 2 });
  const d = decide(S);
  ok('many tips: at most 3 cards', d.cards.length === 3 && d.allCards.length > 3, d.allCards.map(c => c.id));
  ok('tips do not use the plan-change cap', d.changes.length === 0, d.changes);
}

/* ---- Doctor wording for skin and hair ---- */
{
  const skin = BR.RULE['skin.persistent'].card.text, hair = BR.RULE['hair.persistent'].card.text;
  ok('skin: see a dermatologist', /dermatologist/.test(skin));
  ok('hair: dermatologist early', /dermatologist early/.test(hair));
  const all = BR.RULES.map(r => r.card?.text || '').join(' ');
  ok('no diagnosis or cure words in cards', !/\b(diagnos|cure|treat|prevent|will)\b/i.test(all.replace(/not a diagnosis/g, '')), all.match(/\b(diagnos\w*|cure|treat|prevent|will)\b/gi));
}

/* ---- Patterns: minimum count, wording ---- */
function patternPerson(cycles = 3, hits = 3) {
  const S = { profile: { sex: 'female' }, moodLog: [], readiness: [] }, starts = [];
  for (let c = 0; c <= cycles; c++) starts.push(addDays('2026-08-01', c * 28));
  for (let i = 0; i < 130; i++) {
    const k = addDays('2026-08-01', i); if (k > TODAY) break;
    const pre = starts.some((s, j) => j > 0 && j <= hits && k >= addDays(s, -4) && k < s);
    S.moodLog.push({ day: k, mood: pre ? 2 : 4, x: { irritability: pre ? 3 : 0 } });
  }
  return { S, cycle: { status: 'natural', starts, nextStart: addDays(starts[starts.length - 1], 28) } };
}
{
  const { S, cycle } = patternPerson(3, 3), p = BP.findPatterns(S, { now: NOW, cycle });
  const pre = p.items.find(i => i.id === 'cycle-pre');
  ok('pattern found with 3 of 3 cycles', !!pre && pre.hits >= 3, p.items);
  ok('pattern wording is a count', /seen in \d of your last \d cycles/.test(pre?.text || ''), pre?.text);
  const few = patternPerson(3, 2); const q = BP.findPatterns(few.S, { now: NOW, cycle: few.cycle });
  ok('pattern needs the minimum count', !q.items.some(i => i.id === 'cycle-pre'), q.items);
  ok('no pattern before 2 cycles or 6 weeks', BP.findPatterns({ moodLog: [{ day: TODAY, mood: 1 }] }, { now: NOW }).items.length === 0);
  ok('every pattern passes the wording guard', p.items.every(i => BP.wordingOk(i.text)));
  ok('"will" is rejected', !BP.wordingOk('You will feel worse') && !BP.wordingOk('due to oestrogen') && !BP.wordingOk('signs of depression'));
  ok('"usually" is fine', BP.wordingOk('The next 3 days usually feel harder for you.'));
  // Forecast card: 2 days before the next period.
  const fS = patternPerson(3, 3), next = addDays(TODAY, 2);
  const fc = BP.forecast(fS.S, BP.findPatterns(fS.S, { now: NOW, cycle: fS.cycle }), { now: NOW, cycle: { ...fS.cycle, nextStart: next } });
  ok('heads-up card', /^Heads up: the next 3 days usually feel harder for you\. We've lightened /.test(fc?.text || ''), fc);
  ok('heads-up plans a lighter day', fc?.plan?.rule === 'cycle.pattern-planned');
  ok('no "will" in the heads-up', !/\bwill\b/i.test(fc?.text || ''));
}

/* ---- Two weeks of low mood → support wording ---- */
{
  const S = base(); for (let i = 0; i < 13; i++) S.moodLog.push({ day: back(i), mood: i % 7 ? 1 : 3 });
  const d = decide(S);
  ok('support card first', d.cards[0]?.kind === 'support', d.cards);
  ok('support uses the existing wording', d.cards[0]?.text === BP.SUPPORT_TEXT && /You don't have to carry this on your own/.test(BP.SUPPORT_TEXT));
  ok('no clinical label', !/depress|anxiety|disorder/i.test(BP.SUPPORT_TEXT));
  const short = base(); for (let i = 0; i < 6; i++) short.moodLog.push({ day: back(i), mood: 1 });
  // 23 Dec 2026, deliberate change (audit fixes-mind-cycle.md §1): Home and Mind share js/mood.js sustainedLow, and 5 low
  // check-ins in a row count [J]. Was: '6 low days is not 2 weeks' → no support card. Now the card shows, with wording
  // that does not say "two weeks". 4 low days still shows nothing.
  ok('6 low check-ins in a row → support card, without "two weeks"', decide(short).cards[0]?.kind === 'support' && decide(short).cards[0].text === BP.SUPPORT_TEXT_RUN && !/two weeks/.test(BP.SUPPORT_TEXT_RUN));
  const four = base(); for (let i = 0; i < 4; i++) four.moodLog.push({ day: back(i), mood: 1 });
  ok('4 low days: no support card yet', !decide(four).cards.some(c => c.kind === 'support'));
  const lowOnly = base(); for (let i = 0; i < 14; i++) lowOnly.moodLog.push({ day: back(i), mood: i % 3 === 2 ? 3 : 2 });
  ok('two weeks of "Low" (never the lowest face) → support card', decide(lowOnly).cards[0]?.kind === 'support');
}

/* ---- DNA slot ---- */
{
  BS.setProviders({ getDnaSignals: async () => ({ caffeine: 'slow', vitaminD: 'low', apoe4: 'e4/e4', brca1: 'variant', powerEndurance: 'power' }) });
  const off = base();
  ok('DNA flag off: adapter not read', Object.keys(await BS.readDna(off)).length === 0);
  const dOff = decide(off, { dna: { caffeine: 'slow', vitaminD: 'low' } });
  ok('DNA flag off: zero effect', !Object.keys(dOff.signals).some(k => k.startsWith('dna.')) && !dOff.fired.some(f => f.startsWith('dna.')), dOff.fired);
  const on = base({ dayBrainPrefs: { dna: true, dnaAt: NOW } });
  const dna = await BS.readDna(on);
  ok('no disease genes', !('apoe4' in dna) && !('brca1' in dna) && dna.caffeine === 'slow', dna);
  ok('trait list has no disease genes', BS.DNA_TRAITS.every(t => !/apoe|brca|mthfr|disease/i.test(t)));
  const dOn = decide(on, { dna });
  ok('DNA on: test-first card', fired(dOn, 'dna.test-first') && fired(dOn, 'dna.caffeine'), dOn.fired);
  ok('DNA alone never changes the plan', dOn.changes.length === 0 && BR.RULES.filter(r => r.area === 'dna').every(r => !r.set && r.tier === BR.TIER.low));
  ok('DNA weight starts about 30%', BS.dnaWeight(NOW, NOW) === 0.3);
  ok('DNA weight decays', BS.dnaWeight(NOW - 42 * DAY, NOW) === 0.2 && BS.dnaWeight(NOW - 84 * DAY, NOW) === 0.1 && BS.dnaWeight(NOW - 200 * DAY, NOW) === 0.1);
  ok('DNA signal carries its weight', dOn.signals['dna.caffeine'].weight === 0.3);
  // Measured data beats DNA: sleep is the same on late-coffee days.
  const m = base({ dayBrainPrefs: { dna: true } }); BT.state(m, NOW);
  for (let i = 2; i <= 12; i++) m.dayBrain.habits[back(i)] = { caffeine: i % 2 === 0 };
  const dm = decide(m, { dna: { caffeine: 'slow' } });
  ok('measured data overrides DNA', !fired(dm, 'dna.caffeine') && dm.explain.dnaBeaten, dm.fired);
  ok('blood result beats DNA test suggestion', !fired(decide(on, { dna, bloods: { vitd: { band: 'optimal', date: back(10) } } }), 'dna.test-first'));
  BS.setProviders({ getDnaSignals: null });
}

/* ---- Ramadan ---- */
{
  const S = mood(base({ profile: { sex: 'female', age: 30, ramadan: { until: NOW + 10 * DAY } } }));
  const d = decide(S);
  ok('Ramadan: train after iftar', setOf(d).session === 'after-iftar' && setOf(d).food === 'suhoor-iftar', setOf(d));
  extra(S, 'notFasting');
  ok('not fasting today: no fasting rule', !fired(decide(S), 'recovery.ramadan'));
  ok('Ramadan suggested by date', BS.ramadanNear('2027-02-05')?.start === '2027-02-08' && !BS.ramadanNear('2027-06-01'));
  ok('suggest card near Ramadan', fired(BT.decideToday(base(), { now: Date.parse('2027-02-04T08:00:00') }), 'ramadan.suggest'));
}

/* ---- Heat ---- */
{
  const S = base({ dayBrainPrefs: { outdoor: { [TODAY]: 'very-hot' } } }), d = decide(S);
  ok('extreme heat: safety', fired(d, 'safety.extreme-heat') && setOf(d).session === 'indoor-or-early', d.fired);
  ok('extreme heat never pushes', d.changes.every(c => (BR.RANK[c.setting]?.[c.value] ?? 0) <= 0));
  ok('weather source works too', fired(decide(base(), { tempC: 41 }), 'safety.extreme-heat'));
  ok('hot outdoor: earlier, shorter', setOf(decide(base({ dayBrainPrefs: { outdoor: { [TODAY]: 'hot' } } }))).session === 'earlier-shorter');
  ok('plain outdoor: fluids only', setOf(decide(base({ dayBrainPrefs: { outdoor: { [TODAY]: 'outdoor' } } }))).recovery === 'fluids');
}

/* ---- Illness → return to training over 2–3 days ---- */
{
  const S = base(); BT.state(S, NOW).days[back(1)] = { set: { intensity: 'rest' }, rules: {}, undone: {}, ill: true };
  const d1 = decide(S);
  ok('day 1 back: lighter and less', fired(d1, 'recovery.ill-return-1') && setOf(d1).intensity === 'lighter' && setOf(d1).volume === 'less', setOf(d1));
  BT.state(S).days[back(2)] = BT.state(S).days[back(1)]; delete BT.state(S).days[back(1)];
  const d2 = decide(S);
  ok('day 2 back: lighter only', fired(d2, 'recovery.ill-return-2') && setOf(d2).volume == null, setOf(d2));
  BT.state(S).days[back(4)] = BT.state(S).days[back(2)]; delete BT.state(S).days[back(2)];
  ok('day 4: back to normal', decide(S).changes.length === 0);
  const ill = base({ health: health({ temp: 35, rhr: 63 }) }); const di = decide(ill); BT.applyToday(ill, di, NOW);
  ok('illness day is remembered for the ramp', BT.state(ill).days[TODAY].ill === true);
}

/* ---- Rehab overrides everything except safety ---- */
{
  const S = base({ rehab: { active: { cond: 'knee' } } }); S.profile.weeklyGoal = 3;
  for (let i = 0; i < 3; i++) S.sessions.push({ at: NOW - (i + 1) * DAY, ex: 'squat', kg: 100, reps: 5 });
  const d = decide(S);
  ok('rehab active: protect fires', fired(d, 'rehab.protect') && BR.RULE['rehab.protect'].tier < BR.TIER.recovery && BR.RULE['rehab.protect'].tier > BR.TIER.safety);
  ok('rehab: never adds load', d.changes.every(c => (BR.RANK[c.setting]?.[c.value] ?? 0) <= 0));
}

/* ---- Travel / shift work ---- */
{
  const d = decide(base({ health: health({ wakeShiftH: 4 }) }));
  ok('wake shift > 3 h: gentler day + tips', fired(d, 'recovery.travel') && setOf(d).intensity === 'lighter' && d.cards.some(c => /light/.test(c.text || '')), d.cards);
  ok('wake shift of 2 h: nothing', !fired(decide(base({ health: health({ wakeShiftH: 2 }) })), 'recovery.travel'));
}

/* ---- Data freshness ---- */
{
  const d = decide(base({ health: health({ lastSync: back(3), sleepH: 4 }) }));
  ok('wearable 3 days old: not used', !d.signals.hrv && !d.signals.sleep, Object.keys(d.signals));
  ok('explain says why', d.explain.ignored.some(i => /last synced/.test(i.why)));
  const old = { ferritin: { band: 'out', dir: 'low', date: '2026-03-01', label: 'Ferritin' } };
  const b = decide(base(), { bloods: old });
  ok('old bloods: shown but no plan change', b.signals['blood.ferritin']?.stale && !b.changes.some(c => c.rule === 'bloods.ferritin-low'), b.changes);
  ok('old bloods: explained', b.explain.ignored.some(i => /over 6 months/.test(i.why)));
}

/* ---- User control: switch a source off ---- */
{
  const S = base({ health: health({ sleepH: 4.5, hrv: 30 }), dayBrainPrefs: { off: { health: true } } }), d = decide(S);
  ok('source off: not used', !d.signals.hrv && !d.signals.sleep && d.changes.length === 0, d.changes);
  ok('source off: shown in explain', d.explain.ignored.some(i => /switched off by you/.test(i.why)));
  const c = decide(extra(mood(base({ dayBrainPrefs: { off: { checkin: true } } })), 'ill'));
  ok('check-ins off: "feeling ill" ignored', !fired(c, 'safety.ill-checkin'));
}

/* ---- Under-18s ---- */
{
  const adult = base({ profile: { sex: 'male', age: 30, goal: 'lose', weightKg: 90, heightCm: 180 }, food: { log: [] } });
  for (let i = 1; i <= 6; i++) adult.food.log.push({ at: NOW - i * DAY, kcal: 4000, protein: 200 });
  ok('adult with weight goal: portion nudge', fired(decide(adult), 'trend.portion'), decide(adult).fired);
  const teen = JSON.parse(JSON.stringify(adult)); teen.profile.age = 16;
  ok('under-18: no calorie-deficit nudge', !fired(decide(teen), 'trend.portion'));
  ok('under-18 flagged in context', decide(teen).ctx.minor === true);
}

/* ---- Medicines that change heart rate ---- */
{
  const S = base({ health: health({ hrv: 30, rhr: 70, temp: 35 }) }); S.profile.health = { betaBlockers: true };
  const d = decide(S);
  ok('beta-blockers: no HR or HRV rules', !d.signals.hrv && !d.signals.rhr && !fired(d, 'safety.illness') && !fired(d, 'recovery.hrv-low'), d.fired);
  ok('beta-blockers: explained', d.explain.ignored.some(i => /heart rate/.test(i.why)));
  const s2 = base({ health: health({ sleepH: 4.5 }) }); s2.profile.health = { thyroidMeds: true };
  ok('medicine + plan change: talk to your doctor', /doctor/.test(decide(s2).doctor || ''), decide(s2).doctor);
  ok('Anything we should know list', ['betaBlockers', 'thyroidMeds', 'diabetesMeds', 'pregnant'].every(k => k in BS.MEDS));
}

/* ---- Adapter, plan path, undo ---- */
{
  BS.setProviders({ getBloodsSignals: async () => [{ id: 'ferritin', band: 'out', dir: 'low' }, { id: 'x' }] });
  const b = await BS.readBloods({});
  ok('bloods adapter normalises arrays', b.ferritin?.band === 'out' && !b.x, b);
  BS.setProviders({ getBloodsSignals: () => { throw new Error('nope'); }, getCycleSignals: null });
  ok('adapter errors are safe', Object.keys(await BS.readBloods({})).length === 0 && (await BS.readCycle({})) === null);
  BS.setProviders({ getBloodsSignals: null });
  const d = decide(base({ health: health({ temp: 35, rhr: 63 }) }));
  ok('plan adjust: recovery day shape', JSON.stringify(BT.planAdjust(d)) && BT.planAdjust(d).load === 0.9 && BT.planAdjust(d).setDelta === -1, BT.planAdjust(d));
  const S = base({ health: health({ sleepH: 4.5 }) }); let x = decide(S); BT.applyToday(S, x, NOW);
  BT.undo(S, TODAY, 'intensity'); x = decide(S);
  ok('undo: change marked and plan back', x.changes.find(c => c.setting === 'intensity')?.undone === true && BT.planAdjust(x) === null, BT.planAdjust(x));
  ok('every change has a why and a rule', decide(base({ health: health({ temp: 35, rhr: 63 }) })).changes.every(c => c.why && c.rule));
  ok('sync shape', BT.brainForSync(S)?.decision?.day === TODAY);
}

console.log(`daybrain: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
