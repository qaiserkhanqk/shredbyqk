// Owner preview (js/ownerpreview.js): a male profile can't see cycle tracking; 7 taps on the app version show the
// switch; viewing as "Woman, regular cycle" shows the Cycle screen and cards with a banner; turning it off brings back
// every stored value byte for byte, and nothing reaches the coach server.
// Run: NODE_PATH=<playwright> node tests/ownerpreview-ui.cjs
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? "").slice(0, 3000)}`}`); if (!ok) fails++; };
const OWN = ['shred_owner_preview', 'shred_owner_preview_on'];
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  const cloudCalls = [];
  await c.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co/, r => { cloudCalls.push(r.request().url()); r.fulfill({ status: 200, body: '[]' }); });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  // The real stored bytes, read through a same-origin frame (its Storage is not the preview's in-memory layer).
  const rawSnapshot = () => p.evaluate(own => { const f = document.createElement('iframe'); document.body.append(f); const L = f.contentWindow.localStorage, o = {}; for (let i = 0; i < L.length; i++) { const k = L.key(i); if (!own.includes(k)) o[k] = L.getItem(k); } f.remove(); return o; }, OWN);
  // The daily plan stamps the time it was worked out at every start; a plain restart changes that stamp too.
  // 17 Dec 2026: the local usage counters (S.measure, js/usage.js, added after this test) count the restart's Home view,
  // like the restart time stamp below. They are bookkeeping about the restart, not the plan or settings this test guards.
  // 26 Dec 2026: name the exact fields that differ (a cut-off line used to hide them).
  const leafDiff = (x, y, at) => (x && y && typeof x === 'object' && typeof y === 'object' ? [...new Set([...Object.keys(x), ...Object.keys(y)])].flatMap(k => leafDiff(x[k], y[k], `${at}.${k}`)) : JSON.stringify(x) === JSON.stringify(y) ? [] : [`${at}: ${JSON.stringify(x)?.slice(0, 80)} → ${JSON.stringify(y)?.slice(0, 80)}`]);
  const restartStamp = o => { try { const S = JSON.parse(o.shred_qk_v1); for (const d of Object.values(S.dayBrain?.days || {})) delete d.at; delete S.measure;
    // 20 Dec 2026: js/store.js now stamps every save with a revision id (_rev/_parent, for the two-tab merge). The restart
    // saves once, so those two bookkeeping fields change like the time stamp; every data field is still compared.
    delete S._rev; delete S._parent;
    // 26 Dec 2026: food.remindSeen is the last time the app was open (js/food.js), set at every start like the stamp above.
    if (S.food) delete S.food.remindSeen; return { ...o, shred_qk_v1: JSON.stringify(S) }; } catch { return o; } };
  const diffOf = (a, b) => Object.keys({ ...a, ...b }).filter(k => a[k] !== b[k]);
  const snapshot = () => p.evaluate(own => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!own.includes(k)) o[k] = localStorage.getItem(k); } return o; }, OWN);
  const settle = async () => { await p.waitForLoadState('load'); await p.waitForTimeout(1200); };
  const openDiag = async () => { await p.click('#meBtn'); await p.waitForTimeout(250); await p.evaluate(() => { const d = document.getElementById('diagCard'); d.open = true; d.scrollIntoView(); }); await p.waitForSelector('#diagTable [data-appver]'); };
  try {
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    // QK: a man, with a plan of his own.
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); Object.assign(S.profile, { name: 'Real QK', sex: 'male', gender: 'man', age: 38 }); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); localStorage.setItem('shred_flags_v2', JSON.stringify({ cycleTracking: false })); });
    await p.reload(); await settle();
    check('male profile: the Cycle tab and Home cycle card are hidden', await p.isHidden('#homeCycle'));
    await openDiag();
    check('the Owner preview switch is hidden by default', await p.isHidden('#ownerPreviewCard'));
    for (let i = 0; i < 6; i++) await p.click('#diagTable [data-appver]');
    await p.waitForTimeout(200);
    check('6 taps on the app version are not enough', await p.isHidden('#ownerPreviewCard'));
    await p.click('#diagTable [data-appver]'); await p.waitForTimeout(200);
    check('the 7th tap shows the switch', await p.isVisible('#ownerPreviewCard #opSwitch'), await p.textContent('#ownerPreviewCard'));
    check('nothing about the preview is in S', !/owner/i.test(await p.evaluate(() => localStorage.getItem('shred_qk_v1'))));
    const before = await snapshot();
    await p.click('#opSwitch'); await p.waitForTimeout(150);
    check('switching it on shows "View as"', await p.isVisible('#opPick'));
    await Promise.all([p.waitForEvent('load'), p.selectOption('#opPick', 'regular')]); await settle();
    check('a banner says who is being viewed and that the data is not changed', await p.isVisible('#opBanner') && /Owner preview: viewing as Woman, regular cycle\. Your data isn't changed\./.test(await p.textContent('#opBanner')), await p.textContent('#opBanner').catch(() => ''));
    /* QK 13 Dec 2026: five tabs for everyone; Cycle opens from the Home card */
    check('the Home cycle card shows on the front of Home, never folded', await p.isVisible('#homeCycle .hc-open'));
    await p.click('#homeCycle .hc-open'); await p.waitForTimeout(1500);
    const cyc = await p.textContent('#cycle');
    check('the Cycle screen shows her demo cycle (not "switched off")', !/switched off/i.test(cyc) && /period/i.test(cyc) && cyc.length > 400, cyc.slice(0, 300));
    // Anything the app writes during the preview goes to the in-memory copy only.
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.name = 'Changed in preview'; S.plan = { days: [0] }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); localStorage.setItem('preview_only_key', '1'); localStorage.removeItem('shred_flags_v2'); });
    const during = await rawSnapshot(), dDiff = diffOf(before, during);
    check('during the preview the real stored data is byte-identical, even after the app wrote to it', dDiff.length === 0 && !('preview_only_key' in during), dDiff.join(' '));
    check('the switch stays on in Settings during the preview', await (async () => { await openDiag(); return p.isChecked('#opSwitch'); })());
    await Promise.all([p.waitForEvent('load'), p.click('#opBanner')]); await settle();
    check('tapping the banner exits: banner gone, cycle hidden again', await p.isHidden('#opBanner') && await p.isHidden('#homeCycle'));
    const after = await snapshot();
    const diff = diffOf(restartStamp(before), restartStamp(after));
    check('after turning it off every stored value (plan, targets, daily brain, flags) is as before, apart from the restart time stamp', diff.length === 0, diff.map(k => { /* 25 Dec 2026: name the top-level stores that differ, so a failure says where to look */ let d = ''; try { const x = JSON.parse(before[k]), y = JSON.parse(after[k]); d = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(q => !['_rev', '_parent'].includes(q) && JSON.stringify(x[q]) !== JSON.stringify(y[q])).flatMap(q => leafDiff(x[q], y[q], q)).join(' ; '); } catch { d = `${String(before[k]).slice(0, 80)} → ${String(after[k]).slice(0, 80)}`; } return `${k}: ${d}`; }).join(' | '));
    await openDiag();
    check('the switch is still on until turned off', await p.isChecked('#opSwitch'));
    await p.click('#opSwitch'); await p.waitForTimeout(150);
    check('turning it off hides it again', await p.isHidden('#ownerPreviewCard') && await p.evaluate(() => localStorage.getItem('shred_owner_preview_on')) === null);
    check('nothing went to the coach server', cloudCalls.length === 0, cloudCalls.join(' '));
  } catch (e) { check('run completed', false, e.stack || e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `ownerpreview-ui: ${fails} FAILED` : 'ownerpreview-ui: all pass');
  process.exitCode = fails ? 1 : 0;
})();
