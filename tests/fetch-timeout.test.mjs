// A fetch that gives up (reliability, 22 Dec 2026). Run: node tests/fetch-timeout.test.mjs
import { timed, LIMITS } from '../js/fetch-timeout.js';
import { lookupBarcode } from '../js/barcode.js';
import { searchFatSecret } from '../js/fatsecret.js';
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)?.slice(0, 200)}`}`); };
const never = () => new Promise(() => {}), err = async p => { try { await p; return null; } catch (e) { return e; } };
// A real fetch rejects when its signal aborts; "deaf" ignores the signal, as a stuck connection can.
const obeys = (u, o) => new Promise((_, rej) => o.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))));

let t0 = Date.now(), e = await err(timed(obeys, 60)('https://x.test/a'));
ok('a request that never answers fails with a TimeoutError', e?.name === 'TimeoutError' && e.timeout === true, e?.name);
ok('…after about the limit, not minutes', Date.now() - t0 < 1000, Date.now() - t0);
e = await err(timed(never, 60)('https://x.test/a'));
ok('…even when the connection ignores being cancelled', e?.name === 'TimeoutError');
const res = await timed(async (u, o) => ({ ok: true, url: u, method: o.method }), 60)('https://x.test/b', { method: 'POST' });
ok('a request that answers in time is passed through unchanged', res.ok && res.url === 'https://x.test/b' && res.method === 'POST');
e = await err(timed(async () => { throw new TypeError('Failed to fetch'); }, 60)('https://x.test/c'));
ok('an ordinary failure (no signal) stays what it was', e instanceof TypeError && e.message === 'Failed to fetch');
const ctl = new AbortController(); const pending = err(timed(obeys, 5000)('https://x.test/d', { signal: ctl.signal })); ctl.abort(); e = await pending;
ok('a request the app cancels itself is still an AbortError, not a time-out', e?.name === 'AbortError', e?.name);
ok('the limits are seconds, not minutes', Object.values(LIMITS).every(v => v >= 5000 && v <= 30000));

// The look-ups a member waits on use it by default: with a fetch that never answers they fail instead of hanging.
const realFetch = globalThis.fetch, realST = globalThis.setTimeout;
globalThis.fetch = obeys; globalThis.setTimeout = (f, ms, ...a) => realST(f, ms >= 5000 ? 40 : ms, ...a); // the 15 s limit, shortened for the test
t0 = Date.now(); e = await err(lookupBarcode('5000112637922'));
ok('barcode look-up: a hung request ends', e?.name === 'TimeoutError' && Date.now() - t0 < 2000, e?.name ?? 'resolved');
e = await err(searchFatSecret('https://x.test/fs', 'roti'));
ok('food search (FatSecret): a hung request ends', e == null || e?.name === 'TimeoutError', e?.name);
globalThis.fetch = realFetch; globalThis.setTimeout = realST;
console.log(`\nfetch-timeout: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
