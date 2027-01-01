// Journey 02 (docs/founder/2026-12-23/acceptance-journeys.md): a beginner gives a quick readiness answer, corrects it
// once, and every tab reads the one corrected check-in. One synthetic person, the real modules, no browser.
//
// The check-in sheet itself is screen code inside js/app.js (#morningCheck / #rdSave), which needs a page. Its save
// step is four statements around js/checkin-entry.js buildCheckin; they are written out in save() below and the first
// block of checks reads js/app.js to prove those statements are still there, so this file fails if the screen stops
// saving this way. Everything after the save is the pure function each tab already calls:
//   Home card            js/load.js recommendToday, readiness
//   Home decision        js/decision.js decide, remember (facts.checkin as js/app.js decisionFacts builds it)
//   Day brain (Home)     js/brain-today.js decideToday (signals from js/brain-signals.js)
//   Home ring            js/homecard.js homeSummary
//   Recovery (weekly)    js/lg-model.js lgModel → js/lg-core.js recoveryHealth; js/scores.js recoveryScore
//   Mind                 js/mind.js poorDays
//   Day evidence, wins   js/evidence.js dayEvidence
//   Coach view           js/coachperf.js perfSummary; js/signals.js wellbeing
//   Body Review (twin)   js/daily-inputs.js sleepRecent on the two fields js/twin/twin-ui.js hands it
// Nutrition: js/food.js suppContext is not exported and needs the page; see the note printed at the end.
// Synthetic data only. Run: NODE_PATH=… TZ=Asia/Dubai node tests/journey-02-checkin-correct.test.mjs (and Asia/Karachi).
import fs from 'node:fs';
import { buildCheckin, answeredFrom, heldUntilAccepted, acceptedToday, KEYS } from '../js/checkin-entry.js';
import * as LOAD from '../js/load.js';
import * as D from '../js/decision.js';
import * as BT from '../js/brain-today.js';
import * as HC from '../js/homecard.js';
import { lgModel } from '../js/lg-model.js';
import { recoveryScore } from '../js/scores.js';
import { poorDays } from '../js/mind.js';
import { dayEvidence } from '../js/evidence.js';
import { perfSummary } from '../js/coachperf.js';
import { wellbeing } from '../js/signals.js';
import { sleepRecent } from '../js/daily-inputs.js';
import { isEstimate, feelEntry } from '../js/readyone.js';
import * as personal from '../js/personal.js';
import { activityGate } from '../js/activity-gate.js';

let pass = 0, fail = 0, gaps = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; if (!c && /^GAP:/.test(n)) gaps++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got).slice(0, 500)}`}`); };
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone, DAYMS = 864e5, MIN = 60e3;
const T0 = new Date(2026, 11, 23, 8, 0).getTime(), DAY = LOAD.dayKey(T0);   // 8:00 on her own clock, either zone
const dayKey = LOAD.dayKey, todays = S => S.readiness.filter(x => dayKey(x.at) === DAY), todayCheck = S => todays(S)[0] || null;

/* ---------- The screen's save step, as written in js/app.js ---------- */
const APP = read('js/app.js');
ok('00a the screen keeps one check-in a day: it removes today\'s entry before adding the new one', APP.includes('S.readiness = S.readiness.filter(x => dayKey(x.at) !== dayKey(entry.at)); S.readiness.push(entry); if (S.checkin?.day === todayKey()) delete S.checkin; dropEasierUnlessWorse(')); // 31 Dec 2026: the easier day she chose now stays when the new answers are worse (tests/ill-and-easier.test.mjs); one check-in a day is unchanged
ok('00b the screen saves nothing when buildCheckin returns no entry', APP.includes('if (!built.entry) { toast(built.message); return; }'));
ok('00d an unmoved slider is drawn as unanswered ("–"), not as a number', APP.includes("`<label class=\"field slider\">${label} <span class=\"val\" id=\"${id}v\">${has ? saved : '–'}</span>") && APP.includes("${has ? '' : 'data-unanswered aria-valuetext=\"not answered yet\"'}"));
ok('00e the easier session is set and undone only by her own taps', APP.includes("if (e1) e1.onclick = () => { S.readyOffer = { day: todayKey(), at: Date.now(), via: 'home' };") && APP.includes('if (e2) e2.onclick = () => { delete S.readyOffer;'));
ok('00f Home\'s decision reads today\'s one check-in', APP.includes('checkin: tc ? { at: tc.at, level: tc.level || null } : null'));

