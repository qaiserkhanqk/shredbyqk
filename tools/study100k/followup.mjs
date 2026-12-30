// study100k follow-up probes (evaluator 2.2.0, 19 Dec 2026; follow-up brief PHASE 10). The fifteen newly identified
// failure scenario families, run as seeded, repeatable probes beside each person's 365-day journey.
//
// Why probes and not perturbations of the journey: the brief requires the baseline people to stay identical. Every
// journey draw in sim2.mjs is unchanged; the probes run AFTER simulate() returns, on their own synthetic phone state,
// from their own random stream h32(FU_SEED, person seed, family). So a 2.2.0 record equals the 2.1.2 record field for
// field (except `ver`) plus one new field, `fu`. The probe inputs are identical in both arms of a pair (they do not read
// the journey), so a paired difference is the app alone.
//
// What a probe drives (never a stand-in for an app rule):
//   - the build's real modules (js/sync.js pushAll and the Cloud class, js/owner.js, js/joints.js, js/rehab-share.js,
//     js/foodsync.js, js/acquisition.js, js/boardstate.js, js/usage.js, js/membership.js, js/opportunity.js,
//     js/evidence.js, js/wins.js, js/pastlog.js), talking to an in-memory PostgREST server (fakeServer below) through
//     the build's own Cloud class with an injected fetch. "Observable state" = what the coach server holds afterwards.
//   - GLUE MIRRORS where the behaviour lives in screen code that cannot run in Node (js/app.js, js/entry-ui.js): the
//     mirror repeats one handler line and carries a FINGERPRINT of it. If the build's file no longer contains that line
//     (the candidate changed the glue), the family reports "not-measurable: glue-changed" instead of guessing. After
//     the merge, the integrator points the mirror at the new handler (GLUE below) and re-runs.
// A family whose module or function is missing reports "not-measurable: <reason>"; nothing is ever counted as fixed
// or broken without a measurement.
import { U, h32 } from '../study3y/rng.mjs';
import { writeSession, dayKey } from './evaluator.mjs';

export const FU_VERSION = '1.0.0';
export const FU_SEED = 20261219;
const DAY = 864e5, TZ = 'Asia/Dubai';
const T_BASE = Date.parse('2027-03-01T19:00:00+04:00'); // probe clock epoch (a Monday evening, Dubai)

/* ---------- The fifteen scenario families (stable codes; never renumber or rename: ids would change) ---------- */
export const FAMILIES = Object.freeze([
  { code: 'HIST', stream: 1, name: 'historical workout entered after synchronisation' },
  { code: 'DEL', stream: 2, name: 'workout deletion after synchronisation' },
  { code: 'WEAR', stream: 3, name: 'delayed wearable data' },
  { code: 'NUTR', stream: 4, name: 'nutrition day marked incomplete' },
  { code: 'PHYS', stream: 5, name: 'physio review request edited during upload' },
  { code: 'SHARE', stream: 6, name: 'repeated sharing withdrawal and re-consent' },
  { code: 'ACCT', stream: 7, name: 'account switching with private records' },
  { code: 'MSG', stream: 8, name: 'coach message fetched without presentation' },
  { code: 'ACK', stream: 9, name: 'delayed read receipt' },
  { code: 'ONB', stream: 10, name: 'duplicate onboarding route events' },
  { code: 'CAL', stream: 11, name: 'Pakistan and Dubai calendar boundaries' },
  { code: 'INT', stream: 12, name: 'interrupted synchronisation' },
  { code: 'GRAD', stream: 13, name: 'repeated return after graduation' },
  { code: 'FB', stream: 14, name: 'declined feedback' },
  { code: 'EXIT', stream: 15, name: 'temporary and permanent programme exits' },
]);
// [J] Each person is given each family with probability 0.2 (about 3 families a person, about 20,000 scenarios per
// family in 100,000 people). The draw is the person's own, so the same people get the same scenarios in every arm.
export const FAMILY_P = 0.2;

/* ---------- The data-correctness counts (brief PHASE 10) ---------- */
export const COUNTS = Object.freeze({
  lostWorkouts: 'genuine workouts (a day with at least one set) the coach server never received after the final sync',
  lostSets: 'genuine sets the coach server never received (finer than lostWorkouts)',
  resurrected: 'records the person deleted that are still live on the coach server (or back on the phone) after the final sync',
  wrongInactivity: 'the app\'s member state calls someone inactive who is resting, paused, graduated, stopped or active (or the reverse)',
  wrongLifecycle: 'any disagreement between the app\'s member state and the scenario truth (includes wrongInactivity)',
  undeliveredRevisions: 'a revised physio request whose latest text never reached the server',
  falseReadAcks: 'coach messages marked read on the server before (or without) being presented on the phone',
  lostReadReceipts: 'messages the person read (online) whose read receipt never reached the server',
  wrongAcquisition: 'funnel events beyond one per genuine route decision (or a genuine decision not counted)',
  privacyConsent: 'data uploaded, kept or inherited against the latest consent or by another account',
  falseRefusal: 'the owner, an empty phone or a phone after deletion wrongly refused (control for over-blocking)',
  misleadingNutrition: 'an average presented as daily intake that uses incomplete or unknown days (or a number where none is supportable)',
  wrongCompetitionPeriod: 'a moment assigned to the wrong community (Dubai) competition week or month',
  wrongHistoryDay: 'a personal record filed under a day other than the one the person lived (phone time zone)',
  duplicateAchievements: 'the same achievement or session counted twice',
  missedAchievements: 'a genuine session or achievement the app did not show',
  feedbackLost: 'a negative or declined feedback answer not kept',
  feedbackOverAsk: 'asked again after a decline inside the agreed gap, or after "never"',
});

/** Which families this person gets, with stable scenario ids. Pure; the person's own stream. */
export function scenariosFor(row, { fuSeed = FU_SEED } = {}) {
  const s = h32(fuSeed >>> 0, row.seed >>> 0, 0xF0);
  return FAMILIES.filter(f => U(s, f.stream, 0) < FAMILY_P).map(f => {
    const v = Math.floor(U(s, f.stream, 1) * 1e6);
    return { fam: f.code, id: `${f.code}-${row.id}-${v.toString(36)}`, seed: h32(s, f.stream, 2) };
  });
}

