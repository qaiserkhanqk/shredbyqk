// Usage counters isolated by consent period (brief §1B, 17 Dec 2026), and the leaderboard opt-out sent to the server
// (js/sync.js pushAll + js/comprules.js removalState). Synthetic data only.
// Run: TZ=Asia/Dubai node tests/usage-privacy.test.mjs   (also passes with TZ=Asia/Karachi)
import * as U from '../js/usage.js';
import { setConsent, removalState, noteRemoval, consentVersion } from '../js/comprules.js';

let pass = 0, fail = 0;
const ok = (m, c, extra = '') => { if (c) { pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m, extra); } };
// 22 Dec 2026: times are on the machine's own clock (no +04:00): js/usage.js counts on the phone's own day when no tz
// is passed, and the day keys checked below are the dates written here. Fixed at Dubai time the file failed far from
// Dubai (Los Angeles and UTC+14 put these instants on a neighbouring phone day).
const at = (k, h = 10, mi = 0) => new Date(`${k}T${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}:00`).getTime();
const kinds = rows => rows.map(r => `${r.day}:${r.kind}=${r.count}`).sort().join(' ');

// 1. Consent at midday: a board_open one minute before opting in never enters a later upload.
{ const S = { prefs: {}, ownerUid: 'u1' };
  U.track(S, 'board_open', { now: at('2026-12-14', 11, 59) });
  U.setSharing(S, true, at('2026-12-14', 12), { uid: 'u1' });
  U.track(S, 'board_open', { now: at('2026-12-14', 12, 1) });
  const rows = U.uploadRows(S, { uid: 'u1', now: at('2026-12-15') });
  ok('1a only the board_open after midday consent is uploaded', kinds(rows) === '2026-12-14:board_open=1', kinds(rows));
  ok('1b the phone still keeps both for the member', S.measure.days['2026-12-14'].board_open === 2);
}

// 2. Revocation discards what was not sent; re-consent starts a new period that never carries the old one.
{ const S = { prefs: {}, ownerUid: 'u1' };
  U.setSharing(S, true, at('2026-12-10'), { uid: 'u1' });
  U.track(S, 'home_visit', { now: at('2026-12-10', 11) });
  const e1 = S.measure.share.epoch;
  U.setSharing(S, false, at('2026-12-10', 12));
  ok('2a revocation: nothing queued', U.uploadRows(S, { uid: 'u1', now: at('2026-12-12') }).length === 0);
  U.track(S, 'home_visit', { now: at('2026-12-10', 13) }); // while off: private only
  U.setSharing(S, true, at('2026-12-10', 14), { uid: 'u1' });
  U.track(S, 'home_visit', { now: at('2026-12-10', 15) });
  const rows = U.uploadRows(S, { uid: 'u1', now: at('2026-12-11') });
  ok('2b re-consent uploads only what came after it', kinds(rows) === '2026-12-10:home_visit=1' && rows[0].epoch !== e1, kinds(rows));
  ok('2c the same day under two periods has two different ids', !rows[0].id.includes(e1));
  // An upload that was in flight when sharing was revoked does not bring the period back.
  const inflight = rows; U.setSharing(S, false, at('2026-12-11', 9)); U.markUploaded(S, inflight);
  ok('2d an acknowledgement after revocation revives nothing', S.measure.share === null && U.uploadRows(S, { uid: 'u1', now: at('2026-12-12') }).length === 0);
}

// 3. Device clock changes.
{ const S = { prefs: {}, ownerUid: 'u1' };
  U.setSharing(S, true, at('2026-12-14', 12), { uid: 'u1' });
  U.track(S, 'wins_open', { now: at('2026-12-14', 9) }); // clock moved back before the consent moment
  U.track(S, 'wins_open', { now: at('2026-12-13', 18) }); // and to the day before
  ok('3a counts dated before the consent moment are never shareable', U.uploadRows(S, { uid: 'u1', now: at('2026-12-16') }).length === 0);
  U.track(S, 'wins_open', { now: at('2026-12-20', 9) }); // clock jumped forward
  ok('3b a day that has not happened yet by the upload clock waits', U.uploadRows(S, { uid: 'u1', now: at('2026-12-16') }).length === 0);
  ok('3c and goes once that day has closed', kinds(U.uploadRows(S, { uid: 'u1', now: at('2026-12-21') })) === '2026-12-20:wins_open=1');
}

