// Coach messages on the phone (js/coachinbox.js) and the read/delivered receipts (js/sync.js), follow-up brief
// 19 Dec 2026, Phase 4. Synthetic accounts. Run: TZ=Asia/Dubai node tests/coachinbox.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as I from '../js/coachinbox.js';
import { Cloud } from '../js/sync.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const T = Date.parse('2026-12-19T10:00:00+04:00');
const row = (id, body, extra = {}) => ({ id, kind: 'cheer', title: null, body, created_at: new Date(T - (10 - id) * 6e4).toISOString(), ...extra });

// Received → available → displayed → read, kept apart.
const S = {};
ok(I.receive(S, null, [row(1, 'a')]).length === 0 && !S.coachInbox, 'no account: nothing stored');
const fresh = I.receive(S, 'A', [row(1, 'Good squats'), row(2, 'Knee check Friday', { kind: 'broadcast', title: 'Physio' })], T);
ok(fresh.length === 2 && I.items(S, 'A').length === 2, 'received and available');
ok(I.items(S, 'A')[0].id === 2, 'newest first in the list');
ok(I.due(S, 'A').map(i => i.id).join() === '1,2', 'oldest first for pop-ups');
ok(I.unread(S, 'A').length === 2 && I.items(S, 'A').every(i => i.gotAt && !i.shownAt && !i.readAt), 'received is not shown and not read');
ok(I.pendingAcks(S, 'A').length === 0, 'fetching queues no read receipt');
ok(I.shown(S, 'A', 1, T + 1) && !I.shown(S, 'A', 1, T + 2) && I.due(S, 'A').map(i => i.id).join() === '2', 'displayed once');
ok(I.unread(S, 'A').length === 2 && I.pendingAcks(S, 'A').length === 0, 'displayed is still not read');
// Duplicate delivery: the server keeps returning unread rows until they are read.
ok(I.receive(S, 'A', [row(1, 'Good squats'), row(2, 'Knee check Friday')], T + 5).length === 0 && I.items(S, 'A').length === 2, 'same message fetched again is stored once');
ok(I.items(S, 'A').find(i => i.id === 1).shownAt === T + 1, 'refetch keeps what the phone knew');
// Read only on the member's action; the receipt counts only once the server took it.
ok(I.markRead(S, 'A', [1], T + 10).join() === '1' && I.markRead(S, 'A', [1], T + 11).length === 0, 'marked read once');
ok(I.pendingAcks(S, 'A').join() === '1', 'receipt queued');
I.acked(S, 'A', [1], T + 20); ok(I.pendingAcks(S, 'A').length === 0 && I.items(S, 'A').find(i => i.id === 1).ackAt === T + 20, 'receipt confirmed');
ok(I.markRead(S, 'A', [2], T + 30) && I.items(S, 'A').find(i => i.id === 2).shownAt === T + 30, 'read implies displayed');
// Delivered receipts.
ok(I.pendingDelivered(S, 'A').join() === '1,2' || I.pendingDelivered(S, 'A').join() === '2,1', 'server not yet told delivered');
I.deliveredSent(S, 'A', [1, 2]); ok(I.pendingDelivered(S, 'A').length === 0, 'told once');

// Accounts: another account never sees or inherits the first one's messages.
ok(I.items(S, 'B').length === 0 && I.unread(S, 'B').length === 0 && I.due(S, 'B').length === 0, 'B sees nothing of A');
ok(!I.shown(S, 'B', 2) && I.markRead(S, 'B', [2]).length === 0, 'B cannot mark A\'s messages');
I.receive(S, 'B', [row(9, 'For B')], T + 40);
ok(S.coachInbox.uid === 'B' && I.items(S, 'B').map(i => i.id).join() === '9' && I.items(S, 'A').length === 0, 'B signing in drops A\'s stored messages');
I.forget(S); ok(!S.coachInbox && I.items(S, 'B').length === 0, 'sign-out forgets');

