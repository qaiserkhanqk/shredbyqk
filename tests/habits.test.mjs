// Habits QK assigns: cleaning, applying, ticking, steps auto-tick, 7-day stats and streak, reminder timing.
// Run: node tests/habits.test.mjs
import * as H from '../js/habits.js';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const D = 864e5, now = new Date(2026, 11, 5, 21, 0).getTime();
const k = d => H.dayKey(now - d * D);

check('steps clamped and rounded', H.cleanHabit({ id: 's', kind: 'steps', target: 123456 }).target === 30000 && H.cleanHabit({ id: 's', kind: 'steps', target: 8040 }).target === 8000);
check('bad bed time falls back to 23:00', H.cleanHabit({ id: 'b', kind: 'bed', target: '25:99' }).target === '23:00');
check('custom habit needs words; HTML stripped', H.cleanHabit({ id: 'c', kind: 'custom', label: '' }) === null && H.cleanHabit({ id: 'c', kind: 'custom', label: '<b>Stretch</b> 5 min' }).label === 'bStretch/b 5 min');
check('unknown kind dropped', H.cleanHabit({ id: 'x', kind: 'fly' }) === null);
check('labels read plainly', H.habitLabel({ kind: 'steps', target: 8000 }) === 'Walk 8,000 steps' && H.habitLabel({ kind: 'water', target: 2.5 }) === 'Drink 2.5 litres of water' && H.habitLabel({ kind: 'protein', target: null }) === 'Hit your protein target');
const nine = Array.from({ length: 9 }, (_, i) => ({ id: 'c' + i, kind: 'custom', label: 'x' + i }));
check('at most 8 habits, duplicates removed', H.cleanAssignment({ habits: [...nine, nine[0]] }).habits.length === 8 && H.cleanAssignment({ habits: [nine[0], nine[0]] }).habits.length === 1);

// Applying an assignment
const a1 = { habits: [{ id: 'steps', kind: 'steps', target: 8000 }, { id: 'bed', kind: 'bed', target: '23:00' }], note: 'Small wins', at: new Date(now - 3 * D).toISOString() };
let st = H.applyAssignment(null, a1, now - 3 * D);
check('first assignment: habits start that day, reminder off', st.list.length === 2 && st.list[0].since === k(3) && st.remind.on === false && st.note === 'Small wins');
check('same assignment again: no change', H.applyAssignment(st, a1, now) === null);
st.log = { [k(1)]: { bed: true } }; st.remind = { on: true, time: '20:00' };
const a2 = { habits: [{ id: 'bed', kind: 'bed', target: '22:30' }, { id: 'water', kind: 'water', target: 3 }], at: new Date(now - D).toISOString() };
const st2 = H.applyAssignment(st, a2, now);
check('newer assignment: kept habit keeps its start day, new one starts today; log and reminder kept', st2.list.find(h => h.id === 'bed').since === k(3) && st2.list.find(h => h.id === 'water').since === k(0) && st2.log[k(1)].bed && st2.remind.on);

// Ticking and steps
let log = H.toggle({}, k(0), 'bed');
check('tick then untick', log[k(0)].bed === true && !H.toggle(log, k(0), 'bed')[k(0)]);
const steps = { [k(0)]: 9100, [k(1)]: 4000 };
check('steps habit done when the day\'s steps reach the target', H.isDone({ id: 'steps', kind: 'steps', target: 8000 }, k(0), {}, { steps }) && !H.isDone({ id: 'steps', kind: 'steps', target: 8000 }, k(1), {}, { steps }));
const auto = H.autoTick(st, steps, now);
check('autoTick writes the steps tick into the log (so the coach sees it)', auto.ticked.join() === 'steps' && auto.store.log[k(0)].steps === 'steps');
check('autoTick twice: nothing new', H.autoTick(auto.store, steps, now).ticked.length === 0);
const td = H.today(auto.store, { now, steps });
check('today: steps shown as done by the app, bed not done', td.find(h => h.id === 'steps').done && td.find(h => h.id === 'steps').auto && !td.find(h => h.id === 'bed').done && td.find(h => h.id === 'steps').stepsToday === 9100);

