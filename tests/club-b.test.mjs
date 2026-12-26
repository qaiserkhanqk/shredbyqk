// Stage B of Implementation Brief 03: Life Event Mode (B5), Personal Health Budget (B6), Comeback Club (B7).
// Run in both pilot time zones:  TZ=Asia/Karachi node tests/club-b.test.mjs  and  TZ=Asia/Dubai node tests/club-b.test.mjs
// Synthetic data only. Covers acceptance row 10 for B: two life events overlap, travel spans midnight, a return during
// an active pause, an event ending after a permanent plan edit, missing prices, a food that meets a restriction, and a
// safety item that is never traded away. Every read is checked for zero writes.
import * as LE from '../js/community/life-event.js';
import * as BG from '../js/community/budget.js';
import * as CB from '../js/community/comeback.js';
import * as OPP from '../js/opportunity.js';
import * as BRK from '../js/barrier.js';
import { dayWins } from '../js/wins.js';

let pass = 0, fails = 0;
const ok = (name, cond, detail = '') => { if (cond) pass++; else { fails++; console.log(`FAIL ${name}${detail !== '' ? '  :: ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`); } };
const J = x => JSON.stringify(x);
const clone = x => structuredClone(x);
/** Run a read and report whether S is byte-for-byte the same afterwards. */
const reads = (S, fn) => { const before = J(S); fn(); return J(S) === before; };

const DAY = 864e5;
const at = (key, h = 14, m = 0) => { const [y, mo, d] = key.split('-').map(Number); return new Date(y, mo - 1, d, h, m).getTime(); };
const TODAY = '2026-12-16';                       // a Wednesday
const NOW = at(TODAY);
const k = n => OPP.keyAdd(TODAY, n);
const base = () => ({ plan: { days: [1, 3, 5], minutes: 45, setAt: NOW - 90 * DAY }, sessions: [], profile: {} });
const watch = (key, activity = 'strength') => ({ start: at(key, 18), end: at(key, 18, 45), activity });

/* ================= B5 Life Event Mode ================= */
ok('B5 ten kinds, in the brief\'s list', J(LE.KIND_IDS) === J(['ramadan', 'wedding', 'travel', 'exams', 'new-baby', 'job-change', 'money', 'family-emergency', 'return', 'busy']));
ok('B5 every kind has optional questions and only known effects', LE.KIND_IDS.every(id => LE.KINDS[id].questions.length >= 1 && LE.KINDS[id].effects.every(e => LE.EFFECTS[e])));
ok('B5 meal timing is offered only where the member can choose it, never by default', LE.KINDS.ramadan.effects.includes('meal-timing') && LE.start(base(), { kind: 'ramadan', from: k(0), to: k(5), now: NOW }).draft.effects.length === 0);
ok('B5 a new baby offers nothing about pregnancy', !/pregnan|postpartum|birth/i.test(J(LE.KINDS['new-baby'])));
ok('B5 busy week asks for no reason', !/why|reason/i.test(J(LE.KINDS.busy)));

{ // validation
  const S = base(), bad = (o, re) => { const r = LE.start(S, { now: NOW, effects: [], ...o }); return r.ok === false && re.test(r.errors.join(' ')); };
  ok('B5 unknown kind refused', bad({ kind: 'party', from: k(0), to: k(1) }, /kind of event/));
  ok('B5 end before start refused', bad({ kind: 'busy', from: k(3), to: k(1) }, /before the start/));
  ok('B5 61 days refused', bad({ kind: 'busy', from: k(0), to: k(60) }, /up to 60 days/));
  ok('B5 60 days allowed', LE.start(S, { kind: 'busy', from: k(0), to: k(59), now: NOW }).ok === true);
  ok('B5 dates already passed refused', bad({ kind: 'busy', from: k(-5), to: k(-1) }, /already passed/));
  ok('B5 not a real date refused', bad({ kind: 'busy', from: '2026-02-30', to: '2026-03-02' }, /start date/));
  ok('B5 an effect the kind does not offer is refused', bad({ kind: 'ramadan', from: k(0), to: k(3), effects: ['pause'] }, /not offered/));
  ok('B5 an unknown effect is refused', bad({ kind: 'busy', from: k(0), to: k(3), effects: ['delete-plan'] }, /not something this app can do/));
  ok('B5 failed validation writes nothing', J(S) === J(base()));
}

{ // preview first, zero writes
  const S = base(); let r;
  ok('B5 start() writes nothing', reads(S, () => { r = LE.start(S, { kind: 'wedding', from: k(1), to: k(7), effects: ['protect-evenings', 'test-times'], now: NOW }); }));
  ok('B5 start() does not create S.club', !('club' in S));
  const p = r.preview;
  ok('B5 preview lists the four departments', J(Object.keys(p.changes)) === J(['training', 'meals', 'reminders', 'recovery']));
  ok('B5 preview: training changes listed, meals/reminders/recovery untouched', p.changes.training.length === 2 && !p.changes.meals.length && !p.changes.reminders.length && !p.changes.recovery.length);
  ok('B5 preview says what stays', p.stays.some(s => /Reminders: none added/.test(s)) && p.stays.some(s => /Recovery time and sleep/.test(s)) && p.stays.some(s => /make up/.test(s)));
  ok('B5 preview shows the dates and that it ends by itself', /17 Dec to 23 Dec\. 7 days\. It ends by itself/.test(p.dates.line), p.dates.line);
  ok('B5 preview: each effect has a status', p.effects.every(e => e.status === 'ready'));
  ok('B5 preview() and overlap() write nothing', reads(S, () => { LE.preview(S, r.draft, NOW); LE.overlap(S, r.draft, NOW); LE.summary(S, NOW); LE.declared(S, NOW); LE.activeOn(S, TODAY); LE.expire(S, NOW); }) && !('club' in S));
  const none = LE.start(S, { kind: 'money', from: k(0), to: k(6), effects: [], now: NOW }).preview;
  ok('B5 nothing chosen: nothing changes in any department', Object.values(none.changes).every(x => x.length === 0) && /Nothing would change/.test(none.confirm));
}

{ // nothing inferred from a kind
  for (const kind of ['ramadan', 'money', 'new-baby', 'family-emergency']) {
    const S = base(), before = clone(S);
    const r = LE.apply(S, { kind, from: k(0), to: k(6), effects: [] }, NOW);
    const rest = clone(S); delete rest.club;
    ok(`B5 ${kind}: saving the dates changes nothing outside the event record`, r.ok && J(rest) === J(before));
  }
}

