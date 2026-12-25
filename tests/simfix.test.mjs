// Fixes for the sim100 findings (docs/test-reports/sim100-2026-12-10.md, "Fixed on 10 Dec"): one test per bug, with
// the reproducing persona where the report names one. Pure; node tests/simfix.test.mjs.
import * as BS from '../js/brain-signals.js';
import * as BT from '../js/brain-today.js';
import * as BR from '../js/brain-rules.js';
import * as BPAT from '../js/brain-patterns.js';
import * as REP from '../js/brain-report.js';
import * as SUPP from '../js/supplements.js';
import * as CS from '../js/cycle/status.js';
import { targets, eaFloorKcal, maintenance } from '../js/nutrition.js';
import { setExtra } from '../js/brain-checkin.js';
import { addDays } from '../js/health.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const DAY = 864e5, NOW = Date.parse('2026-12-10T08:00:00'), TODAY = '2026-12-10';
const at = (k, h = 8) => Date.parse(`${k}T${String(h).padStart(2, '0')}:00:00`);

/* ---- B1: a coach "harder" never beats a safety or recovery flag (P008, 2026-09-16) ---- */
{
  const S = { profile: { sex: 'male', age: 32, goal: 'muscle' }, sessions: [], loads: [], readiness: [], moodLog: [] };
  S.moodLog.push({ day: TODAY, at: NOW, mood: 3 }); S.moodLog = setExtra(S.moodLog, TODAY, 'ill', true);
  BT.state(S, NOW).coach = { at: '2026-12-10', locks: { [TODAY]: { intensity: 'harder' } } };
  const d = BT.decideToday(S, { now: NOW });
  ok('B1: illness day + coach harder → no harder change', !d.changes.some(c => c.value === 'harder'), d.changes);
  ok('B1: not raised, and the illness rest stays (review 02B, 2026-12-12)', d.locked && d.changes.every(c => c.tier <= 1) && d.changes.some(c => c.value === 'rest'), d.changes);
  ok('B1: rejected as no-increase', d.rejected.some(r => r.rule === 'coach.override' && r.reason === 'no-increase'), d.rejected);
  ok('B1: the coach sees why', d.coachNote === 'Not raised: illness signs today' && BT.forSync(S, d).coachNote === 'Not raised: illness signs today', d.coachNote);
  ok('B1: the plan card says so', d.cards.find(c => c.id === 'plan')?.note?.includes('Kept as planned, not harder'), d.cards);
  // A lighter override and a plain lock are still followed on a flag day.
  BT.state(S).coach.locks[TODAY] = { intensity: 'lighter' };
  const l = BT.decideToday(S, { now: NOW });
  ok('B1: coach lighter on an illness day: the safety rest is the stricter one and wins', l.changes.some(c => c.value === 'rest') && !l.changes.some(c => c.value === 'lighter') && !l.coachNote, l.changes);
  // No flag: harder applies.
  const S2 = { profile: { sex: 'male', age: 32, goal: 'muscle' }, sessions: [], loads: [], readiness: [], moodLog: [] };
  BT.state(S2, NOW).coach = { at: '2026-12-10', locks: { [TODAY]: { intensity: 'harder' } } };
  const h = BT.decideToday(S2, { now: NOW });
  ok('B1: coach harder on a normal day applies', h.changes[0]?.value === 'harder' && !h.coachNote, h.changes);
  ok('B1: flagReason words', BT.flagReason([BR.RULE['recovery.load-spike']]) === 'a jump in training load' && BT.flagReason([BR.RULE['safety.illness'], BR.RULE['recovery.hrv-low']]) === 'illness signs today');
}

