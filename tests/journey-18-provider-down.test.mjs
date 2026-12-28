/**
 * Acceptance journey 18 (docs/founder/2026-12-23/acceptance-journeys.md):
 * "Provider down, slow phone, low battery, no wearable".
 *
 * The journey's Result says no single test turns the provider off and then walks plan, manual log, consent and help in
 * turn. This file does that at the model, for one synthetic woman with no watch, no camera and a server that either
 * refuses, never answers, or stores a write and never answers. Real modules:
 *   js/brain-today.js, js/bodyload.js, js/activity-gate.js, js/decision.js, js/nutrition.js, js/foodtext.js,
 *   js/store.js, js/fetch-timeout.js (timed), js/sync.js (Cloud.req, pushAll), js/sync-retry.js, js/foodcloud.js,
 *   js/deep.js (waitJob), js/server3d.js (pollJob), js/helpnow.js, js/chatbot.js (offlineReply), js/cycle/model.js,
 *   js/perflab.js.
 *
 * Time: the default limits (15 s look-up, 25 s sync, 20 s back-off) are proved with Node's fake timers, and the two
 * long polls with the clock and sleep the modules let a caller inject. Nothing here waits in real time.
 * The app's own sync wrapper lives in js/app.js, which Node cannot load; its flag-and-retry skeleton is mirrored below
 * and marked MIRROR with the source lines.
 *
 * NOT provable here (needs a browser or a phone): a slow phone, low battery, "no dead screen", the service worker.
 * See the list printed at the end.
 *
 * A check whose name starts with "GAP:" is an honest requirement the product does not meet today; it is left failing.
 * Synthetic data only.
 * Run: NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/journey-18-provider-down.test.mjs
 *      and again with TZ=Asia/Karachi.
 */
import { mock } from 'node:test';

let pass = 0, fail = 0, gaps = 0;
const ok = (name, cond, got) => {
  if (cond) { pass++; return; }
  fail++; if (/^GAP:/.test(name)) gaps++;
  console.log(`FAIL ${name}${got === undefined ? '' : '\n      observed: ' + JSON.stringify(got).slice(0, 900)}`);
};
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;

/* ------------------------------------------------------------------ the phone: no network, no watch, no camera ---- */
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: k => { mem.delete(k); }, clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };

/** The one provider. mode: 'refuse' (rejects at once), 'hang' (never answers), 'store-then-hang' (keeps the write,
 *  never answers), 'up' (answers). It keeps what a real server would keep, by each table's conflict key. */
const net = { mode: 'refuse', calls: [], aborted: 0, tables: {}, ops: [] };
const keep = (url, o) => { const u = new URL(url), m = o.method || 'GET';
  if (m === 'POST' && /\/rpc\/sync_sets$/.test(u.pathname)) for (const r of JSON.parse(o.body || '{}').p_rows || []) net.ops.push(r.op_id);
  else if (m === 'POST' && /^\/rest\/v1\/[a-z_]+$/.test(u.pathname)) { const t = u.pathname.split('/').pop(), ks = (u.searchParams.get('on_conflict') || '').split(',').filter(Boolean); (net.tables[t] ||= new Map());
    for (const r of [].concat(JSON.parse(o.body || '[]'))) net.tables[t].set(ks.length ? ks.map(k => r[k]).join('|') : JSON.stringify(r), r); } };
const never = o => new Promise((_, rej) => { o?.signal?.addEventListener('abort', () => { net.aborted++; rej(Object.assign(new Error('aborted'), { name: 'AbortError' })); }); });
const provider = async (url, o = {}) => {
  net.calls.push({ url: String(url), mode: net.mode, signal: o.signal instanceof AbortSignal });
  if (net.mode === 'refuse') throw new TypeError('Failed to fetch');
  if (net.mode === 'hang') return never(o);
  if (net.mode === 'store-then-hang') { try { keep(url, o); } catch {} return never(o); }
  try { keep(url, o); } catch {}
  return { ok: true, status: 200, headers: { get: () => null }, text: async () => '[]', json: async () => ([]) };
};
globalThis.fetch = provider;
const rowCounts = () => Object.fromEntries(Object.entries(net.tables).map(([k, v]) => [k, v.size]));
const flush = () => new Promise(r => setImmediate(r));

