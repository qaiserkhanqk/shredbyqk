// The running screen's own maths, moving a run, and holidays (29 Dec 2026).
// Run: TZ=Asia/Dubai node tests/run-view.test.mjs
import * as RUN from '../js/running.js';
import * as RV from '../js/run-view.js';
import { runWeek } from '../js/run-adapter.js';
import { setTrip, endTrip, tripNow, dayMode, realignItems, realignWeek, realignNow, moveFits, restRuns, restart, undoRealign, tripMax } from '../js/run-realign.js';
import { realignHtml, realignTap } from '../js/run-realign-ui.js';
import { doctorHold, feverOn } from '../js/exercise-safety.js';
import { runOffer, applyOffer, easyRuns } from '../js/run-offer.js';
import { allOutStop, runStop, runAdjust, easyOnly } from '../js/run-guard.js';
import * as H from '../js/hybrid.js';
import { keyAdd, todayKey } from '../js/opportunity.js';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + JSON.stringify(detail) : ''}`); };
const T = '2026-12-29', noon = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); }, NOW = noon(T);
const state = (id, days, extra = {}, start = 0) => ({ profile: { age: 30 }, plan: { days: [] }, run: { test: { distM: 5000, secs: 1500, vdot: 38.3 }, plan: { id, days, startedAt: noon(keyAdd(T, start)), weeklyKm: 30, longestKm: 10, ...extra }, done: {}, log: [] } });
const weeksOf = S => RUN.planFor(S).weeks.map((_, i) => RUN.runningWeek(S, i + 1, { now: NOW }));
const allRuns = S => weeksOf(S).flatMap(w => w.days.flatMap(d => d.items.filter(x => x.kind === 'run').map(x => ({ ...x, day: d.key }))));

// ---- steps: every session of every plan says its steps, and they add up to what the plan says
{ const miss = [], bad = []; let n = 0;
  for (const [id, t] of Object.entries(RUN.TEMPLATES)) for (const days of t.days) for (const level of id === 'marathon' ? Object.keys(RUN.MARATHON_LEVELS) : id === 'hyrox' ? Object.keys(RUN.HYROX_LEVELS) : [undefined]) for (const v of [null, 38])
    for (const w of RUN.plan(id, { days, level, vdot: v, weeklyKm: 45, longest30Km: 16 }).weeks) for (const s of w.sessions) { n++;
      if (!s.blocks?.length) { if (!(s.type === 'stations' && s.km === 0)) miss.push([id, s.type, s.title]); continue; }
      const flat = s.blocks.flatMap(b => b.parts || [b]); if (flat.some(b => !RV.STEP[b.k] || !b.text)) bad.push([id, s.title, flat]);
      if (s.type === 'long' || (s.type === 'easy' && !s.blocks.some(b => b.parts))) { const sum = flat.reduce((a, b) => a + parseFloat(b.text), 0); if (Math.abs(sum - s.km) > 0.11) bad.push([id, s.title, s.km, sum]); }
      const m = /^(\d+) ×/.exec(s.title); if (m && s.blocks.some(b => b.n) && !s.blocks.some(b => +b.n === +m[1])) bad.push([id, s.title, s.blocks]); }
  check(`every session has steps that match its title and distance (${n})`, !miss.length && !bad.length && n > 1000, [...miss, ...bad].slice(0, 4)); }
{ const P = RUN.paces(38.3), pl = RUN.plan('k10', { days: 4, vdot: 38.3, weeklyKm: 25, longest30Km: 10 }), easy = pl.weeks.flatMap(w => w.sessions).filter(s => s.band === 'easy');
  check('easy pace is a limit everywhere, never a target range', easy.length > 10 && easy.every(s => /^no faster than \d:\d\d \/km$/.test(s.target.pace) && s.detail.includes(P.easy.limit) && !s.detail.includes(P.easy.text)), easy[0]);
  check('hard paces keep their range', pl.weeks[0].sessions.some(s => s.band !== 'easy' && /–/.test(s.target.pace)));
  check('without a test the easy line still reads', /^[\d.]+ km easy\. You can speak/.test(RUN.plan('k10', { days: 4 }).weeks[0].sessions.find(s => s.type === 'easy').detail)); }

// ---- the plan as bars
{ const hooks = { planFor: RUN.planFor, weekOf: RUN.runningWeek }; let bad = [];
  for (const [id, t] of Object.entries(RUN.TEMPLATES)) for (const days of t.days) { const p = { id, days, level: id === 'marathon' ? 'intermediate' : undefined, weeklyKm: 45, longestKm: 18 }, S = { ...state('k5', 3), run: { test: null, log: [], done: {} } }, was = JSON.stringify(S);
    const B = RV.previewBars(S, p, NOW, hooks), T2 = { ...S, run: { ...S.run, plan: { ...p, startedAt: NOW } } }, real = RV.planBars(weeksOf(T2));
    if (JSON.stringify(B && B.weeks) !== JSON.stringify(real.weeks.some(w => w.total) ? real.weeks : null) || JSON.stringify(S) !== was) bad.push([id, days]); }
  check('the picture before Start is the plan Start builds, for every plan, and saves nothing', !bad.length, bad); }
{ const S = state('half', 4), B = RV.planBars(weeksOf(S)), ws = weeksOf(S);
  check('one bar a week, each the week\'s own total', B.weeks.length === ws.length && B.weeks.every((b, i) => Math.abs(b.total - ws[i].km) < 0.15) && B.unit === 'km', B.weeks.map((b, i) => [b.total, ws[i].km]));
  check('easier weeks are marked, and only those', B.weeks.every((b, i) => b.easier === (ws[i].kind !== 'build')) && B.weeks.some(b => b.easier));
  check('the longest week is full height and no bar is higher', Math.max(...B.weeks.map(b => b.pct)) === 100);
  check('a bar\'s parts add up to it', B.weeks.every(b => Math.abs(b.parts.reduce((a, p) => a + p.v, 0) - b.total) < 0.25));
  check('First 5K has no distance, so its bars are minutes', RV.planBars(weeksOf(state('first5k', 3))).unit === 'min' && RV.planBars(weeksOf(state('first5k', 3))).weeks.every(b => b.total > 0));
  check('an empty plan or a week with no runs does not break it', RV.planBars([]).weeks.length === 0 && RV.planBars([{ week: 1, kind: 'build', days: [{ items: [] }] }]).weeks[0].total === 0); }
check('a run made easier is an easy run with one easy step', RV.kindOf({ kind: 'run', type: 'interval', band: 'interval', realign: 'ease' }) === 'easy' && RV.stepsOf({ kind: 'run', km: 4, realign: 'ease', blocks: [{ k: 'fast', text: 'x' }] })[0].k === 'easy');

// ---- moving a run: no plan, week or day breaks the layout rules
{ const bad = [], tally = { moved: 0, none: 0 };
  for (const [id, t] of Object.entries(RUN.TEMPLATES)) for (const days of t.days) for (let start = 0; start > -7; start--) {
    const S0 = state(id, days, {}, start), before = allRuns(S0), size = l => l.map(x => `${x.key}|${x.km}|${x.title}|${x.band}`).sort().join();
    for (const r of before.filter(x => +x.key.split('-')[0] <= 5)) {
      const opts = RUN.moveOptions(S0, r.key, { now: NOW }).filter(o => !o.why); if (!opts.length) { tally.none++; continue; }
      for (const o of [opts[0], opts.at(-1)]) {
        const S = structuredClone(S0); if (!RUN.moveRun(S, r.key, o.key, { now: NOW })) { bad.push([id, r.key, 'refused']); continue; } tally.moved++;
        const n = +r.key.split('-')[0], wks = [n - 1, n, n + 1].filter(x => x > 0 && x <= RUN.planFor(S).weeks.length).map(x => RUN.runningWeek(S, x, { now: NOW })), rs = wks.flatMap(w => w.days.flatMap(d => d.items.filter(x => x.kind === 'run').map(x => ({ x, day: d.key })))), me = rs.find(y => y.x.key === r.key);
        if (me.day !== o.key || o.key < T) bad.push([id, r.key, o.key, me.day]);
        if (size(rs.map(y => y.x)) !== size(before.filter(b => rs.some(y => y.x.key === b.key)))) bad.push([id, 'sizes changed']);
        const key = z => z.type === 'long' || z.band !== 'easy';
        for (const y of rs) if (y !== me) { if (y.day === me.day) bad.push([id, 'two in a day', r.key]); const near = y.day === keyAdd(me.day, 1) || y.day === keyAdd(me.day, -1); if (near && key(y.x) && key(me.x)) bad.push([id, 'hard beside hard', r.key, y.x.key]); if (me.x.type === 'long' && y.day === keyAdd(me.day, 1)) bad.push([id, 'run after the long run']); if (y.x.type === 'long' && me.day === keyAdd(y.day, 1)) bad.push([id, 'moved to after the long run']); if (near && id === 'first5k') bad.push([id, 'two days in a row']); }
        const w = wks.find(x => x.week === n); if (Math.abs(w.km - RUN.runningWeek(S0, n, { now: NOW }).km) > 1e-9 || !w.days.some(d => d.key === me.day)) bad.push([id, 'week total or week']);
      } } }
  check(`every plan, every start day: a move keeps the distance, the week and the rest days (${tally.moved} moves)`, !bad.length && tally.moved > 500, bad.slice(0, 5)); }
{ const S = state('k10', 3, {}, -3), runs = allRuns(S), past = runs.find(r => r.day < T), next = runs.find(r => r.day >= T && RUN.moveOptions(S, r.key, { now: NOW }).some(o => !o.why)), usual = next.day;
  check('a run whose day has passed cannot be moved', !past || (!RUN.moveOptions(S, past.key, { now: NOW }).length && !RUN.moveRun(S, past.key, T, { now: NOW })));
  const to = RUN.moveOptions(S, next.key, { now: NOW }).find(o => !o.why);
  check('nonsense keys and days are refused', !RUN.moveRun(S, '99-9', T, { now: NOW }) && !RUN.moveRun(S, 'x', T, { now: NOW }) && !RUN.moveRun(S, next.key, '2027-05-01', { now: NOW }) && !RUN.moveRun(S, next.key, next.day, { now: NOW }) && !S.run.plan.moves);
  RUN.moveRun(S, next.key, to.key, { now: NOW });
  check('Home and the calendar see the moved day', RUN.runningDays(S, NOW - 7 * 864e5, NOW + 7 * 864e5)[to.key]?.some(x => x.key === next.key));
  const a = JSON.stringify(runWeek('k10', { days: 3, week: 1, S })), b = JSON.stringify(runWeek('k10', { days: 3, week: 1, S: { ...S, run: { ...S.run, plan: { ...S.run.plan, moves: undefined } } } }));
  check('the hybrid week never reads the moves', a === b);
  const done = structuredClone(S); done.run.done[next.key] = { at: 1 }; check('a run already done cannot be moved', !RUN.moveOptions(done, next.key, { now: NOW }).length);
  RUN.moveRun(S, next.key, usual, { now: NOW }); check('back on its usual day, nothing is left saved', !('moves' in S.run.plan), S.run.plan); }
{ const S = state('k10', 3, { moves: { '1-0': '2026-12-30', '1-1': '2026-12-30', '1-2': 'rubbish' } }), days = RUN.runningWeek(S, 1, { now: NOW }).days;
  check('saved moves that clash are ignored, not drawn', days.every(d => d.items.filter(x => x.kind === 'run').length <= 1)); }

{ // Faults the independent check found (29 Dec 2026).
  let hit = 0; // plans keep to their weekdays, so it is today that has to vary
  for (let n = 0; n < 7; n++) { const day = keyAdd(T, n), now = noon(day), make = () => state('k10', 3); for (const r of RUN.runningWeek(make(), 1, { now }).days.flatMap(d => d.items.filter(x => x.kind === 'run'))) {
    const Q = make(), on = () => RUN.moveOptions(Q, r.key, { now }).find(o => o.key === day); if (!on() || on().why) continue;
    hit++; Q.sessions = [{ kind: 'run', runId: 'a', km: 12, at: now }]; const no = on().why === 'same' && !RUN.moveRun(Q, r.key, day, { now }); Q.sessions[0].deleted = true; check('a run already recorded today: no second run is moved on to today (a deleted one does not count)', no && !on().why, day); } }
  check('that case was really reached', hit);
  const E = state('k10', 4), d = n => keyAdd(T, n); setTrip(E, { from: T, until: d(1), runs: 'ease' }, T);
  check('an easier run cannot be moved to a day that makes it full again', !moveFits(E, T, d(3), T) && moveFits(E, T, d(1), T) && moveFits(E, d(3), T, T) && moveFits(E, d(3), d(4), T));
  setTrip(E, { from: T, until: d(1), runs: 'rest' }, T); check('nothing moves on to a day with no runs', !moveFits(E, d(3), T, T));
  const m = RUN.plan('marathon', { days: 4, level: 'intermediate', weeklyKm: 6, longest30Km: 3 }).weeks.flatMap(w => w.sessions).filter(x => x.mpKm); check('a short long run with marathon pace still shows that pace', m.every(x => x.blocks.some(b => b.k === 'steady')), m.find(x => !x.blocks.some(b => b.k === 'steady')));
  const J = state('k10', 3); for (const bad of [{ ease: {} }, { trip: {} }, { trip: { from: 1, until: 2 } }, { rest: {} }]) { J.run.realign = bad; realignNow(J, T, {}); dayMode(J, T, T); } check('broken saved answers do not crash the card', true); }

{ // The day's "no hard intervals" safety flag reaches the card itself, not only a line above it.
  const hard = { kind: 'run', key: '1-0', type: 'interval', band: 'interval', title: '3 × 4 min hard', km: 6, blocks: [{ k: 'fast', text: '4 min' }] }, soft = { kind: 'run', key: '1-1', type: 'easy', band: 'easy', title: '5 km easy', km: 5 };
  for (const more of [{}, { level: 'recover' }, { level: 'adjust' }, { rehabLight: 'red' }, { heat: 'extreme' }]) for (const choice of [null, 'keep']) { const r = applyOffer([hard], runOffer({ noHardIntervals: true, ...more }, [hard]), choice), x = r.items[0];
    if (!(r.state === 'auto' && x.band === 'easy' && x.km <= 6 && RV.kindOf(x) === 'easy' && RV.stepsOf(x).every(b => b.k === 'easy'))) check(`no hard intervals: ${JSON.stringify(more)} ${choice}`, false, r); }
  check('no hard intervals today: the hard run is easy at once and cannot be kept hard', true);
  check('an easy run is left alone, and without the flag nothing changes', runOffer({ noHardIntervals: true }, [soft]) === null && runOffer({}, [hard]) === null); }

{ // Women's health and heart limits reach the whole running section (Cycle chat's three gaps, 29 Dec 2026). No new rule: the list is run-guard.js EASY_ONLY.
  const bad = []; let n = 0; for (const id of ['pregnancy.safer', 'postpartum.safer', 'bp-heart.no-max']) { const g = { active: [id] };
    check(`${id}: no sprint or all-out test, while easy running is not stopped`, !!allOutStop({ gate: { exercise: true }, guards: g }) && runStop({ gate: { exercise: true }, guards: g }) === '');
    check(`${id}: today's rule and the shared list agree`, easyOnly(g) && runAdjust({ guards: g }, [{ kind: 'run', type: 'interval', band: 'interval' }]).easy);
    for (const p of Object.keys(RUN.TEMPLATES)) for (const x of allRuns(state(p, RUN.TEMPLATES[p].days.at(-1)))) { n++; const y = easyRuns([x], g)[0], hard = (x.band !== 'easy' && x.type !== 'long') || /strides/i.test(x.title + x.detail); // 29 Dec 2026: strides are fast, so an easy run with strides is eased too
      if (hard ? y.band !== 'easy' || (y.km || 0) > (x.km || 0) || RV.kindOf(y) !== 'easy' || RV.stepsOf(y).some(b => b.k !== 'easy') : y !== x) bad.push([id, p, x.title, y.title]); } }
  check(`every plan, every week: no hard run is left, and nothing gets longer (${n})`, !bad.length && n > 500, bad.slice(0, 4));
  const h = { kind: 'run', key: '1-0', type: 'interval', band: 'interval', title: 'Hard', km: 6 }, none = [h];
  check('with no such limit nothing changes, a run already done stays, and an all-out test is allowed', easyRuns(none, { active: [] }) === none && easyRuns([{ ...h, done: true }], { active: ['pregnancy.safer'] })[0].band === 'interval' && allOutStop({ gate: { exercise: true }, guards: { active: [] } }) === '');
  check('limits that cannot be read stop an all-out test', !!allOutStop({ gate: { exercise: true }, guards: null }));
  const o = runOffer({ lighter: true }, [h]), r = applyOffer([h], o, null).items[0]; check('her own lighter day: the hard run is easy and shorter at once, and no reason is named', o.auto && r.band === 'easy' && r.km < 6 && !/cycle|period|cramp/i.test(JSON.stringify(o)), o);
  check('no lighter day, or an easy run: nothing changes', runOffer({ lighter: false }, [h]) === null && runOffer({ lighter: true }, [{ ...h, band: 'easy', type: 'easy' }]) === null); }