/** #rdSave. sliders: where each slider stands; moved: the ones she touched in this sheet. */
function save(S, sliders, moved, { sleepH = null, now }) {
  const prevSame = todayCheck(S), answered = { ...answeredFrom(prevSame || {}), ...Object.fromEntries(moved.map(k => [k, true])) };
  const built = buildCheckin({ values: sliders, answered, sleepH, now, extra: prevSame?.feel ? { feel: prevSame.feel } : {} });
  if (!built.entry) return { saved: false, built };
  if (!built.full && prevSame?.detailed) return { saved: false, kept: true, built };
  S.readiness = S.readiness.filter(x => dayKey(x.at) !== dayKey(built.entry.at)); S.readiness.push(built.entry);
  if (S.checkin?.day === DAY) delete S.checkin; delete S.readyOffer;
  return { saved: true, built };
}
// The sheet opens with each slider at 4 unless today already has an answer for it (js/app.js scale7c).
const sheet = (S, set = {}) => ({ ...Object.fromEntries(KEYS.map(k => [k, 4])), ...Object.fromEntries(KEYS.filter(k => Number.isInteger(todayCheck(S)?.[k])).map(k => [k, todayCheck(S)[k]])), ...set });

/* ---------- What each tab reads ---------- */
const MORNING = { go: null, adjust: { sleep: 'bad', sore: 'some', energy: 'ok' }, recover: { sleep: 'bad', sore: 'very', energy: 'low' } }; // js/app.js
function tabs(S, now) {
  const c = todayCheck(S), hist = S.readiness.filter(x => x !== c);
  const rec = LOAD.recommendToday({ check: c, history: hist, sessions: [], now });
  const fromCheck = c && MORNING[rec.level] ? personal.readiness(MORNING[rec.level]) : null;                 // js/app.js readyFromCheck
  const held = heldUntilAccepted({ explicit: S.checkin?.day === DAY ? S.checkin.r : null, fromCheck, accepted: acceptedToday(S, DAY) });
  const gate = activityGate(S, { now });
  const facts = { now, day: DAY, member: 'acct-j02', planRev: '1', gate, brain: null, session: { id: `${DAY}:plan:0`, planned: true, minutes: 45, fullMinutes: 45, exercises: 6, started: false, done: false },
    step: { act: 'start', label: 'Start today\'s workout', why: 'Next in your plan.', go: 'train' }, checkin: c ? { at: c.at, level: c.level || null } : null };
  const decision = D.decide(S, facts); D.remember(S, decision);
  const brain = BT.decideToday(S, { now });
  const lg = lgModel(S, { now, tz }).rec;
  const twin = sleepRecent({ health: { data: { nights: S.health?.data?.nights || {} } }, readiness: S.readiness || [] }, { now, days: 7 }).rows.find(r => r.day === DAY) || null;
  const perf = perfSummary(S, now);
  return {
    c, rec, held, decision, brain, lg, twin,
    home: { level: rec.level, title: rec.title, incomplete: rec.incomplete, score: c ? LOAD.readiness(c, hist).score : null },
    ring: HC.homeSummary({ S, now }).ring,
    score: recoveryScore(S, now), mind: poorDays(S, now), ev: dayEvidence(S, DAY, { now, tz }),
    coach: perf?.days?.find(d => d.d === DAY) || null, well: wellbeing(S, now),
  };
}
const planOf = S => JSON.stringify([S.plan, S.program, S.timeCap, S.todaySwap, S.planChange, S.opps?.ex, S.checkin, S.readyOffer, S.loads, S.sessions]);