// Stats: 7 days, only days since assigned
const list = [{ id: 'a', kind: 'custom', label: 'A', since: k(13) }, { id: 'b', kind: 'custom', label: 'B', since: k(2) }];
log = {}; for (const d of [0, 1, 2, 3, 5]) log = H.toggle(log, k(d), 'a'); for (const d of [1, 2]) log = H.toggle(log, k(d), 'b');
const s = H.habitStats(list, log, { now });
check('per habit: A 5 of 7, B 2 of 3 (only since it was set)', s.per[0].done === 5 && s.per[0].possible === 7 && s.per[1].done === 2 && s.per[1].possible === 3, JSON.stringify(s.per.map(x => [x.done, x.possible])));
check('overall 7 of 10 = 70%', s.done === 7 && s.possible === 10 && s.rate === 70);
check('streak: 3 full days (B only counts from its start), today unfinished doesn\'t break it → 3', s.streak === 3, String(s.streak));
// Changed 12 Dec 2026 (review: silence is not failure): a yes/no habit with no tick is unknown, not missed.
check('un-ticked days of a yes/no habit listed as unknown for the coach, not missed', s.per[0].unknownDays.join() === [k(6), k(4)].join() && !s.per[0].missedDays.length, JSON.stringify(s.per[0]));
{ const st = H.habitStats([{ id: 'st', kind: 'steps', target: 8000, since: k(13) }], {}, { now, steps: { [k(0)]: 9000, [k(1)]: 3000 } });
  // 13 Dec 2026 review (mind.md M06): days with no step reading are unknown, not missed; only k(1) (3,000 steps) is a miss.
  check('a measured habit (steps) can say not reached', st.per[0].missedDays.join() === k(1) && st.per[0].unknownDays.length === 5 && !st.per[0].unknownDays.includes(k(1)), JSON.stringify(st.per[0])); }
{ const auto = H.habitStats([{ id: 'st', kind: 'steps', target: 8000, since: k(13) }], H.toggle({}, k(0), 'st'), { now, steps: { [k(0)]: 9000 } });
  check('an automatic step entry plus a manual tick count once', auto.per[0].doneDays.filter(d => d === k(0)).length === 1 && auto.per[0].done === 1); }
{ const pz = [{ from: k(5), to: k(3) }], sp = H.habitStats(list, log, { now, pauses: pz });
  check('travel pause: paused days leave done/possible, earlier progress kept', sp.per[0].possible === 4 && sp.per[0].done === 3, JSON.stringify(sp.per[0]));
  const full = {}; let L2 = {}; for (const d of [0, 1, 2, 6]) L2 = H.toggle(L2, k(d), 'a');
  const one = [{ id: 'a', kind: 'custom', label: 'A', since: k(13) }];
  check('travel pause: the streak skips paused days instead of breaking', H.habitStats(one, L2, { now, pauses: [{ from: k(5), to: k(3) }] }).streak === 4 && H.habitStats(one, L2, { now }).streak === 3);
  const st2 = H.resume(H.pause({ list: one }, k(5)), k(2));
  check('pause then resume: the pause ends the day before', st2.pauses.length === 1 && st2.pauses[0].to === k(3), JSON.stringify(st2.pauses)); }
check('no habits: rate null', H.habitStats([], {}, { now }).rate === null);

// Sync and reminders
const big = { list, log: { [k(20)]: { a: true }, [k(1)]: { a: true } }, at: 'x' };
check('forSync keeps only the last 14 days', Object.keys(H.forSync(big, now).log).join() === k(1));
check('forSync: nothing to send without habits', H.forSync({ list: [] }, now) === null);
check('reminderAt parses HH:MM', JSON.stringify(H.reminderAt('07:30')) === '{"hour":7,"minute":30}' && H.reminderAt('7pm') === null);
const rs = { list, log: {}, remind: { on: true, time: '20:00' } };
check('in-app reminder due after the time with habits left', H.reminderDue(rs, { now }));
check('…not before the time', !H.reminderDue(rs, { now: new Date(2026, 11, 5, 19, 0).getTime() }));
check('…not twice the same day', !H.reminderDue({ ...rs, remind: { ...rs.remind, shown: k(0) } }, { now }));
check('…not when everything is done', !H.reminderDue({ ...rs, log: { [k(0)]: { a: true, b: true } } }, { now }));
check('…not when switched off', !H.reminderDue({ ...rs, remind: { on: false, time: '20:00' } }, { now }));

