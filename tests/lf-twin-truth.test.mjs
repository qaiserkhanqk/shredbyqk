// Launch fixes, Team B, 26 Dec 2026: the Digital Twin says only what is true now. Audit T10 (where a sleep figure came
// from and when), T15 ("I already did this"), T16 (a choice counts once stored), T17 (a corrected workout is not "done"),
// T18 (turning planning off keeps "Not today"), T19 (water, zero, unknown), T21 (order of revisions). Synthetic data.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const [D, TWA, TWC, AG, TWH, DIN, CO, WK] = await Promise.all(['decision', 'twin-adapters', 'twin-consent', 'activity-gate', 'twin-home', 'daily-inputs', 'twin-coord', 'weekly'].map(m => import(`../js/${m}.js`)));
let n = 0; const ok = (name, c, info) => { assert.ok(c, `${name} ${JSON.stringify(info ?? '')}`); n++; };
const day = '2026-12-26'; let now = new Date(2026, 11, 26, 14).getTime(); const realNow = Date.now; Date.now = () => now;
const session = { id: 'A', planned: true, minutes: 45, fullMinutes: 45, done: false, started: false, exercises: 6 }, member = 'local';
const gen = (S, x = {}) => { const f = { now, member, day, session, gate: AG.activityGate(S, { now }), permission: TWC.permission(S), checkin: { at: now - 9e5, level: 'go' }, ...x }; f.contributions = TWA.contributions(f); const d = D.decide(S, f); D.remember(S, d); return d; };
const reload = S => JSON.parse(JSON.stringify(S));
const tr = d => d.tasks.find(t => t.dept === 'training');
/* the real function from js/app.js */
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const joined = S => { const b = { S, cycleCareUI: { twinSays: () => null }, DIN, TWA, TWC, BRK: { accountOf: () => member }, dayKey: () => day, alsoToday: () => [], gateNow: () => AG.activityGate(S, { now }), mealsLoggedToday: () => 0, weekMealNow: () => null, obLiveWorkout: () => false, todaySessionId: () => 'A' };
  return Function(...Object.keys(b), 'return ' + app.slice(app.indexOf('function joinedFacts('), app.indexOf('function decisionFacts()')))(...Object.values(b))(now, null, null, 0, 0, null, null); };
const line = (S, dept) => joined(S).contributions.find(c => c.dept === dept);

/* ---------- T10 ---------- */
{ const wake = new Date(2026, 11, 26, 6, 30).getTime(), nights = { '2026-12-25': { start: wake - 8 * 36e5, end: wake, asleepMin: 480, min: 480 } }, dev = () => { const S = { health: { data: { nights } }, readiness: [] }; TWC.grant(S, ['sleep'], now); return S; };
  let S = dev(), c = line(S, 'sleep'); ok('T10 the test night is read as a device night', c?.value === 8, c);
  ok('T10 device only: measured, from the watch or phone, at the time she woke', c.quality === 'measured' && /watch or phone/.test(c.label) && c.at === wake, c);
  const at = now - 9e5; S.readiness = [{ at, sleepH: 5, sleepFix: { from: 8, at } }]; c = line(S, 'sleep');
  ok('T10 corrected: her figure, her correction, her time', c.value === 5 && c.quality === 'reported' && /as you corrected it/.test(c.label) && !/watch/.test(c.label) && c.at === at, c);
  ok('T10 asking again gives the same revision', line(reload(S), 'sleep').rev === c.rev); const rev = c.rev; S.readiness[0].sleepFix.at = at + 6e4; ok('T10 a new correction is a new revision', line(S, 'sleep').rev !== rev);
  S = dev(); S.health = {}; S.readiness = [{ at, sleepH: 6 }]; c = line(S, 'sleep'); ok('T10 typed only: as she entered it', c.quality === 'reported' && /as you entered it/.test(c.label) && c.at === at, c);
  S.readiness[0].sleepFrom = 'device'; ok('T10 hours filled in by the watch and kept are not called hers', /watch or phone/.test(line(S, 'sleep').label));
  S.readiness = []; ok('T10 none: said as missing', line(S, 'sleep').kind === 'missing'); }

