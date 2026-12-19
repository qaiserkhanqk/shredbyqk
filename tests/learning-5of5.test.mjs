// 14 Dec 2026 5/5 work (learning): the personal model's five links, its false-discovery check and new-evidence rule,
// false-link control in "Your patterns", experiments with a real test, and the suggest path (flag off and on).
// Invented data only. Run: TZ=Asia/Dubai node tests/learning-5of5.test.mjs
import * as PM from '../js/personal-model.js';
import * as PMA from '../js/personal-model-app.js';
import * as BP from '../js/brain-patterns.js';
import * as X from '../js/experiment.js';

let pass = 0, fail = 0;
const check = (name, ok, info) => { if (ok) { pass++; console.log('ok  ', name); } else { fail++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info).slice(0, 300)); } };
const START = Date.UTC(2026, 0, 1), key = t => new Date(START + t * 864e5).toISOString().slice(0, 10);
const rng = s => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);

/* ---------- 1. Statistics ---------- */
{
  // 5 of 7 against 0 of 12: Fisher one-sided = C(7,5)/C(19,5) = 21/11628.
  check('Fisher one-sided matches the hand count (5/7 vs 0/12)', Math.abs(PM.fisherGreater(5, 7, 0, 12) - 21 / 11628) < 1e-12, PM.fisherGreater(5, 7, 0, 12));
  check('Fisher: no difference gives a large p', PM.fisherGreater(3, 10, 3, 10) > 0.5);
  check('BH: 5 tests at q 0.05, only p ≤ i·q/m pass', PM.bhThreshold([0.001, 0.02, 0.5, 0.9, 1]) === 0.02 && PM.bhThreshold([0.03, 0.5]) === 0);
  check('experiment Fisher two-sided: 2/8 vs 8/8 is significant, 4/8 vs 8/8 is not', X.fisher2(2, 8, 8, 8) < 0.05 && X.fisher2(4, 8, 8, 8) >= 0.05, [X.fisher2(2, 8, 8, 8), X.fisher2(4, 8, 8, 8)]);
  check('minimum detectable effect: 9 v 9 at 50% is about 56 points; 8 v 8 cannot show anything', X.minDetect(9, 5, 9) === 56 && X.minDetect(8, 4, 8) === null, [X.minDetect(9, 5, 9), X.minDetect(8, 4, 8)]);
}

/* ---------- 2. New-evidence rule: looking at the same days twice is not a second look ---------- */
{
  // Seven short nights early on, all followed by low energy, then only normal nights: the supporting reviews after the
  // first see no new short night, so the link must never become active.
  const M = PM.newModel(null), r = rng(3);
  for (let t = 0; t < 70; t++) { const short = t < 21 && t % 3 === 0; PM.observe(M, key(t), { sleep: short ? 5 : 7.5, energy: short ? 1 : r() < 0.1 ? 1 : 2 }); }
  const L = M.links['sleep-energy'];
  check('same short nights twice: candidate at most, never active', !L?.history.some(h => h.to === 'active'), L);
  // The same person with short nights that keep coming (and keep going with low energy) does become active.
  const M2 = PM.newModel(null), r2 = rng(4);
  for (let t = 0; t < 120; t++) { const short = r2() < 0.3; PM.observe(M2, key(t), { sleep: short ? 5 : 7.5, energy: r2() < (short ? 0.85 : 0.1) ? 1 : 2 }); }
  check('fresh short nights every week: the link becomes active', M2.links['sleep-energy']?.status === 'active', M2.links['sleep-energy']);
  check('…and keeps the p-value of its last review', M2.links['sleep-energy'].p < 0.01, M2.links['sleep-energy'].p);
}

