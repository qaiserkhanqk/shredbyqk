// Workout set synchronisation: creates, back-dated sets, edits, undo/delete, retries, restarts, two devices, closed
// competition months and coach nudges (QK follow-up brief 19 Dec 2026, Phase 2, acceptance tests 1-12).
// A fake coach server with the sessions table and, in "new" mode, the sync_sets RPC from
// supabase/migrations/20261219_session_sync.sql (its rules are ported here; tests/setsync.pglite.mjs runs the real SQL).
// "old" mode is a server without the migration (no RPC): the app must fall back and still deliver undo and edits.
// Synthetic data only. Run in both zones: TZ=Asia/Dubai and TZ=Asia/Karachi.
import { Cloud, pushAll } from '../js/sync.js';
import { clientCard, needsYou } from '../js/dash.js';
import { op, replay, setsOf } from '../js/workoutsync.js';
import { buildSets, insertSorted } from '../js/pastlog.js';

let pass = 0, fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (ok) pass++; else fail++; };
const D = 864e5, H = 36e5;
const realNow = Date.now;

// ---------- fake server ----------
function fakeServer(mode = 'new') {
  const rows = new Map(), conflicts = [], calls = [];
  let failNext = null; // 'before' (nothing reaches the server) | 'after' (applied, reply lost) | 'http500'
  const K = (c, at, ex) => `${c}|${Date.parse(at)}|${ex}`;
  const CONTENT = ['name', 'reps', 'good', 'kg', 'secs', 'target', 'guided', 'faults', 'vl'];
  const reply = (status, body) => ({ ok: status < 400, status, text: async () => (body == null ? '' : JSON.stringify(body)) });
  const contentOf = r => Object.fromEntries(CONTENT.map(k => [k, r[k] ?? null]));
  // Port of public.sync_sets (supabase/migrations/20261219_session_sync.sql).
  function syncSets(uid, list) {
    const out = [];
    for (const r of list) {
      const k = K(uid, r.at, r.ex), o = rows.get(k), del = !!r.deleted, ed = Date.parse(r.edited_at || new Date().toISOString());
      const put = () => rows.set(k, { client_id: uid, at: new Date(Date.parse(r.at)).toISOString(), ex: r.ex, ...(del ? contentOf({}) : contentOf(r)), rev: (o?.rev || 0) + 1, deleted_at: del ? new Date().toISOString() : null, op_id: r.op_id, edited_at: ed, device: r.device });
      const res = status => { const n = rows.get(k); out.push({ at: n.at, ex: n.ex, status, rev: n.rev, row: { ...contentOf(n), deleted: !!n.deleted_at } }); };
      if (!o) { put(); res('applied'); continue; }
      if (r.op_id && o.op_id === r.op_id) { res('applied'); continue; }            // a retry of what we already applied
      if (o.rev === (r.base_rev || 0)) { put(); res('applied'); continue; }        // nothing changed here since the phone last heard
      // Diverged: another device changed it since.
      if (o.deleted_at && !del) { conflicts.push({ k, kept: 'deleted', lost: contentOf(r) }); res('kept_deleted'); continue; }
      if (del && o.deleted_at) { res('applied'); continue; }
      if (del) { conflicts.push({ k, kept: 'deleted', lost: contentOf(o) }); put(); res('applied'); continue; }
      if (ed > (o.edited_at || 0)) { conflicts.push({ k, kept: contentOf(r), lost: contentOf(o) }); put(); res('applied'); continue; }
      conflicts.push({ k, kept: contentOf(o), lost: contentOf(r) }); res('conflict');
    }
    return out;
  }
  const fetch = async (url, o) => {
    const u = new URL(url), body = o.body ? JSON.parse(o.body) : null, uid = 'u1';
    calls.push({ path: u.pathname + u.search, method: o.method, body });
    const f = failNext; failNext = null;
    if (f === 'before') throw new TypeError('Failed to fetch');
    if (f === 'http500') return reply(500, { message: 'server error' });
    let result = reply(204);
    if (u.pathname === '/rest/v1/rpc/sync_sets') {
      if (mode !== 'new') return reply(404, { code: 'PGRST202', message: 'Could not find the function public.sync_sets' });
      result = reply(200, syncSets(uid, body.p_rows));
    } else if (u.pathname === '/rest/v1/sessions' && o.method === 'POST') {
      for (const r of body) { const k = K(r.client_id, r.at, r.ex), old = rows.get(k); rows.set(k, { ...(old || { rev: 0, deleted_at: null }), ...r }); } // merge-duplicates: a tombstone stays a tombstone
      result = reply(201);
    } else if (u.pathname === '/rest/v1/sessions' && o.method === 'DELETE') {
      const or = u.searchParams.get('or') || '';
      for (const m of or.matchAll(/and\(at\.eq\."([^"]+)",ex\.eq\."([^"]+)"\)/g)) rows.delete(K(uid, m[1], m[2]));
    } else if (u.pathname === '/rest/v1/rpc/board_consent' || u.pathname === '/rest/v1/rpc/leaderboard_v2') result = reply(404, { message: 'no' });
    else if (u.pathname === '/rest/v1/scores') { (fetch.scores ||= []).push(...body); result = reply(201); }
    if (f === 'after') throw new TypeError('The network connection was lost.');
    return result;
  };
  return {
    fetch, calls, rows, conflicts,
    fail(x) { failNext = x; },
    live: () => [...rows.values()].filter(r => !r.deleted_at),
    coachRows: () => [...rows.values()], // what an older coach policy returns: tombstones included
    get scores() { return fetch.scores || []; },
  };
}
const cloudFor = srv => new Cloud({ url: 'https://x.supabase.co', anonKey: 'anon', fetch: srv.fetch, session: { access_token: 'A', refresh_token: 'R', expires_at: Math.floor(realNow() / 1000) + 3600, user: { id: 'u1' } } });
const base = () => ({ profile: { name: 'Sara', goal: 'muscle', weeklyGoal: 3 }, plan: { days: [1, 3, 5] }, sessions: [], checkins: [], cloud: { coach: 'QK' } });
const sync = async (c, S) => { S.cloud.mark = await pushAll(c, S, S.cloud.mark || {}); };
const restart = S => JSON.parse(JSON.stringify(S)); // what persist() + load() does to the state
const has = (srv, ex, pred = () => true) => srv.live().some(r => r.ex === ex && pred(r));