// A beginner: a three-day plan, two full check-ins earlier this week (both good days), none today.
const full = (at, a) => ({ at, sleepH: null, sleepQ: a[0], fatigue: a[1], stress: a[2], soreness: a[3], detailed: true });
const S = { profile: { tz, sex: 'female', age: 29, exSafety: { answeredAt: T0 - 7 * DAYMS } }, plan: { days: [1, 3, 5], minutes: 45 }, sessions: [], loads: [],
  readiness: [full(T0 - 2 * DAYMS, [2, 2, 2, 2]), full(T0 - DAYMS, [3, 3, 2, 2])] };
const PLAN0 = planOf(S);

/* ================= Given: no check-in today ================= */
let now = T0 + MIN, v = tabs(S, now);
ok('01 no check-in today: Home still asks, nothing is scored, the week has 2 full check-ins', todays(S).length === 0 && /How do you feel today/.test(v.ring.start || '') && v.home.score === null && v.lg.coverage.have === 2 && v.score.fullDays === 2 && v.ev.recovery.checkIn === false, { ring: v.ring.start, lg: v.lg.coverage, score: v.score.fullDays });
ok('02 the decision says the check-in is not known yet', v.decision.revision === 1 && v.decision.limits.some(l => /check-in/i.test(l)), v.decision.limits);

/* ================= Refusal: Save with nothing moved; out-of-range values ================= */
{
  const before = JSON.stringify(S);
  const r = save(S, sheet(S), [], { now });
  ok('03 Save with nothing moved saves nothing and says so', r.saved === false && r.built.entry === null && /Nothing to save yet/.test(r.built.message) && JSON.stringify(S.readiness) === JSON.stringify(JSON.parse(before).readiness), r.built);
  const bad = [0, 8, -1, 3.5, NaN, Infinity, '9', null, undefined].map(x => buildCheckin({ values: { sleepQ: 4, fatigue: 4, stress: x, soreness: 4 }, answered: { stress: true }, now }));
  ok('04 an out-of-range or non-whole answer is never saved', bad.every(b => b.entry === null), bad.map(b => b.entry));
  const mixed = buildCheckin({ values: { sleepQ: 9, fatigue: 2, stress: 0, soreness: 4 }, answered: { sleepQ: true, fatigue: true, stress: true }, now });
  ok('05 beside a valid answer, the invalid ones are left out, not clamped', same(Object.keys(mixed.entry).filter(k => KEYS.includes(k)), ['fatigue']) && mixed.entry.fatigue === 2 && mixed.entry.partial === true, mixed.entry);
  const hours = [0, -2, 25, NaN, '7'].map(h => buildCheckin({ values: {}, answered: {}, sleepH: h, now }).entry);
  ok('06 impossible hours of sleep are not saved either', hours.every(e => e === null), hours);
  ok('07 none of this wrote anything', JSON.stringify(S.readiness) === JSON.stringify(JSON.parse(before).readiness) && todays(S).length === 0);
}

