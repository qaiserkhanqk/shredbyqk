// Two copies of the app writing the same phone storage (pre-launch review, 20 Dec 2026, store-overwrite.md).
// js/store.js save() used to write the whole app state from this tab's copy, so whichever tab saved last silently
// replaced what the other tab had just saved. This test drives the real app in two tabs of one browser profile:
//   1. both tabs open the same workout; tab A ticks set 1, tab B (which never reloaded) ticks set 2: both sets must be
//      in storage, and tab A must see B's set without a reload (the storage event);
//   2. a write that lands while a tab is starting up: tab C loads the state as it was just before tab A logged a set
//      (simulated by handing C's first read the older copy), then C saves: A's set must still be there;
//   3. never across accounts: storage now belongs to another account; tab A's next save must not write its person's
//      records back over it, nor mix the two.
// Run: NODE_PATH=<playwright> node tests/store-twotab.cjs
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
const KEY = 'shred_qk_v1';
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const errs = [], page = async () => { const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };
  const A = await page();
  const stored = () => A.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
  const openWorkout = async p => { await p.click('[data-tab="today"]').catch(() => {}); await p.waitForTimeout(400); await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(1200); };
  const tick = async (p, k, n) => { await p.click(`#wlList .wl-row[data-wlk="${k}"][data-wln="${n}"] [data-wltick]`); await p.waitForTimeout(500); };
  // The next set not yet ticked in that tab (any exercise): a workout has only a few rows per exercise.
  const tickNext = async p => { await p.click('#wlList .wl-row:not(.done) [data-wltick]'); await p.waitForTimeout(500); };
  const sets = S => S.sessions.filter(s => s.manual && !s.demo).length;
  try {
    await A.goto('https://shred.local/'); await A.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await A.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(A); await A.waitForTimeout(400); }
    await A.waitForFunction(k => localStorage.getItem(k), KEY, { timeout: 20000 });
    await A.evaluate(k => { // same set-up as tests/worklog-ui.cjs: Mass Monster, quick logging, no check-in
      const S = JSON.parse(localStorage.getItem(k)), t = Date.now() - 5 * 864e5;
      S.program = { id: 'massMonster', start: t, blockStart: t, block: 1, log: [], days: 4 };
      S.prefs = { ...(S.prefs || {}), checkin: false, logMode: 'quick' }; S.prog = { ...(S.prog || {}), skipDrills: true };
      S.ownerUid = 'client-a';
      localStorage.setItem(k, JSON.stringify(S));
    }, KEY);
    await A.reload(); await A.waitForTimeout(1500);
    const B = await page(); await B.goto('https://shred.local/'); await B.waitForTimeout(1500);
    await openWorkout(A); await openWorkout(B);
    // 29 Dec 2026: the day now opens with McGill's Big 3 (two sets), so this follows the first weighted lift with three sets.
    const k = await A.evaluate(() => [...document.querySelectorAll('#wlList .wl-row[data-wln="3"]')].find(r => r.querySelector('[data-wlf="kg"]')).dataset.wlk);

    // 1. Two open tabs, each logs a set.
    await tick(A, k, 1);
    check('tab A logged set 1', (await stored()).sessions.filter(s => s.ex === k).length === 1);
    await tick(B, k, 2);
    let S = await stored(), mine = S.sessions.filter(s => s.ex === k);
    check('after tab B logs set 2, both sets are kept (B did not overwrite A\'s set)', mine.length === 2, JSON.stringify(mine.map(s => s.reps)));
    const inA = await A.evaluate(() => new Promise(r => setTimeout(r, 300)).then(() => document.querySelectorAll('#wlList .wl-row.done').length));
    await tick(A, k, 3);
    S = await stored(); mine = S.sessions.filter(s => s.ex === k);
    check('tab A, which never reloaded, keeps B\'s set when it saves again (3 sets)', mine.length === 3, `${mine.length} sets; A showed ${inA} done rows`);

    // 2. A write lands while another tab is starting up.
    const before = await A.evaluate(k => localStorage.getItem(k), KEY);
    await tickNext(A);
    const nBefore = sets(await stored());
    const C = await c.newPage(); C.on('pageerror', e => errs.push(e.message));
    await C.addInitScript(([k, old]) => { // C's first read of the app state gets the copy from just before A's set
      const g = Storage.prototype.getItem; let first = true;
      Storage.prototype.getItem = function (key) { if (first && key === k && this === window.localStorage) { first = false; return old; } return g.call(this, key); };
    }, [KEY, before]);
    await C.goto('https://shred.local/'); await C.waitForTimeout(2000);
    await C.click('[data-tab="today"]').catch(() => {}); await C.waitForTimeout(400);
    await C.evaluate(() => document.querySelector('#planStart').click()); await C.waitForTimeout(1200);
    await tickNext(C); // a save from C is guaranteed even if start-up itself did not save
    S = await stored();
    check('a tab that loaded just before another tab\'s write keeps that write when it saves', sets(S) === nBefore + 1, `${nBefore} before, ${sets(S)} after`);
    await C.close();

    // 3. Never across accounts.
    const B2 = B; await B2.evaluate(k => { // as if B deleted the data and another person signed in and logged one set
      const t = Date.now(); localStorage.setItem(k, JSON.stringify({ ownerUid: 'client-b', profile: { name: '' }, sessions: [{ at: t, ex: 'squat', name: 'Squat', reps: 7, manual: true }], prefs: { checkin: false } }));
    }, KEY);
    await A.waitForTimeout(500);
    await A.evaluate(() => document.querySelector('#wlList .wl-row:not(.done) [data-wltick]')?.click()); await A.waitForTimeout(600);
    S = await stored();
    check('another account\'s data is not overwritten by tab A', S.ownerUid === 'client-b' && S.sessions.length === 1 && S.sessions[0].reps === 7, JSON.stringify({ owner: S.ownerUid, n: S.sessions?.length }));
    check('tab A\'s person\'s records are not mixed into the other account', !S.sessions.some(s => s.ex === k) && !S.program, JSON.stringify(S.sessions?.map(s => s.ex)));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran without throwing', false, e.stack); }
  await b.close(); console.log(fails ? `store-twotab: ${fails} FAILED` : 'store-twotab: all pass'); process.exitCode = fails ? 1 : 0;
})();