/* ---------- T19 ---------- */
{ ok('T19 one unit is the same everywhere', TWA.WATER_UNIT_ML === WK.WATER_UNIT_L * 1000);
  const S = { food: { water: { [day]: 2 } } }; TWC.grant(S, ['food'], now); let c = line(S, 'hydration'); ok('T19 two units are 500 ml', c.value === 500 && c.unit === 'ml', c);
  let d = CO.collect(joined(S).contributions, { subject: member, now, permission: TWC.permission(S) }); ok('T19 it reaches the decision, with no made-up time', d.byDept.hydration.facts[0] === '500 ml of water logged today' && d.byDept.hydration.updatedAt === null, d.byDept.hydration);
  S.food.water[day] = 0; c = line(S, 'hydration'); ok('T19 a count put back to nothing is a real 0', c.value === 0 && c.kind === 'observation' && /0 ml/.test(c.label), c);
  delete S.food.water[day]; c = line(S, 'hydration'); ok('T19 never logged is unknown, not 0', c.kind === 'missing' && c.value === undefined && /unknown/.test(c.label), c);
  S.food.water[day] = 'x'; ok('T19 a damaged count is unknown', line(S, 'hydration').kind === 'missing');
  S.food.water[day] = 2; TWC.withdraw(S, now); ok('T19 permission taken back: nothing is sent', !line(S, 'hydration')); }

/* ---------- T17 ---------- */
{ const S = {}; gen(S); let d = gen(S, { session: { ...session, done: true } }); ok('T17 done while the workout is there', tr(d).state === 'completed' && tr(d).evidence === 'session:A');
  d = gen(S); ok('T17 the workout is undone: to do again, with no proof attached', tr(d).state === 'proposed' && tr(d).evidence === null && d.next?.dept === 'training', tr(d));
  const h = Object.values(S.decision.tasks).find(t => t.dept === 'training'); ok('T17 what was true before is kept as history', h.past?.length === 1 && h.past[0].evidence === 'session:A' && h.past[0].until === now, h);
  const R = reload(S); d = gen(R); ok('T17 the same after a reload, history not repeated', tr(d).state === 'proposed' && Object.values(R.decision.tasks).find(t => t.dept === 'training').past.length === 1);
  d = gen(R, { session: { ...session, done: true } }); ok('T17 saved again: done again', tr(d).state === 'completed'); d = gen(R, { session: { ...session, id: 'B' } }); ok('T17 another session is its own task', d.tasks.filter(t => t.dept === 'training').every(t => t.id.endsWith('session:B') && t.state === 'proposed')); }

/* ---------- the sheet, with a stand-in page and storage ---------- */
const sheet = {}; let picked = ['sleep'], html = '', toast = '', route = '', seen = '';
globalThis.document = { getElementById: id => (id === 'rsheetBody' ? sheet : null), querySelectorAll: () => picked.map(c => ({ dataset: { twCat: c } })), addEventListener() {}, hidden: false };
const ls = new Map(); let lsFull = false; Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => ls.get(k) ?? null, setItem(k, v) { if (lsFull) throw new Error('full'); ls.set(k, v); }, removeItem: k => ls.delete(k) } });
const OFF = 'shred_twin_off_v1';
const start = (box, { extra = () => ({}), save = () => true } = {}) => TWH.initTwinHome({ S: () => box.S, decision: () => gen(box.S, extra()), mayDo: a => D.can(gen(box.S, extra()), a), persist: () => save(box), go: r => { route = r; }, see: r => { seen = r; }, toast: t => { toast = t; }, openSheet: h => { html = h; }, closeSheet() {} });
const tap = tw => { assert.ok(html.includes(`data-tw="${tw}"`), 'button missing: ' + tw); route = seen = toast = ''; sheet.onclick({ target: { closest: s => (s === '[data-tw]' ? { dataset: { tw } } : null) } }); };
const choose = (cats, off) => { picked = cats; TWH.openWhy(); tap('consent-edit'); tap(off ? 'consent-off' : 'consent-save'); };

/* ---------- T15 ---------- */
{ let step = { act: 'food', label: 'Log a meal', go: 'food' }; const box = { S: {} }; start(box, { extra: () => ({ step }) });
  for (const [go, how] of [['food', 'go'], ['train', 'go'], ['rehab', 'go'], ['progress', 'go'], ['calm', 'go'], ['readyCard', 'see'], ['homeWeigh', 'see']]) { step = { act: go, label: go, go }; TWH.openWhy(); const was = JSON.stringify(box.S.decision.tasks); tap('done'); ok(`T15 ${go}: its own place`, how === 'go' ? route === go && !seen : seen === '#' + go && !route, { route, seen }); ok(`T15 ${go}: opening records nothing`, JSON.stringify(box.S.decision.tasks) === was); }
  step = { act: 'food', label: 'Log a meal', go: 'food' }; TWH.openWhy(); step = { act: 'start', label: 'Upper body', go: 'train' }; tap('done'); ok('T15 the step changed: asks, opens nothing', !route && !seen && /changed\. Upper body/.test(toast) && html.includes('Upper body'), toast);
  tap('done'); ok('T15 …and the second tap goes to the new step', route === 'train'); }

