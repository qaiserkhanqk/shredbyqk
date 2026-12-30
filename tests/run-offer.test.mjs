// Today's run as a concrete changed session (js/run-offer.js), the rolling hybrid week (js/hybrid.js) and the
// 3-hour gap note (js/running.js). Build 2, 23 Dec 2026.
import assert from 'node:assert/strict';
import { runOffer, changedSession, applyOffer, easyRuns, choose, choiceToday, OFFER } from '../js/run-offer.js';
import * as H from '../js/hybrid.js';
import * as R from '../js/running.js';

let n = 0; const t = (name, f) => { f(); n++; };
const hard = { kind: 'run', key: '3-1', title: 'Intervals 6 × 800 m', detail: '6 × 800 m at 5K pace', km: 8, band: 'interval', type: 'intervals' };
const easy = { kind: 'run', key: '3-0', title: 'Easy run', detail: 'Easy pace', km: 5, band: 'easy', type: 'easy' };
const long = { kind: 'run', key: '3-2', title: 'Long run', detail: 'Easy pace', km: 14, band: 'easy', type: 'long' };

t('nothing to read: no offer', () => {
  assert.equal(runOffer({}, [hard]), null);
  assert.equal(runOffer({ level: 'go' }, [easy]), null);
  assert.equal(runOffer({ level: 'adjust' }, []), null); // a rest day
});

t('a poor check-in OFFERS a concrete lighter run; it is not applied until she accepts', () => {
  const o = runOffer({ level: 'adjust' }, [hard]);
  assert.equal(o.reason, 'adjust'); assert.equal(o.auto, false);
  assert.equal(o.pairs.length, 1);
  assert.equal(o.pairs[0].before.title, hard.title); assert.equal(o.pairs[0].before.size, '8 km');
  assert.equal(o.pairs[0].after.km, 6.8);                    // 8 km × 0.85
  assert.match(o.pairs[0].after.title, /Easy run, 6\.8 km/);
  assert.ok(o.accept && o.keep);
  const ask = applyOffer([hard], o, null);
  assert.equal(ask.state, 'ask'); assert.deepEqual(ask.items, [hard]);  // unchanged
  const kept = applyOffer([hard], o, 'keep');
  assert.equal(kept.state, 'kept'); assert.deepEqual(kept.items, [hard]);
  const yes = applyOffer([hard], o, 'accept');
  assert.equal(yes.state, 'accepted'); assert.equal(yes.items[0].km, 6.8); assert.equal(yes.items[0].band, 'easy');
  assert.deepEqual(yes.items[0].planned, { title: hard.title, km: 8 }); // what was planned is kept beside it
  assert.equal(yes.items[0].key, hard.key);                              // the same plan slot is ticked
});

t('an easy day gets no "lighter" offer from an adjust check-in', () => {
  assert.equal(runOffer({ level: 'adjust' }, [easy]), null);
});

t('recover: every run becomes 25 easy minutes, as an offer', () => {
  const o = runOffer({ level: 'recover' }, [long]);
  assert.equal(o.reason, 'recover'); assert.equal(o.auto, false);
  assert.equal(o.pairs[0].after.mins, OFFER.EASY_MIN); assert.match(o.pairs[0].after.title, /Easy 25 minutes/);
});

t('heat, Ramadan and the rehab light each give a concrete session', () => {
  const hx = runOffer({ heat: 'extreme' }, [hard]);
  assert.equal(hx.reason, 'heat-extreme'); assert.equal(hx.pairs[0].after.km, 6.4); assert.match(hx.pairs[0].after.title, /indoors or before sunrise/);
  const hh = runOffer({ heat: 'hot' }, [easy]);
  assert.equal(hh.reason, 'heat-hot'); assert.equal(hh.pairs[0].after.km, 5); assert.equal(hh.pairs[0].after.byEffort, true);
  const rm = runOffer({ ramadan: true }, [hard]);
  assert.equal(rm.reason, 'ramadan'); assert.equal(rm.pairs[0].after.mins, 30);
  const rr = runOffer({ rehabLight: 'red' }, [easy]);
  assert.equal(rr.reason, 'rehab-red'); assert.equal(rr.auto, false);
  // Ramadan with an easy run: a tip, nothing to accept
  const tip = runOffer({ ramadan: true }, [easy]);
  assert.equal(tip.reason, 'note'); assert.equal(tip.pairs.length, 0);
});

