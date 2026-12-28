// Cycle care (js/cycle-care.js), the one period record (js/signals.js) and the mood-impact doctor check.
// Run: NODE_PATH=... TZ=Asia/Dubai node tests/cycle-care.test.mjs
import { readFileSync } from 'node:fs';
import * as CC from '../js/cycle-care.js';
import * as SG from '../js/signals.js';
import { CONDITIONS, hasFlag } from '../js/health-profile.js';
import { decideToday } from '../js/brain-today.js';
import { doctorChecks } from '../js/cycle/doctorchecks.js';
import * as M from '../js/cycle/model.js';

let fails = 0, n = 0;
const check = (name, ok, extra = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !extra ? '' : ' — ' + extra}`); };
const BANNED = /\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock|elevate|revolutionise|game-changer)\b/i;
const NAMES = /\b(PCOS|PMOS|PMDD|RED-?S|anaemi\w+|menopause|you (have|may have|might have))\b/i;

// --- what kind of day ---
check('ordinary day: nothing', CC.hardDay({ day: { pain: 'mild', energy: 'usual', flow: 'medium' }, extras: { cramps: 1 }, mood: 4 }) === null);
{ const h = CC.hardDay({ day: { pain: 'moderate' } });
  check('painful day: heat and gentle movement, a lighter session offered, no rest button', h.kinds.join() === 'pain' && h.helps.some(x => x.id === 'heat') && h.helps.some(x => x.id === 'movement') && h.ease.offer && !h.ease.rest && h.doctorNow === null);
  check('pain relief by name waits for a named review; a pharmacist line shows meanwhile', !CC.ruleApproved('cycle.care.pain-relief') && !h.helps.some(x => x.id === 'painRelief') && h.helps.some(x => x.id === 'pharmacist') && !/ibuprofen/i.test(JSON.stringify(h)));
  check('the review register is empty and never filled here', Object.keys(CC.REVIEWED).length === 0 && Object.isFrozen(CC.REVIEWED)); }
{ const h = CC.hardDay({ day: { pain: 'severe' } });
  check('severe pain: rest is offered too, with a doctor line and the urgent signs', h.ease.rest && /check with a doctor before you train/.test(h.doctorNow) && /every hour/.test(h.doctorNow)); }
{ const h = CC.hardDay({ day: { flow: 'very_heavy', energy: 'low' } });
  check('very heavy and low energy: rest counts, sleep line, rest offered', h.kinds.join() === 'heavy,lowEnergy' && h.helps.some(x => x.id === 'heavyRest') && h.helps.some(x => x.id === 'sleep') && h.ease.rest); }
{ const h = CC.hardDay({ extras: { cravings: 3, irritability: 2 } });
  check('cravings and irritability from the mood check-in chips are read at last', h.kinds.join() === 'lowMood,cravings' && h.helps.some(x => x.id === 'appetite') && h.helps.some(x => x.id === 'breathing'));
  check('a craving day never eases training and never moralises', !h.ease.offer && !/cheat|slip|careful|burn it off|over target/i.test(JSON.stringify(h))); }
check('low mood face alone counts', CC.kindsOf({ mood: 2 }).join() === 'lowMood' && CC.kindsOf({ mood: 3 }).length === 0);
{ const h = CC.hardDay({ day: { pain: 'moderate' }, flags: new Set(['endometriosis']) });
  check('endometriosis declared: one pacing line, her doctor\'s plan first, no condition named as a cause', h.helps.some(x => x.id === 'endo') && /Your doctor's plan comes first/.test(h.helps.find(x => x.id === 'endo').text)); }
check('endometriosis is a declarable condition in the shared health profile', CONDITIONS.some(c => c.id === 'endometriosis' && (c.ask || c.under) && c.women) /* 23 Dec 2026 (merge): offered once Other is ticked, so the first sign-up view keeps its word limit */ && hasFlag({ profile: { healthFlags: ['endometriosis'] } }, 'endometriosis'));
check('pregnancy or after a birth: no training offer from here', (h => !h.ease.offer && !h.ease.rest)(CC.hardDay({ day: { pain: 'severe' }, situation: { pregnant: true } })));
check('honest about phases: says it follows today, not the calendar', /not the calendar/.test(CC.WHY) && /weak evidence/.test(CC.WHY) && /32661839/.test(CC.SOURCES.phase.ref) && /37033884/.test(CC.SOURCES.phase.ref));
check('every line has a source marked cited or J', Object.values(CC.SOURCES).every(s => ['cited', 'J'].includes(s.basis) && s.ref) && ['heat', 'movement', 'appetite', 'breathing', 'bloodCount'].every(k => /PMID|NICE/.test(CC.SOURCES[k].ref)));
{ const all = [CC.hardDay({ day: { pain: 'severe', flow: 'very_heavy', flowImpact: 'yes', energy: 'low', mood: 'low', cravings: 'strong' }, flags: new Set(['endometriosis']) }), CC.FUEL_TEXT, CC.BLOOD_PROMPT_TEXT, CC.WHY].map(x => JSON.stringify(x)).join(' ');
  check('no banned words, no condition named, no "you have"', !BANNED.test(all) && !NAMES.test(all), (all.match(BANNED) || all.match(NAMES) || [''])[0]); }

// --- heavy bleeding with tiredness ---
{ const days = { '2026-12-20': { flow: 'heavy', energy: 'low' }, '2026-12-21': { flow: 'very_heavy', energy: 'low' }, '2026-12-22': { energy: 'low' } };
  const b = CC.bloodTestPrompt(days, '2026-12-22');
  check('heavy days with low-energy days: ask a doctor about a blood count and ferritin', !!b && /blood count and a ferritin test/.test(b.text) && /Ask a doctor/.test(b.text));
  check('…never an iron dose or a supplement', !/\b(iron|mg|supplement|tablet)\b/i.test(CC.BLOOD_PROMPT_TEXT));
  check('one heavy day is not enough, and old days do not count', CC.bloodTestPrompt({ '2026-12-21': { flow: 'heavy', energy: 'low' }, '2026-12-22': { energy: 'low' }, '2026-12-20': { energy: 'low' } }, '2026-12-22') === null && CC.bloodTestPrompt(days, '2027-03-01') === null); }

// --- missed periods with a deficit or hard training ---
check('no period 90 days + calorie deficit: doctor prompt and the hook to end the deficit', (f => f && f.endDeficit === true && /talk to a doctor/.test(f.text) && /everyday level/.test(f.text))(CC.fuelCheck({ noPeriodDays: 90, deficit: true })));
check('no period 90 days + hard training (no deficit): the prompt, nothing to end', (f => f && f.endDeficit === false)(CC.fuelCheck({ noPeriodDays: 120, loadHigh: true })));
check('89 days, or no deficit and ordinary training: nothing', CC.fuelCheck({ noPeriodDays: 89, deficit: true }) === null && CC.fuelCheck({ noPeriodDays: 200 }) === null && CC.fuelCheck({ noPeriodDays: null, deficit: true }) === null);

// --- one offer a day ---
check('Training\'s card owns the offer when it has one; the brain\'s stands down', JSON.stringify(CC.oneOffer({ energyOffer: true })) === '{"training":true,"brain":false}');
check('no Training offer: the brain\'s card is the one', JSON.stringify(CC.oneOffer({})) === '{"training":false,"brain":true}');
check('an answer to either closes both', !CC.oneOffer({ energyOffer: true, energyDone: true }).training && !CC.oneOffer({ energyDone: true }).brain && !CC.oneOffer({ energyOffer: true, brainAnswered: true }).training);
{ // the daily brain honours it
  const day = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const now = new Date(2026, 11, 22, 9).getTime();
  const S = () => ({ profile: { sex: 'female', name: 'A', age: 30 }, sessions: [], loads: [], readiness: [], food: { log: [] }, moodLog: [{ day: day(now), mood: 3, x: { cramps: 2 } }] });
  const cyc = { status: 'natural', phase: 'menstrual', evidence: 'observed', starts: [day(now - 864e5)], lastPeriod: day(now - 864e5) };
  const a = decideToday(S(), { now, cycle: cyc }), b = decideToday(S(), { now, cycle: { ...cyc, offerElsewhere: true } });
  check('brain: the cramps offer card shows when it is the only offer', a.cards.some(c => c.id === 'cycle.period-cramps'), JSON.stringify(a.cards.map(c => c.id)));
  check('brain: it stands down when Training\'s card owns today\'s offer', !b.cards.some(c => c.id === 'cycle.period-cramps')); }

// --- the card ---
{ const hard = CC.hardDay({ day: { pain: 'severe' } }), energy = { kind: 'logged', title: 'Lighter session?', text: 'x', offer: true, rest: true };
  const c = CC.careCard({ energy, hard, doctorChecks: 1 });
  check('card: one card with the offer, rest, what helps and the doctor lines', c.offer && c.rest && c.helps.length >= 2 && c.doctor.length === 2 && /Open Cycle/.test(c.doctor[1]));
  check('card: answered on Home → no second offer here', CC.careCard({ energy, hard, brainAnswered: true }).offer === false);
  check('card: the energy question still shows on an ordinary period day', (k => k.ask && !k.offer)(CC.careCard({ energy: { kind: 'ask', title: "How's your energy today?", text: 'Day 2', offer: false } })));
  check('card: nothing to show → null', CC.careCard({}) === null);
  check('card: a fuel check alone still shows', (k => k && k.fuel && /3 months/.test(k.text))(CC.careCard({ fuel: CC.fuelCheck({ noPeriodDays: 95, deficit: true }) }))); }

// --- the hook nutrition reads ---
{ const now = new Date(2026, 11, 22, 10).getTime(), S = { moodLog: [{ day: '2026-12-22', mood: 3, x: { cravings: 2 } }] };
  CC.clearSnapshot();
  const h = CC.foodHook(S, now);
  check('food hook: the check-in\'s cravings chip is enough (no Cycle tracking needed)', h.cravings && h.noRedFlag && /Appetite often rises/.test(h.line) && !h.holdDeficit);
  CC.setSnapshot({ day: '2026-12-22', kinds: ['heavy'], fuel: CC.fuelCheck({ noPeriodDays: 100, deficit: true }), blood: true });
  const h2 = CC.foodHook({ moodLog: [] }, now);
  check('food hook: missed periods in a deficit → holdDeficit; heavy and tired → askBloodCount', h2.holdDeficit && /doctor/.test(h2.holdReason) && h2.askBloodCount && h2.hardDay);
  check('food hook: yesterday\'s snapshot is not used', !CC.foodHook({ moodLog: [] }, now + 864e5).holdDeficit);
  CC.clearSnapshot(); check('food hook: an ordinary day is quiet', (x => !x.hardDay && x.line === null)(CC.foodHook({ moodLog: [] }, now))); }

// --- one period record ---
{ const now = new Date(2026, 11, 22, 10).getTime(), DAY = 864e5;
  const S = { profile: { sex: 'female' }, food: { cycleOn: true, periods: [now - 60 * DAY, now - 32 * DAY, now - 4 * DAY] } };
  SG.setCyclePeriods(null);
  check('tracking off: the weight screen\'s own record is used, as before', SG.periodSource() === 'weight-screen' && SG.cycle(S, now).avgLength === 28 && SG.cycle(S, now).known);
  SG.setCyclePeriods(['2026-11-01', '2026-12-01']);
  check('tracking on: the Cycle log is the record', SG.periodSource() === 'cycle-log' && SG.cycle(S, now).avgLength === 30 && SG.cycle(S, now).nextIn === 9);
  check('…also for a woman who never switched on the weight screen\'s own marker', SG.cycle({ profile: { sex: 'female' }, food: {} }, now)?.known === true && SG.cycleTag({ profile: { sex: 'female' }, food: {} }, new Date(2026, 10, 29, 8).getTime()) === true);
  check('…and nothing was copied into the state', JSON.stringify(S.food.periods) === JSON.stringify([now - 60 * DAY, now - 32 * DAY, now - 4 * DAY]) && !JSON.stringify(S).includes('2026-12-01'));
  check('men: never', SG.cycle({ profile: { sex: 'male' }, food: {} }, now) === null);
  SG.setCyclePeriods([]); check('tracking on with no periods logged yet: unknown, not guessed from the old list', SG.cycle(S, now).known === false);
  SG.setCyclePeriods(null); check('handing back null returns to the old record', SG.periodSource() === 'weight-screen');
  const src = readFileSync(new URL('../js/signals.js', import.meta.url), 'utf8');
  check('the module never writes period dates into S', !/S\.food\.periods\s*=|\.periods\.push|S\.cycle\w*\s*=/.test(src)); }

// --- mood symptoms that stop daily life: the doctor check ---
{ const s = M.blankState('u1'); s.consent = { accepted: true, at: '2026-06-01T00:00:00Z', version: s.consent?.version };
  const ok = (() => { try { return M.hasConsent(s); } catch { return false; } })();
  if (!ok) { try { M.giveConsent?.(s, { today: '2026-06-01' }); } catch { /* shape differs */ } }
  if (M.hasConsent(s)) {
    s.periods = [{ id: 'a', start: '2026-10-01', end: '2026-10-05' }, { id: 'b', start: '2026-10-30', end: '2026-11-03' }, { id: 'c', start: '2026-11-28', end: '2026-12-02' }];
    s.days = { '2026-10-27': { mood: 'low' }, '2026-11-25': { mood: 'irritable' } };
    s.impact = { '2026-10-27': { value: 8 }, '2026-11-25': { value: 7 } };
    const r = doctorChecks(s, '2026-12-22'), c = r.checks.find(x => x.id === 'moodImpact');
    check('doctor check: low mood on days symptoms stopped usual activities, in 2 cycles', !!c && /2 cycles/.test(c.seen) && c.source === 'acogPmd', JSON.stringify(r.checks.map(x => x.id)));
    s.impact['2026-11-25'].value = 6;
    check('…one cycle only, or a lower impact mark: nothing', !doctorChecks(s, '2026-12-22').checks.some(x => x.id === 'moodImpact'));
    check('…the wording names no condition', !NAMES.test(c?.seen || '') && !BANNED.test(c?.seen || ''));
  } else check('doctor check: could not build a consented cycle state in this test', false);
}
// --- the glue Training calls (js/cycle-care-ui.js), with a stubbed Cycle module ---
{ const UI = await import('../js/cycle-care-ui.js');
  const now = new Date(2026, 11, 22, 9).getTime(), S = { profile: { sex: 'female' }, moodLog: [], readiness: [], sessions: [], food: { log: [] } };
  const care = { today: '2026-12-22', day: { pain: 'severe', cravings: 'strong' }, energy: { kind: 'ask', title: "How's your energy today?", text: 'Day 2', offer: false }, done: false, situation: {}, recent: {}, doctorChecks: 0, noPeriodDays: null };
  let flags = { cycleTracking: true, energyTraining: true };
  UI.initCycleCare({ S: () => S, cycle: async () => ({ careToday: async () => JSON.parse(JSON.stringify(care)) }), flags: () => flags, deficit: () => false });
  const c = await UI.today(now);
  check('glue: a severe-pain day gives the card with the offer, rest and a doctor line', !!c && c.title === 'A harder day' && c.offer && c.rest && c.doctor.length === 1, JSON.stringify(c));
  check('glue: the card renders with one filled button and the fold', (h => (h.match(/class="cta/g) || []).length === 1 && /id="careHelps"/.test(h) && /data-energy="rest"/.test(h))(UI.cardHTML(c)));
  check('glue: what she logged in Cycle is not asked again in the check-in', UI.answeredToday(now).join() === 'cramps,cravings' && UI.answeredToday(now + 864e5).length === 0);
  check('glue: pain logged in Cycle means Training owns the offer, so the brain\'s cramps offer stands down', (await UI.withOffer({ status: 'natural' }, now)).offerElsewhere === true);
  care.day = {}; check('glue: nothing hard logged and no energy offer → the brain\'s cramps offer may show', (await UI.withOffer({ status: 'natural' }, now)).offerElsewhere === false); care.day = { pain: 'severe', cravings: 'strong' };
  care.energy = { kind: 'logged', title: 'Lighter session?', text: 'x', offer: true, rest: false };
  check('glue: with an energy offer on Training, the brain\'s cramps offer stands down', (await UI.withOffer({ status: 'natural' }, now)).offerElsewhere === true);
  S.moodLog = [{ day: '2026-12-22', mood: 3, energy: 1 }]; care.energy = { kind: 'ask', title: "How's your energy today?", text: 'Day 2', offer: false }; care.day = {};
  check('glue: low energy already said in the check-in → no second energy question, and the day counts as hard', (k => !!k && !k.ask && k.title === 'A harder day')(await UI.today(now)));
  flags = { cycleTracking: false }; check('glue: tracking off → nothing, and the Food hook is cleared', (await UI.today(now)) === null && CC.foodHook({ moodLog: [] }, now).hardDay === false); }
console.log(fails ? `cycle-care: ${fails} of ${n} FAILED` : `cycle-care: all ${n} pass`); if (fails) process.exit(1);
