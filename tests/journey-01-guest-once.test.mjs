// Journey 01 (docs/founder/2026-12-23/acceptance-journeys.md): a guest completes a useful action, signs up and keeps
// it exactly once. One synthetic person walked through the real modules: js/acquisition.js, js/firstaction.js,
// js/owner.js, js/usage.js, js/foodsync.js and js/sync.js (pushAll). No browser, no network: the coach server is a
// small in-memory stand-in that keeps rows by their conflict key, as the real upsert does.
//
// What "the first cloud sync" is in this build (read from js/sync.js pushAll and js/foodsync.js foodDayRows): food is
// only ever SENT. The phone's meal rows (S.food.log) are never fetched back or merged; the server holds one food_days
// row per client and day, whose `items` list names what was eaten. So "still one row" is checked in three places:
// the phone's log, the server's day row, and that day's items.
//
// js/entry-ui.js (the screen code that calls these modules) needs a page, so its scan() and start-choice steps are
// written out below the same way tests/firstaction.test.mjs does. js/food.js addEntry also needs a page; the meal here
// has the fields addEntry writes (id, at, meal, source, ref, opts, name, label, kcal, protein, carbs, fat).
// Synthetic data only. Run: NODE_PATH=… TZ=Asia/Dubai node tests/journey-01-guest-once.test.mjs (and TZ=Asia/Karachi).
import * as ACQ from '../js/acquisition.js';
import * as FA from '../js/firstaction.js';
import * as OWN from '../js/owner.js';
import * as USE from '../js/usage.js';
import { pushAll } from '../js/sync.js';
import { foodDayRows } from '../js/foodsync.js';
import { dayKey } from '../js/weekly.js';

let pass = 0, fail = 0, gaps = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; if (!c && /^GAP:/.test(n)) gaps++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got).slice(0, 400)}`}`); };

// One fixed morning, the same wall-clock time in either zone. pushAll reads the clock itself, so the clock is set here.
const MIN = 60e3, HOUR = 3600e3, DAY = 864e5;
const T0 = new Date(2026, 11, 23, 10, 0).getTime();
const realNow = Date.now; let CLOCK = T0; Date.now = () => CLOCK;
const warn = console.warn; console.warn = () => {}; // pushAll reports each optional server feature the stand-in lacks

const A = 'acct-journey01-a', B = 'acct-journey01-b';
const meal = (at, x = {}) => ({ id: 'meal-' + at, at, meal: 'Breakfast', source: 'search', ref: { t: 'dish', i: 4 }, opts: { servings: 1 }, name: 'Test dish', label: '1 plate', kcal: 420, protein: 18, carbs: 50, fat: 14, ...x });
const successes = S => Object.entries(ACQ.summary(S)).filter(([k]) => k.startsWith('success|')).reduce((a, [, v]) => a + v, 0);
const mealActions = S => FA.eligibleActions(S, { now: CLOCK }).filter(a => a.kind === 'meal');

// What js/entry-ui.js does when "Log one meal instead" is tapped (wireStarts → note('meal')).
function chooseMeal(S, now, owner = null) {
  USE.quickStart(S, FA.ROUTE_QUICK.meal, now);
  ACQ.begin(S, now, { owner });
  if (ACQ.decide(S, ACQ.startDecision(S, 'meal', { owner, now }), { now })) ACQ.record(S, 'route', { value: 'meal', role: owner ? 'member' : 'guest', now });
}
// What js/entry-ui.js scan() does after a tap or when the app comes back to the front.
function scan(S, { owner = null, visitStart = 0 } = {}) {
  if (!S.acq?.arrived) return null;
  const act = FA.firstEligibleAction(S, { since: S.acq.arrived, now: CLOCK });
  return act && ACQ.success(S, act, { owner, role: owner ? 'member' : 'guest', now: CLOCK, visitStart }) ? act : null;
}
// The coach server, in memory: an upsert replaces the row with the same conflict key (js/sync.js Cloud.upsert sends
// on_conflict=<key> with merge-duplicates). It can be told the connection is down.
function server() {
  const tables = {}, profile = {}; let sends = 0;
  const cloudFor = uid => ({
    uid, offline: false,
    async upsert(table, rows, conflict) {
      if (this.offline) throw new Error('Failed to fetch');
      if (!rows.length) return;
      sends++;
      const t = (tables[table] ||= new Map());
      for (const r of rows) t.set(conflict.split(',').map(k => r[k]).join('|'), structuredClone(r));
    },
    async updateMe(f) { if (this.offline) throw new Error('Failed to fetch'); sends++; (profile[this.uid] ||= {}); Object.assign(profile[this.uid], structuredClone(f)); },
    async deleteRehab() {}, async sendMenus() {},
  });
  const rows = (table, uid) => [...(tables[table]?.values() || [])].filter(r => r.client_id === uid);
  return { cloudFor, rows, profile, get sends() { return sends; } };
}
const withFood = (srv, uid) => srv.rows('food_days', uid).filter(r => r.items.length > 0);

