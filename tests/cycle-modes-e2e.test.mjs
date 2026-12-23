// Cycle modes end to end, through the pure layer the Cycle screen draws from (js/cycle/ui.js render()), one state at a
// time: natural regular, irregular, nothing logged, "no periods" said, hormonal contraception (with and without bleeds),
// pregnant, after a birth, breastfeeding, perimenopause, and 12 months with no period. Synthetic dates only. 23 Dec 2026.
// Run: TZ=Asia/Dubai node tests/cycle-modes-e2e.test.mjs
//
// Honest negations are allowed and are taken out before the banned-word check, because older tests REQUIRE them:
// "not (been) (clinically) validated", "unvalidated", "not a diagnosis", "isn't a diagnosis", "not medical advice or a
// treatment". Everything else on the list fails the test.
import assert from 'node:assert/strict';
import * as M from '../js/cycle/model.js';
import * as CS from '../js/cycle/status.js';
import * as PG from '../js/cycle/pregnancy.js';
import * as CF from '../js/cycle/comfort.js';
import { estimateNext } from '../js/cycle/predict.js';
import { todayBlock } from '../js/cycle/todayblock.js';
import { learningStage } from '../js/cycle/learning.js';
import { doctorChecks, doctorCard, overdueNextStep } from '../js/cycle/doctorchecks.js';
import { midlifeObservations } from '../js/cycle/midlife.js';
import { cycleGlance, symptomHistory } from '../js/cycle/glance.js';
import { premenstrualPatterns, premenstrualNow } from '../js/cycle/premenstrual.js';
import { companionToday } from '../js/cycle/companion.js';
import { periodCheckIn, missedLogQuestion, gapReview } from '../js/cycle/checkins.js';
import { phaseInfo } from '../js/cycle/phase.js';
import { energyToday } from '../js/cycle/energy.js';
import { monthGrid, dayDetail, monthOf } from '../js/cycle/calendar.js';
import { cycleInsight, noPeriodState, quietToday } from '../js/cycle/insight.js';
import { hardDay, careCard } from '../js/cycle-care.js';
import { addDays, diffDays, human } from '../js/cycle/dates.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; }; const eq = (a, b, m) => { assert.deepEqual(a, b, m); n++; };
const T = '2026-12-23';
// Periods last 5 days and have an end date, as most logs do; { ends: false } leaves every period open (start only).
const woman = (starts = [], { cats = ['pain', 'mood', 'energy'], ends = true } = {}) => { const s = M.blankState('t'); M.giveConsent(s, '2025-01-01T00:00:00.000Z'); for (const c of cats) M.setCategory(s, c, true);
  for (const d of starts) { const p = M.logPeriodStart(s, d, { today: T }); if (ends && addDays(d, 4) <= T) M.logPeriodEnd(s, p.id, addDays(d, 4), { today: T }); } return s; };
const back = (...ds) => ds.map(d => addDays(T, -d));
const setup = (s, x) => CS.applySetup(s, x, M.setSituation, { at: '2026-06-01T00:00:00.000Z' });

const S = {};
S.regular = woman(back(150, 122, 94, 66, 38, 10));
S.regularPastRange = woman(back(175, 147, 119, 91, 63, 35)); // day 36 of a 28-day pattern: past her usual range
S.irregular = woman(back(177, 153, 101, 70, 10));
S.nothingLogged = woman();
S.saidNone = woman(); setup(S.saidNone, { regularity: 'none' });
S.hormonal = woman(back(66, 38, 10)); setup(S.hormonal, { contraception: 'pill' });
S.hormonalNoBleeds = woman(); setup(S.hormonalNoBleeds, { contraception: 'implant' });
S.pregnant = woman(back(150, 122, 94)); PG.startPregnancy(S.pregnant, { lmp: addDays(T, -94), today: T });
S.postpartum = woman(back(400, 372, 344)); PG.startPregnancy(S.postpartum, { lmp: addDays(T, -344), today: addDays(T, -300) }); PG.endPregnancy(S.postpartum, { outcome: 'birth', date: addDays(T, -40), today: addDays(T, -40) });
S.postpartumDirect = woman(back(500)); PG.startPostpartum(S.postpartumDirect, { birthDate: addDays(T, -20), today: T });
S.breastfeeding = woman(back(500)); setup(S.breastfeeding, { affects: ['breastfeeding'] });
S.perimenopause = woman(back(300, 270, 200, 172, 100, 20)); setup(S.perimenopause, { affects: ['perimenopause'] });
S.afterTwelveMonths = woman(back(480, 450, 400)); setup(S.afterTwelveMonths, { affects: ['perimenopause'] });
S.afterTwelveMonthsOpen = woman(back(480, 450, 400), { ends: false }); setup(S.afterTwelveMonthsOpen, { affects: ['perimenopause'] }); // she never logged an end date
S.postpartumOpen = woman(back(400, 372, 344), { ends: false }); PG.startPostpartum(S.postpartumOpen, { birthDate: addDays(T, -20), today: T }); M.setCategory(S.postpartumOpen, 'pain', true);
S.empty = M.blankState('e'); M.giveConsent(S.empty, '2025-01-01T00:00:00.000Z'); // consent only: no categories, no periods, no setup

