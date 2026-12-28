// A request that hangs must time out, and a failed sync must retry with back-off (reliability, 22 Dec 2026:
// docs/roadmap/reliability.md). Before this, Cloud.req (js/sync.js) waited for ever on a connection that never
// answered: js/app.js kept its "syncing" flag up, so nothing synced again until the app was reloaded.
// Run: node tests/sync-timeout.test.mjs
import { Cloud } from '../js/sync.js';
import { makeRetry } from '../js/sync-retry.js';
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)?.slice(0, 300)}`}`); };
const reply = (status, body) => ({ ok: status < 400, status, text: async () => (body == null ? '' : JSON.stringify(body)) });
const session = { access_token: 'A', refresh_token: 'R', expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: 'u1' } };
const within = (p, ms) => Promise.race([p.then(v => ({ v }), e => ({ e })), new Promise(r => setTimeout(() => r({ hung: true }), ms))]);

// --- 1. A fetch that never answers.
{
  let aborted = 0, calls = 0;
  const hang = (url, o) => new Promise((_, rej) => { calls++; o.signal?.addEventListener('abort', () => { aborted++; rej(Object.assign(new Error('aborted'), { name: 'AbortError' })); }); });
  const c = new Cloud({ url: 'https://x.test', anonKey: 'anon', fetch: hang, session, timeoutMs: 60 });
  const r = await within(c.req('/rest/v1/profiles'), 1500);
  ok('a request that never answers is given up after the time limit', !r.hung && !!r.e, r);
  ok('…with an error that says it timed out', r.e?.name === 'TimeoutError' && r.e.timeout === true && /timed out/i.test(r.e.message), r.e && { name: r.e.name, m: r.e.message });
  ok('…and the hung request itself is cancelled', aborted === 1);
  // Straight after a time-out the link is assumed dead for a moment: the next requests of the same sync fail at once
  // instead of each waiting the full limit (a sync is some thirty requests in a row).
  const t = Date.now(), r2 = await within(c.req('/rest/v1/profiles'), 1500);
  ok('…the next request fails at once instead of waiting again', r2.e?.timeout === true && Date.now() - t < 40 && calls === 1, { ms: Date.now() - t, calls });
  await new Promise(r => setTimeout(r, 140));
  const r3 = await within(c.req('/rest/v1/profiles'), 1500);
  ok('…and after a short pause requests are tried again', calls === 2 && r3.e?.timeout === true, calls);
}
// --- 2. A body that never finishes (headers arrived, text() hangs).
{
  const c = new Cloud({ url: 'https://x.test', anonKey: 'anon', session, timeoutMs: 60, fetch: async (u, o) => ({ ok: true, status: 200, text: () => new Promise((_, rej) => o.signal?.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })))) }) });
  const r = await within(c.req('/rest/v1/profiles'), 1500);
  ok('an answer whose body never finishes also times out', r.e?.timeout === true, r);
}
// --- 3. Normal answers, errors and the caller's own cancel are unchanged.
{
  const c = new Cloud({ url: 'https://x.test', anonKey: 'anon', session, timeoutMs: 200, fetch: async (u, o) => (u.includes('bad') ? reply(500, { message: 'boom' }) : reply(200, [{ id: 1 }])) });
  ok('a normal answer is returned as before', (await c.req('/rest/v1/profiles'))?.[0]?.id === 1);
  const r = await within(c.req('/rest/v1/bad'), 500);
  ok('a server error keeps its status and message', r.e?.status === 500 && r.e.message === 'boom' && !r.e.timeout);
  const ac = new AbortController();
  const slow = new Cloud({ url: 'https://x.test', anonKey: 'anon', session, timeoutMs: 5000, fetch: (u, o) => new Promise((_, rej) => { const stop = () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })); if (o.signal.aborted) stop(); else o.signal.addEventListener('abort', stop); }) }); // like the real fetch: an already-cancelled request fails at once
  const p = within(slow.req('/rest/v1/profiles', { signal: ac.signal }), 1000); ac.abort();
  const r4 = await p;
  ok('a request the screen cancelled is still an AbortError, not a time-out', r4.e?.name === 'AbortError' && !r4.e.timeout, r4.e && r4.e.name);
  ok('…and it does not block the next request', (await within(c.req('/rest/v1/profiles'), 500)).v?.[0]?.id === 1);
  ok('the default limit is 25 seconds', new Cloud({ url: 'https://x.test', anonKey: 'a' }).timeoutMs === 25000);
}
// --- 4. Back-off: a failed sync is tried again later, each wait longer, never hammering, and it stops on success.
{
  const timers = []; let now = 0, runs = 0;
  const R = makeRetry({ run: () => { runs++; }, base: 20e3, max: 300e3, jitter: () => 0, setTimer: (fn, ms) => { const t = { fn, at: now + ms, ms }; timers.push(t); return t; }, clearTimer: t => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); } });
  const fire = () => { const t = timers.shift(); now = t.at; t.fn(); };
  R.failed(); ok('first failure: one retry in 20 s', timers.length === 1 && timers[0].ms === 20e3, timers.map(t => t.ms));
  R.failed(); ok('a second failure report before it fires does not add a second timer', timers.length === 1);
  fire(); ok('the retry runs the sync once', runs === 1);
  const waits = [];
  for (let i = 0; i < 6; i++) { R.failed(); waits.push(timers[0].ms); fire(); }
  ok('each wait is longer, up to five minutes', JSON.stringify(waits) === JSON.stringify([40e3, 80e3, 160e3, 300e3, 300e3, 300e3]), waits);
  R.failed(); R.ok();
  ok('a success cancels the waiting retry and starts over', timers.length === 0 && R.attempts() === 0);
  R.failed(); ok('…so the next failure waits 20 s again', timers[0]?.ms === 20e3);
  R.stop(); ok('stop() cancels it (sign-out, delete all my data)', timers.length === 0);
  const J = makeRetry({ run() {}, base: 20e3, max: 300e3, jitter: () => 0.5, setTimer: (fn, ms) => { waits.push(ms); return 1; }, clearTimer() {} });
  J.failed(); ok('waits are spread a little so phones do not all retry together', waits.at(-1) === 22e3, waits.at(-1));
}
console.log(`\nsync-timeout: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