// Bounded: unread messages are never dropped; read ones beyond KEEP go.
const big = {}; I.receive(big, 'A', Array.from({ length: I.KEEP + 10 }, (_, k) => row(k + 1, 'm' + k)), T);
I.markRead(big, 'A', Array.from({ length: I.KEEP + 5 }, (_, k) => k + 1), T);
I.receive(big, 'A', [row(500, 'new')], T + 1);
ok(I.items(big, 'A').length === I.KEEP && I.unread(big, 'A').length === 6, `kept ${I.KEEP}, every unread kept`);
ok(I.receive({}, 'A', [{ id: 'x', body: 'b' }, { id: 3 }, null]).length === 0, 'bad rows ignored');
ok(I.receive({}, 'A', [row(4, 'x'.repeat(900), { title: 'y'.repeat(200) })])[0].body.length === 500, 'text bounded');

// Coach dashboard wording never claims more than the server knows.
ok(I.coachStatus({ read_at: 'x', delivered_at: 'y' }).key === 'read', 'read');
ok(I.coachStatus({ read_at: null, delivered_at: 'y' }).text === 'Delivered, not read yet', 'delivered is not read');
ok(I.coachStatus({ read_at: null, delivered_at: null }).text === 'Sent, not on their phone yet', 'sent');
ok(I.coachStatus({ read_at: null }).text === 'Sent, not read yet', 'old server (no delivered_at column): no delivery claim');

// js/sync.js: receipts go to the right rows; an old server without delivered_at is detected once.
const calls = []; let mode = 'ok';
const fake = async (url, o) => { calls.push({ url, ...o }); if (mode === 'old' && /delivered_at/.test(o.body || '')) return new Response(JSON.stringify({ code: 'PGRST204', message: 'no column' }), { status: 400 }); if (mode === 'down') throw new TypeError('Failed to fetch'); return new Response(null, { status: 204 }); };
const c = new Cloud({ url: 'https://x.test', anonKey: 'k', fetch: fake, session: { access_token: 't', refresh_token: 'r', expires_at: Date.now() / 1000 + 3600, user: { id: 'A' } } });
ok(await c.delivered([1, 2]) === true && /messages\?id=in\.\(1,2\)&delivered_at=is\.null$/.test(calls[0].url) && JSON.parse(calls[0].body).delivered_at && !('read_at' in JSON.parse(calls[0].body)), 'delivered sets only delivered_at, only where empty');
mode = 'old'; ok(await c.delivered([3]) === false && c.noDelivered === true, 'old server: detected');
const before = calls.length; ok(await c.delivered([4]) === false && calls.length === before, 'old server: not asked again');
mode = 'down'; const c2 = new Cloud({ url: 'https://x.test', anonKey: 'k', fetch: fake, session: c.session });
await assert.rejects(c2.delivered([5])); n++; // no connection: the caller keeps it queued
mode = 'ok'; await c.markRead([7]); ok(JSON.parse(calls.at(-1).body).read_at && /id=in\.\(7\)/.test(calls.at(-1).url), 'read receipt only for the ids given');
ok(await c.delivered([]) === false, 'nothing to tell');

// The app no longer sends read_at on fetch (the defect): markRead is only called from the read-receipt path.
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const uses = [...app.matchAll(/cloud\.markRead\(/g)].length;
ok(uses === 1 && /async function sendReadReceipts[\s\S]{0,200}cloud\.markRead\(ids\)/.test(app), 'markRead called once, from sendReadReceipts');
ok(!/cloud\.unread\(\);[\s\S]{0,400}cloud\.markRead/.test(app), 'no read receipt straight after the fetch');
// Migration: additive, grants only the two receipt columns, with a rollback.
const mig = fs.readFileSync(new URL('../supabase/migrations/20261219_message_delivery.sql', import.meta.url), 'utf8');
ok(/add column if not exists delivered_at timestamptz/.test(mig) && /grant update \(read_at, delivered_at\) on public\.messages to authenticated/.test(mig) && !/drop /i.test(mig.replace(/--.*$/gm, '')), 'migration additive, column grant only');
ok(fs.existsSync(new URL('../supabase/migrations/rollback/20261219_message_delivery_down.sql', import.meta.url)), 'rollback file');
ok(/'js\/coachinbox\.js'/.test(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8')), 'offline: in the app shell');
console.log(`coach inbox: all pass (${n})`);