/** Everything the screen would say for this state, as { part: text }. Any throw fails the test. */
function screen(s) {
  const out = {}, put = (k, v) => { const t = (Array.isArray(v) ? v : [v]).flat(9).filter(x => typeof x === 'string' && x).join(' '); if (t) out[k] = t; };
  const cst = CS.statusFor(s, T), est = estimateNext(s, T), np = noPeriodState(s, T);
  const open = np ? null : [...s.periods].reverse().find(p => p.start && p.start <= T && !p.end); // as js/cycle/ui.js todayHTML
  const pregCards = !!(PG.pregnancyToday(s, T) || PG.postpartumToday(s, T)) || !!s.situation?.pregnant;
  const tb = quietToday(todayBlock({ est, today: T, human, openPeriod: open ? { start: open.start, day: diffDays(open.start, T) + 1 } : null, startedToday: !!open && open.start === T, asking: !!periodCheckIn(s, T), pregnancy: pregCards, paused: !!cst.paused, pausedLine: cst.paused ? cst.lines[0] : '' }), np, { estStatus: est.status, openPeriod: !!open });
  put('status', cst.lines);
  if (tb) put('today', [tb.line, tb.sub, tb.caveat, tb.button?.label, tb.otherLabel]);
  const showEstimate = !(cst.paused && est.status !== 'paused') && !(np && ['none', 'stale'].includes(est.status)) && (cst.show.periodPrediction || cst.paused);
  if (showEstimate) put('estimate', [est.overdue ? 'past your usual range' : '', est.headline, est.detail, est.notes, overdueNextStep(s, T, est)?.text]);
  if (!np) put('learning', learningStage(s, T).text);
  const dc = doctorCard(s, T); if (dc) put('doctor', [dc.checks.map(c => c.seen), dc.note, dc.urgent]);
  put('doctorWhy', doctorChecks(s, T).why);
  if (s.situation?.perimenopause) { const m = midlifeObservations(s, T); put('midlife', [m?.variability?.text, m?.longGap?.text, m?.sinceLastPeriod?.text, (m?.alerts || []).map(a => a.text), m?.redFlags]); }
  const g = cycleGlance(s, T, { months: 12 }); put('glance', [g.lines, g.context, g.note, symptomHistory(s, T).map(r => r.text)]);
  const pm = premenstrualPatterns(s, T); put('premenstrual', pm?.text); const pn = premenstrualNow(s, T, est); put('premenstrualNow', [pn?.title, pn?.text]);
  const co = companionToday(s, T, { estimate: est }); put('companion', [co?.title, co?.text, co?.why]);
  const ci = periodCheckIn(s, T); put('checkin', [ci?.title, ci?.text]); const ml = missedLogQuestion(s, T); put('missedLog', [ml?.title, ml?.text]); const gr = gapReview(s, T); put('gap', gr?.text);
  const ph = phaseInfo(s, T, { estimate: est }); if (cst.show.phaseCards) put('phase', [ph.label, ph.text]);
  const en = energyToday(s, T); put('energy', [en?.title, en?.text]);
  const shown = cst.show.periodPrediction && !cst.paused ? est : null;
  monthGrid(s, monthOf(T), T, { est: shown }); put('calendar', [dayDetail(s, T, T, { est: shown }).lines, dayDetail(s, addDays(T, 16), T, { est: shown }).lines]);
  const pg = PG.pregnancyToday(s, T); put('pregnancy', [pg?.weeksText, pg?.stageNote, pg?.dueNote]);
  const pp = PG.postpartumToday(s, T); put('postpartum', [pp?.weeksText, pp?.bleedingNote, pp?.moodNote, pp?.checkNote, pp?.periodsNote, pp?.yearNote]);
  const ins = cycleInsight(s, T, { irregular: cst.status === 'irregular' }); put('insight', [ins.lines, ins.why]);
  put('comfortAsk', CF.pendingComfortQuestions(s, T).map(q => q.label));
  // Training's card on a hard day (js/cycle-care.js), with this woman's situation.
  const hard = hardDay({ day: { pain: 'severe', flow: 'very_heavy', energy: 'low' }, situation: { pregnant: !!(s.situation?.pregnant || s.pregnancy), postpartum: !!(s.situation?.postpartum || s.postpartum) } });
  const card = careCard({ energy: null, hard, blood: null, fuel: null, doctorChecks: dc?.checks.length || 0, brainAnswered: false });
  put('care', [card?.title, card?.text, card?.doctor, (card?.helps || []).map(h => h.text), card?.why]);
  return { out, cst, est, np, ph, hard, text: Object.values(out).join(' ') };
}