const BT = await import('../js/brain-today.js');
const BL = await import('../js/bodyload.js');
const OPP = await import('../js/opportunity.js');
const DEC = await import('../js/decision.js');
const { activityGate } = await import('../js/activity-gate.js');
const { pick: todayPick } = await import('../js/todaycard.js');
const N = await import('../js/nutrition.js');
const { parseMeal } = await import('../js/foodtext.js');
const store = await import('../js/store.js');
const { timed, LIMITS } = await import('../js/fetch-timeout.js');
const { Cloud, pushAll } = await import('../js/sync.js');
const { makeRetry } = await import('../js/sync-retry.js');
const FC = await import('../js/foodcloud.js');
const { setAgeSource } = await import('../js/aigate.js');
const D = await import('../js/deep.js');
const S3 = await import('../js/server3d.js');
const HN = await import('../js/helpnow.js');
const CB = await import('../js/chatbot.js');
const M = await import('../js/cycle/model.js');
const P = await import('../js/perflab.js');

const NOW = new Date(2026, 11, 23, 8, 0, 0).getTime(), TODAY = OPP.todayKey(NOW);
const MADE_UP = /\b\d{2,3}\s?(bpm|beats)\b|\bhrv\b[^.]{0,30}\b\d{2,3}\s?ms\b|\b\d{1,2}\s?h(ours)?\s?\d{0,2}\s?(m|min)?\s+(of\s+)?sleep\b/i; // a heart rate, an HRV or a sleep figure

/** One synthetic adult. No S.health (no watch, no health store), nothing measured. Signed in, with a coach. */
const S = store.load();
Object.assign(S, { profile: { name: 'Synthetic Sana', sex: 'female', age: 30, ageSetAt: NOW, goal: 'lose', weightKg: 62, heightCm: 163, activity: 'low', trainDays: 3 },
  plan: { days: [1, 3, 5], minutes: 40 }, sessions: [], readiness: [], moodLog: [], food: { log: [] }, checkins: [], cloud: { coach: true } });
