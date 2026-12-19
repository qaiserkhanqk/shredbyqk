// Phase 3 of the 19 Dec 2026 follow-up brief: physio review requests and rehab sharing, delivered truthfully.
// (1) A review request edited while its earlier wording is uploading must not be marked sent: only the revision the
//     server took is acknowledged, the newer wording stays waiting and is sent again without a duplicate request.
// (2) Rehab sharing follows the latest explicit decision: off then on before a sync is not deleted by stale removal
//     work, on then off stops any further upload, and a change made while the network call is running is honoured.
// The fake server below keeps what it was actually sent, so every check compares the phone with the server.
// Run: node tests/rehab-delivery.test.mjs   (also under TZ=Asia/Dubai and TZ=Asia/Karachi)
import * as JT from '../js/joints.js';
import * as RS from '../js/rehab-share.js';
import { Cloud, pushAll } from '../js/sync.js';

let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };

// New API where it exists; otherwise exactly what app.js did before (so the first run reproduces the old defects).
const decide = RS.decideShare || ((R, p, on) => { const was = !!p.share?.on; RS.setShare(p, on); if (was && !on) (R.unshare ||= []).push(RS.programmeId(p)); });
const status = JT.reviewStatus || (J => ({ state: JT.pendingReview(J) ? 'waiting' : J.reviews.some(r => r.sentAt) ? 'sent' : 'none', text: '' }));

/* ---------- a fake coach server that remembers what it received ---------- */
function server() {
  const db = { profiles: {}, rehab: {} }, calls = [];
  let hook = null;
  const reply = (status, body) => ({ ok: status < 400, status, text: async () => (body == null ? '' : JSON.stringify(body)) });
  const fetch = async (url, o) => {
    const u = new URL(url), body = o.body ? JSON.parse(o.body) : null, req = { path: u.pathname + u.search, method: o.method, body, auth: o.headers?.Authorization };
    calls.push(req);
    const h = hook ? await hook(req) : null; // the user acts while this request is on the network
    if (h === 'fail') return reply(503, { message: 'Service unavailable' });
    if (!u.pathname.startsWith('/rest/v1/')) return reply(404);
    const who = req.auth === 'Bearer A' ? 'u1' : req.auth === 'Bearer B' ? 'u2' : null;
    if (u.pathname === '/rest/v1/profiles' && o.method === 'PATCH' && who) Object.assign(db.profiles[who] ||= {}, body);
    if (u.pathname === '/rest/v1/rehab_records' && o.method === 'POST' && who) for (const r of body) if (r.client_id === who) db.rehab[`${who}/${r.programme_id}`] = r;
    if (u.pathname === '/rest/v1/rehab_records' && o.method === 'DELETE' && who) {
      const pid = decodeURIComponent(u.searchParams.get('programme_id').replace(/^eq\./, '')), cid = u.searchParams.get('client_id').replace(/^eq\./, '');
      if (cid === who) delete db.rehab[`${who}/${pid}`];
    }
    return reply(o.method === 'GET' ? 200 : 201, o.method === 'GET' ? [] : null);
  };
  const sess = (tok, id) => ({ access_token: tok, refresh_token: 'R', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id } });
  const cloud = new Cloud({ url: 'https://x.supabase.co', anonKey: 'anon', fetch, session: sess('A', 'u1') });
  return { db, calls, cloud, setHook: f => { hook = f; }, switchTo: () => cloud.setSession(sess('B', 'u2')) };
}
const isReview = r => r.method === 'PATCH' && r.path.startsWith('/rest/v1/profiles') && r.body && 'review_request' in r.body;
const isUpsert = r => r.method === 'POST' && r.path.startsWith('/rest/v1/rehab_records');
const isDelete = r => r.method === 'DELETE' && r.path.startsWith('/rest/v1/rehab_records');
const state = (extra = {}) => ({ profile: {}, sessions: [], checkins: [], ownerUid: 'u1', ...extra });
const plan = () => ({ cond: 'acl', phase: 0, injured: 'L', startedAt: 1765000000000, phaseStartedAt: 1765000000000, checkins: [], tests: [], psfs: [], notes: [] });
const latest = J => [...J.reviews].sort((a, b) => b.at - a.at)[0];