{ // travel kit: the same record barrier.applyToday writes, bounded by the dates
  const S = base(), ref = base();
  BRK.applyToday(ref, BRK.proposal(ref, 'place', { scope: 'today', now: NOW }), NOW);
  const mine = clone(S); OPP.addException(S, k(2), { kind: 'time', mins: 20 }, NOW - 1000); const own = clone(S.opps.ex[k(2)]);
  const sig = OPP.planSig(S);
  const r = LE.apply(S, { kind: 'travel', from: k(0), to: k(3), effects: ['kit-travel'] }, NOW);
  ok('B5 travel kit applied', r.ok && r.effects[0].status === 'applied', r);
  ok('B5 travel kit: same exception shape as barrier.applyToday', S.opps.ex[TODAY].kind === ref.opps.ex[TODAY].kind && S.opps.ex[TODAY].setup === ref.opps.ex[TODAY].setup);
  ok('B5 travel kit: same today-only kit as barrier.applyToday', J(S.profile.setupToday) === J(ref.profile.setupToday));
  ok('B5 travel kit: one dated exception a day, the member\'s own change left alone', S.opps.ex[k(1)]?.setup === 'travel' && S.opps.ex[k(3)]?.setup === 'travel' && J(S.opps.ex[k(2)]) === J(own) && !S.opps.ex[k(4)]);
  ok('B5 travel kit: the date left alone is reported, not hidden', /1 date already had a change/.test(r.effects[0].note || ''), r.effects[0]);
  ok('B5 the plan is never written', OPP.planSig(S) === sig && J(S.plan) === J(mine.plan));
  const e = LE.endEarly(S, r.id, NOW);
  ok('B5 end early removes only this event\'s kit dates', e.ok && !S.opps.ex[TODAY] && !S.opps.ex[k(1)] && !S.opps.ex[k(3)] && J(S.opps.ex[k(2)]) === J(own));
  ok('B5 end early takes back today\'s kit', !S.profile.setupToday);
  ok('B5 end early twice is refused', LE.endEarly(S, r.id, NOW).ok === false);
  ok('B5 end early on an unknown id creates nothing', (() => { const T = base(); LE.endEarly(T, 'nope', NOW); return !('club' in T); })());
}

{ // finished work keeps its note when the event ends early
  const S = base(); S.outside = [watch(TODAY, 'strength')];
  const now = at(TODAY, 20);
  const r = LE.apply(S, { kind: 'travel', from: k(0), to: k(2), effects: ['kit-travel'] }, now);
  const outside = J(S.outside);
  LE.endEarly(S, r.id, now);
  ok('B5 today\'s finished session keeps its kit note; later dates go back', S.opps.ex[TODAY]?.setup === 'travel' && !S.opps.ex[k(1)] && J(S.outside) === outside);
}

{ // a pause the member set BEFORE the event survives it
  const S = base(); OPP.setPause(S, { kind: 'pause', from: k(-1), until: k(10), now: NOW - DAY });
  const mine = J(S.opps.pause);
  const pv = LE.preview(S, { kind: 'family-emergency', from: k(0), to: k(4), effects: ['pause'] }, NOW);
  ok('B5 preview: an existing pause is reported for that effect', /^skipped: a pause is already set/.test(pv.effects[0].status));
  const r = LE.apply(S, { kind: 'family-emergency', from: k(0), to: k(4), effects: ['pause'] }, NOW);
  ok('B5 apply: status is "skipped: reason", never a hidden change', r.ok && /^skipped: a pause is already set/.test(r.effects[0].status) && J(S.opps.pause) === mine);
  LE.endEarly(S, r.id, NOW);
  ok('B5 the member\'s own pause survives the event\'s end', J(S.opps.pause) === mine);
  const S2 = base(); OPP.setPause(S2, { kind: 'pause', from: k(-1), until: k(10), now: NOW - DAY });
  const r2 = LE.apply(S2, { kind: 'family-emergency', from: k(0), to: k(1), effects: ['pause'] }, NOW);
  LE.expire(S2, at(k(2), 9));
  ok('B5 ...and survives its expiry', r2.ok && J(S2.opps.pause) === mine && S2.club.events.list[0].state === 'ended');
}

{ // the event's own pause
  const S = base();
  const r = LE.apply(S, { kind: 'exams', from: k(0), to: k(6), effects: ['pause', 'protect-evenings'] }, NOW);
  ok('B5 pause applied for the dates only', r.effects.find(e => e.effect === 'pause').status === 'applied' && !!OPP.pauseOn(S, k(0)) && !!OPP.pauseOn(S, k(6)) && !OPP.pauseOn(S, k(7)));
  const later = at(k(3), 9);
  const e = LE.endEarly(S, r.id, later);
  ok('B5 end early: today is no longer paused, earlier dates keep their record', e.ok && !OPP.pauseOn(S, k(3)) && !!OPP.pauseOn(S, k(2)) && !!OPP.pauseOn(S, k(0)));
  const T = base(), r2 = LE.apply(T, { kind: 'exams', from: k(2), to: k(6), effects: ['pause'] }, NOW);
  LE.endEarly(T, r2.id, NOW);
  ok('B5 end early before it starts: the pause is removed', T.opps.pause === null);
  const U = base(), r3 = LE.apply(U, { kind: 'exams', from: k(0), to: k(6), effects: ['pause'] }, NOW);
  OPP.setPause(U, { kind: 'pause', from: k(1), until: k(20), now: NOW + 5000 }); const theirs = J(U.opps.pause);
  const e3 = LE.endEarly(U, r3.id, NOW + 9000);
  ok('B5 a pause the member changed during the event is left alone', J(U.opps.pause) === theirs && /^left/.test(e3.effects[0].status), e3.effects);
  const V = base(); OPP.setPause(V, { kind: 'finished', now: NOW - DAY });
  const r4 = LE.apply(V, { kind: 'busy', from: k(0), to: k(3), effects: ['pause'] }, NOW);
  ok('B5 a finished programme is never overwritten by an event pause', /^skipped: your programme is marked as finished/.test(r4.effects[0].status) && V.opps.pause.kind === 'finished');
  const W = base(), r5 = LE.apply(W, { kind: 'travel', from: k(0), to: k(3), effects: ['kit-travel', 'pause'] }, NOW);
  ok('B5 pause and kit on the same dates: the kit choice steps aside and says so', r5.effects.find(x => x.effect === 'pause').status === 'applied' && /^skipped: training is paused/.test(r5.effects.find(x => x.effect === 'kit-travel').status) && !W.opps.ex[TODAY]);
}

