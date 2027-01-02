#!/usr/bin/env node
// Daily job: reach clients whose app is closed.
//   1. Check-in day: everyone whose next_checkin is today or earlier gets "Check-in day".
//   2. Plan updates: when QK edited a client's diet plan on the dashboard, they get "QK updated your plan".
//   3. Only for clients who chose "a gentle nudge too": one reminder after 3 quiet days, at most weekly.
//   Logging gaps do not generate a push.
//   4. Moderators, when a friend's photo or comment was reported (every run, see reportAlerts).
//   5. QK's broadcasts from the dashboard, and QK's chat replies: sent within the hour (the hourly run sends only these).
// Never more than one notification per client per day (see plan()).
// Runs from .github/workflows/push.yml (no server needed), or by hand:
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:you@… node tools/push-checkins.mjs
// The service-role key bypasses the privacy rules, so it lives only in GitHub's encrypted secrets.
import { send } from './webpush.mjs';
import { nudgeDue } from '../js/signals.js';

const E = process.env;

/* ---------- Lock screen and pauses (QK decisions H and I, 20 Dec 2026) ---------- */
// H: a push shows on a lock screen anyone can see. Unless the client chose detailed previews on their own account
// (profiles.push_detail = true, set from the app), it says only "Shred" and a plain line: no first name, no coach's
// words, no plan note, no weigh-in instruction. The tap still opens the right screen (url) and the app shows the rest.
export const LOCK_TITLE = 'Shred';
export const LOCK_LINES = { reminder: 'You have a reminder. Open Shred to see it.', message: 'You have a new message. Open Shred to read it.', update: 'Something changed in Shred. Open the app to see it.' };
const KIND_LINE = { plan: 'update', checkin: 'reminder', nudge: 'reminder', lapse: 'reminder', broadcast: 'message', reply: 'message' };
/** The words that may go to this client's lock screen. Only an explicit true counts as a choice. */
export function forLockScreen(msg, kind, profile) {
  if (profile?.push_detail === true) return msg;
  return { ...msg, title: LOCK_TITLE, body: LOCK_LINES[KIND_LINE[kind] || 'reminder'] };
}
// I: during a pause the client chose (or a finish by choice), optional check-ins, reminders and nudges stop; what they
// asked for (QK's reply to their message, a change QK made to their plan) still arrives.
export function pausedByChoice(p, day) {
  const z = p?.care?.paused;
  return !!z && (z.kind === 'finished' || !z.until || String(z.until) >= day);
}
const today = (now = Date.now(), tz = 'Asia/Karachi') => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(now); // YYYY-MM-DD

/**
 * Who gets what today. Pure, so it's unit tested.
 * profiles: [{ id, name, next_checkin, notify, last_food }], subs: [{ client_id, endpoint, last_sent, last_nudge }],
 * plans: [{ client_id, note, updated_at, notified_at }]. Returns [{ sub, kind, msg }].
 * The budget: at most one notification per client per day; QK's plan update beats a check-in beats a nudge;
 * nudges only for clients who chose them ('normal'), at most weekly, after 3 days without logging food,
 * never on a check-in day; 'off' gets nothing.
 */
export function plan({ profiles, subs, plans, day }) {
  const byClient = new Map(), P = new Map(profiles.map(p => [p.id, p]));
  for (const s of subs) (byClient.get(s.client_id) || byClient.set(s.client_id, []).get(s.client_id)).push(s);
  const first = id => (P.get(id)?.name || '').split(' ')[0];
  const want = new Map(); // client → { kind, msg } (the most important one only)
  const offer = (id, kind, msg) => { const rank = { plan: 4, checkin: 3, lapse: 2, nudge: 1 }; if (!want.has(id) || rank[kind] > rank[want.get(id).kind]) want.set(id, { kind, msg }); };
  for (const c of plans) if (!(c.notified_at && c.notified_at >= c.updated_at))
    offer(c.client_id, 'plan', { title: 'QK updated your diet plan', body: c.note || 'Open Food to see your new amounts.', url: './?tab=food', tag: 'qk-plan' });
  for (const p of profiles) {
    if (p.notify === 'off') continue;
    // Once per due date: a client who stopped opening the app isn't reminded every day forever.
    // 20 Dec 2026 (decision I): no check-in reminder during a pause the client chose (the plan update still goes).
    const held = pausedByChoice(p, day);
    const checkin = !held && p.next_checkin && p.next_checkin <= day && !(byClient.get(p.id) || []).every(s => s.last_checkin_for === p.next_checkin);
    if (checkin) offer(p.id, 'checkin', { title: `Check-in day${first(p.id) ? ', ' + first(p.id) : ''}`, body: 'Weigh yourself before breakfast and enter it in Food. The app will read your last few weeks and suggest your next step.', url: './?tab=food', tag: 'qk-checkin' });
    const quiet = p.last_food ? Math.floor((Date.parse(day) - Date.parse(p.last_food)) / 864e5) : null;
    const lastNudge = (byClient.get(p.id) || []).map(s => s.last_nudge).filter(Boolean).sort().pop();
    const lapse = lapseMsg(p, day);
    if (lapse) offer(p.id, 'lapse', lapse);
    // 19 Dec 2026 (follow-up Phase 7): the quiet-days nudge is inactivity outreach, so a chosen pause still running (no
    // end date, or ending today or later) or a finish by choice gets none. profiles.care.paused is the phone's own
    // pause (js/dash.js careSummary); an older phone without it sends no care.paused and is nudged as before.
    const paused = held;
    if (!paused && nudgeDue({ level: p.notify || 'essential', daysSinceFood: quiet, lastNudge, checkinToday: checkin, today: day }))
      offer(p.id, 'nudge', { title: `Hi${first(p.id) ? ' ' + first(p.id) : ''}, QK here`, body: 'Snap your next meal when you get a moment. One photo keeps your week on track.', url: './?tab=food', tag: 'qk-nudge' });
  }
  const out = [];
  for (const [id, w] of want) {
    if (P.get(id)?.notify === 'off') continue; // Off means off, plan updates included
    for (const s of byClient.get(id) || []) if (s.last_sent !== day) out.push({ sub: s, kind: w.kind, client: id, msg: forLockScreen(w.msg, w.kind, P.get(id)), due: P.get(id)?.next_checkin || null });
  }
  return out;
}