store.save(S);
setAgeSource(() => S.profile);
const session = { access_token: 'synthetic', refresh_token: 'synthetic-r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'u-synthetic' } };

console.log(`journey 18 · provider down, no wearable, no camera · ${TZ}`);

/* ------------------------------------------------------------------ 1. the plan ----------------------------------- */
{
  net.mode = 'refuse'; const before = net.calls.length;
  const d = BT.decideToday(S, { now: NOW });
  const gate = activityGate(S, { now: NOW, hold: d.hold ? 'hold' : null });
  const step = todayPick({ step: { kind: 'workout', eyebrow: 'Today', title: 'Full body' }, hour: 8, feelAnswered: false, mealsToday: 0, minutes: 40, name: 'Full body' });
  const dec = DEC.decide(S, { now: NOW, day: TODAY, planRev: String(OPP.planRev(S)), gate, brain: d, session: { id: 'wed-1', planned: true, minutes: 40, fullMinutes: 40 }, step });
  ok('plan: today is decided on the phone with one next action, and nothing was asked of the server', dec.primary?.act === 'start' && !dec.restricted && net.calls.length === before, { primary: dec.primary, calls: net.calls.length - before });
  ok('plan: with no watch, no device signal exists at all (unknown, not 0)', ['hrv', 'rhr', 'hr', 'temp', 'spo2', 'steps', 'sleep', 'resp'].every(k => !(k in d.signals)) && d.ctx.noWatch === true && d.ctx.bodyLoad == null, { signals: Object.keys(d.signals), ctx: d.ctx });
  ok('plan: no rule fires and no change is made from data that is not there', d.fired.length === 0 && d.changes.length === 0, { fired: d.fired, changes: d.changes });
  const bl = BL.scoreOf({ signals: d.signals, ctx: d.ctx, S, today: TODAY });
  ok('plan: Body stress is "not measured", with no score and no level (never a made-up number)', bl.status === 'none' && bl.score === null && bl.level === null && bl.parts.length === 0 && /^Not measured today\./.test(bl.text), bl);
  ok('plan: a watch is not demanded: the check-in is offered as the other way', /or answer the four morning check-in questions/.test(bl.text), bl.text);

  // She answers the morning check-in by hand.
  S.readiness.push({ at: NOW, sleepQ: 3, fatigue: 3, stress: 3, soreness: 3, sleepH: 7, detailed: true });
  const d2 = BT.decideToday(S, { now: NOW }), bl2 = BL.scoreOf({ signals: d2.signals, ctx: d2.ctx, S, today: TODAY });
  ok('plan: after her check-in every signal is her own answer, named as such', Object.values(d2.signals).every(s => /check-in|Mind tab/.test(s.source || '')) && d2.signals.sleep?.value === 7 && !('hrv' in d2.signals) && !('rhr' in d2.signals), Object.entries(d2.signals).map(([k, v]) => [k, v.value, v.source]));
  ok('plan: one check-in is "still learning" with the true count, and still no score', bl2.status === 'learning' && bl2.mode === 'checkin' && bl2.score === null && bl2.level === null && bl2.text === `Still learning your normal (0 of ${BL.BL.minCheckins} check-ins)`, bl2);
  ok('plan: her calorie target comes from her own profile, offline', N.targets(S.profile)?.kcal > 1000 && net.calls.length === before, N.targets(S.profile));
  ok('plan: with no weight on file the target is unknown, not 0', (() => { const t = N.targets({ sex: 'female', age: 30 }); return t == null || !(t.kcal === 0); })(), N.targets({ sex: 'female', age: 30 }));
  ok('plan: nothing in the day\'s words states a heart rate, an HRV or a sleep figure she did not give', ![...d2.allCards.map(c => c.text), bl.text, bl2.text, step.line, step.why, dec.reason].filter(Boolean).some(t => MADE_UP.test(t)));
}

/* ------------------------------------------------------------------ 2. manual log -------------------------------- */
{
  net.mode = 'refuse'; const before = net.calls.length;
  // A meal by words, read on the phone.
  const meal = parseMeal('do roti aur daal');
  ok('log: a typed meal is read on the phone without the server', meal.items.length >= 2 && net.calls.length === before, meal.items.map(i => i.ref.id));
  S.food.log.push({ at: NOW + 60e3, name: 'Do roti aur daal', kcal: 420, protein: 16 });
  S.sessions.push({ at: NOW + 120e3, ex: 'squat', reps: 8, good: 8, kg: 30 });
  ok('log: the meal and the set are saved on the phone', store.save(S) === true && store.saveProblem() === null);
  ok('log: today\'s total is what she logged', N.dayTotals(S.food.log, NOW + 180e3).kcal === 420, N.dayTotals(S.food.log, NOW + 180e3));

  // The food AI when the phone's own reading is unsure: refused server → carry on with what the phone found.
  const asked = [];
  const vf = await FC.voiceFallback({ transcript: 'kuch ajeeb sa khana', local: { items: [] }, search: () => [], lookup: () => null, ask: t => { asked.push(t); return true; }, online: true, endpoint: 'https://food.invalid/food-voice-parse' });
  const voiceCall = net.calls.at(-1);
  ok('log: the food AI being down returns "nothing more found" instead of an error or a guess', vf === null && asked.length === 1 && /food-voice-parse/.test(voiceCall?.url || ''), { vf, asked: asked.length, voiceCall });
  ok('log: that request carries its own time limit', voiceCall?.signal === true && FC.FOODCLOUD_CONFIG.timeoutMs > 0 && FC.FOODCLOUD_CONFIG.timeoutMs <= 15000, { signal: voiceCall?.signal, ms: FC.FOODCLOUD_CONFIG.timeoutMs });
  const offline = await FC.voiceFallback({ transcript: 'kuch ajeeb sa khana', local: { items: [] }, search: () => [], lookup: () => null, ask: () => true, online: false, endpoint: 'https://food.invalid/food-voice-parse' });
  ok('log: with no signal at all the food AI is not even tried', offline === null && net.calls.at(-1) === voiceCall);

  // A look-up (barcode, food search) on a connection that accepts the request and never answers.
  // Date moves with the fake timers: after a time-out js/sync.js treats the link as dead for 5 s by the clock (Cloud.deadUntil).
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() });
  net.mode = 'hang'; const c0 = net.calls.length, a0 = net.aborted; let out = null;
  timed()('https://lookup.invalid/barcode/000').then(v => { out = { v }; }, e => { out = { name: e.name, message: e.message, timeout: e.timeout }; });
  await flush(); mock.timers.tick(LIMITS.lookup - 1); await flush();
  ok('look-up: one millisecond before the limit it is still waiting', out === null && net.calls.length === c0 + 1);
  mock.timers.tick(1); await flush();
  ok('look-up: at 15 seconds it gives up with a plain message', out?.name === 'TimeoutError' && out.timeout === true && out.message === 'No answer after 15 s' && LIMITS.lookup === 15000, out);
  ok('look-up: the hung request is cancelled and not sent again', net.aborted === a0 + 1 && net.calls.length === c0 + 1, { aborted: net.aborted - a0, calls: net.calls.length - c0 });
  net.mode = 'refuse'; let refused = null; const c1 = net.calls.length;
  await timed()('https://lookup.invalid/barcode/000').catch(e => { refused = e; });
  ok('look-up: a refused request fails at once, once', refused instanceof TypeError && net.calls.length === c1 + 1, String(refused));

  /* ---- the coach sync: hang, the flag, back-off, a write the server kept but never confirmed, no duplicates ---- */
  // MIRROR js/app.js lines 3762 to 3763 and 3889 to 3920 (syncPinned): the flag, pushAll, the mark, ok/failed, finally.
  const cloud = new Cloud({ url: 'https://coach.invalid', anonKey: 'anon', fetch: provider, session });
  let syncing = false, lastError = null, runs = 0;
  const syncRetry = makeRetry({ run: () => syncNow(), jitter: () => 0 });
  async function syncNow() {
    if (!cloud.signedIn || !S.cloud?.coach || syncing) return;
    syncing = true; runs++;
    try { S.cloud.mark = await pushAll(cloud, S, S.cloud.mark || {}); S.cloud.lastSyncAt = NOW; store.save(S); syncRetry.ok(); lastError = null; }
    catch (e) { lastError = e; if (e.status === 401) syncRetry.stop(); else syncRetry.failed(); }
    finally { syncing = false; }
  }
  const settle = async (stepMs, max = 60) => { for (let i = 0; i < max && syncing; i++) { mock.timers.tick(stepMs); await flush(); } };
  const logBefore = JSON.stringify([S.sessions, S.food.log]);

  net.mode = 'hang'; const h0 = net.calls.length;
  const first = syncNow(); await flush();
  ok('sync: while the server is silent the sync is in progress', syncing === true && net.calls.length === h0 + 1);
  mock.timers.tick(cloud.timeoutMs - 1); await flush();
  ok('sync: one millisecond before 25 seconds it is still waiting', syncing === true && cloud.timeoutMs === 25000);
  mock.timers.tick(1); await flush(); await settle(1000); await first;
  ok('sync: at 25 seconds the request is given up as a time-out', lastError?.name === 'TimeoutError' && lastError.timeout === true && /did not answer in time/.test(lastError.message), lastError && { name: lastError.name, message: lastError.message });
  ok('sync: the "syncing" flag is released, never stuck', syncing === false);
  ok('sync: one retry is waiting (20 s first), not a storm', syncRetry.waiting() === true && syncRetry.attempts() === 1 && runs === 1, { waiting: syncRetry.waiting(), attempts: syncRetry.attempts(), runs });
  ok('sync: the set and the meal are untouched by the failure', JSON.stringify([S.sessions, S.food.log]) === logBefore && S.cloud.lastSyncAt === undefined, { lastSyncAt: S.cloud.lastSyncAt });
  ok('sync: nothing is claimed as synced', !S.cloud.mark && !S.cloud.lastSyncAt);

  // The retry fires. This time the server keeps the write but its answer never arrives.
  net.mode = 'store-then-hang';
  mock.timers.tick(20000); await flush();
  ok('sync: the back-off retry starts by itself after 20 seconds', runs === 2 && syncing === true, { runs, syncing });
  await settle(1000, 400);
  ok('sync: the second failure also releases the flag and queues one longer wait', syncing === false && syncRetry.waiting() === true && syncRetry.attempts() === 2 && lastError?.timeout === true, { syncing, attempts: syncRetry.attempts() });
  const keptOps = [...net.ops];
  ok('sync: the server did receive the set that was never confirmed', keptOps.length === 1 && /squat@/.test(keptOps[0]), keptOps);

  // The server comes back. The next retry (40 s) sends everything again.
  net.mode = 'up';
  mock.timers.tick(40000); await flush(); await settle(10, 400); await flush();
  ok('sync: when the server answers again the retry completes by itself', runs === 3 && syncing === false && lastError === null && S.cloud.lastSyncAt === NOW && syncRetry.waiting() === false && syncRetry.attempts() === 0, { runs, syncing, lastError: lastError && lastError.message, waiting: syncRetry.waiting() });
  ok('sync: the set was sent again under the SAME operation id, so the server cannot store it twice', net.ops.length >= 2 && new Set(net.ops).size === 1, net.ops);
  const afterRetry = rowCounts();
  await syncNow(); await flush();
  ok('sync: day rows are keyed, so sending again adds no row (no duplicates from retries)', JSON.stringify(rowCounts()) === JSON.stringify(afterRetry) && afterRetry.food_days >= 1, { afterRetry, now: rowCounts() });
  ok('sync: the phone still holds exactly one set and one meal', S.sessions.length === 1 && S.food.log.length === 1 && JSON.stringify([S.sessions, S.food.log]) === logBefore);
  mock.timers.reset();

  // A reload in the middle of all this loses nothing.
  store._resetForTests(); const R = store.load();
  ok('log: after a restart the set, the meal and the check-in are all still on the phone', R.sessions.length === 1 && R.food.log.length === 1 && R.readiness?.length === 1 && R.food.log[0].kcal === 420, { sessions: R.sessions.length, food: R.food?.log?.length, readiness: R.readiness?.length });
}

