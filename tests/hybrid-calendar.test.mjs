// Hybrid calendar: weekly preferences, run-count normalisation and the deterministic 7-day solver.
// QK's complete brief (13 Dec 2026), section 4. Synthetic data only. Run: node tests/hybrid-calendar.test.mjs
import * as H from '../js/hybrid.js';
import * as A from '../js/run-adapter.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };
const all = w => w.days.flatMap(d => d.items);
const active = w => w.days.filter(d => d.items.length).length;
const show = w => (w.ok ? w.days.map(d => d.items.map(s => `${s.kind === 'gym' ? s.area + (s.trunk ? '+trunk' : '') : s.type}${s.hard ? '!' : ''}`).join('+') || '-').join(' | ') : 'CONFLICT ' + w.conflict?.message);
const sets = items => items.reduce((a, it) => a + (+it[1] || 0), 0);
const MON = '2026-12-14';

/* ---------- 1. Calendar boundary and versioned preferences ---------- */
check('Sunday-zero ↔ Monday-zero: one conversion, round trip for every day', [0, 1, 2, 3, 4, 5, 6].every(d => H.toSun0(H.toMon0(d)) === d && H.toMon0(H.toSun0(d)) === d) && H.toMon0(0) === 6 && H.toMon0(1) === 0 && H.toSun0(6) === 0);
check('Monday of a local date, and the 7 dates of its week', H.mondayOf('2026-12-13') === '2026-12-07' && H.mondayOf('2026-12-14') === MON && H.weekDates(MON).join() === '2026-12-14,2026-12-15,2026-12-16,2026-12-17,2026-12-18,2026-12-19,2026-12-20');
check('week dates cross a month and a year on calendar dates', H.weekDates('2026-12-28')[6] === '2027-01-03');
const P0 = H.weekPrefs({});
check('preferences are versioned, with every day free, no locks and no doubles by default', P0.v === H.PREFS_VERSION && P0.available.every(Boolean) && !P0.rest.length && !P0.doubles.length && P0.activeDays === null && !P0.runDays.must.length);
const P1 = H.weekPrefs({ activeDays: 5, blocked: [3], runDays: { must: [1], prefer: [1, 5] }, rest: [6], minutes: [45], doubles: [2, 2, 9], longDay: 5, fixed: [{ dow: 0, title: 'Club run', hard: false }] });
check('preferences: blocked wins over available, must wins over prefer, bad days dropped', !P1.available[3] && P1.blocked.includes(3) && P1.runDays.prefer.join() === '5' && P1.doubles.join() === '2' && P1.minutes[0] === 45 && P1.minutes[1] === null && P1.fixed[0].fixed === 0);

/* ---------- 2. Candidates: exact run counts on every branch ---------- */
let countBad = [], easyBad = [], beginnerBad = [];
for (const g of A.RUN_GOALS) for (const n of [1, 2, 3, 4, 5, 6]) for (const week of [1, 2, 4, 8, 9, 10, 12, 16]) for (const level of [null, 'beginner', 'returning', 'prepared']) {
  const r = A.runWeek(g.id, { days: n, week, level });
  if (r.sessions.length !== n) countBad.push(`${g.id} n${n} w${week} ${level}: ${r.sessions.length}`);
  if (!r.sessions.some(s => ['easy', 'long', 'runwalk'].includes(s.type))) easyBad.push(`${g.id} n${n} w${week}`);
  if (level === 'beginner' && r.sessions.some(s => s.hard)) beginnerBad.push(`${g.id} n${n} w${week}`);
}
check('requested N runs give exactly N run entries: every goal, 1–6 runs, build, easy and taper weeks, every level', !countBad.length, countBad.slice(0, 4).join('; '));
check('the only easy run is never dropped to meet a count', !easyBad.length, easyBad.slice(0, 4).join('; '));
check('beginners never get a hard session, even when intervals are asked for', !beginnerBad.length && !A.runWeek('k10', { days: 3, level: 'beginner', intensity: 'intervals' }).sessions.some(s => s.hard), beginnerBad.slice(0, 3).join('; '));
const sp2 = A.runWeek('speed', { days: 2, week: 1 });
check('speed with two runs: two entries, one sprint and one easy run (was three)', sp2.sessions.length === 2 && sp2.sessions.filter(s => s.type === 'sprint').length === 1 && sp2.sessions.some(s => s.type === 'easy') && sp2.fit.removed.length === 1);
const one = A.runWeek('marathon', { days: 1, week: 3 });
check('a single run is one easy base session', one.sessions.length === 1 && !one.sessions[0].hard && one.sessions[0].type === 'easy');
check('extra and missing candidates are listed, not hidden', A.runWeek('k10', { days: 6 }).fit.added.length === 1 && A.runWeek('k10', { days: 2 }).fit.removed.length === 1 && A.runWeek('k10', { days: 3 }).fit.before === 3);
check('no history (no test run, no weekly km): still exact', A.runWeek('half', { days: 4, week: 1, vdot: null }).sessions.length === 4);
check('stateful engine branch: exact counts too', [2, 3, 4].every(n => { const r = A.runWeek('k10', { days: n, week: 2, S: { profile: {} } }); return r.sessions.length === n; }));
check('a returning runner gets easy running unless intervals are asked for', !A.runWeek('k10', { days: 2, level: 'returning' }).sessions.some(s => s.hard) && A.runWeek('k10', { days: 2, level: 'returning', intensity: 'intervals' }).sessions.some(s => s.hard));

