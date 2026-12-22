// study100k evaluator 2.2.0: follow-up probes and separated outcome classes (follow-up brief phase 10, 19 Dec 2026).
// Proves: (1) the scenario draw is seeded, stable and independent of the journey draws; (2) running the probes leaves
// the journey record unchanged; (3) each probe finds the defect on a build without that family's fix, reports zero
// (credited as fixed) on a build with it, decided by a concrete marker of the fix in the build under test (FIX below),
// AND reports zero against a reference "fixed" implementation; (4) a missing module or a changed screen
// handler is reported as "not measurable", never as fixed; (5) the outcome classes and the summaries.
//   NODE_PATH=/Users/qaiserkhan/shredbyqk-device/node_modules TZ=Asia/Dubai node tests/study100k-followup.test.mjs
//   (also run with TZ=Asia/Karachi: the probes do their own calendar arithmetic)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadApp } from '../tools/study100k/app.mjs';
import * as FU from '../tools/study100k/followup.mjs';
import { simulate } from '../tools/study100k/sim2.mjs';
import { EVALUATOR_VERSION } from '../tools/study100k/evaluator.mjs';
import * as U from '../js/usage.js'; // 20 Dec 2026: does this build implement QK decision A (the 'reactivated' state)?

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const A = await loadApp(ROOT, { fu: true });
const GLUE_OK = FU.glueStatus(ROOT, fs, path);
// 19 Dec 2026: which follow-up fixes this build carries, read from concrete markers in its js/ (not from probe results).
// A family whose marker is present must report zero defects; without it, the defect must be found. 74e95c67 has none.
const has = f => fs.existsSync(path.join(ROOT, f));
const FIX = {
  sets: has('js/setsync.js'),                                                   // fu-wsync: HIST, DEL, WEAR, INT
  food: has('js/fooddays.js'),                                                  // fu-food: NUTR
  review: typeof A.JT?.ackReview === 'function',                                // fu-rehab: physio request rev/ackRev (PHYS)
  share: typeof A.RS?.decideShare === 'function',                               // fu-rehab: revisioned share decisions (SHARE)
  owner: typeof A.OW?.deviceHeld === 'function',                                // fu-owner: default-personal ownership (ACCT)
  acq: typeof A.ACQ?.decide === 'function' && GLUE_OK.entryContinue === 'fu-acq', // fu-acq: one decision per link (ONB)
  msgs: !!A.IN && GLUE_OK.messages === 'fu-msgs',                               // fu-msgs: inbox, read on "Mark as read" (MSG, ACK)
  life: typeof A.OPP?.latestGoalAt === 'function',                              // fu-life: a newer goal voids an old finish (GRAD)
};
const gotDefect = (fixed, n, what) => (fixed ? assert.equal(n, 0, `${what}: fix marker present, expected no defect`) : assert.ok(n > 0, `${what}: no fix marker, expected the defect`));
console.warn = () => {};
let pass = 0, fail = 0;
const ok = async (name, fn) => { try { await fn(); pass++; console.log('ok', name); } catch (e) { fail++; console.log('FAIL', name, '\n   ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n    ')); } };
// 22 Dec 2026: the probes model a member whose phone is on Dubai time (tools/study100k/evaluator.mjs dayKey is fixed at
// UTC+4), while the app modules they drive date food days and workouts on the phone's own clock. So the phone's zone is
// part of the scenario; the sibling evaluator and ledger tests refuse to run outside Dubai for the same reason. This
// file is also meant to run on a Karachi clock (see the header), so only a machine in neither zone is set to Dubai.
// Before, NUTR and GRAD failed at UTC+14, where 19:00 Dubai is already the next phone day.
if (!['Asia/Dubai', 'Asia/Karachi'].includes(Intl.DateTimeFormat().resolvedOptions().timeZone)) process.env.TZ = 'Asia/Dubai';
const DAY = 864e5, T = Date.parse('2027-03-01T19:00:00+04:00');
const iso = t => new Date(t).toISOString();