t('the most protective change wins, one at a time', () => {
  assert.equal(runOffer({ level: 'adjust', heat: 'extreme', ramadan: true }, [hard]).reason, 'heat-extreme');
  assert.equal(runOffer({ level: 'recover', heat: 'extreme' }, [hard]).reason, 'recover');
  assert.equal(runOffer({ level: 'recover', rehabLight: 'red' }, [hard]).reason, 'rehab-red');
  assert.equal(runOffer({ level: 'recover', areas: ['knee'] }, [hard]).reason, 'swap');
});

t('a hold, a sore-area swap and a condition act at once: no button to decline', () => {
  const hold = runOffer({ gate: { exercise: false, reason: 'red-flag', text: 'Exercise is on hold until a clinician clears you.' } }, [hard]);
  assert.equal(hold.reason, 'hold'); assert.equal(hold.auto, true); assert.equal(hold.accept, '');
  const sw = runOffer({ areas: ['knee'] }, [hard]);
  assert.equal(sw.reason, 'swap'); assert.equal(sw.auto, true);
  assert.equal(sw.pairs[0].after.kind, 'cardio'); assert.equal(sw.pairs[0].after.km, 0);
  assert.ok(sw.pairs[0].after.mins >= OFFER.SWAP_MIN[0] && sw.pairs[0].after.mins <= OFFER.SWAP_MIN[1]);
  assert.equal(applyOffer([hard], sw, null).state, 'auto');
  assert.equal(applyOffer([hard], sw, 'keep').items[0].kind, 'cardio'); // "keep" cannot undo an at-once change
  const pg = runOffer({ guards: { active: ['pregnancy.safer'] } }, [hard]);
  assert.equal(pg.reason, 'guard'); assert.equal(pg.auto, true); assert.equal(pg.pairs[0].after.km, 8);
  assert.equal(runOffer({ guards: { active: ['pregnancy.safer'] } }, [easy]), null); // an easy run is left alone
});

t('her choice is for today and for this reason only', () => {
  const S = {};
  choose(S, '2026-12-23', 'adjust', 'accept');
  assert.equal(choiceToday(S, '2026-12-23', 'adjust'), 'accept');
  assert.equal(choiceToday(S, '2026-12-24', 'adjust'), null);       // tomorrow asks again
  assert.equal(choiceToday(S, '2026-12-23', 'heat-extreme'), null); // a new reason asks again
  choose(S, '2026-12-23', 'adjust', null); assert.equal(S.runOffer, undefined); // undo
});

t('no changed session claims to predict or prevent anything', () => {
  for (const r of ['swap', 'guard', 'rehab-red', 'recover', 'heat-extreme', 'adjust', 'ramadan', 'heat-hot']) {
    const s = changedSession(hard, r); assert.ok(s.title && s.detail);
    assert.doesNotMatch(`${s.title} ${s.detail}`, /injur|risk|prevent|accurate|validated|diagnos/i);
    for (const sent of s.detail.split(/[.!?]\s/)) assert.ok(sent.trim().split(/\s+/).length <= 20, sent);
  }
});

/* ---------- the hybrid week rolls from the start date ---------- */
const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
t('week number and week start roll from the start date, turning over at midnight', () => {
  const h = { startedAt: at(2026, 12, 16, 18) };                    // a Wednesday evening
  assert.equal(H.weekNo(h, at(2026, 12, 16, 19)), 1);
  assert.equal(H.weekNo(h, at(2026, 12, 22, 23)), 1);               // Tuesday night: still week 1
  assert.equal(H.weekNo(h, at(2026, 12, 23, 1)), 2);                // Wednesday 1 am: week 2 (was week 1 until 6 pm)
  assert.equal(H.rollStart(h, at(2026, 12, 22)), '2026-12-16');
  assert.equal(H.rollStart(h, at(2026, 12, 23)), '2026-12-23');
  assert.equal(H.startDow('2026-12-23'), 2);                        // Wednesday, Monday-zero
});