// 4. Offline retry: the same rows again, same ids, never double counted; a later count re-sends the new total.
{ const S = { prefs: {}, ownerUid: 'u1' };
  U.setSharing(S, true, at('2026-12-14', 8), { uid: 'u1' });
  U.track(S, 'score_open', { now: at('2026-12-14', 9) });
  const a = U.uploadRows(S, { uid: 'u1', now: at('2026-12-15') }); // upload fails: not marked
  const b = U.uploadRows(S, { uid: 'u1', now: at('2026-12-15', 18) });
  ok('4a a retry sends the same id and count', a.length === 1 && b.length === 1 && a[0].id === b[0].id && a[0].count === b[0].count);
  U.markUploaded(S, b);
  ok('4b once accepted it is not sent again', U.uploadRows(S, { uid: 'u1', now: at('2026-12-16') }).length === 0);
}

// 5. Account switching: counts belong to the account that agreed.
{ const S = { prefs: {} };
  U.setSharing(S, true, at('2026-12-14', 8), { uid: 'uA' });
  U.track(S, 'home_visit', { now: at('2026-12-14', 9) });
  ok('5a another account can never upload A\'s counts', U.uploadRows(S, { uid: 'uB', now: at('2026-12-15') }).length === 0);
  U.track(S, 'home_visit', { now: at('2026-12-14', 10), uid: 'uB' });
  ok('5b B\'s activity never enters A\'s period', kinds(U.uploadRows(S, { uid: 'uA', now: at('2026-12-15') })) === '2026-12-14:home_visit=1');
  U.accountChanged(S, 'uB');
  ok('5c switching account ends sharing; B must choose for itself', !U.consented(S) && U.uploadRows(S, { uid: 'uB', now: at('2026-12-15') }).length === 0 && U.uploadRows(S, { uid: 'uA', now: at('2026-12-15') }).length === 0);
  const T = { prefs: {}, ownerUid: 'uA' }; U.setSharing(T, true, at('2026-12-14', 8), { uid: 'uA' }); U.accountChanged(T, null);
  ok('5d signing out ends sharing too', !U.consented(T));
  const W = { prefs: {}, ownerUid: 'uA' }; U.setSharing(W, true, at('2026-12-14', 8), { uid: null }); U.accountChanged(W, 'uB');
  ok('5e agreed signed out: never bound to an account that is not the phone\'s owner', U.uploadRows(W, { uid: 'uB', now: at('2026-12-15') }).length === 0);
}

// 6. Second device: two phones, same account, each with its own consent period. Rows never overwrite each other.
{ const P1 = { prefs: {}, ownerUid: 'u1' }, P2 = { prefs: {}, ownerUid: 'u1' };
  U.setSharing(P1, true, at('2026-12-14', 8), { uid: 'u1' }); U.setSharing(P2, true, at('2026-12-14', 8), { uid: 'u1' });
  U.track(P1, 'home_visit', { now: at('2026-12-14', 9) }); U.track(P1, 'home_visit', { now: at('2026-12-14', 10) });
  U.track(P2, 'home_visit', { now: at('2026-12-14', 11) });
  const r1 = U.uploadRows(P1, { uid: 'u1', now: at('2026-12-15') }), r2 = U.uploadRows(P2, { uid: 'u1', now: at('2026-12-15') });
  ok('6a each phone has its own row id, so the server can add them (2 + 1), not replace one with the other', r1[0].id !== r2[0].id && r1[0].count + r2[0].count === 3);
}