/* ================= When: she moves one slider (stress, 6) and saves ================= */
now = T0 + 2 * MIN;
const r1 = save(S, sheet(S, { stress: 6 }), ['stress'], { now });
const part = todayCheck(S); now += MIN; v = tabs(S, now);
ok('08 one check-in exists for today, holding only the answer she gave', r1.saved && todays(S).length === 1 && same(Object.keys(part).sort(), ['at', 'partial', 'sleepH', 'stress']) && part.stress === 6 && part.sleepH === null, part);
ok('09 the untouched sliders were not saved as 3, 4 or any number', ['sleepQ', 'fatigue', 'soreness'].every(k => !(k in part)) && !Object.values(part).includes(3) && !Object.values(part).includes(4), part);
ok('10 the message names what was not answered', /Saved 1 of 4 answers/.test(r1.built.message) && /sleep quality, tiredness, muscle soreness/.test(r1.built.message), r1.built.message);
ok('11 a part answer gives no score on Home, and no verdict', v.home.score === null && v.home.incomplete === true && v.home.title === 'Check-in part answered' && v.rec.reasons.some(x => /Answer all four questions/.test(x)), v.home);
ok('12 a part answer does not count towards the weekly Recovery number', v.lg.status === 'partial' && v.lg.coverage.have === 2 && v.score.score === null && v.score.fullDays === 2, { lg: v.lg.coverage, score: v.score });
ok('13 a part answer is not sent to the coach as a scored day', v.coach === null, v.coach);
ok('14 her one answer is read as given, not padded: the day brain sees stress 6 and no other check-in item', v.brain.signals.stress?.value === 6 && ['sleepQ', 'fatigue', 'soreness', 'wellness'].every(k => !(k in v.brain.signals)), Object.keys(v.brain.signals));
ok('15 Mind reads the same answer (one harder day)', v.mind === 1 && v.well.stressed === 1 && v.well.days === 3, { mind: v.mind, well: v.well });
ok('16 no heart-rate or HRV signal was made up (she has no device)', !Object.keys(v.brain.signals).some(k => /hrv|rhr|heart|temp/i.test(k)) && v.rec.reasons.every(x => !/heart rate|HRV/i.test(x)), Object.keys(v.brain.signals));
ok('17 nothing about her workout changed; any easier session is an offer card', planOf(S) === PLAN0 && !v.brain.changes.some(c => ['intensity', 'volume', 'session'].includes(c.setting)) && v.held.apply === null, { changes: v.brain.changes, fired: v.brain.fired?.map(f => f.id || f) });
const REV_PART = v.decision.revision;
ok('18 Home\'s decision took the check-in as a new input, once: looking again gives the same revision', REV_PART === 2 && tabs(S, now).decision.revision === 2, REV_PART);

/* ================= She opens it again and corrects it: stress 3, and answers the other three ================= */
now = T0 + 10 * MIN;
const reopened = sheet(S);
ok('19 reopened, the sheet shows her saved stress and treats only that one as answered', reopened.stress === 6 && same(answeredFrom(todayCheck(S)), { sleepQ: false, fatigue: false, stress: true, soreness: false }), answeredFrom(todayCheck(S)));
const r2 = save(S, { ...reopened, sleepQ: 3, fatigue: 6, stress: 3, soreness: 6 }, ['sleepQ', 'fatigue', 'stress', 'soreness'], { sleepH: 7, now });
const fixed = todayCheck(S); now += MIN; v = tabs(S, now);
ok('20 still exactly one check-in for today: the edit replaced the part answer', r2.saved && r2.built.full && todays(S).length === 1 && S.readiness.length === 3 && fixed.at !== part.at && !S.readiness.includes(part), S.readiness);
ok('21 it holds the corrected answers and is marked full, not partial', same([fixed.sleepQ, fixed.fatigue, fixed.stress, fixed.soreness, fixed.sleepH], [3, 6, 3, 6, 7]) && fixed.detailed === true && !('partial' in fixed) && !isEstimate(fixed), fixed);
ok('22 the earlier days\' check-ins were not touched', same(S.readiness.filter(x => dayKey(x.at) !== DAY).map(x => [x.sleepQ, x.fatigue, x.stress, x.soreness]), [[2, 2, 2, 2], [3, 3, 2, 2]]));