const HONEST = [/\bnot (been )?(clinically )?validated\b/gi, /\bunvalidated\b/gi, /\b(is|it is|this is|it's|isn't|is not) ?n?o?t? a diagnosis\b/gi, /\bnot a diagnosis\b/gi, /\bnot medical advice or a treatment\b/gi];
const BANNED = /\b(accurate|validated|diagnos(e|es|ed|is|ing)|treat(s|ed|ing|ment)?|cures?|cured|unlock\w*|elevate\w*|revolutionis\w*|game-?changer)\b/i;
const UNKIND = /\b(late|overdue|abnormal|failed|failure|blame|your fault|should have|you forgot)\b/i;
const CONDITION = /\b(PCOS|PMOS|polycystic|endometriosis|fibroids?|thyroid|an(a)?emi[ac]|RED-S|cancer|PMDD|amenorrh\w+|you (may|might|probably|could|seem to) have)\b/i;
const FERTILITY = /\b(ovulat\w+|fertil\w+|safe days?|conceiv\w+)\b/i;
const R = {};
for (const [k, s] of Object.entries(S)) {
  let r; assert.doesNotThrow(() => { r = screen(s); }, `${k}: nothing throws`); n++; R[k] = r;
  const before = JSON.stringify(s); screen(s); eq(JSON.stringify(s), before, `${k}: drawing never changes her data`);
  for (const [part, text] of Object.entries(r.out)) {
    const plain = HONEST.reduce((t, re) => t.replace(re, ''), text);
    ok(!BANNED.test(plain), `${k} / ${part}: banned word "${plain.match(BANNED)?.[0]}" in: ${text.slice(0, 200)}`);
    ok(!UNKIND.test(text), `${k} / ${part}: "${text.match(UNKIND)?.[0]}" in: ${text.slice(0, 260)}`);
  }
  // Doctor prompts say what was seen in her own logs, as figures, and name no condition.
  for (const part of ['doctor', 'doctorWhy', 'care', 'checkin', 'companion', 'estimate', 'insight', 'today']) if (r.out[part]) ok(!CONDITION.test(r.out[part]), `${k} / ${part} names a condition: ${r.out[part].match(CONDITION)?.[0]}`);
  // The insight block is history: no forecast, no fertility content, short sentences, in every state.
  const ins = cycleInsight(s, T, { irregular: r.cst.status === 'irregular' });
  ok(ins.lines.length >= 1 && ins.lines.every(l => typeof l === 'string' && l.trim()), `${k}: the insight block is never empty`);
  ok(!FERTILITY.test(ins.lines.join(' ')) && !/\b(expected|will (start|come)|next period|due)\b/i.test(ins.lines.join(' ')), `${k}: insight is history only`);
  for (const l of ins.lines) for (const sent of l.split(/(?<=[.?!])\s+/)) ok(sent.split(/\s+/).length <= 20, `${k}: 20 words or fewer: ${sent}`);
  ok(r.out.today || r.out.pregnancy || r.out.postpartum, `${k}: the top of the screen always says something`);
}