{ // coach lock
  const S = base();
  const r = LE.apply(S, { kind: 'busy', from: k(0), to: k(4), effects: ['pause', 'protect-evenings'] }, NOW, { locked: true });
  ok('B5 coach lock: the pause is skipped with a reason', /^skipped: your coach has locked your plan/.test(r.effects.find(e => e.effect === 'pause').status) && !S.opps?.pause);
  ok('B5 coach lock: the member\'s own declared evenings still apply', r.effects.find(e => e.effect === 'protect-evenings').status === 'applied');
  const pv = LE.preview(base(), { kind: 'travel', from: k(0), to: k(2), effects: ['kit-travel'] }, NOW, { locked: true });
  ok('B5 coach lock shows in the preview too', /^skipped: your coach has locked/.test(pv.effects[0].status) && pv.changes.training.length === 0);
}

{ // protected evenings: the plan-test window shape, bounded by the event
  const S = base(); S.club = { windows: { busy: [{ wd: 2, from: '19:00', to: '20:00', label: 'class' }], limit: 3 } };
  const own = J(S.club.windows);
  const r = LE.apply(S, { kind: 'wedding', from: k(1), to: k(3), effects: [{ effect: 'protect-evenings', from: '17:30', to: '23:00' }] }, NOW);
  const d = LE.declared(S, NOW);
  ok('B5 evenings kept as { wd, from, to, label } with a blank label', r.ok && J(S.club.events.list[0].windows) === J([4, 5, 6].map(wd => ({ wd, from: '17:30', to: '23:00', label: '' }))), S.club.events.list[0].windows);
  ok('B5 declared() adds them to the member\'s own windows without touching those', d.busy.length === 4 && d.limit === 3 && J(S.club.windows) === own);
  ok('B5 declared() is a read', reads(S, () => LE.declared(S, NOW)));
  LE.expire(S, at(k(4), 8));
  ok('B5 after the event the extra evenings are gone and the member\'s own stay', LE.declared(S, at(k(4), 8)).busy.length === 1 && J(S.club.windows) === own);
  ok('B5 bad evening times refused', LE.start(base(), { kind: 'busy', from: k(0), to: k(2), effects: [{ effect: 'protect-evenings', from: '25:00', to: '22:00' }], now: NOW }).ok === false);
}

{ // travel spans midnight: an event ending today covers all of today and ends at the local day rollover
  const S = base();
  const r = LE.apply(S, { kind: 'travel', from: k(-1), to: k(0), effects: ['kit-travel'] }, NOW);
  const late = at(TODAY, 23, 59), early = at(k(1), 0, 1);
  ok('B5 the event key is the member\'s own local day', OPP.todayKey(late) === TODAY && OPP.todayKey(early) === k(1));
  ok('B5 23:59 on the last day: still running', LE.activeOn(S, OPP.todayKey(late)).length === 1 && LE.expire(S, late).ended.length === 0 && LE.summary(S, late).active[0]?.endsToday === true);
  ok('B5 23:59 on the last day: today\'s kit still set', S.opps.ex[TODAY]?.setup === 'travel');
  const x = LE.expire(S, early);
  ok('B5 00:01 the next local day: ended', x.ended.length === 1 && x.ended[0].id === r.id && LE.summary(S, early).active.length === 0 && LE.activeOn(S, k(1)).length === 0);
  ok('B5 expiry keeps the record of dates already lived', S.opps.ex[TODAY]?.setup === 'travel');
  ok('B5 expire again: nothing to do, nothing written', reads(S, () => LE.expire(S, early + 1000)));
  const T = base(); LE.apply(T, { kind: 'travel', from: k(0), to: k(2), effects: ['kit-travel'] }, NOW);
  delete T.profile.setupToday;
  LE.expire(T, at(k(1), 7));
  ok('B5 on each travel date the day\'s kit is set the way barrier does', J(T.profile.setupToday) === J({ key: 'travel', day: new Date(at(k(1), 7)).toDateString() }));
}

{ // an event ends after a permanent plan edit: the edit survives
  const S = base();
  const r = LE.apply(S, { kind: 'travel', from: k(0), to: k(2), effects: ['kit-travel'] }, NOW);
  S.plan.days = [2, 4, 6]; S.plan.minutes = 30; OPP.trackPlan(S, at(k(1)), 'member');
  const edited = OPP.planSig(S), rev = OPP.planRev(S);
  OPP.addException(S, k(5), { kind: 'rest' }, at(k(1))); const later = J(S.opps.ex[k(5)]);
  OPP.setPause(S, { kind: 'pause', from: k(8), until: k(9), now: at(k(1)) }); const hold = J(S.opps.pause);
  S.outside = [watch(k(1), 'strength')]; const work = J(S.outside);
  const x = LE.expire(S, at(k(3), 9));
  ok('B5 the plan edit made during the event survives its end', OPP.planSig(S) === edited && OPP.planRev(S) === rev && J(S.plan.days) === J([2, 4, 6]));
  ok('B5 the end says the edit stays', x.ended[0].planEdited === true && x.ended[0].lines.some(l => /That change stays/.test(l)));
  ok('B5 a later exception and a new pause made by the member survive', J(S.opps.ex[k(5)]) === later && J(S.opps.pause) === hold);
  ok('B5 finished work is untouched', J(S.outside) === work);
  ok('B5 no catch-up and no restored alarms: no new top-level keys, no time cap, no sessions added', J(Object.keys(S).sort()) === J(['club', 'opps', 'outside', 'plan', 'profile', 'sessions']) && S.sessions.length === 0 && S.timeCap === undefined && /Nothing is added to make up/.test(x.ended[0].lines.join(' ')));
  ok('B5 the ended event id is the one applied', x.ended[0].id === r.id);
}

