// Coach review: 3D replay of a Deep analysis (server) report, behind anatomyViewer (15 Dec 2026, anatomy brief).
// A made-up (synthetic) report is seeded on the device: sample angles, two angles marked hidden. Checks: the button
// shows only with the switch on and only for server reports; the skeleton draws from the stored angles with no
// network call to any server; it is labelled a server 3D estimate with the BodyParts3D credit; scrubbing moves it.
// Run: node tests/perflab-replay-ui.cjs
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.glb': 'model/gltf-binary', '.webmanifest': 'application/manifest+json' };
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); };

(async () => {
  const P = await import('../js/perflab.js');
  const seed = deep => {
    let db = P.demoDb({ age: 30, ageSetAt: Date.parse('2026-12-01') });
    db = { ...db, athletes: db.athletes.map(a => (a.id === 'ath-me' ? P.giveAdultConsent(a) : a)) };
    const base = P.sampleResult('squat');
    const result = deep ? { ...base, deep: { method: 'one-camera', methodText: 'Sample', grade: 'coaching and screening grade estimate', hidden: ['hipRotL', 'hipRotR'], reliability: {}, events: {} } } : base;
    return JSON.stringify(P.addTest(db, { athleteId: 'ath-me', by: P.LOCAL_ME, result, preset: 'squat' }).db);
  };
  const b = await launch({ chromiumArgs: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = []; // software WebGL2

  async function open({ flag, deep }) {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 1100, height: 900 } });
    const outside = [];
    await c.route('**/*', r => {
      const u = new URL(r.request().url());
      if (u.host !== 'shred.local') { outside.push(u.href); return r.fulfill({ status: 200, body: '' }); }
      let p = u.pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
    });
    await c.addInitScript(([db, f]) => { try { localStorage.setItem('shred_perflab_v1', db); localStorage.setItem('shred_move_flags_v1', f); } catch {} }, [seed(deep), JSON.stringify({ anatomyViewer: flag })]);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto('https://shred.local/coach.html');
    await p.waitForSelector('#pfCoachRoot [data-pf-ath="ath-me"]', { timeout: 10000 });
    await p.click('#pfCoachRoot [data-pf-ath="ath-me"]'); await p.waitForSelector('#pfReport');
    return { c, p, outside };
  }

  try {
    { const { c, p } = await open({ flag: false, deep: true });
      check('switch off: no 3D replay button on the report', !(await p.$('[data-pf-replay]')));
      await c.close(); }
    { const { c, p } = await open({ flag: true, deep: false });
      check('switch on, not a server report: no 3D replay button', !(await p.$('[data-pf-replay]')));
      await c.close(); }
    { const { c, p, outside } = await open({ flag: true, deep: true });
      check('switch on, server report: "3D replay (server estimate)" offered', /3D replay \(server estimate\)/.test(await p.textContent('[data-pf-replay]')));
      const before = outside.length;
      await p.click('[data-pf-replay]');
      await p.waitForSelector('#pfReplay .mv-canvas3d', { timeout: 15000 });
      const txt = await p.textContent('#pfReplay');
      check('labelled a server 3D estimate, not the recorded view', /Server 3D estimate/.test(await p.textContent('#pfReplay .mv-label')), await p.textContent('#pfReplay .mv-label'));
      // 17 Dec 2026, QK master brief rev 3: arms hang straight down (not along the trunk) and are called illustrative.
      check('says what is held and dimmed (arms illustrative, head; hidden angles)', /Arms are illustrative: no shoulder angles were sent/.test(txt) && /dimmed parts were not measured/.test(txt), txt.slice(0, 300));
      check('BodyParts3D CC BY credit shown', /BodyParts3D/.test(txt) && /CC BY 4\.0/.test(txt));
      check('no call to any server while replaying', outside.length === before, outside.slice(before).join(', '));
      const px = () => p.evaluate(() => { const c = document.querySelector('#pfReplay .mv-canvas3d'), g = document.createElement('canvas'); g.width = 90; g.height = 120; const x = g.getContext('2d'); x.drawImage(c, 0, 0, 90, 120); return Array.from(x.getImageData(0, 0, 90, 120).data).join(','); });
      const a0 = await px();
      check('the skeleton is drawn (not a blank canvas)', new Set(a0.split(',')).size > 20);
      await p.$eval('#pfReplay [data-act="scrub"]', el => { el.value = '500'; el.dispatchEvent(new Event('input', { bubbles: true })); });
      await p.waitForTimeout(200);
      check('scrubbing to the deepest point changes the pose', (await px()) !== a0);
      const shot = path.join(ROOT, 'docs/validation/2026-12-15-movement/skeleton-3d/perflab-replay.png');
      await p.locator('#pfReplay .mv-stage').screenshot({ path: shot });
      check('screenshot saved', fs.existsSync(shot));
      await c.close(); }
  } catch (e) { check('crashed: ' + e.message, false); }
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED of ${n}` : `ALL PASS (${n})`); process.exit(fails ? 1 : 0);
})();
