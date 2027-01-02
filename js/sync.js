// Talks to the coach server (Supabase) over plain HTTPS: no SDK, so nothing extra to download or cache.
// Used by the client app (sign in with an email code, join a coach, sync numbers, read coach messages)
// and by the coach dashboard (sign in, list clients, send cheers).
// Only numbers are sent: sets, reps, weights, form scores, check-ins, readiness, training load, jump heights, Combine
// scores, app opens, and food totals with dish names (no photos). Never video.
// The fetch function is injected, so this is unit tested without a network.

import { eatenEntries } from './fooddays.js'; // the one list of food eaten (26 Dec 2026, audit J11)
import { boardPrivacy, clearStanding } from './boardstate.js';
import { consentVersion, noteRemoval, boardChoice, serverPrivate } from './comprules.js';
import { foodDayRows, foodWeekSummary, placeRows, markFoodSent, coachPlan, coachView } from './foodsync.js';
import { careSummary } from './dash.js';
import { isPrivatePlan, staysHere } from './mommyplans.js'; // the name of a pregnancy plan never leaves the phone
import { withShared } from './remember.js'; // only "Share with my coach" memory leaves the phone (17 Dec 2026 brief)
import { weekScore, weekStart, weekKey } from './leaderboard.js';
import { planUploads, markSent, freezeTarget } from './scoresync.js';
import { setCommunityZone } from './periods.js';
import { allWeights, daysToCheckin, checkinDue } from './adapt.js';
import { notifyLevel, sleepBaseline } from './signals.js';
import { ageNow } from './aigate.js';
import { allScores, scoreSummary } from './scores.js';
import { forSync as habitsForSync } from './habits.js';
import { forSync as painForSync } from './jointflag.js';
import { LIB as PAIN_LIB } from './library.js';
import { shareRow, shareWork, dropStale, ackShareUpload, ackShareRemoval } from './rehab-share.js';
import { reviewToSend, ackReview, applyReviewAck } from './joints.js';
import { submissionRow, sharedPlace } from './menushare.js';
import { perfSummary } from './coachperf.js';
import { forSync as correctivesForSync } from './weaklinks.js';
import { forSync as bloodPlanForSync } from './bloodsplan.js';
import { brainForSync } from './brain-today.js';
import { shareForSync, markShareSync } from './family.js'; // only an approved share (F1)
import { pushSets, sessionRow, classSet, legacyCandidates } from './setsync.js'; // every set create, edit and delete (19 Dec 2026, Phase 2)
import { lockDetailChosen } from './localnotify.js';
import { launchFlag } from './launch-flags.js'; // 25 Dec 2026: rehabLimitsToCoach (off) gates the consented functional-limit codes
import { localDay } from './local-day.js'; // the phone's own calendar day, not the UTC day (25 Dec 2026)
export { sessionRow };

export class Cloud {
  /** @param o { url, anonKey, fetch, session: { access_token, refresh_token, expires_at, user } | null, onSession } */
  /** @param timeoutMs how long one request may take before it is given up (reliability, 22 Dec 2026). */
  constructor({ url, anonKey, fetch: f = globalThis.fetch?.bind(globalThis), session = null, onSession = () => {}, timeoutMs = 25000 }) {
    this.url = url.replace(/\/$/, ''); this.key = anonKey; this.f = f; this.session = session; this.onSession = onSession;
    this.timeoutMs = timeoutMs; this.deadUntil = 0;
  }
  get uid() { return this.session?.user?.id || null; }
  get signedIn() { return !!this.session?.access_token; }

