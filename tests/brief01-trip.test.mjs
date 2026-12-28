// Brief 01 section 4 (25 Dec 2026): the Twin's typed proposals, what it may remember, and the trip journey end to end.
//   "I'm going to Dubai for three days and won't have a gym."
// One synthetic member, the real modules (js/trip.js, js/twin-proposals.js, js/twin-memory.js, js/barrier.js,
// js/opportunity.js, js/twin-consent.js, js/learn.js), a fixed clock. Runs the same in Asia/Dubai and Asia/Karachi:
// every date is a local calendar day. No browser, no network, no model.
import { readFileSync } from 'node:fs';
let fails = 0; const ok = (name, cond, got) => { if (!cond) { fails++; console.log('FAIL', name, got === undefined ? '' : '→ ' + JSON.stringify(got).slice(0, 400)); } };
const TRIP = await import('../js/trip.js'), PR = await import('../js/twin-proposals.js'), MEM = await import('../js/twin-memory.js');
const OPP = await import('../js/opportunity.js'), BAR = await import('../js/barrier.js'), TWC = await import('../js/twin-consent.js'), LEARN = await import('../js/learn.js');
const at = (y, m, d, h = 10) => new Date(y, m - 1, d, h).getTime(), DAYMS = 864e5;
const NOW = at(2026, 12, 25);                       // Friday 25 December 2026, 10:00 local
const OPEN = { exercise: true, steps: true }, HELD = { exercise: false, steps: false };
// Mon, Wed, Fri, Sat sessions; a sore knee; nuts avoided.
const member = (over = {}) => { const S = { ownerUid: 'acct-syn-1', plan: { days: [1, 3, 5, 6], minutes: 45 }, profile: { name: 'Synthetic', pain: ['knee'] }, food: { allergyState: 'known', restrict: { avoid: ['nuts'] } }, sessions: [], ...over }; OPP.trackPlan(S, NOW - 30 * DAYMS); return S; };
const SAID = "I'm going to Dubai for three days and won't have a gym.";
const snap = S => JSON.stringify(S);

/* ================= 1. Understanding the sentence ================= */
{ const t = TRIP.parseTrip(SAID, { now: NOW });
  ok('the sentence is a trip: Dubai, 3 days, no gym', t.isTrip && t.place === 'Dubai' && t.days === 3 && t.noGym === true, t);
  ok('the start date is NOT guessed: one short question is asked', t.startKey === null && t.ask === 'Which day do you leave?');
  const a = TRIP.answerTrip({ ...t, asked: t.ask }, 'tomorrow', { now: NOW });
  ok('"tomorrow" answers it: Sat 26 Dec, nothing else asked', a.startKey === '2026-12-26' && a.ask === null && a.days === 3 && a.place === 'Dubai', a);
  ok('dates given in the sentence need no question', TRIP.parseTrip("I'm going to Dubai tomorrow for three days and won't have a gym", { now: NOW }).ask === null);
  ok('Roman Urdu', (r => r.isTrip && r.place === 'Dubai' && r.days === 3 && r.startKey === '2026-12-26' && r.noGym)(TRIP.parseTrip('main kal dubai ja raha hoon 3 din ke liye, gym nahi hai', { now: NOW })));
  ok('a named weekday is the NEXT such day, by the local calendar', TRIP.parseTrip('travelling to Lahore on Monday for 2 days', { now: NOW }).startKey === '2026-12-28');
  ok('a date in the next year rolls over', TRIP.parseTrip('going to Karachi from 2 Jan for 4 days', { now: NOW }).startKey === '2027-01-02');
  for (const q of ['going to the gym', 'I am going for a walk', 'kal neend nahi aayi', 'how many sets today?', 'I ate 3 roti', 'my knee hurts for three days'])
    ok(`not a trip: "${q}"`, TRIP.parseTrip(q, { now: NOW }).isTrip === false, TRIP.parseTrip(q, { now: NOW }));
  ok('longer than three weeks is not handled as a trip', TRIP.parseTrip('flying to Riyadh for 40 days', { now: NOW }).tooLong === true && TRIP.plan(member(), { ...TRIP.parseTrip('flying to Riyadh tomorrow for 40 days', { now: NOW }) }, { now: NOW, gate: OPEN }) === null);
  ok('late at night the local day is still used', TRIP.parseTrip('going to Dubai tomorrow for 3 days', { now: at(2026, 12, 25, 23) }).startKey === '2026-12-26' && TRIP.parseTrip('going to Dubai tomorrow for 3 days', { now: at(2026, 12, 26, 0) + 60e3 }).startKey === '2026-12-27'); }