// ---- holiday: only ever less, only on its own days
{ const bad = []; let n = 0; const F = keyAdd(T, 3), U = keyAdd(T, 9);
  for (const id of Object.keys(RUN.TEMPLATES)) for (const runs of ['ease', 'rest']) {
    const S = state(id, RUN.TEMPLATES[id].days.at(-1)); setTrip(S, { from: F, until: U, runs }, T);
    for (const [k, items] of Object.entries(RUN.runningDays(S, NOW, NOW + 20 * 864e5))) realignItems(items, S, k, T).forEach((x, i) => { n++; const o = items[i], on = k >= F && k <= U && o.kind === 'run';
      if (!on && x !== o) bad.push([id, k, 'outside']); if (on && x === o) bad.push([id, k, 'unchanged']); if ((x.km || 0) > (o.km || 0) || (x.mins || 0) > (o.mins || 0) || (x.kind === 'run' && on && x.band !== 'easy') || (on && runs === 'rest' && x.kind !== 'rest')) bad.push([id, k, x.title]); }); }
  check(`every plan, both holiday answers: never more, never outside the dates (${n})`, !bad.length && n > 100, bad.slice(0, 4)); }
{ const S = state('k10', 3), trip = (from, until, runs = 'rest') => setTrip(S, { from, until, runs }, T);
  check('dates that make no sense save nothing', !trip('', '') && !trip(T, keyAdd(T, -1)) && !trip(keyAdd(T, 5), keyAdd(T, 2)) && !trip(T, keyAdd(tripMax(T), 1)) && !trip(T, T, 'more') && !S.run.realign);
  trip(keyAdd(T, -4), keyAdd(T, 2)); check('a start in the past begins today, so no past day changes', S.run.realign.trip.from === T);
  check('the first and last day are both away', dayMode(S, T, T) === 'away' && dayMode(S, keyAdd(T, 2), T) === 'away' && dayMode(S, keyAdd(T, 3), T) === null);
  check('while away the app says so and asks nothing', realignNow(S, T, { planned: [{ day: keyAdd(T, -3) }, { day: keyAdd(T, -2) }] }).kind === 'trip');
  const back = keyAdd(T, 6), planned = [0, 1, 2].map(i => ({ day: keyAdd(T, i), done: false })); check('after it, the runs missed get the usual question: ease back in or carry on', tripNow(S, back) === null && realignNow(S, back, { planned }).kind === 'gap');
  restRuns(S, T); check('feeling unwell on holiday: the rest wins, and the holiday is kept', dayMode(S, keyAdd(T, 8), T) === 'rest' && tripNow(S, T)); undoRealign(S);
  restart(S, 'ease', T); check('easier runs never lift a "no runs" holiday', dayMode(S, T, T) === 'away');
  endTrip(S); check('"I\'m back" ends it', tripNow(S, T) === null && endTrip(S) === null); }
{ const S = state('k10', 3), w = H.hybridWeek({ run: { goal: 'k10', days: 3 }, side: { kind: 'gym', goal: 'general', days: 2 }, priority: 'balanced', week: 3, weekStart: T, S: {} });
  setTrip(S, { from: T, until: keyAdd(T, 6), runs: 'rest' }, T); const r = realignWeek(w, S, T);
  check('the hybrid week: no runs while away, the gym days stay', r.runKm === 0 && r.days.flatMap(d => d.items).filter(x => x.kind === 'gym').length === w.days.flatMap(d => d.items).filter(x => x.kind === 'gym').length); }