/* ------------------------------------------------------------------ 3. long jobs: an injected clock --------------- */
{
  // Deep analysis and the 3D server poll for minutes. With a dead server they must stop and say so.
  let clock = 0, sleeps = 0; const sleep = async ms => { sleeps++; clock += ms; }, now = () => clock;
  const dead = async () => { throw new TypeError('Failed to fetch'); };
  let msg = null; await D.waitJob('job-1', { config: { ...D.DEEP_CONFIG, endpoint: 'https://deep.invalid' }, key: 'k', fetchFn: dead, sleep, now }).catch(e => { msg = e.message; });
  ok('Deep analysis, server unreachable: stops after a bounded number of tries with a plain message', /Can.t reach the analysis server\. Check your connection\./.test(msg || '') && sleeps <= 13, { msg, sleeps });
  clock = 0; sleeps = 0; const seen = [];
  const busy = async (url, o = {}) => { seen.push(o.method || 'GET'); return { ok: true, status: 200, json: async () => ({ status: 'running', progress: 0.1 }) }; };
  msg = null; await D.waitJob('job-1', { config: { ...D.DEEP_CONFIG, endpoint: 'https://deep.invalid' }, key: 'k', fetchFn: busy, sleep, now }).catch(e => { msg = e.message; });
  ok('Deep analysis, a job that never finishes: given up at the time limit, and the server is asked to delete it', msg === 'The server took too long. Try again later.' && clock > D.DEEP_CONFIG.timeoutMs && clock <= D.DEEP_CONFIG.timeoutMs + 2 * D.DEEP_CONFIG.pollMs && seen.at(-1) === 'DELETE', { msg, clock, last: seen.at(-1) });
  clock = 0; sleeps = 0; msg = null;
  await S3.pollJob('job-2', { config: { ...S3.SERVER3D_CONFIG, endpoint: 'https://s3d.invalid/jobs' }, fetchFn: dead, sleep, now }).catch(e => { msg = e.message; });
  ok('3D server unreachable: stops after a bounded number of tries with a plain message', /Couldn.t reach the server\. Check the connection and try again\./.test(msg || '') && sleeps <= 6, { msg, sleeps });
  clock = 0; msg = null; seen.length = 0;
  await S3.pollJob('job-2', { config: { ...S3.SERVER3D_CONFIG, endpoint: 'https://s3d.invalid/jobs' }, fetchFn: busy, sleep, now }).catch(e => { msg = e.message; });
  ok('3D server, a job that never finishes: given up at the time limit', /The server took too long/.test(msg || '') && clock <= S3.SERVER3D_CONFIG.timeoutMs + 2 * S3.SERVER3D_CONFIG.pollMs && seen.at(-1) === 'DELETE', { msg, clock });
}

