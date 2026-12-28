// Consent belongs to the account, not the phone (pre-launch brief §5), lock-screen words (QK decision H) and chosen
// pauses (QK decision I), 20 Dec 2026. Synthetic accounts only ('acct-A', 'acct-B'); no network, no real data.
//
// Covers: per-account food AI consent (a second person never inherits a yes; a legacy yes is "unconfirmed"; a legacy
// "no" is kept), sign-out or account change during photo preparation, upload, the busy-server retry and the answer,
// the 3D server consent, sign-out ending the push address, generic notification text by default, and the optional
// prompts a chosen pause holds.
import { readFileSync } from 'node:fs';

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; } else { fail++; console.log('FAIL', name, extra); } };

// A tiny localStorage, so the stores under test are the real ones.
const mem = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear() }; };
globalThis.localStorage = mem();

const OWN = await import('../js/owner.js');
const AG = await import('../js/aigate.js');
const FC = await import('../js/foodcloud.js');
const FP = await import('../js/foodphoto.js');
const S3 = await import('../js/server3d.js');
const LNX = await import('../js/localnotify.js');
const MOT = await import('../js/motivate.js');
const PUSH = await import('../js/push.js');
const PC = await import('../tools/push-checkins.mjs');

AG.setAgeSource(() => ({ age: 30, at: Date.now() }));
const A = 'acct-A', B = 'acct-B';
let who = A; // who is signed in on the phone right now
FC.FOODCLOUD_CONFIG.getUid = () => who;
const KEY = 'shred_food_cloud_v1';
const reset = v => { localStorage.clear(); if (v !== undefined) localStorage.setItem(KEY, JSON.stringify(v)); };

/* ---------- 1. the consent record ---------- */
{
  ok('nothing stored → unconfirmed', OWN.consentOf(null, A) === 'unconfirmed');
  ok('legacy yes (no account on it) → unconfirmed, asked again', OWN.consentOf({ on: true }, A) === 'unconfirmed');
  ok('legacy "off" → kept as no, for everyone', OWN.consentOf({ off: true }, A) === 'no' && OWN.consentOf({ off: true }, B) === 'no' && OWN.consentOf({ off: true }, null) === 'no');
  let rec = OWN.consentSet({ off: true }, A, true, 1000);
  ok('A says yes after a legacy no: yes for A', OWN.consentOf(rec, A) === 'yes');
  ok('…the legacy no still holds for B', OWN.consentOf(rec, B) === 'no');
  rec = OWN.consentSet(null, A, true, 1000);
  ok('A\'s yes is not B\'s', OWN.consentOf(rec, B) === 'unconfirmed' && OWN.consentOf(rec, null) === 'unconfirmed');
  rec = OWN.consentSet(rec, B, false, 2000);
  ok('B\'s no does not change A\'s yes', OWN.consentOf(rec, A) === 'yes' && OWN.consentOf(rec, B) === 'no');
  rec = OWN.consentSet(rec, A, false, 3000);
  ok('A withdraws: no', OWN.consentOf(rec, A) === 'no');
  ok('stamped settings belong to one account', OWN.stampedFor(OWN.stampFor({ on: true }, A), A) && !OWN.stampedFor(OWN.stampFor({ on: true }, A), B) && !OWN.stampedFor({ on: true }, A));
}

/* ---------- 2. food AI consent on one phone, two people ---------- */
{
  reset();
  let asked = 0;
  ok('A is asked and agrees', FC.askCloudConsent({ ask: () => (asked++, true), adult: true, uid: A }) === true && asked === 1);
  ok('A is not asked again', FC.askCloudConsent({ ask: () => (asked++, true), adult: true, uid: A }) === true && asked === 1);
  ok('B signing in on the same phone is asked, and refusing stops it', FC.askCloudConsent({ ask: () => (asked++, false), adult: true, uid: B }) === false && asked === 2);
  ok('A\'s yes survives B\'s no', FC.cloudFoodState(undefined, A).consented && FC.cloudFoodState(undefined, B).off);
  ok('signed out (no account) does not inherit A\'s yes', FC.cloudFoodState(undefined, null).unconfirmed);
  reset({ on: true, at: 5 }); // a yes from before 20 Dec 2026, saved without an account
  let n = 0;
  ok('legacy yes → asked again (a refusal is respected)', FP.aiConsent(undefined, () => (n++, false), A) === false && n === 1);
  reset({ off: true }); n = 0;
  ok('legacy switch-off → never asked, stays off', FP.aiConsent(undefined, () => (n++, true), A) === false && n === 0);
  reset(); localStorage.setItem('shred_ai_food_ok_v1', '1'); n = 0;
  ok('the old phone-wide photo yes no longer counts by itself', FP.aiConsent(undefined, () => (n++, false), A) === false && n === 1);
  reset(); FC.setCloudFood(true, undefined, A); FC.setCloudFood(false, undefined, A);
  ok('switching Food AI off is a withdrawal', FP.aiConsent(undefined, () => true, A) === false);
}