{ // two life events overlap
  const S = base();
  const a = LE.apply(S, { kind: 'busy', from: k(0), to: k(5), effects: ['protect-evenings'] }, NOW);
  const draftB = { kind: 'travel', from: k(3), to: k(8), effects: ['kit-travel'] };
  let o;
  ok('B5 overlap() is a read', reads(S, () => { o = LE.overlap(S, draftB, NOW); }));
  ok('B5 overlap found, with the three choices', o.overlap === true && J(o.with) === J([a.id]) && J(o.choices) === J(['merge', 'keep-first', 'keep-new']));
  ok('B5 merged preview covers both sets of dates and both choices', o.merged.from === k(0) && o.merged.to === k(8) && o.preview.ok && o.preview.effects.length === 2 && o.preview.effects.every(e => e.status === 'ready'));
  ok('B5 different kinds merge under the plain "busy" label', o.merged.kind === 'busy');
  const before = J(S), blocked = LE.apply(S, draftB, NOW);
  ok('B5 apply with an overlap and no choice writes nothing', blocked.ok === false && blocked.reason === 'overlap' && J(S) === before);
  const first = LE.apply(S, draftB, NOW, { resolve: 'keep-first' });
  ok('B5 keep-first: nothing written, first event still running', first.written === false && J(S) === before);
  const M = clone(S), m = LE.apply(M, draftB, NOW, { resolve: 'merge' });
  const act = M.club.events.list.filter(e => e.state === 'active');
  ok('B5 merge: one event runs, with both effects applied', m.ok && act.length === 1 && act[0].from === k(0) && act[0].to === k(8) && m.effects.length === 2 && m.effects.every(e => e.status === 'applied'), m);
  ok('B5 merge: the first event ended cleanly', M.club.events.list.find(e => e.id === a.id).state === 'ended' && m.replaced[0].ok);
  ok('B5 merge: evenings cover the longer dates', act[0].windows.length === 7);
  const N = clone(S), n = LE.apply(N, draftB, NOW, { resolve: 'keep-new' }), actN = N.club.events.list.filter(e => e.state === 'active');
  ok('B5 keep-new: only the new event runs', n.ok && actN.length === 1 && actN[0].kind === 'travel' && actN[0].windows.length === 0 && !!N.opps.ex[k(3)] && !N.opps.ex[k(0)]);
  ok('B5 an event that does not overlap is just saved', LE.apply(clone(S), { kind: 'exams', from: k(10), to: k(12), effects: [] }, NOW).written === true);
  const far = LE.overlap(S, { kind: 'busy', from: k(4), to: k(63), effects: [] }, NOW);
  ok('B5 a merge that would pass 60 days is not offered', far.overlap && !far.choices.includes('merge') && far.merged === null);
  // two paused events merged keep the earlier paused dates on record
  const P = base(); const p1 = LE.apply(P, { kind: 'exams', from: k(-3), to: k(1), effects: ['pause'] }, at(k(-3)));
  const pm = LE.apply(P, { kind: 'exams', from: k(1), to: k(5), effects: ['pause'] }, NOW, { resolve: 'merge' });
  ok('B5 merging two paused events keeps the earlier paused dates and extends the end', p1.ok && pm.ok && !!OPP.pauseOn(P, k(-3)) && !!OPP.pauseOn(P, k(5)) && !OPP.pauseOn(P, k(6)), pm);
}

{ // a return during an active pause
  const S = base(); OPP.setPause(S, { kind: 'pause', from: k(-2), until: k(5), now: NOW - 2 * DAY });
  const pv = LE.start(S, { kind: 'return', from: k(0), to: k(6), effects: ['return-route'], now: NOW }).preview;
  ok('B5 return during a pause: the coming-back route waits, and says so', /^skipped: a pause is on/.test(pv.effects[0].status) && pv.changes.training.length === 0);
  const hold = J(S.opps.pause), r = LE.apply(S, { kind: 'return', from: k(0), to: k(6), effects: ['return-route'] }, NOW);
  ok('B5 return during a pause: no route opened, the pause untouched', r.routes.length === 0 && J(S.opps.pause) === hold);
  const T = base(), r2 = LE.apply(T, { kind: 'return', from: k(0), to: k(6), effects: ['return-route'] }, NOW);
  ok('B5 return with no pause: only a route to the existing step, nothing else written', J(r2.routes) === J(['return']) && !T.opps && !T.barrier && !/welcome/i.test(J(r2)));
}

{ // summary
  const S = base();
  LE.apply(S, { kind: 'busy', from: k(0), to: k(2), effects: ['protect-evenings'] }, NOW);
  LE.apply(S, { kind: 'exams', from: k(10), to: k(12), effects: [] }, NOW);
  const s = LE.summary(S, NOW);
  ok('B5 summary: one running, one to come, each can be ended', s.active.length === 1 && s.upcoming.length === 1 && s.active[0].canEnd && /Busy week\. 16 Dec to 18 Dec/.test(s.line), s.line);
  ok('B5 summary is a read', reads(S, () => LE.summary(S, NOW)));
  ok('B5 ids are unique', new Set(S.club.events.list.map(e => e.id)).size === 2);
}

/* ================= B6 Personal Health Budget ================= */
{
  const S = base();
  let g;
  ok('B6 get() on a fresh member: three times "No limit set", no write', reads(S, () => { g = BG.get(S); }) && !g.time.set && !g.food.set && !g.habits.set && g.lines.every(l => /No limit set/.test(l)) && !('club' in S));
  ok('B6 invalid values are refused and nothing is written', [{ time: -5 }, { time: 1.5 }, { time: 99999 }, { food: { amount: 100, currency: 'USD' } }, { food: { amount: -1, currency: 'PKR' } }, { food: { amount: 'lots', currency: 'AED' } }, { habits: 0 }, { habits: 4 }, { habits: 2.5 }, {}].every(p => BG.set(S, p, NOW).ok === false) && !('club' in S));
  ok('B6 one bad value stops the whole save', BG.set(S, { time: 120, habits: 9 }, NOW).ok === false && !('club' in S));
  ok('B6 0 minutes is a real limit, not "No limit set"', BG.set(S, { time: 0 }, NOW).ok && BG.get(S).time.set === true && BG.get(S).time.minutes === 0 && S.club.budget.time.unit === 'min/week');
  ok('B6 the other two stay unset', !BG.get(S).food.set && !BG.get(S).habits.set && S.club.budget.food === null);
  ok('B6 food budget in PKR and in AED', BG.set(S, { food: { amount: 6000, currency: 'PKR' } }, NOW).ok && BG.get(S).food.currency === 'PKR' && BG.set(S, { food: { amount: 150, currency: 'AED' } }, NOW).ok && BG.get(S).food.amount === 150);
  ok('B6 0 food budget is distinguishable from none', BG.set(S, { food: { amount: 0, currency: 'PKR' } }, NOW).ok && BG.get(S).food.set === true && BG.get(S).food.amount === 0);
  ok('B6 habits 1 to 3', [1, 2, 3].every(n => BG.set(S, { habits: n }, NOW).ok) && BG.get(S).habits.count === 3);
  ok('B6 null puts a limit back to "No limit set"', BG.set(S, { time: null }, NOW).ok && BG.get(S).time.set === false);
  ok('B6 clear one, then all', BG.clear(S, 'food', NOW).changed && !BG.get(S).food.set && BG.get(S).habits.set && BG.clear(S, 'all', NOW).changed && !BG.get(S).habits.set);
  ok('B6 clear on a fresh member creates nothing', (() => { const T = base(); const r = BG.clear(T, 'all', NOW); return r.ok && !r.changed && !('club' in T); })());
  ok('B6 habit room', (() => { const T = base(); const none = BG.habitRoom(T, 5); BG.set(T, { habits: 2 }, NOW); return none.ok && none.room === null && BG.habitRoom(T, 1).room === 1 && BG.habitRoom(T, 2).ok === false; })());
}