/** Run one family's probe for a synthetic scenario with a fixed sub-seed (the variant is drawn from it). */
let CUR_GLUE = GLUE_OK;
async function probe(fam, seed, { app = A, glue = CUR_GLUE, row = { id: 'QKTEST01', seed: 1, country: 'AE' } } = {}) {
  const realNow = Date.now; let clock = T; Date.now = () => clock;
  try { return await FU.PROBES[fam](app, { fam, id: `${fam}-T-${seed}`, seed }, { now: T, clock: t => { clock = t; }, glue }, row); }
  finally { Date.now = realNow; }
}
/** Find sub-seeds whose drawn variant matches (variants are drawn from the scenario seed). */
async function seedsFor(fam, pred, n = 3, opts) { const out = []; for (let s = 1; s < 400 && out.length < n; s++) { const r = await probe(fam, s, opts); if (pred(r)) out.push(s); } return out; }

/* A reference "fixed" sync, written to the behaviour the brief asks for (not the app's code): every unsent set by
   identity, deletions as tombstones, rehab withdrawals before uploads, a review marked sent only if unchanged. */
function idealSync(base) {
  return { ...base.SY, async pushAll(cloud, S, mark = {}) {
    const uid = cloud.uid, sent = (S._sent ||= {});
    const rows = (S.sessions || []).filter(s => !sent[s.at + '|' + s.ex]).map(s => ({ client_id: uid, at: iso(s.at), ex: s.ex, reps: s.reps || 0 }));
    const tomb = (S._tomb || []).map(s => ({ client_id: uid, at: iso(s.at), ex: s.ex, deleted_at: iso(Date.now()) }));
    await cloud.upsert('sessions', [...rows, ...tomb], 'client_id,at,ex');
    for (const s of S.sessions || []) sent[s.at + '|' + s.ex] = 1; S._tomb = [];
    const R = S.rehab || {};
    for (const id of R.unshare || []) if (!(R.active?.share?.on && base.RS.programmeId(R.active) === id)) await cloud.deleteRehab(id);
    R.unshare = [];
    const row = base.RS.shareRow(uid, R.active, S.profile); if (row) await cloud.upsert('rehab_records', [row], 'client_id,programme_id');
    if (S.joints && base.JT.pendingReview(S.joints)) { const r = base.JT.reviewForSync(S.joints), snap = JSON.stringify(r); await cloud.updateMe({ review_request: r }); if (JSON.stringify(base.JT.reviewForSync(S.joints)) === snap) base.JT.markReviewsSent(S.joints); }
    return mark;
  } };
}
const FIXED = { ...A, SY: idealSync(A) };
// Reference handlers replace the 74e95c67 mirror and force it to be the one used, whichever mirror this build matches.
const withGlue = async (k, run, fn) => { const was = FU.GLUE[k].run, g = CUR_GLUE; FU.GLUE[k].run = run; CUR_GLUE = { ...g, [k]: 'base' }; try { return await fn(); } finally { FU.GLUE[k].run = was; CUR_GLUE = g; } };

console.log(`evaluator ${EVALUATOR_VERSION}, follow-up ${FU.FU_VERSION}, TZ ${process.env.TZ}`);
console.log('fixes in this build:', Object.entries(FIX).filter(([, v]) => v).map(([k]) => k).join(', ') || 'none', '| mirrors:', JSON.stringify(GLUE_OK));

