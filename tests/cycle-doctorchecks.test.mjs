// Flow logging and the "worth talking to a doctor" checks (js/cycle/doctorchecks.js), added 2026-11-29 from
// docs/research/cycle-audit-2026-11-29.md (gaps 2, 3, 5, 6 and the overclaim list). Synthetic data only.
// Run: node tests/cycle-doctorchecks.test.mjs
import * as M from '../js/cycle/model.js';
import { addDays } from '../js/cycle/dates.js';
import { estimateNext, OUTSIDE_NOTE, DISCLAIMER } from '../js/cycle/predict.js';
import { clinicianSummary, summaryText } from '../js/cycle/summary.js';
import { openCycleRepo, memoryStorage, memoryKeys } from '../js/cycle/store.js';
import { COMFORT_OPTIONS } from '../js/cycle/comfort.js';
import { PMDD_NOTE, CPASS_RULE } from '../js/cycle/premenstrual.js';
import { FLAG_DEFS } from '../js/cycle/flags.js';
import { WARNING_INTRO } from '../js/cycle/pregnancy.js';
import * as D from '../js/cycle/doctorchecks.js';

let fails = 0, count = 0;
const check = (n, ok, d = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const run = async (label, fn) => { try { await fn(); } catch (e) { check(`${label} ran to the end`, false, e.stack.split('\n').slice(0, 2).join(' ')); } };
const err = fn => { try { fn(); return null; } catch (e) { return e.code; } };
const T = '2026-11-20';
const fresh = () => { const s = M.blankState('u'); M.giveConsent(s, '2026-01-01T00:00:00.000Z'); return s; };
/** Periods whose gaps are `lengths` (oldest first); the last start is `lastAgo` days before T. Each lasts `periodDays`. */
function person(lengths, { lastAgo = 10, periodDays = 5, today = T } = {}) {
  const s = fresh(); let d = addDays(today, -lastAgo - lengths.reduce((a, b) => a + b, 0)); const starts = [d];
  for (const l of lengths) { d = addDays(d, l); starts.push(d); }
  for (const st of starts) { const p = M.logPeriodStart(s, st, { today }); if (periodDays && addDays(st, periodDays - 1) <= today) M.logPeriodEnd(s, p.id, addDays(st, periodDays - 1), { today }); }
  return { s, starts };
}
const ids = r => r.checks.map(c => c.id).join(',');
const all = r => JSON.stringify(r);
// No condition is ever named as a finding, and nothing claims to diagnose, treat or cure.
const NAMED = /pcos|polycystic|endometriosis|fibroid|thyroid|cancer|anaemi|anemi|menorrhagia|amenorrh|adenomyosis|infertil/i;
const CLAIMS = /\b(diagnos(e|ed|es|ing)|treats?|treated|cures?|cured)\b/i;

await run('flow logging', async () => {
  const { s, starts } = person([28, 28]);
  const day = starts.at(-1);
  M.logDay(s, day, { flow: 'heavy', flowImpact: 'yes' }, { today: T, at: '2026-11-10T09:00:00.000Z' });
  check('flow has four levels: light, medium, heavy, very heavy', Object.keys(M.FLOW).join() === 'light,medium,heavy,very_heavy' && Object.values(M.FLOW).join() === 'Light,Medium,Heavy,Very heavy');
  check('the impact question is the NICE NG88 one, answered yes or no', M.IMPACT_QUESTIONS.flowImpact === 'Does your bleeding get in the way of your day?' && Object.keys(M.IMPACT).join() === 'yes,no');
  check('a period day keeps its flow and the impact answer', s.days[day].flow === 'heavy' && s.days[day].flowImpact === 'yes');
  check('…with where it came from and when, like other day entries', s.days[day].src.flow === 'typed' && s.days[day].rec.flowImpact === '2026-11-10T09:00:00.000Z');
  check('an unknown flow level or impact answer is refused', err(() => M.logDay(s, day, { flow: 'flooding' }, { today: T })) === 'INVALID_INPUT' && err(() => M.logDay(s, day, { flowImpact: 'maybe' }, { today: T })) === 'INVALID_INPUT');
  check('flow can\'t be logged before consent', err(() => M.logDay(M.blankState('u'), day, { flow: 'light' }, { today: T })) === 'NO_CONSENT');
  check('flow is not a symptom category (pattern and forecast code never scan it)', !('flow' in M.CATEGORIES) && !('flowImpact' in M.CATEGORIES) && !('painImpact' in M.CATEGORIES));
  M.logDay(s, day, { flow: 'medium' }, { today: T, at: '2026-11-11T09:00:00.000Z' });
  check('a correction replaces the value and keeps the history', s.days[day].flow === 'medium' && s.days[day].hist.flow.length === 2);
  check('a view "as known then" shows the earlier value', M.stateAsOf(s, T, { knownAt: '2026-11-10T12:00:00.000Z' }).days[day]?.flow === 'heavy');
  M.logDay(s, day, { flow: null, flowImpact: null }, { today: T });
  check('clearing it removes the entry and its history', !s.days[day]);
  check('the pain question needs the Pain category on', err(() => M.logDay(s, day, { painImpact: 'yes' }, { today: T })) === 'CATEGORY_OFF');
  M.setCategory(s, 'pain', true);
  M.logDay(s, day, { pain: 'severe', painImpact: 'yes' }, { today: T });
  check('with Pain on, "Did pain stop you doing your usual things?" is saved', s.days[day].painImpact === 'yes' && /usual things/.test(M.IMPACT_QUESTIONS.painImpact));
  M.setCategory(s, 'pain', false, { purge: true });
  check('turning Pain off and deleting its logs deletes that answer too', !s.days[day]);

  // Stored in the encrypted repository like other day data: nothing readable at rest.
  const storage = memoryStorage(), repo = await openCycleRepo({ storage, keys: memoryKeys(), userId: 'u1' });
  await repo.update(st => { M.giveConsent(st); M.logPeriodStart(st, '2026-11-01', { today: T }); M.logDay(st, '2026-11-01', { flow: 'very_heavy', flowImpact: 'yes' }, { today: T }); });
  const raw = [...storage.raw.values()].join(' ');
  check('at rest the flow entry is encrypted (no readable value in storage)', !/very_heavy|flowImpact|2026-11-01/.test(raw) && /AES-GCM-256/.test(raw));
  check('…and reads back from the repository', repo.read().days['2026-11-01'].flow === 'very_heavy');
  check('…and is in her export', repo.exportData().data.days['2026-11-01'].flowImpact === 'yes');
});

await run('no card for ordinary logs', () => {
  const { s, starts } = person([28, 29, 27, 28, 30]);
  for (const st of starts) M.logDay(s, st, { flow: 'medium', flowImpact: 'no' }, { today: T });
  const r = D.doctorChecks(s, T);
  check('regular cycles, medium flow, nothing in the way: no checks', r.applicable && r.checks.length === 0, ids(r));
  check('…so the screen shows no card', D.doctorCard(s, T) === null);
  check('a new user with nothing logged gets nothing', D.doctorChecks(fresh(), T).checks.length === 0 && D.doctorCard(fresh(), T) === null);
  check('before consent: nothing', D.doctorChecks(M.blankState('u'), T).applicable === false);
  // Heavy flow that does NOT get in the way, or one cycle only, is not enough.
  const one = person([28, 28, 28]); M.logDay(one.s, one.starts.at(-1), { flow: 'heavy', flowImpact: 'yes' }, { today: T });
  check('heavy flow in the way in one cycle only: no check yet', D.doctorChecks(one.s, T).checks.length === 0);
  const notInWay = person([28, 28, 28]); for (const st of notInWay.starts) M.logDay(notInWay.s, st, { flow: 'heavy', flowImpact: 'no' }, { today: T });
  check('heavy flow that she says is not in the way: no check (it is her judgement)', D.doctorChecks(notInWay.s, T).checks.length === 0);
  const blank = person([28, 28, 28]); for (const st of blank.starts) M.logDay(blank.s, st, { flow: 'heavy' }, { today: T });
  check('heavy flow with the question unanswered: unknown is not "yes"', D.doctorChecks(blank.s, T).checks.length === 0);
});

await run('heavy flow that disrupts her day', () => {
  const { s, starts } = person([28, 28, 28]);
  M.logDay(s, starts.at(-1), { flow: 'heavy', flowImpact: 'yes' }, { today: T });
  M.logDay(s, addDays(starts.at(-1), 1), { flow: 'very_heavy', flowImpact: 'yes' }, { today: T });
  M.logDay(s, starts.at(-2), { flow: 'very_heavy', flowImpact: 'yes' }, { today: T });
  const r = D.doctorChecks(s, T), c = r.checks.find(x => x.id === 'heavyFlow');
  check('on two cycles: the check appears', ids(r) === 'heavyFlow', ids(r));
  check('…titled "This is worth talking to a doctor about"', c?.title === 'This is worth talking to a doctor about');
  check('…with the numbers seen: 2 cycles, 3 days', /In 2 cycles/.test(c?.seen) && /3 days in total/.test(c?.seen) && /got in the way of your day/.test(c?.seen), c?.seen);
  check('…sourced to NICE NG88', c?.source === 'ng88' && D.SOURCES.some(x => x.key === 'ng88' && /nice\.org\.uk\/guidance\/ng88/.test(x.url)));
  check('…never a condition name, and no diagnose/treat/cure claim', !NAMED.test(all(r.checks)) && !CLAIMS.test(all(r.checks)) && /not a diagnosis/.test(r.note));
  check('…marked as awaiting clinician review', r.reviewStatus === 'awaiting_clinician_review');
  const old = person([28, 28, 28], { lastAgo: 200 });
  M.logDay(old.s, old.starts.at(-1), { flow: 'heavy', flowImpact: 'yes' }, { today: T }); M.logDay(old.s, old.starts.at(-2), { flow: 'heavy', flowImpact: 'yes' }, { today: T });
  check('logs older than about 6 months are not counted', !D.doctorChecks(old.s, T).checks.some(x => x.id === 'heavyFlow'));
});

await run('cycle length and variation (FIGO 2018)', () => {
  check('thresholds: 24–38 days, variation over 9 days, 90 days, periods over 8 days, twice or more', D.THRESHOLDS.CYCLE_MIN_DAYS === 24 && D.THRESHOLDS.CYCLE_MAX_DAYS === 38 && D.THRESHOLDS.VARIATION_DAYS === 9 && D.THRESHOLDS.NO_PERIOD_DAYS === 90 && D.THRESHOLDS.PERIOD_MAX_DAYS === 8 && D.THRESHOLDS.MIN_TIMES === 2);
  const short = D.doctorChecks(person([21, 22, 28, 23]).s, T), c = short.checks.find(x => x.id === 'cycleLength');
  check('three cycles under 24 days: flagged with the lengths', !!c && /3 shorter than 24 days \(21, 22 and 23\)/.test(c.seen) && /last 4 cycles/.test(c.seen), c?.seen);
  const long = D.doctorChecks(person([40, 41, 39]).s, T).checks.find(x => x.id === 'cycleLength');
  check('cycles over 38 days: flagged with the lengths', !!long && /3 longer than 38 days \(40, 41 and 39\)/.test(long.seen), long?.seen);
  check('one cycle outside the limits is not enough', !D.doctorChecks(person([28, 40, 28]).s, T).checks.some(x => x.id === 'cycleLength'));
  check('24 and 38 themselves are inside the limits', D.doctorChecks(person([24, 30, 30], { lastAgo: 5 }).s, T).checks.length === 0 && !D.doctorChecks(person([38, 38, 38], { lastAgo: 5 }).s, T).checks.some(x => x.id === 'cycleLength'));
  const v = D.doctorChecks(person([25, 36, 30]).s, T).checks.find(x => x.id === 'variation');
  check('shortest to longest more than 9 days apart: flagged with the figures', !!v && /between 25 and 36 days/.test(v.seen) && /difference of 11 days/.test(v.seen), v?.seen);
  check('exactly 9 days apart is not flagged', !D.doctorChecks(person([26, 35, 30]).s, T).checks.some(x => x.id === 'variation'));
  check('variation needs at least 3 cycles', !D.doctorChecks(person([25, 37]).s, T).checks.some(x => x.id === 'variation'));
  // A gap she marked as a missed log is not a cycle and is not counted.
  const m = person([28, 56, 28, 60]); for (const p of m.s.periods) if ([m.starts[2], m.starts[4]].includes(p.start)) M.editPeriod(m.s, p.id, { missedBefore: true }, { today: T });
  check('gaps marked "missed a log" are left out', D.doctorChecks(m.s, T).checks.length === 0, ids(D.doctorChecks(m.s, T)));
});

await run('no period for 90 days', () => {
  const late = person([28, 28, 28], { lastAgo: 95 }), r = D.doctorChecks(late.s, T), c = r.checks.find(x => x.id === 'noPeriod');
  check('95 days since her last logged start: flagged with the number', !!c && /No period has been logged for 95 days/.test(c.seen) && /log it/.test(c.seen), c?.seen);
  check('89 days: not yet', !D.doctorChecks(person([28, 28, 28], { lastAgo: 89 }).s, T).checks.some(x => x.id === 'noPeriod'));
  for (const [k, label] of [['hormonalContraception', 'hormonal contraception'], ['postpartum', 'postpartum or breastfeeding'], ['pregnant', 'pregnant']]) {
    const p = person([28, 28, 28], { lastAgo: 95 }); M.setSituation(p.s, k, true);
    const x = D.doctorChecks(p.s, T);
    check(`${label}: every check is paused, with the reason`, x.applicable === false && x.checks.length === 0 && /paused/.test(x.why || ''), x.why);
  }
  const pm = person([28, 28, 28], { lastAgo: 95 }); M.setSituation(pm.s, 'perimenopause', true);
  check('perimenopause or menopause: the cycle-timing checks are off', D.doctorChecks(pm.s, T).applicable && D.doctorChecks(pm.s, T).checks.length === 0);
  const preg = person([28, 28, 28], { lastAgo: 95 }); preg.s.pregnancy = { dueDate: addDays(T, 100) };
  check('pregnancy mode on: paused', D.doctorChecks(preg.s, T).applicable === false);
  const after = person([28, 28, 28], { lastAgo: 300 }); after.s.pregnancies = [{ dueDate: addDays(T, -100), endDate: addDays(T, -100), outcome: 'birth' }];
  check('after a pregnancy with no period logged since: not counted from before the pregnancy', D.doctorChecks(after.s, T).checks.length === 0, ids(D.doctorChecks(after.s, T)));
});

await run('long periods, spotting and pain', () => {
  const lp = person([28, 28, 28], { periodDays: 9 }), c = D.doctorChecks(lp.s, T).checks.find(x => x.id === 'longPeriods');
  check('periods longer than 8 days, more than once: flagged with the lengths', !!c && /lasted longer than 8 days \(9, 9(, 9)* and 9 days\)/.test(c.seen), c?.seen);
  check('8-day periods are not flagged', D.doctorChecks(person([28, 28, 28], { periodDays: 8 }).s, T).checks.length === 0);
  check('a period with no end logged is never counted (no end is invented)', D.doctorChecks(person([28, 28, 28], { periodDays: 0, lastAgo: 30 }).s, T).checks.length === 0);
  const sp = person([28, 28, 28]);
  M.logDay(sp.s, addDays(sp.starts[1], 14), { bleeding: 'spotting' }, { today: T }); M.logDay(sp.s, addDays(sp.starts[2], 15), { bleeding: 'spotting' }, { today: T }); M.logDay(sp.s, addDays(sp.starts[2], 16), { bleeding: 'spotting' }, { today: T });
  const s2 = D.doctorChecks(sp.s, T).checks.find(x => x.id === 'spotting');
  check('spotting between periods in 2 cycles: flagged with cycles and days', !!s2 && /in 2 cycles/.test(s2.seen) && /3 days in total/.test(s2.seen), s2?.seen);
  const sp1 = person([28, 28, 28]); for (const k of [12, 13, 14]) M.logDay(sp1.s, addDays(sp1.starts[2], k), { bleeding: 'spotting' }, { today: T });
  check('spotting in one cycle only: not flagged', D.doctorChecks(sp1.s, T).checks.length === 0);
  const pn = person([28, 28, 28]); M.setCategory(pn.s, 'pain', true);
  M.logDay(pn.s, pn.starts[2], { pain: 'severe', painImpact: 'yes' }, { today: T }); M.logDay(pn.s, pn.starts[3], { pain: 'moderate', painImpact: 'yes' }, { today: T });
  const p2 = D.doctorChecks(pn.s, T).checks.find(x => x.id === 'painImpact');
  check('pain that stopped her usual things in 2 cycles: flagged (impact, NICE NG73)', !!p2 && /In 2 cycles/.test(p2.seen) && /stopped you doing your usual things/.test(p2.seen) && p2.source === 'ng73', p2?.seen);
  const sev = person([28, 28, 28]); M.setCategory(sev.s, 'pain', true); for (const st of sev.starts) M.logDay(sev.s, st, { pain: 'severe', painImpact: 'no' }, { today: T });
  check('severe pain that did not stop her: not flagged (impact, not severity)', D.doctorChecks(sev.s, T).checks.length === 0);
  // Everything at once, to check the wording rules over every check.
  const allp = person([21, 40, 22, 45], { periodDays: 9, lastAgo: 20 }); M.setCategory(allp.s, 'pain', true);
  for (const st of allp.starts.slice(-3)) { M.logDay(allp.s, st, { flow: 'very_heavy', flowImpact: 'yes', pain: 'severe', painImpact: 'yes' }, { today: T }); M.logDay(allp.s, addDays(st, 15), { bleeding: 'spotting' }, { today: T }); }
  const r = D.doctorChecks(allp.s, T);
  check('all the checks can show together', ids(r) === 'cycleLength,variation,longPeriods,spotting,heavyFlow,painImpact', ids(r));
  check('every check: the same plain title, numbers in what was seen', r.checks.every(x => x.title === D.TITLE && /\d/.test(x.seen)));
  check('no condition name and no diagnose/treat/cure claim anywhere in the result', !NAMED.test(all(r)) && !CLAIMS.test(all({ ...r, note: '' })) && /not a diagnosis/.test(r.note));
  check('every check has a published source with a link', r.checks.every(x => D.SOURCES.some(src => src.key === x.source && /^https:\/\//.test(src.url))));
  check('the urgent line is there for soaking a pad every hour, feeling faint, or severe pain', /every hour/.test(r.urgent) && /faint/.test(r.urgent));
  const before = JSON.stringify(allp.s); D.doctorChecks(allp.s, T); D.doctorCard(allp.s, T);
  check('reading the checks never changes her data', JSON.stringify(allp.s) === before);
});

await run('hide for now', () => {
  const { s, starts } = person([28, 28, 28]);
  M.logDay(s, starts.at(-1), { flow: 'heavy', flowImpact: 'yes' }, { today: T }); M.logDay(s, starts.at(-2), { flow: 'heavy', flowImpact: 'yes' }, { today: T });
  check('the card shows', D.doctorCard(s, T)?.checks.length === 1);
  D.hideDoctorChecks(s, T);
  check('"Hide for now" hides the card', D.doctorCard(s, T) === null && D.doctorCard(s, addDays(T, 29)) === null);
  check('…the checks themselves (and so the doctor summary) are unchanged', D.doctorChecks(s, T).checks.length === 1);
  check('…and it comes back after 30 days if still true', D.doctorCard(s, addDays(T, 30))?.checks.length === 1);
  M.logDay(s, addDays(starts.at(-1), 6), { bleeding: 'spotting' }, { today: T }); M.logDay(s, addDays(starts.at(-2), 14), { bleeding: 'spotting' }, { today: T });
  check('…or at once when something new appears', ids(D.doctorCard(s, T) || { checks: [] }) === 'spotting,heavyFlow');
});

await run('overdue: a next step', () => {
  const od = person([28, 28, 28], { lastAgo: 40 }), est = estimateNext(od.s, T), n = D.overdueNextStep(od.s, T, est);
  check('later than her range: a home pregnancy test is suggested if pregnancy is possible', est.overdue === true && n?.level === 'test' && /If there's a chance you could be pregnant, a home pregnancy test can tell you/.test(n.text), n?.text);
  check('…and a doctor if it reaches 3 months, with the date', /3 months after your last one/.test(n.text) && /talk to a doctor/.test(n.text) && /by \d+ [A-Z][a-z]{2} \(/.test(n.text), n?.text);
  check('…it never says or suggests that she is pregnant', !/you (are|may be|might be|could be) pregnant|(likely|possibly|probably) pregnant/i.test(n.text.replace('whether you are pregnant', '').replace('chance you could be pregnant', '')) && /can't tell whether you are pregnant/.test(n.text));
  const onTime = person([28, 28, 28], { lastAgo: 10 });
  check('not overdue: nothing', D.overdueNextStep(onTime.s, T, estimateNext(onTime.s, T)) === null);
  const m3 = person([28, 28, 28], { lastAgo: 92 }), n3 = D.overdueNextStep(m3.s, T, estimateNext(m3.s, T));
  check('at 3 months: see a doctor, with the number of days', n3?.level === 'doctor' && /92 days/.test(n3.text) && /worth talking to a doctor about/.test(n3.text) && /home pregnancy test/.test(n3.text), n3?.text);
  const pr = person([28, 28, 28], { lastAgo: 40 }); M.setSituation(pr.s, 'pregnant', true);
  check('already marked pregnant: nothing', D.overdueNextStep(pr.s, T, estimateNext(pr.s, T)) === null);
  const pp = person([28, 28, 28], { lastAgo: 40 }); M.setSituation(pp.s, 'postpartum', true);
  check('recently gave birth or breastfeeding: nothing', D.overdueNextStep(pp.s, T, estimateNext(pp.s, T)) === null);
  const hc = person([28, 28, 28], { lastAgo: 95 }); M.setSituation(hc.s, 'hormonalContraception', true);
  check('hormonal contraception at 95 days: no "see a doctor" line (long gaps can be expected)', D.overdueNextStep(hc.s, T, estimateNext(hc.s, T)) === null);
  check('no next step before consent or without a logged period', D.overdueNextStep(fresh(), T, estimateNext(fresh(), T)) === null);
  check('the estimate itself is unchanged by this (same algorithm version, calibrated range)', est.algorithm === 'dates-only-2.0.0' && est.calibrated === true);
});

await run('doctor summary', () => {
  const { s, starts } = person([28, 28, 28]); M.setCategory(s, 'pain', true);
  M.logDay(s, starts.at(-1), { flow: 'heavy', flowImpact: 'yes', pain: 'severe', painImpact: 'yes' }, { today: T });
  M.logDay(s, addDays(starts.at(-1), 1), { flow: 'light', flowImpact: 'no' }, { today: T });
  M.logDay(s, starts.at(-2), { flow: 'very_heavy', flowImpact: 'yes' }, { today: T });
  const sum = clinicianSummary(s, { today: T, months: 12 }), txt = summaryText(sum);
  check('the summary counts flow by level', sum.flow.daysLogged === 3 && sum.flow.counts.map(c => `${c.value}:${c.days}`).join() === 'light:1,heavy:1,very_heavy:1', all(sum.flow));
  check('…and the answers to the impact question', sum.flow.inTheWay.yes === 2 && sum.flow.inTheWay.no === 1 && sum.painImpact.yes === 1);
  check('the text lists flow and the question as asked', /Flow: logged on 3 days: light 1, heavy 1, very heavy 1\./.test(txt) && /"Does your bleeding get in the way of your day\?" Yes on 2 days, no on 1 day\./.test(txt), txt);
  check('…and the pain question', /"Did pain stop you doing your usual things\?" Yes on 1 day, no on 0 days\./.test(txt));
  check('the summary includes the checks, with the figures', sum.doctorChecks.checks.map(c => c.id).join() === 'heavyFlow' && /Points worth raising/.test(txt) && /In 2 cycles in the last 6 months, you logged heavy or very heavy bleeding/.test(txt), txt);
  check('…still no diagnosis, condition name, estimate or prediction', /not a diagnosis/.test(txt) && !NAMED.test(txt) && !('estimate' in sum) && !/next period|fertile/i.test(txt));
  const plain = person([28, 28, 28]), ptxt = summaryText(clinicianSummary(plain.s, { today: T, months: 12 }));
  check('nothing met: the summary says so, without reassurance it cannot give', /None of the checks were met in these logs\. That does not rule anything out\./.test(ptxt) && /Flow: not logged in this time\./.test(ptxt));
  check('pain question is absent when the Pain category is off', clinicianSummary(plain.s, { today: T, months: 12 }).painImpact === null && !/usual things/.test(ptxt));
  M.setSituation(plain.s, 'hormonalContraception', true);
  check('paused checks say why in the summary', /Not checked\. These checks are paused while you use hormonal contraception/.test(summaryText(clinicianSummary(plain.s, { today: T, months: 12 }))));
});

await run('wording fixes from the audit\'s overclaim list', () => {
  check('"about 8 in 10" is always said with who it was measured on', /fairly regular cycles/.test(OUTSIDE_NOTE) && /8 in 10/.test(OUTSIDE_NOTE) && /fairly regular cycles/.test(DISCLAIMER) && /not known for very variable cycles/.test(DISCLAIMER));
  const e = estimateNext(person([28, 29, 27]).s, T);
  check('…including in the estimate\'s own detail text', /fairly regular cycles/.test(e.detail) && /8 in 10/.test(e.detail), e.detail);
  check('the premenstrual rule is described as adapted from C-PASS, not as the C-PASS rule', /adapted from the C-PASS rule/.test(FLAG_DEFS.premenstrualPatterns.desc) && !/published C-PASS method/.test(FLAG_DEFS.premenstrualPatterns.desc) && /Adapted from C-PASS/.test(CPASS_RULE.note));
  check('no "treatments help" claim in the PMDD note; it still points to a doctor', !/treatments? helps?/i.test(PMDD_NOTE) && /doctor/.test(PMDD_NOTE) && /harming yourself/.test(PMDD_NOTE));
  const w = COMFORT_OPTIONS.warmDrink;
  check('the warm drink no longer suggests ginger tea or cites ginger trials as support', !/ginger/i.test(w.text) && /have not tested warm drinks/.test(w.text) && /Comfort only/.test(w.evidence[0].label) && /not drinks or tea/.test(w.evidence[0].label));
  check('emergency numbers: 998 in the UAE and 1122 in Pakistan', /998/.test(WARNING_INTRO) && /UAE/.test(WARNING_INTRO) && /1122/.test(WARNING_INTRO) && /Pakistan/.test(WARNING_INTRO), WARNING_INTRO);
});

console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`);
process.exit(fails ? 1 : 0);