/* ================= Success path: a guest logs one meal, signs up in the same visit, first sync ================= */
{
  const S = { profile: {} }, visitStart = T0 - MIN, srv = server();
  // Given: no account, no device, no permission.
  ok('01 a new phone holds nobody\'s history and no owner', OWN.hasData(S) === false && S.ownerUid === undefined && !S.acq);

  // She taps "Log one meal instead".
  chooseMeal(S, T0);
  ok('02 choosing the meal start is not yet a success', scan(S, { visitStart }) === null && successes(S) === 0 && !S.acq.done?.guest);
  chooseMeal(S, T0 + 5e3);
  ok('03 tapping the same start again is one route event, not two', ACQ.summary(S)['route|meal|-|guest'] === 1, ACQ.summary(S));

  // She logs one meal as a guest.
  CLOCK = T0 + 10 * MIN;
  (S.food ||= { log: [] }).log.push(meal(CLOCK));
  const MEAL_ID = S.food.log[0].id, MEAL_AT = S.food.log[0].at, TODAY = dayKey(MEAL_AT);
  CLOCK = T0 + 11 * MIN;
  const first = scan(S, { visitStart });
  ok('04 the guest meal is the first action and one counted success', first?.kind === 'meal' && first.at === MEAL_AT && successes(S) === 1 && !!S.acq.done.guest, { first, done: S.acq.done });
  ok('05 looking again counts nothing more', scan(S, { visitStart }) === null && successes(S) === 1);
  const life0 = USE.lifecycle(S, { now: CLOCK });
  ok('06 the lifecycle reads the same meal as the first action', life0.first_action === MEAL_AT, life0);
  ok('07 as a guest nothing can be sent: no account, no request', (await pushAll(srv.cloudFor(null), S), srv.sends === 0));

  // She signs up in the same visit. js/app.js #clVerify: owner.claim, then usage's account, then the sync.
  CLOCK = T0 + 20 * MIN;
  ok('08 her own guest history does not block her own sign-up', OWN.hasData(S) === true && OWN.claim(S, A) === 'ok' && S.ownerUid === A, { owner: S.ownerUid, keys: OWN.personalKeys(S) });
  USE.accountChanged(S, A);
  const moved = scan(S, { owner: A, visitStart });
  ok('09 the first action moves to the account and is not counted again', moved === null && successes(S) === 1 && !!S.acq.done[ACQ.ownerTag(S, A)] && !('guest' in S.acq.done) && Object.keys(S.acq.done).length === 1, S.acq.done);
  ok('10 the funnel now belongs to that account only', S.acq.by === ACQ.ownerTag(S, A) && S.acq.by !== ACQ.ownerTag(S, B) && scan(S, { owner: A, visitStart }) === null && successes(S) === 1);
  ok('11 sign-up wrote no second meal row', S.food.log.length === 1 && S.food.log[0].id === MEAL_ID && mealActions(S).length === 1, S.food.log.map(e => e.id));

  // The first cloud sync.
  CLOCK = T0 + 21 * MIN;
  const cloud = srv.cloudFor(A), before = JSON.stringify(S.food.log);
  await pushAll(cloud, S);
  ok('12 after the first sync the phone still holds exactly one meal row, unchanged', S.food.log.length === 1 && JSON.stringify(S.food.log) === before, S.food.log);
  const days = withFood(srv, A);
  ok('13 the server holds one day with food for her, with one item', days.length === 1 && days[0].at === TODAY && days[0].items.length === 1 && days[0].kcal === 420, days);
  ok('14 one server row per day: no day appears twice', new Set(srv.rows('food_days', A).map(r => r.at)).size === srv.rows('food_days', A).length);
  ok('15 the sync counted no new success and no new action', scan(S, { owner: A, visitStart }) === null && successes(S) === 1 && mealActions(S).length === 1 && USE.lifecycle(S, { now: CLOCK }).first_action === MEAL_AT);

  // The same sync again (a retry after a slow answer, or the next app open).
  CLOCK = T0 + 30 * MIN;
  await pushAll(cloud, S); await pushAll(cloud, S);
  const again = withFood(srv, A);
  ok('16 two more syncs: still one meal row on the phone, one day and one item on the server', S.food.log.length === 1 && again.length === 1 && again[0].items.length === 1 && again[0].kcal === 420 && srv.rows('food_days', A).filter(r => r.at === TODAY).length === 1, again);
  ok('17 what the phone would send next still names the meal once', foodDayRows(A, S, CLOCK).filter(r => r.items.length).map(r => r.items.length).join() === '1');
  ok('18 nothing of hers was written under any other account', srv.rows('food_days', B).length === 0 && Object.keys(srv.profile).join() === A);

  // Forbidden side effects inside S.acq.
  const acqText = JSON.stringify(S.acq);
  ok('19 no email address anywhere inside S.acq', !/@/.test(acqText), acqText);
  ok('20 the counted events (S.acq.days, S.acq.once) carry no account id', !JSON.stringify([S.acq.days, S.acq.once]).includes(A), [S.acq.days, S.acq.once]);
  // The journey forbids "any email or account id inside S.acq". This failed on purpose until 26 Dec 2026, when the owner
  // became this phone's opaque tag (js/acquisition.js ownerTag). The expectation is unchanged; the checks above that
  // read the owner now ask for the tag.
  ok('no account id anywhere inside S.acq', !acqText.includes(A), { by: S.acq.by, done: S.acq.done });
}