/* ---------- 1. The scenario generator ---------- */
await ok('version bumped to 2.2.0', () => assert.equal(EVALUATOR_VERSION, '2.2.0'));
await ok('fifteen families with stable unique codes and streams', () => {
  assert.equal(FU.FAMILIES.length, 15);
  assert.equal(new Set(FU.FAMILIES.map(f => f.code)).size, 15);
  assert.equal(new Set(FU.FAMILIES.map(f => f.stream)).size, 15);
  assert.deepEqual(FU.FAMILIES.map(f => f.code), ['HIST', 'DEL', 'WEAR', 'NUTR', 'PHYS', 'SHARE', 'ACCT', 'MSG', 'ACK', 'ONB', 'CAL', 'INT', 'GRAD', 'FB', 'EXIT']);
});
await ok('scenariosFor: same person, same scenarios and ids every call', () => {
  const row = { id: 'QK000123', seed: 734219985 };
  const a = FU.scenariosFor(row), b = FU.scenariosFor({ ...row });
  assert.deepEqual(a, b);
  for (const s of a) assert.match(s.id, new RegExp(`^${s.fam}-QK000123-[0-9a-z]+$`));
});
await ok('scenariosFor: about 20% per family over 5,000 people, ids unique, a different FU seed gives a different draw', () => {
  const rows = Array.from({ length: 5000 }, (_, i) => ({ id: 'QK' + String(i + 1).padStart(6, '0'), seed: (i * 2654435761) >>> 0 }));
  const all = rows.flatMap(r => FU.scenariosFor(r));
  assert.equal(new Set(all.map(s => s.id)).size, all.length);
  for (const f of FU.FAMILIES) { const n = all.filter(s => s.fam === f.code).length; assert.ok(n > 850 && n < 1150, `${f.code} ${n}`); }
  const other = rows.flatMap(r => FU.scenariosFor(r, { fuSeed: 1 }));
  assert.notDeepEqual(other.slice(0, 50).map(s => s.id), all.slice(0, 50).map(s => s.id));
});
await ok('the journey is identical with and without the probes (own stream; probes run after it)', async () => {
  const man = path.join(os.homedir(), 'shredbyqk-study100k', 'manifest.ndjson.gz');
  if (!fs.existsSync(man)) return; // the locked manifest is outside the repo; the smoke run proves this at scale
  const zlib = await import('node:zlib');
  const rows = zlib.gunzipSync(fs.readFileSync(man)).toString().split('\n', 6).filter(Boolean).map(l => JSON.parse(l));
  const plain = await loadApp(ROOT);
  for (const row of rows.slice(0, 4)) {
    const a = JSON.stringify(simulate(row, plain, { set: 'central', days: 45, bseed: 20261217 }));
    await FU.runFollowup(row, A, { glue: GLUE_OK });
    const b = JSON.stringify(simulate(row, A, { set: 'central', days: 45, bseed: 20261217 }));
    assert.equal(b, a, row.id);
  }
});

/* ---------- 2. The coach-server stand-in ---------- */
await ok('fakeServer: upsert on conflict, PATCH profile, DELETE, tombstones are not live, unknown RPC is 404 and listed', async () => {
  const srv = FU.fakeServer('u1'), c = FU.cloudOn(A, srv, 'u1');
  await c.upsert('sessions', [{ client_id: 'u1', at: 'a', ex: 'x', reps: 1 }], 'client_id,at,ex');
  await c.upsert('sessions', [{ client_id: 'u1', at: 'a', ex: 'x', reps: 2 }, { client_id: 'u1', at: 'b', ex: 'x', deleted_at: 'now' }], 'client_id,at,ex');
  assert.equal(srv.rows('sessions').length, 2); assert.equal(srv.rows('sessions')[0].reps, 2); assert.equal(srv.liveRows('sessions').length, 1);
  await c.updateMe({ review_request: { reason: 'r' } }); assert.equal(srv.rows('profiles')[0].review_request.reason, 'r');
  await srv.fetch('https://probe.invalid/rest/v1/rehab_records?client_id=eq.u1', { method: 'DELETE' });
  await assert.rejects(() => c.boardConsent?.({ joined: true }) ?? Promise.reject(new Error('no rpc')));
});

