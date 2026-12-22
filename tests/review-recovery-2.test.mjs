// Regression tests for the 13 Dec 2026 review: recovery.md (R1 cycle, R2 life stage, R3 wearables, R5 weather) and
// skin-genetics.md (P0 life-stage answers, P1 skin photos, hair food log, family history, genetics, fitness age).
// Run: TZ=Asia/Dubai node tests/review-recovery-2.test.mjs
import * as T from '../js/brain-today.js';
import * as BR from '../js/brain-rules.js';
import * as BS from '../js/brain-signals.js';
import { phaseInfo } from '../js/cycle/phase.js';
import * as M from '../js/cycle/model.js';
import * as CS from '../js/cycle/status.js';
import { addDays } from '../js/health.js';
import * as N from '../js/nutrition.js';
import * as Life from '../js/lifestage.js';
import * as BP from '../js/beauty/profile.js';
import * as R from '../js/skinroutine.js';
import * as Kc from '../js/skincare.js';
import * as Sup from '../js/supplements.js';
import * as W from '../js/weather.js';
import * as K from '../js/skincheck.js';
import * as Bio from '../js/biology.js';
import * as H from '../js/hair.js';
import * as F from '../js/family.js';
import * as A from '../js/fitnessage.js';
import { nextStep } from '../js/lgnext.js';

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const DAY = 864e5;

/* ---- R1 · A logged period with cramps: an optional offer, never an automatic change ---- */
{
  const day = '2026-08-14', now = Date.parse(day + 'T12:00:00+04:00');
  const run = ({ status = 'natural', cramps = 2, off = {} } = {}) => {
    const m = M.blankState('fixture'); M.giveConsent(m, new Date(now - DAY).toISOString()); M.logPeriodStart(m, day, { today: day, at: new Date(now).toISOString() });
    const cycle = BS.cycleForBrain({ status, phase: phaseInfo(m, day) });
    const S = { profile: { sex: 'female', age: 28 }, dayBrainPrefs: { off }, moodLog: [{ day, at: now, mood: 3, x: { cramps } }] };
    return { S, d: T.decideToday(S, { now, cycle }) };
  };
  const { S, d } = run();
  ok('R1: the cycle rule still notices it', d.fired.includes('cycle.period-cramps'), d.fired);
  ok('R1: no automatic change: no lighter session, no load multiplier', d.changes.length === 0 && T.planAdjust(d) === null, d.changes);
  ok('R1: a symptom never adds an iron food tip', !d.changes.some(c => c.value === 'iron') && !JSON.stringify(BR.RULE['cycle.period-cramps'].set).includes('iron'));
  const card = d.allCards.find(c => c.id === 'cycle.period-cramps');
  ok('R1: an optional offer instead: Keep / Review an easier option / Skip', card && JSON.stringify(card.offer) === '["keep","easier","skip"]' && /plan stays as written/.test(card.text), card);
  ok('R1: the offer never mentions iron, bleeding or a cause', card && !/iron|bleed|period|cramp/i.test(card.text), card?.text);
  ok('R1: nothing reaches the coach', T.forSync(S, d).changes.length === 0);
  // 18 Dec 2026, deliberate change: QK switched every feature on, so these switches now ship on; the off path is checked with an explicit off. Was: stays false.
  // 22 Dec 2026, expected behaviour changed (QK one-phone brief §5: "never … force changes from cycle phase"): the
  // switch is off again, as it was before 18 Dec. A cycle pattern gives a heads-up and an offer she can tap, never an
  // automatic lighter day. Was: ships on.
  ok('R1: CYCLE_AUTO_LIGHTER is off: a cycle pattern never lightens a day by itself', T.CYCLE_AUTO_LIGHTER === false);
  const cramps = x => x.d.explain.signals.some(s => s.key === 'cramps');
  ok('R1: cramps in the explanation while both sources are on', cramps(run()));
  ok('R1: cycle source off → cramps gone from the explanation', !cramps(run({ off: { cycle: true } })));
  ok('R1: check-ins off → cramps gone', !cramps(run({ off: { checkin: true } })));
  ok('R1: both off → cramps gone, nothing fired', (x => !cramps(x) && !x.d.fired.includes('cycle.period-cramps'))(run({ off: { cycle: true, checkin: true } })));
}