/* ================= Recovery path: logged offline, registered once back online ================= */
{
  const S = { profile: {} }, visitStart = T0 - MIN, srv = server();
  CLOCK = T0; chooseMeal(S, T0);
  CLOCK = T0 + 10 * MIN; S.food = { log: [meal(CLOCK)] };
  const MEAL_AT = S.food.log[0].at;
  CLOCK = T0 + 11 * MIN;
  ok('21 offline, the guest meal still counts once (nothing here needs the network)', scan(S, { visitStart })?.at === MEAL_AT && successes(S) === 1 && srv.sends === 0);
  // Back online two hours later, same visit: she registers.
  CLOCK = T0 + 2 * HOUR;
  ok('22 she registers: the phone becomes hers', OWN.claim(S, A) === 'ok' && S.ownerUid === A);
  ok('23 still one success, carried to the account', scan(S, { owner: A, visitStart }) === null && successes(S) === 1 && !!S.acq.done[ACQ.ownerTag(S, A)] && !('guest' in S.acq.done), S.acq.done);
  // The first sync fails part-way (the connection drops again), then succeeds.
  const cloud = srv.cloudFor(A); cloud.offline = true;
  let threw = false; try { await pushAll(cloud, S); } catch { threw = true; }
  ok('24 a failed first sync leaves the one meal row and marks nothing as sent', S.food.log.length === 1 && !S.food.sentDays && withFood(srv, A).length === 0, { threw, sent: S.food.sentDays });
  cloud.offline = false; CLOCK = T0 + 2 * HOUR + 5 * MIN;
  await pushAll(cloud, S); await pushAll(cloud, S);
  const days = withFood(srv, A);
  ok('25 after the retry: one meal row on the phone, one day and one item on the server', S.food.log.length === 1 && days.length === 1 && days[0].items.length === 1 && days[0].at === dayKey(MEAL_AT), days);
  ok('26 the retry counted nothing again', scan(S, { owner: A, visitStart }) === null && successes(S) === 1 && mealActions(S).length === 1);
}