// Even previously synced clients can have an old ifStopped value. Do not notify from it.
export function lapseMsg() { return null; }

/** The coach's broadcasts not yet pushed: one notification per phone. Skips clients who turned notifications off
 *  (they still see it in the app). messages: [{ id, client_id, title, body }]. */
// 20 Dec 2026: a reply to the client's own message (reply: true) is something they asked for and still arrives during
// a pause; a broadcast does not (they still see it in the app). Both are generic on the lock screen unless chosen (H).
export function broadcastJobs({ messages = [], subs = [], profiles = [], day = today() }) {
  const P = new Map(profiles.map(p => [p.id, p])), out = [];
  for (const m of messages) {
    const p = P.get(m.client_id);
    if (p?.notify === 'off') continue;
    if (!m.reply && pausedByChoice(p, day)) continue;
    const kind = m.reply ? 'reply' : 'broadcast';
    for (const s of subs) if (s.client_id === m.client_id) out.push({ sub: s, kind: 'broadcast', client: m.client_id, id: m.id, msg: forLockScreen({ title: m.title || 'QK', body: m.body, url: './', tag: 'qk-b' + m.id }, kind, p) });
  }
  return out;
}

/** Reported photos and comments (friends, 1 Jan 2027): tell each moderator's phones, once per report and again a day later
 *  while it still waits. The server says who is due (club_friend_alerts). The words give nothing away, whatever previews
 *  the person chose. A moderator counts as told only when a phone was reached. */
export async function reportAlerts({ rpc, get, push, drop }) {
  let due; try { due = await rpc('club_friend_alerts'); } catch (e) { if (e.status === 404) return { sent: 0 }; throw e; } // friends is not on this server
  if (!due?.length) return { sent: 0 };
  const ids = due.map(d => d.user_id).join(','), [subs, off] = await Promise.all([get(`/rest/v1/push_subs?client_id=in.(${ids})&select=*`), get(`/rest/v1/profiles?id=in.(${ids})&notify=eq.off&select=id,notify`)]);
  const quiet = new Set(off.filter(p => p.notify === 'off').map(p => p.id)), who = new Set(); let sent = 0;
  for (const d of due) if (!quiet.has(d.user_id)) for (const s of subs) if (s.client_id === d.user_id) {
    const st = await push(s, { title: LOCK_TITLE, body: 'Something needs a quick look. Open Shred to see it.', url: './coach.html#reports', tag: 'qk-mod' });
    if (st === 404 || st === 410) await drop(s.endpoint); else if (st >= 200 && st < 300) { sent++; who.add(d.user_id); }
  }
  if (who.size) await rpc('club_friend_alerted', { who: [...who] });
  return { sent };
}