/* ---------- 3. photo reads: sign-out or another account at every async step ---------- */
const json = (status, body = {}, headers = {}) => ({ ok: status >= 200 && status < 300, status, headers: { get: k => headers[k] ?? null }, json: async () => body });
async function run({ before, during, answers }) {
  reset(); who = A; FC.setCloudFood(true, undefined, A); localStorage.setItem(KEY, JSON.stringify(OWN.consentSet(JSON.parse(localStorage.getItem(KEY)), A, true)));
  const sent = []; let i = 0;
  globalThis.fetch = async (url, init) => { sent.push({ url, who, body: init?.body }); const a = answers[Math.min(i, answers.length - 1)]; i++; if (during) during(i); return a; };
  const p = FP.photoPin();
  before?.();
  let err = null, out = null;
  try { out = await FP._postBusyAware('https://vision.example.invalid/read', { image: 'synthetic' }, { wait: async () => { if (globalThis.__switchInWait) globalThis.__switchInWait(); }, p }); } catch (e) { err = e; }
  globalThis.__switchInWait = null;
  return { sent, err, out };
}
{
  // a) preparation: the account changes between taking the pin and sending → nothing is sent.
  let r = await run({ before: () => { who = B; }, answers: [json(200)] });
  ok('sign-in as B during preparation: A\'s photo is never sent', r.sent.length === 0 && FP.isStale(r.err), String(r.err));
  r = await run({ before: () => { who = null; }, answers: [json(200)] });
  ok('sign-out during preparation: nothing is sent', r.sent.length === 0 && FP.isStale(r.err));
  // b) upload: the account changes while the request is in flight → the answer is dropped.
  r = await run({ during: () => { who = B; }, answers: [json(200, { items: [] })] });
  ok('account change during upload: the answer is dropped (stale)', r.sent.length === 1 && FP.isStale(r.err) && r.out === null);
  // c) retry: server busy (503), then B signs in during the wait → no second send, under anyone.
  globalThis.__switchInWait = () => { who = B; };
  r = await run({ answers: [json(503, {}, { 'Retry-After': '1' }), json(200)] });
  ok('busy-server retry: A\'s photo is never retried under B', r.sent.length === 1 && r.sent.every(s => s.who === A) && FP.isStale(r.err), JSON.stringify(r.sent.map(s => s.who)));
  globalThis.__switchInWait = () => { who = null; };
  r = await run({ answers: [json(503, {}, { 'Retry-After': '1' }), json(200)] });
  ok('busy-server retry: sign-out during the wait stops the retry', r.sent.length === 1 && FP.isStale(r.err));
  // d) consent withdrawn during the wait → no retry.
  globalThis.__switchInWait = () => { FC.setCloudFood(false, undefined, A); };
  r = await run({ answers: [json(503, {}, { 'Retry-After': '1' }), json(200)] });
  ok('Food AI switched off during the wait: no retry', r.sent.length === 1 && FP.isStale(r.err));
  // e) control: same account throughout → one retry, then the answer.
  r = await run({ answers: [json(503, {}, { 'Retry-After': '1' }), json(200, { ok: 1 })] });
  ok('same account: one retry after busy, then the answer', r.sent.length === 2 && r.out?.ok === true && r.sent.every(s => s.who === A));
  // f) no consent for B: nothing is even attempted.
  reset(); who = B; FC.setCloudFood(false, undefined, B);
  let sent = 0; globalThis.fetch = async () => { sent++; return json(200); };
  let e2 = null; try { await FP._postBusyAware('https://vision.example.invalid/read', {}, { wait: async () => {} }); } catch (e) { e2 = e; }
  ok('B without consent: no request', sent === 0 && /no-consent/.test(e2?.message || ''));
  who = A;
}

/* ---------- 4. voice fallback answer after an account change ---------- */
{
  reset(); who = A; localStorage.setItem(KEY, JSON.stringify(OWN.consentSet(null, A, true)));
  const fetchFn = async () => { who = B; return json(200, { items: [{ name: 'synthetic rice', grams: 100 }] }); };
  const out = await FC.voiceFallback({ transcript: 'synthetic words', local: null, search: () => [], lookup: () => null, adult: true, online: true, endpoint: 'https://voice.example.invalid', fetchFn, ask: () => true });
  ok('voice: the answer for A is not used once B is signed in', out === null, JSON.stringify(out));
  who = A;
}