/* ---------- 3. The four new links: found when planted, absent when not ---------- */
function person(seed, plant, days = 140) {
  const M = PM.newModel(null), r = rng(seed);
  let prevHard = false, prevLowProt = false;
  for (let t = 0; t < days; t++) {
    const short = r() < 0.3, lowSteps = r() < 0.5, trained = r() < 0.6, hard = trained && r() < 0.5, lowProt = r() < 0.5;
    const row = { sleep: short ? 5.2 : 7.4, energy: r() < 0.15 ? 1 : 2, steps: lowSteps ? 3000 + Math.round(r() * 1000) : 9000 + Math.round(r() * 1000), protein: lowProt ? 60 + Math.round(r() * 20) : 130 + Math.round(r() * 20) };
    row.mood = r() < (plant === 'steps-mood' && lowSteps ? 0.8 : 0.12) ? 2 : 4;
    row.sore = r() < (plant === 'load-sore' && prevHard ? 0.85 : 0.15) ? 6 : 2;
    if (trained) { row.rpe = r() < (plant === 'protein-feel' && prevLowProt ? 0.85 : 0.15) ? 8 : 6; row.minutes = hard ? 90 : 30; }
    const miss = r() < (plant === 'sleep-done' && short ? 0.85 : 0.15);
    row.slot = r() < 0.5 ? 'am' : 'pm'; row.done = miss ? 0 : 1;
    if (trained) row.rpe = hard ? Math.max(row.rpe, 6) : row.rpe;
    PM.observe(M, key(t), row);
    prevHard = trained && hard; prevLowProt = lowProt;
  }
  return M;
}
for (const id of ['sleep-done', 'load-sore', 'steps-mood', 'protein-feel']) {
  const M = person(11, id);
  check(`${id}: a planted link becomes active`, M.links[id]?.status === 'active', M.links[id]);
  check(`${id}: it is shown with its evidence`, PM.insights(M, key(139)).some(i => i.id === id && /\d+ of \d+/.test(i.evidence)));
}
{
  let falseOnes = 0;
  for (let s = 100; s < 130; s++) { const M = person(s, null); for (const d of PM.LINKS) if (M.links[d.id]?.history.some(h => h.to === 'active')) falseOnes++; }
  check('no planted link: at most 1 false active link across 30 people and 5 links', falseOnes <= 1, falseOnes);
}

/* ---------- 4. Never mood, energy or cycle to the coach ---------- */
{
  const M = person(11, 'steps-mood'), M2 = person(11, 'load-sore');
  check('steps → mood is active for the person but never in coachLinks', PM.linkOn(M, 'steps-mood', key(139)) && !PM.coachLinks(M, key(139)).some(l => l.id === 'steps-mood'));
  check('sleep → energy is marked never-for-the-coach', PM.LINKS.find(d => d.id === 'sleep-energy').coach === false && PM.LINKS.find(d => d.id === 'steps-mood').coach === false);
  check('a training link may go to the coach', PM.coachLinks(M2, key(139)).some(l => l.id === 'load-sore'));
  check('no link reads cycle data', !PM.LINKS.some(d => /cycle|period/.test(d.id)));
}

/* ---------- 5. App adapter: steps and protein come from the app's own logs and leave with their switch ---------- */
{
  const day = '2026-03-10', at = Date.parse(`${day}T13:00:00`);
  const S = { food: { steps: { [day]: 4200, '2026-03-11': 0 }, log: [{ at, protein: 40 }, { at: at + 3600e3, protein: 35 }] }, sessions: [], loads: [], moodLog: [], readiness: [], health: { data: { nights: {} } } };
  const T = PMA.rowsFrom(S, '2026-03-09', '2026-03-12');
  check('steps and protein per day from the logs; 0 steps stays unknown', T[day]?.steps === 4200 && T[day]?.protein === 75 && !('steps' in (T['2026-03-11'] || {})), T);
  S.dayBrainPrefs = { off: { food: true } };
  check('food switched off: protein is not read', !('protein' in (PMA.rowsFrom(S, '2026-03-09', '2026-03-12')[day] || {})));
  check('the switches name the new fields', PMA.FIELDS_OF.health.includes('steps') && PMA.FIELDS_OF.food.includes('protein'));
}