for (const mode of ['new', 'old']) {
  const tag = `[${mode} server]`;
  const now = realNow();

  // 1. Log squat, sync, undo, sync again: the coach's record reflects the undo.
  { const srv = fakeServer(mode), c = cloudFor(srv), S = base();
    S.sessions.push({ at: now - 60e3, ex: 'squat', name: 'Squat', reps: 8, kg: 60, manual: true });
    await sync(c, S); const before = has(srv, 'squat');
    S.sessions = S.sessions.filter(s => s.ex !== 'squat'); // the work log's "Undo set"
    await sync(c, S);
    check(`${tag} 1 undo after sync reaches the coach`, before && !has(srv, 'squat'), JSON.stringify(srv.live())); }

  // Derived facts after a synced undo: the open week's points are re-sent, down to 0 (js/scoresync.js).
  { const srv = fakeServer(mode), c = cloudFor(srv), S = base();
    S.sessions.push({ at: now - 60e3, ex: 'squat', name: 'Squat', reps: 8, kg: 60 }); await sync(c, S);
    const up = srv.scores.at(-1)?.score; S.sessions = []; await sync(c, S);
    check(`${tag} after an undo the open week's points are corrected on the server`, up > 0 && srv.scores.at(-1)?.score === 0 && srv.scores.at(-1)?.week === srv.scores.at(-2)?.week, JSON.stringify(srv.scores.map(r => [r.week, r.score]))); }

  // 2. Today's workout synced, then yesterday's entered: both genuine workouts reach the server.
  { const srv = fakeServer(mode), c = cloudFor(srv), S = base();
    S.sessions.push({ at: now - 60e3, ex: 'bench', name: 'Bench', reps: 5, kg: 50, manual: true });
    await sync(c, S);
    const y = new Date(now - D), key = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
    insertSorted(S.sessions, buildSets([{ ex: 'squat', kg: 80, reps: 5 }, { ex: 'squat', kg: 80, reps: 5 }], key, { squat: { name: 'Squat' } }, { sessions: S.sessions, now }));
    await sync(c, S);
    check(`${tag} 2 a back-dated workout logged after today's sync reaches the server`, has(srv, 'bench') && srv.live().filter(r => r.ex === 'squat').length === 2, JSON.stringify(srv.live().map(r => r.ex))); }

  // 3. Edit reps and weight after sync.
  { const srv = fakeServer(mode), c = cloudFor(srv), S = base();
    const s = { at: now - 120e3, ex: 'row', name: 'Row', reps: 8, kg: 40, manual: true }; S.sessions.push(s);
    await sync(c, S); s.reps = 10; s.kg = 42.5; s.editedAt = now; await sync(c, S);
    check(`${tag} 3 an edit to reps and weight after sync is sent`, has(srv, 'row', r => r.reps === 10 && +r.kg === 42.5), JSON.stringify(srv.live())); }

  // 4. Several workouts on the same day stay separate rows.
  { const srv = fakeServer(mode), c = cloudFor(srv), S = base();
    S.sessions.push({ at: now - 5 * H, ex: 'squat', reps: 5, kg: 80, workoutId: 'w-am' }, { at: now - 5 * H + 60e3, ex: 'squat', reps: 5, kg: 80, workoutId: 'w-am' },
      { at: now - H, ex: 'squat', reps: 3, kg: 90, workoutId: 'w-pm' }, { at: now - H, ex: 'bench', reps: 5, kg: 60, workoutId: 'w-pm' });
    await sync(c, S); await sync(c, S);
    check(`${tag} 4 two workouts on one day: every set arrives once`, srv.live().length === 4, String(srv.live().length)); }

  // 5. Late Apple Watch records: sets recorded on the watch earlier, reaching the phone after its last sync.
  { const srv = fakeServer(mode), c = cloudFor(srv), S = base();
    S.sessions.push({ at: now - 60e3, ex: 'curl', reps: 10, kg: 12 }); await sync(c, S);
    const clock = { seq: 0 }, b = { account: 'u1', workoutId: 'w-watch', device: 'watch' };
    const t0 = now - 3 * H, ops = [op(clock, b, { type: 'start', name: 'Watch', unit: 'kg' }), op(clock, b, { type: 'addExercise', exId: 'e1', key: 'squat', name: 'Squat' }),
      op(clock, b, { type: 'logSet', exId: 'e1', setId: 's1', kg: 70, reps: 6 }), op(clock, b, { type: 'logSet', exId: 'e1', setId: 's2', kg: 70, reps: 6 }), op(clock, b, { type: 'finish' })];
    ops.forEach((o, i) => { o.at = t0 + i * 60e3; });
    const w = replay(ops)['w-watch'];
    for (const x of setsOf(w)) S.sessions.push({ at: x.at, ex: 'squat', name: 'Squat', reps: x.reps, kg: x.kg, workoutId: 'w-watch', setId: x.setId, source: 'watch' });
    S.sessions.sort((a, b2) => a.at - b2.at);
    await sync(c, S);
    const ok1 = srv.live().filter(r => r.ex === 'squat').length === 2;
    // The watch deletes one of them later (a deleteSet op): the replayed workout no longer has it.
    const w2 = replay([...ops, op(clock, b, { type: 'deleteSet', setId: 's2' })])['w-watch'];
    const keep = new Set(setsOf(w2).map(x => x.setId)); S.sessions = S.sessions.filter(x => x.workoutId !== 'w-watch' || keep.has(x.setId));
    await sync(c, S);
    check(`${tag} 5 late watch sets arrive, and a watch deletion is delivered`, ok1 && srv.live().filter(r => r.ex === 'squat').length === 1, JSON.stringify(srv.live().map(r => r.ex))); }

  // 6. Disconnect straight after an edit: the edit is kept and sent next time.
  { const srv = fakeServer(mode), c = cloudFor(srv), S = base();
    const s = { at: now - 60e3, ex: 'press', reps: 8, kg: 30 }; S.sessions.push(s); await sync(c, S);
    s.kg = 32.5; s.editedAt = now; srv.fail('before'); let threw = false; try { await sync(c, S); } catch { threw = true; }
    await sync(c, S);
    check(`${tag} 6 an edit made just before losing the connection is sent on reconnect`, threw && has(srv, 'press', r => +r.kg === 32.5), JSON.stringify(srv.live())); }

  // 7. Retry an acknowledged operation (applied on the server, reply lost): applied once, no conflict, no duplicate.
  { const srv = fakeServer(mode), c = cloudFor(srv), S = base();
    const s = { at: now - 60e3, ex: 'dl', reps: 5, kg: 100 }; S.sessions.push(s); await sync(c, S);
    s.reps = 4; s.editedAt = now; srv.fail('after'); try { await sync(c, S); } catch {}
    const rev1 = [...srv.rows.values()][0].rev; await sync(c, S); await sync(c, S);
    const r = [...srv.rows.values()];
    check(`${tag} 7 a retried, already-applied change is applied once`, r.length === 1 && r[0].reps === 4 && r[0].rev === rev1 && srv.conflicts.length === 0, JSON.stringify(r) + JSON.stringify(srv.conflicts)); }

  // 8. Deleted offline before its first upload: never shown to the coach, and its numbers never leave the phone.
  { const srv = fakeServer(mode), c = cloudFor(srv), S = base();
    S.sessions.push({ at: now - 30e3, ex: 'lunge', reps: 12, kg: 16 }); S.sessions = S.sessions.filter(s => s.ex !== 'lunge');
    await sync(c, S);
    const sentNumbers = srv.calls.some(x => JSON.stringify(x.body || '').includes('"lunge"') && JSON.stringify(x.body).includes('"reps":12'));
    check(`${tag} 8 a set deleted before its first upload never reaches the coach`, !has(srv, 'lunge') && !sentNumbers); }

  // 10. A failed upload, then the app is closed and reopened: the sets are still sent.
  { const srv = fakeServer(mode), c = cloudFor(srv); let S = base();
    S.sessions.push({ at: now - 60e3, ex: 'pullup', reps: 6 }); srv.fail('http500'); try { await sync(c, S); } catch {}
    S = restart(S); const c2 = cloudFor(srv);
    S.sessions = S.sessions.filter(s => s.ex !== 'pullup'); S.sessions.push({ at: now - 30e3, ex: 'dip', reps: 8 });
    await sync(c2, S); await sync(c2, S);
    check(`${tag} 10 after a failed sync and a restart the pending changes are delivered`, has(srv, 'dip') && !has(srv, 'pullup'), JSON.stringify(srv.live())); }

  // Classes use the same path: a class removed after sync is removed for the coach.
  { const srv = fakeServer(mode), c = cloudFor(srv), S = base();
    S.classes = [{ at: now - H, class: 'ignite20', name: 'Ignite 20', minutes: 21 }]; await sync(c, S); const was = has(srv, 'class:ignite20');
    S.classes = []; await sync(c, S);
    check(`${tag} a class removed after sync is removed for the coach`, was && !has(srv, 'class:ignite20')); }

  // 12. A deleted workout cannot produce a coaching nudge (a "personal best, send a cheer" line).
  { const srv = fakeServer(mode), c = cloudFor(srv), S = base();
    S.sessions.push({ at: now - 20 * D, ex: 'squat', reps: 5, kg: 80 }, { at: now - 10 * 60e3, ex: 'squat', reps: 5, kg: 140, manual: true }); // 140: a typo
    await sync(c, S); S.sessions = S.sessions.filter(s => s.kg !== 140); await sync(c, S);
    const card = clientCard({ id: 'u1', name: 'Sara', weekly_goal: 3 }, srv.coachRows(), [], [], { now });
    const lines = needsYou([card]);
    check(`${tag} 12 a deleted set gives no personal best and no cheer nudge`, card.prs.length === 0 && !lines.some(l => /personal best/.test(l.why)), JSON.stringify(card.prs)); }
}

