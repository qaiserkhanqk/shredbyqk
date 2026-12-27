// Optional AI rewording of the weekly summary: the guard and the call, with fake replies (no network, no keys).
// Run: node tests/summary-reword.test.mjs
import { guardReword, reword, numbersIn, chatEndpoint, TIMEOUT_MS, TASK } from '../js/summary-reword.js';
import { readFileSync } from 'node:fs';

let fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };

const src = ['Trained 3 of 4 planned days.', 'Protein under target on 2 of 5 logged days.', 'Walked 7,000 steps on 6 days.', 'Weight trend on track for fat loss (-0.4 kg/week).'];
const good = ['3 of 4 planned sessions done.', 'Protein came in short on 2 of the 5 days logged.', 'Hit 7000 steps on 6 days.', 'Weight is moving the right way for fat loss: -0.4 kg a week.'];

check('numbersIn: commas, decimals, ranges, unicode minus', JSON.stringify(numbersIn('7,000 steps, 6.0 h, 3-4 days, −0.4 kg, 7-day')) === JSON.stringify(['7000', '6', '3', '4', '-0.4', '7']), JSON.stringify(numbersIn('7,000 steps, 6.0 h, 3-4 days, −0.4 kg, 7-day')));
check('guard passes a faithful rewording (array or { lines })', guardReword(src, good).ok && guardReword(src, { lines: good }).ok && guardReword(src, good).lines[2] === 'Hit 7000 steps on 6 days.');
const bad = (name, reply, re) => { const g = guardReword(src, reply); check(`guard rejects: ${name}`, !g.ok && re.test(g.reason), JSON.stringify(g)); };
bad('a dropped line', good.slice(0, 3), /line count/);
bad('an added line', [...good, 'Great week overall.'], /line count/);
bad('a number not in the source', [good[0], 'Protein came in short on 3 of the 5 days logged.', good[2], good[3]], /not in the source \(3\)/);
bad('a made-up number on an otherwise fine line', [good[0], good[1], good[2], 'Weight down 0.4 kg a week, about 2 kg a month.'], /not in the source/);
bad('a number left out', ['Most planned days done.', good[1], good[2], good[3]], /left out a number/);
bad('a sign flipped', [good[0], good[1], good[2], 'Weight up 0.4 kg a week.'], /not in the source \(0.4\)/);
bad('an empty line', [good[0], '  ', good[2], good[3]], /empty/);
bad('a non-string line', [good[0], 42, good[2], good[3]], /empty/);
bad('a word we never say', [good[0], good[1], good[2], 'Guaranteed fat loss: -0.4 kg a week.'], /word we don't say/);
bad('a line far longer than its source', [good[0], good[1], good[2], 'Weight -0.4 kg a week. ' + 'x'.repeat(200)], /too long/);
bad('no lines at all', { reply: 'hi' }, /no lines/);
bad('null', null, /no lines/);
check('guard strips HTML angle brackets', guardReword(['Slept 7 h.'], ['<b>Slept 7 h</b>.']).lines?.[0] === 'bSlept 7 h/b.');

// 27 Dec 2026 (QK's AI scope): a reword may not change any fact, not only the numbers.
{ const g = (a, b) => guardReword([a], [b]);
  check('guard rejects a changed unit', !g('Weight down 0.4 kg this week.', 'Weight down 0.4 g this week.').ok && !g('Slept 6 hours a night.', 'Slept 6 minutes a night.').ok);
  check('guard rejects a changed day', !g('Trained on Monday and Friday.', 'Trained on Monday and Sunday.').ok);
  check('guard rejects a lost or added "not"', !g('Did not train legs.', 'Trained legs.').ok && !g('Trained legs twice.', 'Never trained legs twice.').ok);
  check('guard rejects a dropped limit', !g('Protein at least 120 g.', 'Protein 120 g.').ok);
  check('guard rejects under turned into over', !g('Protein under target on 2 days.', 'Protein over target on 2 days.').ok);
  check('guard still passes plain rewording', g('Protein under target on 2 of 5 logged days.', 'Protein was under target on 2 of the 5 days logged.').ok && g("Didn't log food on 2 days.", 'No food logged on 2 days.').ok); }
// The call: fake fetch replies.
const json = (body, status = 200) => async () => ({ ok: status < 300, status, json: async () => body });
let seen = null;
const spy = async (url, o) => { seen = { url, o, body: JSON.parse(o.body) }; return { ok: true, status: 200, json: async () => ({ lines: good }) }; };
const r1 = await reword(src, { endpoint: 'https://x/chat', token: 'T', fetch: spy });
check('passes: reworded lines used', r1.reworded && r1.lines[0] === good[0]);
check('request: POST to the chat endpoint, coach token, task + the lines only', seen.url === 'https://x/chat' && seen.o.method === 'POST' && seen.o.headers.Authorization === 'Bearer T' && seen.body.task === TASK && JSON.stringify(seen.body.lines) === JSON.stringify(src) && Object.keys(seen.body).length === 2);
{ await reword(src, { endpoint: 'https://x/chat', token: 'T', client: 'client-1', fetch: spy }); check('request: says whose lines they are, so the server can check that client\'s own yes', seen.body.client === 'client-1'); }
const fallback = (r, re) => r.reworded === false && JSON.stringify(r.lines) === JSON.stringify(src) && re.test(r.reason);
let r = await reword(src, { endpoint: 'https://x/chat', fetch: json({ lines: good.slice(0, 3) }) });
check('dropped line → the deterministic lines', fallback(r, /line count/), JSON.stringify(r));
r = await reword(src, { endpoint: 'https://x/chat', fetch: json({ lines: [good[0], good[1], 'Hit 8000 steps on 6 days.', good[3]] }) });
check('changed number → the deterministic lines', fallback(r, /not in the source \(8000\)/), JSON.stringify(r));
r = await reword(src, { endpoint: 'https://x/chat', fetch: json({ error: 'failed' }, 502) });
check('server error → the deterministic lines', fallback(r, /502/), JSON.stringify(r));
r = await reword(src, { endpoint: 'https://x/chat', fetch: async () => { throw new Error('offline'); } });
check('network failure → the deterministic lines', fallback(r, /call failed/), JSON.stringify(r));
r = await reword(src, { endpoint: 'https://x/chat', fetch: async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('bad json'); } }) });
check('reply not JSON → the deterministic lines', fallback(r, /call failed/), JSON.stringify(r));
let aborted = false;
const slow = (url, o) => new Promise((res, rej) => { o.signal?.addEventListener('abort', () => { aborted = true; const e = new Error('aborted'); e.name = 'AbortError'; rej(e); }); });
const t0 = Date.now();
r = await reword(src, { endpoint: 'https://x/chat', fetch: slow, timeoutMs: 60 });
check('no answer in time → the deterministic lines, request aborted', fallback(r, /no answer/) && aborted && Date.now() - t0 < 1000, JSON.stringify(r));
r = await reword(src, { endpoint: 'https://x/chat', fetch: () => new Promise(() => {}), timeoutMs: 60 });
check('a fetch that ignores the abort still falls back on time', fallback(r, /no answer/));
check('timeout is 3 seconds by default', TIMEOUT_MS === 3000);
r = await reword(src, { endpoint: '', fetch: spy });
check('no chat server → the deterministic lines, no call', fallback(r, /no chat server/));
check('chat endpoint found the way the app finds it', chatEndpoint({ endpoint: 'https://c/chat' }, { endpoint: 'https://p/food-vision' }) === 'https://c/chat' && chatEndpoint({}, { endpoint: 'https://p/food-vision' }) === 'https://p/chat' && chatEndpoint(undefined, {}) === '');