t('the seven days shown are the plan week: Wednesday to Tuesday for a Wednesday start', () => {
  const w = H.hybridWeek({ run: { goal: 'k10', days: 3 }, side: { kind: 'gym', goal: 'general', days: 2 }, week: 2, prefs: {}, weekStart: '2026-12-23' });
  assert.equal(w.ok, true); assert.equal(w.start, 2);
  const ord = H.weekOrder(w);
  assert.deepEqual(ord.map(d => d.dow), [2, 3, 4, 5, 6, 0, 1]);
  assert.deepEqual(ord.map(d => d.date), ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29']);
  assert.equal(w.days[0].date, '2026-12-28');                       // Monday belongs to NEXT calendar week, same plan week
  assert.equal(H.dayLabel(ord[0]), 'Wed 23 Dec');
  // the layout by weekday is the same as before: only the dates and the order shown changed
  const mon = H.hybridWeek({ run: { goal: 'k10', days: 3 }, side: { kind: 'gym', goal: 'general', days: 2 }, week: 2, prefs: {}, weekStart: '2026-12-21' });
  assert.deepEqual(w.days.map(d => d.items.map(s => s.title)), mon.days.map(d => d.items.map(s => s.title)));
  assert.equal(mon.start, 0); assert.deepEqual(H.weekOrder(mon).map(d => d.dow), [0, 1, 2, 3, 4, 5, 6]);
});

t('a recover day moves hard work only inside the 7 days shown', () => {
  const w = H.hybridWeek({ run: { goal: 'k10', days: 3 }, side: { kind: 'gym', goal: 'general', days: 2 }, week: 2, prefs: {}, weekStart: '2026-12-23' });
  const lastDow = H.weekOrder(w)[6].dow, a = H.adjustDay(w, lastDow, 'recover');
  // from the last day of the plan week there is no later day to move to: the hard work is never pushed into "next week's" slot
  for (const d of a.week.days) for (const s of d.items) assert.ok(!s.moved || d.dow === lastDow, 'nothing moved past the end of the plan week');
});

/* ---------- 3 hours between a key run and lifting ---------- */
t('a hard or long run on a lifting day carries the 3-hour note; an easy run does not', () => {
  assert.equal(R.GAP_HOURS, 3); assert.match(R.GAP_NOTE, /3 hours or more apart/);
  const start = at(2026, 12, 21, 0);
  const S = { profile: { age: 30 }, plan: { days: [0, 1, 2, 3, 4, 5, 6] }, run: { plan: { id: 'k10', days: 3, startedAt: start, weeklyKm: 20, longestKm: 8 }, done: {} } };
  const wk = R.runningWeek(S, 2, { now: start + 8 * 864e5 });
  const runs = wk.days.flatMap(d => d.items.filter(x => x.kind === 'run'));
  assert.ok(runs.some(x => x.gap === R.GAP_NOTE));
  for (const x of runs) assert.equal(!!x.gap, x.band !== 'easy' || x.type === 'long', x.title);
  const none = R.runningWeek({ ...S, plan: { days: [] } }, 2, { now: start + 8 * 864e5 });
  for (const d of none.days) { const hasS = d.items.some(x => x.kind === 'strength'); for (const x of d.items.filter(y => y.kind === 'run')) assert.equal(!!x.gap, hasS && (x.band !== 'easy' || x.type === 'long')); }
});

// 29 Dec 2026, seen on the screen: "easy + strides" stayed in the weeks of someone whose running is kept easy. Strides are fast.
{ const g = { active: ['pregnancy.safer'] }, st = { kind: 'run', key: 'k', type: 'easy', band: 'easy', title: '3 km easy + strides', km: 3 };
  assert.equal(easyRuns([st], g)[0].title, 'Easy run, 3 km'); assert.equal(easyRuns([st], { active: [] })[0], st);
  const o = runOffer({ guards: g }, [st]); assert.equal(o.reason, 'guard'); assert.equal(o.notes.length, 0); assert.equal(runOffer({ guards: { active: [] } }, [st]), null);
  assert.equal(easyRuns([{ ...st, title: '3 km easy' }], g)[0].title, '3 km easy'); }
console.log(`run-offer: ${n} tests passed`);