/* ---------- 6. "Your patterns": false-discovery control ---------- */
{
  const NOW = Date.parse('2026-12-14T09:00:00+04:00'), DAY = 864e5, dk = t => new Date(t + 4 * 36e5).toISOString().slice(0, 10);
  const mk = (seed, planted) => { const r = rng(seed), S = { moodLog: [], readiness: [], loads: [] };
    for (let d = 120; d >= 1; d--) { const at = NOW - d * DAY, short = r() < 0.3;
      S.moodLog.push({ day: dk(at), at, mood: r() < (planted && short ? 0.85 : 0.2) ? 2 : 4, energy: r() < 0.25 ? 1 : 2, x: { irritability: r() < 0.25 ? 2 : 0, cravings: r() < 0.25 ? 2 : 0 } });
      S.readiness.push({ at, soreness: r() < 0.3 ? 6 : 2, sleepH: short ? 5 : 7.5 });
      if (r() < 0.4) S.loads.push({ at: at + 3600e3, rpe: 4 + Math.floor(r() * 5) }); }
    return S; };
  check('a planted short nights → low mood pattern is still found', BP.findPatterns(mk(5, true), { now: NOW }).items.some(i => i.id === 'sleep' && i.outcomes.includes('lowMood')));
  let n = 0; for (let s = 1; s <= 200; s++) if (BP.findPatterns(mk(s, false), { now: NOW }).items.length) n++;
  check('no planted pattern: at most 4 of 200 people get one (before the check: about 1 in 14)', n <= 4, n);
  check('Mann–Whitney: clearly higher effort gives a small p, equal effort does not', BP.mannWhitneyGreater([8, 8, 9, 8, 9, 8], [5, 5, 6, 5, 6, 5]) < 0.01 && BP.mannWhitneyGreater([6, 7, 6, 7], [6, 7, 6, 7]) > 0.3);
}

/* ---------- 7. Experiments: 21 days, 8+ answered days per side, a real test ---------- */
{
  const D = 864e5, start = new Date('2026-11-30T09:00:00').getTime(), at = n => start + n * D, planDays = [1, 3, 5];
  const dk = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const planned = (a, b) => { const o = []; for (let n = a; n <= b; n++) if (planDays.includes(new Date(at(n)).getDay())) o.push(n); return o; };
  const base = planned(-21, -1), trial = planned(0, 20);
  check('trials last 21 days', X.TRIAL_DAYS === 21 && X.MIN_EACH === 8);
  const fill = (S, days, done) => days.forEach((n, i) => (i < done ? S.sessions.push({ at: at(n) + 3600e3 }) : S.oppLog.push({ day: dk(at(n)), status: 'missed' })));
  const S1 = { plan: { days: planDays }, sessions: [], oppLog: [] }; X.start(S1, 60, start); fill(S1, base, 4); fill(S1, trial, 7);
  const r1 = X.result(S1, at(22));
  check('44% → 78% on 9 v 9 days: not significant, so "Inconclusive", never "better"', r1.verdict === 'inconclusive' && r1.p >= 0.05 && /be chance/.test(r1.text), r1);
  const S2 = { plan: { days: planDays }, sessions: [], oppLog: [] }; X.start(S2, 60, start); fill(S2, base.slice(0, 7), 1); fill(S2, trial, 9);
  check('only 7 answered days before: "Inconclusive" whatever the rates', X.result(S2, at(22)).verdict === 'inconclusive');
  check('the trial is still running on day 15 (no early verdict)', X.result(S1, at(15)).verdict === 'running');
}