/* ---------- 3. The reproduced failure from the brief ---------- */
for (const g of A.RUN_GOALS) {
  const w = H.hybridWeek({ run: { goal: g.id, days: 2 }, side: { kind: 'gym', goal: 'strength', days: 3 }, priority: 'balanced', week: 1, S: {} });
  const runs = all(w).filter(s => s.kind === 'run').length;
  check(`${g.id}: 2 runs + 3 lifts → five sessions on five different dates, no double, exactly 2 runs`, w.ok && active(w) === 5 && all(w).length === 5 && runs === 2 && w.days.every(d => d.items.length <= 1), show(w));
}

/* ---------- 4. The required example ---------- */
const ex = (level, intensity, prefs) => H.hybridWeek({ run: { goal: 'k10', days: 2, level, intensity }, side: { kind: 'gym', goal: 'general', days: 3 }, priority: 'run', week: 1, prefs, weekStart: MON });
const r1 = ex('returning', null, { activeDays: 5, runDays: [1, 5], rest: [3, 6], doubles: [] });
const D = r1.days;
check('returning runner: Mon upper, Tue easy run, Wed lower strength, Thu rest, Fri upper and trunk, Sat longer easy run, Sun rest',
  r1.ok && D[0].items.length === 1 && D[0].items[0].kind === 'gym' && D[0].items[0].area === 'upper' && !D[0].items[0].trunk
  && D[1].items.length === 1 && D[1].items[0].type === 'easy' && !D[1].items[0].hard
  && D[2].items.length === 1 && D[2].items[0].kind === 'gym' && D[2].items[0].legs === 'heavy'
  && !D[3].items.length
  && D[4].items.length === 1 && D[4].items[0].area === 'upper' && D[4].items[0].trunk && D[4].items[0].items.some(it => it[0] === 'plank')
  && D[5].items.length === 1 && D[5].items[0].type === 'long' && !D[5].items[0].hard
  && !D[6].items.length, show(r1));
check('the example: five dates, five sessions, no doubles, and the dates are the real calendar dates', active(r1) === 5 && all(r1).length === 5 && D[0].date === MON && D[6].date === '2026-12-20');
check('the example says why for each day, and that the run days were pinned', r1.days.every(d => d.why.length) && /pinned/.test(D[1].why.join()));
const r2 = ex('prepared', 'intervals', { activeDays: 5, runDays: [1, 5], rest: [2, 6], longDay: 5 });
check('prepared runner, intervals, rest Wed: Tue intervals and heavy legs on Thursday, away from the hard run', r2.ok && r2.days[1].items[0]?.type === 'interval' && r2.days[3].items[0]?.legs === 'heavy' && !r2.days[2].items.length && !r2.days[0].items.some(s => s.legs === 'heavy') && !r2.days[4].items.some(s => s.legs === 'heavy'), show(r2));
const r3 = ex('prepared', 'intervals', { activeDays: 5, runDays: [1, 5], rest: [3, 6], longDay: 5 });
check('prepared runner, intervals, rest locked Thu: no silent override, an explicit conflict instead', !r3.ok && r3.conflict && !all(r3).length && /Thursday/.test(r3.conflict.message), show(r3));
check('…with the smallest choices: free Thursday, an easy run, or a double', r3.conflict.choices.length >= 2 && r3.conflict.choices.some(c => c.id === 'unrest-3') && r3.conflict.choices.some(c => /easy/.test(c.label)));
const fixedW = H.hybridWeek({ run: { goal: 'k10', days: 2, level: 'prepared', intensity: 'intervals' }, side: { kind: 'gym', goal: 'general', days: 3 }, priority: 'run', week: 1, prefs: { activeDays: 5, runDays: [1, 5], longDay: 5, ...r3.conflict.choices.find(c => c.id === 'unrest-3').prefs, rest: [6] } });
check('accepting "train on Thursday" gives Thursday legs', fixedW.ok && fixedW.days[3].items.some(s => s.legs === 'heavy'), show(fixedW));
const keep = ex('prepared', 'intervals', { activeDays: 5, runDays: [1, 5], rest: [3, 6], longDay: 5 });
const withLast = H.hybridWeek({ run: { goal: 'k10', days: 2, level: 'prepared', intensity: 'intervals' }, side: { kind: 'gym', goal: 'general', days: 3 }, priority: 'run', week: 1, prefs: { activeDays: 5, runDays: [1, 5], rest: [3, 6], longDay: 5 }, lastValid: r1 });
check('if impossible, the last valid plan stays, with the conflict attached', !keep.ok && withLast.ok === false && withLast.stale && withLast.days[4].items[0]?.trunk && withLast.conflict);

