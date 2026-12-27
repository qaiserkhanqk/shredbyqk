// Safety brief, phase 6 (27 Dec 2026): what can go wrong between the first screen and the full app. A real browser.
// tests/first-open-ui.cjs already covers early taps, an age still being typed, a half-finished sign-up and a returning
// person. This adds: rapid taps, Back, a lost connection, a lost optional download, reloads, saying no to being counted,
// and one real first action. Run: node tests/sa-first-open-edges.cjs
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const KEY = 'shred_qk_v1';
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(typeof got === 'string' ? got : JSON.stringify(got)).slice(0, 500)}`}`); if (!ok) fails++; };
(async () => {
  const b = await launch(), errs = [];
  async function open({ hold = false, short = true, block = null } = {}) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', locale: 'en-GB' }), net = { up: true, lost: [], sent: [] };
    await fixClock(c); let release; const gate = hold ? new Promise(r => { release = r; }) : null;
    await c.route('**/*', async r => {
      const url = new URL(r.request().url());
      if (url.host !== 'shred.local') { net.sent.push(`${r.request().method()} ${url.host}`); return r.fulfill({ status: 200, body: '' }); }
      const u = url.pathname === '/' ? '/index.html' : url.pathname, f = path.join(ROOT, u);
      if (!net.up || block?.test(u)) { net.lost.push(u); return r.abort('internetdisconnected'); }
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      if (gate && u === '/js/app.js') await gate;
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } }).catch(() => {});
    });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    if (short) await p.addInitScript(() => localStorage.setItem('shred_launch_flags_v1', JSON.stringify({ shortPlan: true })));
    await p.goto('https://shred.local/', { waitUntil: hold ? 'commit' : 'load', timeout: 60000 });
    await p.waitForFunction(hold ? () => window.__firstOpen : () => window.__shred, null, { timeout: 60000 });
    const up = async () => { release?.(); await p.waitForFunction(() => window.__shred && window.__firstOpen?.state().active === false, null, { timeout: 60000 }); await p.waitForTimeout(300); };
    return { c, p, net, up };
  }
  const steps = p => p.evaluate(() => [...document.querySelectorAll('#welcome > .ob')].filter(e => !e.hidden).map(e => e.id));
  const store = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
  const again = async p => { await p.reload({ waitUntil: 'load', timeout: 60000 }); await p.waitForFunction(() => window.__shred, null, { timeout: 60000 }); await p.waitForTimeout(400); };
  const about = async p => { await p.fill('#aboutName', 'Hana'); await p.click('#aboutYou [data-about=gender][data-val=woman]'); await p.fill('#aboutYears', '31'); };
  const part = async (name, f) => { try { await f(); } catch (e) { check(`${name}: ran to its end`, false, e.message.split('\n')[0]); } };

  const jobs = [
    () => part('rapid taps', async () => {
      const { c, p, up } = await open({ hold: true });
      for (let i = 0; i < 6; i++) await p.evaluate(() => document.querySelector('#obMake').click());
      await about(p); await p.evaluate(() => { for (let i = 0; i < 6; i++) document.querySelector('#aboutNext').click(); });
      check('rapid taps before the app: one question on screen', (await steps(p)).length === 1, await steps(p));
      await p.evaluate(() => { for (let i = 0; i < 5; i++) document.querySelector('#obAreas [data-main="lose"]')?.click(); });
      await up(); const s = await steps(p);
      check('…and the app moves on one step, not five', s.length === 1 && s[0] === 'obAdds', s) /* 27 Dec 2026: the new flow's next step */;
      const st = await store(p); check('…with the answers kept', st?.profile?.name === 'Hana' && st.profile.age === 31, st?.profile);
      await c.close();
    }),
    () => part('Back', async () => {
      const { c, p } = await open(); await p.click('#obMake'); await about(p); await p.click('#aboutNext'); await p.waitForTimeout(150);
      const back = await p.$$eval('#welcome button', bs => { const x = bs.find(e => e.getClientRects().length && /back/i.test(e.textContent + (e.getAttribute('aria-label') || ''))); if (x) x.click(); return !!x; }); await p.waitForTimeout(200);
      const v = await p.evaluate(() => ({ name: document.querySelector('#aboutName').value, age: document.querySelector('#aboutYears').value, g: document.querySelector('#aboutYou [data-val=woman]').getAttribute('aria-pressed') }));
      check('Back shows the question again with the answers still in it', back && (await steps(p)).join() === 'obAbout' && v.name === 'Hana' && v.age === '31' && v.g === 'true', { back, steps: await steps(p), v });
      await c.close();
    }),
    () => part('lost connection', async () => {
      const { c, p, net } = await open(); net.up = false;
      await signUp(p, { route: 'physical', short: true, name: 'Hana', gender: 'woman', age: 31 }); await p.waitForTimeout(600);
      const s = await store(p); check('connection lost once the app is open: sign-up still finishes and is saved', !!s?.profile?.signedUp && s.profile.name === 'Hana' && !!s.plan?.days?.length, { lost: net.lost.slice(0, 5), p: s?.profile });
      net.up = true; await again(p); const r = await store(p);
      check('…and one plan is there after reopening', r?.profile?.name === 'Hana' && JSON.stringify(r.plan?.days) === JSON.stringify(s?.plan?.days) && await p.evaluate(() => document.querySelector('#welcome').hidden), r?.plan);
      check('existing client reopening: Home, not the sign-up', await p.evaluate(() => document.querySelector('.screen.on')?.id === 'today'));
      await c.close();
    }),
    () => part('failed optional download', async () => {
      const { c, p, net } = await open({ block: /\/(assets|data|vendor|models)\/|quran|skeleton3d\.js|move-ui\.js/ });
      await signUp(p, { route: 'physical', short: true, name: 'Hana', gender: 'woman', age: 31 }); await p.waitForTimeout(500);
      for (const t of ['train', 'food', 'today']) { await p.evaluate(x => document.querySelector(`.tabs [data-tab="${x}"]`)?.click(), t); await p.waitForTimeout(250); }
      const s = await store(p); check('an optional download that fails: sign-up finishes and the tabs open', !!s?.profile?.signedUp && await p.evaluate(() => !!document.querySelector('.screen.on') && document.querySelector('#welcome').hidden), { blocked: net.lost.length });
      await c.close();
    }),
    () => part('interrupted', async () => {
      const { c, p } = await open(); await p.click('#obMake'); await about(p); await p.click('#aboutNext'); await p.waitForTimeout(200);
      const s0 = await store(p); await again(p); const s1 = await store(p), where = await p.evaluate(() => ({ welcome: !document.querySelector('#welcome').hidden, resume: !document.querySelector('#obResume').hidden, screen: document.querySelector('.screen.on')?.id, steps: [...document.querySelectorAll('#welcome > .ob')].filter(e => !e.hidden).map(e => e.id) }));
      check('reload half-way: not treated as signed up, and no plan was made', !s1?.profile?.signedUp && !s1?.program?.id && where.welcome, { signedUp: s1?.profile?.signedUp, program: s1?.program, where });
      check('…and "Continue" is offered, back to where she was', where.resume, where);
      check('…and what was answered is still there', s1?.profile?.name === 'Hana' && s1.profile.age === 31 && JSON.stringify(s0?.profile) === JSON.stringify(s1.profile), [s0?.profile, s1?.profile]);
      await c.close();
    }),
    () => part('no to being counted', async () => {
      const { c, p, net } = await open(); await signUp(p, { route: 'physical', short: true, name: 'Hana', gender: 'woman', age: 31 }); await p.waitForTimeout(600);
      const s = await store(p);
      check('nothing was agreed to for her, and sign-up still worked', !!s?.profile?.signedUp && !(s.acq?.source) && !net.sent.some(x => /^(POST|PUT|PATCH)/.test(x)), { acq: s?.acq, sent: net.sent });
      check('the first success is not claimed by finishing sign-up', !Object.values(s?.acq?.days || {}).some(d => Object.keys(d).some(k => k.startsWith('success'))), s?.acq);
      await c.close();
    }),
  ];
  await Promise.all([0, 1].map(async () => { while (jobs.length) await jobs.shift()(); })); // two pages at a time
  check('no JavaScript errors', !errs.length, [...new Set(errs)].slice(0, 4));
  await b.close(); console.log(fails ? `${fails} FAILED (${n})` : `ALL PASS (${n})`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