// ---- New server only: revisions, conflicts, never resurrecting ----
{ const now = realNow();
  // 9a. Two devices edit the same set; the later edit syncs first. The older edit must not overwrite it.
  { const srv = fakeServer('new'), A = base();
    A.sessions.push({ at: now - H, ex: 'squat', name: 'Squat', reps: 5, kg: 80 }); await sync(cloudFor(srv), A);
    const B = restart(A); // the same account on a second phone (restored backup)
    A.sessions[0].reps = 6; A.sessions[0].editedAt = now - 10 * 60e3;
    B.sessions[0].reps = 7; B.sessions[0].editedAt = now - 5 * 60e3;
    await sync(cloudFor(srv), B); await sync(cloudFor(srv), A);
    const r = srv.live()[0];
    check('9a two devices: the newer edit is kept on the server', r.reps === 7, JSON.stringify(r));
    check('9a the older edit is recorded as a conflict, not dropped silently', srv.conflicts.length === 1 && srv.conflicts[0].lost.reps === 6);
    check('9a the older phone takes the newer value and says so', A.sessions[0].reps === 7 && (A.cloud.setConflicts || []).length === 1, JSON.stringify(A.cloud.setConflicts)); }
  // 9b. Same, but the older edit syncs first: the newer one still wins when it arrives.
  { const srv = fakeServer('new'), A = base();
    A.sessions.push({ at: now - H, ex: 'squat', reps: 5, kg: 80 }); await sync(cloudFor(srv), A);
    const B = restart(A);
    A.sessions[0].reps = 6; A.sessions[0].editedAt = now - 10 * 60e3; B.sessions[0].reps = 7; B.sessions[0].editedAt = now - 5 * 60e3;
    await sync(cloudFor(srv), A); await sync(cloudFor(srv), B);
    check('9b two devices, older edit first: the newer edit still wins', srv.live()[0].reps === 7 && srv.conflicts.length === 1 && srv.conflicts[0].lost.reps === 6); }
  // Reconnection never resurrects: phone B still holds a set that phone A deleted; B edits it and reconnects.
  { const srv = fakeServer('new'), A = base();
    A.sessions.push({ at: now - H, ex: 'bench', reps: 5, kg: 60 }); await sync(cloudFor(srv), A);
    const B = restart(A); A.sessions = []; await sync(cloudFor(srv), A);
    B.sessions[0].reps = 6; B.sessions[0].editedAt = now; await sync(cloudFor(srv), B);
    check('reconnecting with a stale copy never brings a deleted set back', !has(srv, 'bench') && B.sessions.length === 0, JSON.stringify(srv.live())); }
  // Old app versions only knew the high-water mark: the first sync after the update re-sends everything once, so
  // back-dated sets and edits that were never sent reach the server; nothing is duplicated.
  { const srv = fakeServer('new'), c = cloudFor(srv), S = base();
    S.sessions.push({ at: now - 2 * D, ex: 'squat', reps: 5, kg: 80 }, { at: now - H, ex: 'bench', reps: 5, kg: 60 });
    S.cloud.mark = { sessions: now - H }; // an older version already sent both, then a back-dated set was added
    S.sessions.unshift({ at: now - 3 * D, ex: 'row', reps: 8, kg: 40, past: true });
    await sync(c, S); await sync(c, S);
    check('upgrade from the high-water mark: back-dated sets left behind are sent once', srv.live().length === 3 && S.cloud.mark.sessions >= now - H); }
}