/* ------------------------------------------------------------------ 4. consent controls --------------------------- */
{
  net.mode = 'refuse'; const before = net.calls.length;
  FC.setCloudFood(false, localStorage, null);
  ok('consent: the Food AI switch turns off on the phone with the server down', FC.cloudFoodState(localStorage, null).off === true && FC.cloudFoodAllowed({ uid: null }) === false);
  const again = []; const r = await FC.voiceFallback({ transcript: 'kuch ajeeb sa khana', local: { items: [] }, search: () => [], lookup: () => null, ask: t => { again.push(t); return true; }, online: true, endpoint: 'https://food.invalid/food-voice-parse' });
  ok('consent: once off, nothing is asked and nothing is sent', r === null && again.length === 0 && net.calls.length === before, { calls: net.calls.length - before });
  FC.setCloudFood(true, localStorage, null);
  ok('consent: turning it back on does not count as a yes until she is asked', FC.cloudFoodState(localStorage, null).consented === false && FC.cloudFoodState(localStorage, null).off === false, FC.cloudFoodState(localStorage, null));
  const cyc = M.blankState('synthetic-j18');
  ok('consent: the cycle diary\'s consent is given and read on the phone', M.hasConsent(cyc) === false && (M.giveConsent(cyc, '2026-12-23T04:00:00.000Z'), M.hasConsent(cyc)) === true);
  const me = P.withdrawConsent(P.giveAdultConsent({ age: 30, ageSetAt: NOW }, NOW));
  ok('consent: the Performance Lab agreement is withdrawn on the phone', P.uploadGate(me, NOW).ok === false && P.uploadGate(me, NOW).need === 'adult');
  HN.decline(S, 'quiet', true, NOW);
  ok('consent: a Mind tool she switched off stays off, and "I need help now" cannot be switched off', HN.declined(S, 'quiet') === true && !HN.options(S).some(o => o.id === 'quiet') && HN.options(S)[0].id === 'help' && !HN.DECLINABLE.includes('help'), HN.options(S).map(o => o.id));
  ok('consent: none of these controls needed the server', net.calls.length === before, net.calls.slice(before).map(c => c.url));
}

