// QK, 30 Dec 2026: "‹ Home" covered the headings when a page scrolled. Back is a full-width bar now. On every screen with
// a Back button: no text shows beside or under it while scrolling, it never cuts into the logo row, and a jump to a heading,
// the rest timer and the report photo all stop below it.
// Run: NODE_PATH=... node tests/back-bar-ui.cjs
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 375, height: 667 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
  await fixClock(c);
  await c.route('https://shred.local/**', async r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  try {
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    await signUp(p, { route: 'physical', gender: 'woman', age: 31, name: 'Hana' }); await p.waitForTimeout(800);
    const ids = await p.evaluate(() => [...document.querySelectorAll('.screen > .back')].map(x => x.parentElement.id));
    let scrolled = 0;
    for (const id of ids) {
      await p.evaluate(i => window.__shred.tab(i), id); await p.waitForTimeout(300);
      const r = await p.evaluate(async want => {
        const s = document.querySelector('.screen.on'), bk = s && s.querySelector(':scope > .back'), frame = () => new Promise(f => requestAnimationFrame(f));
        if (!s || s.id !== want) return { skip: 'opened ' + (s && s.id) };
        if (bk.hidden) return { skip: 'no Back here' };
        scrollTo(0, 0); await frame();
        const bar = document.querySelector('.topbar').getBoundingClientRect(), at = bk.getBoundingClientRect();
        const out = { logo: at.top >= bar.bottom - 1 && getComputedStyle(bk).boxShadow === 'none', peeks: [], steps: 0, jump: true };
        const max = document.documentElement.scrollHeight - innerHeight;
        for (let y = 60; y <= Math.min(max, 1200); y += 40) {
          scrollTo(0, y); await frame(); const q = bk.getBoundingClientRect(); if (q.top > 60) continue; out.steps++;
          for (const x of [130, 200, 260, 330]) { const e = document.elementFromPoint(x, q.top + q.height / 2); if (e && e !== bk && s.contains(e) && e.textContent.trim()) out.peeks.push(e.textContent.trim().slice(0, 30)); }
        }
        const h = [...s.querySelectorAll('h2, h3, .card')].find(e => e.offsetParent && e.getBoundingClientRect().top + scrollY > 300 && e.getBoundingClientRect().top + scrollY < max);
        if (h) { h.scrollIntoView({ block: 'start', behavior: 'instant' }); await frame(); out.jump = h.getBoundingClientRect().top >= bk.getBoundingClientRect().bottom - 1; }
        return out;
      }, id);
      if (r.skip) { console.log(`     ${id}: ${r.skip}`); continue; }
      if (r.steps) scrolled++;
      check(`${id}: nothing shows beside or under Back, the logo row is whole, jumps stop below it`, r.logo && r.jump && !r.peeks.length, JSON.stringify(r));
    }
    check('at least 20 screens were really scrolled', scrolled >= 20, scrolled);
    // The rest timer and the report photo pin just below the bar, not behind it.
    const pins = await p.evaluate(async () => {
      const out = {}, frame = () => new Promise(f => requestAnimationFrame(f));
      for (const [id, cls] of [['workout', 'wl-rest'], ['bloods', 'bi-pic']]) {
        window.__shred.tab(id); await new Promise(f => setTimeout(f, 400));
        const s = document.getElementById(id), box = document.createElement('div'); box.style.cssText = 'flex:none;height:3000px'; s.append(box);
        let e = s.querySelector('.' + cls); const own = !!e; if (!e) { e = document.createElement('div'); e.className = cls; e.textContent = 'x'; }
        e.hidden = false; if (!own) box.append(e); else box.style.height = '3000px';
        if (!s.classList.contains('on')) { out[id] = 'not open'; continue; }
        scrollTo(0, 1200); await frame(); await frame();
        const bk = s.querySelector(':scope > .back').getBoundingClientRect(), t = e.getBoundingClientRect(); out[id] = { bar: bk.bottom, top: t.top }; box.remove();
      }
      return out;
    });
    for (const id of ['workout', 'bloods']) check(`${id}: the pinned box sits below Back`, pins[id] && pins[id].top >= pins[id].bar && pins[id].top < pins[id].bar + 30, JSON.stringify(pins[id]));
    check('no page errors', !errs.length, errs.join(' | '));
  } finally { await b.close(); }
  console.log(`${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