/* ---------- 8. The suggest path: off by default, complete when on ---------- */
{
// 18 Dec 2026, deliberate change: QK switched every feature on, so these switches now ship on; the off path is checked with an explicit off. Was: stays false.
  check('LEARN_FLAGS.suggest ships on', PM.LEARN_FLAGS.suggest === true);
  // Mornings get done, evenings do not, for 8 weeks.
  const M = PM.newModel(null);
  for (let t = 0; t < 70; t++) { const am = t % 2 === 0; PM.observe(M, key(t), { slot: am ? 'am' : 'pm', done: am ? (t % 10 === 0 ? 0 : 1) : (t % 6 === 1 ? 1 : 0) }); }
  const day = key(70), ON = { enabled: true, shadow: true, suggest: true };
  check('flag off: no suggestion at all', PM.suggestion(M, day, { ...ON, suggest: false }) === null);
  const o = PM.suggestion(M, day, ON);
  check('flag on: a morning time is offered with its evidence and three answers', o?.slot === 'am' && /morning/.test(o.text) && /of \d+ morning sessions/.test(o.evidence) && o.can.join() === 'accept,later,never', o);
  check('wording: an offer, never a health claim', o && !/will|diagnos|treat|cure|optimal|accurate|validated/i.test(o.text + o.evidence));
  PM.answerOffer(M, day, 'am', 'later');
  check('Not now: not offered again for 8 weeks', PM.suggestion(M, key(80), ON) === null);
  PM.undoOffer(M);
  const M3 = JSON.parse(JSON.stringify(M)); delete M3.lastOffer;
  PM.answerOffer(M3, day, 'am', 'never');
  check('Never: no time offers at all', PM.suggestion(M3, key(200), ON) === null && M3.offersOff === true);
  check('Undo of Never brings offers back (after the 8-week quiet)', PM.undoOffer(M3)?.answer === 'never' && !M3.offersOff);
}

/* ---------- 9. learn-ui: nothing shows with the flag off; Accept / Not now / Never and Undo with it on ---------- */
{
  const handlers = [], els = { '#learnCard': { innerHTML: '' }, '#lifeCard': { innerHTML: '' } };
  globalThis.document = { addEventListener: (type, fn) => handlers.push([type, fn]), querySelector: s => els[s] || null };
  const { dayKey } = await import('../js/load.js');
  const L = await import('../js/learn-ui.js');
  const now = Date.now(), M = PM.newModel(null);
  for (let i = 70; i >= 1; i--) { const am = i % 2 === 0; PM.observe(M, dayKey(now - i * 864e5), { slot: am ? 'am' : 'pm', done: am ? (i % 10 === 0 ? 0 : 1) : (i % 6 === 1 ? 1 : 0) }); }
  const S = { profile: { goal: 'strength' }, plan: { days: [1, 3, 5], time: '18:00' }, sessions: [], pmodel: M };
  let reminders = 0; const ctx = { S, persist: () => {}, names: () => ({}), faultLabels: () => ({}), areaOf: () => null, toast: () => {}, reminders: () => reminders++ };
  ctx.learnFlags = { enabled: true, shadow: true, suggest: false }; // the off path, switched off explicitly (18 Dec 2026)
  L.initLearn(ctx);
  const click = v => { const target = { closest: sel => (sel === '[data-pmoffer]' ? { dataset: { pmoffer: v } } : null) }; for (const [type, fn] of handlers) if (type === 'click') fn({ target }); };
  L.renderLearn();
  check('flag off: no offer on Progress', !/id="pmOffer"/.test(els['#learnCard'].innerHTML) && L.suggestHTML(S) === '');
  click('accept');
  check('flag off: a stray Accept changes nothing', S.plan.time === '18:00' && !M.lastOffer);
  ctx.learnFlags = { enabled: true, shadow: true, suggest: true }; L.renderLearn();
  const h = els['#learnCard'].innerHTML;
  check('flag on: the offer shows with Accept, Not now and Never', /id="pmOffer"/.test(h) && /data-pmoffer="accept"/.test(h) && /data-pmoffer="later"/.test(h) && /data-pmoffer="never"/.test(h), h.slice(0, 200));
  click('accept');
  check('Accept moves the planned time and re-plans reminders', S.plan.time === PM.OFFER_TIME.am && reminders === 1 && M.lastOffer.answer === 'accept');
  check('…and Undo is offered', /data-pmoffer="undo"/.test(els['#learnCard'].innerHTML));
  click('undo');
  check('Undo puts the old time back', S.plan.time === '18:00' && M.lastOffer.answer === 'undone' && reminders === 2);
  S.dayBrain = { days: { [dayKey(now)]: { ill: true } } };
  delete globalThis.document;
}

console.log(`learning-5of5: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