// One update on all tabs: every reader shows the corrected check-in, and none still shows the first answer.
const HOOPER = 3 + 6 + 3 + 6, SCORE = Math.round(100 - ((HOOPER - 4) / 24) * 100);           // no 7-day baseline yet: the absolute scale
const WEEK = Math.round((100 * (28 * 3 - (8 + 10 + HOOPER))) / (24 * 3));                    // js/lg-core.js recoveryHealth
ok('23 Home card: a score from her four answers, and a lighter day as advice', v.home.score === SCORE && v.home.incomplete === false && v.home.level === 'adjust' && /lighter/.test(v.home.title), v.home);
ok('24 Coach view: the same day, the same four answers, the same score as Home', !!v.coach && same([v.coach.sq, v.coach.fa, v.coach.st, v.coach.so, v.coach.sh, v.coach.r], [3, 6, 3, 6, 7, SCORE]), v.coach);
ok('25 Day brain: stress 3 (not 6), tiredness 6, soreness 6, sleep quality 3', same(['sleepQ', 'fatigue', 'stress', 'soreness'].map(k => v.brain.signals[k]?.value), [3, 6, 3, 6]) && v.brain.signals.stress.source === 'your check-in', ['sleepQ', 'fatigue', 'stress', 'soreness'].map(k => v.brain.signals[k]?.value));
ok('26 Recovery: today now counts once, 3 full check-ins, one weekly number', v.lg.status === 'ready' && v.lg.coverage.have === 3 && v.lg.value === WEEK && v.lg.sources.filter(s => s.wake === DAY).length === 1 && v.lg.sources.find(s => s.wake === DAY).at === fixed.at, { lg: v.lg.value, cov: v.lg.coverage, src: v.lg.sources });
ok('27 Scores (Home tile): the same weekly number and the same count', v.score.score === WEEK && v.score.fullDays === 3, v.score);
ok('28 Mind: the corrected stress is no longer a harder day', v.mind === 0 && v.well.stressed === 0 && v.well.rough === 1 && v.well.days === 3, { mind: v.mind, well: v.well });
ok('29 Day evidence: one check-in today, sleep 7 h from her answer', v.ev.recovery.checkIn === true && v.ev.sleep.logged === true && v.ev.sleep.hours === 7, { r: v.ev.recovery, s: v.ev.sleep });
ok('30 Body Review (twin) reads the same night from the same check-in', !!v.twin && v.twin.reportedH === 7 && v.twin.src === 'reported' && v.twin.at === fixed.at, v.twin);
ok('31 Home ring no longer asks "How do you feel today?"', !/How do you feel today/.test(v.ring.start || ''), v.ring);
ok('32 Home\'s decision moved on by exactly one revision for the correction, and keeps one record for the day', v.decision.revision === REV_PART + 1 && !v.decision.limits.some(l => /check-in/i.test(l)) && Object.keys(S.decision.days).filter(k => k === DAY).length === 1 && S.decision.days[DAY].rev === v.decision.revision, { rev: v.decision.revision, limits: v.decision.limits });
ok('33 nobody still reads the first answer', JSON.stringify([v.home, v.coach, v.lg.sources, v.twin, v.well]).includes(String(part.at)) === false && v.brain.signals.stress.value !== 6);
ok('34 still no made-up heart-rate or HRV signal', !Object.keys(v.brain.signals).some(k => /hrv|rhr|heart|temp/i.test(k)) && v.rec.reasons.every(x => !/heart rate|HRV/i.test(x)));

/* ================= A poor full check-in is an offer, never a silent change ================= */
ok('35 the easier session is held as an offer; nothing is applied', !!v.held.offer && v.held.apply === null && v.held.offer.load < 1 && !S.readyOffer, v.held);
ok('36 her plan, time, swaps and sessions are exactly as before any check-in', planOf(S) === PLAN0, planOf(S));
ok('37 the day brain changed no workout setting from her answers alone', !v.brain.changes.some(c => ['intensity', 'volume', 'session'].includes(c.setting)) && !BT.effectivelyLighter(v.brain.changes), v.brain.changes);
ok('38 the decision still allows the written workout', D.can(v.decision, 'start-workout').ok === true && v.decision.minutes.today === 45, v.decision.minutes);
// Her tap (#readyEasier), then Undo (#readyEasierUndo).
S.readyOffer = { day: DAY, at: now, via: 'home' }; v = tabs(S, now);
ok('39 after her tap the easier session applies, for today only', !!v.held.apply && v.held.offer === null && v.held.apply.load < 1 && acceptedToday(S, DAY) && !acceptedToday(S, dayKey(T0 + DAYMS)), v.held);
delete S.readyOffer; v = tabs(S, now);
ok('40 Undo returns the written plan and shows the offer again', v.held.apply === null && !!v.held.offer && planOf(S) === PLAN0, v.held);

