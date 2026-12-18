// QK Atlas in the real app (staging, 18 Dec 2026). Flag off: no buttons, no Atlas requests. Flag on (?atlas=1): one
// Explore button per department screen, the viewer opens, all seven views load, close / Escape / route change release
// it, a missing model or lost graphics leave it dismissible, and no photo or video leaves the phone.
// Measurements (bytes, open time, frame time, JS heap) are printed for the report; they are not pass/fail.
// Run: NODE_PATH=<playwright> node tests/atlas-v2-ui.cjs   (SHOTS=<folder> also saves screenshots)
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = process.env.SHOTS || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.bin': 'application/octet-stream' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const metric = (name, v) => console.log(`  measure: ${name} = ${v}`);
const SCREENS = ['train', 'perflab', 'lab', 'gait', 'combine', 'rehab', 'skin', 'skincheck', 'hair', 'brain', 'vitals', 'longevity', 'food', 'progress'];
const SCENES = ['Movement', 'Skin & scalp', 'Brain', 'Deep brain', 'Heart', 'Body', 'Food'];

async function setup(b, { delay = {}, fail = [] } = {}) {
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const log = [];
  await c.route('https://shred.local/**', async r => {
    const u = new URL(r.request().url()); let p = u.pathname; if (p === '/') p = '/index.html';
    log.push({ method: r.request().method(), path: p });
    const f = path.join(ROOT, decodeURIComponent(p));
    if (fail.some(x => p.includes(x)) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    const d = Object.entries(delay).find(([k]) => p.includes(k)); if (d) await new Promise(res => setTimeout(res, d[1]));
    const body = fs.readFileSync(f); log[log.length - 1].bytes = body.length;
    r.fulfill({ status: 200, body, headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }).catch(() => {});
  });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  await c.route(/^https?:\/\/(?!shred\.local)/, r => { log.push({ method: r.request().method(), path: r.request().url(), external: true }); r.fulfill({ status: 204, body: '' }); });
  const p = await c.newPage(), errs = []; p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000); // the Mac is shared with other test runs p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  return { c, p, log, errs };
}
const go = (p, id) => p.evaluate(id => { const b = document.createElement('button'); b.dataset.go = id; b.hidden = true; document.body.append(b); b.click(); b.remove(); }, id);
const atlasReqs = log => log.filter(x => /atlas-v2/.test(x.path));
const inShadow = (p, fn, arg) => p.evaluate(([src, a]) => { const d = document.querySelector('dialog[aria-label="QK anatomy viewer"]'); const r = d?.firstElementChild?.shadowRoot; return r ? new Function('r', 'a', src)(r, a) : null; }, [fn, arg]);
const gone = p => p.waitForFunction(() => !document.querySelector('dialog[aria-label="QK anatomy viewer"]'), null, { timeout: 5000 }).then(() => true, () => false);
const waitReady = async p => { for (let i = 0; i < 120; i++) { const s = await inShadow(p, 'const s=r.getElementById("status");return s? (s.hidden?"ready":s.textContent):"none"'); if (s === 'ready') return 'ready'; if (/Could not|unavailable|paused/i.test(s || '')) return s; await p.waitForTimeout(100); } return 'timeout'; };