// 7. Only fixed counter fields ever leave the phone.
{ const S = { prefs: {}, ownerUid: 'u1', profile: { startedAt: at('2026-11-01') } };
  U.setSharing(S, true, at('2026-12-14', 8), { uid: 'u1' });
  U.answer(S, 'home_wins', 'no', { now: at('2026-12-14', 9), reason: 'Confusing', note: 'my knee hurt, coach said rest' });
  U.track(S, 'weight_kg', { now: at('2026-12-14', 9) });
  const rows = U.uploadRows(S, { uid: 'u1', now: at('2026-12-15') }), text = JSON.stringify(rows);
  ok('7a no free text, reasons, symptoms or health values in uploads', !/knee|coach said|Confusing|weight/.test(text) && rows.every(r => Object.keys(r).sort().join() === 'client_id,count,day,epoch,id,kind,v'), text);
  ok('7b the feedback answer is counted as a counter only', kinds(rows) === '2026-12-14:feedback_no=1', kinds(rows));
}

// 8. An older phone that had sharing on before consent periods existed uploads nothing from before this version.
{ const S = { prefs: { shareUsage: true, shareUsageAt: at('2026-12-01') }, ownerUid: 'u1', measure: { v: 2, days: { '2026-12-10': { home_visit: 4 } }, sent: {} } };
  ok('8a old local history is not uploaded after the upgrade', U.uploadRows(S, { uid: 'u1', now: at('2026-12-15') }).length === 0);
  U.track(S, 'home_visit', { now: at('2026-12-15', 9) });
  ok('8b counting under the new rules starts at the upgrade', kinds(U.uploadRows(S, { uid: 'u1', now: at('2026-12-16') })) === '2026-12-15:home_visit=1');
}

// 9. Leaving the board: local opt-out first, server removal confirmed separately (comprules + sync.js pushAll).
{ const p = {}; setConsent(p, 'named', 1); setConsent(p, 'private', 2);
  ok('9a leaving is effective on the phone at once and the server removal is pending', p.compConsent === 'private' && removalState(p) === 'pending');
  const asked = consentVersion(p); setConsent(p, 'anonymous', 3); noteRemoval(p, 'confirmed', { asked });
  ok('9b a confirmation for a choice since changed is ignored (rapid rejoin)', removalState(p) === 'none' && !p.compRemovalConfirmedAt);
  setConsent(p, 'private', 4); noteRemoval(p, 'failed');
  ok('9c offline: still pending, retried next sync', removalState(p) === 'pending');
  noteRemoval(p, 'unsupported');
  ok('9d an older server cannot confirm: shown as such, still pending', removalState(p) === 'unsupported' && p.compRemovalPending === true);
  noteRemoval(p, 'confirmed', { now: 9 });
  ok('9e confirmed only when the server accepted the opt-out', removalState(p) === 'confirmed' && p.compRemovalConfirmedAt === 9);
}