/* ---- R2 / P0 · One life-stage answer, the same restriction on every screen ---- */
{
  const t = Date.parse('2026-11-30T10:00:00+04:00');
  // The real save path (js/skinroutine-ui.js) and the real checker context (js/skincheck-ui.js recContext + forPlanning).
  const fixture = preg => {
    const answers = { type: 'normal', sensitive: 'no', concerns: ['lines'], preg: preg === 'profile-pregnant' ? 'pregnant' : preg, rx: ['none'], at: t };
    const S = { profile: { sex: 'female', age: 32, pregnant: preg === 'profile-pregnant', weightKg: 65, heightCm: 162, dietGoal: 'lose' }, beauty: { skin: { routine: { answers } } } };
    Life.setBreastfeeding(S.profile, 'skin', Life.skinSays(answers)); Life.setLifeStage(S.profile, 'skin', Life.skinStage(answers)); BP.chooseSkinType(S, 'normal', false);
    const type = BP.skinType(S), ctx = { type: type.type, sensitive: type.sensitive, typeWhy: type.why, concerns: Kc.concernsFrom({ forehead: { scores: { texture: 62 } } }), pregnant: BP.isPregnant(S), minor: BP.isMinor(S) };
    const rec = BP.forPlanning(Kc.recommend(ctx), S);
    return { S, rec, row: { routine: !!R.buildRoutine(answers, { now: t }).nights.retinoid, checker: rec.ingredients.some(i => i.id === 'retinol'), food: !!N.targets(S.profile).held, supp: !!Sup.restrictedBy(Sup.contextOf(S)) } };
  };
  const want = {
    no: { routine: true, checker: true, food: false, supp: false },
    pregnant: { routine: false, checker: false, food: true, supp: true },
    trying: { routine: false, checker: false, food: false, supp: true },
    breastfeeding: { routine: false, checker: false, food: true, supp: true },
    'profile-pregnant': { routine: false, checker: false, food: true, supp: true },
  };
  for (const [k, w] of Object.entries(want)) { const got = fixture(k).row; ok(`P0 table: ${k}`, JSON.stringify(got) === JSON.stringify(w), got); }
  const tr = fixture('trying');
  ok('P0: trying for a baby is never called pregnant', !Life.lifeStage(tr.S).pregnant && !BP.isPregnant(tr.S) && !/pregnan/i.test(tr.rec.notes.join(' ')) && /trying for a baby/.test(tr.rec.notes.join(' ')), tr.rec.notes);
  const chk = BP.checkForPlanning(Kc.checkIngredients, 'aqua, retinol, glycerin', { pregnant: BP.isPregnant(tr.S) }, tr.S), rf = chk.flags.find(f => f.group === 'retinoid');
  ok('P0: trying: the product checker flags the retinoid as relevant, without "pregnant"', rf?.relevant === true && !/pregnan/i.test(rf.why), rf);
  ok('P0: trying: the routine question reads back as trying', BP.pregAnswer(tr.S) === 'trying');
  // Pregnancy said only in the Cycle set-up.
  const cyc = { profile: { sex: 'female', age: 30, weightKg: 70, heightCm: 165 } };
  Life.setLifeStage(cyc.profile, 'cycle', Life.cycleStage({ affects: ['pregnant'] }));
  ok('R2: pregnant in Cycle only → calorie cut held, products blocked', N.deficitHeld(cyc.profile) === 'pregnant' && BP.isPregnant(cyc) && BP.avoidsProducts(cyc));
  Life.setLifeStage(cyc.profile, 'cycle', Life.cycleStage({ affects: [] }));
  ok('R2: Cycle answer changed to none → released again', N.deficitHeld(cyc.profile) === null && !BP.isPregnant(cyc));
  // A recent birth is not breastfeeding.
  const pp = { profile: { sex: 'female', age: 30, weightKg: 70, heightCm: 165 } };
  Life.setLifeStage(pp.profile, 'cycle', Life.cycleStage({ affects: ['recentBaby'] }));
  const lp = Life.lifeStage(pp);
  ok('R2: recent birth only → postpartum, not breastfeeding', lp.postpartum && !lp.breastfeeding && !lp.pregnant && lp.restrictSupps && !lp.holdsCut, lp);
  const sb = CS.statusOf({ affects: ['breastfeeding'] }), sr = CS.statusOf({ affects: ['recentBaby'] });
  ok('R2: cycle status keeps breastfeeding and a recent birth apart', sb.status === 'postpartum' && sb.breastfeeding && !sb.recentBirth && sr.status === 'postpartum' && sr.recentBirth && !sr.breastfeeding, [sb, sr]);
  const bf = Life.lifeStage({ profile: {} }, { cycleStatus: 'postpartum', cycle: sb });
  ok('R2: breastfeeding via the cycle status → breastfeeding (cut held), not labelled a recent birth', bf.breastfeeding && !bf.postpartum && bf.holdsCut, bf);
  // Prescribed retinoid: ask the prescriber, never "stop".
  const rx = R.buildRoutine({ type: 'normal', sensitive: 'no', concerns: [], preg: 'pregnant', rx: ['retinoid'] }, { now: t });
  ok('P0: prescribed retinoid in pregnancy: ask the prescriber, never told to stop', rx.notes.some(n => /ask your prescriber/i.test(n)) && !rx.notes.some(n => /\bstop\b/i.test(n)), rx.notes);
}