/* ---- B2: the app's own cut target never trips the low-energy rule (85 kg woman, 22% fat) ---- */
{
  const p = { sex: 'female', age: 30, heightCm: 162, weightKg: 85, bodyFat: 22, goal: 'lose', trainDays: 4 };
  const t = targets(p), ffm = 85 * 0.78, sess = 4 * 85;
  const ea = (t.kcal - sess) / ffm;
  ok('B2: planned EA on a training day is 30+', ea >= 30, { kcal: t.kcal, ea });
  ok('B2: target was raised from the old 1,920', t.kcal > 1920 && t.eaFloor > 0, t);
  ok('B2: still at or under maintenance', t.kcal <= Math.round(maintenance(p).tdee / 10) * 10 + 10, { kcal: t.kcal, tdee: t.tdee });
  ok('B2: EA floor formula', Math.round(eaFloorKcal(p)) === Math.round(30 * ffm + sess));
  const pNoBf = { ...p, bodyFat: undefined };
  ok('B2: no body fat → no EA floor (the brain\'s at-target check covers it)', eaFloorKcal(pNoBf) === 0 && targets(pNoBf).kcal < targets(p).kcal);
  ok('B2: maintenance goal unchanged by the floor', targets({ ...p, goal: 'longevity', dietGoal: 'maintain' }).kcal === Math.round(maintenance(p).tdee / 10) * 10);
  // The brain: eating the target with training logged → no low-energy flag; well under it → flag.
  const mk = kcal => {
    const S = { profile: { ...p }, sessions: [], loads: [], readiness: [], moodLog: [], food: { log: [] } };
    for (let i = 1; i <= 7; i++) { const k = addDays(TODAY, -i); S.food.log.push({ at: at(k, 13), kcal, protein: 120 }); if (i % 2) S.loads.push({ at: at(k, 18), minutes: 60, rpe: 7 }); }
    return BT.decideToday(S, { now: NOW });
  };
  const atT = mk(t.kcal), under = mk(Math.round(t.kcal * 0.7));
  ok('B2: eating the app\'s own target → no "Eat enough"', !atT.fired.includes('safety.low-energy'), { fired: atT.fired, ea: atT.signals.ea });
  ok('B2: eating 70% of the target → "Eat enough" still fires', under.fired.includes('safety.low-energy'), { fired: under.fired, ea: under.signals.ea });
}

/* ---- B3: medicines ticked in Today settings reach the supplement cards (P015) ---- */
{
  const row = { id: 'vitd', name: 'Vitamin D', value: 38, unit: 'nmol/L', band: 'borderline', side: 'low', date: '2026-12-01' };
  for (const [what, S] of [
    ['blood-pressure medicine (Today settings)', { profile: { age: 40, health: { bpMeds: true } }, food: { supp: { flags: [], mine: [] } } }],
    ['beta-blockers', { profile: { age: 40, health: { betaBlockers: true } } }],
    ['thyroid medicine', { profile: { age: 40, health: { thyroidMeds: true } } }],
    ['diabetes medicine', { profile: { age: 40, health: { diabetesMeds: true } } }],
    ['pregnancy in Today settings', { profile: { age: 30, health: { pregnant: true } } }],
    ['supplements settings', { profile: { age: 40 }, food: { supp: { flags: ['meds'] } } }],
  ]) {
    const c = SUPP.contextOf(S), [card] = SUPP.fromBloods([row], c);
    // 25 Dec 2026 (Digital Twin brief 07.03): the line had to name the pharmacist. In pregnancy the reviewer is now the
    // doctor or midwife (the prescriber decides), so either reviewer is accepted; still food first and still no dose.
    ok(`B3: ${what} → food first, no dose`, card && !card.supplement && card.food.length && /pharmacist|doctor or midwife/.test(card.line) && !/\bstop (one|it|taking)/i.test(card.line), card);
  }
  const cyc = SUPP.fromBloods([row], SUPP.contextOf({ profile: { age: 30 } }, { cycleStatus: 'pmos' }))[0];
  ok('B3: cycle status PMOS → food first', !cyc.supplement && /PMOS/.test(cyc.line), cyc);
  // 13 Dec 2026 review (clinical.md medication): nothing ticked is not "none". Unconfirmed → food only; a dose needs the
  // explicit "no conditions, no regular medicines" answer.
  const unc = SUPP.fromBloods([row], SUPP.contextOf({ profile: { age: 40, health: { betaBlockers: false } } }))[0];
  ok('B3: nothing declared but not confirmed → food only, no dose', !unc.supplement && unc.needsConfirm, unc);
  const none = SUPP.fromBloods([row], SUPP.contextOf({ profile: { age: 40, health: { betaBlockers: false } }, food: { supp: { flags: [], confirmedNone: true } } }))[0];
  ok('B3: confirmed nothing to declare → a dose is offered', !!none.supplement, none);
  ok('B3: the declared line passes the app\'s own guard', !CS.diagnosisClaim(SUPP.fromBloods([row], SUPP.contextOf({ profile: { age: 40, health: { bpMeds: true } } }))[0].line));
}