// 10. pushAll against fake servers: new server confirms; old server leaves it unconfirmed and gets no score rows.
{ const { pushAll } = await import('../js/sync.js');
  const fake = ({ old = false, offline = false } = {}) => {
    const c = { uid: 'u1', tables: [], me: [] };
    c.upsert = async table => { if (offline) throw new Error('Failed to fetch'); c.tables.push(table); };
    c.updateMe = async f => { if (offline) throw new Error('Failed to fetch'); if (old && 'board_opt_in' in f) throw new Error('column "board_opt_in" of relation "profiles" does not exist'); c.me.push(f); };
    c.req = async () => []; return c;
  };
  const member = () => { const S = { profile: { name: 'T' }, prefs: {}, cloud: { coach: 'QK' }, sessions: [{ at: Date.now() - 864e5, ex: 'squat', reps: 5, good: 5 }], checkins: [] };
    setConsent(S.profile, 'named', 1); setConsent(S.profile, 'private', 2); return S; };
  const quiet = console.warn; console.warn = () => {};
  try {
    let S = member(), c = fake(); await pushAll(c, S);
    ok('10a new server: board_opt_in false sent and the removal confirmed', c.me.some(f => f.board_opt_in === false) && removalState(S.profile) === 'confirmed' && c.tables.includes('scores'), c.tables.join()); // the new server's board leaves private members out, so points still go to the coach
    S = member(); c = fake({ old: true }); await pushAll(c, S);
    ok('10b old server: not confirmed, and no weekly score rows go to its board', removalState(S.profile) === 'unsupported' && !c.tables.includes('scores'), c.tables.join());
    S = member(); c = fake({ offline: true }); await pushAll(c, S).catch(() => {});
    ok('10c offline: the phone stays private and the removal stays queued', S.profile.compConsent === 'private' && removalState(S.profile) === 'pending');

    // 18 Dec 2026 (brief §1B, supabase/migrations/20261218_board_consent.sql): a server with board_consent() gets the
    // choice with when it was made; a 404 from an older server falls back to the board_opt_in column above.
    const rpc = (answer, opts) => { const c = fake(opts); c.calls = []; c.boardConsent = async b => { c.calls.push(b);
      if (answer instanceof Error) throw answer; return typeof answer === 'function' ? answer(b) : answer; }; return c; };
    const joinedMember = () => { const S = member(); setConsent(S.profile, 'named', 3); S.board = { week: { rank: 2 }, month: null }; return S; };
    S = member(); c = rpc('left'); await pushAll(c, S);
    ok('10d new server: leaving is sent with the choice and its moment, confirmed, and no board_opt_in column write',
      c.calls[0]?.state === 'private' && c.calls[0]?.key === consentVersion(S.profile) && c.calls[0]?.at === S.profile.compConsentAt
      && removalState(S.profile) === 'confirmed' && !c.me.some(f => 'board_opt_in' in f), JSON.stringify(c.calls));
    S = joinedMember(); c = rpc('joined'); await pushAll(c, S);
    ok('10e new server: joining stays joined and scores go up', S.profile.compConsent === 'named' && c.tables.includes('scores') && S.cloud.boardServer === 'joined');
    for (const reason of ['stale', 'not_joined', 'clock', 'stale_version', 'no_community']) {
      S = joinedMember(); c = rpc(reason); await pushAll(c, S);
      ok(`10f server answer "${reason}": the phone goes private too, says why, and drops the cached rank`,
        S.profile.compConsent === 'private' && S.profile.compConsentVia === 'server' && S.profile.compServerReason === reason && S.board.week === null);
    }
    S = joinedMember(); const before = consentVersion(S.profile);
    c = rpc(() => { setConsent(S.profile, 'anonymous', 9); return 'stale'; }); await pushAll(c, S);
    ok('10g a stale answer for a choice since changed is ignored (rejoin in flight wins)', S.profile.compConsent === 'anonymous' && consentVersion(S.profile) !== before);
    const nf = Object.assign(new Error('Not found'), { status: 404 });
    S = member(); c = rpc(nf, { old: true }); await pushAll(c, S);
    ok('10h server without board_consent (404) and without the column: fails closed, no scores, not confirmed', removalState(S.profile) === 'unsupported' && !c.tables.includes('scores'));
    S = member(); c = rpc(nf); await pushAll(c, S);
    ok('10i server without board_consent (404) but with the column: the 15 Dec path still confirms', removalState(S.profile) === 'confirmed' && c.me.some(f => f.board_opt_in === false));
    S = joinedMember(); c = rpc(Object.assign(new Error('server error'), { status: 500 }));
    await pushAll(c, S);
    ok('10j a server error is not read as an old server: no board write, no scores, the choice kept for the next sync',
      !c.me.some(f => 'nickname' in f || 'board_opt_in' in f) && !c.tables.includes('scores') && S.profile.compConsent === 'named' && !S.cloud?.boardServer);
  } finally { console.warn = quiet; }
}

console.log(fail ? `usage-privacy: ${fail} of ${pass + fail} FAILED` : `usage-privacy: all ${pass} pass`); process.exit(fail ? 1 : 0);