/* ---- R3 · A new device builds its own baseline ---- */
{
  const day = '2026-08-14', now = Date.parse(day + 'T12:00:00+04:00'), last = addDays(day, -1);
  const run = (src, high = true) => {
    const resting_hr = {}, skin_temp = {};
    for (let i = 2; i <= 29; i++) { const k = addDays(day, -i); resting_hr[k] = { value: 55 + (i % 3 - 1), source: 'A' }; skin_temp[k] = { value: 34 + (i % 3 - 1) * 0.1, source: 'A' }; }
    resting_hr[last] = { value: high ? 63 : 55, ...(src ? { source: src } : {}) }; skin_temp[last] = { value: high ? 34.8 : 34, ...(src ? { source: src } : {}) };
    return T.decideToday({ profile: { age: 29 }, health: { data: { daily: { resting_hr }, nightly: { skin_temp }, nights: {} } } }, { now });
  };
  const same = run('A'), other = run('B'), none = run(null);
  ok('R3: same device, elevated → illness hold still fires', same.hold && same.fired.includes('safety.illness'), same.fired);
  ok('R3: new device, elevated → no hold against the old device\'s normal', !other.hold && !other.ill && !other.fired.includes('safety.illness') && other.signals.rhr?.baseline == null && other.signals.wristTemp?.baseline == null, other.fired);
  ok('R3: reading with no source → not compared with device A either', !none.hold && none.signals.rhr?.baseline == null, none.fired);
  ok('R3: a self-reported illness still holds on a new device', (() => { const S = { profile: { age: 29 }, readiness: [], moodLog: [{ day, at: now, mood: 3, x: { ill: true } }] }; return T.decideToday(S, { now }).hold; })());
}