async function main() {
  for (const k of ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY']) if (!E[k]) { console.log(`Not set up yet (${k} missing): nothing sent.`); return; }
  const base = E.SUPABASE_URL.replace(/\/$/, ''), H = { apikey: E.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${E.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' };
  const get = async path => { const r = await fetch(base + path, { headers: H }); if (!r.ok) throw new Error(`${path}: HTTP ${r.status} ${await r.text()}`); return r.json(); };
  const patch = (path, body) => fetch(base + path, { method: 'PATCH', headers: { ...H, Prefer: 'return=minimal' }, body: JSON.stringify(body) });
  const day = today(Date.now(), E.PUSH_TZ || 'Asia/Karachi');
  const [profiles, subs, plans] = await Promise.all([
    // push_detail comes with 20261220_account_privacy.sql; on an older server the column is missing, so ask without it
    // (everyone then gets the generic lock-screen line, the safe default).
    get('/rest/v1/profiles?role=eq.client&select=id,name,next_checkin,notify,last_food,last_train,lapse_sent,care,push_detail')
      .catch(() => get('/rest/v1/profiles?role=eq.client&select=id,name,next_checkin,notify,last_food,last_train,lapse_sent,care')),
    get('/rest/v1/push_subs?select=*'),
    get('/rest/v1/coach_plans?select=client_id,note,updated_at,notified_at'),
  ]);
  const vapid = { publicKey: E.VAPID_PUBLIC_KEY, privateKey: E.VAPID_PRIVATE_KEY, subject: E.VAPID_SUBJECT || 'mailto:coach@shredbyqk.app' };
  // Broadcasts first (every run); the daily reminders only on the morning and evening runs.
  const msgs = await get('/rest/v1/messages?kind=eq.broadcast&pushed_at=is.null&select=id,client_id,title,body&limit=5000').catch(() => []);
  // QK's chat replies the client hasn't seen: one "QK replied" per client (the latest), sent within the hour.
  const replies = await get('/rest/v1/chats?sender=eq.coach&pushed_at=is.null&read_at=is.null&order=created_at.desc&select=id,client_id,body&limit=2000').catch(() => []);
  const latest = [...new Map(replies.map(r => [r.client_id, r])).values()].reverse();
  const bjobs = broadcastJobs({ messages: [...msgs, ...latest.map(r => ({ id: 'c' + r.id, client_id: r.client_id, title: 'QK replied', body: r.body.slice(0, 140), reply: true }))], subs, profiles, day });
  const ra = await reportAlerts({ get,
    rpc: async (n, a = {}) => { const r = await fetch(`${base}/rest/v1/rpc/${n}`, { method: 'POST', headers: H, body: JSON.stringify(a) }); if (!r.ok) throw Object.assign(new Error(`${n}: HTTP ${r.status}`), { status: r.status }); const t = await r.text(); return t ? JSON.parse(t) : null; },
    push: (s, m) => send(s, m, vapid).catch(e => { console.warn(e.message); return 0; }),
    drop: ep => fetch(`${base}/rest/v1/push_subs?endpoint=eq.${encodeURIComponent(ep)}`, { method: 'DELETE', headers: H }) })
    .catch(e => { console.error('report alerts:', e.message); process.exitCode = 1; return { sent: 0 }; }); // the other notifications still go
  if (ra.sent) console.log(`${ra.sent} report alerts sent.`);
  const jobs = E.PUSH_ONLY === 'broadcasts' ? [] : plan({ profiles, subs, plans, day });
  let sent = 0, gone = 0;
  for (const j of bjobs) {
    const st = await send(j.sub, j.msg, vapid).catch(e => { console.warn(e.message); return 0; });
    if (st === 404 || st === 410) { gone++; await fetch(`${base}/rest/v1/push_subs?endpoint=eq.${encodeURIComponent(j.sub.endpoint)}`, { method: 'DELETE', headers: H }); }
    else if (st >= 200 && st < 300) sent++;
  }
  if (msgs.length) await patch(`/rest/v1/messages?id=in.(${msgs.map(m => m.id).join(',')})`, { pushed_at: new Date().toISOString() });
  if (replies.length) await patch(`/rest/v1/chats?id=in.(${replies.map(m => m.id).join(',')})`, { pushed_at: new Date().toISOString() });
  for (const j of jobs) {
    const st = await send(j.sub, j.msg, vapid).catch(e => { console.warn(e.message); return 0; });
    if (st === 404 || st === 410) { gone++; await fetch(`${base}/rest/v1/push_subs?endpoint=eq.${encodeURIComponent(j.sub.endpoint)}`, { method: 'DELETE', headers: H }); continue; }
    if (st >= 200 && st < 300) { sent++; j.ok = true; await patch(`/rest/v1/push_subs?endpoint=eq.${encodeURIComponent(j.sub.endpoint)}`, { last_sent: day, ...(j.kind === 'nudge' ? { last_nudge: day } : {}), ...(j.kind === 'checkin' ? { last_checkin_for: j.due } : {}) }); }
  }
  // A plan update counts as notified only if it reached at least one of the client's phones.
  for (const c of new Set(jobs.filter(j => j.kind === 'plan' && j.ok).map(j => j.client))) await patch(`/rest/v1/coach_plans?client_id=eq.${c}`, { notified_at: new Date().toISOString() });
  for (const c of new Set(jobs.filter(j => j.kind === 'lapse').map(j => j.client))) await patch(`/rest/v1/profiles?id=eq.${c}`, { lapse_sent: day });
  console.log(`${day}: ${sent} sent (${msgs.length} broadcast messages), ${gone} phones unsubscribed, ${jobs.length + bjobs.length - sent - gone} failed.`);
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.error(e); process.exit(1); });