/* ================= Opening it again without changing anything ================= */
now = T0 + 30 * MIN;
{
  const r = save(S, sheet(S), [], { sleepH: 7, now });
  ok('41 reopening a full check-in and saving unchanged keeps one check-in with the same four answers', r.saved && r.built.full && todays(S).length === 1 && S.readiness.length === 3 && same(KEYS.map(k => todayCheck(S)[k]), [3, 6, 3, 6]), todayCheck(S));
}
// A new answer is a new offer: an accepted easier session does not carry over to a changed check-in.
S.readyOffer = { day: DAY, at: now, via: 'home' };
const r4 = save(S, sheet(S, { fatigue: 2, soreness: 2 }), ['fatigue', 'soreness'], { sleepH: 7, now: now + MIN });
v = tabs(S, now + 2 * MIN);
ok('42 changing the answer again still leaves one check-in, clears the earlier "easier" choice, and every tab follows', r4.saved && todays(S).length === 1 && !S.readyOffer && v.home.level === 'go' && v.held.offer === null && v.held.apply === null && v.coach.fa === 2 && v.brain.signals.fatigue.value === 2 && v.lg.coverage.have === 3 && planOf(S) === PLAN0, { home: v.home, coach: v.coach, held: v.held });

/* ================= The other quick answer: one tap (Great / OK / Rough), then the sliders ================= */
// js/readyone.js: the four numbers behind a one-tap answer are an estimate, "not entered by the person", and are left
// out of the weekly Recovery number. The journey forbids saving a number for a slider she did not touch.
{
  const T = { profile: { tz, sex: 'female', age: 29 }, plan: { days: [1, 3, 5], minutes: 45 }, sessions: [], loads: [], readiness: [full(T0 - 2 * DAYMS, [2, 2, 2, 2]), full(T0 - DAYMS, [3, 3, 2, 2])] };
  const tap = feelEntry('rough', T0 + 5 * MIN);                                          // js/app.js setTodayFeel
  T.readiness = T.readiness.filter(x => dayKey(x.at) !== dayKey(tap.at)); T.readiness.push(tap);
  let w = lgModel(T, { now: T0 + 6 * MIN, tz }).rec;
  ok('43 a one-tap answer is one check-in for today, marked as an estimate, and not counted in the weekly number', T.readiness.filter(x => dayKey(x.at) === DAY).length === 1 && isEstimate(tap) && w.coverage.have === 2, w.coverage);
  const opened = answeredFrom(T.readiness.find(x => dayKey(x.at) === DAY));
  ok('GAP: after a one-tap answer the sheet treats no slider as answered (the estimate\'s numbers are not her answers)', KEYS.every(k => opened[k] === false), opened);
  // She opens the sheet and moves only stress to 3, then saves.
  const st = T.readiness.find(x => dayKey(x.at) === DAY);
  const built = buildCheckin({ values: { sleepQ: st.sleepQ, fatigue: st.fatigue, stress: 3, soreness: st.soreness }, answered: { ...opened, stress: true }, now: T0 + 8 * MIN, extra: { feel: st.feel } });
  T.readiness = T.readiness.filter(x => dayKey(x.at) !== DAY); T.readiness.push(built.entry);
  const saved = T.readiness.find(x => dayKey(x.at) === DAY); w = lgModel(T, { now: T0 + 9 * MIN, tz }).rec;
  ok('44 still one check-in for today, with her stress answer and her one-tap word kept', T.readiness.filter(x => dayKey(x.at) === DAY).length === 1 && saved.stress === 3 && saved.feel === 'rough', saved);
  ok('GAP: the three sliders she did not touch are not saved as numbers (they are the one-tap estimate 6, 6, 6)', ['sleepQ', 'fatigue', 'soreness'].every(k => !(k in saved)), saved);
  ok('GAP: one moved slider after a one-tap answer does not become a full check-in in the weekly Recovery number', built.full === false && w.coverage.have === 2, { full: built.full, coverage: w.coverage, status: w.status });
}

console.log('note Nutrition: js/food.js suppContext (lines 634-639) is not exported and needs the page, so it is not run here. Read as text, it looks at S.readiness only for sleep === \'bad\', stress === \'high\' and mood === \'stressed\'; the morning sliders save numbers, so that screen does not change with this check-in, before or after the correction.');
console.log(`journey-02-checkin-correct: ${pass} passed, ${fail} failed (${gaps} marked GAP) of ${pass + fail} checks (${tz})`);
process.exit(fail ? 1 : 0);