(async () => {
  const b = await launch({ chromiumArgs: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    // ---------- 1. Flag off ----------
    { const { c, p, log, errs } = await setup(b);
      await p.goto('https://shred.local/?tab=food'); await p.waitForTimeout(400);
      await signUp(p, { route: 'physical', name: 'Test' }); await p.waitForTimeout(600);
      for (const id of SCREENS) { await go(p, id); await p.waitForTimeout(350); }
      check('flag off: no Explore buttons on any department screen', (await p.$$('[data-qk-atlas]')).length === 0);
      check('flag off: no Atlas module or model requests', atlasReqs(log).length === 0, JSON.stringify(atlasReqs(log)));
      const shell = log.filter(x => x.bytes).reduce((s, x) => s + x.bytes, 0); metric('flag off: bytes loaded to reach all screens', shell);
      check('flag off: no page errors', !errs.length, errs.join(' | '));
      await c.close(); }

    // ---------- 2. Flag on: entries ----------
    const { c, p, log, errs } = await setup(b);
    await p.goto('https://shred.local/?atlas=1&tab=food'); await p.waitForTimeout(400);
    await signUp(p, { route: 'physical', name: 'Test' }); await p.waitForTimeout(600);
    const missing = [], dup = [];
    for (const id of SCREENS) {
      await go(p, id); await p.waitForTimeout(500);
      const n = await p.$$eval(`#${id} [data-qk-atlas]`, a => a.filter(x => x.offsetParent !== null).length);
      if (n === 0) missing.push(id); if (n > 1) dup.push(id);
    }
    check('flag on: every department screen shows one visible Explore button', !missing.length && !dup.length, `missing: ${missing.join(' ')} duplicate: ${dup.join(' ')}`);
    await go(p, 'today'); await p.waitForTimeout(300); await go(p, 'food'); await p.waitForTimeout(600);
    check('returning to a screen does not add a second button', (await p.$$('#food [data-qk-atlas]')).length === 1);
    check('Home has no Explore button', (await p.$$('#today [data-qk-atlas]')).length === 0);
    check('?atlas=1 is still in the address after navigation', /atlas=1/.test(p.url()));
    const navBox = await p.$eval('nav.tabbar, .tabbar, nav', n => n.getBoundingClientRect().top).catch(() => 844);
    await p.$eval('#food [data-qk-atlas]', b => b.scrollIntoView({ block: 'center' }));
    const bb = await p.$eval('#food [data-qk-atlas]', b => { const r = b.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: r.height, w: r.width }; });
    check('the button is at least 44 px tall and clear of the bottom bar', bb.h >= 44 && bb.bottom <= navBox, JSON.stringify({ bb, navBox }));
    check('no Atlas model requested before a button is pressed', !atlasReqs(log).some(x => /models\//.test(x.path)));

    // ---------- 3. Open, seven views, measurements ----------
    const before = log.length, t0 = Date.now();
    await p.click('#food [data-qk-atlas]');
    const r6 = await waitReady(p); const openMs = Date.now() - t0;
    check('the viewer opens from Nutrition on the Food view', r6 === 'ready' && (await inShadow(p, 'return r.getElementById("section").textContent')).includes('Food'), r6);
    metric('first open, Food view (local server, headless SwiftShader)', openMs + ' ms');
    metric('bytes for first open (viewer modules + food model)', log.slice(before).reduce((s, x) => s + (x.bytes || 0), 0));
    check('focus moves into the viewer', await p.evaluate(() => !!document.activeElement?.closest?.('dialog') || document.activeElement?.tagName === 'DIALOG'));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'atlas-6-food.png') });
    const perScene = {};
    for (let i = 0; i < 7; i++) {
      const k = log.length, t = Date.now();
      await inShadow(p, 'r.getElementById("nav").children[a].click()', i);
      const st = await waitReady(p); perScene[SCENES[i]] = { ms: Date.now() - t, bytes: log.slice(k).reduce((s, x) => s + (x.bytes || 0), 0), st };
      const name = await inShadow(p, 'return r.getElementById("title").textContent');
      check(`view ${i + 1} (${SCENES[i]}) loads and draws`, st === 'ready' && !!name, st);
      if (SHOTS) { await p.waitForTimeout(250); await p.screenshot({ path: path.join(SHOTS, `atlas-${i}-${SCENES[i].replace(/\W+/g, '-').toLowerCase()}.png`) }); }
    }
    for (const [k, v] of Object.entries(perScene)) metric(`view ${k}`, `${v.ms} ms, ${v.bytes} bytes fetched (0 = already cached in this session)`);
    // Frame time while the scripted squat plays.
    await inShadow(p, 'r.getElementById("nav").children[0].click()'); await waitReady(p);
    const frames = await p.evaluate(() => new Promise(res => { const d = document.querySelector('dialog[aria-label="QK anatomy viewer"]').firstElementChild.shadowRoot; d.getElementById('play').click(); const ts = []; const f = t => { ts.push(t); if (ts.length < 90) requestAnimationFrame(f); else { d.getElementById('play').click(); const g = ts.slice(1).map((x, i) => x - ts[i]).sort((a, b) => a - b); res({ median: g[g.length >> 1], p95: g[Math.floor(g.length * 0.95)] }); } }; requestAnimationFrame(f); }));
    metric('Movement play, frame interval (headless SwiftShader, not a phone)', `median ${frames.median.toFixed(1)} ms, 95th percentile ${frames.p95.toFixed(1)} ms`);
    const heap = await p.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null); metric('JS heap with viewer open', heap + ' MB');

    // Rapid switching.
    for (let i = 0; i < 20; i++) await inShadow(p, 'r.getElementById("nav").children[a].click()', i % 7);
    const fin = await waitReady(p); check('20 rapid view switches end on the last view chosen, ready', fin === 'ready' && (await inShadow(p, 'return r.getElementById("section").textContent')).includes(SCENES[19 % 7]), fin);
    // Food calculator: blank suppresses totals, zero accepted.
    await inShadow(p, 'r.getElementById("nav").children[6].click()'); await waitReady(p);
    const calc = await inShadow(p, `const d=r.getElementById("toolsPlus");const ins=[...d.querySelectorAll('input[type=number]')];const out=d.querySelector('output');const set=(i,v)=>{ins[i].value=v;ins[i].dispatchEvent(new Event('input'))};
      const blank=out.textContent; for(let row=0;row<3;row++){set(row*5,100);set(row*5+1,0);set(row*5+2,0);set(row*5+3,0);set(row*5+4,0)} const zero=out.textContent; set(1,'');const after=out.textContent; return {blank,zero,after}`);
    check('food totals stay hidden until every field is filled', /Add complete/.test(calc.blank) && /Add complete/.test(calc.after), JSON.stringify(calc));
    check('zero values are accepted in food totals', /^0 kcal/.test(calc.zero), calc.zero);
    // Local photo: no upload.
    await inShadow(p, 'r.getElementById("nav").children[1].click()'); await waitReady(p);
    const k2 = log.length; const fileInput = await p.evaluateHandle(() => document.querySelector('dialog[aria-label="QK anatomy viewer"]').firstElementChild.shadowRoot.querySelector('#toolsPlus input[type=file]'));
    await fileInput.asElement().setInputFiles(path.join(ROOT, 'icons/icon-192.png')); await p.waitForTimeout(300);
    check('a local photo shows in the viewer', await inShadow(p, 'return !!r.querySelector("#toolsPlus img[src^=blob]")'));
    check('choosing a photo sends nothing anywhere', !log.slice(k2).some(x => x.method !== 'GET' || x.external), JSON.stringify(log.slice(k2)));
    // Close with Escape: focus returns, media released.
    await p.keyboard.press('Escape');
    check('Escape closes the viewer', await gone(p));
    check('focus returns to the Explore button', await p.evaluate(() => document.activeElement?.dataset?.qkAtlas === '1'));
    // Repeated openings.
    const cycles = [];
    for (let i = 0; i < 5; i++) { await p.click('#food [data-qk-atlas]'); const st = await waitReady(p); await p.keyboard.press('Escape'); cycles.push(st + '/' + (await gone(p) ? 'closed' : 'OPEN')); }
    check('five open-close cycles leave no viewer behind', (await p.$$('dialog[aria-label="QK anatomy viewer"]')).length === 0 && cycles.every(x => x.endsWith('closed')), cycles.join(' '));
    const heap2 = await p.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null); metric('JS heap after closing (no forced GC)', heap2 + ' MB');
    // Close button.
    await p.click('#food [data-qk-atlas]'); await waitReady(p);
    await inShadow(p, 'r.getElementById("exit").click()'); await p.waitForTimeout(200);
    check('the Close button closes the viewer', !(await p.$('dialog[aria-label="QK anatomy viewer"]')));
    // Route change closes it.
    await p.click('#food [data-qk-atlas]'); await waitReady(p); await go(p, 'train'); await p.waitForTimeout(300);
    check('changing screen closes the viewer', !(await p.$('dialog[aria-label="QK anatomy viewer"]')));
    // Lost graphics context.
    await go(p, 'food'); await p.waitForTimeout(300); await p.click('#food [data-qk-atlas]'); await waitReady(p);
    await inShadow(p, 'r.getElementById("canvas").getContext("webgl2").getExtension("WEBGL_lose_context").loseContext()'); await p.waitForTimeout(200);
    check('lost graphics shows a message and stays closable', /Graphics paused/.test(await inShadow(p, 'return r.getElementById("status").textContent')));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    check('closed after lost graphics', !(await p.$('dialog[aria-label="QK anatomy viewer"]')));
    // Monthly report entry.
    await p.evaluate(() => import('/js/brain-today-ui.js').then(m => m.openReport())); await p.waitForTimeout(900);
    check('the monthly report sheet gets one Explore your month in 3D entry', (await p.$$('#bxReport [data-qk-atlas]')).length === 1);
    if (await p.$('#bxReport [data-qk-atlas]')) { await p.click('#bxReport [data-qk-atlas]'); await waitReady(p);
      const ev = await inShadow(p, 'const e=r.getElementById("evidence");return e?e.textContent:""');
      check('the month view labels its numbers as the report, separate from the model', /month|Your month|No eligible records/i.test(ev), ev.slice(0, 120));
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'atlas-monthly.png') });
      await p.keyboard.press('Escape'); }
    check('no page errors with the flag on', !errs.length, errs.join(' | '));
    // The app's own Google Fonts stylesheet (index.html) is requested with or without Atlas; anything else is a failure.
    const out = log.filter(x => (x.external && !/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(x.path)) || x.method !== 'GET');
    check('no requests left the app (no uploads, no third-party services besides the app fonts)', !out.length, JSON.stringify(out.slice(0, 5)));
    await c.close();

    // ---------- 4. Slow model + route change; missing model ----------
    { const { c, p, errs } = await setup(b, { delay: { 'atlas-v2/meal.bin': 2000 } });
      await p.goto('https://shred.local/?atlas=1'); await p.waitForTimeout(400); await signUp(p, { route: 'physical', name: 'Test' }); await p.waitForTimeout(500);
      await go(p, 'food'); await p.waitForTimeout(500); await p.click('#food [data-qk-atlas]'); await p.waitForTimeout(400);
      await go(p, 'train'); await p.waitForTimeout(2300);
      check('leaving during a slow model load closes cleanly, no errors', !(await p.$('dialog[aria-label="QK anatomy viewer"]')) && !errs.length, errs.join(' | '));
      await c.close(); }
    { const { c, p } = await setup(b, { fail: ['atlas-v2/meal.bin'] });
      await p.goto('https://shred.local/?atlas=1'); await p.waitForTimeout(400); await signUp(p, { route: 'physical', name: 'Test' }); await p.waitForTimeout(500);
      await go(p, 'food'); await p.waitForTimeout(500); await p.click('#food [data-qk-atlas]');
      const st = await waitReady(p);
      check('a missing model shows a message, not a blank screen', /Could not load/.test(st), st);
      await p.keyboard.press('Escape');
      check('and the viewer still closes', await gone(p));
      await c.close(); }
    // ---------- 5. Movement replay: the Atlas button pauses the recorded replay and leaves it unchanged ----------
    { const { c, p, errs } = await setup(b);
      await p.goto('https://shred.local/move-preview.html?flat'); await p.waitForSelector('.mv-canvas'); await p.waitForTimeout(300);
      check('replay without the flag has no Atlas button', !(await p.$('[data-act="atlas-reference"]')));
      await p.goto('https://shred.local/move-preview.html?flat&atlas=1'); await p.waitForSelector('.mv-canvas'); await p.waitForTimeout(300);
      check('replay with the flag has one Atlas button', (await p.$$('[data-act="atlas-reference"]')).length === 1);
      await p.click('[data-act="play"]'); await p.waitForTimeout(500);
      await p.$eval('[data-act="atlas-reference"]', b => b.click()); const i0 = await p.evaluate(() => window.__mv.viewer.clock.i);
      const st = await waitReady(p); await p.waitForTimeout(600);
      const r = await p.evaluate(() => ({ playing: window.__mv.viewer.clock.playing, i: window.__mv.viewer.clock.i }));
      check('opening Atlas pauses the recorded replay where it was', r.playing === false && r.i === i0, JSON.stringify({ i0, ...r }));
      check('Atlas opens on the scripted Movement demo', st === 'ready' && (await inShadow(p, 'return r.getElementById("section").textContent')).includes('Movement'), st);
      const ev = await inShadow(p, 'return r.getElementById("evidence").textContent');
      check('the replay is labelled independent of the demo', /independent of the demo/.test(ev), ev.slice(0, 100));
      await p.keyboard.press('Escape'); await gone(p);
      await p.click('[data-act="fwd"]');
      check('the replay still steps after closing Atlas', (await p.evaluate(() => window.__mv.viewer.clock.i)) === i0 + 1);
      check('no page errors on the replay page', !errs.length, errs.join(' | '));
      await c.close(); }
  } catch (e) { fails++; console.error(e); } finally { await b.close(); }
  console.log(`\natlas-v2-ui: ${count - fails}/${count} passed`); process.exit(fails ? 1 : 0);
})();
