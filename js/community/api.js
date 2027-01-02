// The community server calls (Implementation Brief 03, 25 Dec 2026). One thin function per server operation in
// supabase/migrations/20261225_club_a.sql (and the later stages). Nothing here decides anything: the server works out
// who is asking and what they may do; the phone works out what a response means for its own member (js/community/club.js).
//
//   makeApi(transport)       transport: { rpc(name, args) → Promise }. In the app it is cloudTransport(cloud) (the
//                            existing signed-in client, js/sync.js Cloud#req). In tests it is a real Postgres
//                            (tests/lib/club-pg.mjs), so the same calls run against the real functions.
//   clubError(e)             a server refusal as { code } ('off', 'not-member', 'rate', …), or { offline: true }.
//   bound(get)               ties an answer to the account and sign-in it was asked for: a reply that arrives after a
//                            sign-out, an account switch or a newer request is dropped, never shown.
// No answer from these calls is ever cached by the service worker (sw.js only keeps same-origin GET files).

export const cloudTransport = cloud => ({ rpc: (name, args = {}) => cloud.req(`/rest/v1/rpc/${name}`, { method: 'POST', body: args }) });

/** Which version of the sharing words (js/community/friends-ui.js shareHTML) a yes was given to. Add one when they change. */
export const WORDS_V = 1;
const CODES = ['signin', 'off', 'not-member', 'not-publisher', 'adult', 'rate', 'invalid', 'full', 'closed', 'dates', 'one-poll', 'not-draft', 'not-live', 'text', 'day', 'not-joined', 'paused', 'action', 'window', 'not-venue', 'state', 'photo', 'not-lead', 'not-moderator', 'suspended', 'words'];
export function clubError(e) {
  const msg = String(e?.message || e || ''), m = msg.match(/club:([a-z0-9-]+)/);
  if (m && CODES.includes(m[1])) return Object.assign(new Error(`club:${m[1]}`), { code: m[1] });
  if (e?.timeout || e?.name === 'TimeoutError' || e?.name === 'TypeError' || /Failed to fetch|NetworkError|Load failed|timed out/i.test(msg)) return Object.assign(new Error('offline'), { offline: true });
  if (e?.status === 401 || e?.status === 403) return Object.assign(new Error('club:signin'), { code: 'signin' });
  return Object.assign(new Error('club:unknown'), { code: 'unknown' }); // the server's own words are not passed on (they may hold ids)
}