/* ---------- Where the rules say "no estimate, no window" ---------- */
const noDates = r => !r.out.estimate || !/\b\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/.test(r.out.estimate);
for (const k of ['pregnant', 'postpartum', 'postpartumDirect', 'postpartumOpen', 'breastfeeding']) {
  const r = R[k];
  ok(r.cst.paused, `${k}: estimates are paused`); ok(!r.cst.show.fertileWindow && !r.cst.show.lhWindow && !r.cst.show.phaseCards && !r.cst.show.ovulationConfirm, `${k}: no window, no phase card`);
  ok(noDates(r) && !/expected/i.test(r.out.today || ''), `${k}: no period date anywhere`); ok(!r.out.phase && r.ph.status === 'unsupported', `${k}: no phase`);
  ok(!r.out.premenstrualNow && !r.out.checkin && !r.out.missedLog, `${k}: no "has your period started?"`);
  ok(doctorChecks(S[k], T).applicable === false && !r.out.doctor, `${k}: cycle doctor checks are paused, with the reason said`);
  ok(r.hard.ease.offer === false, `${k}: Training offers no lighter session from this card (her own doctor or midwife leads)`);
  ok(!FERTILITY.test([r.out.today, r.out.estimate, r.out.insight, r.out.learning, r.out.glance].filter(Boolean).join(' ')), `${k}: no ovulation or fertility wording`);
}
ok(/paused/.test(R.pregnant.out.status) && /weeks/.test(R.pregnant.out.pregnancy), 'pregnant: paused, and the pregnancy card leads');
ok(/^Cycle history is paused while you are pregnant\./.test(R.pregnant.out.insight), R.pregnant.out.insight);
ok(/paused until your periods come back/.test(R.postpartum.out.status) && !/periods are back/.test(R.postpartum.out.status), 'after a birth: periods from before the pregnancy do not count as "back"');
ok(/Bleeding after birth is not a period/.test(R.postpartum.out.postpartum) && /take weeks or months to come back/.test(R.postpartum.out.postpartum), 'after a birth: the postpartum card leads, kindly');
eq(R.postpartum.np.reason, 'postpartum'); eq(R.breastfeeding.np.reason, 'postpartum'); ok(/No period logged for now\./.test(R.breastfeeding.out.today) && /months to come back/.test(R.breastfeeding.out.today), R.breastfeeding.out.today);
ok(!/of your period/.test(R.postpartumOpen.text) && !/of your period/.test(R.afterTwelveMonthsOpen.text), 'a period left open long ago is never counted as "day 401 of your period"');
ok(!R.breastfeeding.out.learning && !R.postpartum.out.learning, 'after a birth: no "learning your cycle" card asking for periods');

for (const k of ['hormonal', 'hormonalNoBleeds']) {
  const r = R[k];
  ok(!r.cst.show.fertileWindow && !r.cst.show.lhWindow && !r.cst.show.ovulationConfirm && !r.cst.show.phaseCards, `${k}: no ovulation window, test window or phase card`);
  ok(/No ovulation estimate or window/.test(r.out.status), `${k}: says why`); ok(r.ph.status === 'unsupported' && !r.out.phase, `${k}: no phase`);
  ok(!FERTILITY.test([r.out.today, r.out.insight, r.out.learning].filter(Boolean).join(' ')), `${k}: no ovulation or fertility wording outside the "why not" line`);
  ok(doctorChecks(S[k], T).applicable === false && /hormonal contraception/.test(r.out.doctorWhy), `${k}: cycle checks paused, reason said`);
}
ok(/withdrawal bleeds, not a natural cycle/.test(R.hormonal.out.estimate), 'hormonal, with bleeds: the estimate is labelled as a bleed pattern');
ok(R.hormonalNoBleeds.np?.reason === 'hormonal' && /^No bleeds logged\./.test(R.hormonalNoBleeds.out.today) && !R.hormonalNoBleeds.out.estimate && !R.hormonalNoBleeds.out.learning, 'hormonal, no bleeds: a kind line; no "log your first period"');
ok(!/first period|Two logged starts|Not enough data/.test(R.hormonalNoBleeds.text), R.hormonalNoBleeds.text.slice(0, 300));