/* ---------- 5. Counts the person picks ---------- */
const six = H.hybridWeek({ run: { goal: 'k10', days: 3 }, side: { kind: 'gym', goal: 'general', days: 3 }, week: 1, prefs: { activeDays: 5, blocked: [3, 6] } });
check('six sessions on five available days: the brief\'s message, nothing dropped', !six.ok && /^Your five available days cannot hold six separate sessions\. Add a day, allow a double on \w+day, or choose five sessions\.$/.test(six.conflict.message), six.conflict?.message);
check('…and each choice is a change the person can accept', six.conflict.choices.length === 3 && six.conflict.choices.every(c => c.prefs || c.session));
const dblDay = six.conflict.choices.find(c => c.id.startsWith('double-')).prefs;
const sixOk = H.hybridWeek({ run: { goal: 'k10', days: 3 }, side: { kind: 'gym', goal: 'general', days: 3 }, week: 1, prefs: { activeDays: 5, blocked: [3, 6], ...dblDay }, weekStart: MON });
check('allowing that double gives six sessions, on five dates, the double only on the named day', sixOk.ok && all(sixOk).length === 6 && active(sixOk) === 5 && sixOk.days.every(d => d.items.length === 1 || !d.items.length || dblDay.doubles.includes(d.dow)), show(sixOk));
check('two sessions on one date get two different ids; every id is dated and unique', (ids => new Set(ids).size === ids.length && ids.every(i => /^2026-12-\d\d-\d-(run|gym)$/.test(i)))(all(sixOk).map(s => s.id)) && sixOk.days.some(d => d.items.length === 2 && d.items[0].id !== d.items[1].id && d.items[0].id.slice(0, 10) === d.items[1].id.slice(0, 10)));
const few = H.hybridWeek({ run: { goal: 'k10', days: 2 }, side: { kind: 'gym', goal: 'general', days: 2 }, week: 1, prefs: { activeDays: 5 } });
check('five days but four sessions: say so, offer four days or a session more', !few.ok && /five days but have four sessions/.test(few.conflict.message));
for (const [rd, gd] of [[2, 3], [3, 2]]) for (const goal of ['k10', 'half', 'general', 'speed', 'marathon']) for (const gg of ['strength', 'muscle', 'general']) for (const week of [1, 2, 4]) {
  const w = H.hybridWeek({ run: { goal, days: rd }, side: { kind: 'gym', goal: gg, days: gd }, week, prefs: { activeDays: 5 } });
  const ok = w.ok && active(w) === 5 && all(w).filter(s => s.kind === 'run').length === rd && all(w).filter(s => s.kind === 'gym').length === gd && w.days.every(d => d.items.length <= 1) && !H.violations(w).length;
  if (!ok) check(`${gd} gym + ${rd} runs on five dates: ${goal}/${gg} week ${week}`, false, show(w) + ' ' + H.violations(w).join());
}
check('3 gym + 2 runs and 2 gym + 3 runs on five dates: every goal, gym goal and week (90 weeks) keeps the counts and the rules', fails === 0);
const single = H.hybridWeek({ run: { goal: 'k10', days: 1 }, side: { kind: 'gym', goal: 'strength', days: 3 }, week: 2, prefs: { activeDays: 4 } });
check('a single easy run option: one easy run, three lifts, four dates', single.ok && all(single).filter(s => s.kind === 'run').length === 1 && all(single).find(s => s.kind === 'run').type === 'easy' && active(single) === 4, show(single));
const pinR = H.hybridWeek({ run: { goal: 'k10', days: 3 }, side: { kind: 'gym', goal: 'general', days: 2 }, week: 1, prefs: { activeDays: 5, runDays: [0, 1, 2, 3] } });
check('pinning more run days than runs: an explicit conflict', !pinR.ok && /pinned four run days but chose three runs/.test(pinR.conflict.message));

