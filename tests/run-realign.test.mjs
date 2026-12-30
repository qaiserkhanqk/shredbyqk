// After missed runs or feeling unwell (js/run-realign.js, 27 Dec 2026). Run: TZ=Asia/Dubai node tests/run-realign.test.mjs
import { REALIGN, runDays, saidIll, gapOf, easeUntil, modeOn, realignNow, restRuns, keepRuns, feelBetter, restart, undoRealign, realignItems, realignWeek, canUndo, inviteHeld } from '../js/run-realign.js';
import { realignHtml, realignTap } from '../js/run-realign-ui.js';
import { OFFER, runOffer, banRuns } from '../js/run-offer.js';
import { runStop } from '../js/run-guard.js';
import { activityGate } from '../js/activity-gate.js';
import { keyAdd } from '../js/opportunity.js';
import { somethingChanged, welcomeBack } from '../js/barrier.js';
import * as RUN from '../js/running.js';
import * as H from '../js/hybrid.js';

let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 600) : ''}`); };
const T = '2026-12-16', at = (k, h = 12) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, h).getTime(); }, day = n => keyAdd(T, n);
const plan = (...n) => n.map(x => ({ day: day(x), done: false }));
const ranOn = n => ({ runs: [{ at: at(day(n)), distM: 5000 }] });
const now = (S, o = {}) => realignNow(S, T, { planStart: day(-30), ...o });

// ---- the gap offer
check('nothing planned, nothing said: nothing shown', now({}) === null);
check('one unrecorded run asks nothing', now(ranOn(-6), { planned: plan(-6, -2) }) === null);
check('two in a row: one offer', now(ranOn(-8), { planned: plan(-8, -5, -2) })?.kind === 'gap');
check('a run recorded since then, even an unplanned one: no offer', now({ runs: [{ at: at(day(-8)) }, { at: at(day(-1)) }] }, { planned: plan(-5, -2) }) === null);
check('today\'s own run is not unrecorded yet', now(ranOn(-8), { planned: plan(-5, 0) }) === null);
check('runs before the plan began do not count', now({}, { planned: plan(-5, -2), planStart: day(-3) }) === null);
check('a chosen break is not a gap', gapOf({ opps: { pause: { kind: 'pause', from: day(-6), until: day(-1), at: 1 } } }, plan(-5, -2), T, day(-30)) === null);
check('no offer while a hold is on', now(ranOn(-8), { planned: plan(-5, -2), held: true }) === null);
// Who is not asked about missed runs (from the client retention brief): someone resting, away, or waiting for a person.
{ const ask = (extra = {}, opts = {}) => { const S = { ...ranOn(-8), ...extra }, gate = 'gate' in opts ? opts.gate : activityGate(S, { now: at(T), ...opts }); return now(S, { planned: plan(-5, -2), held: inviteHeld(S, { gate }, at(T)) })?.kind || null; };
  check('an ordinary day: asked', ask() === 'gap');
  check('a "recover" check-in: not asked', ask({}, { readiness: 'recover' }) === null);
  check('a rest they chose, or no answer from the checks: not asked', ask({}, { gate: { exercise: false, reason: 'rest', text: '' } }) === null && ask({}, { gate: null }) === null);
  check('membership paused, cancelled or ended: not asked', ['paused', 'cancelled', 'ended'].every(status => ask({ membership: { status } }) === null) && ask({ membership: { status: 'active' } }) === 'gap');
  check('left the service: not asked until they sign in again', ask({ serviceExit: { at: at(T) } }) === null && ask({ serviceExit: { at: at(T) }, cloud: { session: { user: { id: 'u' } } } }) === 'gap');
  // 28 Dec 2026, client retention joined: "just listen", and one question for one gap.
  check('asked to be only listened to: not asked', ask({ prefs: { listenUntil: at(T, 23) } }) === null);
  const gym = { plan: { days: [{ dow: 1, items: [] }] } }, last = welcomeBack({ ...ranOn(-8), ...gym }, at(T), { gate: { exercise: true } })?.last;
  check('Training is asking "What fits this week?": the run offer waits', !!last && ask(gym) === null);
  check('…and does not ask again once that is answered', ask({ ...gym, barrier: { welcomed: last } }) === null);
  check('someone who only runs is still offered an easier way back', ask() === 'gap');
  const S = { ...ranOn(-8), membership: { status: 'paused' } };
  check('"Not feeling well?" stays open to all of them', now(S, { planned: plan(-5, -2), ask: true, held: true })?.kind === 'unwell'); }
check('a demo run is not a recorded run', runDays({ runs: [{ at: at(T), demo: true }], run: { log: [{ at: at(day(-1)), km: 3 }] }, sessions: [{ at: at(day(-2)), kind: 'run' }, { at: at(day(-3)), kind: 'gym' }] }).size === 2);

{ const S = ranOn(-8), planned = plan(-5, -2), g = now(S, { planned }); restart(S, 'carry', T, g.since);
  check('carry on: said once, with Undo', now(S, { planned }).kind === 'carried' && canUndo(S));
  check('…changes no run', modeOn(S, T) === null && realignItems([{ kind: 'run', km: 8 }], S, T, T)[0].km === 8);
  check('…and the same gap is never asked about again', [1, 2, 5, 9].every(n => realignNow(S, day(n), { planned: plan(-5, -2, 1, 3), planStart: day(-30) }) === null));
  S.runs.push({ at: at(day(10)) });
  check('…a new gap after a new run is asked once more', realignNow(S, day(17), { planned: plan(12, 15), planStart: day(-30) })?.kind === 'gap');
  undoRealign(S); check('undo brings the offer back', now(S, { planned }).kind === 'gap' && !S.run.realign); }
{ const S = {}; const g = now(S, { planned: plan(-5, -2) }); restart(S, 'carry', T, g.since);
  check('never ran at all: still one offer per gap', g.since === `start:${day(-30)}` && realignNow(S, day(3), { planned: plan(-5, -2, 1), planStart: day(-30) }) === null); }

// ---- easier runs
const hard = { kind: 'run', key: '3-1', title: 'Intervals 6 × 800 m', detail: 'x', km: 8, band: 'interval', type: 'interval', target: { pace: '4:30' }, hard: true, gap: 'g' }, gym = { kind: 'gym', title: 'Full body', items: [1] };
{ const S = ranOn(-8); restart(S, 'ease', T);
  check('the size is the existing "go lighter" figure', REALIGN.KM === OFFER.LIGHTER_KM && REALIGN.KM < 1);
  const [e, g] = realignItems([hard, gym], S, T, T);
  check('a hard run: shorter, easy, no pace target', e.km === 6.8 && e.band === 'easy' && !e.hard && e.target === null && e.planned.km === 8 && e.key === '3-1', e);
  check('gym is not touched', g === gym);
  check('a run already done and an earlier day are not touched', realignItems([{ ...hard, done: true }], S, T, T)[0].km === 8 && realignItems([hard], S, day(-1), T)[0] === hard);
  const rw = { kind: 'run', type: 'runwalk', title: 'Run-walk', detail: 'Run 1 minute, walk 2.', band: 'easy' }, x = realignItems([rw], S, T, T)[0];
  check('a walk-and-run keeps its walking', x.title === 'Run-walk' && x.detail.startsWith(rw.detail) && x.km === 0);
  const st = realignItems([{ kind: 'run', type: 'stations', title: 'Station skill', detail: '3–4 sets at race load', km: 0, band: 'strength' }], S, T, T)[0];
  check('a station day is not turned into a run and loses its race loads', st.km === 0 && !/race load/.test(st.detail) && !/Easy run/.test(st.title));
  check('no run in the week: it does not run out', easeUntil(S, day(20)) === day(26) && modeOn(S, day(20)) === 'ease');
  S.runs.push({ at: at(day(3)) });
  check('it lasts a week from the first run back', easeUntil(S, day(5)) === day(9) && modeOn(S, day(9)) === 'ease' && modeOn(S, day(10)) === null);
  check('…and later weeks are the plan\'s own', realignItems([hard], S, day(10), day(5))[0] === hard);
  undoRealign(S); check('undo: the plan is back', realignItems([hard], S, T, T)[0] === hard); }

// ---- unwell
const ill = (...n) => ({ moodLog: n.map(x => ({ day: day(x), x: { ill: true } })) });
check('said ill in the check-in, or a fever: offered', now(ill(0))?.kind === 'unwell' && now({ profile: { exSafety: { feverDay: T } } })?.kind === 'unwell');
check('a sensor\'s ill day is not "you said"', !saidIll({ dayBrain: { days: { [T]: { ill: true } } } }, T));
check('the member can open it themselves', now({}, { ask: true }).kind === 'unwell');
{ const S = ill(0); keepRuns(S, T); S.moodLog.push({ day: day(1), x: { ill: true } });
  check('"Not now": not asked again for the same ill days', now(S) === null && realignNow(S, day(1), {}) === null);
  S.moodLog.push({ day: day(9), x: { ill: true } }); check('…asked for new ones', realignNow(S, day(9), {})?.kind === 'unwell'); }
{ const S = { ...ill(0), ...ranOn(-8) }; restRuns(S, T);
  const r = realignItems([hard, gym], S, day(4), T);
  check('resting: every later run is out, gym stays', r[0].kind === 'rest' && r[0].km === 0 && r[0].target === null && r[1] === gym);
  check('no number of days ends it', modeOn(S, day(60)) === 'rest' && realignNow(S, day(60), {}).kind === 'rest');
  check('nothing else is asked while resting', realignNow(S, day(6), { planned: plan(1, 3) }).kind === 'rest');
  feelBetter(S, day(5)); const b = realignNow(S, day(5), { planned: plan(1, 3), planStart: day(-30) });
  check('"I feel better": asked how to restart; runs stay out until answered', b.kind === 'back' && realignItems([hard], S, day(6), day(5))[0].kind === 'rest');
  const keep = structuredClone(S); restart(S, 'ease', day(5), b.since);
  check('ease back in: easier runs, and the rested days are not a second question', modeOn(S, day(5)) === 'ease' && S.run.realign.ease.why === 'unwell' && realignNow(S, day(20), { planned: plan(1, 3), planStart: day(-30) }).kind === 'ease');
  undoRealign(S); check('undo: back to the question', modeOn(S, day(5)) === 'back'); undoRealign(S); check('…and once more: resting', modeOn(S, day(5)) === 'rest');
  restart(keep, 'carry', day(5), b.since); check('carry on: the plan\'s own runs, no gap question', realignItems([hard], keep, day(6), day(5))[0] === hard && realignNow(keep, day(6), { planned: plan(1, 3), planStart: day(-30) }) === null);
  const before = JSON.stringify(keep.run.realign).length; for (let i = 0; i < 30; i++) { restRuns(keep, day(6)); feelBetter(keep, day(6)); restart(keep, 'ease', day(6)); }
  check('the saved undo does not grow', JSON.stringify(keep.run.realign).length < before + 600); }

// ---- never more, on real plans
let bad = [], n = 0;
for (const id of Object.keys(RUN.TEMPLATES)) for (const how of ['ease', 'rest']) {
  const S = { profile: { age: 30 }, plan: { days: [] }, run: { test: null, plan: { id, days: RUN.TEMPLATES[id].days.at(-1), startedAt: at(day(-20)) }, done: {}, log: [] } };
  how === 'ease' ? restart(S, 'ease', T) : restRuns(S, T);
  for (const [k, items] of Object.entries(RUN.runningDays(S, at(day(-3)), at(day(20))))) { const out = realignItems(items, S, k, T);
    if (out.length !== items.length) bad.push([id, k, 'count']);
    out.forEach((x, i) => { n++; const o = items[i]; if ((x.km || 0) > (o.km || 0) || (x.mins || 0) > (o.mins || 0) || (x.realign && x.kind === 'run' && x.band !== 'easy') || (x.key !== o.key) || (k < T && x !== o) || (!x.realign && x !== o)) bad.push([id, k, o.title, x.title, x.km]); }); } }
check(`every plan, both answers: no run added, longer or harder (${n} sessions)`, !bad.length && n > 100, bad.slice(0, 4));
{ const S = ranOn(-8), w = H.hybridWeek({ run: { goal: 'k10', days: 3 }, side: { kind: 'gym', goal: 'general', days: 2 }, priority: 'balanced', week: 3, weekStart: T, S: {} });
  check('hybrid week: untouched without an answer', realignWeek(w, S, T) === w);
  restart(S, 'ease', T); const e = realignWeek(w, S, T); check('…eased: less running, no more hard days, its own object left alone', e.runKm < w.runKm && e.hardDays <= w.hardDays && w.days.every(d => d.items.every(x => !x.realign)), [w.runKm, e.runKm]);
  restRuns(S, T); const r = realignWeek(w, S, T); check('…resting: no running, the gym days stay', r.runKm === 0 && r.days.flatMap(d => d.items).filter(x => x.kind === 'gym').length === w.days.flatMap(d => d.items).filter(x => x.kind === 'gym').length); }

// ---- holds stay in charge
{ const S = ranOn(-8), held = { gate: { exercise: false, reason: 'ill', text: 'Rest today.' }, guards: { active: [] } }; restart(S, 'carry', T);
  check('carrying on lifts no hold', runStop(held) === 'Rest today.' && runOffer(held, realignItems([hard], S, T, T)).hold === true);
  restart(S, 'ease', T); check('a "no running" limit still removes an eased run', banRuns(realignItems([hard], S, T, T), { active: ['stage.care-limit'] })[0].kind === 'rest'); }

// ---- the card
{ const S = { ...ranOn(-8), ...ill(0) }, whole = somethingChanged(S, 'unwell').rec.line, line = 'If pain is sharp' + whole.slice(whole.indexOf('If it\'s sharp') + 13), h = k => realignHtml(S, { kind: k }, 'run').replace(/&#39;/g, "'");
  check('the pain route and the doctor sentence stay in view (29 Dec 2026: that sentence only, fewer words)', ['unwell', 'rest'].every(k => h(k).includes(line) && h(k).includes('data-rr="hurts"')) && /rest today and see a doctor or physio\.$/.test(line) && whole.includes('rest today and see a doctor or physio.'));
  check('one main button at most', ['unwell', 'rest', 'back', 'gap', 'ease', 'carried'].every(k => (h(k).match(/class="cta"/g) || []).length <= 1));
  check('no day count, temperature or symptom list', ['unwell', 'rest', 'back', 'gap', 'ease'].every(k => !/\d+ ?(day|°|week)/.test(h(k).replace(line, ''))));
  check('taps', realignTap(S, 'ask', T).ask && realignTap(S, 'hurts', T).go === 'rehab' && !S.run && realignTap(S, 'rest', T).saved && modeOn(S, T) === 'rest' && realignTap(S, 'nope', T) === null); }
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