/* ---------- 5. 3D server analysis consent ---------- */
{
  const cfg = { ...S3.SERVER3D_CONFIG, feature: true, endpoint: 'https://s3d.example.invalid' };
  const profile = { age: 30, ageAt: Date.now() };
  ok('3D: offered to an adult when switched on (fixture check)', S3.server3dOffered({ profile, config: cfg }), JSON.stringify(profile));
  const setting = S3.consentOn(1000, A);
  const ready = (uid, st = setting) => S3.server3dReady({ profile, setting: st, config: cfg, uid });
  ok('3D: the yes names A', setting.account === A);
  ok('3D: A\'s yes counts for A only', ready(A) && !ready(B) && !ready(null));
  const legacy = { on: true, consentAt: 1, consentVersion: setting.consentVersion };
  ok('3D: a yes saved before 20 Dec (no account on it) asks again', !ready(A, legacy));
  ok('3D: switched off stays off', !ready(A, S3.consentOff()));
}

/* ---------- 6. sign-out ends the push address ---------- */
{
  const calls = [];
  const sub = { endpoint: 'https://push.example.invalid/e1', unsubscribe: async () => { calls.push('unsubscribe'); return true; } };
  const sw = { getRegistration: async () => ({ pushManager: { getSubscription: async () => sub } }) };
  const cloud = { signedIn: true, dropPush: async ep => { calls.push('server:' + ep); } };
  ok('dropPush: removes the server row, then unsubscribes', await PUSH.dropPush(cloud, { sw }) === true && calls.join() === 'server:https://push.example.invalid/e1,unsubscribe', calls.join());
  calls.length = 0;
  const offline = { signedIn: true, dropPush: async () => { throw new Error('offline'); } };
  ok('dropPush offline: still unsubscribes (the address dies)', await PUSH.dropPush(offline, { sw }) === true && calls.join() === 'unsubscribe');
  calls.length = 0;
  ok('dropPush with nobody signed in: unsubscribes', await PUSH.dropPush(null, { sw }) === true && calls.join() === 'unsubscribe');
  ok('dropPush with no subscription: nothing, no throw', await PUSH.dropPush(cloud, { sw: { getRegistration: async () => null } }) === false);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  ok('app: sign-out ends the push address before the session ends', /pushGone\(\); cloud\.signOut\(\)/.test(app));
  ok('app: "Delete all my data" ends the push address', /await Promise\.race\(\[pushGone\(\)/.test(app));
  ok('app: deleting the account ends the push address', /deleteAccount\(\); dropPush\(null\)/.test(app));
}

/* ---------- 7. lock-screen words (decision H) ---------- */
{
  const S = { prefs: {} };
  LNX.setLockDetail(() => LNX.lockDetailChosen(S, who));
  const raw = { title: 'Time to train, Sana', body: 'Back squat 3×5, then 20 min zone 2' };
  let t = LNX.lockText(raw);
  ok('default: generic title and line, no name, no plan', t.title === 'Shred' && !/Sana|squat/i.test(t.title + t.body), JSON.stringify(t));
  ok('a message kind says "message", not its words', /new message/.test(LNX.lockText({ title: 'QK', body: 'synthetic note' }, { kind: 'message' }).body));
  S.prefs.lockDetail = OWN.stampFor({ on: true, at: 1 }, A);
  ok('A chose detail: A sees the words', LNX.lockText(raw).title === raw.title);
  who = B;
  ok('B on the same phone does not inherit A\'s choice', LNX.lockText(raw).title === 'Shred');
  who = A;
  S.prefs.lockDetail = { on: true }; // a setting with no account on it
  ok('a detail choice with no account counts for nobody', LNX.lockText(raw).title === 'Shred');
  LNX.setLockDetail(() => { throw new Error('x'); });
  ok('a failing check means generic', LNX.lockText(raw).title === 'Shred');
  LNX.setLockDetail(null);
  // Web push from the coach server
  const prof = { id: 'c1', name: 'Synthetic Person', notify: 'essential', next_checkin: '2026-12-20', care: {} };
  const jobs = PC.plan({ profiles: [prof], subs: [{ client_id: 'c1', endpoint: 'e' }], plans: [{ client_id: 'c1', updated_at: new Date().toISOString(), note: 'synthetic plan note' }], day: '2026-12-20' });
  ok('push: jobs planned', jobs.length >= 1, JSON.stringify(jobs.map(j => j.kind)));
  ok('push: no name, plan note or weigh-in words by default', jobs.every(j => j.msg.title === 'Shred' && !/Synthetic|plan note|Weigh/i.test(j.msg.title + j.msg.body)), JSON.stringify(jobs.map(j => j.msg)));
  ok('push: the tap still opens the right screen', jobs.every(j => typeof j.msg.url === 'string'));
  const detailed = PC.plan({ profiles: [{ ...prof, push_detail: true }], subs: [{ client_id: 'c1', endpoint: 'e' }], plans: [], day: '2026-12-20' });
  ok('push: detail only for a client who chose it', detailed.some(j => j.msg.title !== 'Shred'), JSON.stringify(detailed.map(j => j.msg)));
  const reply = PC.broadcastJobs({ messages: [{ id: 'c9', client_id: 'c1', title: 'QK replied', body: 'synthetic reply body', reply: true }], subs: [{ client_id: 'c1', endpoint: 'e' }], profiles: [prof], day: '2026-12-20' });
  ok('push: a coach reply shows "new message", not its words', reply.length === 1 && !/synthetic reply/.test(reply[0].msg.body) && /new message/.test(reply[0].msg.body));
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  ok('service worker: a push with no words shows the generic line', /d\.title \|\| 'Shred'/.test(sw) && !/Weigh yourself before breakfast and enter it in Food\. QK/.test(sw));
}

/* ---------- 8. a chosen pause holds optional prompts (decision I) ---------- */
{
  const now = Date.UTC(2026, 11, 20, 8);
  const paused = { opps: { pause: { kind: 'pause', from: '2026-12-18', until: '2026-12-30' } } };
  const finished = { opps: { pause: { kind: 'finished', from: '2026-12-18' } } };
  ok('pause: optional prompts held', MOT.optionalHeld(paused, now) === true);
  ok('finished by choice: held', MOT.optionalHeld(finished, now) === true);
  ok('membership paused: held', MOT.optionalHeld({ membership: { status: 'paused' } }, now) === true);
  ok('no pause: not held', MOT.optionalHeld({}, now) === false);
  ok('a pause that ended: not held', MOT.optionalHeld({ opps: { pause: { kind: 'pause', from: '2026-12-01', until: '2026-12-05' } } }, now) === false);
  const food = readFileSync(new URL('../js/food.js', import.meta.url), 'utf8'), habits = readFileSync(new URL('../js/habits-ui.js', import.meta.url), 'utf8'), app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  ok('meal reminders follow the hold', /const mrOn = usual => .*!optionalHeld\(ctx\.S\)/.test(food));
  ok('weekly check-in reminder follows the hold', /mutedTopics \|\| \[\]\)\.includes\('weight'\) \|\| optionalHeld\(ctx\.S\)/.test(food));
  // 26 Dec 2026 (launch audit J10): one pause check (js/habits-ui.js reminderHeld) now serves the web prompt and the phone
  // reminder, so the answer itself is checked here, not the line's text; the phone side is in tests/lf-habits-holds.test.mjs.
  const { reminderHeld } = await import('../js/habits-ui.js');
  ok('habits reminder follows the hold', reminderHeld({ membership: { status: 'paused' } }) === true && reminderHeld({}) === false && /reminderHeld\(ctx\.S\)/.test(habits));
  ok('week note and brain/combine/report reminders follow the hold', /notifyLevel\(S\) === 'off' \|\| motivate\.optionalHeld\(S\)\) return/.test(app) && /const off = notifyLevel\(S\) === 'off' \|\| motivate\.optionalHeld\(S\)/.test(app));
  // Coach server
  const prof = { id: 'c1', notify: 'normal', next_checkin: '2026-12-19', last_train: '2026-12-01', care: { paused: { kind: 'pause', until: '2026-12-30' } } };
  const subs = [{ client_id: 'c1', endpoint: 'e' }];
  const jobs = PC.plan({ profiles: [prof], subs, plans: [{ client_id: 'c1', updated_at: new Date().toISOString() }], day: '2026-12-20' });
  ok('server: no check-in reminder or nudge while paused; the plan change still goes', jobs.every(j => j.kind === 'plan') && jobs.some(j => j.kind === 'plan'), JSON.stringify(jobs.map(j => j.kind)));
  ok('server: broadcasts wait while paused', PC.broadcastJobs({ messages: [{ id: 1, client_id: 'c1', body: 'x' }], subs, profiles: [prof], day: '2026-12-20' }).length === 0);
  ok('server: a reply to their own message still arrives', PC.broadcastJobs({ messages: [{ id: 'c2', client_id: 'c1', body: 'x', reply: true }], subs, profiles: [prof], day: '2026-12-20' }).length === 1);
  const ended = { ...prof, care: { paused: { kind: 'pause', until: '2026-12-10' } } };
  ok('server: after the pause ends, check-in reminders return', PC.plan({ profiles: [ended], subs, plans: [], day: '2026-12-20' }).some(j => j.kind === 'checkin'));
}

console.log(`consent-account: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