/* ---------- T16 ---------- */
{ const box = { S: {} }; let disk = reload(box.S), good = false; const save = b => { if (good) disk = reload(b.S); return good; }; start(box, { save });
  choose(['sleep']); ok('T16 not stored: not on, and it does not say saved', !TWC.permission(box.S).on && !/saved/i.test(toast) && !TWC.planAsked(box.S), toast);
  start(box, { save: () => { throw new Error('blocked'); } }); choose(['sleep']); ok('T16 storage that throws: the same', !TWC.permission(box.S).on && !/saved/i.test(toast)); start(box, { save });
  good = true; choose(['sleep', 'food']); ok('T16 stored: on', TWC.permission(box.S).cats.sleep && TWC.permission(disk).cats.food && /^Saved/.test(toast));
  good = false; choose(['food', 'mind']); let p = TWC.permission(box.S).cats; ok('T16 swap, not stored: what she took away is off now, nothing new is on', !p.sleep && p.food && !p.mind && /off now/.test(toast) && /Nothing new/.test(toast), { p, toast });
  choose([], true); ok('T16 off, not stored: off at once, and it says it is waiting', !TWC.permission(box.S).on && /off now/.test(toast) && /keeps trying/.test(html), toast);
  ok('T16 the phone still holds the old yes', TWC.permission(disk).on); box.S = reload(disk); start(box, { save }); ok('T16 a restart does not bring the permission back', !TWC.permission(box.S).on && ls.has(OFF));
  good = true; box.S = reload(disk); start(box, { save }); ok('T16 it is stored as soon as the phone can', !TWC.permission(disk).on && !ls.has(OFF));
  now += 1000; choose(['sleep']); good = false; choose([], true); good = true; now += 1000; choose(['mind']); box.S = reload(disk); start(box, { save }); ok('T16 a newer stored choice is not undone by the old note', TWC.permission(box.S).cats.mind === true && !ls.has(OFF));
  good = false; choose([], true); const other = { ownerUid: 'someone-else' }; TWC.grant(other, ['sleep'], now); box.S = other; start(box, { save: () => true }); ok('T16 the note never touches another account', TWC.permission(box.S).cats.sleep === true && ls.has(OFF)); ls.clear();
  box.S = {}; good = true; start(box, { save }); choose(['sleep']); good = false; lsFull = true; choose([], true); ok('T16 storage completely full: off now, and she is told to check', !TWC.permission(box.S).on && /check this choice/.test(toast), toast); lsFull = false;
  /* two windows: the same three-way merge js/store.js uses */
  const { merge3 } = await import('../js/store.js'); if (typeof merge3 === 'function') { const base = {}; TWC.grant(base, ['sleep'], now); const a = reload(base), b = reload(base); TWC.withdraw(a, now + 1); TWC.grant(b, ['sleep', 'food'], now + 1);
    ok('T16 off in one window and more in another: off wins, both ways round', !TWC.permission(merge3(base, a, b)).on && !TWC.permission(merge3(base, b, a)).on, [merge3(base, a, b), merge3(base, b, a)]); }
  box.S = {}; const theirs = { twin: { plan: { v: 1, at: now, cats: { mind: true }, rev: 9 } } }; start(box, { save: b => { b.S = theirs; return false; } }); choose(['sleep']); ok('T16 another window\'s state arrived instead: left as it is', JSON.stringify(box.S.twin.plan.cats) === '{"mind":true}'); }