/* ================= Refusal path 1: a different account signs in on a later visit ================= */
{
  const S = { profile: {} };
  CLOCK = T0; chooseMeal(S, T0);
  // The guest let the app remember the link that brought her (channel only).
  ACQ.consent(S, { channel: 'video', status: 'ok', code: 'SYNTH1' }, true, { now: T0 });
  CLOCK = T0 + 10 * MIN; S.food = { log: [meal(CLOCK)] };
  CLOCK = T0 + 11 * MIN; scan(S, { visitStart: T0 - MIN });
  ok('27 the guest has one success and a remembered source', successes(S) === 1 && !!S.acq.done.guest && S.acq.src?.channel === 'video');
  // Next day, a new app visit, and account B signs in.
  CLOCK = T0 + DAY + HOUR; const laterVisit = T0 + DAY;
  ok('28 a later sign-in does not inherit the guest\'s first action', scan(S, { owner: B, visitStart: laterVisit }) === null && !S.acq.done[ACQ.ownerTag(S, B)] && !!S.acq.done.guest && S.acq.by === null, { by: S.acq.by, done: S.acq.done });
  ok('29 …and no second success was counted', successes(S) === 1);
  ok('30 …and the guest\'s source is not given to that account (it is dropped)', ACQ.sourceFor(S, B, CLOCK, { visitStart: laterVisit }) === null && S.acq.src === null);
  ok('31 nothing in S.acq names account B', !JSON.stringify(S.acq).includes(B));
  // Current behaviour, printed and not counted: the guest never signed in, so the phone has no owner, and
  // js/owner.js check() lets the first account that signs in keep the guest's records (the meal row included).
  const T = structuredClone(S);
  console.log(`note a guest-only phone has no owner: owner.claim for a later account returns "${OWN.claim(T, B)}" and the guest meal row stays (${T.food.log.length} row)`);
}

/* ================= Refusal path 2: a second account on a phone that holds someone's history ================= */
{
  const S = { profile: {} }, srv = server(), visitStart = T0 - MIN;
  CLOCK = T0; chooseMeal(S, T0);
  CLOCK = T0 + 10 * MIN; S.food = { log: [meal(CLOCK)] };
  CLOCK = T0 + 11 * MIN; scan(S, { visitStart });
  OWN.claim(S, A); scan(S, { owner: A, visitStart });
  await pushAll(srv.cloudFor(A), S);
  const snap = JSON.stringify({ food: S.food.log, acq: S.acq, owner: S.ownerUid }), sends = srv.sends;
  // A signs out (the history stays on the phone); B tries to sign in.
  CLOCK = T0 + 3 * HOUR;
  const r = OWN.claim(S, B);
  ok('32 the second account is refused while her history is on the phone', r === 'other' && OWN.check(S, B) === 'other' && S.ownerUid === A, r);
  ok('33 the refusal names nobody and says what to do', !OWN.OTHER_TEXT.includes(A) && /Sign in as that person/.test(OWN.OTHER_TEXT) && /Delete all my data/.test(OWN.OTHER_TEXT));
  ok('34 the refused account is credited nothing', scan(S, { owner: B, visitStart: T0 + 3 * HOUR - MIN }) === null && successes(S) === 1 && !S.acq.done[ACQ.ownerTag(S, B)]);
  // js/app.js signs the refused account out at once, so the sync has no account to send for.
  await pushAll(srv.cloudFor(null), S);
  ok('35 nothing is sent after the refusal, and nothing on the phone changed', srv.sends === sends && srv.rows('food_days', B).length === 0 && JSON.stringify({ food: S.food.log, acq: S.acq, owner: S.ownerUid }) === snap);
  ok('36 the owner can sign back in and still has one meal and one success', OWN.claim(S, A) === 'ok' && S.food.log.length === 1 && scan(S, { owner: A, visitStart }) === null && successes(S) === 1);
}

Date.now = realNow; console.warn = warn;
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
console.log(`journey-01-guest-once: ${pass} passed, ${fail} failed (${gaps} marked GAP) of ${pass + fail} checks (${tz})`);
process.exit(fail ? 1 : 0);