/* ================================ 1. review requests ================================ */
// R1 slow request followed by an edited reason (the reported defect)
{
  const { db, cloud, setHook } = server(), S = state({ joints: JT.ensure({}) }), J = S.joints;
  JT.requestReview(J, 'Knee swelling', 1000);
  let edited = false;
  setHook(req => { if (isReview(req) && !edited) { edited = true; JT.requestReview(J, 'Knee swelling, worse on stairs', 2000); } });
  await pushAll(cloud, S, {});
  const sent = db.profiles.u1?.review_request, mine = latest(J);
  check('R1 never marked sent unless the server has the wording on this phone',
    JT.pendingReview(J) || sent?.reason === mine.reason, `local "${mine.reason}" sentAt=${mine.sentAt}, server "${sent?.reason}"`);
  check('R1 the edited wording is kept on the phone', mine.reason === 'Knee swelling, worse on stairs');
  check('R1 still one request (edit, not a second request)', J.reviews.length === 1);
}
// R1b the resend of the newer wording fails: only the first revision is acknowledged, the newer one stays waiting
{
  const { db, cloud, setHook } = server(), S = state({ joints: JT.ensure({}) }), J = S.joints;
  JT.requestReview(J, 'Knee swelling', 1000);
  let n = 0;
  setHook(req => { if (!isReview(req)) return; n++; if (n === 1) JT.requestReview(J, 'Knee swelling, worse on stairs', 2000); else return 'fail'; });
  await pushAll(cloud, S, {});
  check('R1b the server has the first wording only', db.profiles.u1?.review_request?.reason === 'Knee swelling');
  check('R1b the newer wording is still waiting to send', !!JT.pendingReview(J) && JT.pendingReview(J).reason === 'Knee swelling, worse on stairs');
  check('R1b status says waiting, not sent', status(J).state === 'waiting', JSON.stringify(status(J)));
  setHook(null); await pushAll(cloud, S, {});
  check('R1b the next sync delivers the newer wording', !JT.pendingReview(J) && db.profiles.u1.review_request.reason === 'Knee swelling, worse on stairs');
  check('R1b the retry is the same request, not a duplicate', J.reviews.length === 1 && (!J.reviews[0].id || db.profiles.u1.review_request.id === J.reviews[0].id));
}
// R2 repeated submit
{
  const { db, calls, cloud } = server(), S = state({ joints: JT.ensure({}) }), J = S.joints;
  JT.requestReview(J, 'Hip stiff', 1000); JT.requestReview(J, 'Hip stiff', 1500); JT.requestReview(J, '  Hip stiff ', 1600);
  check('R2 repeated submit of the same words keeps one request', J.reviews.length === 1);
  await pushAll(cloud, S, {}); await pushAll(cloud, S, {});
  check('R2 sent once, and a second sync sends nothing new', calls.filter(isReview).length === 1 && db.profiles.u1.review_request.reason === 'Hip stiff', `${calls.filter(isReview).length} review uploads`);
}
// R3 failure during delivery
{
  const { db, cloud, setHook } = server(), S = state({ joints: JT.ensure({}) }), J = S.joints;
  JT.requestReview(J, 'Shoulder clicking', 1000);
  setHook(req => (isReview(req) ? 'fail' : null));
  await pushAll(cloud, S, {});
  check('R3 a failed delivery stays waiting', !!JT.pendingReview(J) && !latest(J).sentAt && !db.profiles.u1?.review_request);
  check('R3 status says waiting', status(J).state === 'waiting');
}
// R4 offline restart: the waiting request survives a reload, and an older saved request reads correctly
{
  const { db, cloud } = server(), J0 = JT.ensure({});
  JT.requestReview(J0, 'Back pain after deadlifts', 1000);
  const S = state({ joints: JSON.parse(JSON.stringify(J0)) }); // app closed and reopened
  check('R4 still waiting after a restart', !!JT.pendingReview(S.joints));
  await pushAll(cloud, S, {});
  check('R4 sent after the restart', !JT.pendingReview(S.joints) && db.profiles.u1.review_request.reason === 'Back pain after deadlifts');
  const old = JT.ensure({ reviews: [{ at: 500, reason: 'old', sentAt: 600 }, { at: 700, reason: 'old2', sentAt: null }] });
  check('R4 a request saved by an older version keeps its sent date', old.reviews[0].sentAt === 600 && JT.pendingReview(old) === old.reviews[1]);
}
// R5 account change during transmission
{
  const { cloud, setHook, switchTo } = server(), S = state({ joints: JT.ensure({}) }), J = S.joints;
  JT.requestReview(J, 'Ankle sore', 1000);
  setHook(req => { if (isReview(req)) switchTo(); });
  await pushAll(cloud, S, {});
  check('R5 a reply that arrives after the account changed is not counted as sent', !!JT.pendingReview(J) && !latest(J).sentAt);
}
// R6 the server's acknowledgement of an obsolete revision
if (JT.ackReview) {
  const J = JT.ensure({});
  const r = JT.requestReview(J, 'one', 1000); const t1 = JT.reviewToSend(J);
  JT.requestReview(J, 'two', 2000); const t2 = JT.reviewToSend(J);
  check('R6 a request keeps its identity when edited', t1.id === t2.id && r.id === t1.id && t2.rev === t1.rev + 1);
  JT.ackReview(J, t1, 3000);
  check('R6 acknowledging the old revision leaves the new one waiting', !!JT.pendingReview(J) && !r.sentAt);
  JT.ackReview(J, t2, 4000); JT.ackReview(J, t1, 5000);
  check('R6 a late acknowledgement of an older revision does not undo a newer one', !JT.pendingReview(J) && r.sentAt === 4000 && r.ackRev === t2.rev);
  check('R6 an acknowledgement for another request changes nothing', (JT.ackReview(J, { id: 'nope', rev: 9 }, 6000), r.sentAt === 4000));
} else check('R6 revision-aware acknowledgement exists', false, 'js/joints.js has no ackReview');
// R7 wording: truthful, and never claims the physio has seen it
{
  const J = JT.ensure({}); JT.requestReview(J, 'x', 1000);
  const w = status(J);
  check('R7 waiting wording', w.state === 'waiting' && /waiting to send/i.test(w.text), w.text);
  if (JT.ackReview) JT.ackReview(J, JT.reviewToSend(J), 2000);
  const s = status(J);
  check('R7 sent wording', s.state === 'sent' && /sent to your physio/i.test(s.text), s.text);
  check('R7 never says seen or read', !/\b(seen|read it|has read|viewed)\b/i.test(w.text + s.text) || /not mean.*(seen|read)/i.test(s.text), s.text);
}