/* ---------- An in-memory PostgREST server (the coach server as the phone sees it) ---------- */
// Accepts any column (a server with the candidate's migrations applied). Unknown RPCs answer 404 (as an older server
// does) and are listed in `unknown`, so the integrator can see what a candidate expected. Rows with deleted = true,
// deleted_at set or status 'deleted' are tombstones (not live).
// RPCs the build asked for that this server does not know, per runFollowup (a candidate that needs a new server function
// shows up here instead of silently passing or failing).
let RPC_SEEN = null;
export function fakeServer(uid) {
  const db = {}, log = [], unknown = new Set(), deleted = [];
  const hooks = { fail: null, gate: null };
  const tab = t => (db[t] ||= []);
  const parseQ = url => { const u = new URL(url); return { path: u.pathname.replace(/^\/rest\/v1\//, '').replace(/^\//, ''), q: [...u.searchParams] }; };
  // PostgREST filters: col=op.val (eq, is, in, gt, gte, lt, neq) and or=(cond,and(cond,cond),...) with "quoted" values.
  // An operator this stand-in does not know matches nothing and is listed (never a silent match-all).
  const split = t => { const out = []; let d = 0, q = false, cur = ''; for (const ch of t) { if (ch === '"') q = !q; if (!q && ch === '(') d++; if (!q && ch === ')') d--; if (!q && d === 0 && ch === ',') { out.push(cur); cur = ''; } else cur += ch; } if (cur) out.push(cur); return out; };
  const unq = v => (v.startsWith('"') && v.endsWith('"') ? v.slice(1, -1) : v);
  const test = (x, op, val) => {
    if (op === 'eq') return String(x) === unq(val);
    if (op === 'is') return val === 'null' ? x == null : String(x) === val;
    if (op === 'in') return val.replace(/^\(|\)$/g, '').split(',').map(unq).includes(String(x));
    if (op === 'gt') return String(x) > unq(val);
    if (op === 'gte') return String(x) >= unq(val);
    if (op === 'lt') return String(x) < unq(val);
    if (op === 'neq') return String(x) !== unq(val);
    RPC_SEEN?.add('filter:' + op); return false;
  };
  const cond = (row, c) => {
    const m = /^(and|or)\((.*)\)$/.exec(c); if (m) { const parts = split(m[2]); return m[1] === 'and' ? parts.every(x => cond(row, x)) : parts.some(x => cond(row, x)); }
    const [col, op, ...rest] = c.split('.'); return test(row[col], op, rest.join('.'));
  };
  const match = (row, q) => q.every(([k, v]) => {
    if (['select', 'order', 'limit', 'on_conflict', 'offset'].includes(k)) return true;
    if (k === 'or' || k === 'and') return cond(row, k + v);
    const [op, ...rest] = v.split('.');
    return test(row[k], op, rest.join('.'));
  });
  const live = r => !(r.deleted === true || r.deleted_at != null || r.status === 'deleted' || r.tombstone === true || r.removed === true);
  async function fetch(url, o = {}) {
    const method = o.method || 'GET', body = o.body ? JSON.parse(o.body) : null, { path, q } = parseQ(url);
    const req = { i: log.length, method, path, q, body, text: o.body || '' };
    log.push(req);
    if (hooks.fail && hooks.fail(req)) throw new TypeError('Failed to fetch (simulated network loss)');
    if (hooks.gate) await hooks.gate(req);
    const res = (status, data) => ({ ok: status < 400, status, text: async () => (data == null ? '' : JSON.stringify(data)) });
    if (path.startsWith('rpc/')) { unknown.add(path); RPC_SEEN?.add(path); return res(404, { message: `function ${path} not found` }); }
    if (path.startsWith('auth/')) return res(400, { error_description: 'no auth in the probe server' });
    const rows = tab(path);
    if (method === 'GET') return res(200, rows.filter(r => match(r, q)));
    if (method === 'POST') {
      const list = Array.isArray(body) ? body : [body], conflict = q.find(([k]) => k === 'on_conflict')?.[1]?.split(',') || null;
      for (const r of list) {
        const i = conflict ? rows.findIndex(x => conflict.every(c => String(x[c]) === String(r[c]))) : -1;
        if (i >= 0) rows[i] = { ...rows[i], ...r }; else rows.push({ id: r.id ?? `${path}-${rows.length + 1}`, ...r });
      }
      return res(201, null);
    }
    if (method === 'PATCH') {
      let hit = rows.filter(r => match(r, q));
      if (!hit.length && path === 'profiles') { const r = { id: uid }; rows.push(r); hit = rows.filter(x => match(x, q)); }
      for (const r of hit) { Object.assign(r, body); if (body && 'read_at' in body) r._readRecv = Date.now(); } // the probe clock (new Date() in the app reads the real clock)
      return res(204, null);
    }
    if (method === 'DELETE') { for (let i = rows.length - 1; i >= 0; i--) if (match(rows[i], q)) deleted.push({ table: path, row: rows.splice(i, 1)[0] }); return res(204, null); }
    return res(405, null);
  }
  return { db, log, unknown, deleted, hooks, fetch, live, rows: t => tab(t), liveRows: t => tab(t).filter(live) };
}
/** The build's own Cloud class on the fake server, signed in as uid (the token never expires inside a probe). */
export function cloudOn(A, srv, uid) {
  return new A.SY.Cloud({ url: 'https://probe.invalid', anonKey: 'probe', fetch: srv.fetch, session: { access_token: 'probe', refresh_token: 'probe', expires_at: 4102444800, user: { id: uid } } });
}

/* ---------- Glue mirrors (screen code that cannot run in Node), each with a fingerprint of the mirrored line ---------- */
export const GLUE = {
  deleteSet: { file: 'js/app.js', re: /S\.sessions = S\.sessions\.filter\(s => !\(s\.ex === k && s\.at === at\)\)/, where: 'js/app.js work-log delete (74e95c67 line ~8084)',
    run: (S, set) => { S.sessions = S.sessions.filter(s => !(s.ex === set.ex && s.at === set.at)); } },
  shareToggle: { file: 'js/app.js', re: /setShare\(p, !on\); if \(on\) \(S\.rehab\.unshare \|\|= \[\]\)\.push\(programmeId\(p\)\)/, where: 'js/app.js rehab share sheet (74e95c67 line ~5490)',
    run: (A, S, p) => { const on = !!p.share?.on; A.RS.setShare(p, !on); if (on) (S.rehab.unshare ||= []).push(A.RS.programmeId(p)); } },
  messages: { file: 'js/app.js', re: /const msgs = await cloud\.unread\(\);[\s\S]{0,700}?await cloud\.markRead\(msgs\.map\(m => m\.id\)\)/, where: 'js/app.js syncNow coach messages (74e95c67 lines ~3675-3679)',
    // Fetch the unread messages, schedule each presentation (1.5 s + 6 s apart), then mark them all read at once.
    run: async (cloud, sched) => { const msgs = await cloud.unread(); if (msgs.length) { msgs.forEach((m, i) => sched(m, 1500 + i * 6000)); await cloud.markRead(msgs.map(m => m.id)); } return msgs; } },
  entryContinue: { file: 'js/entry-ui.js', re: /ACQ\.record\(S, 'landing', \{ channel: entry\.channel, role: r \}\); ACQ\.record\(S, 'route', \{ value: v\.dest, channel: entry\.channel, role: r \}\)/, where: 'js/entry-ui.js preview Continue (74e95c67 line ~150)',
    also: [{ file: 'js/entry-ui.js', re: /if \(dest === 'plan'\) \{ if \(joined\) return ctx\.openSetup\(\); \$\('#welcome'\)\.hidden = false; return \$\('#obMake'\)\?\.click\(\); \}/ },
      { file: 'js/entry-ui.js', re: /const note = r => \{ started\(r\);[^\n]*ACQ\.record\(S\(\), 'route', \{ value: r, role: role\(\) \}\)/ }],
    // Continue on a link preview: landing + route; for "plan" (not signed up) route() clicks #obMake, whose handler note('plan') records the route again.
    run: (A, S, { dest, channel, joined, now }) => { // 74e95c67: no decision ids, so a reopened link records again
      A.ACQ.record(S, 'landing', { channel, role: 'guest', now }); A.ACQ.record(S, 'route', { value: dest, channel, role: 'guest', now });
      if (dest === 'plan' && !joined) { A.ACQ.begin(S, now, { owner: null }); A.ACQ.record(S, 'route', { value: 'plan', role: 'guest', now }); }
    } },
  stopProgram: { file: 'js/app.js', re: /function stopProgram\(\) \{ try \{ milestone\(S, 'exit'\); \} catch \{\} S\.program = null;/, where: 'js/app.js stopProgram (74e95c67 line ~4687)',
    run: (A, S, now) => { try { A.US.milestone(S, 'exit', now); } catch {} S.program = null; } },
  leaveService: { file: 'js/app.js', re: /S\.serviceExit = \{ at: Date\.now\(\)(, uid: gone)? \}/ /* 29 Dec 2026: the exit also names the deleted account */, where: 'js/app.js delete coach account (74e95c67 line ~3723)',
    run: (S, now) => { S.cloud = {}; S.serviceExit = { at: now }; } },
};
// Mirrors of the follow-up helpers' new handlers (branches of 19 Dec 2026), so the merged candidate is measured without
// an edit. Each is tried after the 74e95c67 mirror; the first whose fingerprints all match is used.
GLUE.messages.alt = [{ name: 'fu-msgs', file: 'js/app.js', re: /const rows = await cloud\.unread\(\);[\s\S]{0,400}?INBOX\.receive\(S, uid, rows\)/,
  also: [{ file: 'js/app.js', re: /const ids = INBOX\.pendingAcks\(S, uid\);[^\n]*\n\s*try \{ await cloud\.markRead\(ids\); if \(msgLive\(uid, g\)\) \{ INBOX\.acked\(S, uid, ids\)/ },
    { file: 'js/app.js', re: /if \(!INBOX\.markRead\(S, uid, ids\)\.length\) return;/ }],
  // coachMsgsNow (receive, delivered receipts, pending read receipts, then present the due ones 1.5 s and 7.5 s apart);
  // reading = "Mark as read" (readCoachMsgs: INBOX.markRead, then sendReadReceipts).
  run: async (cloud, sched, { A, S, uid }) => {
    const rows = await cloud.unread(); A.IN.receive(S, uid, rows);
    const tell = A.IN.pendingDelivered(S, uid); if (tell.length) { const ok = await cloud.delivered(tell).catch(() => null); if (ok !== null) A.IN.deliveredSent(S, uid, tell); }
    const acks = async () => { const ids = A.IN.pendingAcks(S, uid); if (ids.length) { try { await cloud.markRead(ids); A.IN.acked(S, uid, ids); } catch {} } };
    await acks();
    A.IN.due(S, uid).forEach((m, i) => sched(m, 1500 + i * 7500, () => A.IN.shown(S, uid, m.id)));
    return { read: async ids => { if (A.IN.markRead(S, uid, ids).length) await acks(); } };
  } }];
GLUE.shareToggle.alt = [{ name: 'fu-rehab', file: 'js/app.js', re: /decideShare\(S\.rehab, p, !on, \{ owner: S\.ownerUid \|\| cloud\?\.uid \|\| null \}\)/,
  run: (A, S, p) => { const on = !!p.share?.on; A.RS.decideShare(S.rehab, p, !on, { owner: S.ownerUid || null }); } }];
GLUE.entryContinue.alt = [{ name: 'fu-acq', file: 'js/entry-ui.js', re: /const fresh = ACQ\.decide\(S, ACQ\.linkDecision\(S, entry, v\.dest, \{ now \}\), \{ now \}\);/,
  also: [{ file: 'js/entry-ui.js', re: /if \(fresh\) \{\s*if \(creditable\)[^\n]*\n\s*ACQ\.record\(S, 'landing'[^\n]*\n\s*if \(newRoute\) ACQ\.record\(S, 'route'/ },
    { file: 'js/entry-ui.js', re: /if \(dest === 'plan'\) \{ if \(joined\) return ctx\.openSetup\(\); \$\('#welcome'\)\.hidden = false; return ctx\.beginSignUp \? ctx\.beginSignUp\(\) : \$\('#obMake'\)\?\.click\(\); \}/ }],
  run: (A, S, { dest, channel, entry, now }) => {
    const fresh = A.ACQ.decide(S, A.ACQ.linkDecision(S, entry, dest, { now }), { now });
    const newRoute = A.ACQ.ROUTES.includes(dest) && A.ACQ.decide(S, A.ACQ.startDecision(S, dest, { owner: null, now }), { now });
    if (fresh) { A.ACQ.record(S, 'landing', { channel, role: 'guest', now }); if (newRoute) A.ACQ.record(S, 'route', { value: dest, channel, role: 'guest', now }); }
  } }];
const matches = (g, read) => [g, ...(g.also || [])].every(x => { const t = read(x.file); return t != null && x.re.test(t); });
/** Which glue mirror matches this build (read once per build root): 'base' (74e95c67), a helper branch name, or false. */
export function glueStatus(root, fs, path) {
  const cache = {}, read = f => (cache[f] ??= (() => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return null; } })());
  const out = {};
  for (const [k, g] of Object.entries(GLUE)) out[k] = matches(g, read) ? 'base' : (g.alt || []).find(a => matches(a, read))?.name || false;
  return out;
}
/** The mirror to run for this build. */
const glueRun = (ctx, k) => (ctx.glue[k] === 'base' || ctx.glue[k] === true ? GLUE[k].run : (GLUE[k].alt || []).find(a => a.name === ctx.glue[k])?.run);

/* ---------- Probe helpers ---------- */
const iso = t => new Date(t).toISOString();
const R = (seed, i) => U(seed, 0x77, i);
const pick = (seed, i, arr) => arr[Math.floor(R(seed, i) * arr.length)];
const NM = (why) => ({ m: 'no', why });
function setOf(at, ex = 'squat', kg = 60, reps = 5) { return { at, ex, name: ex === 'squat' ? 'Squat' : ex, reps, kg, manual: true }; }
/** A phone state with a few genuine sets today (and optionally earlier days). */
function baseState(uid, now, seed, { days = 1, perDay = 3 } = {}) {
  const S = { ownerUid: uid, profile: { startedAt: now - 60 * DAY, weeklyGoal: 3, trainDays: 3 }, plan: { days: [1, 3, 5] }, sessions: [], checkins: [], runs: [], calm: [], food: { log: [], weights: [], steps: {}, incomplete: {} }, measure: {}, cloud: { uid } };
  for (let d = days - 1; d >= 0; d--) for (let i = 0; i < perDay; i++) S.sessions.push(setOf(now - d * DAY - 90 * 60e3 + i * 120e3, 'squat', 50 + Math.floor(R(seed, 10 + d * 10 + i) * 8) * 5));
  return S;
}
// A set is on the coach server when any table holds a live row for it (by set id, else by its time and exercise), so a
// candidate that uploads through a new table (an outbox, an operation log) is still recognised.
const onServer = (srv, s) => Object.keys(srv.db).some(t => srv.liveRows(t).some(r => (r.set_id != null && s.id != null ? r.set_id === s.id : (r.at === iso(s.at) || r.at === s.at) && (r.ex === s.ex || r.ex_key === s.ex))));
function lostCount(srv, sets) { const lost = sets.filter(s => !onServer(srv, s)); return { lostSets: lost.length, lostWorkouts: new Set(lost.map(s => dayKey(s.at))).size }; }
async function push(A, cloud, S, mark) { return A.SY.pushAll(cloud, S, mark); }
const needSync = A => (typeof A.SY?.pushAll !== 'function' || typeof A.SY?.Cloud !== 'function') ? 'js/sync.js pushAll/Cloud missing in this build' : null;

/* ---------- The probes. Each returns { m: 'yes'|'no', why?, c: {count: n}, v: variant } ---------- */
export const PROBES = {
  // Log today, sync, then enter an earlier day's workout (js/pastlog.js), sync again (twice, a day apart).
  async HIST(A, sc, ctx) {
    const n = needSync(A) || (typeof A.PL?.buildSets !== 'function' ? 'js/pastlog.js missing' : null); if (n) return NM(n);
    const uid = 'u-' + sc.id, now = ctx.now, back = 1 + Math.floor(R(sc.seed, 1) * 6);
    const S = baseState(uid, now, sc.seed), srv = fakeServer(uid), cloud = cloudOn(A, srv, uid);
    let mark = await push(A, cloud, S, {});
    const key = A.PL.dayKey(now - back * DAY), rows = [{ ex: 'squat', kg: 70, reps: 5 }, { ex: 'squat', kg: 70, reps: 5 }];
    const sets = A.PL.buildSets(rows, key, { squat: { name: 'Squat' } }, { sessions: S.sessions, now });
    if (!sets.length) return NM('pastlog.buildSets refused the day');
    A.PL.insertSorted(S.sessions, sets);
    ctx.clock(now + 60e3); mark = await push(A, cloud, S, mark);
    ctx.clock(now + DAY); mark = await push(A, cloud, S, mark);
    const c = lostCount(srv, S.sessions);
    // The training calendar on the phone shows the back-dated workout (evidence.sessionIndex), if the build has it.
    let missed = 0; if (typeof A.EV?.sessionIndex === 'function') { try { const idx = A.EV.sessionIndex(S, key, key, { now: now + DAY, tz: TZ }); if (!(idx[key] || []).length) missed = 1; } catch { missed = 1; } }
    return { m: 'yes', v: `back${back}`, c: { ...c, missedAchievements: missed } };
  },
  // Log, sync, delete one set through the work-log delete (glue mirror), sync again.
  async DEL(A, sc, ctx) {
    const n = needSync(A) || (!ctx.glue.deleteSet ? 'glue-changed: work-log delete (update GLUE.deleteSet)' : null); if (n) return NM(n);
    const uid = 'u-' + sc.id, now = ctx.now, S = baseState(uid, now, sc.seed, { perDay: 3 }), srv = fakeServer(uid), cloud = cloudOn(A, srv, uid);
    let mark = await push(A, cloud, S, {});
    const offlineFirst = R(sc.seed, 2) < 0.3; // variant: the set is deleted before its first upload
    const victim = S.sessions[S.sessions.length - 1 - Math.floor(R(sc.seed, 1) * 2)];
    if (offlineFirst) { const extra = setOf(now + 30e3, 'squat', 80); S.sessions.push(extra); ctx.clock(now + 40e3); glueRun(ctx, 'deleteSet')(S, extra); ctx.clock(now + 50e3); mark = await push(A, cloud, S, mark); return { m: 'yes', v: 'before-upload', c: { resurrected: onServer(srv, extra) ? 1 : 0, ...lostCount(srv, S.sessions) } }; }
    ctx.clock(now + 60e3); glueRun(ctx, 'deleteSet')(S, victim);
    mark = await push(A, cloud, S, mark); ctx.clock(now + DAY); mark = await push(A, cloud, S, mark);
    return { m: 'yes', v: 'after-upload', c: { resurrected: onServer(srv, victim) ? 1 : 0, ...lostCount(srv, S.sessions) } };
  },
  // A watch session (a run) arrives a day or two late, after the phone has synced; and a watch copy of today's run.
  async WEAR(A, sc, ctx) {
    const n = needSync(A); if (n) return NM(n);
    const uid = 'u-' + sc.id, now = ctx.now, S = baseState(uid, now, sc.seed), srv = fakeServer(uid), cloud = cloudOn(A, srv, uid);
    const runAt = now - 30 * 60e3; writeSession(S, A, { kind: 'run', start: runAt - 30 * 60e3, km: 5, key: sc.seed });
    let mark = await push(A, cloud, S, {});
    const lag = 1 + Math.floor(R(sc.seed, 1) * 2), late = { at: now - lag * DAY + 3600e3, ex: 'run', name: 'Run', reps: 0, secs: 1800, good: 0, guided: true, kind: 'run', km: 5, source: 'watch' };
    ctx.clock(now + 2 * 3600e3);
    let i = S.sessions.length; while (i > 0 && S.sessions[i - 1].at > late.at) i--; S.sessions.splice(i, 0, late); // the import puts it in time order
    const dup = { ...S.sessions.find(s => s.ex === 'run' && s.at > now - DAY), source: 'watch' }; S.sessions.push(dup); // the same run, mirrored by the watch
    mark = await push(A, cloud, S, mark);
    const c = lostCount(srv, S.sessions.filter(s => s !== dup));
    let dupAch = 0, missed = 0;
    if (typeof A.EV?.sessionIndex === 'function') {
      try { const k = dayKey(runAt), idx = A.EV.sessionIndex(S, k, k, { now: now + 2 * 3600e3, tz: TZ }); if ((idx[k] || []).filter(x => x.kind === 'run').length > 1) dupAch++; } catch {}
      try { const k = dayKey(late.at), idx = A.EV.sessionIndex(S, k, k, { now: now + 2 * 3600e3, tz: TZ }); if (!(idx[k] || []).some(x => x.kind === 'run')) missed++; } catch { missed++; }
    }
    if (typeof A.W?.dayWins === 'function') { try { const w = A.W.dayWins(S, { now: now + 2 * 3600e3, uid }) || []; if (w.filter(x => /\brun\b|km/i.test(`${x.title || ''} ${x.why || ''}`)).length > 1) dupAch++; } catch {} }
    return { m: 'yes', v: `lag${lag}`, c: { ...c, duplicateAchievements: dupAch, missedAchievements: missed } };
  },
  // Day A complete (about 2,000 kcal), day B explicitly incomplete (about 200 kcal); variants: all incomplete, water only.
  async NUTR(A, sc, ctx) {
    const n = needSync(A) || (typeof A.FS?.foodCard !== 'function' ? 'js/foodsync.js foodCard missing' : null); if (n) return NM(n);
    const uid = 'u-' + sc.id, now = ctx.now, S = baseState(uid, now, sc.seed), srv = fakeServer(uid), cloud = cloudOn(A, srv, uid);
    const v = pick(sc.seed, 1, ['complete+incomplete', 'complete+incomplete', 'all-incomplete', 'water-only']);
    const dA = dayKey(now - DAY), dB = dayKey(now - 2 * DAY), meal = (t, kcal, protein) => ({ at: t, meal: 'lunch', name: 'Meal', kcal, protein, carbs: 0, fat: 0, ref: { t: 'dish', id: 'chicken_karahi' }, opts: {} }); // the shape js/app.js logs
    if (v === 'water-only') { S.food.water = { [dA]: 6 }; S.food.log = []; }
    else { S.food.log = [meal(now - DAY - 6 * 3600e3, 1200, 70), meal(now - DAY - 3 * 3600e3, 800, 50), meal(now - 2 * DAY - 5 * 3600e3, 200, 10)]; S.food.incomplete = { [dB]: true, ...(v === 'all-incomplete' ? { [dA]: true } : {}) }; }
    await push(A, cloud, S, {});
    const rows = srv.rows('food_days'); let week = null; try { week = A.FS.foodWeekSummary(S, now); } catch {}
    let card; try { card = A.FS.foodCard(week, rows, now); } catch { return NM('foodsync.foodCard threw'); }
    const complete = v === 'complete+incomplete' ? [2000] : [];
    const truth = complete.length ? complete.reduce((a, b) => a + b, 0) / complete.length : null;
    const app = card?.avgKcal ?? null;
    const bad = truth == null ? app != null && app !== 0 : app == null || Math.abs(app - truth) > 1;
    return { m: 'yes', v, c: { misleadingNutrition: bad ? 1 : 0 }, x: { app, truth } };
  },
  // Ask the physio to review; while the upload is in flight, edit the reason; later syncs must deliver the edit.
  async PHYS(A, sc, ctx) {
    const n = needSync(A) || (typeof A.JT?.requestReview !== 'function' ? 'js/joints.js requestReview missing' : null); if (n) return NM(n);
    const uid = 'u-' + sc.id, now = ctx.now, S = baseState(uid, now, sc.seed), srv = fakeServer(uid), cloud = cloudOn(A, srv, uid);
    S.joints = {}; const t1 = `Knee sore after stairs ${sc.id}`, t2 = `Knee sore after stairs, now swollen ${sc.id}`;
    A.JT.requestReview(S.joints, t1, now);
    let release, hit; const arrived = new Promise(r => { hit = r; }), gate = new Promise(r => { release = r; });
    srv.hooks.gate = async req => { if (req.text.includes(t1) && !req.text.includes(t2)) { srv.hooks.gate = null; hit(); await gate; } };
    const p = push(A, cloud, S, {}).catch(() => null);
    const seen = await Promise.race([arrived.then(() => true), p.then(() => false)]);
    if (!seen) return NM('the request was never uploaded on the first sync');
    ctx.clock(now + 20e3); A.JT.requestReview(S.joints, t2, now + 20e3); release();
    const mark = await p; ctx.clock(now + 10 * 60e3); await push(A, cloud, S, mark || {}).catch(() => null);
    ctx.clock(now + DAY); await push(A, cloud, S, mark || {}).catch(() => null);
    const got = srv.log.some(q => q.text.includes(t2));
    return { m: 'yes', v: 'edit-in-flight', c: { undeliveredRevisions: got ? 0 : 1 } };
  },
  // Turn rehab sharing on and off in a seeded order, with syncs between some toggles; the latest choice must win.
  async SHARE(A, sc, ctx) {
    const n = needSync(A) || (typeof A.RS?.shareRow !== 'function' ? 'js/rehab-share.js missing' : null) || (!ctx.glue.shareToggle ? 'glue-changed: rehab share toggle (update GLUE.shareToggle)' : null); if (n) return NM(n);
    const uid = 'u-' + sc.id, now = ctx.now, S = baseState(uid, now, sc.seed), srv = fakeServer(uid), cloud = cloudOn(A, srv, uid);
    const plan = { cond: 'lbp', startedAt: now - 30 * DAY, phase: 0, phaseStartedAt: now - 30 * DAY, checkins: [], tests: [], kneeTests: [], notes: [], psfs: [], acts: [] }; S.rehab = { active: plan, history: [] }; // the shape js/app.js starts
    const v = pick(sc.seed, 1, ['on-sync-off-on-sync', 'on-sync-off-sync', 'on-off-on-sync', 'on-sync-off-on-off-sync', 'on-sync-off-on-sync-off-sync']);
    // After every sync the coach server must hold the record exactly when the person's latest choice is "share".
    let mark = {}, t = now, wrong = 0;
    const check = () => { const has = srv.liveRows('rehab_records').some(r => r.programme_id === A.RS.programmeId(plan)); if (has !== !!plan.share?.on) wrong++; };
    for (const step of v.split('-')) {
      t += 60e3; ctx.clock(t);
      if (step === 'sync') { try { mark = await push(A, cloud, S, mark); } catch { /* a failed sync keeps the old mark */ } check(); }
      else { const want = step === 'on'; if (!!plan.share?.on !== want) glueRun(ctx, 'shareToggle')(A, S, plan); }
    }
    ctx.clock(t + DAY); try { await push(A, cloud, S, mark); } catch {} check(); // the next day's sync
    return { m: 'yes', v, c: { privacyConsent: wrong ? 1 : 0, consentWrongSyncs: wrong } };
  },
  // Another account signs in on a phone that holds exactly one kind of personal record (no profile name);
  // controls: the same owner, a genuinely empty phone, a phone after "delete all my data".
  async ACCT(A, sc, ctx) {
    if (typeof A.OW?.check !== 'function') return NM('js/owner.js check missing');
    const d = pick(sc.seed, 1, DEPARTMENTS), now = ctx.now, owner = 'owner-' + sc.id, other = 'other-' + sc.id;
    const S = { ownerUid: owner, profile: {}, prefs: { units: 'kg' }, measure: {} }; d.put(S, now);
    const opt = d.vault ? { vault: true } : {};
    const call = (x, uid, o) => { try { return A.OW.check(x, uid, o); } catch { return 'error'; } };
    const otherR = call(S, other, opt), sameR = call(S, owner, opt), emptyR = call({ ownerUid: owner, profile: {}, prefs: { units: 'kg' } }, other, {});
    return { m: 'yes', v: d.k, c: { privacyConsent: otherR === 'ok' ? 1 : 0, falseRefusal: (sameR !== 'ok' ? 1 : 0) + (emptyR !== 'ok' ? 1 : 0) } };
  },
  // Two coach messages are fetched; the app is closed (seeded) before, between or after their presentations.
  async MSG(A, sc, ctx) { return msgProbe(A, sc, ctx, false); },
  // As MSG, but the phone is offline when it would show them and the person reads them later.
  async ACK(A, sc, ctx) { return msgProbe(A, sc, ctx, true); },
  // A guest opens a campaign link and taps Continue once (seeded destination); one decision must count once.
  async ONB(A, sc, ctx) {
    if (typeof A.ACQ?.record !== 'function') return NM('js/acquisition.js missing');
    if (!ctx.glue.entryContinue) return NM('glue-changed: entry preview Continue (update GLUE.entryContinue)');
    const dest = pick(sc.seed, 1, ['plan', 'meal', 'strength', 'try', 'calm', 'move']), channel = pick(sc.seed, 2, ['video', 'partner', 'invite']), S = {};
    // Variant: the same link is opened again later that day and Continue tapped again (one decision, still one route).
    const again = R(sc.seed, 3) < 0.4, entry = { status: 'ok', channel, code: 'PROBE' + (sc.seed % 9973), lang: 'en' }, run = glueRun(ctx, 'entryContinue');
    run(A, S, { dest, channel, entry, joined: false, now: ctx.now });
    if (again) { ctx.clock(ctx.now + 3600e3); run(A, S, { dest, channel, entry, joined: false, now: ctx.now + 3600e3 }); }
    const sum = A.ACQ.summary(S), routes = Object.entries(sum).filter(([k]) => k.startsWith('route|')).reduce((a, [, v]) => a + v, 0);
    const landings = Object.entries(sum).filter(([k]) => k.startsWith('landing|')).reduce((a, [, v]) => a + v, 0);
    return { m: 'yes', v: dest + (again ? '+reopened' : ''), c: { wrongAcquisition: Math.abs(routes - 1) + Math.abs(landings - 1) } };
  },
  // Moments near midnight at the end of a week or month, on a phone in Karachi or Dubai: the community period is Dubai's.
  async CAL(A, sc, ctx, row) {
    if (typeof A.BST?.boardPeriod !== 'function') return NM('js/boardstate.js boardPeriod missing');
    const zone = row.country === 'PK' ? 'Asia/Karachi' : row.country === 'AE' ? 'Asia/Dubai' : pick(sc.seed, 3, ['Asia/Karachi', 'Asia/Dubai']);
    const month = Math.floor(R(sc.seed, 1) * 12), year = 2027, edge = Date.UTC(year, month + 1, 1) - (zone === 'Asia/Karachi' ? 5 : 4) * 3600e3; // local midnight starting the next month
    const offs = [-90, -30, 30, 90].map(m => edge + m * 60e3); // 23:00 .. 01:30 on the phone
    let wrong = 0, hist = 0;
    for (const t of offs) {
      const dk = localDay(t, TZ);
      const wantWeek = 'W' + mondayOf(dk), wantMonth = 'M' + dk.slice(0, 7);
      try { const w = A.BST.boardPeriod('week', t, { tz: TZ }); if (w?.id !== wantWeek) wrong++; } catch { wrong++; }
      try { const m = A.BST.boardPeriod('month', t, { tz: TZ, season: 'calendar' }); if (m?.id !== wantMonth) wrong++; } catch { wrong++; }
      // The personal day: a set stamped on this phone (its own zone) is filed under the day the person lived.
      if (typeof A.EV?.sessionIndex === 'function' && typeof A.WE?.recordOutcome === 'function') {
        const lived = localDay(t, zone), S = { sessions: [] }, id = phoneStamp(t, zone, sc.seed);
        S.sessions.push({ ...id, at: t + 60e3, ex: 'squat', name: 'Squat', reps: 5, kg: 60, manual: true, planSets: 1, target: 5 });
        try { A.WE.recordOutcome(S, id, 'completed', t + 120e3, { kind: 'strength' }); const idx = A.EV.sessionIndex(S, addDay(lived, -1), addDay(lived, 1), { now: t + 3 * 3600e3, tz: zone }); if (!(idx[lived] || []).some(x => x.id === id.workoutId)) hist++; } catch { hist++; }
      }
    }
    return { m: 'yes', v: `${zone}-m${month + 1}`, c: { wrongCompetitionPeriod: wrong, wrongHistoryDay: hist } };
  },
  // A sync fails part-way (network loss at a seeded request); more is logged offline; the next sync must catch up.
  async INT(A, sc, ctx) {
    const n = needSync(A); if (n) return NM(n);
    const uid = 'u-' + sc.id, now = ctx.now, S = baseState(uid, now, sc.seed, { days: 2 }), srv = fakeServer(uid), cloud = cloudOn(A, srv, uid);
    let mark = await push(A, cloud, S, {});
    for (let i = 0; i < 3; i++) S.sessions.push(setOf(now + DAY + i * 120e3, 'squat', 65));
    ctx.clock(now + DAY + 600e3);
    const off = Math.floor(R(sc.seed, 1) * 6), failAt = srv.log.length + off; srv.hooks.fail = req => req.i === failAt; // the off-th request of the sync
    try { mark = await push(A, cloud, S, mark); } catch { /* the app keeps the old mark when a sync throws */ }
    srv.hooks.fail = null;
    const backdate = R(sc.seed, 2) < 0.5; // variant: a set from earlier today is entered offline before the retry
    if (backdate) S.sessions.splice(S.sessions.length - 3, 0, setOf(now + DAY - 3600e3, 'squat', 60));
    ctx.clock(now + 2 * DAY); try { mark = await push(A, cloud, S, mark); } catch {}
    const rows = srv.liveRows('sessions'), keys = rows.map(r => `${r.at}|${r.ex}`);
    return { m: 'yes', v: `fail+${off}${backdate ? '-backdated' : ''}`, c: { ...lostCount(srv, S.sessions), duplicateAchievements: keys.length - new Set(keys).size } };
  },
  // Train, reach the goal, finish by choice; come back after a seeded gap; repeat. Member state vs the truth.
  async GRAD(A, sc, ctx) {
    if (typeof A.US?.memberState !== 'function' || typeof A.MB?.afterGoal !== 'function') return NM('usage.memberState or membership.afterGoal missing');
    const now0 = ctx.now - 200 * DAY, S = lifeState(now0); newGoal(A, S, now0); const rounds = 1 + Math.floor(R(sc.seed, 1) * 3), explicitNew = R(sc.seed, 2) < 0.5;
    let t = now0, c = { wrongInactivity: 0, wrongLifecycle: 0 }, checks = 0;
    const judge = (truth, at) => { checks++; let s; try { s = A.US.memberState(S, { now: at, tz: TZ }).state; } catch { s = 'error'; } tally(c, truth, s); };
    for (let r = 0; r < rounds; r++) {
      t = trainDays(A, S, t, 21, sc.seed + r);
      ctx.clock(t); A.MB.afterGoal(S, 'finish', t); try { A.BR?.goalChoice?.(S, 'finish', t); } catch {}
      const gap = 20 + Math.floor(R(sc.seed, 10 + r) * 50);
      // 28 Dec 2026 (audit, part 2): a finish is a graduation only with goal evidence, and this habit goal needs four full
      // weeks while each round trains three. Builds with that rule ('membership-ended' came with it) are judged by the
      // goal record; older builds by the original truth, unchanged.
      const strict = (A.US.REPORT_STATES || []).includes('membership-ended'), reached = !strict || A.GR.goalStatuses(S, { now: t, tz: TZ })[0]?.state === 'achieved';
      judge(reached ? 'graduated' : 'programme-stopped', t + Math.floor(gap / 2) * DAY);
      t += gap * DAY; ctx.clock(t);
      // "Try something new" opens goal setting (js/barrier.js goalChoice 'new' → go: 'goal'); the person sets a new goal.
      if (explicitNew) { A.MB.afterGoal(S, 'new', t); try { A.BR?.goalChoice?.(S, 'new', t); } catch {} newGoal(A, S, t); }
      t = trainDays(A, S, t, 7, sc.seed + 100 + r);
      // 20 Dec 2026 (QK decision A, pre-launch brief): a graduate who trains again is "reactivated", and one who set a new
      // goal is in "new-goal" activation; both kept apart from a plain return. Applied only to builds that implement the
      // decision (REPORT_STATES has 'reactivated'); older builds are judged by the original truth, unchanged.
      const decA = (A.US.REPORT_STATES || []).includes('reactivated');
      judge(decA ? (explicitNew ? 'new-goal' : 'reactivated') : gap >= 14 ? 'returning' : 'active-coaching', t);
    }
    const { seen, ...cc } = c; return { m: 'yes', v: `${rounds}x-${explicitNew ? 'new-goal' : 'no-choice'}`, c: cc, x: seen };
  },
  // Answer "Was this useful?" with no (reason optional), not now, or never; the answer must persist and be respected.
  async FB(A, sc, ctx) {
    if (typeof A.US?.canAsk !== 'function' || typeof A.US?.answer !== 'function') return NM('usage.canAsk/answer missing');
    const now = ctx.now, S = { profile: { startedAt: now - 30 * DAY }, measure: {} }, ans = pick(sc.seed, 1, ['no', 'no-reason', 'skip', 'never']);
    let lost = 0, over = 0;
    const can = (t) => { try { return A.US.canAsk(S, 'home_wins', { now: t, tz: TZ }).ok; } catch { return false; } };
    if (!can(now)) return NM('the first question was not allowed (settling-in rules)');
    if (ans === 'never') A.US.answer(S, 'home_wins', 'never', { now, tz: TZ });
    else A.US.answer(S, 'home_wins', ans === 'skip' ? 'skip' : 'no', { now, tz: TZ, ...(ans === 'no' ? { reason: 'Too hard' } : {}) });
    if (ans !== 'never' && ans !== 'skip' && !(S.feedback?.answers || []).some(a => a.ans === 'no')) lost++;
    if (ans === 'never' && !S.feedback?.never) lost++;
    const gap = A.US.FEEDBACK_GAP_DAYS ?? 14;
    if (can(now + (gap - 1) * DAY)) over++;
    if (ans === 'never' && can(now + 90 * DAY)) over++;
    return { m: 'yes', v: ans, c: { feedbackLost: lost, feedbackOverAsk: over } };
  },
  // A temporary exit (an approved pause) and a permanent one (stop the programme, or leave the service).
  async EXIT(A, sc, ctx) {
    if (typeof A.US?.memberState !== 'function') return NM('usage.memberState missing');
    const kind = pick(sc.seed, 1, ['pause', 'pause', 'stop', 'leave']);
    if (kind === 'pause' && typeof A.OPP?.setPause !== 'function') return NM('opportunity.setPause missing');
    if (kind === 'stop' && !ctx.glue.stopProgram) return NM('glue-changed: stop programme (update GLUE.stopProgram)');
    if (kind === 'leave' && !ctx.glue.leaveService) return NM('glue-changed: leave service (update GLUE.leaveService)');
    const now0 = ctx.now - 120 * DAY, S = lifeState(now0); S.program = { id: 'strengthFirst' };
    let t = trainDays(A, S, now0, 28, sc.seed); ctx.clock(t);
    const len = 14 + Math.floor(R(sc.seed, 2) * 42), c = { wrongInactivity: 0, wrongLifecycle: 0 };
    const judge = (truth, at) => { let s; try { s = A.US.memberState(S, { now: at, tz: TZ }).state; } catch { s = 'error'; } tally(c, truth, s); };
    if (kind === 'pause') {
      A.OPP.setPause(S, { kind: 'pause', from: dayKey(t), until: dayKey(t + len * DAY), now: t });
      judge('approved-pause', t + Math.floor(len * 0.8) * DAY);
      const back = t + (len + 1) * DAY; ctx.clock(back); const t2 = trainDays(A, S, back, 3, sc.seed + 7);
      judge(len >= 14 ? 'returning' : 'active-coaching', t2);
    } else if (kind === 'stop') { glueRun(ctx, 'stopProgram')(A, S, t); judge('programme-stopped', t + len * DAY); }
    else { glueRun(ctx, 'leaveService')(S, t); judge('service-exit', t + len * DAY); }
    const { seen, ...cc } = c; return { m: 'yes', v: `${kind}${kind === 'pause' ? len : ''}`, c: cc, x: seen };
  },
};

/* ---- MSG / ACK: the coach server holds two unread messages; the phone fetches them (glue mirror of syncNow) ---- */
async function msgProbe(A, sc, ctx, offline) {
  const n = needSync(A) || (!ctx.glue.messages ? 'glue-changed: coach message fetch (update GLUE.messages)' : null)
    || (ctx.glue.messages === 'fu-msgs' && !A.IN ? 'js/coachinbox.js missing' : null); if (n) return NM(n);
  const uid = 'u-' + sc.id, now = ctx.now, srv = fakeServer(uid), cloud = cloudOn(A, srv, uid), S = { ownerUid: uid, cloud: { uid } };
  const mid = 2 * ((sc.seed >>> 0) % 1e9) + 1; // numeric, as the server's bigint ids
  srv.rows('messages').push({ id: mid, client_id: uid, kind: 'note', title: null, body: 'Well done this week', created_at: iso(now - 3600e3), read_at: null },
    { id: mid + 1, client_id: uid, kind: 'note', title: null, body: 'Try the lighter session tomorrow', created_at: iso(now - 1800e3), read_at: null });
  // MSG: the app stops running (seconds after the fetch) before the first presentation, between, or after both; the
  // person does not open the messages. ACK: the phone goes offline before any presentation; the person opens and reads
  // them a day later. A read receipt is false when the server says "read" before the person saw (MSG) or read (ACK) it.
  const closeAt = offline ? 0 : pick(sc.seed, 1, [800, 4000, 20000]);
  const shown = new Set(), timers = [];
  ctx.clock(now);
  const h = await glueRun(ctx, 'messages')(cloud, (m, ms, onShow) => timers.push([m.id, ms, onShow]), { A, S, uid });
  for (const [id, ms, onShow] of timers) if (ms < closeAt) { shown.add(id); onShow?.(); }
  let readAt = null;
  if (offline) { readAt = now + DAY; ctx.clock(readAt); for (const r of srv.rows('messages')) shown.add(r.id); if (h?.read) await h.read(srv.rows('messages').map(r => r.id)); }
  let falseAck = 0, lostReceipt = 0;
  for (const r of srv.rows('messages')) {
    if (r.read_at != null && (!shown.has(r.id) || (readAt != null && r._readRecv < readAt))) falseAck++;
    if (readAt != null && r.read_at == null) lostReceipt++;
  }
  return { m: 'yes', v: offline ? 'offline-read-later' : `closed-after-${closeAt}ms`, c: { falseReadAcks: falseAck, ...(offline ? { lostReadReceipts: lostReceipt } : {}) } };
}

/* ---- Lifecycle helpers (GRAD / EXIT): real sessions written as the phone writes them (evaluator.writeSession) ---- */
function lifeState(t0) { return { profile: { startedAt: t0, weeklyGoal: 3, trainDays: 3 }, plan: { days: [1, 3, 5] }, sessions: [], runs: [], calm: [], food: { log: [], weights: [], steps: {}, incomplete: {} }, measure: { milestones: { first_start: t0, signup: t0, plan_accepted: t0 } }, checkins: [] }; }
/** A training-habit goal set by the person (js/goalrecord.js createGoal, the spec sim2.mjs uses). */
function newGoal(A, S, t) { try { A.GR?.createGoal?.(S, { start: dayKey(t), deadline: dayKey(t + 56 * DAY), tz: TZ, source: 'client', kind: 'habit', habit: 'training', target: 3, weeks: 4, units: 'sessions' }, t); } catch {} }
function trainDays(A, S, t0, days, seed) {
  let t = t0;
  for (let d = 0; d < days; d++) { t = t0 + d * DAY; if (d % 2 === 0) writeSession(S, A, { kind: 'strength', start: t, sets: 3, planSets: 3, status: 'completed', key: h32(seed, d, 0x5E) }); }
  return t + 3600e3;
}
function tally(c, truth, app) {
  const inact = s => /inactive/.test(s);
  if (truth !== app) (c.seen ||= []).length < 3 && c.seen.push(truth + '>' + app);
  if (truth !== app && !(truth === 'active-coaching' && app === 'returning') && !(truth === 'returning' && app === 'active-coaching')) c.wrongLifecycle++;
  if (inact(truth) !== inact(app)) c.wrongInactivity++;
}

/* ---- ACCT: one personal department per phone (storage keys inventoried from js/ on 74e95c67, 19 Dec 2026 [J]) ---- */
export const DEPARTMENTS = [
  { k: 'training sessions', put: (S, t) => { S.sessions = [setOf(t - DAY)]; } },
  { k: 'classes', put: (S, t) => { S.classes = [{ at: t - DAY, class: 'hiit', name: 'HIIT', minutes: 30 }]; } },
  { k: 'rehab programme', put: (S, t) => { S.rehab = { active: { startedAt: t - 9 * DAY, cond: 'lbp', checkins: [{ at: t - DAY, during: 2, after: 2 }] } }; } },
  { k: 'joint history and review request', put: (S, t) => { S.joints = { diary: { [dayKey(t - DAY)]: { date: dayKey(t - DAY), pain: 4 } }, reviews: [{ at: t - DAY, reason: 'knee', sentAt: null }] }; } },
  { k: 'body measurements and scans', put: (S, t) => { S.scans = [{ at: t - DAY, weight: 81.4, waist: 88 }]; } },
  { k: 'nutrition history', put: (S, t) => { S.food = { log: [{ at: t - DAY, name: 'Lunch', kcal: 600 }] }; } },
  { k: 'saved nutrition plan', put: (S, t) => { S.food = { log: [], plan: { kcal: 2100, protein: 140, meals: 3, at: iso(t - DAY) } }; } },
  { k: 'mental wellbeing', put: (S, t) => { S.moodLog = [{ at: t - DAY, mood: 2 }]; } },
  { k: 'mind journal', put: (S, t) => { S.mindLog = [{ at: t - DAY, text: 'hard week' }]; } },
  { k: 'sleep and recovery', put: (S, t) => { S.readiness = [{ at: t - DAY, score: 61, sleep: 5.5 }]; } },
  { k: 'blood biomarkers', put: (S, t) => { S.longevity = { bloods: [{ at: t - DAY, ferritin: 18 }] }; } }, // where js/ keeps them (S.longevity.bloods)
  { k: 'skin records', put: (S, t) => { S.skin = { feel: { [dayKey(t - DAY)]: 3 } }; } },
  { k: 'scalp and hair records', put: (S, t) => { S.beauty = { hair: { profile: { scalp: 'oily', type: 'curly' } } }; } },
  { k: 'family health', put: (S, t) => { S.family = { status: 'some', rows: [{ k: 'diabetes', who: 'mother' }], at: t - DAY, kept: true }; } },
  { k: 'menstrual vault', vault: true, put: () => {} },
  { k: 'device imports', put: (S, t) => { S.health = { data: { nights: { [dayKey(t - DAY)]: { hours: 6.2 } } } }; } },
  { k: 'pending upload', put: (S, t) => { S.food = { log: [], menuSubs: [{ id: 'm1', at: t - DAY, sent: false, place: 'Cafe' }] }; } },
  { k: 'coach communication', put: (S, t) => { S.mindShare = { asked: t - DAY, state: 'pending' }; } },
  { k: 'profile identity', put: (S) => { S.profile = { name: 'Synthetic Person' }; } },
  { k: 'profile identity (no name)', put: (S) => { S.profile = { age: 34, sex: 'female', weight: 70, goal: 'lose' }; } },
];

/* ---- calendar helpers (independent of the app) ---- */
const localDay = (t, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
const addDay = (k, n) => new Date(Date.parse(k + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const mondayOf = k => { const d = new Date(k + 'T00:00:00Z'); return addDay(k, -((d.getUTCDay() + 6) % 7)); };
/** What a phone in `zone` writes as the workout stamp (js/worklog.js workoutStamp computed in the phone's own zone). Adapter: Node runs in Dubai. */
function phoneStamp(t, zone, seed) {
  const id = (h32(seed, t / 60e3 | 0, 0x1D) >>> 0).toString(16).padStart(8, '0') + '00000000000000000000000';
  const hour = +new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(new Date(t));
  return { workoutId: 'w-' + id.slice(0, 32), opportunityId: 'o-' + id.slice(0, 32), workoutStart: t, workoutDay: localDay(t, zone), workoutSlot: hour < 12 ? 'am' : 'pm', workoutOffset: zone === 'Asia/Karachi' ? -300 : -240, workoutZone: zone };
}

/**
 * Run this person's follow-up scenarios on one build. Async (the sync code is async); called by the worker after
 * simulate(). Returns the compact `fu` block: { v, s: [[scenarioId, family, measured 1/0, variant, counts | why]] }.
 */
export async function runFollowup(row, A, { glue = {}, fuSeed = FU_SEED } = {}) {
  const realNow = Date.now; let clock = T_BASE;
  const out = { v: FU_VERSION, s: [] };
  const scs = scenariosFor(row, { fuSeed });
  RPC_SEEN = new Set();
  try {
    for (const sc of scs) {
      clock = T_BASE + Math.floor(U(sc.seed, 0x51, 0) * 300) * DAY; Date.now = () => clock;
      const ctx = { now: clock, clock: t => { clock = t; }, glue };
      let r; try { r = await PROBES[sc.fam](A, sc, ctx, row); } catch (e) { r = { m: 'no', why: 'probe-error: ' + String(e?.message || e).slice(0, 120) }; }
      out.s.push(r.m === 'yes' ? (r.x != null ? [sc.id, sc.fam, 1, r.v ?? null, r.c, r.x] : [sc.id, sc.fam, 1, r.v ?? null, r.c]) : [sc.id, sc.fam, 0, null, r.why]);
    }
  } finally { Date.now = realNow; if (RPC_SEEN.size) out.rpc404 = [...RPC_SEEN].sort(); RPC_SEEN = null; }
  return out;
}

/* ---------- Separated outcome classes (brief PHASE 10), from the journey record alone (no new draws) ---------- */
// Each class is its own yes/no per person, so one person can be, for example, a graduate who returned. They are read
// from the record sim2.mjs already writes (statuses, the full exit/return history, the goal block). None of them is a
// real-world retention figure: they count what the synthetic model did and what the app recognised.
export const OUTCOME_CLASSES = Object.freeze({
  activation: 'made a first meaningful action (sim truth: firstActionDay set)',
  meaningfulRetention: 'active at the final checkpoint: a meaningful action inside the 28-day window [J] (ledger)',
  appropriateRest: 'took an approved pause (the app was told) at least once',
  maintenance: 'chose to keep a routine after a goal (maintenance mode) at least once',
  explicitCancellation: 'at least one exit the person told the app about, or a membership cancelled through billing',
  silentInactivity: 'at least one exit with no word to the app',
  graduation: 'finished by choice after reaching a goal at least once',
  return: 'came back after an exit or a graduation at least once',
  returnAfterGraduation: 'came back after graduating at least once',
  goalAchievement: 'reached the goal in truth (model trajectory, app-independent)',
  goalRecognition: 'the app recognised the goal as reached',
  goalRecognisedWithoutAchievement: 'recognised by the app with no achievement in truth (a false recognition)',
  goalAchievedNotRecognised: 'reached in truth but never recognised by the app (a missed recognition)',
});
// Attribution of each exit to its cause. The latent reason is the MODEL's hazard. Two hazards are driven by what the
// app did (sim2.mjs: technical-failure from app write/read errors; repeated-irrelevant-advice from wins the app showed
// that the person did not earn), so they are attributed to app behaviour; the others are model assumptions; an
// 'unexplained' or missing reason is unknown. [J] the split is the study's, documented in the area report.
export const APP_LINKED = new Set(['technical-failure', 'repeated-irrelevant-advice']);
export const ASSUMPTION = new Set(['lack-of-time', 'plan-mismatch', 'affordability', 'pain-or-illness', 'travel-or-life-change', 'reminder-fatigue', 'unwanted-competition']);
export const attributeExit = latent => (APP_LINKED.has(latent) ? 'app-defect' : ASSUMPTION.has(latent) ? 'simulation-assumption' : 'unknown');

export function outcomeClasses(o) {
  if (!o || o.harnessError || !o.status) return null;
  const cps = Object.keys(o.status).map(Number).sort((a, b) => a - b), final = o.status[cps.at(-1)];
  const evTypes = new Set((o.ev || []).map(e => e[1])), x = o.hist?.x || [], r = o.hist?.r || [], g = o.hist?.g || [];
  const goal = o.goal || {};
  const c = {
    activation: o.firstActionDay != null,
    meaningfulRetention: /^active-/.test(final),
    appropriateRest: evTypes.has('pause'),
    maintenance: evTypes.has('maintain') || final === 'active-maintenance',
    explicitCancellation: x.some(e => e[1] !== 'silent'),
    silentInactivity: x.some(e => e[1] === 'silent'),
    graduation: g.length > 0,
    return: r.length > 0,
    returnAfterGraduation: r.some(e => e[1] === 'graduated'),
    goalAchievement: goal.achievedDay != null,
    goalRecognition: goal.recognisedDay != null,
  };
  c.goalRecognisedWithoutAchievement = c.goalRecognition && !c.goalAchievement;
  c.goalAchievedNotRecognised = c.goalAchievement && !c.goalRecognition && goal.app?.support === 'supported';
  const attr = { 'simulation-assumption': 0, 'app-defect': 0, unknown: 0 };
  for (const e of x) attr[attributeExit(e[3])]++;
  return { final, classes: c, exitAttribution: attr };
}

/** Sum the follow-up block over records: per family, measured/not-measurable, and each count. */
export function summariseFollowup(recs) {
  const fam = {}, why = {};
  for (const o of recs) for (const r of o?.fu?.rpc404 || []) why['server function not on the probe server (404): ' + r] = (why['server function not on the probe server (404): ' + r] || 0) + 1;
  for (const o of recs) for (const [id, f, m, v, c] of o?.fu?.s || []) {
    const F = (fam[f] ||= { scenarios: 0, measured: 0, notMeasurable: 0, withDefect: 0, counts: {}, variants: {} });
    F.scenarios++;
    if (!m) { F.notMeasurable++; why[f + ': ' + c] = (why[f + ': ' + c] || 0) + 1; continue; }
    F.measured++; F.variants[v] = (F.variants[v] || 0) + 1;
    let bad = 0; for (const [k, n] of Object.entries(c || {})) { F.counts[k] = (F.counts[k] || 0) + n; if (n > 0 && k !== 'falseRefusal') bad += n; }
    if (bad) F.withDefect++;
  }
  const totals = {}; for (const F of Object.values(fam)) for (const [k, n] of Object.entries(F.counts)) totals[k] = (totals[k] || 0) + n;
  return { families: fam, totals, notMeasurableReasons: why };
}