  // 22 Dec 2026 (docs/roadmap/reliability.md): every request has a time limit. A connection that accepts a request and
  // never answers (common on a weak mobile signal) used to leave the caller waiting for ever; the app's sync then never
  // ran again until a reload. Now the request is cancelled after timeoutMs and fails with a TimeoutError (e.timeout).
  // Right after a time-out the link is treated as dead for a moment (a few times the limit would be far too long for
  // the thirty-odd requests of one sync): requests in that window fail at once, and the next sync tries again.
  // A time-out does not say whether the server received the request, so retried writes must be repeatable: the sync
  // sends upserts keyed by client and time, and sets go through the revision ledger (js/setsync.js).
  async req(path, { method = 'GET', body, auth = true, headers = {}, signal } = {}) {
    const timedOut = () => Object.assign(new Error('The server did not answer in time (timed out).'), { name: 'TimeoutError', timeout: true });
    if (Date.now() < this.deadUntil) throw timedOut();
    if (auth) await this.fresh();
    const h = { apikey: this.key, 'Content-Type': 'application/json', ...headers };
    if (auth && this.session) h.Authorization = `Bearer ${this.session.access_token}`;
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    let late = false, timer = null;
    const onOuter = () => ac?.abort();
    if (signal) { if (signal.aborted) ac?.abort(); else signal.addEventListener('abort', onOuter, { once: true }); }
    const limit = new Promise((_, rej) => { timer = setTimeout(() => { late = true; this.deadUntil = Date.now() + Math.min(5000, this.timeoutMs * 2); ac?.abort(); rej(timedOut()); }, this.timeoutMs); });
    try {
      const work = (async () => {
        const res = await this.f(this.url + path, { method, headers: h, body: body == null ? undefined : JSON.stringify(body), ...(ac ? { signal: ac.signal } : signal ? { signal } : {}) });
        return { res, text: await res.text() };
      })();
      work.catch(() => {}); // when the limit wins, the cancelled request's own rejection is not left unhandled
      let got;
      try { got = await Promise.race([work, limit]); } catch (e) { if (late) throw timedOut(); throw e; }
      const { res, text } = got; let data = null; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
      if (!res.ok) { const e = new Error(data?.msg || data?.message || data?.error_description || `HTTP ${res.status}`); e.status = res.status; throw e; }
      return data;
    } finally { clearTimeout(timer); signal?.removeEventListener?.('abort', onOuter); }
  }
  setSession(s) {
    this.session = s ? { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600), user: s.user } : null;
    this.onSession(this.session);
  }
  // Tokens last an hour; refresh a minute before they run out.
  async fresh() {
    const s = this.session; if (!s?.refresh_token || s.expires_at * 1000 - Date.now() > 60e3) return;
    try { this.setSession(await this.req('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token }, auth: false })); }
    catch (e) { if (e.status === 400 || e.status === 401) this.setSession(null); throw e; }
  }

  /* ---- sign in with a 6-digit email code ---- */
  sendCode(email) { return this.req('/auth/v1/otp', { method: 'POST', auth: false, body: { email: email.trim(), create_user: true } }); }
  async verify(email, code) { const s = await this.req('/auth/v1/verify', { method: 'POST', auth: false, body: { type: 'email', email: email.trim(), token: String(code).trim() } }); this.setSession(s); return s.user; }
  signOut() { this.setSession(null); }
  /** Delete my account and everything stored with it on the server (supabase/schema.sql delete_my_account), then sign out. */
  async deleteAccount() { await this.req('/rest/v1/rpc/delete_my_account', { method: 'POST', body: {} }); this.setSession(null); }

  /* ---- client ---- */
  /** Leave the coach without deleting the account (server function leave_coach, 23 Dec 2026). No screen calls this yet: QK decides (docs/server/go-live.md). */
  leaveCoach() { return this.req('/rest/v1/rpc/leave_coach', { method: 'POST', body: {} }); }
  joinCoach(code) { return this.req('/rest/v1/rpc/join_coach', { method: 'POST', body: { code } }); }
  me() { return this.req(`/rest/v1/profiles?id=eq.${this.uid}&select=*`).then(r => r?.[0] || null); }
  /** When my coach marked my support request as seen (profiles.support_ack_at, ISO), or null. Only the coach can set it. */
  supportAck() { return this.req(`/rest/v1/profiles?id=eq.${this.uid}&select=support_ack_at`).then(r => r?.[0]?.support_ack_at || null); }
  /** My coach's "received" mark on my physio review request (public.review_acks, 20 Dec 2026), or null. Received only:
   *  never a review or clearance. Servers without the table answer an error, which the caller treats as none. */
  reviewAck() { return this.req(`/rest/v1/review_acks?client_id=eq.${this.uid}&select=review_id,review_rev,acked_at`).then(r => r?.[0] || null); }
  /** Save this phone's push address so check-in reminders reach it while the app is closed. */
  /** Forget this phone's push address for my account (sign-out, 20 Dec 2026): another person signing in here must never
   *  get my coach's messages or reminders on their lock screen. */
  dropPush(endpoint) { return this.req(`/rest/v1/push_subs?client_id=eq.${this.uid}&endpoint=eq.${encodeURIComponent(endpoint)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); }
  // 20 Dec 2026: push_claim (20261220_account_privacy.sql) moves an address left saved for another account on this phone
  // to me; a server without it gets the plain upsert as before (which RLS refuses for another account's row).
  async savePush(sub) { const j = sub.toJSON ? sub.toJSON() : sub;
    try { return await this.req('/rest/v1/rpc/push_claim', { method: 'POST', body: { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth } }); }
    catch (e) { if (e.status !== 404 && !/push_claim/i.test(e.message || '')) throw e; }
    return this.upsert('push_subs', [{ client_id: this.uid, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }], 'endpoint'); }
  /** The plan QK edited for me, or null. */
  /** The habits QK assigned me, or null. */
  coachHabits() { return this.req(`/rest/v1/coach_habits?client_id=eq.${this.uid}&select=habits,note,updated_at`).then(r => r?.[0] || null); }
  /** The programme QK assigned me, or null: { program_id, note, assigned_at, accepted_at }. */
  /** `plan` holds a programme the coach wrote (27 Dec 2026); a server without that column is asked again without it. */
  coachProgram() { const get = x => this.req(`/rest/v1/coach_programs?client_id=eq.${this.uid}&select=program_id,note,assigned_at,accepted_at${x}`).then(r => r?.[0] || null); return get(',plan').catch(e => { if (e.status === 400) return get(''); throw e; }); }
  /** I started the programme QK assigned (the database stamps the time; nothing else can change). */
  acceptProgram() { return this.req('/rest/v1/rpc/accept_program', { method: 'POST', body: {} }); }
  /** The coach's removals and edits of my corrective exercises (js/weaklinks.js), or null: { edits, at }. */
  coachBloodPlan() { return this.req(`/rest/v1/coach_bloodplan?client_id=eq.${this.uid}&select=edits,updated_at`).then(r => (r?.[0] ? { edits: r[0].edits, at: r[0].updated_at } : null)); }
  coachCorrectives() { return this.req(`/rest/v1/coach_correctives?client_id=eq.${this.uid}&select=edits,updated_at`).then(r => (r?.[0] ? { edits: r[0].edits, at: r[0].updated_at } : null)); }
  coachBrain() { return this.req(`/rest/v1/coach_brain?client_id=eq.${this.uid}&select=locks,report_line,updated_at`).then(r => (r?.[0] ? { locks: r[0].locks, report_line: r[0].report_line, at: r[0].updated_at } : null)); }
  coachPlan() { return this.req(`/rest/v1/coach_plans?client_id=eq.${this.uid}&select=plan,note,updated_at`).then(r => r?.[0] || null); }
  updateMe(fields) { return this.req(`/rest/v1/profiles?id=eq.${this.uid}`, { method: 'PATCH', body: fields, headers: { Prefer: 'return=minimal' } }); }
  upsert(table, rows, conflict) {
    if (!rows.length) return Promise.resolve();
    return this.req(`/rest/v1/${table}?on_conflict=${conflict}`, { method: 'POST', body: rows, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
  }
  // 23 Dec 2026 (build 2, backend): repeatable. The time is set here, to the minute, and a second copy is ignored by
  // the table's own key (client, time, kind): a retry after a time-out no longer counts the same opening twice.
  opened(now = Date.now()) { return this.req('/rest/v1/events?on_conflict=client_id,at,kind', { method: 'POST', body: { client_id: this.uid, kind: 'open', at: new Date(Math.floor(now / 60000) * 60000).toISOString() }, headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' } }); }
  // A chat row sent with a key the sender made up (chats.client_key, supabase/migrations/20261223_hardening.sql): when
  // the same message is sent again after a time-out, the server keeps one copy. A server set up before that file does
  // not know the column and answers 400; the message is then sent once more the old way, so chat never depends on it.
  async chatRow(row, key) {
    const plain = () => this.req('/rest/v1/chats', { method: 'POST', body: row, headers: { Prefer: 'return=minimal' } });
    if (!key) return plain();
    try { return await this.req('/rest/v1/chats?on_conflict=client_id,client_key', { method: 'POST', body: { ...row, client_key: String(key).slice(0, 40) }, headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' } }); }
    catch (e) { if (e.status === 400 && /client_key|on_conflict|constraint|column/i.test(e.message || '')) return plain(); throw e; }
  }
  unread() { return this.req(`/rest/v1/messages?client_id=eq.${this.uid}&read_at=is.null&order=created_at.asc&select=id,kind,title,body,created_at`); }
  /* ---- coach: squad and 3D Lab tests ---- */
  athletes() { return this.req(`/rest/v1/athletes?coach_id=eq.${this.uid}&select=*&order=name.asc`); }
  addAthlete(a) { return this.req('/rest/v1/athletes', { method: 'POST', body: { coach_id: this.uid, ...a }, headers: { Prefer: 'return=representation' } }).then(r => r?.[0]); }
  labTests() { return this.req(`/rest/v1/lab_tests?coach_id=eq.${this.uid}&select=*&order=at.asc&limit=5000`); }
  saveLabTest(athleteId, summary) { return this.req('/rest/v1/lab_tests', { method: 'POST', body: { coach_id: this.uid, athlete_id: athleteId, at: new Date(summary.at || Date.now()).toISOString(), preset: summary.preset, cameras: summary.cameras || 2, summary }, headers: { Prefer: 'return=minimal' } }); }
  /** Leaderboard: this week's (or, with months = 1, this month's) top 50 plus my own row. */
  leaderboard(week, months = 0, { signal } = {}) { return this.req('/rest/v1/rpc/leaderboard', { method: 'POST', body: { wk: week, months }, signal }); }
  // Board v2 (supabase/migrations/20261215_board_privacy.sql): rows carry the period they were computed for. Servers
  // without it answer 404; the caller then falls back to leaderboard(). Replies for another period are refused.
  // signal (17 Dec 2026, brief §1B): the board screen aborts a request it no longer wants; an abort is never a reason
  // to fall back to the old board.
  async boardFor(periodId, week, months, { signal } = {}) {
    try {
      const rows = await this.req('/rest/v1/rpc/leaderboard_v2', { method: 'POST', body: { period_id: periodId, page: 0, page_size: 50 }, signal });
      if (rows.some(r => r.period !== periodId)) throw Object.assign(new Error('board reply for another period'), { status: 409 });
      return rows;
    } catch (e) { if (e.status === 409 || e.name === 'AbortError' || signal?.aborted) throw e; return this.leaderboard(week, months, { signal }); }
  }
  prizes({ signal } = {}) { return this.req('/rest/v1/rpc/my_prizes', { method: 'POST', body: {}, signal }); }
  // The board choice with the moment it was made (supabase/migrations/20261218_board_consent.sql, 18 Dec 2026). Older
  // servers answer 404 and pushAll falls back to the board_opt_in column.
  // One board for the whole app (supabase/migrations/20270101_app_board.sql, 1 Jan 2027). 404: the server has no such board yet.
  appBoardChoose({ state, name, at, adult }) { return this.req('/rest/v1/rpc/app_board_choose', { method: 'POST', body: { p_state: state, p_name: name || null, p_choice_at: at != null ? new Date(at).toISOString() : null, p_adult: adult === true } }); }
  async appBoard(period, { signal } = {}) { const rows = await this.req('/rest/v1/rpc/app_board', { method: 'POST', body: { p_period: period }, signal }); if (!Array.isArray(rows) || rows.some(r => r.period !== period)) throw Object.assign(new Error('board reply for another period'), { status: 409 }); return rows; }
  appBoardReport(ref) { return this.req('/rest/v1/rpc/app_board_report', { method: 'POST', body: { p_ref: ref } }); }
  boardConsent({ state, at, key }) {
    return this.req('/rest/v1/rpc/board_consent', { method: 'POST', body: { p_state: state, p_choice_at: at != null ? new Date(at).toISOString() : null, p_key: key, p_version: 1 } });
  }
  // With status where the server has it (awards migration), so review/withdrawn rows are never celebrated.
  async myRewards() {
    try { return await this.req(`/rest/v1/rewards?client_id=eq.${this.uid}&select=month,place,prize,given_at,status&order=month.desc`); }
    catch (e) { if (!/status/i.test(e.message || '')) throw e; return this.req(`/rest/v1/rewards?client_id=eq.${this.uid}&select=month,place,prize,given_at&order=month.desc`); }
  }
  /* ---- chat with QK (Muhammad, QK's AI assistant, answers straight away; QK reads everything) ---- */
  // client_key (supabase/migrations/20261223_hardening.sql): the phone's own key for a message it sent, so the row on
  // screen and the saved row are matched exactly (25 Dec 2026). A server without the column answers 400: asked without it from then on.
  async chat(limit = 60) {
    const q = cols => this.req(`/rest/v1/chats?client_id=eq.${this.uid}&order=created_at.desc&limit=${limit}&select=${cols}`).then(r => (r || []).reverse());
    if (this.noChatKey) return q('id,sender,body,created_at,read_at');
    try { return await q('id,sender,body,created_at,read_at,client_key'); }
    catch (e) { if (!/client_key|400/.test(String(e?.message || '') + (e?.status || ''))) throw e; this.noChatKey = true; return q('id,sender,body,created_at,read_at'); }
  }
  sendChat(body, coachId, key) { return this.chatRow({ client_id: this.uid, coach_id: coachId, sender: 'client', body: String(body).slice(0, 2000) }, key); }
  chatRead(ids) { return ids.length ? this.req(`/rest/v1/chats?id=in.(${ids.join(',')})`, { method: 'PATCH', body: { read_at: new Date().toISOString() }, headers: { Prefer: 'return=minimal' } }) : Promise.resolve(); }
  // Read receipt: only after the member pressed "Mark as read" (js/coachinbox.js), never on fetch (19 Dec 2026, Phase 4).
  markRead(ids) { return ids.length ? this.req(`/rest/v1/messages?id=in.(${ids.join(',')})`, { method: 'PATCH', body: { read_at: new Date().toISOString() }, headers: { Prefer: 'return=minimal' } }) : Promise.resolve(); }
  // "Delivered": the app received it (messages.delivered_at, supabase/migrations/20261219_message_delivery.sql). Only
  // where it is still empty. A server without the column answers 400: returns false, and the app stops asking.
  async delivered(ids) {
    if (!ids.length || this.noDelivered) return false;
    try { await this.req(`/rest/v1/messages?id=in.(${ids.join(',')})&delivered_at=is.null`, { method: 'PATCH', body: { delivered_at: new Date().toISOString() }, headers: { Prefer: 'return=minimal' } }); return true; }
    catch (e) { if (e.status === 400 || e.status === 403) { this.noDelivered = true; return false; } throw e; }
  }

  /* ---- shared menus (js/menushare.js) ---- */
  /** Client: send menus for QK to check (already-sent ids are skipped, never overwritten). */
  sendMenus(rows) { return rows.length ? this.req('/rest/v1/menu_submissions?on_conflict=id', { method: 'POST', body: rows, headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' } }) : Promise.resolve(); }
  myMenus() { return this.req(`/rest/v1/menu_submissions?client_id=eq.${this.uid}&select=id,status,note,reviewed_at`); }
  /** Everyone (signed in or not): menus QK approved and restaurants verified, changed since a date. */
  sharedPlaces(sinceIso) { return this.req(`/rest/v1/shared_places?select=id,name,city,area,items,verified,updated_at&order=updated_at.asc&limit=5000${sinceIso ? `&updated_at=gt.${encodeURIComponent(sinceIso)}` : ''}`, { auth: this.signedIn }); }
  /** Coach: clients' menus waiting (and recently reviewed). */
  menuSubs(ids) { return ids.length ? this.req(`/rest/v1/menu_submissions?client_id=in.(${ids.join(',')})&select=*&order=created_at.desc&limit=500`) : Promise.resolve([]); }
  shareMenu(subId, place, verified = null) { return this.req('/rest/v1/rpc/share_menu', { method: 'POST', body: { sub_id: subId, place, verified } }); }
  reviewMenu(id, status, note = '') { return this.req(`/rest/v1/menu_submissions?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', body: { status, note: String(note).slice(0, 300) || null, reviewed_at: new Date().toISOString() }, headers: { Prefer: 'return=minimal' } }); }

  /** Patient: delete a rehab programme they stopped sharing. */
  deleteRehab(programmeId) { return this.req(`/rest/v1/rehab_records?client_id=eq.${this.uid}&programme_id=eq.${encodeURIComponent(programmeId)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); }

  /* ---- coach ---- */
  /** Coach or physio: the rehab programmes their clients chose to share (newest first). */
  rehabRecords(ids) { return ids.length ? this.req(`/rest/v1/rehab_records?client_id=in.(${ids.join(',')})&select=client_id,programme_id,cond,record,consent_at,updated_at&order=updated_at.desc`) : Promise.resolve([]); }
  clients() { return this.req(`/rest/v1/profiles?coach_id=eq.${this.uid}&select=*`); }
  /** Coach: "I have seen this client's support request" (ack_support() in supabase/schema.sql: own clients only, and only
   *  while a request is open). Returns the time the server stored (ISO); the client's app shows "seen" from it. */
  ackSupport(clientId) { return this.req('/rest/v1/rpc/ack_support', { method: 'POST', body: { cid: clientId } }); }
  /** Mark a client's physio review request as received (20261220_prelaunch_integrity.sql ack_review). Not a review. */
  ackReview(clientId, reviewId, rev) { return this.req('/rest/v1/rpc/ack_review', { method: 'POST', body: { cid: clientId, rid: reviewId, rrev: rev } }); }
  reviewAcks(ids) { return ids?.length ? this.req(`/rest/v1/review_acks?client_id=in.(${ids.join(',')})&select=client_id,review_id,review_rev,acked_at`) : Promise.resolve([]); }
  /** Set operations with revisions (supabase/migrations/20261219_session_sync.sql). 404 on an older server. */
  syncSets(rows) { return this.req('/rest/v1/rpc/sync_sets', { method: 'POST', body: { p_rows: rows } }); }
  /** My live set rows written without an operation id (older app versions), for QK decision K (20 Dec 2026). A server
   *  without 20261219_session_sync has no op_id column and answers an error: the caller then asks nothing. */
  legacySets() { return this.req(`/rest/v1/sessions?client_id=eq.${this.uid}&deleted_at=is.null&op_id=is.null&select=at,ex,name,reps,kg,rev,op_id&order=at.desc&limit=500`); }
  /** Undo a removal within 30 days (supabase/migrations/20261220_prelaunch_integrity.sql restore_set). */
  /** The community's competition time zone (supabase/migrations/20261220_community_tz.sql), e.g. 'Asia/Karachi'. */
  communityTz() { return this.req('/rest/v1/rpc/my_community_tz', { method: 'POST', body: {} }); }
  restoreSet(at, ex) { return this.req('/rest/v1/rpc/restore_set', { method: 'POST', body: { p_at: at, p_ex: ex } }); }
  /** Older servers: remove sets the person deleted ([{ at, ex }], at in ms). Own rows only (row-level security). */
  async deleteSets(keys) {
    const q = v => `"${String(v).replace(/["\\]/g, '')}"`;
    for (let i = 0; i < keys.length; i += 50) {
      const or = keys.slice(i, i + 50).map(k => `and(at.eq.${q(new Date(k.at).toISOString())},ex.eq.${q(k.ex)})`).join(',');
      await this.req(`/rest/v1/sessions?client_id=eq.${this.uid}&or=${encodeURIComponent(`(${or})`)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    }
  }
  since(table, ids, fromIso) {
    if (!ids.length) return Promise.resolve([]);
    return this.req(`/rest/v1/${table}?client_id=in.(${ids.join(',')})&at=gte.${encodeURIComponent(fromIso)}&order=at.asc&limit=10000`);
  }
  /** Coach: save a client's edited diet plan (they see it next time the app syncs, plus a notification). */
  setPlan(clientId, plan, note = '') { return this.upsert('coach_plans', [{ client_id: clientId, coach_id: this.uid, plan, note, updated_at: new Date().toISOString(), notified_at: null }], 'client_id'); }
  /** Coach: assign a client's habits (they get them next time the app syncs). */
  setHabits(clientId, habits, note = '') { return this.upsert('coach_habits', [{ client_id: clientId, coach_id: this.uid, habits, note, updated_at: new Date().toISOString() }], 'client_id'); }
  /** Coach: assign a client a programme (an id from js/programs.js or an athlete programme id); they see it next sync. */
  async setProgram(clientId, programId, note = '', own = null) {
    const row = { client_id: clientId, coach_id: this.uid, program_id: programId, note: String(note).slice(0, 200) || null, assigned_at: new Date().toISOString(), accepted_at: null };
    try { return await this.upsert('coach_programs', [{ ...row, plan: own ? { name: own.name, plan: own.plan } : null }], 'client_id'); }
    catch (e) { if (own || e.status !== 400) throw e; return this.upsert('coach_programs', [row], 'client_id'); } // a server without the plan column still takes the app's own programmes
  }
  programs(ids) { return ids.length ? this.req(`/rest/v1/coach_programs?client_id=in.(${ids.join(',')})&select=*`) : Promise.resolve([]); }
  /** Coach: corrective-exercise edits for a client (js/coach-correctives.js). */
  setCorrectives(clientId, edits) { return this.upsert('coach_correctives', [{ client_id: clientId, coach_id: this.uid, edits, updated_at: new Date().toISOString() }], 'client_id'); }
  /** Coach: edits to the plan changes made from a client's blood results (js/coach-bloodplan.js). */
  setBloodPlan(clientId, edits) { return this.upsert('coach_bloodplan', [{ client_id: clientId, coach_id: this.uid, edits, updated_at: new Date().toISOString() }], 'client_id'); }
  bloodPlans(ids) { return ids.length ? this.req(`/rest/v1/coach_bloodplan?client_id=in.(${ids.join(',')})&select=*`) : Promise.resolve([]); }
  correctives(ids) { return ids.length ? this.req(`/rest/v1/coach_correctives?client_id=in.(${ids.join(',')})&select=*`) : Promise.resolve([]); }
  /** Coach: day locks and the report line for a client (js/coach-brain.js). */
  setCoachBrain(clientId, row) { return this.upsert('coach_brain', [{ client_id: clientId, coach_id: this.uid, locks: row.locks || {}, report_line: row.report_line || {}, updated_at: new Date().toISOString() }], 'client_id'); }
  coachBrains(ids) { return ids.length ? this.req(`/rest/v1/coach_brain?client_id=in.(${ids.join(',')})&select=*`) : Promise.resolve([]); }
  habits(ids) { return ids.length ? this.req(`/rest/v1/coach_habits?client_id=in.(${ids.join(',')})&select=*`) : Promise.resolve([]); }
  plans(ids) { return ids.length ? this.req(`/rest/v1/coach_plans?client_id=in.(${ids.join(',')})&select=*`) : Promise.resolve([]); }
  send(clientId, kind, body) { return this.req('/rest/v1/messages', { method: 'POST', body: { coach_id: this.uid, client_id: clientId, kind, body }, headers: { Prefer: 'return=minimal' } }); }
  /** One message per client (they see it in the app; the push job sends it as a notification within the hour). */
  broadcast(clientIds, title, bodyFor) { return clientIds.length ? this.req('/rest/v1/messages', { method: 'POST', body: clientIds.map(id => ({ coach_id: this.uid, client_id: id, kind: 'broadcast', title, body: bodyFor(id) })), headers: { Prefer: 'return=minimal' } }) : Promise.resolve(); }
  labels(ids, fromIso) { return ids.length ? this.req(`/rest/v1/form_labels?client_id=in.(${ids.join(',')})&at=gte.${encodeURIComponent(fromIso)}&select=*&limit=10000`) : Promise.resolve([]); }
  scores(ids, fromWeek) { return ids.length ? this.req(`/rest/v1/scores?client_id=in.(${ids.join(',')})&week=gte.${fromWeek}&select=client_id,week,score,parts`) : Promise.resolve([]); }
  setPrizes(prizes) { return this.updateMe({ prizes }); }
  // Prizes per board month (supabase/migrations/20261219_prize_offers.sql). null from an older server (no per-month
  // record): the caller then falls back to the single list, read as this month's only.
  async prizeOffers(month) {
    try { const rows = await this.req('/rest/v1/rpc/coach_prize_offers', { method: 'POST', body: { p_month: month } }); return Object.fromEntries((rows || []).map(r => [String(r.place), r.description])); }
    catch (e) { if (e.status === 404) return null; throw e; }
  }
  async setPrizeOffers(month, prizes) {
    try { for (const k of ['1', '2', '3']) await this.req('/rest/v1/rpc/prize_offer_set', { method: 'POST', body: { p_month: month, p_place: +k, p_description: prizes[k] || '' } }); }
    catch (e) { if (e.status !== 404) throw e; await this.setPrizes(prizes); }
  }
  /** When each member's current place on this coach's board was accepted (supabase/migrations/20261218_board_consent.sql;
   *  a coach may read their own community's rows). An older server has no such table: the caller treats that as unknown. */
  boardMembers() { return this.req(`/rest/v1/board_members?coach_id=eq.${this.uid}&status=eq.active&select=client_id,joined_at,display`); }
  rewards(month) { return this.req(`/rest/v1/rewards?coach_id=eq.${this.uid}&month=eq.${month}&select=*`); }
  setReward(row) { return this.upsert('rewards', [{ coach_id: this.uid, ...row }], 'client_id,month'); }
  // Awards through the server's rules (supabase/migrations/20261215_awards.sql award_set). Absent on older servers.
  async awardSet(body) {
    try { return await this.req('/rest/v1/rpc/award_set', { method: 'POST', body }); }
    catch (e) { if (e.status !== 404) throw e; const { p_client: client_id, p_month: month, p_place: place, p_prize: prize, p_action } = body;
      await this.setReward({ client_id, month, place, prize, ...(p_action === 'fulfil' ? { given_at: new Date().toISOString() } : {}) }); return { client_id, month, place, prize, status: p_action === 'fulfil' ? 'fulfilled' : 'confirmed' }; }
  }
  /** Coach: every client's chat since a date (oldest first). */
  chats(ids, fromIso) { return ids.length ? this.req(`/rest/v1/chats?client_id=in.(${ids.join(',')})&created_at=gte.${encodeURIComponent(fromIso)}&order=created_at.asc&limit=5000`) : Promise.resolve([]); }
  reply(clientId, body, key) { return this.chatRow({ client_id: clientId, coach_id: this.uid, sender: 'coach', body: String(body).slice(0, 2000) }, key); }
  handled(ids) { return ids.length ? this.req(`/rest/v1/chats?id=in.(${ids.join(',')})`, { method: 'PATCH', body: { handled_at: new Date().toISOString() }, headers: { Prefer: 'return=minimal' } }) : Promise.resolve(); }
  seen(ids) { return ids.length ? this.req(`/rest/v1/chats?id=in.(${ids.join(',')})`, { method: 'PATCH', body: { seen_by_coach_at: new Date().toISOString() }, headers: { Prefer: 'return=minimal' } }) : Promise.resolve(); }
  assistantOff() { return this.req(`/rest/v1/assistant_off?coach_id=eq.${this.uid}&select=client_id`).then(r => (r || []).map(x => x.client_id)); }
  setAssistantOff(clientId, off) {
    return off ? this.upsert('assistant_off', [{ client_id: clientId, coach_id: this.uid }], 'client_id')
      : this.req(`/rest/v1/assistant_off?client_id=eq.${clientId}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  }
  sent(fromIso) { return this.req(`/rest/v1/messages?coach_id=eq.${this.uid}&created_at=gte.${encodeURIComponent(fromIso)}&order=created_at.desc`); }
}

/** The weekly snapshot for the coach: without stress and Sukoon (mind-tool) use, which stay on the phone (privacy check 12 Dec). */
// 25 Dec 2026 (Injury & Recovery brief 02, privacy): a positive allowlist. Only the fields named here can leave the
// phone, so a field added to a weekly record later (rehab, pain, an injury, an identifier, a private chapter) stays
// private unless someone adds it here on purpose. Before this it was "everything except stress and calm".
export const COACH_WEEK_KEYS = Object.freeze(['week', 'days', 'planned', 'kg', 'sets', 'prs', 'form', 'health', 'nutrition', 'recovery', 'fitnessAge', 'fitnessAgeAt', 'sleep', 'points']);
export const coachWeek = w => { if (!w) return w; const out = {}; for (const k of COACH_WEEK_KEYS) if (k in w) out[k] = w[k]; return out; };
/**
 * Functional limits a member has agreed their coach may see, as fixed codes only: never a body part, a condition, a
 * pain figure, a note, a date or a report. Nothing is returned unless the member's own share switch for this programme
 * is on AND the launch switch rehabLimitsToCoach is on (it ships OFF: a new outward flow waits for QK's decision).
 */
export const COACH_LIMIT_CODES = Object.freeze(['exercise-on-hold']);
export function coachLimits(S, { flag = false } = {}) {
  const p = S?.rehab?.active;
  if (!flag || !p || p.share?.on !== true) return [];
  const out = [];
  if (p.paused) out.push('exercise-on-hold');
  return out.filter(c => COACH_LIMIT_CODES.includes(c));
}
/** Score parts for the server: the mind part (stress and Sukoon use) stays on the phone; the total still counts it. */
export const coachParts = p => { if (!p) return p; const { mind, ...rest } = p; return rest; };

/**
 * Push everything new since the last sync. Returns the new high-water marks.
 * @param S app state, @param mark { sessions, checkins } timestamps already pushed
 */
/** Age as the server stores it: a whole number 13 to 100, else null (anything else would break the column's check). */
export function syncAge(age) {
  const a = Math.floor(+age);
  return age != null && age !== '' && Number.isFinite(a) && a >= 13 && a <= 100 ? a : null;
}
export async function pushAll(cloud, S, mark = {}) {
  const uid = cloud.uid; if (!uid) return mark;
  // Sets and classes (19 Dec 2026, follow-up brief Phase 2): every new, back-dated, edited and deleted set, from a
  // ledger of revisions the server confirms (js/setsync.js). The old `s.at > mark.sessions` filter lost back-dated sets,
  // edits and undos. The marks below are still returned for older code that reads them.
  const setsRes = await pushSets(cloud, S);
  S.cloud ||= {}; S.cloud.setsChanged = !!(S.cloud.setsChanged || setsRes.changedLocally);
  if (setsRes.conflicts) S.cloud.setConflictsNew = (S.cloud.setConflictsNew || 0) + setsRes.conflicts;
  // Sets an older app version may have deleted (QK decision K, 20 Dec 2026): found, never removed here. The member is
  // asked in Settings (js/app.js renderCoachLink). Own try: an older server simply asks nothing.
  if (setsRes.mode === 'rpc' && typeof cloud.legacySets === 'function') {
    try { const rows = await cloud.legacySets(); if (cloud.uid === uid) S.cloud.legacyAsk = legacyCandidates(S, rows, uid).map(r => ({ key: r.key, at: r.at, ex: r.ex, name: r.name ?? null, reps: r.reps ?? null, kg: r.kg ?? null, rev: r.rev })); }
    catch (e) { console.warn('older-version set check skipped:', e.message); }
  }
  const classSets = (S.classes || []).map(classSet);
  const sets = (S.sessions || []).filter(s => !s.demo && !staysHere(S, s)); // moves that would point to a pregnancy plan stay on this phone
  const checks = (S.checkins || []).filter(c => c.at > (mark.checkins || 0));
  // 22 Dec 2026 (privacy build-out): the time only. The whole stored object used to go (data: c); the app keeps just
  // { at } there today, but anything a later version stored beside it would have reached the coach unnoticed.
  await cloud.upsert('checkins', checks.map(c => ({ client_id: uid, at: new Date(c.at).toISOString(), data: { at: c.at } })), 'client_id,at');
  // "Was QK right?" labels (re-sent for a day so an answer changed after the set still arrives).
  const labels = (S.labels || []).filter(l => l.at > (mark.labels || 0) - 864e5 && !staysHere(S, l));
  try { await cloud.upsert('form_labels', labels.map(l => ({ client_id: uid, at: new Date(l.at).toISOString(), ex: l.ex, counted: l.counted, reps: l.reps, cue: l.cue, verdict: l.verdict, view: l.view, vis: l.vis, unsure: l.unsure, model: l.model })), 'client_id,at'); }
  catch (e) { console.warn('labels sync skipped:', e.message); }
  // Food: the last 8 days (re-sent, so edits catch up), places the client added, and the weekly summary.
  // If the server hasn't got the food tables yet (supabase/schema.sql not re-run), training still syncs.
  // food: the week to send; null clears the coach's copy (every meal deleted); undefined says nothing (it could not be
  // worked out, or this phone never sent one), so a fault is never mistaken for a deletion (26 Dec 2026, audit J13).
  let food;
  const hadWeek = S.food?.weekSent === uid || Object.keys(S.food?.sentDays || {}).some(k => k < localDay(Date.now() - 8 * 864e5));
  try {
    // First, so the week (with a check-in note or day-tag patterns, even with no food logged) still goes if a food table is missing.
    const week = foodWeekSummary(S); food = week || (Array.isArray(S.food?.log) && hadWeek ? null : undefined);
    const days = foodDayRows(uid, S);
    // A server set up before food_days.incomplete existed refuses the column: send the days without it.
    try { await cloud.upsert('food_days', days, 'client_id,at'); }
    catch (e) { if (!/incomplete/i.test(e.message || '')) throw e; await cloud.upsert('food_days', days.map(({ incomplete, ...d }) => d), 'client_id,at'); }
    // Only once the server accepted them: an unchanged older day is not re-sent; a failed send is retried next time.
    markFoodSent(S, days);
    await cloud.upsert('places', placeRows(uid, S), 'client_id,name');
  } catch (e) { console.warn('food sync skipped:', e.message); }
  // The next check-in date (for reminders while the app is closed) and the full diet plan (for QK to edit).
  // Servers set up before these columns existed just skip them.
  const lastFood = Math.max(0, ...eatenEntries(S.food?.log).map(e => e.at));
  const dietPlan = coachPlan(S); // undefined: the server keeps the plan it has (js/foodsync.js)
  const extra = { next_checkin: nextCheckin(S), ...(dietPlan === undefined ? {} : { diet_plan: dietPlan }), notify: notifyLevel(S), scores: scoreSummary(allScores(coachView(S))), last_food: lastFood ? localDay(lastFood) : null };
  try { await cloud.updateMe(extra); } catch (e) { console.warn('check-in/plan sync skipped:', e.message); }
  // Leaderboard: this week's and last week's score (last week settles on Monday), nickname, last training day.
  try {
    const now = Date.now(), lastT = Math.max(0, ...(S.sessions || []).filter(s => !s.demo).map(s => s.at), ...(S.classes || []).map(c => c.at));
    // Board privacy (brief §3): a member who has not joined is sent as hidden too, so an older server without the
    // board_opt_in column (supabase/migrations/20261215_board_privacy.sql) still never shows them by name.
    const joined = boardPrivacy(S).joined, asked = consentVersion(S.profile);
    const me = { nickname: S.profile?.nickname || null, board_hidden: !!S.profile?.boardHidden || !joined, last_train: lastT ? localDay(lastT) : null };
    // Leaving (17 Dec 2026, brief §1B): the opt-out already holds on the phone; here the server is told, on every sync
    // until it accepts. Only an accepted board_opt_in = false confirms the removal, and only for the choice it was sent
    // under (a rejoin while this was in flight wins). An older server without the column cannot remove anyone.
    let optIn = true, server = null;
    // 18 Dec 2026 (brief §1B): a server with 20261218_board_consent.sql keeps consent as a membership for this account
    // and community, and takes the choice with when it was made, so a stale phone or an old reply never re-enrols
    // anyone. A 404 means an older server: the board_opt_in column below, as before.
    if (typeof cloud.boardConsent === 'function') {
      try { server = await cloud.boardConsent(boardChoice(S.profile)); } catch (e) { if (e.status !== 404) throw e; }
    }
    if (typeof server === 'string') {
      await cloud.updateMe(me);
      if (!joined) { if (server === 'left') noteRemoval(S.profile, 'confirmed', { asked }); }
      else if (serverPrivate(S.profile, server, { asked })) clearStanding(S);
    } else {
      try { await cloud.updateMe({ ...me, board_opt_in: joined }); } catch (e) { if (!/board_opt_in/i.test(e.message || '')) throw e; optIn = false; await cloud.updateMe(me); }
      if (!joined) noteRemoval(S.profile, optIn ? 'confirmed' : 'unsupported', { asked });
    }
    S.cloud ||= {}; S.cloud.boardOptIn = optIn; if (typeof server === 'string') S.cloud.boardServer = server;
    // Open weeks that changed, including corrections down to 0, with rule versions and a revision (js/scoresync.js,
    // brief §5.4, 15 Dec 2026). Closed months are never changed from here: differences wait for the coach's review.
    // The community's time zone (QK decision J, 20 Dec 2026): Asia/Dubai or Asia/Karachi, set by the coach. A change
    // applies from the end of this week (js/periods.js). Own try: a server without my_community_tz keeps what we have.
    try { const z = await cloud.communityTz(); if (cloud.uid === uid) setCommunityZone(S, z, now, { fresh: !Object.keys(S.cloud.sentScores || {}).length }); } catch (e) { console.warn('community zone read skipped:', e.message); }
    freezeTarget(S, now);
    S.cloud ||= {};
    const plan = planUploads(S, { now, uid, sent: S.cloud.sentScores || {} });
    if (plan.corrections.length) S.scoreCorrections = [...(S.scoreCorrections || []), ...plan.corrections.map(c => ({ ...c, at: now }))].slice(-20);
    // Fail closed on an older server: its leaderboard() ranks every score row, so a private member's weekly points are
    // not sent to it at all (the coach still gets the weekly report below).
    if (plan.rows.length && (joined || optIn)) {
      const send = plan.rows.map(r => ({ ...r, parts: coachParts(r.parts) }));
      // Servers without the 15 Dec 2026 migration don't have the version columns: send the old shape (still corrects to 0).
      try { await cloud.upsert('scores', send, 'client_id,week'); }
      catch (e) { if (!/column|rules_version|evidence_version|rev\b/i.test(e.message || '')) throw e; await cloud.upsert('scores', send.map(({ rules_version, evidence_version, rev, ...r }) => r), 'client_id,week'); }
      S.cloud.sentScores = markSent(S.cloud.sentScores, plan.rows);
    }
    const reps = Object.values(S.reports || {}).sort((a, b) => (a.week < b.week ? -1 : 1));
    if (reps.length) { const limits = coachLimits(S, { flag: launchFlag('rehabLimitsToCoach') }); await cloud.updateMe({ week_report: { ...coachWeek(reps[reps.length - 1]), ...(limits.length ? { limits } : {}) }, lifetime_kg: Math.round(S.totals?.kg || 0) }); }
  } catch (e) { console.warn('leaderboard sync skipped:', e.message); }
  // Habits QK assigned and the last 14 days of ticks. Servers without the habits column just skip this.
  try { await cloud.updateMe({ habits: habitsForSync(S.habits) }); } catch (e) { console.warn('habits sync skipped:', e.message); }
  // Joint-pain flags from the end of a workout (last 14 days), for the coach's weekly summary. Own try for older servers.
  try { await cloud.updateMe({ pain_flags: painForSync(S.jointFlags, PAIN_LIB) }); } catch (e) { console.warn('pain flag sync skipped:', e.message); }
  // Sleep: 7-day and 28-day averages, so the weekly summary can say "slept less than usual". Own try for older servers.
  try { await cloud.updateMe({ sleep: sleepBaseline(S) }); } catch (e) { console.warn('sleep sync skipped:', e.message); }
  // Readiness, training load, jumps and Combine scores for the coach (js/coachperf.js): numbers, dates and fixed ids
  // only. Own try, so a server without the perf column still syncs everything else.
  try { await cloud.updateMe({ perf: perfSummary(S) }); } catch (e) { console.warn('perf sync skipped:', e.message); }
  // Corrective exercises the app added from noticed movement patterns (js/weaklinks.js), for the coach to see and edit.
  try { await cloud.updateMe({ correctives: correctivesForSync(S.weakLinks) }); } catch (e) { console.warn('correctives sync skipped:', e.message); }
  try { await cloud.updateMe({ blood_plan: bloodPlanForSync(S) }); } catch (e) { console.warn('blood plan sync skipped:', e.message); }
  // Cycle information never goes to a coach (privacy.html; ChatGPT review 02A, 2026-12-12). Always null, which also
  // clears any irregular-periods flag an older version sent.
  try { await cloud.updateMe({ cycle_flag: null }); } catch (e) { console.warn('cycle flag sync skipped:', e.message); }
  try { await cloud.updateMe({ brain: brainForSync(S) }); } catch (e) { console.warn('day brain sync skipped:', e.message); }
  // Rehab: only a programme the patient agreed to share (js/rehab-share.js), and deletes for ones they stopped sharing.
  // 19 Dec 2026 (follow-up Phase 3): the latest explicit decision controls. Removals made stale by a newer "share" are
  // dropped, never run after the upload; each step is checked against the decision right before it goes, and its reply
  // is applied only to the decision (revision) it carried and only while the same account is signed in. A decision
  // changed during a call is handled in the next pass of this same sync. Each step has its own try, so a server
  // without the rehab_records table still syncs everything else.
  {
    const done = new Set(), same = () => cloud.uid === uid && (!S.ownerUid || S.ownerUid === uid);
    for (let pass = 0; pass < 3 && same(); pass++) {
      const R = S.rehab || {}, { ops, stale } = shareWork(R, uid); dropStale(R, stale);
      const todo = ops.filter(o => !done.has(`${o.op}:${o.id}:${o.rev}`)); if (!todo.length) break;
      for (const o of todo) {
        const key = `${o.op}:${o.id}:${o.rev}`;
        if (!same() || !shareWork(S.rehab || {}, uid).ops.some(x => `${x.op}:${x.id}:${x.rev}` === key)) continue; // decision changed
        done.add(key);
        try {
          if (o.op === 'upsert') { const row = shareRow(uid, S.rehab.active, S.profile); if (!row) continue; await cloud.upsert('rehab_records', [row], 'client_id,programme_id'); }
          else await cloud.deleteRehab(o.id);
          if (!same()) break; // the account changed while this was on the network: the reply is not applied
          (o.op === 'upsert' ? ackShareUpload : ackShareRemoval)(S.rehab || {}, o, uid);
        } catch (e) { console.warn('rehab sync skipped:', e.message); }
      }
    }
  }
  // "Ask my physio to review me" (js/joints.js): queued on the phone, sent here. Only the revision the server took is
  // acknowledged (19 Dec 2026, follow-up Phase 3): wording edited while an earlier one was uploading stays waiting and
  // goes again as the same request. Own try, so a server without the review_request column still syncs everything else.
  try {
    for (let pass = 0; pass < 3 && S.joints && cloud.uid === uid && (!S.ownerUid || S.ownerUid === uid); pass++) {
      const t = reviewToSend(S.joints); if (!t) break;
      await cloud.updateMe({ review_request: t.payload });
      if (cloud.uid !== uid || (S.ownerUid && S.ownerUid !== uid)) break; // account changed meanwhile: not counted as sent
      ackReview(S.joints, t);
    }
  } catch (e) { console.warn('review request sync skipped:', e.message); }
  // The coach's "received" mark (QK decision F, 20 Dec 2026). Read only; applied only to the revision it names and only
  // while the same account is signed in. It changes no permission and no warning (js/joints.js reviewStates).
  try {
    if (S.joints?.reviews?.length && cloud.reviewAck) { const row = await cloud.reviewAck(); if (row && cloud.uid === uid && (!S.ownerUid || S.ownerUid === uid)) applyReviewAck(S.joints, row); }
  } catch (e) { console.warn('review acknowledgement read skipped:', e.message); }
  // Menus the client photographed for QK to approve. Own try: servers without the table skip it.
  try {
    const subs = (S.food?.menuSubs || []).filter(m => !m.sent);
    await cloud.sendMenus(subs.map(m => submissionRow(uid, m)));
    subs.forEach(m => { m.sent = true; });
  } catch (e) { console.warn('menu sync skipped:', e.message); }
  // Family history: condition names only, and only the snapshot the person approved in the preview (js/family.js,
  // F1 18 Dec 2026). null clears the coach copy after a withdrawal. Own try, so a server without the family_share
  // column still syncs everything else, and the screen says "not available yet" instead of "sent".
  { const fam = shareForSync(S); if (fam !== undefined) {
    try { await cloud.updateMe({ family_share: fam }); markShareSync(S, fam, true); } catch (e) { markShareSync(S, fam, false, e.message); console.warn('family share sync skipped:', e.message); } } }
  // Lock-screen detail (decision H, 20 Dec 2026): the coach server's web push says only "Shred" unless this account
  // chose detailed previews. Own try: a server without 20261220_account_privacy.sql still syncs everything else.
  try { await cloud.updateMe({ push_detail: lockDetailChosen(S, cloud.uid) }); } catch (e) { console.warn('push detail sync skipped:', e.message); }
  // Age goes on its own: if the age column isn't on the server yet, only this fails, not the whole profile sync.
  try { await cloud.updateMe({ age: syncAge(ageNow(S.profile)) }) /* counted forward from when it was entered (js/aigate.js) */; } catch (e) { console.warn('age sync skipped:', e.message); }
  await cloud.updateMe({
    ...(food !== undefined ? { food_week: food } : {}),
    name: S.profile?.name || null, goal: S.profile?.goal || null, sex: S.profile?.sex || null, area: S.profile?.area || null, weekly_goal: S.profile?.weeklyGoal || null,
    plan: S.plan || null, program: S.program && !isPrivatePlan(S.program.id) ? { id: S.program.id, name: (S.customPrograms || []).find(p => p.id === S.program.id)?.name, block: S.program.block || 1, start: S.program.start, blockStart: S.program.blockStart } : null,
    care: withShared(careSummary(S), S, Date.now()),
    last_seen: new Date().toISOString(),
  });
  if (food !== undefined && S.food && cloud.uid === uid) { if (food) S.food.weekSent = uid; else delete S.food.weekSent; } // only once the server took it: a failed clear goes again
  return {
    sessions: Math.max(mark.sessions || 0, ...sets.filter(s => !String(s.ex).startsWith('class:')).map(s => s.at)),
    classes: Math.max(mark.classes || 0, ...classSets.map(s => s.at)),
    checkins: Math.max(mark.checkins || 0, ...checks.map(c => c.at)),
    labels: Math.max(mark.labels || 0, ...(S.labels || []).map(l => l.at)),
  };
}

/** The date of the next weekly check-in, as YYYY-MM-DD (today when it's due). */
export function nextCheckin(S, now = Date.now()) {
  const ws = allWeights(S), A = S.food?.adapt || {};
  const d = new Date(now + (checkinDue(ws, A, now) ? 0 : daysToCheckin(ws, A, now)) * 864e5);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Shared menus into the app: new or changed shared places since the last pull (kept in S.food.shared by id), and what
 * QK decided about this client's own photo menus. Works without a coach (menus are public); statuses need a sign-in.
 * Returns true when anything changed.
 */
export async function pullMenus(cloud, S) {
  const f = (S.food ||= { log: [], prefs: {}, style: 'home' });
  let changed = false;
  const rows = await cloud.sharedPlaces(f.sharedAt || null);
  if (rows?.length) {
    const by = Object.fromEntries((f.shared || []).map(r => [r.id, r]));
    for (const r of rows) if (sharedPlace(r)) by[r.id] = { id: r.id, name: r.name, city: r.city, area: r.area, items: r.items, verified: r.verified, updated_at: r.updated_at };
    f.shared = Object.values(by); f.sharedAt = rows[rows.length - 1].updated_at; changed = true;
  }
  if (cloud.signedIn && (f.menuSubs || []).some(m => m.status === 'pending' && m.sent)) {
    const mine = Object.fromEntries((await cloud.myMenus().catch(() => [])).map(r => [r.id, r]));
    for (const m of f.menuSubs) { const r = mine[m.id]; if (r && r.status !== 'pending' && m.status !== r.status) { m.status = r.status; m.note = r.note || ''; m.decided = true; changed = true; } }
  }
  return changed;
}