// Server side: the same guard runs before anything leaves the server.
const { rewordSummary } = await import('../tools/chat-assistant.mjs');
const out = await rewordSummary(src, { ai: async () => '```json\n' + JSON.stringify({ lines: good }) + '\n```' });
check('server: a faithful reply passes (code fences stripped)', out.lines[3] === good[3]);
let err = null; try { await rewordSummary(src, { ai: async () => JSON.stringify({ lines: [good[0], good[1], 'Hit 9000 steps.', good[3]] }) }); } catch (e) { err = e; }
check('server: a changed number is refused', /reword rejected/.test(err?.message), err?.message);
err = null; try { await rewordSummary(src, { ai: async () => 'Sure! Here you go.' }); } catch (e) { err = e; }
check('server: a reply that isn\'t JSON is refused', /not JSON/.test(err?.message), err?.message);

// No keys in the code.
const code = readFileSync(new URL('../js/summary-reword.js', import.meta.url), 'utf8');
check('no API keys in the rewording code', !/(sk-[A-Za-z0-9]{10,}|AIza[0-9A-Za-z_-]{20,}|api[_-]?key\s*[:=]\s*['"][^'"]+)/i.test(code));

if (fail) { console.log(`${fail} FAILED`); process.exit(1); }
console.log('summary-reword: all pass');