for (const k of ['perimenopause', 'afterTwelveMonths', 'afterTwelveMonthsOpen']) {
  const r = R[k];
  ok(!r.cst.show.fertileWindow && !r.cst.show.lhWindow && !r.cst.show.phaseCards && !r.cst.show.ovulationConfirm, `${k}: no window, no phase card`);
  ok(noDates(r), `${k}: no period date`); ok(r.out.midlife && /STRAW\+10/.test(r.out.midlife), `${k}: the midlife card shows her own figures with its source`);
  ok(!FERTILITY.test([r.out.today, r.out.insight, r.out.midlife].join(' ')), `${k}: no ovulation or fertility wording`);
}
ok(/Cycles often change in these years/.test(R.perimenopause.out.insight) && /from 28 to 80 days/.test(R.perimenopause.out.insight), R.perimenopause.out.insight);
ok(/isn't a diagnosis/.test(R.perimenopause.out.midlife), 'perimenopause: the card says it is not a diagnosis');
for (const r of [R.afterTwelveMonths, R.afterTwelveMonthsOpen]) {
  eq(r.np.reason, 'afterTwelveMonths'); ok(/^No period logged for 13 months\./.test(r.out.today) && /bleeding from here on is worth a doctor's check/.test(r.out.today), r.out.today);
  ok(!r.out.estimate && !r.out.learning, 'after 12 months: no estimate card and no "learning your cycle" card');
  ok(!/Day 4\d\d|of your period|a while ago|log them|Learning your cycle/.test(r.text), 'after 12 months: no day count (even with a period left open), no nudge to log');
  ok(/12 months without a period is how menopause is defined/.test(r.out.midlife) && /should be checked by a doctor/.test(r.out.midlife), 'after 12 months: the existing midlife line stays');
}

/* ---------- Natural cycles ---------- */
ok(R.regular.est.status === 'estimate' && /Next period expected/.test(R.regular.out.today) && /It can come earlier or later\./.test(R.regular.out.today), R.regular.out.today);
ok(/Your last 5 cycles were all 28 days long\./.test(R.regular.out.insight), R.regular.out.insight); eq(R.regular.np, null);
{ const r = R.regularPastRange; ok(r.est.overdue, 'the fixture is past her usual range');
  ok(/past your usual range/.test(r.out.estimate) && /Periods do not always come on time\./.test(r.out.estimate), r.out.estimate.slice(0, 300));
  ok(/hasn't been logged yet/.test(r.out.checkin) && /Cycles vary for many reasons/.test(r.out.checkin), r.out.checkin); }
{ const r = R.irregular; eq(r.cst.status, 'irregular'); ok(noDates(r) && /vary/.test(r.out.today), 'irregular: no range is forced');
  ok(/Your cycles vary in length\. That is simply what your record shows, with no judgement\./.test(r.out.insight) && /from 24 to 60 days/.test(r.out.insight), r.out.insight);
  ok(r.out.doctor && /Most cycles are between 24 and 38 days/.test(r.out.doctor), 'irregular: the doctor card gives figures, not a name'); }
{ const r = R.nothingLogged; eq(r.np, null); ok(/Nothing is logged yet, and that is fine\./.test(r.out.insight) && /Two logged starts are enough to begin/.test(r.out.today)); ok(!r.out.doctor); }
{ const r = R.saidNone; eq(r.np.reason, 'saidNone'); ok(/You said you have no periods right now\./.test(r.out.today) && /You said you have no periods right now\./.test(r.out.status) && !r.out.estimate && !r.out.learning, r.out.today);
  ok(!/Your cycles vary|first period|Two logged starts/.test(r.text), 'said "no periods": no "your cycles vary", no "log your first period"'); }
{ const r = R.empty; ok(r.out.today && r.out.insight && r.out.glance, 'consent only, nothing else: every card still has words'); }
// Before she agrees, the screen draws only its consent step: the insight functions return nothing and never throw.
{ const x = M.blankState('x'); eq([cycleInsight(x, T), noPeriodState(x, T)], [null, null]); }
console.log(`cycle-modes-e2e: ${n} checks passed`);