/* ---------- 6. Locks, limits, fixed events, boundary, determinism ---------- */
let lockBad = [];
for (const rest of [[0], [2, 5], [3, 6]]) for (const doubles of [[], [1]]) for (const ad of [4, 5]) for (const [rd, gd] of [[2, 2], [2, 3], [3, 2]]) {
  const w = H.hybridWeek({ run: { goal: 'half', days: rd }, side: { kind: 'gym', goal: 'strength', days: gd }, week: 2, prefs: { activeDays: ad, rest, doubles } });
  if (!w.ok) { if (!w.conflict?.choices?.length) lockBad.push(`no choices ${rest} ${doubles} ${ad}`); continue; }
  if (rest.some(d => w.days[d].items.length)) lockBad.push(`rest filled ${rest}`);
  if (w.days.some(d => d.items.length > 1 && !doubles.includes(d.dow))) lockBad.push(`unauthorised double ${show(w)}`);
  if (active(w) !== ad) lockBad.push(`active ${active(w)} ≠ ${ad}`);
  if (all(w).length !== rd + gd) lockBad.push('lost session');
}
check('rest locks are never filled, doubles only on named dates, active dates exact, no session lost (or a conflict with choices)', !lockBad.length, lockBad.slice(0, 3).join('; '));
const lim = H.hybridWeek({ run: { goal: 'k10', days: 2 }, side: { kind: 'gym', goal: 'general', days: 3 }, week: 1, prefs: { minutes: [30, 30] } });
check('per-day minute limits: no lift on a 30-minute Monday or Tuesday', lim.ok && ![0, 1].some(d => lim.days[d].items.some(s => s.kind === 'gym')), show(lim));
const lim2 = H.hybridWeek({ run: { goal: 'k10', days: 2 }, side: { kind: 'gym', goal: 'strength', days: 3 }, week: 1, prefs: { minutes: [30, 30] } });
check('…and when the limits leave no safe layout, a conflict with choices rather than a skipped session', lim2.ok || lim2.conflict.choices.length > 0);
const ev = H.hybridWeek({ run: { goal: 'general', days: 2 }, side: { kind: 'gym', goal: 'general', days: 2 }, week: 1, prefs: { fixed: [{ dow: 2, title: 'Club spin class', hard: true, minutes: 50 }] } });
check('fixed events sit on their day first; nothing else that day; hard days still apart', ev.ok && ev.days[2].items.length === 1 && ev.days[2].items[0].title === 'Club spin class' && !ev.days[1].items.some(s => s.hard) && !ev.days[3].items.some(s => s.hard), show(ev));
const prefer = H.hybridWeek({ run: { goal: 'general', days: 2 }, side: { kind: 'gym', goal: 'general', days: 2 }, week: 1, prefs: { runDays: { prefer: [0, 3] } } });
check('"prefer" run days are used when the rules allow', prefer.ok && prefer.days[0].items.some(s => s.kind === 'run') && prefer.days[3].items.some(s => s.kind === 'run'), show(prefer));
const sunHard = { days: [{ items: [] }, { items: [] }, { items: [] }, { items: [] }, { items: [] }, { items: [] }, { items: [{ kind: 'run', type: 'interval', hard: true }] }] };
const bnd = H.hybridWeek({ run: { goal: 'k10', days: 2, level: 'prepared' }, side: { kind: 'gym', goal: 'strength', days: 3 }, week: 1, prevWeek: sunHard });
check('Sunday → Monday: after a hard Sunday last week, Monday is not hard', bnd.ok && !bnd.days[0].items.some(s => s.hard), show(bnd));
const rep = H.hybridWeek({ run: { goal: 'k10', days: 2 }, side: { kind: 'gym', goal: 'strength', days: 3 }, week: 1 });
check('repeating weeks: Sunday and the next Monday are never both hard', !(rep.days[6].items.some(s => s.hard) && rep.days[0].items.some(s => s.hard)));
const again = H.hybridWeek({ run: { goal: 'k10', days: 2 }, side: { kind: 'gym', goal: 'strength', days: 3 }, week: 1 });
check('deterministic: the same choices give the same week and revision', show(rep) === show(again) && rep.revision === again.revision);
const moved = H.hybridWeek({ run: { goal: 'k10', days: 2 }, side: { kind: 'gym', goal: 'strength', days: 3 }, week: 1, prefs: { previous: rep.placement } });
check('a re-plan with the last accepted layout keeps every session where it was', show(moved) === show(rep));