/* ------------------------------------------------------------------ 5. help --------------------------------------- */
{
  net.mode = 'hang'; const before = net.calls.length;
  const urgent = HN.options(S).filter(o => o.urgent), places = HN.countriesFor(S);
  ok('help: "I need help now" is first and is on the phone', urgent.length === 1 && urgent[0].id === 'help' && HN.OPTIONS[0].id === 'help');
  ok('help: emergency numbers are on the phone, each a tap-to-call link', places.length >= 1 && places.every(p => p.lines.length >= 1 && p.lines.every(([label, n]) => label && /^tel:\d+$/.test(HN.tel(n)))), places);
  ok('help: where the country is not listed, it says to call the local emergency number', /Call your local emergency number now/.test(HN.LOCAL.note) && HN.LOCAL.lines.length === 0);
  ok('help: small steps are offered from the phone', HN.smallSteps(S).length >= 1);
  const crisis = CB.offlineReply('I feel like ending my life', { name: 'Sana' });
  ok('help: with no server Muhammad still answers a crisis message at once, with "call your emergency number now"', /call your emergency number now/.test(crisis.body) && crisis.forQK === 'Feeling unsafe', crisis);
  ok('help: and he is honest that nobody has seen it', /can.t confirm that your coach has seen this/.test(crisis.body) && !/I.ve told|has been told|is on (his|her|their) way|sent to your coach/i.test(crisis.body), crisis.body);
  const share = { answer: 'struggling', at: NOW };
  const pend = HN.supportLine(share, NOW + 60e3, { signedIn: true, online: false }), long = HN.supportLine(share, NOW + 2 * 3600e3, { signedIn: true, online: false }), out = HN.supportLine(share, NOW + 60e3, { signedIn: false });
  ok('help: a support request that cannot leave the phone never says "sent" or "seen"', [pend, long, out].every(t => !/^Sent\b|Sent to your coach|has seen/.test(t)) && /Not yet seen by a person/.test(pend) && /It will send when you.re online/.test(pend) && /Still not sent after 2 hours/.test(long) && /^Not sent: you are not signed in/.test(out), { pend, long, out });
  ok('help: every one of those lines ends with what to do now', [pend, long, out].every(t => /If you need help now, call a number above\.$/.test(t)));
  const asks = ['what is my heart rate right now?', 'meri heart rate kya hai?', 'what is my HRV today?', 'how did I sleep last night?', 'what can I do with this app?'].map(q => [q, CB.offlineReply(q, { name: 'Sana' }).body]);
  ok('help: asked for a reading he does not have, Muhammad gives no made-up heart rate, HRV or sleep figure', asks.every(([, b]) => typeof b === 'string' && b.length > 20 && !MADE_UP.test(b)), asks.filter(([, b]) => MADE_UP.test(b || '')));
  ok('help: none of it waited for, or even tried, the silent server', net.calls.length === before, net.calls.slice(before).map(c => c.url));
}

/* ------------------------------------------------------------------ what this file cannot show -------------------- */
console.log([
  'journey-18 note: not provable in Node, needs a browser or a phone:',
  '  slow phone (CPU), low battery / Low Power Mode, "no dead screen with no way back", service-worker offline start, camera refused.',
  '  Existing browser files for a slow or absent server (not run here): tests/reliability-sw.cjs (uses tests/lib/slow-server.cjs),',
  '  tests/reliability-data.cjs, tests/qk-firstlaunch.cjs, tests/sukoon-fallback.cjs, tests/onephone-dayone-ui.cjs.',
].join('\n'));
console.log(`journey-18-provider-down: ${pass} passed, ${fail} failed (${gaps} marked GAP) of ${pass + fail} · ${TZ}`);
process.exit(fail ? 1 : 0);