// 11. A historical correction cannot silently change an awarded month: the set's tombstone is synced, but the closed
// week's score is not rewritten; the difference waits for the coach's review (js/scoresync.js).
{ const NOW = Date.parse('2026-12-02T12:00:00+04:00'), W = '2026-11-23';
  Date.now = () => NOW;
  try {
    const srv = fakeServer('new'), c = cloudFor(srv), S = base();
    S.sessions.push({ at: Date.parse('2026-11-24T18:00:00+04:00'), ex: 'squat', reps: 5, kg: 80, manual: true });
    S.cloud.sentScores = { [W]: { score: 80, rev: 1 } }; S.cloud.mark = { sessions: Date.parse('2026-11-25T00:00:00+04:00') };
    S.cloud.sets = undefined;
    await sync(c, S); // first sync on this version
    S.sessions = []; await sync(c, S); // the November set is deleted after November's board closed
    check('11 the deleted November set is removed from the coach record', !has(srv, 'squat'));
    check('11 the closed week is not rewritten', !srv.scores.some(r => String(r.week).startsWith(W)), JSON.stringify(srv.scores.map(r => r.week)));
    check('11 the change waits for review instead', (S.scoreCorrections || []).some(x => x.week === W && x.was === 80 && x.now === 0), JSON.stringify(S.scoreCorrections));
  } finally { Date.now = realNow; } }

// Coach side: rows marked deleted are never counted, whatever the server returns.
{ const now = realNow();
  const card = clientCard({ id: 'c', name: 'C', weekly_goal: 3 }, [{ client_id: 'c', at: new Date(now - H).toISOString(), ex: 'squat', reps: 5, kg: 80, deleted_at: new Date(now).toISOString() }], [], [], { now });
  check('coach card ignores a deleted set (no training day, no last workout)', card.daysTrained === 0 && card.lastWorkout === null && card.sets === 0, JSON.stringify({ d: card.daysTrained, l: card.lastWorkout })); }

console.log(`setsync: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