/* ---- B4: folic acid counts against its upper limit (P036: 1,000 + 400 µg) ---- */
{
  ok('B4: folate in LIMITS (1,000 µg)', SUPP.LIMITS.folate?.max === 1000);
  const tot = SUPP.totals([{ name: 'Folic acid', dose: '1000 mcg' }, { name: 'Multivitamin', contains: 'folic acid 400 mcg, vitamin D3 1000 IU' }]).find(x => x.key === 'folate');
  ok('B4: summed across the stack', tot?.amount === 1400 && tot.over, tot);
  ok('B4: clash shown for two products over the limit', SUPP.clashes([{ name: 'Folic acid', dose: '1000 mcg' }, { name: 'Multivitamin', contains: 'folic acid 400 mcg' }]).some(x => x.id === 'folate'));
  const row = { id: 'folate', name: 'Folate', value: 5, unit: 'nmol/L', band: 'out', side: 'low', date: '2026-12-01' };
  const full = SUPP.fromBloods([row], { age: 30, flags: [], confirmedNone: true, mine: [{ name: 'Folic acid', dose: '1000 mcg' }] })[0];
  ok('B4: 1,000 µg already → no extra dose, a clash', !full.supplement && /upper limit/.test(full.clash), full);
  const part = SUPP.fromBloods([row], { age: 30, flags: [], confirmedNone: true, mine: [{ name: 'Folic acid', dose: '800 mcg' }] })[0];
  // 25 Dec 2026 (Digital Twin brief 07.04): this used to expect "up to 200 µg a day", the room left under the upper
  // limit offered as a dose. An upper limit is not a dose: when the table dose would pass the limit nothing is added.
  ok('B4: 800 µg already → nothing added, and the pharmacist or doctor is named', !part.supplement && /would go over the upper limit/.test(part.clash) && /Don\'t add more; ask your pharmacist or doctor/.test(part.clash) && !/at most|up to \d/.test(part.clash), part);
  ok('B4: the check flags one product over the limit', SUPP.check({ name: 'Folic acid', dose: '5 mg' }, { age: 30, flags: [] }).kind === 'above');
}

/* ---- B8: the dose line and the clash use one number (P038: 2,000 IU taken, low vitamin D) ---- */
{
  const row = { id: 'vitd', name: 'Vitamin D', value: 38, unit: 'nmol/L', band: 'borderline', side: 'low', date: '2026-12-01' };
  // 13 Dec 2026 review (clinical.md medication): doses need the explicit "none" answer (confirmedNone).
  const c = SUPP.fromBloods([row], { age: 30, flags: [], confirmedNone: true, mine: [{ name: 'Vitamin D3', dose: '2000 IU' }] })[0];
  // 25 Dec 2026 (Digital Twin brief 07.04): this used to expect "up to 2,000 IU" more on top of 2,000 IU already taken
  // (a total at the upper limit). With vitamin D already taken the app now adds nothing; the one number left is the total.
  ok('B8: vitamin D already taken → nothing added, one number (the total taken)', !c.supplement && /You already take 2,000 IU a day/.test(c.clash) && /adds nothing/.test(c.clash) && !/at most|up to/.test(c.clash), c);
  const free = SUPP.fromBloods([row], { age: 30, flags: [], confirmedNone: true, mine: [] })[0];
  // 25 Dec 2026 (Digital Twin brief 07.04): the table dose was "up to 4,000 IU", the upper limit; it is 2,000 IU, as in Food.
  ok('B8: nothing taken → the table dose (2,000 IU, the same line as Food)', free.supplement.dose === SUPP.VITD_LOW_DOSE && /^2,000 IU a day/.test(free.supplement.dose) && !free.clash, free);
}

/* ---- B5: bloods past their retest date are shown but change nothing ---- */
{
  const rows = [{ id: 'vitd', name: 'Vitamin D', band: 'borderline', side: 'low', date: '2026-09-05', retestDue: true }];
  const S = { profile: { sex: 'male', age: 32 }, sessions: [], loads: [], readiness: [], moodLog: [] };
  const d = BT.decideToday(S, { now: NOW, bloods: BS.normBloods(BS.bloodsForBrain(rows, 'male')) });
  ok('B5: retest-due vitamin D is stale', d.signals['blood.vitd']?.stale === true, d.signals['blood.vitd']);
  ok('B5: no plan change from it', !d.changes.some(c => c.rule === 'bloods.vitd-low'), d.changes);
  ok('B5: explained as due a retest', d.explain.ignored.some(i => /due a retest/.test(i.why)), d.explain.ignored);
  const fresh = BT.decideToday({ ...S, dayBrain: undefined }, { now: NOW, bloods: BS.normBloods(BS.bloodsForBrain([{ ...rows[0], retestDue: false, date: '2026-11-20' }], 'male')) });
  ok('B5: a fresh low result still changes food', fresh.changes.some(c => c.rule === 'bloods.vitd-low'), fresh.changes);
}

/* ---- B6, B7, B9, B10: the monthly report ---- */
{
  const S = { profile: { sex: 'male', age: 32, goal: 'muscle' }, sessions: [], loads: [], readiness: [], moodLog: [], dayBrain: {} };
  for (let i = 1; i <= 20; i++) S.sessions.push({ at: Date.parse('2026-11-01T18:00:00') + i * DAY, ex: 'squat', kg: 80, reps: 5 });
  const bloods = BS.normBloods(BS.bloodsForBrain([{ id: 'vitd', name: 'Vitamin D', band: 'borderline', side: 'low', date: '2026-08-01', retestDue: true }, { id: 'b12', name: 'B12', band: 'optimal', date: '2026-11-01', previousBand: 'borderline' }], 'male'));
  const r = REP.buildReport(S, { now: Date.parse('2026-11-30T19:00:00'), bloods });
  ok('B6: "Coming up" says a retest is due', r.summary.coming.some(x => /Vitamin D: due a retest/.test(x)), r.summary.coming);
  const bf = r.features.find(f => f.id === 'bloods');
  ok('B6: bloods card counts the retest and the improvement', bf?.metrics.some(m => m.label === 'Retests due' && m.value === 1) && bf.metrics.some(m => m.label === 'Improved' && m.value === 1), bf?.metrics);
  const none = REP.buildReport(S, { now: Date.parse('2026-11-30T19:00:00'), bloods: {} });
  ok('B7: no "unlock" in the no-bloods line', none.summary.coming.length && !none.summary.coming.some(x => /unlock/i.test(x)), none.summary.coming);
  const big = { line: 'A good month: x.', coachLine: 'Well done', improved: ['a', 'b', 'c'], wins: ['d', 'e', 'f'], next: ['g', 'h'], coming: ['i', 'j'] };
  const lines = REP.summaryLines(big);
  ok('B9: at most 12 lines', lines.length <= REP.MAX_LINES, lines.length);
  ok('B9: never ends on a bare header', !['What improved', 'Small wins', 'Work on next month', 'Coming up'].includes(lines.at(-1)), lines);
  ok('B9: every section that is shown keeps an item', lines.every((l, i) => !['What improved', 'Small wins', 'Work on next month', 'Coming up'].includes(l) || /^• /.test(lines[i + 1] || '')), lines);
  ok('B9: coming up survives the trim', lines.includes('• i'), lines);
  ok('B10: unitFor days', `1${REP.unitFor(1, ' days')}` === '1 day');
}

/* ---- B11: wording that the app's own guard rejects ---- */
{
  const g = SUPP.guide({ age: 28, sex: 'female', goal: 'lose', trainDays: 3, flags: ['pmos'], weightKg: 70 });
  const texts = [...g.notes, ...g.items.flatMap(x => [x.why, x.caution, x.dose])].filter(Boolean);
  ok('B11: no "you have PMOS" / "PCOS guideline" in the guide', !texts.some(t => /you have PMOS|PCOS guideline/.test(t)), texts.filter(t => /PMOS|PCOS/.test(t)));
  const card = CS.irregularCard({ status: 'natural', starts: ['2026-06-01'], today: TODAY, setupAt: '2026-01-01T00:00:00Z', regularity: 'irregular', load: { high: true, perWeek: 6 }, energy: { low: true, ea: 20 } });
  ok('B11: irregular card passes the app\'s own guard', card && ![card.text, ...card.why].some(CS.diagnosisClaim), card);
}

/* ---- B12: the cycle pattern finder compares with chance ---- */
{
  ok('B12: binomial tail', Math.abs(BPAT.binomTail(5, 5, 0.5) - 1 / 32) < 1e-9 && Math.abs(BPAT.binomTail(0, 4, 0.3) - 1) < 1e-9);
  // Irritability logged at random on 25% of days, 5 cycles: never a pattern.
  const S = { profile: { sex: 'female' }, moodLog: [], readiness: [] }, starts = [];
  let seed = 7; const r = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  for (let c = 0; c < 6; c++) starts.push(addDays('2026-06-10', c * 28));
  for (let i = 0; i < 175; i++) { const k = addDays('2026-06-10', i); S.moodLog.push({ day: k, at: at(k, 9), mood: 4, energy: 3, x: { irritability: r() < 0.25 ? 2 : 0 } }); }
  const p = BPAT.findPatterns(S, { now: at('2026-12-01', 20), cycle: { status: 'natural', starts } });
  ok('B12: random irritability is not linked to the cycle', !p.items.some(x => x.kind === 'cycle' && x.outcomes.includes('irritable')), p.items);
  // Planted: low mood on the 4 days before every period.
  const S2 = { profile: { sex: 'female' }, moodLog: [], readiness: [] };
  for (let i = 0; i < 175; i++) { const k = addDays('2026-06-10', i), pre = starts.some(s => k < s && k >= addDays(s, -4)); S2.moodLog.push({ day: k, at: at(k, 9), mood: pre ? 2 : 4, energy: 3, x: {} }); }
  const p2 = BPAT.findPatterns(S2, { now: at('2026-12-01', 20), cycle: { status: 'natural', starts } });
  ok('B12: planted low mood before the period is found', p2.items.some(x => x.id === 'cycle-pre' && x.outcomes.includes('lowMood')), p2.items);
}

/* ---- B13, B14, B15 ---- */
ok('B13: the unreachable pattern.planned rule is gone', !BR.RULE['pattern.planned'] && !!BR.RULE['cycle.pattern-planned']);
{
  const food = [], now = at(TODAY, 20);
  for (let i = 1; i <= 20; i++) food.push({ at: at(addDays(TODAY, -i), 13), kcal: 1800 });
  const pct = CS.energyAvailability({ food, trainingDays: [], weightKg: 60, bodyFat: 25, now }), frac = CS.energyAvailability({ food, trainingDays: [], weightKg: 60, bodyFat: 0.25, now });
  ok('B14: body fat as a percentage or a fraction gives the same EA', pct && pct.ea === frac.ea && pct.ea === Math.round(1800 / 45), { pct, frac });
}
{
  const rule = BR.RULE['hair.link'];
  const sig = { shedding: { pct: 60 }, 'blood.tsh': { value: 'out' } };
  ok('B15: hair.link reads the TSH marker', BR.test(rule.when, sig) && rule.why.includes('blood.tsh'));
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
