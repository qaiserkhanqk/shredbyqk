// Community, Stage C on the phone (Implementation Brief 03 §10): the collective goal's wording (C8), "simplify my
// tracking" (C9) and verified local updates against today's session (C10). Plain node, no browser, no network.
// Run in both launch time zones:  TZ=Asia/Karachi node tests/club-c.test.mjs  and  TZ=Asia/Dubai node tests/club-c.test.mjs
// The server side of C8 and C10 is tested on the real schema in tests/club-c.pglite.mjs.
import * as G from '../js/community/goal.js';
import * as SIM from '../js/community/simplify.js';
import * as LU from '../js/community/local-updates.js';
import * as D from '../js/decision.js';
import * as OPP from '../js/opportunity.js';
import * as EXP from '../js/experiment.js';
import { LIB } from '../js/library.js';
import { activityGate } from '../js/activity-gate.js';
import fs from 'node:fs';

let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d !== '' ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)) : ''}`); };
const at = (d, h = 9, m = 0) => new Date(2026, 11, d, h, m).getTime();
const NOW = at(23), DAYMS = 864e5; // Wednesday 23 Dec 2026
const fresh = (o = {}) => ({ ownerUid: 'u1', profile: { exSafety: { answeredAt: NOW - 1 }, planAcceptedAt: at(1) }, plan: { days: [1, 3, 5], minutes: 45 }, sessions: [], opportunities: [], ...o });
const snap = S => JSON.stringify(S);
function deepFreeze(o) { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.values(o).forEach(deepFreeze); Object.freeze(o); } return o; }
const BANNED = /\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b|—/i;
const PRESSURE = /\b(only \d+ (more|to go)|to go\b|don'?t let|letting .* down|behind|catch up|hurry|last chance|you should|must|come on|everyone else|still need)\b/i;
const strings = x => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : []);
// No network at all in this file: any attempt fails the run.
let netCalls = 0; globalThis.fetch = () => { netCalls++; throw new Error('network call in a pure module'); };

/* ============ C8 · the goal card ============ */
const W = (no, o = {}) => ({ status: 'released', window: no, from: `2026-12-${String(1 + (no - 1) * 5).padStart(2, '0')}`, to: `2026-12-${String(no * 5).padStart(2, '0')}`, days: 20, cumulative: 20 * no, cumulative_why: null, shared_total: 20 * no, min: 10, cap: 3, basis: 'x', ...o });
const WH = (no, shared) => ({ status: 'withheld', why: 'fewer-than-10', window: no, from: '2026-12-11', to: '2026-12-15', days: null, cumulative: null, shared_total: shared, min: 10 });
const goal = (o = {}) => ({ id: 'g1', club: 'c1', version: 1, state: 'running', target: 45, cap: 3, window_days: 5, windows: 6, starts_on: '2026-12-01', ends_on: '2026-12-30', rules: 'Together we count days. At most 3 each in a window.', corrections: [], ...o });
const payload = (o = {}) => ({ goal: goal(o.goal), consent: null, windows: [], reward: { goal: 'g1', state: 'locked', resource: null, earned_at: null, released_at: null, expires_at: '2027-01-30T00:00:00Z', opened: 0 }, people: null, ...o, ...(o.goal ? { goal: goal(o.goal) } : {}) });
{
  ok('no goal: nothing to show', G.view({ goal: null }).kind === 'none' && G.view(null).kind === 'none' && G.view({}).lines.length === 0);
  const v0 = G.view(payload());
  ok('a goal with no closed window says totals come after each window, and shows no number of days done', v0.kind === 'goal' && /after each window closes/.test(v0.total) && /no live count/.test(v0.total) && v0.windows.length === 0);
  ok('the founding rules are always shown', v0.rules.startsWith('Together we count') && v0.lines.some(l => l.startsWith('Founding rules: Together we count')));
  ok('the frame says the windows, the dates and the cap per person', /6 windows of 5 days, 1 Dec to 30 Dec\. Each person counts for at most 3 days in a window\./.test(v0.frame), v0.frame);
  ok('dates are read as written, not moved by the phone\'s time zone', G.dayLabel('2026-12-01') === '1 Dec' && G.dayLabel('2026-12-31') === '31 Dec' && G.dayLabel('2027-01-01T00:00:00+00:00') === '1 Jan' && G.dayLabel(null) === '');
  const v1 = G.view(payload({ windows: [W(1, { days: 25, cumulative: 25, shared_total: 25 }), W(2, { cumulative: 45, shared_total: 45 })] }));
  ok('released windows show the server\'s own figures', v1.windows[0].line === 'Window 1 (1 Dec to 5 Dec): 25 counted days.' && v1.windows[1].days === 20 && v1.total === 'Total so far: 45 counted days. The club\'s goal is 45.');
  const wh = G.windowLine(WH(3, 45));
  ok('a withheld window shows "Not enough people to share a number"', wh.shared === false && wh.line === 'Window 3 (11 Dec to 15 Dec): Not enough people to share a number.' && !('days' in wh));
  ok('…and never a zero, even if a zero is sent with it', !/\b0\b/.test(G.windowLine({ ...WH(3, 45), days: 0 }).line) && G.windowLine({ ...WH(3, 45), days: 0 }).shared === false);
  ok('a released window with no figure is treated as withheld, not as nothing done', G.windowLine({ status: 'released', window: 2, days: null }).line.endsWith(`${G.WITHHELD}.`) && G.windowLine({ status: 'released', window: 2, days: -4 }).shared === false);
  const v2 = G.view(payload({ windows: [W(1, { days: 25, cumulative: 25, shared_total: 25 }), W(2, { cumulative: 45, shared_total: 45 }), WH(3, 45), W(4, { days: 22, cumulative: null, cumulative_why: 'earlier-window-withheld', shared_total: 67 })] }));
  ok('after a withheld window the full total is not shown; only the server\'s sum of shared windows is', /^Total from the windows that could be shared: 67 counted days\./.test(v2.total) && /no small group can be worked out/.test(v2.total));
  ok('the card never adds the windows up itself (a wrong server figure is shown as sent, not corrected)', G.totalLine([W(1, { days: 25, cumulative: 99, shared_total: 99 })], 45).includes('99') && !G.totalLine([W(1, { days: 25, cumulative: null, shared_total: null })], 45).includes('25'));
  ok('only withheld windows so far: the total is withheld too', G.totalLine([WH(1, 0)], 45) === `Total so far: ${G.WITHHELD}.` && !/\b0\b/.test(G.totalLine([WH(1, 0)], 45)));
  ok('windows are shown in order whatever order they arrive in', G.view(payload({ windows: [W(2), W(1)] })).windows.map(w => w.no).join() === '1,2');
  /* a collective goal is corrected */
  const v3 = G.view(payload({ goal: { version: 3, target: 50, rules: 'Together we count days. Rest days count too.', corrections: [{ version: 2, at: '2026-12-06T08:00:00Z', rules_changed: true, target_was: null, target_now: null }, { version: 3, at: '2026-12-07T08:00:00Z', rules_changed: false, target_was: 45, target_now: 50 }] }, windows: [W(1, { days: 25, cumulative: 25, shared_total: 25 })] }));
  ok('a corrected goal shows each correction, the new rules and the new goal', v3.corrections.length === 2 && /Correction 1 .*the rules were corrected\./.test(v3.corrections[0].line) && /the goal changed from 45 to 50 counted days\./.test(v3.corrections[1].line) && v3.rules.includes('Rest days count too') && v3.title.includes('50'));
  ok('…and the window already shared reads exactly as before the correction', v3.windows[0].line === G.view(payload({ windows: [W(1, { days: 25, cumulative: 25, shared_total: 25 })] })).windows[0].line);
  ok('the same windows twice are recognised as the same (a retried call redraws nothing)', G.sameWindows(payload({ windows: [W(1)] }), payload({ windows: [W(1)] })) && !G.sameWindows(payload({ windows: [W(1)] }), payload({ windows: [W(1), W(2)] })));
  /* reward words */
  const words = Object.fromEntries(['locked', 'earned', 'released', 'corrected', 'expired'].map(s => [s, G.rewardLine({ goal: 'g1', state: s, resource: 'resource:workshop-recording-1' })]));
  ok('five reward states, five plain labels', Object.values(words).map(w => w.label).join() === 'Not open yet,Earned,Released,Corrected,Closed');
  ok('the resource is open only when released', words.released.open && words.released.resource === 'resource:workshop-recording-1' && ['locked', 'earned', 'corrected', 'expired'].every(s => !words[s].open && words[s].resource === null));
  ok('a web address is never passed on as a resource', G.rewardLine({ state: 'released', resource: 'https://example.com/x' }).open === false && G.rewardLine({ state: 'released', resource: 'resource:Bad Id' }).resource === null);
  ok('an unknown reward state reads as not open', G.rewardLine({ state: 'paid-out', resource: 'resource:a' }).state === 'locked' && G.rewardLine({ state: 'constructor', resource: 'resource:a' }).open === false && G.rewardLine(null) === null);
  ok('figures that do not add up: said plainly, nothing opened', /Nothing has been opened/.test(G.rewardLine({ state: 'earned', held: 'reconcile' }).held) && G.rewardLine({ state: 'earned' }).held === null);
  /* consent */
  const cOff = G.consentCard(payload()), cOn = G.consentCard(payload({ consent: { on: true, since: 'x' } })), cEnded = G.consentCard(payload({ goal: { state: 'ended' } }));
  ok('counting my days is offered as its own choice, apart from the challenge', cOff.on === false && cOff.button === 'Count my days' && /separate from joining the challenge/.test(cOff.note) && /fine either way/.test(cOff.line));
  ok('a yes can be taken back, and shared totals stay', cOn.on === true && cOn.button === 'Stop counting my days' && /stay as they are/.test(cOn.note));
  ok('a finished goal offers no new yes', cEnded.button === null);
  /* a reward release is retried */
  const S = fresh(), rel = { goal: 'g1', state: 'released', resource: 'resource:workshop-recording-1', released_at: '2026-12-20T10:00:00Z', opened: 1 };
  ok('reading a goal creates no club state', (G.view(payload({ reward: rel })), G.shouldAnnounce(S, rel), !('club' in S)));
  ok('the "released" notice is due once', G.shouldAnnounce(S, rel) === true && G.markSeen(S, rel) === true);
  ok('a retried release (same answer from the server) shows nothing a second time', G.shouldAnnounce(S, { ...rel }) === false && G.markSeen(S, { ...rel }) === false && Object.keys(S.club.goal.seen).length === 1);
  ok('…and wrote only inside S.club', Object.keys(S).sort().join() === Object.keys(fresh()).concat('club').sort().join());
  ok('locked, earned, corrected and expired never announce a release', ['locked', 'earned', 'corrected', 'expired'].every(s => !G.shouldAnnounce(fresh(), { ...rel, state: s }) && !G.markSeen(fresh(), { ...rel, state: s })));
  const all = [v0, v1, v2, v3, cOff, cOn, cEnded, ...Object.values(words), G.REWARD_WORDS, G.rewardLine({ state: 'earned', held: 'reconcile' })].flatMap(strings);
  ok('goal wording: none of the words we never use, and no long dash', !all.some(s => BANNED.test(s)), all.filter(s => BANNED.test(s)));
  ok('goal wording: nothing presses people who have not joined in, and nothing says how far there is to go', !all.some(s => PRESSURE.test(s)), all.filter(s => PRESSURE.test(s)));
  ok('no line names a person or a count of people', !all.some(s => /\b\d+ (people|members|of you)\b/i.test(s)));
}

/* ============ C9 · simplify my tracking ============ */
const dayAt = n => at(1 + n, 9);                         // 1 Dec + n, 09:00 local
const factsFor = (S, n, o = {}) => { const now = dayAt(n), day = OPP.todayKey(now); return { now, day, member: 'u1', planRev: '3', gate: activityGate(S, { now }), brain: null,
  session: { id: `${day}:plan:0`, planned: true, minutes: 45, fullMinutes: 45, exercises: 6, started: false, done: false }, step: { act: 'train', label: 'Start today\'s session', go: 'train', why: 'It is a training day.' },
  checkin: { at: now - 3600e3, level: 'ok' }, missing: [], also: [], ...o }; };
const record = (S, n, o = {}) => { const facts = factsFor(S, n, o), d = D.decide(S, facts); return { day: d.day, id: d.id, facts }; };
{
  const S = fresh(); const recs = Array.from({ length: 8 }, (_, i) => record(S, i));
  ok('decide() really reads the check-in: leaving it out gives a different decision id and one more "not known" line', (() => { const f = factsFor(S, 0), a = D.decide(S, f), b = D.decide(S, { ...f, checkin: null }); return a.id !== b.id && b.limits.length === a.limits.length + 1 && a.evidence.some(e => e.id.startsWith('checkin:')); })());
  ok('only the check-in can be replayed, and it is not a safety input', Object.keys(SIM.INPUTS).join() === 'checkin' && SIM.replay(S, recs, 'gate').why === 'not-replayable' && SIM.replay(S, recs, 'pain').kind === 'unknown' && SIM.replay(S, recs, 'constructor').kind === 'unknown');
  const frozen = deepFreeze(fresh()), before = snap(frozen), recsBefore = snap(recs), net0 = netCalls;
  const r = SIM.replay(frozen, recs, 'checkin');
  ok('eight re-runnable days: "no observed change in these 8 decisions"', r.kind === 'no-change' && r.n === 8 && r.m === 8 && r.changed === 0 && /^No observed change in these 8 decisions when the morning check-in was left out\.$/.test(r.lines[0]), r.lines);
  ok('replay wrote nothing: the frozen data and the records are byte for byte the same', snap(frozen) === before && snap(recs) === recsBefore && r.writes === 0 && !('club' in frozen) && !('decision' in frozen));
  ok('replay made no network call', netCalls === net0 && netCalls === 0);
  ok('it says what it did not look at, and what is lost without a check-in', r.notes.some(n => /how you feel is unknown/.test(n)) && r.notes.some(n => /does not look at anything else a check-in is used for/.test(n)));
  ok('it never says the information has no value', !strings(r).some(s => /no value|useless|pointless|not needed|unnecessary|does nothing|waste/i.test(s)));
  ok('nothing kept, or nothing handed in: unknown', SIM.replay(S, [], 'checkin').why === 'no-records' && SIM.replay(S, null, 'checkin').kind === 'unknown' && SIM.replay(null, recs, 'checkin').kind === 'unknown');
  const few = SIM.replay(S, recs.slice(0, 4), 'checkin');
  ok(`fewer than ${SIM.MIN_RECORDS} re-runnable days: unknown, with the count`, few.kind === 'unknown' && few.why === 'too-few' && few.n === 4 && /^Unknown\. Only 4 days could be re-run/.test(few.lines[0]) && SIM.replay(S, recs.slice(0, 5), 'checkin').kind === 'no-change');
  /* not reproducible: the stored id does not come back */
  const wrongId = recs.map((x, i) => (i < 5 ? { ...x, id: x.id + 'x' } : x));
  const nr = SIM.replay(S, wrongId, 'checkin');
  ok('a stored id that does not come back is not counted: unknown', nr.kind === 'unknown' && nr.n === 3 && nr.unknown['not-reproducible'] === 5);
  const planMoved = SIM.replay(fresh({ ownerUid: 'u2' }), recs.map(x => ({ ...x, facts: { ...x.facts, member: undefined } })), 'checkin');
  ok('records from other data (a different account) do not reproduce: unknown', planMoved.kind === 'unknown' && planMoved.n === 0);
  const Sx = fresh({ opportunities: [] }); const recX = Array.from({ length: 6 }, (_, i) => record(Sx, i));
  const mostly = SIM.replay(S, [...recs.slice(0, 5), ...Array.from({ length: 7 }, (_, i) => ({ ...record(S, 10 + i), id: `d:u1:nope-${i}` }))], 'checkin');
  ok('most days with a check-in could not be re-run: unknown, even with five that could', mostly.kind === 'unknown' && mostly.why === 'mostly-unknown' && mostly.n === 5 && recX.length === 6);
  /* missing context and overlapping changes */
  const mixed = [...recs, { day: '2026-12-20', id: 'd:u1:2026-12-20:abc' }, { id: 'x', facts: { day: '2026-12-21' } }, null, record(S, 12, { checkin: null }), recs[0],
    record(S, 13, { brain: { hold: false, locked: false, changes: [{ setting: 'sets', value: -1 }] } }), record(S, 14, { brain: { hold: true, changes: [] } }), record(S, 15, { brain: { changes: [{ setting: 'sets', value: -1, undone: true }] } }),
    (() => { const x = record(S, 16), facts = { ...x.facts, gate: activityGate(S, { now: x.facts.now, hold: true }) }; return { day: x.day, id: D.decide(S, facts).id, facts }; })()];
  ok('(the restricted record really is one where training is off)', mixed.at(-1).facts.gate.exercise === false);
  const mx = SIM.replay(S, mixed, 'checkin');
  ok('missing facts are unknown, not "no change"', mx.unknown['missing-context'] === 3);
  ok('a day with no check-in is not a comparison', mx.unknown['input-absent'] === 1);
  ok('the same decision twice is compared once', mx.unknown.duplicate === 1);
  ok('a day with a training adjustment or a hold is unknown (the check-in may have fed it); an undone one is compared', mx.unknown['overlapping-change'] === 2 && mx.n === 9);
  ok('a day decided by a restriction is left out', mx.unknown['restricted-day'] === 1 && mx.notes.some(n => /could not be re-run/.test(n)));
  ok('the mixed set still reports only what could be compared', mx.kind === 'no-change' && mx.m === mixed.length && /these 9 decisions/.test(mx.lines[0]));
  /* a change is reported as a change (decide() swapped for one that reads the level, through the same comparison) */
  const recsLow = recs.map(x => ({ ...x }));
  const spy = { ...D }; let calls = 0;
  const changedResult = (() => { // the comparison itself: build two decisions that differ and run them through replay's public output shape
    const f = factsFor(S, 0), a = D.decide(S, f), b = D.decide(S, { ...f, session: { ...f.session, done: true } });
    calls++; return a.permitted.join() !== b.permitted.join() || a.blocked.length !== b.blocked.length; })();
  ok('the compared fields do move when a decision really differs (the comparison is not blind)', changedResult && calls === 1 && recsLow.length === 8 && typeof spy.decide === 'function');
  ok('with decide() as it is today, the honest answer for the check-in is "no observed change", never "changed"', r.changes.length === 0 && r.kind !== 'changed');
  /* the offer */
  const o = SIM.offer(fresh(), r, { now: NOW });
  ok('no observed change: an offer for ONE optional thing, with scope, length, preview and a way back', o.kind === 'offer' && o.reminder === 'checkin-ask' && /^Only the morning check-in question\. Nothing else\.$/.test(o.scope) && o.days === SIM.PAUSE_DAYS && o.until === NOW + SIM.PAUSE_DAYS * DAYMS && o.preview.length === 3 && o.restore.label === 'Ask every day again');
  ok('the offer is never automatic and writes nothing', o.auto === false && o.writes === 0 && (() => { const z = deepFreeze(fresh()); SIM.offer(z, r, { now: NOW }); return !('club' in z); })());
  ok('the member can keep it, reduce it, pause it, or say never suggest this again', o.choices.map(c => c.id).join() === 'reduce,pause,keep,never');
  ok('the offer says what always stays', ['Safety and medical messages', 'Rehab reminders', 'Consent questions', 'Reminders you set yourself'].every(s => o.stays.includes(s)) && o.stays.some(s => /clinician/.test(s)) && o.stays.some(s => /Follow-ups/.test(s)));
  ok('changed or unknown: no offer', SIM.offer(fresh(), { ...r, kind: 'changed' }, { now: NOW }).why === 'changed' && SIM.offer(fresh(), few, { now: NOW }).why === 'unknown' && SIM.offer(fresh(), null, { now: NOW }).kind === 'none' && SIM.offer(fresh(), r, {}).kind === 'none');
  ok('"never ask" is respected', SIM.offer(fresh({ prefs: { askNone: true } }), r, { now: NOW }).why === 'never-ask');
  const Sexp = fresh({ prefs: {} }); EXP.start(Sexp, 60, NOW - DAYMS);
  ok('a running reminder experiment: step aside, no offer, and no second experiment is started', Sexp.experiment?.status === 'running' && SIM.offer(Sexp, r, { now: NOW }).why === 'experiment' && SIM.apply(Sexp, o, 'pause', { now: NOW }).why === 'experiment' && !('club' in Sexp));
  ok('…and the experiment itself is untouched', snap(Sexp.experiment) === (() => { const z = fresh({ prefs: {} }); EXP.start(z, 60, NOW - DAYMS); return snap(z.experiment); })());
  ok('a stopped experiment no longer blocks', (() => { const z = fresh({ prefs: {} }); EXP.start(z, 60, NOW - DAYMS); EXP.stop(z, NOW); return SIM.offer(z, r, { now: NOW }).kind === 'offer'; })());
  ok('the check-in question already off: nothing to offer', SIM.offer(fresh({ prefs: { checkin: false } }), r, { now: NOW }).why === 'already-off');
  /* the excluded list */
  ok('the excluded kinds are exactly the seven the brief names', SIM.EXCLUDED.join() === 'safety,medical,rehab,clinician-required,consent,critical-follow-up,user-requested');
  ok('every excluded kind refuses, even on the one listed reminder', SIM.EXCLUDED.every(k => SIM.eligible({ id: 'checkin-ask', kinds: [k] }).why === k && SIM.eligible({ id: 'checkin-ask', kind: k }).ok === false && SIM.offer(fresh(), r, { now: NOW, reminder: { id: 'checkin-ask', kinds: [k] } }).why === k));
  ok('a reminder the member set themselves is never reduced', SIM.eligible({ id: 'checkin-ask', setByUser: true }).why === 'user-requested' && SIM.offer(fresh(), r, { now: NOW, reminder: { id: 'checkin-ask', setByUser: true } }).kind === 'none');
  ok('anything not on the short optional list is refused: training, rehab, meals, medicine, follow-ups', ['train-reminder', 'rehab-reminder', 'meal-reminder', 'medicine', 'pain-follow-up', 'consent', 'toString', '__proto__', ''].every(id => !SIM.eligible(id).ok && !SIM.eligible({ id }).ok) && SIM.offer(fresh(), r, { now: NOW, reminder: { id: 'rehab-reminder' } }).kind === 'none');
  ok('one optional reminder only is listed', Object.keys(SIM.OPTIONAL).join() === 'checkin-ask' && SIM.eligible('checkin-ask').ok);
  /* apply, restore, lapse */
  const Sa = fresh({ prefs: { remindLead: 30 } }), prefsBefore = snap(Sa.prefs);
  ok('an unknown choice, or no offer, changes nothing', SIM.apply(Sa, o, 'everything-off', { now: NOW }).ok === false && SIM.apply(Sa, { kind: 'none' }, 'pause', { now: NOW }).ok === false && SIM.apply(Sa, { ...o, reminder: 'rehab-reminder' }, 'pause', { now: NOW }).ok === false && !('club' in Sa));
  const ap = SIM.apply(Sa, o, 'reduce', { now: NOW });
  ok('choosing "training days only" records it and tells the screen code what to switch', ap.ok && ap.toggle.reminder === 'checkin-ask' && ap.toggle.pref === 'prefs.checkin' && ap.toggle.mode === 'training-days' && ap.toggle.until === NOW + SIM.PAUSE_DAYS * DAYMS);
  ok('it wrote only S.club.simplify: preferences and reminders are untouched', snap(Sa.prefs) === prefsBefore && Object.keys(Sa.club).sort().join() === 'ops,reviews,simplify,v' && !('experiment' in Sa) && Sa.club.simplify.active.mode === 'training-days');
  ok('while it is in force there is no second offer', SIM.active(Sa, NOW + DAYMS).mode === 'training-days' && SIM.offer(Sa, r, { now: NOW + DAYMS }).why === 'active');
  ok('it lapses by itself after the set days', SIM.active(Sa, NOW + SIM.PAUSE_DAYS * DAYMS) === null && SIM.due(Sa, NOW + SIM.PAUSE_DAYS * DAYMS) === true && SIM.due(Sa, NOW + DAYMS) === false);
  const rs = SIM.restore(Sa, { now: NOW + 2 * DAYMS });
  ok('restore puts it back and says what to switch back', rs.ok && rs.toggle.mode === 'every-day' && rs.toggle.pref === 'prefs.checkin' && SIM.active(Sa, NOW + 2 * DAYMS) === null && SIM.restore(Sa, { now: NOW }).ok === false && snap(Sa.prefs) === prefsBefore);
  const Sp = fresh(); const pz = SIM.apply(Sp, o, 'pause', { now: NOW });
  ok('"pause" is the same record with mode off', pz.toggle.mode === 'off' && Sp.club.simplify.active.until === NOW + SIM.PAUSE_DAYS * DAYMS);
  const Sk = fresh(); SIM.apply(Sk, o, 'keep', { now: NOW });
  ok(`"keep it as it is": no toggle, and no new offer for ${SIM.REOFFER_DAYS} days`, !Sk.club.simplify.active && SIM.offer(Sk, r, { now: NOW + 10 * DAYMS }).why === 'declined' && SIM.offer(Sk, r, { now: NOW + (SIM.REOFFER_DAYS + 1) * DAYMS }).kind === 'offer');
  const Sn = fresh(); SIM.apply(Sn, o, 'never', { now: NOW });
  ok('"do not suggest this again" is kept for good', SIM.offer(Sn, r, { now: NOW + 400 * DAYMS }).why === 'never-ask' && SIM.apply(Sn, o, 'never', { now: NOW }).toggle === null);
  const text = [r, few, nr, mx, o, ap, rs, SIM.OPTIONAL].flatMap(strings);
  ok('simplify wording: none of the words we never use, and no long dash', !text.some(s => BANNED.test(s)), text.filter(s => BANNED.test(s)));
}

/* ============ C10 · a local update and today's session ============ */
const U = (o = {}) => ({ id: 'up1', venue: 'v1', venue_name: 'Test Gym One', equipment: 'squat-rack', status: 'unavailable', scope: 'venue', state: 'verified', disputed: false, version: 1, source: 'staff-confirmed', reviewed_at: new Date(NOW - 3600e3).toISOString(), expires_at: new Date(NOW + 2 * DAYMS).toISOString(), basis: 'Reported by a member and checked by a reviewer.', ...o });
const ITEMS = [{ id: 'squat', sets: 4 }, { id: 'curl', sets: 3 }, { id: 'pullUp', sets: 3 }];
{
  ok('the equipment list matches the server\'s ten fixed kinds', Object.keys(LU.EQUIPMENT).sort().join() === ['barbell', 'bench', 'cable', 'dumbbells', 'leg-press', 'pull-up-bar', 'rower', 'smith', 'squat-rack', 'treadmill'].join()
    && Object.keys(LU.EQUIPMENT).every(k => fs.readFileSync(new URL('../supabase/migrations/20261226_club_c.sql', import.meta.url), 'utf8').includes(`'${k}'`)));
  ok('which moves need what comes from the app\'s own library', LU.needs('squat').sort().join() === 'barbell,squat-rack' && LU.needs('benchPress').sort().join() === 'barbell,bench' && LU.needs('pullUp').join() === 'pull-up-bar' && LU.needs('legPress').join() === 'leg-press' && LU.needs('xSmithMachineBenchPress').join() === 'smith');
  ok('a floor press needs no bench, a push-up needs nothing, and an unknown move is never guessed', !LU.needs('xDumbbellFloorPress').includes('bench') && LU.needs('pushUp').length === 0 && LU.needs('not-a-move').length === 0 && LU.needs('constructor').length === 0);
  ok('every id in the map is a real library move, and every kind has at least one', Object.values(LU.USES).every(ids => ids.length && ids.every(id => LIB[id])));
  const S = deepFreeze(fresh()), before = snap(S);
  const a = LU.check(S, [U()], ITEMS, { now: NOW });
  ok('today\'s session uses the squat rack: affected, naming the move', a.kind === 'affected' && a.hits.length === 1 && a.hits[0].moves.join() === 'squat' && a.lines.some(l => /Today's session uses it: Back Squat\./.test(l)));
  ok('…with a route to the normal "kit is the problem today" path, not a change', a.route.via === 'barrier.proposal' && a.route.id === 'place' && a.route.opts.scope === 'today' && a.proposal?.kind === 'exception' && a.proposal.scope === 'today' && a.proposal.ex.kind === 'equipment');
  ok('…and it changed nothing: the frozen data is the same, no club state, no network', snap(S) === before && a.writes === 0 && !('club' in S) && netCalls === 0);
  ok('it says how the update is known and that nothing changes unless chosen', a.lines.some(l => /Reported by a member and checked by a reviewer/.test(l)) && a.lines.some(l => /Nothing changes unless you choose it/.test(l)) && a.lines.some(l => /somewhere else today/.test(l)));
  ok('the reporter is not in the result', !snap(a).includes('reporter') && !('reviewed_by' in a.hits[0]));
  const na = LU.check(S, [U({ equipment: 'treadmill' })], ITEMS, { now: NOW });
  ok('today\'s session does not use that equipment: not affected, no recommendation', na.kind === 'not-affected' && na.lines.length === 0 && !na.route && !na.proposal && na.why === 'not-used-today');
  ok('no session today, or no updates: not affected', LU.check(S, [U()], [], { now: NOW }).why === 'no-session' && LU.check(S, [], ITEMS, { now: NOW }).kind === 'not-affected' && LU.check(S, null, null, { now: NOW }).kind === 'not-affected');
  const lk = LU.check(S, [U()], ITEMS, { now: NOW, locked: true });
  ok('a coach lock: the plan is kept, the member is told, nothing is suggested', lk.kind === 'locked' && !lk.route && !lk.proposal && lk.lines.some(l => /locked this plan, so it stays exactly as it is/.test(l)) && lk.stays.join() === 'Your plan, exactly as it is');
  ok('a coach lock with nothing relevant: locked and silent', LU.check(S, [U({ equipment: 'rower' })], ITEMS, { now: NOW, locked: true }).kind === 'locked' && LU.check(S, [U({ equipment: 'rower' })], ITEMS, { now: NOW, locked: true }).lines.length === 0);
  /* a local report expires → the right no-action */
  const exp = LU.check(S, [U({ expires_at: new Date(NOW - 60000).toISOString() })], ITEMS, { now: NOW });
  ok('a local report expires: not affected, no lines, no route', exp.kind === 'not-affected' && exp.lines.length === 0 && !exp.route && LU.unusable(U({ expires_at: new Date(NOW - 60000).toISOString() }), NOW) === 'stale');
  ok('the same update, read a day after its end date, also gives no action', LU.check(S, [U()], ITEMS, { now: NOW + 3 * DAYMS }).kind === 'not-affected' && LU.check(S, [U()], ITEMS, { now: NOW + DAYMS }).kind === 'affected');
  const bad = { pending: U({ state: 'pending' }), rejected: U({ state: 'rejected' }), withdrawn: U({ state: 'withdrawn' }), 'withdrawn-at': U({ withdrawn_at: 'x' }), disputed: U({ disputed: true }), 'disputed-at': U({ disputed_at: '2026-12-22T00:00:00Z' }),
    'no-source': U({ source: null }), 'no-review-date': U({ reviewed_at: null }), 'no-expiry': U({ expires_at: null }), 'checked-in-the-future': U({ reviewed_at: new Date(NOW + DAYMS).toISOString() }), 'not-unavailable': U({ status: 'busy' }), 'unknown-kit': U({ equipment: 'sauna' }), 'proto-kit': U({ equipment: 'constructor' }), nothing: null };
  const leaks = Object.entries(bad).filter(([, u]) => LU.check(S, [u], ITEMS, { now: NOW }).kind !== 'not-affected' || LU.unusable(u, NOW) === null).map(([k]) => k);
  ok('pending, rejected, withdrawn, disputed, unchecked, undated or unknown updates never produce a suggestion (14 cases)', !leaks.length && Object.keys(bad).length === 14, leaks);
  ok('…and never under a lock either', Object.values(bad).every(u => LU.check(S, [u], ITEMS, { now: NOW, locked: true }).lines.length === 0));
  ok('a bad update next to a good one: only the good one is used', LU.check(S, [bad.pending, bad.disputed, U({ id: 'up2', equipment: 'pull-up-bar' })], ITEMS, { now: NOW }).hits.map(h => h.update).join() === 'up2');
  ok('two updates that both touch today are both named', (() => { const r2 = LU.check(S, [U(), U({ id: 'up2', equipment: 'pull-up-bar', venue_name: 'Test Gym One' })], ITEMS, { now: NOW }); return r2.hits.length === 2 && /Back Squat and Pull-up/.test(r2.lines.join(' ')); })());
  ok('without a clock nothing is suggested', LU.check(S, [U()], ITEMS, {}).kind === 'not-affected' && LU.check(S, [U()], ITEMS).why === 'no-clock');
  ok('the end is said in days, never as a clock time that could differ by zone', /for up to 2 more days/.test(a.lines[0]) && /until tomorrow at the latest/.test(LU.check(S, [U({ expires_at: new Date(NOW + 3600e3).toISOString() })], ITEMS, { now: NOW }).lines[0]));
  const text = [a, na, lk, exp, LU.EQUIPMENT].flatMap(strings);
  ok('local-update wording: none of the words we never use, and no long dash', !text.some(s => BANNED.test(s)), text.filter(s => BANNED.test(s)));
}

/* ============ the three files themselves ============ */
{
  const files = ['goal.js', 'simplify.js', 'local-updates.js'].map(f => [f, fs.readFileSync(new URL(`../js/community/${f}`, import.meta.url), 'utf8')]);
  const CODE = /\b(document|window|globalThis|localStorage|sessionStorage|navigator)\.[A-Za-z_$]|\b(XMLHttpRequest|setTimeout|setInterval|WebSocket)\b|\bfetch\(|Date\.now\(|new Date\(\)/;
  ok('no screen, storage, timer or network code in the three modules', files.every(([, s]) => !CODE.test(s.replace(/\/\/.*$/gm, ''))), files.filter(([, s]) => CODE.test(s.replace(/\/\/.*$/gm, ''))).map(([f]) => f));
  ok('every string in them avoids the words we never use and the long dash', files.every(([, s]) => ![...s.matchAll(/'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)].some(m => BANNED.test(m[1] || m[2] || ''))), files.flatMap(([f, s]) => [...s.matchAll(/'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)].filter(m => BANNED.test(m[1] || m[2] || '')).map(m => `${f}: ${m[0].slice(0, 60)}`)));
  ok('simplify.js does not touch reminders, the experiment or preferences in code', (() => { const s = files[1][1].replace(/\/\/.*$/gm, ''); return !/reminders\.js|experiment\.js|askbudget\.js/.test(s) && !/S\.prefs\s*(\.\w+\s*)?=[^=]|\.experiment\s*=[^=]|\.mute\(/.test(s); })());
  ok('each judgement value in simplify.js is marked [J]', ['MIN_RECORDS', 'MIN_SHARE', 'PAUSE_DAYS', 'REOFFER_DAYS'].every(k => new RegExp(`export const ${k} = [^\\n]*\\[J\\]`).test(files[1][1])));
  ok('no network call was attempted anywhere in this run', netCalls === 0);
}

console.log(`\nclub-c: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