/* ---- R5 · The forecast belongs to one place ---- */
{
  const day = '2026-08-14', now = Date.parse(day + 'T12:00:00+04:00');
  const S = { prefs: { weather: true } };
  let calls = 0;
  const fetcher = temp => async () => { calls++; return { ok: true, json: async () => ({ hourly: { time: [day + 'T12:00'], temperature_2m: [temp] } }) }; };
  const temp = (t, place) => W.sessionTemp({ fc: S.weather, dateKey: day, time: '12:00', venue: 'outdoor', now: t, place }).tempC;
  await W.refresh(S, fetcher(12), now, { lat: 51.5, lng: -0.1 });
  ok('R5: London fetched', temp(now) === 12 && calls === 1);
  const r = await W.refresh(S, fetcher(41), now + 20 * 60e3, { lat: 25.2, lng: 55.3 });
  ok('R5: city changed 20 minutes later → fetched for Dubai, not "fresh"', r.ok && r.why === null && calls === 2 && S.weather.lat === 25.2 && temp(now + 20 * 60e3) === 41, r);
  ok('R5: same city within the hour → kept', (await W.refresh(S, fetcher(99), now + 30 * 60e3, { lat: 25.2, lng: 55.3 })).why === 'fresh' && calls === 2);
  const r2 = await W.refresh(S, async () => { throw new Error('offline'); }, now + 40 * 60e3, { lat: 51.5, lng: -0.1 });
  ok('R5: back to London with no connection → no forecast, never Dubai\'s', !r2.ok && !S.weather && temp(now + 40 * 60e3) === null, S.weather);
  // A late answer for an older request is thrown away.
  const L = { prefs: { weather: true } }; let release; const slow = () => new Promise(res => { release = () => res({ ok: true, json: async () => ({ hourly: { time: [day + 'T12:00'], temperature_2m: [12] } }) }); });
  const p1 = W.refresh(L, slow, now, { lat: 51.5, lng: -0.1 });
  await W.refresh(L, fetcher(41), now + 1000, { lat: 25.2, lng: 55.3 });
  release(); const late = await p1;
  ok('R5: a late answer for the old city is discarded', !late.ok && L.weather.lat === 25.2, [late, L.weather?.lat]);
  ok('R5: sessionTemp with a different place → withheld', W.sessionTemp({ fc: L.weather, dateKey: day, time: '12:00', venue: 'outdoor', now: now + 2000, place: { lat: 51.5, lng: -0.1 } }).tempC === null);
}

/* ---- P1 · Skin photos: different light, no arrow anywhere ---- */
{
  const t = Date.parse('2026-11-30T10:00:00+04:00');
  const station = (L, at, shine) => ({ lightOk: true, light: { L, side: 0, warm: 0 }, at, zones: { forehead: { scores: { shine } } } });
  const view = L => { const checks = [station(62, t - 60 * DAY, 10), station(L, t, 33)]; return { detail: K.trend(checks).rows.length, since: K.sinceStart(checks).rows, tile: Bio.tiles({ skinCheck: { checks } }).find(x => x.id === 'skin') }; };
  const fair = view(62), odd = view(42);
  ok('skin: similar light → compared everywhere', fair.detail === 1 && fair.since[0]?.word === 'more visible' && fair.tile.dir === 'up', fair);
  ok('skin: different light → no comparison in detail, long view or overview', odd.detail === 0 && odd.since.length === 0 && odd.tile.dir == null && /same light/.test(odd.tile.sub), odd);
}

/* ---- P1 · Hair: a few isolated food entries can't establish low intake ---- */
{
  const t = Date.parse('2026-11-30T10:00:00+04:00'), tg = { kcal: 2100, protein: 90 };
  const banana = at => ({ at, ...N.estimateIng('banana', 100) });
  const partial = Array.from({ length: 7 }, (_, i) => N.dayTotals(i < 4 ? [banana(t - i * DAY)] : [], t - i * DAY));
  ok('hair: 4 single-snack days → not enough to say', H.lowFood(partial, tg) === false && partial.every(d => !H.coveredDay(d)));
  const twoMeals = i => [{ ...banana(t - i * DAY), meal: 'Breakfast' }, { ...banana(t - i * DAY + 3600e3), meal: 'Lunch' }];
  const covered = Array.from({ length: 7 }, (_, i) => N.dayTotals(i < 5 ? twoMeals(i) : [], t - i * DAY));
  ok('hair: 5 days with two meals, far under target → low', H.lowFood(covered, tg) === true);
  ok('hair: the same days marked "I didn\'t log everything" → unknown', H.lowFood(covered.map(d => ({ ...d, incomplete: true })), tg) === false);
}