export function makeApi(t) {
  const call = async (name, args = {}) => { try { return await t.rpc(name, args); } catch (e) { throw clubError(e); } };
  return {
    /* a member */
    home: () => call('club_home'),
    join: async code => { const r = await call('club_join', { code }); if (r?.refused) throw clubError(new Error('club:' + r.refused)); return r; },  // a wrong code is returned, not raised, so the server's attempt counter survives
    leave: club => call('club_leave', { c: club }),
    perms: (club, p = {}) => call('club_perms', { c: club, measure: p.measure ?? null, display_name: p.name ?? null, clear_name: !!p.clearName, mute: p.mute ?? null }),
    vote: (poll, choice) => call('club_vote', { p: poll, pick: choice ?? null }),
    reserve: (response, op) => call('club_reserve', { rid: response, op }),
    commit: (response, op) => call('club_commit', { rid: response, op }),
    measure: (response, kind, val = null) => call('club_measure', { rid: response, k: kind, v: val }),
    challengeJoin: (id, keepPrivate = true) => call('club_challenge_join', { rid: id, keep_private: keepPrivate }),
    challengeSet: (id, action) => call('club_challenge_set', { rid: id, action }),
    claim: (id, day, basis) => call('club_claim', { rid: id, on_day: day, how: basis }),
    claimRevoke: (id, day) => call('club_claim_revoke', { rid: id, on_day: day }),
    groupCreate: name => call('club_group_create', { group_name: name }),
    invite: club => call('club_invite', { c: club }),
    inviteRevoke: club => call('club_invite_revoke', { c: club }),
    start: (club, to, at) => call('club_start', { c: club, to_whom: to, at_time: at }),
    startAnswer: (id, answer) => call('club_start_answer', { sid: id, answer }),
    winShare: (club, day, name) => call('club_win_share', { c: club, on_day: day, display_name: name }),
    winRemove: id => call('club_win_remove', { wid: id }),
    cheer: (win, undo = false) => call('club_cheer', { wid: win, undo }),
    block: (who, on = true) => call('club_block', { who, is_on: on }),
    report: (club, kind, ref, why) => call('club_report', { c: club, k: kind, ref, why }),
    exportMine: () => call('club_export'),
    deleteMine: () => call('club_delete_mine'),
    /* a publisher */
    publishable: () => call('club_mine_to_publish'),
    coachHome: club => call('club_coach_home', { c: club }),
    pollOpen: (club, opens, closes) => call('club_poll_open', { c: club, opens, closes }),
    pollWithdraw: poll => call('club_poll_withdraw', { p: poll }),
    pollResult: poll => call('club_poll_result', { p: poll }),
    responseSave: p => call('club_response_save', { p }),
    responsePublish: (id, publish = null, expires = null) => call('club_response_publish', { rid: id, publish, expires }),
    responseWithdraw: id => call('club_response_withdraw', { rid: id }),
    responseCorrect: (id, title, body) => call('club_response_correct', { rid: id, new_title: title, new_body: body }),
    summary: id => call('club_summary', { rid: id }),
    reportsOpen: club => call('club_reports_open', { c: club }),
    moderate: (report, action) => call('club_moderate', { report, action }),
    /* stage C (supabase/migrations/20261226_club_c.sql) */
    goalSave: p => call('club_goal_save', { p }),
    goalView: id => call('club_goal_view', { gid: id }),
    goalRelease: (id, windowNo) => call('club_goal_release', { gid: id, window_no: windowNo }),
    rewardRelease: id => call('club_reward_release', { gid: id }),
    rewardCorrect: (id, to) => call('club_reward_correct', { gid: id, to_state: to }),
    venues: () => call('club_venues'),
    venuePick: (id, on = true) => call('club_venue_pick', { vid: id, is_on: on }),
    venueReport: (id, what) => call('club_venue_report', { vid: id, what }),
    venueReportWithdraw: id => call('club_venue_report_withdraw', { rep: id }),
    venueReview: (id, action, source = null, days = null) => call('club_venue_review', { rep: id, action, src: source, days }),
    venueUpdates: () => call('club_venue_updates'),
    venueQueue: () => call('club_venue_queue'),
    goalConsent: (gid, on = true) => call('club_goal_consent', { gid, is_on: !!on }),
    exportStageC: () => call('club_c_export'),
    deleteStageC: () => call('club_c_delete_mine'),
    /* friends and moments (supabase/migrations/20270101_club_friends.sql) */
    friends: club => call('club_friends', { c: club }),
    friendShare: (club, who, what, on) => call('club_friend_share', { c: club, who, what, is_on: !!on, words_v: WORDS_V }),
    friendPut: (day, vals) => call('club_friend_put', { on_day: day, vals }),
    friendRemove: (club, who) => call('club_friend_remove', { c: club, who }),
    momentPost: p => call('club_moment_post', { p }),
    momentPhoto: id => call('club_moment_photo', { mid: id }),
    momentRemove: id => call('club_moment_remove', { mid: id }),
    comment: (id, words) => call('club_comment', { mid: id, words }),
    commentRemove: id => call('club_comment_remove', { kid: id }),
    friendReports: () => call('club_friend_reports'),
    friendReportPhoto: id => call('club_friend_report_photo', { report: id }),
    friendModerate: (id, action) => call('club_friend_moderate', { report: id, action }),
    exportFriends: () => call('club_f_export'),
  };
}

/**
 * Tie async work to who asked. get() returns the current { uid, token } (token: anything that changes on sign-out,
 * account switch or a newer request). run(p) resolves with p's value only when that is still the same; otherwise it
 * rejects with { stale: true } and the caller shows nothing.
 */
export function bound(get) {
  return async function run(p) {
    const a = get(); let v, err = null;
    try { v = await p; } catch (e) { err = e; }
    const b = get();
    if (!a || !b || a.uid !== b.uid || a.token !== b.token) throw Object.assign(new Error('stale'), { stale: true });
    if (err) throw err;
    return v;
  };
}