// Protein habit ticks itself from the food log (S.food.log), against QK's number or the app's protein target.
const at = (d, h) => { const x = new Date(now - d * D); x.setHours(h, 0, 0, 0); return x.getTime(); };
const flog = [{ at: at(0, 8), protein: 40 }, { at: at(0, 13), protein: 55.5 }, { at: at(0, 20), protein: 45 }, { at: at(1, 13), protein: 60 }, { at: at(0, 9) }, { protein: 99 }];
const pbd = H.proteinByDay(flog);
check('proteinByDay sums grams per day, skips rows without time or protein', pbd[k(0)] === 140.5 && pbd[k(1)] === 60 && Object.keys(pbd).length === 2, JSON.stringify(pbd));
check('proteinByDay: missing log → {}', JSON.stringify(H.proteinByDay(undefined)) === '{}' && JSON.stringify(H.proteinByDay(null)) === '{}');
const ph = { id: 'protein', kind: 'protein', target: null, since: k(6) }, ph130 = { ...ph, target: 130 };
check('protein habit with no number uses the app target', H.autoHit(ph, k(0), { protein: pbd, proteinTarget: 140 }) && !H.autoHit(ph, k(0), { protein: pbd, proteinTarget: 150 }));
check('QK\'s number wins over the app target', H.autoHit(ph130, k(0), { protein: pbd, proteinTarget: 200 }));
check('no target anywhere → never auto (no-op)', !H.autoHit(ph, k(0), { protein: pbd }) && !H.autoHit(ph, k(0), {}));
check('no food log → never auto (no-op)', !H.autoHit(ph130, k(0), { proteinTarget: 130 }) && !H.autoHit(ph130, k(0), { protein: undefined }));
const pst = { list: [ph130, { id: 'steps', kind: 'steps', target: 8000, since: k(6) }], log: {} };
const pa = H.autoTick(pst, { protein: pbd, steps: { [k(0)]: 9000 } }, now);
check('autoTick writes "food" for protein and "steps" for steps', pa.store.log[k(0)].protein === 'food' && pa.store.log[k(0)].steps === 'steps' && pa.ticked.join() === 'protein,steps', JSON.stringify(pa.store.log));
check('old call style (steps map) still works', H.autoTick(pst, { [k(0)]: 9000 }, now).ticked.join() === 'steps');
const pt = H.today(pa.store, { now, protein: pbd });
check('today(): protein shows grams and goal, marked as ticked by the app', pt[0].done && pt[0].auto && pt[0].proteinToday === 141 && pt[0].proteinGoal === 130, JSON.stringify(pt[0]));
const less = H.autoTick(pa.store, { protein: { [k(0)]: 90 }, steps: { [k(0)]: 9000 } }, now);
check('a deleted meal drops it under: the app takes its own tick back', less.unticked.join() === 'protein' && !less.store.log[k(0)].protein && less.store.log[k(0)].steps === 'steps', JSON.stringify(less));
const manual = { ...pst, log: H.toggle({}, k(0), 'protein') };
check('manual tick still works under target, and the app never removes it', H.isDone(ph130, k(0), manual.log, { protein: { [k(0)]: 20 } }) && H.autoTick(manual, { protein: { [k(0)]: 20 } }, now).store.log[k(0)].protein === true);
check('manual untick works when not reached', !H.isDone(ph130, k(0), H.toggle(manual.log, k(0), 'protein'), { protein: { [k(0)]: 20 } }));
const pstat = H.habitStats([ph130], { [k(1)]: { protein: true } }, { now, protein: pbd });
check('7-day stats count food-log days and taps', pstat.per[0].done === 2 && pstat.per[0].possible === 7, JSON.stringify(pstat.per[0]));

if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('habits: all pass');
