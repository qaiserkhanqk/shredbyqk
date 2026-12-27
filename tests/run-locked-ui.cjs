// Recording a run with the phone locked (27 Dec 2026). The iPhone app keeps the GPS points itself
// (native/ios/RunLocationPlugin.swift); this screen reads them when it is open. Here that part is a stand-in with the same
// methods, so this checks the app's side: catching up after a lock, pause, a reload, a run the app was closed in, and that
// the track is deleted from the phone afterwards. The iPhone part itself needs a real phone. Run: node tests/run-locked-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + detail : ''}`); };
const FAKE = () => {
  const KEY = '__fakephone', load = () => JSON.parse(sessionStorage.getItem(KEY) || '{"pts":[],"running":false,"paused":false,"seg":0,"cleared":0,"deny":""}'), save = s => sessionStorage.setItem(KEY, JSON.stringify(s));
  window.__phone = { get: load, set: x => save({ ...load(), ...x }),
    run(metres, t0, d0 = 0) { const s = load(), M = 6371008.8 * Math.PI / 180; for (let i = 0; i * 3 <= metres; i++) if (!s.paused) s.pts.push({ t: t0 + i * 1000, lat: 25.2 + (d0 + i * 3) / M, lng: 55.27, acc: 5, seg: s.seg }); save(s); } };
  window.Capacitor = { ...(window.Capacitor || {}), Plugins: { ...(window.Capacitor?.Plugins || {}), RunLocation: {
    async start() { const s = load(); if (s.deny) throw new Error(s.deny); save({ ...s, pts: [], running: true, paused: false, seg: 0 }); return { locked: true }; },
    async read({ from }) { const s = load(), to = Math.min(s.pts.length, from + 100); return { points: s.pts.slice(from, to), next: to, total: s.pts.length, running: s.running }; },
    async mark({ paused }) { const s = load(); if (s.paused && !paused) s.seg++; s.paused = paused; save(s); return { seg: s.seg }; },
    async stop() { save({ ...load(), running: false }); return {}; },
    async clear() { const s = load(); save({ ...s, pts: [], running: false, cleared: s.cleared + 1 }); },
  } } };
};
(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    await c.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.addInitScript(FAKE);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    const text = s => p.evaluate(s => document.querySelector(s)?.textContent || '', s), dist = async () => parseFloat(await text('#hyLiveDist'));
    const open = async () => { await p.evaluate(async () => { const m = await window.__shred.hybrid(); window.__shred.tab('hybrid'); m.renderHybrid('week'); }); await p.waitForSelector('#hyTabs [data-hyview=record]'); await p.click('#hyTabs [data-hyview=record]'); await p.waitForTimeout(500); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(600);
    await open();
    check('the screen says the phone can be locked, and no longer asks to keep it on', /lock your phone/i.test(await text('#hyRecIntro')) && !/screen on/i.test(await text('#hyRecIntro')), await text('#hyRecIntro'));
    check('…and still says the route stays on this phone', /saved on this phone only/i.test(await text('#hyRecIntro')));

    await p.evaluate(() => window.__phone.set({ deny: 'approximate' })); await p.click('#hyRecStart'); await p.waitForTimeout(400);
    check('approximate location: no run starts, and the reason is given', !(await p.$('#hyRecLive')) && /Precise Location/.test(await p.evaluate(() => document.body.innerText)));
    await p.evaluate(() => window.__phone.set({ deny: '' }));

    const t0 = Date.now() - 40 * 60e3;
    await p.click('#hyRecStart'); await p.waitForSelector('#hyRecLive');
    await p.evaluate(t => window.__phone.run(3000, t), t0); // 3 km while "locked": 1,001 points arrive in one go, 100 at a time
    await p.waitForFunction(() => parseFloat(document.querySelector('#hyLiveDist').textContent) > 2.9, null, { timeout: 15000 }).catch(() => {});
    check('back after a lock: all 3 km are there, once', Math.abs(await dist() - 3) < 0.03, await dist());
    await p.waitForTimeout(1500);
    check('…and reading again adds nothing', Math.abs(await dist() - 3) < 0.03, await dist());

    await p.click('#hyRecPause'); await p.waitForTimeout(300);
    await p.evaluate(t => window.__phone.run(600, t, 3000), t0 + 1010e3); // walking while paused
    await p.click('#hyRecPause'); await p.waitForTimeout(300);
    await p.evaluate(t => window.__phone.run(900, t, 3600), t0 + 1300e3);
    await p.waitForFunction(() => parseFloat(document.querySelector('#hyLiveDist').textContent) > 3.8, null, { timeout: 15000 }).catch(() => {});
    check('a pause: the 600 m in the gap are not counted', Math.abs(await dist() - 3.9) < 0.04, await dist());

    await p.reload(); await p.waitForTimeout(1500); await open(); await p.waitForSelector('#hyRecLive', { timeout: 8000 }).catch(() => {});
    await p.waitForFunction(() => parseFloat(document.querySelector('#hyLiveDist')?.textContent) > 3.8, null, { timeout: 15000 }).catch(() => {});
    check('the screen was reloaded mid-run: the run is picked up again, whole', Math.abs(await dist() - 3.9) < 0.04, await dist());

    await p.click('#hyRecStop'); await p.waitForSelector('#hyRecSave', { timeout: 8000 });
    await p.click('#hyRecSave'); await p.waitForTimeout(600);
    const run = await p.evaluate(() => window.__shred.S.runs.at(-1)), ph = await p.evaluate(() => window.__phone.get());
    check('saved: 3.9 km, and the pause is not moving time', Math.abs(run.distM - 3900) < 40 && Math.abs(run.movingSec - 1300) < 15, JSON.stringify([run.distM, run.movingSec]));
    check('after saving, the track is deleted from the phone\'s own store', ph.pts.length === 0 && ph.cleared > 0 && !ph.running);

    // The app was closed mid-run: the phone is no longer recording but kept the points.
    await p.evaluate(t => { window.__phone.set({ pts: [], seg: 0, paused: false, running: false }); window.__phone.run(1500, t); }, t0);
    await p.reload(); await p.waitForTimeout(1500); await open(); await p.waitForSelector('#hyRecLost', { timeout: 8000 }).catch(() => {});
    check('a run the app was closed in is offered, not lost', /unfinished run/i.test(await text('#hyRecLost')) && /1\.50 km/.test(await text('#hyRecLost')), await text('#hyRecLost'));
    const n = await p.evaluate(() => window.__shred.S.runs.length); await p.click('#hyLostKeep'); await p.waitForSelector('#hyRecSave'); 
    check('…nothing is saved until the person says so', await p.evaluate(() => window.__shred.S.runs.length) === n);
    await p.click('#hyRecSave'); await p.waitForTimeout(500);
    check('…kept and saved once', await p.evaluate(() => window.__shred.S.runs.length) === n + 1 && Math.abs(await p.evaluate(() => window.__shred.S.runs.at(-1).distM) - 1500) < 20);
    check('no JavaScript errors', !errs.length, errs.join(' | '));
  } catch (e) { fails++; console.log('FAIL run completed  — ' + e.message.slice(0, 600)); }
  await b.close(); console.log(fails ? `${fails} FAILED` : 'run-locked-ui: all passed'); process.exit(fails ? 1 : 0);
})();
