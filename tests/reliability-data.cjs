// Reliability: what the member keeps when things go wrong (22 Dec 2026, docs/roadmap/reliability.md).
// Drives the real app in a real browser through the ways saved or typed data could be lost:
//   1. double taps: a set, a "trained without the app" check-in and a meal are each logged once;
//   2. typed text: what was typed in a text box survives a reload and is offered back (js/drafts.js);
//   3. the phone refuses to save (storage full, private mode): said once, nothing already saved is damaged, the app
//      carries on, and the changes are saved when the phone allows it again;
//   4. an uncaught error: one short notice with Reload and Close, at most once a session, the app stays usable, and
//      the record kept on the phone holds no names, numbers or addresses (js/crash-guard.js);
//   5. saved data that cannot be read on start (half-written, or the wrong shape): the app starts, a copy of the old
//      data is kept and the member is told (js/store.js, js/reliability.js);
//   6. the app's own script fails to load: the screen says so with Reload instead of staying blank.
// Run: NODE_PATH=<playwright> node tests/reliability-data.cjs     (REL_ROOT=<folder> runs another copy of the app)
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = process.env.REL_ROOT ? path.resolve(process.env.REL_ROOT) : path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
const KEY = 'shred_qk_v1';
(async () => {
  const b = await launch();
  const context = async ({ broken = null } = {}) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await c.route('https://shred.local/**', r => {
      let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
      if (broken && broken.test(u)) return r.abort('failed');
      const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
    });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    return c;
  };
  const errs = [];
  const c = await context(), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  const S = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
  const note = () => p.evaluate(() => document.querySelector('#crashNote')?.textContent || '');
  const tab = async t => { await p.click(`.tabs [data-tab="${t}"]`); await p.waitForTimeout(350); return p.evaluate(t => document.querySelector('#' + t)?.classList.contains('on'), t); };
  try {
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(k => localStorage.getItem(k), KEY, { timeout: 20000 });
    await p.evaluate(k => { // same set-up as tests/worklog-ui.cjs: Mass Monster, quick logging, no check-in
      const S = JSON.parse(localStorage.getItem(k)), t = Date.now() - 5 * 864e5;
      S.program = { id: 'massMonster', start: t, blockStart: t, block: 1, log: [], days: 4 };
      S.prefs = { ...(S.prefs || {}), checkin: false, logMode: 'quick' }; S.prog = { ...(S.prog || {}), skipDrills: true };
      localStorage.setItem(k, JSON.stringify(S));
    }, KEY);
    await p.reload(); await p.waitForTimeout(1500);

    // ---- 1. Double taps ----
    await p.click('[data-tab="today"]').catch(() => {}); await p.waitForTimeout(400);
    await p.evaluate(() => document.querySelector('#planStart').click()); await p.waitForTimeout(1200);
    const sets = s => s.sessions.filter(x => x.manual && !x.demo).length;
    let before = sets(await S());
    await p.dblclick('#wlList .wl-row:not(.done) [data-wltick]'); await p.waitForTimeout(900);
    check('a double tap on ✓ logs the set once (and does not undo it)', sets(await S()) === before + 1, `${before} → ${sets(await S())}`);
    await p.evaluate(() => document.querySelector('#wlBack, #workLog [data-sheetback], #wlClose')?.click()); await p.waitForTimeout(300);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.reload(); await p.waitForTimeout(1500);
    before = (await S()).checkins.length;
    await p.evaluate(() => { const x = document.querySelector('#checkinBtn'); x.click(); x.click(); }); await p.waitForTimeout(500);
    check('a double tap on "Trained without the app? Log it" logs one check-in', (await S()).checkins.length === before + 1, `${before} → ${(await S()).checkins.length}`);
    await p.waitForTimeout(1200);
    await p.evaluate(() => document.querySelector('#checkinBtn').click()); await p.waitForTimeout(300);
    check('…and a deliberate second tap later still counts', (await S()).checkins.length === before + 2, (await S()).checkins.length);
    check('the Food tab opens', await tab('food'));
    const meals = s => (s.food?.log || []).length;
    before = meals(await S());
    await p.fill('#foodSearch', 'roti'); await p.waitForTimeout(500);
    await p.click('#foodResults [data-ref*=\'"roti"\']'); await p.waitForTimeout(400);
    if (await p.isVisible('#fsSave').catch(() => false)) { await p.dblclick('#fsSave'); await p.waitForTimeout(700); }
    check('a double tap on Add logs the meal once', meals(await S()) === before + 1, `${before} → ${meals(await S())}`);
    check('…and leaves the member on Food', await p.evaluate(() => document.querySelector('#food')?.classList.contains('on')));

    // ---- 2. Typed text survives a reload ----
    const typed = 'do roti aur chicken karahi';
    await tab('food'); await p.click('#foodSearch'); await p.keyboard.type(typed, { delay: 5 }); await p.waitForTimeout(700);
    check('what is typed is kept on the phone as it is typed', (await p.evaluate(() => localStorage.getItem('shred_drafts_v1')) || '').includes(typed));
    await p.reload(); await p.waitForTimeout(1500); await tab('food');
    check('after a reload the box is empty (nothing is filled in by itself)', await p.inputValue('#foodSearch') === '');
    await p.focus('#foodSearch'); await p.waitForTimeout(400);
    check('…and the app offers the text back', /typed something here/.test(await p.textContent('#toast')) && await p.isVisible('#toast .toast-act'), await p.textContent('#toast'));
    await p.click('#toast .toast-act').catch(() => {}); await p.waitForTimeout(300);
    check('"Put it back" restores it', await p.inputValue('#foodSearch') === typed, await p.inputValue('#foodSearch'));
    await p.fill('#foodSearch', ''); await p.waitForTimeout(700);
    check('emptying the box forgets the draft', !(await p.evaluate(() => localStorage.getItem('shred_drafts_v1')) || '').includes(typed));
    await p.click('#foodSearch'); await p.keyboard.type('half a thought', { delay: 1 });
    await p.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    check('leaving the app keeps the text at once, without waiting', (await p.evaluate(() => localStorage.getItem('shred_drafts_v1')) || '').includes('half a thought'));
    await p.fill('#foodSearch', ''); await p.waitForTimeout(700);

    // ---- 3. The phone refuses to save ----
    await tab('today'); await p.waitForTimeout(1000);
    const raw0 = await p.evaluate(k => localStorage.getItem(k), KEY), n0 = JSON.parse(raw0).checkins.length;
    await p.evaluate(k => {
      const real = Storage.prototype.setItem; window.__realSet = real; window.__refused = 0;
      Storage.prototype.setItem = function (key, v) { if (key === k && this === localStorage) { window.__refused++; throw new DOMException('The quota has been exceeded.', 'QuotaExceededError'); } return real.call(this, key, v); };
    }, KEY);
    for (let i = 0; i < 3; i++) { await p.evaluate(() => document.querySelector('#checkinBtn').click()); await p.waitForTimeout(1100); }
    check('the phone refused each save', await p.evaluate(() => window.__refused) >= 3, await p.evaluate(() => window.__refused));
    check('the member is told in plain words', /would not save your last change/.test(await note()) || /would not save your last change/.test(await p.textContent('#toast')), await note());
    check('…once: one notice, not one per failed save', await p.evaluate(() => document.querySelectorAll('#crashNote').length) <= 1);
    await p.click('#crashClose').catch(() => {}); await p.waitForTimeout(200);
    await p.evaluate(() => document.querySelector('#checkinBtn').click()); await p.waitForTimeout(1100);
    check('…and not again in the same session', await note() === '', await note());
    check('what was saved before is untouched, byte for byte', await p.evaluate(k => localStorage.getItem(k), KEY) === raw0);
    check('the app is still usable (tabs open)', await tab('food') && await tab('today'));
    check('no error was thrown at the member', errs.length === 0, errs.join(' | '));
    await p.evaluate(() => { Storage.prototype.setItem = window.__realSet; });
    await p.waitForTimeout(1100); await p.evaluate(() => document.querySelector('#checkinBtn').click()); await p.waitForTimeout(400);
    check('when the phone allows it again, everything done meanwhile is saved', (await S()).checkins.length === n0 + 5, `${n0} → ${(await S()).checkins.length}`);

    // ---- 4. An uncaught error ----
    await p.evaluate(() => { try { localStorage.removeItem('shred_errors_v1'); } catch {} });
    const n1 = errs.length;
    await p.evaluate(() => setTimeout(() => { throw new Error('Cannot read weight "Ayesha Khan 82.5 kg" for ayesha@example.com id 1234567'); }, 0)); await p.waitForTimeout(400);
    check('an uncaught error shows one short notice', /Something went wrong on this screen/.test(await note()), await note());
    check('…with Reload and Close', await p.isVisible('#crashReload').catch(() => false) && await p.isVisible('#crashClose').catch(() => false));
    await p.click('#crashClose').catch(() => {}); await p.waitForTimeout(200);
    check('…after Close the app is usable', await tab('food') && await tab('today') && await note() === '');
    await p.evaluate(() => { setTimeout(() => { throw new Error('second failure'); }, 0); Promise.reject(new Error('a promise nobody handled')); }); await p.waitForTimeout(500);
    check('a second error in the same session shows nothing more', await note() === '', await note());
    const log = await p.evaluate(() => localStorage.getItem('shred_errors_v1') || '');
    check('the errors are recorded on the phone', (JSON.parse(log || '[]')).length >= 3 && /"type":"promise"/.test(log) && /"type":"error"/.test(log), log.slice(0, 300));
    check('…without names, addresses or numbers from the message', !/Ayesha|example\.com|1234567|82\.5/.test(log), log.slice(0, 300));
    check('(the test really threw: the browser saw the errors)', errs.length >= n1 + 2, errs.length - n1);
    await c.close();

    // ---- 5. Saved data that cannot be read ----
    const HALF = '{"profile":{"name":"Amna","weightKg":61},"sessions":[{"ex":"squat","reps":5,"kg":60,"at":17660';
    for (const [what, text, kind] of [['half-written', HALF, /could not be read, so the app has started empty/], ['the wrong shape', JSON.stringify({ profile: 'oops', sessions: { a: 1 }, food: 5, checkins: [{ at: 1 }] }), /could not be read/]]) {
      const c2 = await context(), q = await c2.newPage(), e2 = []; q.on('pageerror', e => e2.push(e.message));
      await c2.addInitScript(([k, t]) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, t); sessionStorage.setItem('seeded', '1'); } } catch {} }, [KEY, text]);
      await q.goto('https://shred.local/'); await q.waitForTimeout(3500);
      const started = await q.evaluate(() => !!window.__shredGuard?.isBooted?.() || (!!document.querySelector('#welcome') && document.body.innerText.trim().length > 50));
      check(`${what}: the app starts (no blank screen, no error)`, started && e2.length === 0, e2.join(' | '));
      check(`${what}: a copy of the old data is kept, exactly as it was`, await q.evaluate(() => localStorage.getItem('shred_qk_v1_unreadable')) === text, (await q.evaluate(() => localStorage.getItem('shred_qk_v1_unreadable')) || 'null').slice(0, 80));
      const said = await q.evaluate(() => document.querySelector('#crashNote')?.textContent || '');
      check(`${what}: the member is told, and can save the copy as a file`, kind.test(said) && await q.isVisible('#unreadableSave').catch(() => false), said);
      await q.reload(); await q.waitForTimeout(2500);
      check(`${what}: the copy is still there after a reload`, await q.evaluate(() => localStorage.getItem('shred_qk_v1_unreadable')) === text);
      await c2.close();
    }

    // ---- 6. The app's script does not load ----
    for (const [what, rx] of [['app.js', /\/js\/app\.js$/], ['one of its modules', /\/js\/food\.js$/]]) {
      const c3 = await context({ broken: rx }), q = await c3.newPage();
      await c3.addInitScript(k => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, '{"profile":{"name":"Kept"}}'); } catch {} }, KEY);
      await q.goto('https://shred.local/'); await q.waitForTimeout(2500);
      const said = await q.evaluate(() => document.querySelector('#crashNote')?.textContent || '');
      check(`${what} fails to load: the screen says so, with Reload`, /The app could not start/.test(said) && await q.isVisible('#crashReload').catch(() => false), said);
      check(`${what} fails to load: saved data is left alone`, await q.evaluate(k => localStorage.getItem(k), KEY) === '{"profile":{"name":"Kept"}}');
      await q.click('#crashReload').catch(() => {}); await q.waitForTimeout(2500);
      check(`${what} still fails after Reload: the next Reload fetches a fresh copy of the app`, /still could not start/.test(await q.evaluate(() => document.querySelector('#crashNote')?.textContent || '')));
      await c3.close();
    }
  } catch (e) { check('the run finished', false, e.stack || e.message); }
  await b.close();
  console.log(fails ? `\nreliability-data: ${fails} FAILED` : '\nreliability-data: all pass');
  process.exit(fails ? 1 : 0);
})();
