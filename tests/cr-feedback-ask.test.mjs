// Client retention brief, 27 Dec 2026, phase 4: a question that was seen and ignored waits 14 days too.
// Reproduced on 6f8b8663: with no answer, "Was this useful?" was allowed on each of four days running.
// Mounts the real component on a tiny stand-in page. Run in Asia/Karachi, Asia/Dubai and UTC. Synthetic member only.
import { mountFeedback } from '../js/feedback-ui.js';
import * as U from '../js/usage.js';
import * as A from '../js/askbudget.js';
let fails = 0, n = 0; const ok = (name, c, d) => { n++; if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${!c && d !== undefined ? '  — ' + JSON.stringify(d) : ''}`); };
const DAY = 864e5, T0 = new Date(2026, 11, 27, 13).getTime();
globalThis.document = { hidden: false, createElement: () => ({ className: '', innerHTML: '', attrs: {}, isConnected: false, setAttribute(k, v) { this.attrs[k] = v; }, querySelector: () => null, querySelectorAll: () => [] }), addEventListener() {}, removeEventListener() {} };
const page = () => ({ kids: [], appendChild(b) { b.isConnected = true; this.kids.push(b); } });
const member = (x = {}) => ({ ownerUid: 'u1', profile: { startedAt: T0 - 90 * DAY }, ...x });
// env: the presentation gate's view of the screen. see() lets the dwell time pass.
const screen = (on = true) => { const q = []; return { on, visible: () => true, shown() { return this.on; }, later: fn => { q.push(fn); return fn; }, cancel: h => { const i = q.indexOf(h); if (i >= 0) q.splice(i, 1); }, see() { for (const f of q.splice(0)) f(); } }; };
const mount = (S, now, o = {}) => { const env = o.env || screen(), host = o.host || page(), shown = mountFeedback(host, S, o.surface || 'home_wins', { now, env, save: () => { S.saves = (S.saves || 0) + 1; } }); if (shown && o.see !== false) env.see(); return { shown, host, env, box: host.kids.at(-1) }; };
const tap = (box, data) => { const b = { dataset: data }; box.onclick({ stopPropagation() {}, target: { closest: s => { const k = s.match(/data-(\w+)/)[1]; return k in data ? b : null; } } }); };

{ const S = member(), days = [0, 1, 2, 3].map(i => mount(S, T0 + i * DAY).shown);
  ok('seen and ignored: asked on the first day only', days.join() === 'true,false,false,false', days);
  ok('…still quiet on day 13, may ask on day 14', mount(S, T0 + 13 * DAY).shown === false && mount(S, T0 + 14 * DAY).shown === true);
  const f = U.feedbackOutcomes(S, { now: T0 + 14 * DAY }); ok('silence is "unanswered", never yes or no', f.presented === 2 && f.unanswered === 2 && f.yes === 0 && f.no === 0 && U.summary(S, { now: T0 }).notUseful === 0, f); }
{ const S = member(), a = mount(S, T0), b = mount(S, T0 + 60e3);
  ok('drawn again the same day: the same question, counted once', a.shown && b.shown && S.feedback.shown.length === 1, S.feedback); }
{ const S = member(), env = screen(false), r = mount(S, T0, { env }); env.see();
  ok('drawn but never in view: not counted', r.shown && !S.feedback?.shown?.length && !(S.askLog || []).length, S.feedback);
  ok('…so it may be asked the next day', mount(S, T0 + DAY).shown === true); }
{ const S = member(); mount(S, T0, { see: false }); ok('a render cut short: not counted', !S.feedback?.shown?.length && mount(S, T0 + DAY).shown === true); }
{ const S = member(), r = mount(S, T0); tap(r.box, { fb: 'skip' });
  const f = U.feedbackOutcomes(S, { now: T0 }); ok('"Not now" is a dismissal, not a no', f.skipped === 1 && f.no === 0 && f.unanswered === 0 && mount(S, T0 + DAY).shown === false, f); }
{ const S = member(), r = mount(S, T0); tap(r.box, { fb: 'yes' }); tap(r.box, { fb: 'yes' }); tap(r.box, { fb: 'no' });
  ok('fast repeated taps: one answer', S.feedback.answers.length === 1 && S.feedback.answers[0].ans === 'yes', S.feedback.answers);
  ok('answered: not drawn again the same day', mount(S, T0 + 60e3).shown === false); }
{ const S = member(), r = mount(S, T0); tap(r.box, { fb: 'no' });
  ok('"Not really" is kept with no follow-up', S.feedback.answers.length === 1 && S.feedback.answers[0].ans === 'no' && S.feedback.answers[0].reason === null);
  ok('the note stays on the phone, so the button does not say Send', !/>\s*Send\s*</.test(r.box.innerHTML) && />Save</.test(r.box.innerHTML), r.box.innerHTML);
  tap(r.box, { fbr: 'Too hard' }); ok('an optional reason joins the same answer', S.feedback.answers.length === 1 && S.feedback.answers[0].reason === 'Too hard');
  tap(r.box, { fbnever: '' }); ok('"Don\'t ask again" keeps the "no" and ends it for good', S.feedback.never === true && S.feedback.answers[0].ans === 'no' && mount(S, T0 + 400 * DAY).shown === false); }
{ const S = member(); mount(S, T0); ok('a second place the same day: not asked again', mount(S, T0 + 3600e3, { surface: 'board' }).shown === false); }
{ const S = JSON.parse(JSON.stringify((() => { const s = member(); mount(s, T0); return s; })())); ok('after a cold restart: still remembered', mount(S, T0 + DAY).shown === false); }
{ const S = member(); mount(S, T0); S.ownerUid = 'u2'; ok('another account on this phone has its own count', U.canAsk(S, 'home_wins', { now: T0 + DAY }).ok === true); S.ownerUid = 'u1'; ok('…and the first one keeps theirs', U.canAsk(S, 'home_wins', { now: T0 + DAY }).ok === false); }
{ const S = member(); for (let i = 0; i < 40; i++) mount(S, T0 + i * 15 * DAY); ok('the record stays small', S.feedback.shown.length <= 12, S.feedback.shown.length); }
{ const S = member(); mount(S, T0); ok('a move from Dubai to Karachi does not bring it back', ['Asia/Dubai', 'Asia/Karachi', 'America/New_York', 'UTC'].every(tz => !U.canAsk(S, 'home_wins', { now: T0 + 2 * DAY, tz }).ok)); }
for (const [name, x] of Object.entries({ 'the first three days': { profile: { startedAt: T0 - DAY } }, 'optional questions off': { prefs: { askNone: true } }, 'topic muted': { prefs: { mutedTopics: ['feedback'] } }, 'just listen': { prefs: { listenUntil: T0 + 3600e3 } },
  'another question today': { askLog: [{ topic: 'x', day: A.dayKey(T0), at: T0 - 3600e3 }] }, 'a chosen break': { opps: { v: 1, revs: [], ex: {}, felt: {}, pause: { kind: 'pause', from: A.dayKey(T0), until: null, at: T0 } } },
  'waiting for a person': { mindShare: { at: T0 - 3600e3, answer: 'struggling' } }, 'left the service': { serviceExit: { at: T0 - DAY } } })) ok(`not asked: ${name}`, mount(member(x), T0).shown === false);
console.log(fails ? `${fails} of ${n} FAILED` : `cr-feedback-ask: ALL PASS (${n})`); process.exit(fails ? 1 : 0);
