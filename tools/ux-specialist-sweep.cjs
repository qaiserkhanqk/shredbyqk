// UX audit sweep for the specialist screens (18 Dec 2026, ux-specialist). For each screen: open it through the app's
// own router, record every visible control (name, size, target), data-go targets that do not resolve to a screen,
// controls that look enabled but are disabled, content wider than the phone, banned app words, and page errors.
// Writes JSON + small screenshots to OUT. Audit tool only: it asserts nothing.
// Run: NODE_PATH=<playwright> node tools/ux-specialist-sweep.cjs [out-dir] [w] [h] [seed]
const path = require('path'), fs = require('fs');
const { launch, finishSignUp, fixClock } = require('../tests/browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const OUT = process.argv[2] || '/tmp/ux-sweep'; const W = +(process.argv[3] || 390), H = +(process.argv[4] || 844); const SEED = process.argv[5] || 'blank';
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
const SCREENS = (process.env.SCREENS || 'longevity,health,bloods,family,bodycomp,fitage,vitals,skin,skinroutine,skincheck,hair,scalp,gut,senses,hearing,brain,braincheck,calm,help,reader,quran,cycle,talk,report,board,gait,scan,combine,lab,perflab').split(',');
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', deviceScaleFactor: 1 });
  await fixClock(c);
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com|anthropic|googleapis/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss());
  await p.goto('https://shred.local/'); await finishSignUp(p); await p.waitForTimeout(800);
  if (SEED !== 'blank') { const fn = fs.readFileSync(SEED, 'utf8'); await p.evaluate(`(() => { const S = window.__shred.S; (${fn})(S); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); })()`); await p.reload(); await p.waitForTimeout(1200); }
  const report = [];
  for (const id of SCREENS) {
    const e0 = errs.length;
    await p.evaluate(i => window.__shred.tab(i), id); await p.waitForTimeout(1100);
    await p.evaluate(() => window.scrollTo(0, 0));
    const r = await p.evaluate(({ W }) => {
      const scr = document.querySelector('.screen.on'); if (!scr) return { on: null };
      const ids = new Set([...document.querySelectorAll('.screen')].map(s => s.id));
      const visible = el => { const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('[hidden]'); };
      const name = el => (el.getAttribute('aria-label') || el.textContent || el.value || el.title || '').replace(/\s+/g, ' ').trim().slice(0, 70);
      const ctrls = [...scr.querySelectorAll('button, a[href], input, select, textarea, summary, [role=button], [tabindex="0"]')].filter(visible).map(el => {
        const r = el.getBoundingClientRect();
        return { tag: el.tagName.toLowerCase(), name: name(el), go: el.dataset.go || null, tab: el.dataset.tab || null, w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), y: Math.round(r.top + scrollY),
          disabled: !!el.disabled || el.getAttribute('aria-disabled') === 'true', cls: el.className?.toString().slice(0, 40) };
      });
      const badGo = ctrls.filter(c => c.go && !ids.has(c.go) && !['calm-now', 'health', 'mind', 'me', 'settings'].includes(c.go));
      const unnamed = ctrls.filter(c => !c.name && c.tag !== 'input');
      const small = ctrls.filter(c => (c.w < 44 || c.h < 44) && !['input', 'select', 'textarea'].includes(c.tag));
      const wide = [...scr.querySelectorAll('*')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > W + 1 && visible(el) && !el.closest('[class*=scroll], .tcal-strip, .hscroll, [style*="overflow"]'); }).slice(0, 8).map(el => `${el.tagName}.${el.className}#${el.id}:${Math.round(el.getBoundingClientRect().right)}`);
      const text = scr.innerText; const banned = (text.match(/\b(accurate|validated|diagnos\w*|treat|treats|cure|cures|unlock\w*|elevate\w*)\b/gi) || []);
      const backs = [...scr.querySelectorAll(':scope > .back, .back')].filter(visible).map(b => ({ text: b.textContent.trim(), to: b.dataset.to || null, aria: b.getAttribute('aria-label') }));
      return { on: scr.id, h: Math.round(scr.scrollHeight), ctrls: ctrls.length, badGo, unnamed, small: small.length, smallList: small.slice(0, 12).map(s => `${s.name}(${s.w}x${s.h})`), wide, banned: [...new Set(banned)], backs, heads: [...scr.querySelectorAll('h1,h2')].filter(visible).map(h => h.textContent.trim().slice(0, 50)).slice(0, 8), all: ctrls };
    }, { W });
    r.req = id; r.errors = errs.slice(e0);
    await p.screenshot({ path: path.join(OUT, `${id}-${W}x${H}.png`), type: 'png' });
    report.push(r);
    console.log(`${id.padEnd(12)} on=${r.on} ctrls=${r.ctrls} small=${r.small} badGo=${JSON.stringify(r.badGo?.map(x => x.go))} unnamed=${r.unnamed?.length} wide=${r.wide?.length} banned=${JSON.stringify(r.banned)} backs=${JSON.stringify(r.backs)} errs=${r.errors.length}`);
  }
  fs.writeFileSync(path.join(OUT, `sweep-${W}x${H}-${path.basename(SEED)}.json`), JSON.stringify(report, null, 1));
  await b.close();
})();
