// 13 Dec 2026 review follow-ups (coach.md C1/C2, mind.md M06): taking back a support request, the coach's "Mark as
// seen" (server ack only), "I didn't log everything" reaching the coach, and habit coverage ("logged on N of M days").
// Run: TZ=Asia/Dubai node tests/review-coach-2.test.mjs
import fs from 'node:fs';
import { askSupport, supportState, supportDelivered, supportAcknowledged, withdrawSupport, careSummary, careChips, needsYou, openSupport, ackCovers, careWithAck, clientCard } from '../js/dash.js';
import { foodDayRows } from '../js/foodsync.js';
import { weeklySummary, habitCoverage, coverageText, habitCoverageText } from '../js/weekly-summary.js';
import { habitStats } from '../js/habits.js';
import { Cloud, pushAll } from '../js/sync.js';

let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c ? '' : '  — ' + JSON.stringify(d)}`); };
const D = 864e5, NOW = new Date('2026-12-13T13:00:00').getTime();
const dk = t => { const x = new Date(t); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const iso = t => new Date(t).toISOString();

/* ---------- Taking back a request (mind.md M06) ---------- */
{
  const S = {}; askSupport(S, NOW - 600e3); supportDelivered(S, NOW - 300e3);
  ok('delivered request shows on the coach side', careSummary(S, NOW)?.support?.state === 'delivered');
  ok('take back → withdrawn, nothing goes to the coach', withdrawSupport(S, NOW) === 'withdrawn' && !careSummary(S, NOW)?.support && !careSummary(S, NOW)?.mind);
  ok('a withdrawn request is never shown as seen, even with a later server ack', supportAcknowledged(S, NOW) === 'withdrawn' && supportState(S.mindShare, NOW) === 'withdrawn');
  askSupport(S, NOW);
  ok('asking again after taking back starts a new pending request', supportState(S.mindShare, NOW) === 'pending');
}

/* ---------- "Seen" only from the server (coach.md C1) ---------- */
{
  const ms = { at: NOW - 600e3, answer: 'struggling', deliveredAt: NOW - 500e3 };
  ok('no server ack → not covered', !ackCovers(ms, null) && !ackCovers(ms, undefined) && !ackCovers(ms, 'nonsense'));
  ok('an ack from before this request does not count (an older request)', !ackCovers(ms, iso(NOW - 700e3)));
  ok('an ack at or after the request time counts', ackCovers(ms, iso(NOW - 600e3)) && ackCovers(ms, iso(NOW)));
  // The phone's sync: delivered + covering ack → acknowledged; the coach's queue then drops it and the chip says seen.
  const S = { mindShare: { ...ms } };
  if (ackCovers(S.mindShare, iso(NOW - 100e3))) supportAcknowledged(S, NOW);
  ok('phone moves to "acknowledged" only after the server ack', supportState(S.mindShare, NOW) === 'acknowledged' && careChips(careSummary(S, NOW)).includes('Asked for support (seen)'));
  // Coach side: the profile's support_ack_at marks the synced request as seen at once.
  const care = { pain: [], support: { at: NOW - 600e3, state: 'delivered' } };
  ok('careWithAck: covered → acknowledged, not open', careWithAck(care, iso(NOW))?.support.state === 'acknowledged' && !openSupport(careWithAck(care, iso(NOW))));
  ok('careWithAck: no ack or an older ack leaves it open', openSupport(careWithAck(care, null)) && openSupport(careWithAck(care, iso(NOW - 900e3))));
  ok('careWithAck: no care stays null', careWithAck(null, iso(NOW)) === null);
  const card = clientCard({ id: 'A', name: 'Asha', care, support_ack_at: iso(NOW) }, [], [], [], { now: NOW });
  ok('clientCard applies the server ack; the request leaves "Needs you"', card.care.support.state === 'acknowledged' && !needsYou([card]).some(x => x.support), card.care);
  const open = clientCard({ id: 'B', name: 'Bilal', care, support_ack_at: null }, [], [], [], { now: NOW });
  ok('clientCard without an ack keeps it first in "Needs you"', needsYou([open])[0]?.support === true);
}

/* ---------- Cloud methods ---------- */
{
  const calls = [];
  const fetch = async (url, o = {}) => { calls.push({ url, method: o.method || 'GET', body: o.body ? JSON.parse(o.body) : null });
    const body = /rpc\/ack_support/.test(url) ? JSON.stringify('2026-12-13T09:00:00+00:00') : /select=support_ack_at/.test(url) ? JSON.stringify([{ support_ack_at: '2026-12-13T09:00:00+00:00' }]) : '[]';
    return { ok: true, status: 200, text: async () => body }; };
  const c = new Cloud({ url: 'https://x.supabase.co', anonKey: 'anon', fetch, session: { access_token: 't', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'coach-1' } } });
  const at = await c.ackSupport('client-9');
  ok('coach ackSupport calls the ack_support RPC with only the client id', calls[0].url.endsWith('/rest/v1/rpc/ack_support') && calls[0].method === 'POST' && JSON.stringify(calls[0].body) === '{"cid":"client-9"}' && at === '2026-12-13T09:00:00+00:00', calls[0]);
  const a = await c.supportAck();
  ok('client supportAck reads only its own support_ack_at', calls[1].url.includes('profiles?id=eq.coach-1&select=support_ack_at') && a === '2026-12-13T09:00:00+00:00', calls[1]);
}

/* ---------- "I didn't log everything" reaches the coach (coach.md C2) ---------- */
{
  const k0 = dk(NOW), k1 = dk(NOW - D);
  const S = { food: { log: [{ at: NOW - D, meal: 'Lunch', name: 'Daal', kcal: 300, protein: 12 }, { at: NOW, meal: 'Breakfast', name: 'Eggs', kcal: 400, protein: 25 }], incomplete: { [k1]: true } } };
  const rows = foodDayRows('u', S, NOW);
  ok('food rows carry incomplete (marked day true, others false)', rows.find(r => r.at === k1)?.incomplete === true && rows.find(r => r.at === k0)?.incomplete === false && rows.every(r => typeof r.incomplete === 'boolean'), rows.map(r => [r.at, r.incomplete]));
  // The coach's summary never reads a marked day as complete, even when its calories look like a whole day.
  const food = [0, 1, 2, 3].map(i => ({ at: dk(NOW - i * D), kcal: 1900, protein: 40, items: [{ meal: 'Lunch' }, { meal: 'Dinner' }], incomplete: i === 0 }));
  const s = weeklySummary({ name: 'A', food, target: { kcal: 2000, protein: 140 } }, { now: NOW });
  const pl = s.lines.find(l => l.id === 'protein');
  ok('weekly summary: a row with incomplete=true is left out of complete days', pl && /on 3 of 3 logged days/.test(pl.text), s.lines.map(l => l.text));
  // pushAll: a server without the column still gets the food days (sent again without it).
  const sent = [];
  const cloud = { uid: 'u', upsert: async (t, r) => { if (t === 'food_days' && r.some(x => 'incomplete' in x)) throw new Error("Could not find the 'incomplete' column of 'food_days'"); sent.push([t, r]); }, updateMe: async () => {}, deleteRehab: async () => {}, sendMenus: async () => {} };
  const want = foodDayRows('u', S).length;   // counted before the send: see the 22 Dec 2026 note below
  await pushAll(cloud, { ...S, profile: {} });
  // 22 Dec 2026: this check read `r.length === 8`, true only while the fixture's two days (12 and 13 Dec) sat inside
  // pushAll's 8-day window, which follows the real clock. From 21 Dec the two older days are sent as well (10 rows), so
  // the check failed with the sync still right. It now asks for every row the first attempt would have sent (the same
  // foodDayRows call, same clock, counted before the send marks the older days as sent), never fewer than the 8-day window, all without the column.
  ok('older server without food_days.incomplete: days still sync without it', want >= 8 && sent.some(([t, r]) => t === 'food_days' && r.length === want && r.every(x => !('incomplete' in x))), [want, sent.map(([t, r]) => [t, r.length])]);
}

/* ---------- Habit coverage (mind.md M06): unknown days never count as missed ---------- */
{
  const list = [{ id: 'walk', kind: 'custom', label: 'Walk after dinner', since: dk(NOW - 20 * D) }];
  const log = { [dk(NOW - D)]: { walk: true }, [dk(NOW - 2 * D)]: { walk: true } };
  const st = habitStats(list, log, { now: NOW });
  const cov = habitCoverage(st);
  ok('coverage counts only days with a tick or reading', cov && cov.m === 7 && cov.n === st.per[0].observed && cov.n < 7, { cov, per: st.per[0] });
  ok('text: "logged on N of M days"', coverageText(cov) === `logged on ${cov.n} of 7 days` && habitCoverageText(st.per[0]) === `logged on ${st.per[0].observed} of 7 days`);
  const s = weeklySummary({ name: 'A', habitStats: st }, { now: NOW }), hl = s.lines.find(l => l.id === 'habits');
  ok('weekly summary line shows coverage beside the rate', hl && new RegExp(`\\(${st.rate}%\\), logged on ${cov.n} of 7 days[,.]`).test(hl.text), hl?.text);
  ok('unknown days are not misses: 2 done of 2 known is not a warning', hl.level === 'good', hl);
  ok('days logged fact behind the line', hl.facts.some(f => f[0] === 'Days logged' && f[1] === `${cov.n} of 7`));
  ok('older stats without day states: no coverage guessed', habitCoverage({ per: [{ label: 'x', done: 1, possible: 7 }] }) === null && coverageText(null) === '');
}

/* ---------- Server: additive, coach-only ack, client cannot set it ---------- */
{
  const sql = fs.readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
  ok('schema: support_ack_at added idempotently before protect_profile reads it', /add column if not exists support_ack_at timestamptz/.test(sql) && sql.indexOf('support_ack_at timestamptz') < sql.indexOf('create or replace function public.protect_profile'));
  ok('schema: a client cannot set support_ack_at (protect_profile keeps the old value)', /new\.support_ack_at := old\.support_ack_at/.test(sql));
  const fn = sql.slice(sql.indexOf('function public.ack_support'), sql.indexOf('grant execute on function public.ack_support'));
  ok('schema: ack_support is for the caller\'s own clients only, with an open request', /security definer/.test(fn) && /is_my_client\(cid\)/.test(fn) && /no open support request/.test(fn));
  ok('schema: ack_support not callable by anon', /revoke execute on function public\.ack_support\(uuid\) from public, anon/.test(sql));
  ok('schema: food_days.incomplete added idempotently', /alter table public\.food_days add column if not exists incomplete boolean/.test(sql));
}

console.log(`\nreview-coach-2: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