// ---- "Not feeling 100%?": the warning signs come first and use the app's own safety check
{ const S = state('k10', 3), today = todayKey(), html = (o, x = {}) => realignHtml(S, o, 'run', { today: T, ...x });
  check('two plan buttons, always both', ['', 'ease', 'gap', 'carried'].every(k => /data-rr="ask"[^>]*>Not feeling 100%\?/.test(html(k ? { kind: k } : null)) && /data-rr="trip"[^>]*>Going on holiday\?/.test(html(k ? { kind: k } : null))));
  check('the first thing asked is the warning signs', realignTap(S, 'ask', today).ask === 'signs' && /Chest pain, fainting/.test(html({ kind: 'signs' })) && realignNow(S, T, { ask: 'signs' }).kind === 'signs');
  const a = realignTap(S, 'sign-exertional', today); check('chest pain or fainting: the doctor hold goes on and urgent help is opened', a.saved && /Chest pain/.test(a.stop) && doctorHold(S));
  realignTap(S, 'sign-fever', today); check('a fever marks today as ill and never lifts the doctor hold', feverOn(S, today) && doctorHold(S));
  check('on an ill day "easier runs" is not offered', realignNow(S, today, { ask: true }).easier === false && !/data-rr="ease"/.test(html(realignNow(S, today, { ask: true }))));
  const G = state('k10', 3); check('otherwise: rest, easier or not now', ['rest', 'ease', 'keep'].every(k => html(realignNow(G, T, { ask: true })).includes(`data-rr="${k}"`)));
  const bad = realignTap(G, 'trip-rest', T, null, { from: '', until: '' }); check('a holiday with no dates says so and saves nothing', bad.keep && bad.say && !bad.saved && !G.run.realign);
  G.profile.travel = { kind: 'hotel', until: noon(keyAdd(T, 7)) }; check('travel already set for the gym fills in the end date', realignHtml(G, { kind: 'tripAsk' }, 'run', { today: T }).includes(`value="${keyAdd(T, 7)}"`)); }