/* ---------- 7. Easier and taper weeks change the prescription ---------- */
const build = H.gymSessions('strength', 3, {}), easy = H.gymSessions('strength', 3, { deload: true }), tap = H.gymSessions('strength', 3, { taper: true });
check('deload: fewer actual sets on every lift (not only the words)', build.every((s, i) => sets(easy[i].items) < sets(s.items)) && easy[0].items[0][1] < build[0].items[0][1]);
check('taper: about half the sets', sets(tap[0].items) <= Math.ceil(sets(build[0].items) / 2) + tap[0].items.length);
const wk3 = H.hybridWeek({ run: { goal: 'half', days: 3 }, side: { kind: 'gym', goal: 'strength', days: 2 }, week: 3 });
const wk4 = H.hybridWeek({ run: { goal: 'half', days: 3 }, side: { kind: 'gym', goal: 'strength', days: 2 }, week: 4 });
const gSets = w => all(w).filter(s => s.kind === 'gym').reduce((a, s) => a + sets(s.items), 0);
check('lighter week 4: fewer gym sets and less running than week 3', wk4.deload && gSets(wk4) < gSets(wk3) && wk4.runKm < wk3.runKm, `${gSets(wk3)}→${gSets(wk4)} sets, ${wk3.runKm}→${wk4.runKm} km`);
const pre = H.hybridWeek({ run: { goal: 'k10', days: 3 }, side: { kind: 'gym', goal: 'strength', days: 2 }, week: 7 }), tw = H.hybridWeek({ run: { goal: 'k10', days: 3 }, side: { kind: 'gym', goal: 'strength', days: 2 }, week: 10 });
check('taper week: fewer gym sets and shorter runs than a build week', tw.taper && gSets(tw) < gSets(pre) && tw.runKm < pre.runKm, `${gSets(pre)}→${gSets(tw)}, ${pre.runKm}→${tw.runKm}`);
const adjDay = r2.days.findIndex(d => d.items.some(s => s.hard && s.kind === 'gym')), adj = H.adjustDay(r2, adjDay, 'adjust');
check('readiness "lighter": the sets drop by one, not just the title', sets(adj.week.days[adjDay].items.find(s => s.kind === 'gym').items) < sets(r2.days[adjDay].items.find(s => s.kind === 'gym').items));
const rec = H.adjustDay(r1, 2, 'recover');
check('readiness "recover" in a calendar week: no rest day filled, no surprise double', rec.week.days.every((d, i) => d.items.length <= 1 || i === 2) && !rec.week.days[3].items.length && !rec.week.days[6].items.length);

/* ---------- 8. The UI reads the same week (list, gymFor, todayGym) ---------- */
globalThis.document = { addEventListener() {}, getElementById: () => ({}), querySelector: () => null, head: { appendChild() {} }, createElement: () => ({}) };
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem() {} };
const U = await import('../js/hybrid-ui.js');
const hy = { startedAt: Date.now(), run: { goal: 'k10', days: 2, level: 'returning' }, side: { kind: 'gym', goal: 'general', days: 3 }, priority: 'run', prefs: { activeDays: 5, runDays: [1, 5], rest: [3, 6] } };
U.initHybrid({ S: { hybrid: hy } });
const cw = U.currentWeek().w;
check('the Training list is the solver\'s week (dated, same layout as the required example)', show(cw) === show(r1) && H.weekOrder(cw)[0].date === H.isoDate(Date.now()) && H.weekOrder(cw)[6].date === H.addDaysIso(H.isoDate(Date.now()), 6)); // 23 Dec 2026 (build 2), deliberate: the week is dated from the plan's start date (QK's rolling week), not from Monday
check('gymFor(day) returns that day\'s session from the same week, for every day', cw.days.every(d => (U.gymFor(d.dow)?.name || null) === (d.items.find(s => s.kind === 'gym')?.title || null)));
const td = H.toMon0(new Date().getDay());
check('todayGym is gymFor(today)', (U.todayGym()?.name || null) === (U.gymFor(td)?.name || null));

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