/* ================================ 2. rehab sharing consent ================================ */
// S1 off then on before a sync: the new consent wins, the record is not deleted by stale removal work
{
  const { db, cloud } = server(), S = state({ rehab: { active: plan(), unshare: [] } }), p = S.rehab.active, R = S.rehab;
  decide(R, p, true); await pushAll(cloud, S, {});
  check('S1 shared after the first sync', !!db.rehab['u1/1765000000000']);
  decide(R, p, false); decide(R, p, true); await pushAll(cloud, S, {});
  check('S1 off then on before sync: the record is still on the server', !!db.rehab['u1/1765000000000']);
  check('S1 no removal work left over', (R.unshare || []).length === 0);
}
// S2 on then off before any sync: nothing is uploaded
{
  const { db, calls, cloud } = server(), S = state({ rehab: { active: plan(), unshare: [] } }), p = S.rehab.active, R = S.rehab;
  decide(R, p, true); decide(R, p, false); await pushAll(cloud, S, {});
  check('S2 withdrawal before transmission: nothing uploaded', !calls.some(isUpsert) && !db.rehab['u1/1765000000000']);
}
// S3 on then off while the upload is on the network: no further upload, and the copy is removed in the same sync
{
  const { db, calls, cloud, setHook } = server(), S = state({ rehab: { active: plan(), unshare: [] } }), p = S.rehab.active, R = S.rehab;
  decide(R, p, true);
  setHook(req => { if (isUpsert(req)) decide(R, p, false); });
  await pushAll(cloud, S, {});
  setHook(null);
  check('S3 turned off during the upload: the server copy is gone by the end of the sync', !db.rehab['u1/1765000000000']);
  const before = calls.filter(isUpsert).length; await pushAll(cloud, S, {});
  check('S3 and later syncs upload nothing more', calls.filter(isUpsert).length === before && !db.rehab['u1/1765000000000']);
}
// S4 off then on while the deletion is on the network: the latest decision (on) wins
{
  const { db, cloud, setHook } = server(), S = state({ rehab: { active: plan(), unshare: [] } }), p = S.rehab.active, R = S.rehab;
  decide(R, p, true); await pushAll(cloud, S, {});
  decide(R, p, false);
  setHook(req => { if (isDelete(req)) decide(R, p, true); });
  await pushAll(cloud, S, {});
  check('S4 turned back on during the deletion: shared again by the end of the sync', !!db.rehab['u1/1765000000000']);
}
// S5 repeated consent changes
{
  const { db, cloud } = server(), S = state({ rehab: { active: plan(), unshare: [] } }), p = S.rehab.active, R = S.rehab;
  decide(R, p, true); await pushAll(cloud, S, {});
  for (let i = 0; i < 3; i++) { decide(R, p, false); decide(R, p, true); }
  decide(R, p, false);
  check('S5 one removal per programme is queued, not one per tap', (R.unshare || []).length === 1, JSON.stringify(R.unshare));
  await pushAll(cloud, S, {});
  check('S5 ending off: no copy on the server', !db.rehab['u1/1765000000000']);
  decide(R, p, true); decide(R, p, false); decide(R, p, true); await pushAll(cloud, S, {});
  check('S5 ending on: shared', !!db.rehab['u1/1765000000000'] && (R.unshare || []).length === 0);
}
// S6 account change during transmission: nothing is applied or sent for the new account
{
  const { db, calls, cloud, setHook, switchTo } = server(), S = state({ rehab: { active: plan(), unshare: [] } }), p = S.rehab.active, R = S.rehab;
  decide(R, p, true); await pushAll(cloud, S, {});
  decide(R, p, false);
  setHook(req => { if (isDelete(req)) { switchTo(); return 'fail'; } });
  const n0 = calls.length; await pushAll(cloud, S, {});
  const after = calls.slice(n0).filter(c => c.auth === 'Bearer B' && (isUpsert(c) || isDelete(c)));
  check('S6 no rehab work is sent under the new account', after.length === 0, JSON.stringify(after.map(c => c.method + ' ' + c.path)));
  check('S6 the removal is kept for the right account', (R.unshare || []).length === 1);
  check('S6 nothing of u1 is written for u2', !Object.keys(db.rehab).some(k => k.startsWith('u2/')));
}
// S7 confirmed withdrawal leaves nothing behind, and the phone knows it was confirmed
{
  const { db, cloud } = server(), S = state({ rehab: { active: plan(), unshare: [] } }), p = S.rehab.active, R = S.rehab;
  decide(R, p, true); await pushAll(cloud, S, {});
  decide(R, p, false); await pushAll(cloud, S, {});
  check('S7 no shared copy remains after a confirmed withdrawal', Object.keys(db.rehab).length === 0 && (R.unshare || []).length === 0);
  if (RS.shareStatus) check('S7 the phone shows the withdrawal as confirmed', RS.shareStatus(p, R).state === 'removed', JSON.stringify(RS.shareStatus(p, R)));
  else check('S7 share status exists', false, 'js/rehab-share.js has no shareStatus');
}
// S8 a failed deletion is retried at the next sync
{
  const { db, cloud, setHook } = server(), S = state({ rehab: { active: plan(), unshare: [] } }), p = S.rehab.active, R = S.rehab;
  decide(R, p, true); await pushAll(cloud, S, {});
  decide(R, p, false); setHook(req => (isDelete(req) ? 'fail' : null)); await pushAll(cloud, S, {});
  check('S8 a failed deletion stays queued', (R.unshare || []).length === 1 && !!db.rehab['u1/1765000000000']);
  if (RS.shareStatus) check('S8 status says removal is waiting', RS.shareStatus(p, R).state === 'removing');
  setHook(null); await pushAll(cloud, S, {});
  check('S8 retried and removed', !db.rehab['u1/1765000000000'] && (R.unshare || []).length === 0);
}
// S9 the server's acknowledgement of an obsolete decision is not taken as the current one
if (RS.decideShare) {
  const { cloud, setHook } = server(), S = state({ rehab: { active: plan(), unshare: [] } }), p = S.rehab.active, R = S.rehab;
  decide(R, p, true);
  let once = false;
  setHook(req => { if (isUpsert(req) && !once) { once = true; decide(R, p, false); return 'fail'; } if (isDelete(req)) return 'fail'; });
  await pushAll(cloud, S, {});
  check('S9 an upload made under an older decision is not recorded as the current state', !(p.share.ack?.on && p.share.ack.rev === p.share.rev));
  check('S9 status: stopping, waiting to remove', RS.shareStatus(p, R).state === 'removing', JSON.stringify(RS.shareStatus(p, R)));
}
// S10 a removal queued by an older version (a bare programme id) still runs
{
  const { db, cloud } = server(), S = state({ rehab: { active: plan(), unshare: [] } }), p = S.rehab.active, R = S.rehab;
  decide(R, p, true); await pushAll(cloud, S, {});
  RS.setShare(p, false); R.unshare = ['1765000000000']; await pushAll(cloud, S, {});
  check('S10 a legacy queued removal still deletes', !db.rehab['u1/1765000000000'] && R.unshare.length === 0);
}

console.log(`${n - fails}/${n} passed`);
console.log(fails ? `${fails} FAILED` : 'rehab-delivery: all pass'); if (fails) process.exit(1);