/* ================= 2. One combined preview; declining leaves everything intact ================= */
const trip = () => TRIP.answerTrip(TRIP.parseTrip(SAID, { now: NOW }), 'tomorrow', { now: NOW });   // Sat 26, Sun 27, Mon 28
{ const S = member(), before = snap(S), p = TRIP.plan(S, trip(), { now: NOW, gate: OPEN, homeUtcHours: 5 });
  ok('building the preview writes nothing', snap(S) === before);
  ok('dates: Sat 26 Dec to Mon 28 Dec, three days', p.from === '2026-12-26' && p.to === '2026-12-28' && p.days.length === 3 && /Dubai: Sat 26 Dec to Mon 28 Dec \(3 days\)/.test(p.title), p.title);
  ok('training: the two session days (Sat, Mon) switch to the kit you have; Sunday has no session', p.days.map(d => d.training).join() === 'travel-kit,,travel-kit' && p.days[1].walk === true, p.days);
  const text = TRIP.previewText(p);
  ok('ONE preview covers training, movement, food, recovery and reminders', ['Training:', 'Movement:', 'Food:', 'Recovery:', 'Reminders:'].every(k => text.includes(k)), text);
  ok('pain is respected and said', /Still working around your knee/.test(text));
  ok('restricted foods are respected and said; halal stays', /halal and leave out nuts/.test(text));
  ok('the time difference is a fact, not a guess: Dubai is 1 hour behind Karachi', /Dubai is 1 hour behind home/.test(text) && !/Dubai is/.test(TRIP.previewText(TRIP.plan(S, trip(), { now: NOW, gate: OPEN }))));
  ok('it says these dates only, and that the coach\'s and finished sessions are never changed', /For these dates only/.test(text) && /coach's sessions and any session you have already done are never changed/.test(text));
  ok('no banned words, no promise, no clinical claim', !/\b(accurate|validated|diagnos|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i.test(text));
  ok('Review shows day by day', /Sat 26 Dec: session with the kit you have/.test(TRIP.previewText(p, { full: true })) && /Sun 27 Dec: a walk, if you like/.test(TRIP.previewText(p, { full: true })));
  const kept = TRIP.keepCurrent(S, p, NOW);
  ok('Keep current: the plan, exceptions and trips are exactly as they were', kept.changed === false && snap({ ...S, trips: undefined }) === snap({ ...JSON.parse(before), trips: undefined }) && S.trips.list.length === 0 && !S.opps.ex['2026-12-26'], S.trips);
  ok('…and that exact trip is remembered as declined, so the app does not offer it again by itself', TRIP.wasDismissed(S, p.id)); }

/* ================= 3. Accept: once, these dates only, applied on the day by the one today-only writer ================= */
{ const S = member(), plan0 = snap(S.plan), p = TRIP.plan(S, trip(), { now: NOW, gate: OPEN, homeUtcHours: 5 });
  const r = TRIP.accept(S, p, { now: NOW, gate: OPEN });
  ok('accepted: one trip record with an audit entry', r.ok && S.trips.list.length === 1 && r.trip.status === 'accepted' && r.trip.audit[0].what === 'accepted', r);
  ok('the weekly plan itself is untouched', snap(S.plan) === plan0 && OPP.planRev(S) === p.baseRev);
  ok('nothing is applied before the first trip day (today, Friday, is a normal day)', !S.opps.ex[OPP.todayKey(NOW)] && TRIP.applyDay(S, { now: NOW, gate: OPEN }).why === 'no trip today' && !S.profile.setupToday);
  ok('accepting the same preview again changes nothing (applied once)', (b => { const again = TRIP.accept(S, p, { now: NOW + 5000, gate: OPEN }); return again.ok && again.already && snap(S) === b; })(snap(S)));
  ok('the same sentence said again is the same trip, not a second one', TRIP.plan(S, trip(), { now: NOW + 60e3, gate: OPEN }).id === p.id);
  // Saturday: a session day
  const SAT = at(2026, 12, 26, 8), a1 = TRIP.applyDay(S, { now: SAT, gate: OPEN, mayChange: { ok: true }, done: false });
  ok('Saturday: today\'s session uses the travel kit, through the existing today-only exception', a1.applied && S.opps.ex['2026-12-26']?.kind === 'equipment' && S.opps.ex['2026-12-26'].setup === 'travel' && S.profile.setupToday?.key === 'travel' && S.profile.setupToday.day === new Date(SAT).toDateString(), { a1, ex: S.opps.ex });
  ok('applied once: a second look the same day does nothing', TRIP.applyDay(S, { now: SAT + 3600e3, gate: OPEN }).applied === false && Object.keys(S.opps.ex).length === 1);
  ok('the weekly plan is still untouched', snap(S.plan) === plan0);
  ok('gym reminders are quiet on the trip days only', TRIP.remindersQuiet(S, '2026-12-26') && TRIP.remindersQuiet(S, '2026-12-28') && !TRIP.remindersQuiet(S, '2026-12-25') && !TRIP.remindersQuiet(S, '2026-12-29'));
  ok('Home has one line while it is on', /Trip plan on until Mon 28 Dec \(Dubai\)/.test(TRIP.homeLine(S, SAT).text));
  // Sunday: no session
  const a2 = TRIP.applyDay(S, { now: at(2026, 12, 27, 8), gate: OPEN });
  ok('Sunday: no session, so nothing is changed; a walk is offered, not counted', a2.applied === false && /A walk, if you like/.test(a2.line) && !S.opps.ex['2026-12-27']);
  // While away the coach changes the weekly plan
  S.plan.days = [1, 2, 4, 6]; OPP.trackPlan(S, at(2026, 12, 27, 12), 'coach');
  // Monday: the coach set today's session
  const a3 = TRIP.applyDay(S, { now: at(2026, 12, 28, 8), gate: OPEN, mayChange: { ok: false, reason: 'coach-lock' } });
  ok('Monday: the coach set today\'s session, so it is left exactly as the coach set it', a3.applied === false && /coach set today/.test(a3.why) && !S.opps.ex['2026-12-28'] && S.trips.list[0].audit.some(x => /left as it was \(your coach set today's session\)/.test(x.what)), a3);
  // Tuesday: back
  const TUE = at(2026, 12, 29, 8), f = TRIP.finish(S, TUE);
  ok('Tuesday: the trip is closed and the usual plan is simply there', f.ended.length === 1 && S.trips.list[0].status === 'ended' && /usual plan is on from today/.test(f.line) && TRIP.applyDay(S, { now: TUE, gate: OPEN }).why === 'no trip today' && TRIP.homeLine(S, TUE) === null);
  ok('…with the coach\'s newer edit kept: nothing was restored over it', snap(S.plan.days) === '[1,2,4,6]' && OPP.daysOn(S, '2026-12-29').join() === '1,2,4,6');
  ok('the today-only kit does not leak into Tuesday (it is dated to Saturday)', S.profile.setupToday.day !== new Date(TUE).toDateString());
  ok('the audit trail tells the story', (a => a[0].what === 'accepted' && a.some(x => /2026-12-26: travel kit applied/.test(x.what)) && /dates passed/.test(a.at(-1).what))(S.trips.list[0].audit), S.trips.list[0].audit); }

/* ================= 4. Never over a finished session, a hold, or the member's own change ================= */
{ const S = member(), p = TRIP.plan(S, trip(), { now: NOW, gate: OPEN }); TRIP.accept(S, p, { now: NOW, gate: OPEN });
  const SAT = at(2026, 12, 26, 20), r = TRIP.applyDay(S, { now: SAT, gate: OPEN, done: true });
  ok('a session already done is never edited', r.applied === false && /already done/.test(r.why) && !S.opps.ex['2026-12-26'] && !S.profile.setupToday); }
{ const S = member(), p = TRIP.plan(S, trip(), { now: NOW, gate: OPEN }); TRIP.accept(S, p, { now: NOW, gate: OPEN });
  const SAT = at(2026, 12, 26, 8);
  ok('a hold on the day: nothing is applied, and it is not marked as dealt with', TRIP.applyDay(S, { now: SAT, gate: HELD }).why === 'hold' && !S.opps.ex['2026-12-26'] && S.trips.list[0].days[0].applied === null);
  ok('no answer from the safety check counts as a hold (fails closed)', TRIP.applyDay(S, { now: SAT, gate: null }).why === 'hold');
  ok('today\'s decision not ready yet: asked again later, nothing marked', TRIP.applyDay(S, { now: SAT, gate: OPEN, mayChange: { ok: false, reason: 'unknown' } }).why === 'not ready' && S.trips.list[0].days[0].applied === null);
  ok('once the hold lifts the same day, it is applied', TRIP.applyDay(S, { now: SAT + 3600e3, gate: OPEN }).applied === true); }
{ const S = member(), p = TRIP.plan(S, trip(), { now: NOW, gate: OPEN }); TRIP.accept(S, p, { now: NOW, gate: OPEN });
  const SAT = at(2026, 12, 26, 8); BAR.applyToday(S, { kind: 'exception', ex: { kind: 'time', mins: 20, prescribed: 45 }, line: 'x' }, SAT);
  const r = TRIP.applyDay(S, { now: SAT + 60e3, gate: OPEN });
  ok('the member\'s own change for today wins over the trip\'s', r.applied === false && S.opps.ex['2026-12-26'].kind === 'time' && S.timeCap?.mins === 20); }
// a hold at preview time: the training part is withheld and said; the rest still stands
{ const S = member(), p = TRIP.plan(S, trip(), { now: NOW, gate: HELD });
  ok('training on hold: the training and movement parts are withheld, with the reason shown', p.days.every(d => d.training !== 'travel-kit') && p.withheld.some(w => w.dept === 'training' && w.by === 'hard-safety') && /on hold right now/.test(TRIP.previewText(p)), p.withheld);
  ok('…food, recovery and reminders are still offered', ['Food:', 'Recovery:', 'Reminders:'].every(k => TRIP.previewText(p).includes(k)) && !/Training: \d/.test(TRIP.previewText(p))); }

/* ================= 5. The latest state is checked again at Accept ================= */
{ const S = member(), t = trip(), p = TRIP.plan(S, t, { now: NOW, gate: OPEN });
  S.plan.days = [2, 4]; OPP.trackPlan(S, NOW + 60e3, 'coach');                      // the coach edits the plan after the preview
  const before = snap(S), r = TRIP.accept(S, p, { now: NOW + 120e3, gate: OPEN, rebuild: () => TRIP.plan(S, t, { now: NOW + 120e3, gate: OPEN }) });
  ok('the plan changed since the preview: nothing is applied, a fresh preview is returned', r.ok === false && r.reason === 'changed' && snap(S) === before && r.fresh.days.every(d => d.training !== 'travel-kit'), r.reason);
  ok('the fresh preview can then be accepted', TRIP.accept(S, r.fresh, { now: NOW + 180e3, gate: OPEN }).ok === true); }
{ const S = member(), p = TRIP.plan(S, trip(), { now: NOW, gate: OPEN }), b = snap(S);
  ok('a hold that appeared since the preview stops the accept', TRIP.accept(S, p, { now: NOW + 60e3, gate: HELD }).reason === 'hold' && snap(S) === b);
  ok('a preview from yesterday is not accepted as it stands', TRIP.accept(S, p, { now: NOW + 25 * 3600e3, gate: OPEN }).reason === 'expired' && snap(S) === b);
  S.ownerUid = 'acct-syn-2';
  ok('another account on this phone cannot accept it', TRIP.accept(S, p, { now: NOW + 60e3, gate: OPEN }).reason === 'account' && (S.trips?.list || []).length === 0); }

/* ================= 6. Cancelling ================= */
{ const S = member(), plan0 = snap(S.plan), p = TRIP.plan(S, trip(), { now: NOW, gate: OPEN }); TRIP.accept(S, p, { now: NOW, gate: OPEN });
  const SAT = at(2026, 12, 26, 8); TRIP.applyDay(S, { now: SAT, gate: OPEN });
  const c = TRIP.cancel(S, p.id, { now: SAT + 3600e3, done: false });
  ok('cancel mid-trip: today is back to the usual session', c.ok && c.undone === true && !S.opps.ex['2026-12-26'] && !S.profile.setupToday && /Today is back to your usual session/.test(c.line), c);
  ok('…the later days never happen, reminders are back, and the plan was never touched', TRIP.applyDay(S, { now: at(2026, 12, 28, 8), gate: OPEN }).why === 'no trip today' && !TRIP.remindersQuiet(S, '2026-12-28') && snap(S.plan) === plan0 && TRIP.homeLine(S, SAT) === null);
  ok('cancelling twice is harmless', TRIP.cancel(S, p.id, { now: SAT + 7200e3 }).ok === false); }
{ const S = member(), p = TRIP.plan(S, trip(), { now: NOW, gate: OPEN }); TRIP.accept(S, p, { now: NOW, gate: OPEN });
  const SAT = at(2026, 12, 26, 8); TRIP.applyDay(S, { now: SAT, gate: OPEN });
  const c = TRIP.cancel(S, p.id, { now: SAT + 3 * 3600e3, done: true });
  ok('cancel after today\'s session is done: the finished session keeps the record of what was done', c.ok && c.undone === false && S.opps.ex['2026-12-26']?.setup === 'travel'); }
{ const S = member(), p = TRIP.plan(S, trip(), { now: NOW, gate: OPEN }); TRIP.accept(S, p, { now: NOW, gate: OPEN });
  ok('cancel before leaving: nothing was ever applied', TRIP.cancel(S, p.id, { now: NOW + 3600e3 }).ok && Object.keys(S.opps.ex || {}).length === 0 && TRIP.applyDay(S, { now: at(2026, 12, 26, 8), gate: OPEN }).why === 'no trip today'); }

/* ================= 7. Overlapping travel ================= */
{ const S = member(), p1 = TRIP.plan(S, trip(), { now: NOW, gate: OPEN }); TRIP.accept(S, p1, { now: NOW, gate: OPEN });      // Dubai 26–28
  const t2 = TRIP.parseTrip('going to Lahore on Monday for 3 days, no gym', { now: NOW });                                       // Lahore 28–30
  const p2 = TRIP.plan(S, t2, { now: NOW + 60e3, gate: OPEN });
  ok('the overlap is seen and said in the preview before anything changes', p2.overlaps.length === 1 && p2.overlaps[0].id === p1.id && /overlaps your trip to Dubai/.test(TRIP.previewText(p2)), p2.overlaps);
  const b = snap(S); TRIP.keepCurrent(S, p2, NOW + 90e3);
  ok('declining the second trip leaves the first exactly as it was', snap(S.trips.list) === snap(JSON.parse(b).trips.list));
  const r = TRIP.accept(S, p2, { now: NOW + 120e3, gate: OPEN });
  ok('accepting it: the shared day (Mon 28) follows the new trip, once; the others stay with the first', r.ok && TRIP.tripOn(S, '2026-12-28').id === p2.id && TRIP.tripOn(S, '2026-12-26').id === p1.id && TRIP.tripOn(S, '2026-12-30').id === p2.id);
  ok('both trips record the hand-over', S.trips.list[0].audit.some(x => /shared day now follow/.test(x.what)) && r.trip.audit.some(x => /took 1 shared day/.test(x.what)));
  const MON = at(2026, 12, 28, 8); TRIP.applyDay(S, { now: MON, gate: OPEN }); TRIP.applyDay(S, { now: MON + 60e3, gate: OPEN });
  ok('the shared day is applied once, not twice', Object.keys(S.opps.ex).filter(k => k === '2026-12-28').length === 1 && S.trips.list.flatMap(t => t.days).filter(d => d.key === '2026-12-28' && d.applied?.what === 'travel-kit').length === 1);
  TRIP.cancel(S, p2.id, { now: MON + 3600e3 });
  ok('cancelling the second does not bring the first back onto the shared day by itself', TRIP.tripOn(S, '2026-12-28') === null && TRIP.tripOn(S, '2026-12-26')?.id === p1.id); }

/* ================= 8. Offline acceptance ================= */
{ const S = member(), p = TRIP.plan(S, trip(), { now: NOW, gate: OPEN });
  const r = TRIP.accept(S, p, { now: NOW, gate: OPEN, online: false });
  ok('accepted with no connection: saved on the phone and marked so', r.ok && r.trip.sync === 'saved-offline' && r.trip.audit[0].online === false);
  const copy = JSON.parse(snap(S));                                                           // the app is closed and reopened
  ok('it survives a restart and applies on the day without a connection', TRIP.applyDay(copy, { now: at(2026, 12, 26, 8), gate: OPEN }).applied === true);
  ok('back online, accepting the same preview again makes no second trip', TRIP.accept(copy, p, { now: at(2026, 12, 26, 9), gate: OPEN, online: true }).already === true && copy.trips.list.length === 1); }

/* ================= 9. Typed proposals: the order of authority ================= */
{ const base = { subject: 'm1', at: NOW, expiresAt: NOW + DAYMS, effective: { from: '2026-12-26', to: '2026-12-26' }, uncertainty: 'low', consent: 'own', evidence: [{ what: 'said so', source: 'stated', at: NOW }] };
  const P = (id, o) => ({ ...base, id, dept: 'training', kind: 'reduce', basis: 'observation', issue: 'tired', fields: ['minutes'], reason: 'r ' + id, ...o });
  const R = (list, restrictions = []) => PR.resolve(list, { restrictions, subject: 'm1', now: NOW });
  ok('a valid proposal carries every required part', (p => p.ok && ['dept', 'evidence', 'at', 'effective', 'fields', 'reason', 'uncertainty', 'conflicts', 'expiresAt', 'consent'].every(k => k in p.proposal))(PR.proposal(P('a'), { subject: 'm1', now: NOW })));
  for (const [why, bad] of [['another member', { subject: 'm2' }], ['expired', { expiresAt: NOW - 1 }], ['dated in the future', { at: NOW + 3600e3 }], ['no evidence', { evidence: [] }], ['no reason', { reason: '' }], ['no effective dates', { effective: { from: '2026-12-27', to: '2026-12-26' } }], ['unknown department', { dept: 'astrology' }], ['no consent state', { consent: undefined }]])
    ok(`refused: ${why}`, PR.proposal(P('x', bad), { subject: 'm1', now: NOW }).reason === why, PR.proposal(P('x', bad), { subject: 'm1', now: NOW }));
  ok('hard safety first: nothing below it passes a safety stop', (r => r.accepted.length === 0 && r.withheld.every(w => w.by === 'hard-safety'))(R([P('a', { basis: 'client-choice' }), P('b', { basis: 'coach' })], [{ basis: 'hard-safety', dept: 'training', blocks: ['*'], why: 'stop' }])));
  ok('a coach restriction holds the member\'s choice and softer things, not a clinician\'s', (r => r.accepted.map(p => p.id).join() === 'c' && r.withheld.length === 2)(R([P('a', { basis: 'client-choice' }), P('b', { basis: 'preference', issue: 'other', fields: ['x'] }), P('c', { basis: 'clinician' })], [{ basis: 'coach', dept: 'training', blocks: ['minutes', 'x'], why: 'coach set this' }])));
  ok('the member\'s explicit choice beats an observation, which beats a preference', R([P('p', { basis: 'preference' }), P('o', { basis: 'observation' }), P('c', { basis: 'client-choice' })]).priority === 'c');
  ok('two changes to the same field on the same day: one is kept, the other is named as the conflict', (r => r.accepted.length === 1 && r.withheld[0].conflict === r.accepted[0].id)(R([P('a'), P('b', { issue: 'busy' })])));
  ok('one reduction per issue across departments: tiredness does not shorten training AND cut food', (r => r.accepted.length === 1 && /already eased for "tired"/.test(r.withheld[0].why))(R([P('a'), P('f', { dept: 'food', fields: ['kcal'] })])));
  ok('…but different issues, or different dates, may both stand', R([P('a'), P('f', { dept: 'food', fields: ['kcal'], issue: 'travel' })]).accepted.length === 2 && R([P('a'), P('f', { dept: 'food', fields: ['kcal'], effective: { from: '2026-12-30', to: '2026-12-30' } })]).accepted.length === 2);
  ok('no permission, or permission withdrawn: withheld', R([P('a', { consent: 'missing' }), P('b', { consent: 'withdrawn', issue: 'i2', fields: ['y'] })]).accepted.length === 0);
  const model = P('m', { basis: 'clinician', evidence: [{ what: 'the model thinks so', source: 'model' }] });
  ok('a model can never overrule a restriction: its proposal ranks as a preference whatever it claims', PR.proposal(model, { subject: 'm1', now: NOW }).proposal.basis === 'preference' && R([model], [{ basis: 'coach', dept: 'training', blocks: ['*'], why: 'coach' }]).accepted.length === 0);
  ok('something only inferred is never "low uncertainty"', PR.proposal(P('i', { evidence: [{ what: 'pattern', source: 'inferred', count: 4 }] }), { subject: 'm1', now: NOW }).proposal.uncertainty === 'medium');
  ok('the same inputs give the same answer, in any order', snap(R([P('a'), P('b', { issue: 'busy' }), P('c', { dept: 'food', fields: ['k'], issue: 'z' })]).accepted.map(p => p.id).sort()) === snap(R([P('c', { dept: 'food', fields: ['k'], issue: 'z' }), P('b', { issue: 'busy' }), P('a')]).accepted.map(p => p.id).sort()));
  ok('one priority and a short reason', (r => r.priority === 'a' && r.reason === 'r a')(R([P('a')])));
  ok('nothing to decide: quiet, not an error', (r => r.accepted.length === 0 && r.priority === null)(R([]))); }

/* ================= 10. What the Twin may remember ================= */
{ const S = {}, d = n => new Date(NOW - n * DAYMS).toISOString().slice(0, 10);
  const o1 = MEM.observe(S, { topic: 'nutrition', key: 'skips-breakfast', day: d(0), source: 'log' }, NOW);
  ok('one skipped breakfast may trigger an OFFER', o1.offer === true);
  ok('…but it is not a fact, and never a dislike', o1.fact === null && MEM.recall(S, { now: NOW }).length === 0);
  ok('the same day seen twice counts once', MEM.observe(S, { topic: 'nutrition', key: 'skips-breakfast', day: d(0), source: 'log' }, NOW).days === 1);
  MEM.observe(S, { topic: 'nutrition', key: 'skips-breakfast', day: d(2), source: 'log' }, NOW);
  const o3 = MEM.observe(S, { topic: 'nutrition', key: 'skips-breakfast', day: d(4), source: 'log' }, NOW);
  ok('on three different days it becomes a pattern: inferred, "sometimes", never certain, with a count and an expiry', o3.fact?.source === 'inferred' && o3.fact.value === 'sometimes' && o3.fact.confidence <= MEM.INFERRED_MAX_CONFIDENCE && o3.fact.evidence === 3 && o3.fact.expiresAt === NOW + MEM.INFERRED_DAYS * DAYMS, o3.fact);
  ok('a missing log is not evidence of anything', (r => r.ok === false && /missing log is not evidence/.test(r.reason))(MEM.observe(S, { topic: 'nutrition', key: 'no-dinner', day: d(0), source: 'missing-log' }, NOW)) && !S.twinMemory.seen['no-dinner']);
  const st = MEM.remember(S, { topic: 'nutrition', key: 'skips-breakfast', value: 'I eat breakfast after training' }, NOW);
  ok('what the member says replaces the pattern and is marked as stated', st.ok && st.fact.source === 'stated' && st.fact.confidence === 1 && MEM.recall(S, { now: NOW }).length === 1);
  ok('a later sighting does not overrule what they said', MEM.observe(S, { topic: 'nutrition', key: 'skips-breakfast', day: d(0), source: 'log' }, NOW + 1000).fact.source === 'stated');
  const c = MEM.correct(S, st.fact.id, 'No breakfast on weekdays', NOW + 2000);
  ok('correction: the fact becomes what they now say', c.ok && MEM.recall(S, { now: NOW + 3000 })[0].value === 'No breakfast on weekdays');
  ok('deletion: gone, and the same pattern is not quietly learned again', MEM.forget(S, c.fact.id, NOW + 4000).ok && MEM.recall(S, { now: NOW + 5000 }).length === 0 && [d(0), d(1), d(2), d(3)].every((k, i) => MEM.observe(S, { topic: 'nutrition', key: 'skips-breakfast', day: k, source: 'log' }, NOW + 6000 + i).fact === null));
  ok('facts lapse: a stated fact after a year, a pattern after sixty days', (() => { const T = {}; MEM.remember(T, { topic: 'routine', key: 'trains-evening', value: 'evenings' }, NOW); return MEM.recall(T, { now: NOW + 364 * DAYMS }).length === 1 && MEM.recall(T, { now: NOW + 366 * DAYMS }).length === 0; })());
  // sensitive scope
  const Z = {}; MEM.remember(Z, { topic: 'recovery', key: 'sleeps-late', value: 'after midnight', scope: 'sleep' }, NOW);
  ok('a sensitive fact is not used until the member allows that category for joined-up planning', MEM.recall(Z, { now: NOW }).length === 0 && MEM.listAll(Z, NOW).length === 1);
  TWC.grant(Z, ['sleep'], NOW);
  ok('…and is used once they do', MEM.recall(Z, { now: NOW }).length === 1);
  TWC.withdraw(Z, NOW + 1000);
  ok('…and not after they withdraw', MEM.recall(Z, { now: NOW + 2000 }).length === 0);
  ok('topics that are never joined up cannot be stored here at all (cycle, bloods, genes…)', TWC.NEVER_JOINED.every(sc => MEM.remember(Z, { topic: 'recovery', key: 'x-' + sc, value: 'v', scope: sc }, NOW).ok === false));
  ok('bounded: free text is cut, the store has a ceiling, stated facts are kept first', (() => { const B = {}; MEM.remember(B, { topic: 'preference', key: 'likes', value: 'x'.repeat(500) }, NOW); for (let i = 0; i < 260; i++) MEM.remember(B, { topic: 'preference', key: 'k-' + i, value: 'v' }, NOW + i); return B.twinMemory.facts.length <= MEM.MAX_FACTS && MEM.recall(B, { now: NOW + 300 }).every(f => String(f.value).length <= 120); })());
  ok('"what do you remember about me" says how each thing is known', MEM.listAll(Z, NOW)[0].how === 'You told me'); }

/* ================= 11. The evidence stages in js/learn.js are unchanged ================= */
{ const st = Object.fromEntries(LEARN.STAGES.map(s => [s.id, s]));
  ok('small adjustments still need 14 days AND 6 training days', st.learning.days === 14 && st.learning.sessions === 6);
  ok('fuller personalisation still needs 28 days AND 12 training days', st.personal.days === 28 && st.personal.sessions === 12);
  const S = { sessions: Array.from({ length: 3 }, (_, i) => ({ at: NOW - (29 - i) * DAYMS, ex: 'squat', reps: 5, kg: 40 })), profile: {} };
  const L = LEARN.learned(S, { now: NOW });
  ok('time alone is not enough: 29 days with 3 training days is not "Built around you"', L.stage?.id !== 'personal', L.stage); }

/* ================= 12. Wired into the app ================= */
{ const ui = readFileSync(new URL('../js/chatui.js', import.meta.url), 'utf8'), app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  ok('Muhammad shows Accept, Review and Keep current', />Accept<\/button>/.test(ui) && />Review<\/button>/.test(ui) && />Keep current<\/button>/.test(ui));
  ok('the safety and distress checks still run before the trip is read', ui.indexOf("route.reason==='Feeling unsafe'") < ui.indexOf('tr = tripTurn(text)') && ui.indexOf('tr = tripTurn(text)') > 0);
  ok('Home shows the trip line with a cancel, and the day is applied on open and when the app is seen again', /id="tripLine"/.test(html) && /data-tripcancel/.test(app) && /visibilitychange', \(\) => \{ if \(!document\.hidden\) tripTick\(\); \}/.test(app) && /setTimeout\(tripTick/.test(app));
  ok('gym reminders use the trip', /\.filter\(r => !TRIP\.remindersQuiet\(S, OPP\.todayKey\(r\.at\)\)\)/.test(app));
  ok('the trip never writes the weekly plan (source check)', !/S\.plan\b[^;]*=[^=]/.test(readFileSync(new URL('../js/trip.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')));
  ok('no model, no network in the three new modules', ['../js/trip.js', '../js/twin-proposals.js', '../js/twin-memory.js'].every(f => !/\bfetch\(|XMLHttpRequest|import\(/.test(readFileSync(new URL(f, import.meta.url), 'utf8'))));
  ok('the new files are in the offline copy', ["'js/trip.js'", "'js/twin-proposals.js'", "'js/twin-memory.js'"].every(f => sw.includes(f))); }

console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