{ // units
  ok('B6 same units add', J(BG.add(BG.qty(20, 'min/week'), BG.qty(35, 'min/week'))) === J({ ok: true, value: 55, unit: 'min/week' }));
  ok('B6 daily + weekly refused', BG.add(BG.qty(20, 'min/day'), BG.qty(35, 'min/week')).reason === 'unit-mismatch');
  ok('B6 portion + weekly refused', BG.add(BG.qty(5, 'min/portion'), BG.qty(35, 'min/week')).ok === false);
  ok('B6 a bare number is not a quantity', BG.add(20, BG.qty(35, 'min/week')).ok === false);
}

{ // one calculation for the week
  const S = base(); BG.set(S, { time: 300 }, NOW);
  const inputs = { prep: [{ label: 'Food shop', minutes: 60, unit: 'min/week', shared: 'shop' }, { label: 'Cooking', minutes: 10, unit: 'min/day', days: 7 }],
    travel: [{ label: 'To the gym', minutes: 15, unit: 'min/week' }], tasks: [{ label: 'Snack shop', minutes: 40, unit: 'min/week', shared: 'shop' }],
    protected: [{ label: 'Sleep', kind: 'sleep', minutes: 480, unit: 'min/day', days: 7 }, { label: 'Family dinner', kind: 'family', minutes: 60, unit: 'min/week' }, { label: 'Rehab check', kind: 'safety' }] };
  let w;
  ok('B6 week() is a read', reads(S, () => { w = BG.week(S, inputs); }));
  ok('B6 training from the plan: 3 days x 45 minutes', w.lines[0].dept === 'training' && w.lines[0].minutes === 135 && w.lines[0].unit === 'min/week');
  ok('B6 shared preparation counted once', w.lines.filter(l => l.shared === 'shop').length === 1 && w.total.known === 135 + 60 + 70 + 15, w.total);
  ok('B6 daily time counts only with its days given', w.lines.find(l => l.label === 'Cooking').minutes === 70);
  ok('B6 every line carries a unit', w.lines.every(l => l.unit === 'min/week') && w.total.unit === 'min/week' && w.free.unit === 'min/week');
  ok('B6 sleep, family and safety are kept apart and never in the sum', w.protected.length === 3 && w.protected.every(p => p.kept) && !w.lines.some(l => /Sleep|Family|Rehab/.test(l.label)) && /stay as they are/.test(w.keeps));
  ok('B6 limit 300, total 280: 20 minutes free, not over', w.free.minutes === 20 && w.over === false && w.free.atMost === false);
  const w2 = BG.week(S, { prep: [{ label: 'Cooking', minutes: 10, unit: 'min/day' }, { label: 'Batch cook', minutes: 5, unit: 'min/portion' }, { label: 'Packing lunch' }, { label: 'Odd', minutes: 5, unit: 'hours' }] });
  ok('B6 a daily time with no days is refused, not guessed', w2.refused.length === 3 && w2.refused.some(r => /daily time needs/.test(r.why)) && w2.total.known === 135);
  ok('B6 a missing time is unknown, never 0', w2.unknown.length === 1 && w2.total.complete === false && w2.over === null && w2.free.atMost === true && /no time yet/.test(w2.line));
  const T = base(); T.plan.minutes = null; BG.set(T, { time: 100 }, NOW);
  const w3 = BG.week(T, {});
  ok('B6 a plan with no session length: training is unknown, not 0', w3.unknown[0].dept === 'training' && w3.total.known === 0 && w3.total.complete === false && w3.over === null);
  const w4 = BG.week(base(), {});
  ok('B6 no limit set: no free figure, no "over"', w4.limit === null && w4.free === null && w4.over === null && /No limit set/.test(w4.line));
  const Z = base(); BG.set(Z, { time: 0 }, NOW);
  ok('B6 a limit of 0 behaves as a limit', BG.week(Z, {}).over === true && BG.week(Z, {}).free.minutes === -135);
  const V = base(); V.plan.minutes = { 1: 30, 3: 45, 5: 60 };
  ok('B6 minutes for each weekday add up', BG.week(V, {}).total.known === 135);
}