/* ---------- T18 ---------- */
{ const box = { S: {} }; TWC.grant(box.S, ['food'], now); start(box); TWH.openWhy(); tap('no:' + tr(gen(box.S)).id); choose([], true);
  ok('T18 "Not today" stays after "Use none"', tr(gen(box.S)).state === 'declined' && tr(gen(reload(box.S))).state === 'declined'); ok('T18 she can still put it back', (TWH.openWhy(), html.includes('data-tw="back:')));
  const S = {}; TWC.grant(S, ['food'], now); S.decision = { tasks: { x: { state: 'declined', dept: 'food', reason: 'PRIVATE FACT', day, idem: 'x' }, y: { state: 'declined', dept: 'training', reason: 'PRIVATE FACT', evidence: 'e', day, idem: 'y' }, z: { state: 'proposed', dept: 'training', reason: 'q', day, idem: 'z' } }, pending: { joined: true } }; TWC.withdraw(S, now);
  ok('T18 nothing drawn from what she took back survives', !JSON.stringify(S.decision).includes('PRIVATE') && Object.keys(S.decision.tasks).join() === 'y' && S.decision.pending === null, S.decision);
  const P = {}; TWC.grant(P, ['food', 'mind'], now); P.decision = { tasks: { x: { state: 'declined', dept: 'food', reason: 'PRIVATE', day } } }; TWC.grant(P, ['mind'], now); ok('T18 taking one category back clears it too', !JSON.stringify(P.decision).includes('PRIVATE'));
  const T = box.S, keep = now; now += 24 * 3600e3; const nx = { day: '2026-12-27' }; ok('T18 the next day starts fresh', tr(gen(T, nx)).state === 'proposed'); now = keep;
  ok('T18 another account starts fresh', tr(gen(reload(box.S), { member: 'u2' })).state === 'proposed'); }

/* ---------- T21 ---------- */
{ const c = (rev, kind, x = {}) => ({ dept: 'safety', subject: 'm', id: 'a', rev, at: now, own: true, kind, label: `${kind} ${rev}`, purposes: [kind === 'restriction' ? 'safety' : 'today-plan'], ...(kind === 'restriction' ? { action: 'start-workout' } : { value: 'v' }), ...x });
  const orders = xs => (xs.length < 2 ? [xs] : xs.flatMap((x, i) => orders([...xs.slice(0, i), ...xs.slice(i + 1)]).map(r => [x, ...r]))), run = xs => { const rs = orders(xs).map(o => CO.collect(o, { subject: 'm', now })), one = JSON.stringify([rs[0].accepted, rs[0].vector]); assert.ok(rs.every(r => JSON.stringify([r.accepted, r.vector]) === one), 'order of arrival changed the result'); return rs[0]; };
  const kept = r => r.accepted.map(x => `${x.kind[0]}${x.rev}`).join(), whys = r => r.refused.map(x => x.why).sort().join();
  let r = run([c('1', 'observation'), c('2', 'restriction'), c('10', 'restriction')]); ok('T21 1, 2, 10: 10 is newest, in every order', kept(r) === 'r10' && whys(r) === 'superseded,superseded', r.refused);
  ok('T21 a newer restriction is never displaced by an older fact', kept(run([c('1', 'observation'), c('2', 'restriction')])) === 'r2'); ok('T21 the department\'s own newer answer can lift it', kept(run([c('9', 'restriction'), c('10', 'observation')])) === 'o10');
  r = run([c('2', 'restriction'), c('2', 'restriction')]); ok('T21 the same thing twice is one entry', kept(r) === 'r2' && whys(r) === 'duplicate');
  r = run([c('2', 'observation'), c('2', 'restriction')]); ok('T21 a tie: the restriction stays', kept(r) === 'r2' && whys(r) === 'conflict');
  r = run([c('2', 'restriction'), c('2', 'restriction', { action: 'rehab' })]); ok('T21 two different stops with one revision: both stay', r.accepted.length === 2);
  ok('T21 revisions with no order: the restriction stays', kept(run([c('45|s', 'observation'), c('30|d', 'restriction')])) === 'r30|d');
  ok('T21 an ended restriction does not remove a live one', kept(run([c('1', 'restriction'), c('2', 'restriction', { expiresAt: now - 1 })])) === 'r1');
  r = run([c('1', 'restriction'), c('2', 'observation', { subject: 'n' })]); ok('T21 another member\'s entry changes nothing', kept(r) === 'r1' && whys(r) === 'other-subject');
  r = run([c('1', 'restriction'), c('2', 'observation', { own: false })]); ok('T21 an entry she has not allowed cannot lift a stop', kept(r) === 'r1' && whys(r) === 'no-permission'); }
Date.now = realNow;
console.log(`lf-twin-truth: ${n} checks passed (${Intl.DateTimeFormat().resolvedOptions().timeZone})`);