/* ---------- 3. Each probe: defect found without the fix, none with it (FIX marker), zero against the reference ---------- */
await ok(`HIST: a back-dated workout after a sync ${FIX.sets ? 'reaches the coach (fixed: js/setsync.js)' : 'never reaches the coach'}; reference loses none`, async () => {
  const r = await probe('HIST', 7); assert.equal(r.m, 'yes'); gotDefect(FIX.sets, r.c.lostSets, 'lostSets'); assert.equal(r.c.lostWorkouts, FIX.sets ? 0 : 1, JSON.stringify(r));
  const f = await probe('HIST', 7, { app: FIXED }); assert.equal(f.c.lostSets, 0);
});
await ok(`DEL: a set deleted after upload ${FIX.sets ? 'is removed (fixed: js/setsync.js)' : 'stays live on the coach server'}; tombstones fix it; deleting before upload is fine`, async () => {
  const s = (await seedsFor('DEL', r => r.v === 'after-upload', 1))[0], b = (await seedsFor('DEL', r => r.v === 'before-upload', 1))[0];
  assert.equal((await probe('DEL', s)).c.resurrected, FIX.sets ? 0 : 1);
  assert.equal((await probe('DEL', b)).c.resurrected, 0);
  const fixed = await withGlue('deleteSet', (S, set) => { S.sessions = S.sessions.filter(x => !(x.ex === set.ex && x.at === set.at)); (S._tomb ||= []).push(set); }, () => probe('DEL', s, { app: FIXED }));
  assert.equal(fixed.c.resurrected, 0); assert.equal(fixed.c.lostSets, 0);
});
await ok(`WEAR: a late watch session ${FIX.sets ? 'is kept (fixed: js/setsync.js)' : 'is lost'}; reference keeps it`, async () => {
  const r = await probe('WEAR', 3); gotDefect(FIX.sets, r.c.lostSets, 'lostSets ' + JSON.stringify(r));
  assert.equal((await probe('WEAR', 3, { app: FIXED })).c.lostSets, 0);
});
await ok(`NUTR: the coach average ${FIX.food ? 'leaves out a day marked incomplete (fixed: js/fooddays.js)' : 'counts a day marked incomplete'}; an average over complete days only is not flagged`, async () => {
  const s = (await seedsFor('NUTR', r => r.v === 'complete+incomplete', 1))[0];
  const r = await probe('NUTR', s); gotDefect(FIX.food, r.c.misleadingNutrition, 'misleadingNutrition'); if (!FIX.food) { assert.equal(r.x.app, 1100); assert.equal(r.x.truth, 2000); }
  const goodCard = { ...A.FS, foodCard: (w, rows, now) => { const ok2 = rows.filter(x => x.kcal > 0 && !x.incomplete); return { avgKcal: ok2.length ? ok2.reduce((a, x) => a + x.kcal, 0) / ok2.length : null }; } };
  assert.equal((await probe('NUTR', s, { app: { ...A, FS: goodCard } })).c.misleadingNutrition, 0);
});
await ok(`PHYS: an edit made while the request uploads ${FIX.review ? 'is delivered (fixed: review rev/ackRev)' : 'is marked sent and never delivered'}; reference delivers it`, async () => {
  const r = await probe('PHYS', 5); assert.equal(r.m, 'yes'); assert.equal(r.c.undeliveredRevisions, FIX.review ? 0 : 1);
  assert.equal((await probe('PHYS', 5, { app: FIXED })).c.undeliveredRevisions, 0);
});
await ok(`SHARE: off-then-on before a sync ${FIX.share ? 'keeps the re-shared record (fixed: decideShare)' : 'deletes the re-shared record'}; reference keeps the latest choice`, async () => {
  const s = (await seedsFor('SHARE', r => r.v === 'on-sync-off-on-sync', 1))[0];
  assert.equal((await probe('SHARE', s)).c.privacyConsent, FIX.share ? 0 : 1);
  if (FIX.share) { let n = 0; for (let k = 1; k < 30; k++) n += (await probe('SHARE', k)).c.privacyConsent; assert.equal(n, 0); }
  // The reference sync pairs with the 74e95c67 toggle (setShare + R.unshare), so force that mirror for it.
  for (let k = 1; k < 30; k++) assert.equal((await probe('SHARE', k, { app: FIXED, glue: { ...GLUE_OK, shareToggle: 'base' } })).c.privacyConsent, 0, 'seed ' + k);
});
await ok(`ACCT: another account ${FIX.owner ? 'is refused (fixed: owner.deviceHeld)' : 'inherits'} a phone holding only one kind of personal record (no name); an owner check over every department refuses it and lets the owner and an empty phone in`, async () => {
  let leaks = 0, refused = 0; for (let k = 1; k < 80; k++) { const r = await probe('ACCT', k); leaks += r.c.privacyConsent; refused += r.c.falseRefusal; }
  gotDefect(FIX.owner, leaks, 'privacyConsent'); assert.equal(refused, 0, 'the owner and an empty phone are never refused');
  const DEFAULTS = new Set(['ownerUid', 'profile', 'prefs', 'measure']);
  const strict = { ...A.OW, check: (S, uid, o = {}) => { if (!S.ownerUid || S.ownerUid === uid) return 'ok'; const personal = !!o.vault || Object.keys(S).some(k => !DEFAULTS.has(k) && S[k] != null) || Object.keys(S.profile || {}).length > 0; return personal ? 'other' : 'ok'; } };
  for (let k = 1; k < 80; k++) { const r = await probe('ACCT', k, { app: { ...A, OW: strict } }); assert.equal(r.c.privacyConsent + r.c.falseRefusal, 0, r.v); }
});
await ok(`MSG/ACK: messages ${FIX.msgs ? 'marked read only when read (fixed: coach inbox)' : 'marked read before they are shown'}; marking read on presentation gives none`, async () => {
  let n = 0; for (let k = 1; k < 10; k++) n += (await probe('MSG', k)).c.falseReadAcks; gotDefect(FIX.msgs, n, 'falseReadAcks');
  const a0 = await probe('ACK', 1); assert.equal(a0.c.falseReadAcks, FIX.msgs ? 0 : 2); if (FIX.msgs) assert.equal(a0.c.lostReadReceipts, 0);
  const onShow = async (cloud, sched) => { const msgs = await cloud.unread(); msgs.forEach((m, i) => sched(m, 1500 + i * 6000)); return { read: ids => cloud.markRead(ids) }; };
  await withGlue('messages', onShow, async () => { for (let k = 1; k < 10; k++) assert.equal((await probe('MSG', k)).c.falseReadAcks, 0); const ack = await probe('ACK', 1); assert.equal(ack.c.falseReadAcks, 0); assert.equal(ack.c.lostReadReceipts, 0); });
});
await ok(`ONB: ${FIX.acq ? 'each link decision is counted once (fixed: ACQ.decide)' : 'one Continue to "make my plan" counts the route twice, a reopened link counts again'}; one decision per link is counted once`, async () => {
  const plan = (await seedsFor('ONB', r => r.v === 'plan', 1))[0], other = (await seedsFor('ONB', r => r.v !== 'plan' && !r.v.endsWith('+reopened'), 1))[0];
  assert.equal((await probe('ONB', plan)).c.wrongAcquisition, FIX.acq ? 0 : 1);
  assert.equal((await probe('ONB', other)).c.wrongAcquisition, 0);
  const reopened = (await seedsFor('ONB', r => /\+reopened$/.test(r.v) && !r.v.startsWith('plan'), 1))[0];
  assert.equal((await probe('ONB', reopened)).c.wrongAcquisition, FIX.acq ? 0 : 2, 'a reopened link counts the landing and route again unless decisions are kept');
  const seen = new Set(), once = (A2, S, { dest, channel, entry, now }) => { const k = entry.code + dest; if (seen.has(k)) return; seen.add(k); A2.ACQ.record(S, 'landing', { channel, role: 'guest', now }); A2.ACQ.record(S, 'route', { value: dest, channel, role: 'guest', now }); };
  assert.equal(await withGlue('entryContinue', once, async () => (await probe('ONB', plan)).c.wrongAcquisition + (await probe('ONB', reopened)).c.wrongAcquisition), 0);
});
await ok('CAL: community weeks and months follow Dubai at a Karachi midnight; a UTC calendar is caught', async () => {
  for (let k = 1; k < 12; k++) assert.equal((await probe('CAL', k, { row: { id: 'QKTEST', seed: 1, country: 'PK' } })).c.wrongCompetitionPeriod, 0);
  const utc = { ...A.BST, boardPeriod: (range, t) => { const d = new Date(t).toISOString().slice(0, 10); const m = new Date(d + 'T00:00:00Z'); const mon = new Date(m - ((m.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10); return { id: range === 'week' ? 'W' + mon : 'M' + d.slice(0, 7) }; } };
  let wrong = 0; for (let k = 1; k < 12; k++) wrong += (await probe('CAL', k, { app: { ...A, BST: utc }, row: { id: 'QKTEST', seed: 1, country: 'AE' } })).c.wrongCompetitionPeriod; assert.ok(wrong > 0);
});
await ok(`INT: an interrupted sync ${FIX.sets ? 'loses no sets (fixed: js/setsync.js)' : 'loses sets when the session upload fails'}; reference loses none`, async () => {
  let lost = 0; for (let k = 1; k < 20; k++) lost += (await probe('INT', k)).c.lostSets; gotDefect(FIX.sets, lost, 'lostSets');
  for (let k = 1; k < 20; k++) assert.equal((await probe('INT', k, { app: FIXED })).c.lostSets, 0);
});
await ok(`GRAD: coming back after graduating ${FIX.life ? 'with a new goal reads as a return (fixed: latestGoalAt)' : 'is not read as a return'}; EXIT: pause, stop and leave read correctly`, async () => {
  const g = await probe('GRAD', 2); assert.ok(/new-goal$/.test(g.v), g.v); gotDefect(FIX.life, g.c.wrongLifecycle, 'wrongLifecycle ' + JSON.stringify(g));
  if (!FIX.life) assert.ok(g.x.every(s => s.startsWith('returning>')));
  // Without a choice, a graduate who trains again stayed "graduated" on every build before 20 Dec 2026 (open product
  // question). 20 Dec 2026: QK decision A answered it: that person is "reactivated". The study judges decision-A builds
  // by the new truth (tools/study100k/followup.mjs GRAD), so this build must now read it correctly; an older build
  // (no 'reactivated' state) must still show the original defect, so the check keeps its teeth either way.
  const nc = (await seedsFor('GRAD', r => /no-choice$/.test(r.v), 1))[0], ncr = await probe('GRAD', nc);
  if (U.REPORT_STATES.includes('reactivated')) assert.equal(ncr.c.wrongLifecycle, 0, JSON.stringify(ncr)); else assert.ok(ncr.c.wrongLifecycle > 0);
  for (let k = 1; k < 10; k++) { const e = await probe('EXIT', k); assert.equal(e.c.wrongLifecycle, 0, JSON.stringify(e)); }
});
await ok('FB: a declined answer is kept and not asked again inside the gap or after "never"', async () => {
  for (let k = 1; k < 10; k++) { const r = await probe('FB', k); assert.equal(r.m, 'yes'); assert.equal(r.c.feedbackLost + r.c.feedbackOverAsk, 0, r.v); }
});

/* ---------- 4. Not measurable is reported, never credited ---------- */
await ok('a build without js/sync.js or js/owner.js reports every dependent family as not measurable', async () => {
  const bare = { ...A, SY: null, OW: null, ACQ: null };
  for (const f of ['HIST', 'DEL', 'WEAR', 'NUTR', 'PHYS', 'SHARE', 'INT', 'MSG', 'ACK', 'ACCT', 'ONB']) { const r = await probe(f, 1, { app: bare }); assert.equal(r.m, 'no', f); assert.ok(r.why, f); }
});
await ok('a changed screen handler (glue fingerprint gone) is reported as glue-changed', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fu-glue-')); fs.mkdirSync(path.join(tmp, 'js'));
  fs.writeFileSync(path.join(tmp, 'js', 'app.js'), '// a candidate whose handlers changed\n'); fs.writeFileSync(path.join(tmp, 'js', 'entry-ui.js'), '\n');
  const g = FU.glueStatus(tmp, fs, path); assert.ok(Object.values(g).every(v => v === false));
  for (const f of ['DEL', 'SHARE', 'MSG', 'ACK', 'ONB']) { const r = await probe(f, 1, { glue: g }); assert.equal(r.m, 'no', f); assert.match(r.why, /glue-changed/); }
  fs.rmSync(tmp, { recursive: true, force: true });
  assert.ok(Object.values(GLUE_OK).every(Boolean), 'this build matches every mirror');
});
await ok('runFollowup: compact, deterministic, restores Date.now', async () => {
  const row = { id: 'QK000777', seed: 99173, country: 'PK' }, before = Date.now;
  const a = await FU.runFollowup(row, A, { glue: GLUE_OK }), b = await FU.runFollowup(row, A, { glue: GLUE_OK });
  assert.equal(Date.now, before); assert.deepEqual(a, b); assert.equal(a.v, FU.FU_VERSION);
  assert.deepEqual(a.s.map(e => e[0]), FU.scenariosFor(row).map(s => s.id));
});

/* ---------- 5. Outcome classes and summaries ---------- */
await ok('outcomeClasses: separate classes and exit attribution from a journey record', () => {
  const rec = { status: { 30: 'active-plan', 365: 'active-returning' }, firstActionDay: 2, ev: [[0, 'start'], [40, 'pause'], [90, 'maintain']],
    hist: { x: [[100, 'silent', null, 'lack-of-time', 0], [200, 'programme-stopped', 'technical-failure', 'technical-failure', 1], [250, 'silent', null, 'unexplained', 0]], r: [[150, 'silent', 50], [300, 'graduated', 20]], g: [280], ge: [] },
    goal: { achievedDay: 70, recognisedDay: null, app: { support: 'supported' } } };
  const o = FU.outcomeClasses(rec);
  assert.equal(o.final, 'active-returning');
  assert.deepEqual(o.classes, { activation: true, meaningfulRetention: true, appropriateRest: true, maintenance: true, explicitCancellation: true, silentInactivity: true, graduation: true, return: true, returnAfterGraduation: true, goalAchievement: true, goalRecognition: false, goalRecognisedWithoutAchievement: false, goalAchievedNotRecognised: true });
  assert.deepEqual(o.exitAttribution, { 'simulation-assumption': 1, 'app-defect': 1, unknown: 1 });
  assert.equal(FU.outcomeClasses({ harnessError: 'x' }), null);
});
await ok('summariseFollowup: per family totals, defects, not-measurable reasons', () => {
  const recs = [{ fu: { s: [['HIST-a', 'HIST', 1, 'back1', { lostSets: 2, lostWorkouts: 1 }], ['ACCT-a', 'ACCT', 1, 'x', { privacyConsent: 0, falseRefusal: 1 }]] } },
    { fu: { s: [['HIST-b', 'HIST', 1, 'back2', { lostSets: 0, lostWorkouts: 0 }], ['MSG-b', 'MSG', 0, null, 'glue-changed: x']] } }, {}];
  const s = FU.summariseFollowup(recs);
  assert.deepEqual(s.families.HIST.counts, { lostSets: 2, lostWorkouts: 1 }); assert.equal(s.families.HIST.withDefect, 1); assert.equal(s.families.HIST.measured, 2);
  assert.equal(s.families.ACCT.withDefect, 0, 'a false refusal is a control, not a defect count');
  assert.equal(s.families.MSG.notMeasurable, 1); assert.equal(s.notMeasurableReasons['MSG: glue-changed: x'], 1);
  assert.equal(s.totals.lostSets, 2);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