{ // one trade-off
  const S = base();
  let t;
  ok('B6 tradeoff() is a read', reads(S, () => { t = BG.tradeoff(S, { freeMinutes: 20, items: [{ dept: 'training', label: 'workout', minutes: 20 }, { dept: 'meals', label: 'meal', minutes: 35 }] }); }));
  ok('B6 the brief\'s sentence', t.line === 'You have 20 minutes free. This meal needs 35. Keep your workout and review a quicker meal?', t.line);
  ok('B6 exactly one question', (t.line.match(/\?/g) || []).length === 1 && t.review.dept === 'meals' && t.keep.dept === 'training');
  ok('B6 everything fits: no trade-off', BG.tradeoff(S, { freeMinutes: 60, items: [{ dept: 'training', label: 'workout', minutes: 20 }, { dept: 'meals', label: 'meal', minutes: 35 }] }) === null);
  ok('B6 no limit known: no trade-off', BG.tradeoff(S, { items: [{ dept: 'training', label: 'workout', minutes: 20 }, { dept: 'meals', label: 'meal', minutes: 35 }] }) === null);
  const s = BG.tradeoff(S, { freeMinutes: 20, items: [{ dept: 'safety', label: 'safety check', minutes: 10 }, { dept: 'training', label: 'workout', minutes: 20 }] });
  ok('B6 a safety item is never the thing given up', s.review.dept === 'training' && s.keep.dept === 'safety' && /Keep your safety check/.test(s.line), s.line);
  const e = BG.tradeoff(S, { freeMinutes: 20, items: [{ dept: 'training', label: 'rehab session', minutes: 25, essential: true }, { dept: 'meals', label: 'meal', minutes: 30, essential: true }] });
  ok('B6 only essential things compete: nothing is traded', e === null);
  const r = BG.tradeoff(S, { freeMinutes: 30, items: [{ dept: 'rehab', label: 'rehab exercises', minutes: 20 }, { dept: 'meals', label: 'meal', minutes: 35 }, { dept: 'tasks', label: 'stretch video', minutes: 15 }] });
  ok('B6 prescribed rehab stays; an optional task goes first', r.review.dept === 'tasks' && r.keep.dept === 'rehab' && /leave this stretch video for now\?$/.test(r.line), r.line);
  const n = BG.tradeoff(S, { freeMinutes: 20, items: [{ dept: 'training', label: 'workout', minutes: 20 }, { dept: 'meals', label: 'meal', minutes: 35, essential: true }] });
  ok('B6 essential nutrition is never reviewed', n.review.dept === 'training' && n.keep.dept === 'meals');
  ok('B6 a daily figure is not mixed into a minutes trade-off', BG.tradeoff(S, { freeMinutes: 20, items: [{ dept: 'training', label: 'workout', minutes: 20 }, { dept: 'meals', label: 'meal', minutes: 35, unit: 'min/day' }] }) === null);
  ok('B6 an item with no time is not treated as 0 minutes of competition', BG.tradeoff(S, { freeMinutes: 20, items: [{ dept: 'training', label: 'workout', minutes: 20 }, { dept: 'meals', label: 'meal' }] }) === null);
}

{ // food budget
  const S = base(); BG.set(S, { food: { amount: 2000, currency: 'PKR' } }, NOW);
  const foods = [{ item: 'Chicken', amount: 2, unit: 'kg', per: 'week', group: 'protein' }, { item: 'Lentils', amount: 1, unit: 'kg', per: 'week', group: 'protein', tags: ['legume'] },
    { item: 'Rice', amount: 3, unit: 'kg', per: 'week', group: 'grain', household: true }, { item: 'Yoghurt', amount: 2, unit: 'kg', per: 'week', group: 'dairy' }];
  const prices = [{ item: 'Chicken', amount: 700, currency: 'PKR', per: 'kg', date: '2026-12-10', source: 'you' }, { item: 'Chicken', amount: 650, currency: 'PKR', per: 'kg', date: '2026-11-01', source: 'you' },
    { item: 'Lentils', amount: 400, currency: 'PKR', per: 'kg', date: '2026-12-09', source: 'Synthetic test price list' }, { item: 'Rice', amount: 12, currency: 'AED', per: 'kg', date: '2026-12-01', source: 'you' }];
  let f;
  ok('B6 food() is a read', reads(S, () => { f = BG.food(S, { prices, foods }, { today: TODAY }); }));
  const line = n => f.lines.find(l => l.item === n);
  ok('B6 the newest dated price is used, with its date and source', line('Chicken').cost.value === 1400 && line('Chicken').date === '2026-12-10' && line('Lentils').source === 'Synthetic test price list');
  ok('B6 a missing price is "unknown", never 0', line('Yoghurt').cost === 'unknown' && f.needsPrice.some(n => n.item === 'Yoghurt'));
  ok('B6 no exchange rate: the other currency needs a price in PKR', line('Rice').cost === 'unknown, needs a price in PKR');
  ok('B6 with prices missing the total is not complete and "over" is not claimed', f.total.complete === false && f.total.known === 1800 && f.over === null && /2 foods need a price/.test(f.line), f.line);
  ok('B6 household and own costs are kept apart', f.totals.mine.known === 1800 && f.totals.household.known === 0 && f.totals.household.complete === false);
  ok('B6 a priced swap among current foods, same amount', f.swap && f.swap.from === 'Chicken' && f.swap.to === 'Lentils' && f.swap.amount === 2 && f.swap.difference.currency === 'PKR' && /Review that swap\?$/.test(f.swap.line), f.swap);
  const al = BG.food(S, { prices, foods }, { allergies: ['lentils'] });
  ok('B6 a food that meets an allergy is not offered', al.swap === null);
  const pref = BG.food(S, { prices, foods }, { avoid: ['Legume'] });
  ok('B6 a food that meets a preference is not offered', pref.swap === null);
  const ess = BG.food(S, { prices, foods: foods.map(x => (x.item === 'Chicken' ? { ...x, essential: true } : x)) });
  ok('B6 an essential food is never swapped out', ess.swap === null);
  ok('B6 no amounts are ever reduced', J(f.lines.map(l => l.item)) === J(foods.map(x => x.item)) && f.swap.unit === 'kg' && /Nothing here cuts a food you need/.test(f.keeps));
  const bad = BG.food(S, { foods: [{ item: 'Eggs', amount: 12, unit: 'egg', per: 'week' }, { item: 'Milk', amount: 1, unit: 'litre', per: 'day' }, { item: 'Oats', amount: 1, unit: 'kg', per: 'week' }],
    prices: [{ item: 'Eggs', amount: 30, currency: 'PKR', per: 'egg', source: 'you' }, { item: 'Eggs', amount: 30, currency: 'PKR', per: 'egg', date: '2026-12-01' }, { item: 'Milk', amount: 200, currency: 'PKR', per: 'litre', date: '2026-12-01', source: 'you' }, { item: 'Oats', amount: 500, currency: 'PKR', per: 'bag', date: '2026-12-01', source: 'you' }] });
  ok('B6 a price with no date, or with no source, is not used', bad.lines[0].cost === 'unknown');
  ok('B6 a daily amount is not turned into a weekly one', bad.lines[1].cost === 'unknown, needs a weekly amount');
  ok('B6 a price for a different unit is not used', bad.lines[2].cost === 'unknown, needs a price per kg');
  ok('B6 a price dated in the future is not used', BG.food(S, { foods: [foods[0]], prices: [{ ...prices[0], date: '2027-01-05' }] }, { today: TODAY }).lines[0].cost === 'unknown');
  const full = BG.food(S, { foods: foods.slice(0, 2), prices });
  ok('B6 all priced: within the budget, no swap pushed', full.total.complete && full.total.known === 1800 && full.over === false && full.swap === null && /within what you set/.test(full.line));
  const T = base(); BG.set(T, { food: { amount: 1000, currency: 'PKR' } }, NOW);
  const over = BG.food(T, { foods: foods.slice(0, 2), prices });
  ok('B6 over the budget is said only from real prices', over.over === true && over.swap?.to === 'Lentils' && /above the PKR 1000 you set/.test(over.line));
  const U = base(), nb = BG.food(U, { foods: foods.slice(0, 2), prices }, { currency: 'PKR' });
  ok('B6 no food budget set: costs shown, no "over", no swap', nb.budget === null && nb.over === null && nb.swap === null && /No limit set/.test(nb.line));
  const kc = BG.food(S, { foods: [{ item: 'Daal 320 kcal', amount: 1, unit: 'kg', per: 'week', kcal: 320 }], prices: [{ item: 'Daal 320 kcal', amount: 400, currency: 'PKR', per: 'kg', date: '2026-12-01', source: 'you' }] }, { nocal: true });
  ok('B6 calorie-free mode: no calorie number comes out', !/kcal|320/i.test(J(kc)) && kc.lines[0].item === 'Daal', kc.lines);
  ok('B6 no calorie number is ever written, in either mode', !/kcal|calor/i.test(J([f, full, over, nb])));
  ok('B6 no exchange rate anywhere', !/rate|convert/i.test(J([f, full, over])));
  ok('B6 no foods: says so', /No foods to price yet/.test(BG.food(S, {}).line));
}