/* ---- P1 · Family history ---- */
{
  const t = Date.parse('2026-11-30T10:00:00+04:00');
  const fam = { profile: { age: 32 } };
  F.save(fam, 'reported', [{ k: 'diabetes', who: 'mother', name: 'FIXTURE', extra: 'REMOVE', type: 'type2' }], { kept: true, now: t });
  ok('family: only allowlisted fields are stored', JSON.stringify(Object.keys(fam.family.rows[0]).sort()) === '["k","type","who"]', fam.family.rows[0]);
  ok('family: rows with an unknown condition are not stored', F.save({ profile: { age: 40 } }, 'reported', [{ k: 'NOPE', who: 'mother' }], { kept: true, now: t }) === null);
  for (const s of ['private', 'skipped', 'none', 'unknown']) {
    const S = { profile: { age: 32 } }; F.save(S, s, [], { now: t });
    ok(`family: "${s}" is not asked again after 31 days or a year`, ['none'].includes(nextStep([F.tile(S)], t + 31 * DAY).kind) && nextStep([F.tile(S)], t + 366 * DAY).kind === 'none');
  }
  ok('family: no tile and no entry point for under-18s', F.tile({ profile: { age: 15 } }) === null && !Bio.tiles({ profile: { age: 15 } }).some(x => x.id === 'family'));
  const dl = F.doctorList(fam, { bloods: [{ id: 'hba1c', at: Date.parse('2026-03-03T09:00:00+04:00') }] });
  ok('family: an existing lab result is named with its date', /HbA1c or glucose result from 3 Mar 2026/.test(dl.find(x => x.id === 'diabetes').text), dl);
}

/* ---- P1 · Genetics: dormant, and invalid values rejected ---- */
{
  const c = BS.cleanDna({ diseaseRisk: 'TEST', vitaminD: 'INVALID-STRING', caffeine: 'slow', lactose: 5, sun: { x: 1 } });
  ok('DNA: invalid values and disease fields are dropped, typed values kept', JSON.stringify(c) === '{"caffeine":"slow"}', c);
  ok('DNA: junk input → {}', JSON.stringify(BS.cleanDna('abc')) === '{}' && JSON.stringify(BS.cleanDna([1, 2])) === '{}');
  const card = BR.RULE['dna.test-first'].card;
  ok('DNA: the dormant vitamin D rule never suggests a test, nutrient or training change', !BR.RULE['dna.test-first'].set && !/ask for|get .*test|supplement|tablet|train/i.test(card.text) && card.kind !== 'test', card);
  ok('DNA: still off by default', Object.keys(await BS.readDna({})).length === 0);
}

/* ---- P1 · Fitness age: only the model's own categories ---- */
{
  const input = { age: 41, rhr: 64, waistCm: 85, active: true };
  ok('fitness age: sex "unknown" abstains like blank', A.fitnessAge({ ...input, sex: 'unknown' }) === null && A.fitnessAge({ ...input, sex: '' }) === null && A.missing({ ...input, sex: 'unknown' }).includes('sex'));
  ok('fitness age: male and female still calculated', A.fitnessAge({ ...input, sex: 'male' })?.fitnessAge === 30 && A.fitnessAge({ ...input, sex: 'female' })?.fitnessAge === 44);
}

console.log(`review-recovery-2: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
