// Privacy policy page (2026-12-09): linked from sign-up, Settings and the coach card; opens inside the app; loads
// offline from the service worker; sends nothing to any other site; matches docs/PRIVACY-POLICY.md.
// Run: node tests/privacy-page.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };

(async () => {
  // 0. The page is built from the document: same headings, same wording.
  const md = fs.readFileSync(path.join(ROOT, 'docs/PRIVACY-POLICY.md'), 'utf8'), html = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
  const pub = md.slice(md.indexOf('<!-- PUBLIC-START -->'), md.indexOf('<!-- PUBLIC-END -->'));
  const mdHeads = [...pub.matchAll(/^#{2,3} (.+)$/gm)].map(m => m[1].trim());
  const htmlHeads = [...html.matchAll(/<h[23]>(.+?)<\/h[23]>/g)].map(m => m[1].replace(/&amp;/g, '&').trim());
  check('privacy.html has the same headings as docs/PRIVACY-POLICY.md (run node tools/build-privacy.mjs)', mdHeads.length > 10 && JSON.stringify(mdHeads) === JSON.stringify(htmlHeads), `${mdHeads.length} vs ${htmlHeads.length}`);
  check('review notes stay out of the page', !/Review notes \(internal|compliance-checker|BLOCK|FIX FIRST/.test(html));
  check('privacy.html is in the service worker shell', /const SHELL = \[[^\]]*'privacy\.html'/.test(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8')));

  const b = await launch(), errs = [];
  let online = true;
  const serve = r => { if (!online) return r.abort(); let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  try {
    { // Links and the in-app viewer (service worker off, like the other UI tests)
      const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
      await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
      const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
      await p.goto('https://shred.local/'); await p.waitForTimeout(500);
      check('sign-up: "Privacy policy" link is shown on the first screen', await p.isVisible('#obPrivacyLink') && /privacy policy/i.test(await p.textContent('#obPrivacyLink')) && (await p.getAttribute('#obPrivacyLink', 'href')) === 'privacy.html');
      // complete brief 13 Dec 2026 §2: the name box is on "About you" (stage 2, right after Make my plan): type it there, then open the policy.
      await p.click('#obMake'); await p.waitForTimeout(150);
      await p.fill('#aboutName', 'Tester');
      await p.click('#obPrivacyLink'); await p.waitForTimeout(600);
      const frame = p.frame({ url: /privacy\.html/ });
      check('sign-up: the link opens the policy inside the app', await p.isVisible('#privacySheet') && !!frame && /Privacy policy/.test(await frame.textContent('h1')));
      check('in the app the page hides its own "Back to the app" link', frame && !(await frame.isVisible('#privacyBack')));
      await p.click('#privacyClose'); await p.waitForTimeout(200);
      // complete brief 13 Dec 2026 §2: the step with the name is now About you (was the plan screen).
      check('closing it returns to sign-up (About you) with the name still typed', !(await p.isVisible('#privacySheet')) && (await p.isVisible('#obAbout')) && (await p.inputValue('#aboutName')) === 'Tester');
      // Finish sign-up the quick way, then find the Settings link.
      await p.evaluate(() => { localStorage.setItem('shred_qk_v1', JSON.stringify({ profile: { name: 'Tester', sex: 'male', heightCm: '', weeklyGoal: 4 }, sessions: [], scans: [], checkins: [], plan: { days: [] } })); });
      await p.reload(); await p.waitForTimeout(600);
      await p.evaluate(() => { const w = document.querySelector('#welcome'); if (w) w.hidden = true; document.querySelector('#meBtn')?.click(); });
      await p.waitForTimeout(500);
      const link = await p.$('#privacyLink');
      check('Settings: "Privacy policy" link exists and points to privacy.html', !!link && (await link.getAttribute('href')) === 'privacy.html' && /Privacy policy/.test(await link.textContent()));
      await p.evaluate(() => document.querySelector('#privacyLink').click()); await p.waitForTimeout(400);
      check('Settings: the link opens the policy', await p.isVisible('#privacySheet'));
      check('coach card wording no longer says "only numbers are shared"', !/only numbers are shared/i.test(await p.textContent('#clStatus')) && /dish names/.test(await p.textContent('#clStatus')));
      await c.close();
    }
    { // Offline: with the service worker installed, the page still opens with no network.
      const c = await b.newContext({ viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
      await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.abort());
      const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
      const other = []; p.on('request', r => { const u = new URL(r.url()); if (u.hostname !== 'shred.local' && !/^(data|blob):/.test(r.url())) other.push(u.hostname); });
      await p.goto('https://shred.local/privacy.html');
      check('privacy page loads online and asks no other site for anything', /How to delete everything/.test(await p.textContent('body')) && other.length === 0, other.join(','));
      const ready = await p.evaluate(async () => { if (!('serviceWorker' in navigator)) return 'none'; await navigator.serviceWorker.register('sw.js'); const r = await navigator.serviceWorker.ready; return !!r.active; }).catch(e => String(e));
      await p.waitForTimeout(1500);
      if (ready === 'none') console.log('note this browser has no service worker here; offline check skipped');
      else {
        const cached = await p.evaluate(async () => !!(await caches.match('privacy.html')));
        check('service worker cached privacy.html at install', cached);
        online = false; await c.setOffline(true);
        await p.reload(); await p.waitForTimeout(500);
        check('offline: privacy page still opens from the cache', /How to delete everything/.test(await p.textContent('body').catch(() => '')));
      }
      await c.close();
    }
  } catch (e) { check('test ran without crashing', false, e.message); }
  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(`\n${count - fails}/${count} passed`);
  process.exit(fails ? 1 : 0);
})();