/* ================= B7 Comeback Club ================= */
// Synthetic history: active on 16, 18 and 20 Nov, then nothing until December.
const history = extra => { const S = base(); S.outside = [watch('2026-11-16'), watch('2026-11-18'), watch('2026-11-20'), ...extra]; return S; };
{
  // First active day after the break is a walk on Sunday 13 Dec; the first finished planned session is Monday 14 Dec.
  const S = history([watch('2026-12-13', 'walking'), watch('2026-12-14')]);
  let m, st;
  ok('B7 the shared return rule finds the first active day after the break', CB.returnDay(S, NOW) === '2026-12-13', CB.returnDay(S, NOW));
  ok('B7 milestone() and status() are reads', reads(S, () => { m = CB.milestone(S, NOW); st = CB.status(S, NOW); CB.returnDay(S, NOW); }) && !('club' in S));
  ok('B7 one private mark after a real finished planned session', m && m.kind === 'session' && m.day === '2026-12-14' && m.private === true && st.state === 'ready', m);
  ok('B7 it is not a greeting and gives no length of absence', !/welcome|hello|missed|we |days|weeks|away|back|again|long/i.test(m.title + ' ' + m.why), m);
  ok('B7 award() remembers it', CB.award(S, m, NOW).first === true && !!S.club.comeback.awarded[m.id]);
  ok('B7 awarded once: not offered again', CB.milestone(S, NOW) === null && CB.award(S, m, NOW).first === false && Object.keys(S.club.comeback.awarded).length === 1);
  ok('B7 the week is not over yet: waiting, nothing said', CB.status(S, NOW).state === 'waiting' && CB.status(S, NOW).why === 'week-not-over');
  ok('B7 award() refuses anything that is not a mark', CB.award(S, { id: 'x', kind: 'points' }, NOW).ok === false);

  // A steady week: 13 to 19 Dec, planned Mon 14, Wed 16, Fri 18. Two of three recorded as finished.
  const W = history([watch('2026-12-13', 'walking'), watch('2026-12-14'), watch('2026-12-16')]);
  const later = at('2026-12-21', 10);
  CB.award(W, CB.milestone(W, later), later);
  const wk = CB.milestone(W, later);
  ok('B7 first steady week: 2 of 3 planned sessions recorded', wk && wk.kind === 'week' && /^2 of 3 planned sessions recorded over seven days/.test(wk.why), wk);
  ok('B7 the week mark is also given once', CB.award(W, wk, later).first && CB.milestone(W, later) === null && CB.status(W, later).state === 'waiting');
  ok('B7 the week mark has no shame or absence wording', !/missed|behind|failed|streak|lazy|welcome|back|away/i.test(wk.title + ' ' + wk.why));

  // Days with no record are unknown, never a failed week.
  const U = history([watch('2026-12-13', 'walking'), watch('2026-12-14')]);
  CB.award(U, CB.milestone(U, later), later);
  const us = CB.status(U, later);
  ok('B7 days with no record: no mark, no failure, just waiting', CB.milestone(U, later) === null && us.state === 'waiting' && us.why === 'no-record-for-some-days' && !/fail|miss|streak/i.test(J(us)));
  U.outside.push(watch('2026-12-18'));
  ok('B7 a late watch sync can still complete the week', CB.milestone(U, later)?.kind === 'week');
}

{ // de-duplicated against the existing wins
  const S = history([watch('2026-12-14')]); // the first active day IS the finished planned session
  S.checkins = [{ at: at('2026-11-20', 9) }, { at: at('2026-12-14', 9) }]; // app records, so js/wins.js sees the day too
  const wins = dayWins(S, { now: NOW, key: '2026-12-14', uid: 'local' });
  ok('B7 fixture: js/wins.js has its own quiet line for that day', wins.some(w => w.cat === 'return'), wins.map(w => w.cat));
  ok('B7 the wins list already marks that day: no second mark', CB.returnDay(S, NOW) === '2026-12-14' && CB.milestone(S, NOW) === null);
  ok('B7 ...and without that win the same day would have had a mark (so the check above is the de-duplication)', CB.milestone(S, NOW, { wins: [] })?.kind === 'session');
  const T = history([watch('2026-12-13', 'walking'), watch('2026-12-14')]);
  const id = `local:2026-12-13:comeback-session`;
  ok('B7 a win with the same id blocks it too', CB.milestone(T, NOW, { wins: [{ id, cat: 'training', day: '2026-12-14' }] }) === null);
  ok('B7 ids are tied to the account', CB.milestone(T, NOW, { uid: 'acct-test-1' }).id === 'acct-test-1:2026-12-13:comeback-session');
}