// ---- times, dates and words
{ const f = RV.finishTimes(RUN.predict(5000, 1500), 5000), near = f.find(x => x.id === 'k10');
  check('every finish time is a range', f.length === 4 && f.every(x => /\d.*–.*\d/.test(x.text)), f);
  check('10 km from a 25:00 5 km: about 51–55 min', near.text === '51–55 min', near);
  check('hours read as hours', RV.rangeText(3500, 3700) === '58 min – 1 h 02' && RV.rangeText(6900, 7300) === '1 h 55 – 2 h 02', [RV.rangeText(3500, 3700), RV.rangeText(6900, 7300)]);
  check('no test, no times', RV.finishTimes(null, 5000).length === 0); }
check('before, on and after the plan, by calendar day', RV.planState(noon(T), 2, noon(keyAdd(T, -1))) === 'before' && RV.planState(noon(T) + 6 * 36e5, 2, noon(T) - 11 * 36e5) === 'on' && RV.planState(noon(T), 2, noon(keyAdd(T, 13))) === 'on' && RV.planState(noon(T), 2, noon(keyAdd(T, 14))) === 'after');
{ const S = state('k10', 3), days = weeksOf(S).flatMap(w => w.days), nx = RV.nextRuns(days, T); check('the next runs: three, in order, after today, not done', nx.length === 3 && nx.every((r, i) => r.day.key > (i ? nx[i - 1].day.key : T))); }
check('each plan says who it is for by what they can do', RV.startLine('k10', RUN.TEMPLATES.k10) === 'For you if you already run about 18 km a week.' && RV.startLine('sprint', RUN.TEMPLATES.sprint) === '');
console.log(fails ? `\n${fails} failed` : '\nall passed'); process.exit(fails ? 1 : 0);