{ // pauses, finished programmes, the member's word alone, no break at all
  const P = history([watch('2026-12-13', 'walking'), watch('2026-12-14')]);
  OPP.setPause(P, { kind: 'pause', from: k(-1), until: k(5), now: NOW - DAY });
  ok('B7 a return during an active pause: neutral, nothing offered', CB.milestone(P, NOW) === null && J(CB.status(P, NOW)) === J({ state: 'neutral', why: 'paused' }));
  const F = history([watch('2026-12-13', 'walking'), watch('2026-12-14')]);
  OPP.setPause(F, { kind: 'finished', from: k(-1), now: NOW - DAY });
  ok('B7 a finished programme: neutral, never a failed streak', CB.milestone(F, NOW) === null && CB.status(F, NOW).why === 'finished');
  const Y = history([watch('2026-12-13', 'walking')]); Y.oppLog = [{ day: '2026-12-14', id: 'plan', status: 'completed', at: at('2026-12-14', 20) }];
  ok('B7 the member\'s word alone is not the recorded action', OPP.range(Y, '2026-12-14', '2026-12-14', NOW)[0].done === 'you' && CB.milestone(Y, NOW) === null && CB.status(Y, NOW).why === 'no-session-yet');
  const N = base(); N.outside = [watch('2026-12-09'), watch('2026-12-11'), watch('2026-12-14')];
  ok('B7 no break: nothing to mark', CB.returnDay(N, NOW) === null && CB.milestone(N, NOW) === null && CB.status(N, NOW).state === 'none');
  ok('B7 a brand-new member: nothing to mark', CB.milestone(base(), NOW) === null && CB.status(base(), NOW).state === 'none');
  const O = history([watch('2026-10-01', 'walking')]); O.outside = [watch('2026-08-03'), watch('2026-10-05')];
  ok('B7 an old pick-up is not dug up later', CB.returnDay(O, NOW) === null);
  // A paused stretch inside the week is not due and not a failure.
  const H = history([watch('2026-12-13', 'walking'), watch('2026-12-14'), watch('2026-12-16')]);
  const later = at('2026-12-28', 10); OPP.setPause(H, { kind: 'pause', from: '2026-12-18', until: '2026-12-20', now: at('2026-12-17') });
  CB.award(H, CB.milestone(H, later), later);
  ok('B7 a paused day inside the week is not counted against it', CB.milestone(H, later)?.why.startsWith('2 of 2'));
}

{ // the optional club celebration preview
  const S = history([watch('2026-12-13', 'walking'), watch('2026-12-14')]);
  const club = { id: 'club-test-1', name: 'Test Club A', members: 12 };
  ok('B7 nothing to share before a mark', CB.celebration(S, club, 'Member A').ok === false);
  CB.award(S, CB.milestone(S, NOW), NOW);
  let c;
  ok('B7 celebration() only builds a preview: no write, nothing sent', reads(S, () => { c = CB.celebration(S, club, '  Member   A  '); }) && c.ok && c.sent === false && c.optional === true);
  ok('B7 exact audience and the chosen display name', c.audience.clubId === 'club-test-1' && c.audience.clubName === 'Test Club A' && /Only members of Test Club A/.test(c.audience.line) && c.displayName === 'Member A');
  ok('B7 the line is neutral', c.text === 'Member A showed up today.');
  ok('B7 no reason, no absence, no former level, no health', !/back|return|again|away|break|days|weeks|level|injur|health|pause|missed|welcome/i.test(c.text) && c.hides.includes('Any reason'));
  ok('B7 keeping it private is one of the two choices', J(c.choices.map(x => x.id)) === J(['share', 'keep']));
  ok('B7 no name or no club: no preview', CB.celebration(S, club, '   ').reason === 'no-name' && CB.celebration(S, {}, 'Member A').reason === 'no-club');
  ok('B7 a long name is cut, control characters removed', CB.celebration(S, club, 'A'.repeat(90)).displayName.length === 40 && CB.celebration(S, club, 'Mem\nber').displayName === 'Mem ber');
}

/* ================= words ================= */
{
  const S = base(); BG.set(S, { time: 300, food: { amount: 2000, currency: 'PKR' }, habits: 1 }, NOW);
  const C = history([watch('2026-12-13', 'walking'), watch('2026-12-14'), watch('2026-12-16')]), later = at('2026-12-21', 10);
  const m1 = CB.milestone(C, later); CB.award(C, m1, later); const m2 = CB.milestone(C, later);
  const E = base(); OPP.setPause(E, { kind: 'pause', from: k(0), until: k(3), now: NOW });
  const ev = LE.apply(base(), { kind: 'travel', from: k(0), to: k(3), effects: ['kit-travel', 'pause', 'test-times'] }, NOW, { locked: true });
  const T = base(); const tr = LE.apply(T, { kind: 'travel', from: k(0), to: k(1), effects: ['kit-travel', 'pause'] }, NOW);
  const said = J([LE.KINDS, LE.EFFECTS, LE.KIND_IDS.map(kind => LE.start(S, { kind, from: k(0), to: k(6), effects: LE.KINDS[kind].effects, now: NOW })),
    LE.start(E, { kind: 'busy', from: k(0), to: k(6), effects: ['pause'], now: NOW }), LE.start(S, { kind: 'busy', from: k(4), to: k(1), now: NOW }), ev, tr, LE.endEarly(T, tr.id, NOW), LE.expire(T, NOW), LE.summary(T, NOW),
    BG.get(S), BG.get(base()), BG.set(base(), { time: -1, food: {}, habits: 7 }), BG.habitRoom(S, 1), BG.week(S, { prep: [{ label: 'x' }] }), BG.week(base(), {}),
    BG.tradeoff(S, { freeMinutes: 20, items: [{ dept: 'training', label: 'workout', minutes: 20 }, { dept: 'meals', label: 'meal', minutes: 35 }] }),
    BG.food(S, { foods: [{ item: 'Oats', amount: 1, unit: 'kg', per: 'week' }], prices: [] }), m1, m2, CB.status(C, later), CB.celebration(C, { id: 'c', name: 'Test Club A' }, 'Member A')]).toLowerCase();
  for (const w of ['accurate', 'validated', 'diagnose', 'treat', 'cure', 'unlock', 'elevate', 'revolutionise', 'game-changer', 'missed', 'lazy', 'behind', 'failed', 'streak', 'we missed you', '\u2014'])
    ok(`words: "${w === '\u2014' ? 'em dash' : w}" never appears`, !said.includes(w));
  ok('words: comeback never greets', !/welcome|hello|good to see|missed you/.test(J([m1, m2, CB.status(C, later), CB.celebration(C, { id: 'c', name: 'Test Club A' }, 'Member A')]).toLowerCase()));
}

console.log(`club-b: ${pass} passed, ${fails} failed`);
if (fails) process.exit(1);
