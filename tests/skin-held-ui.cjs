// Dark spots and uneven tone are hidden on the real screens, and opening every screen that reads a saved scan leaves the
// scan byte for byte as it was, on the page and in the phone's storage (1 Jan 2027, js/skinheld.js). Made-up numbers, no photo.
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + String(d).slice(0, 400) : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); return fs.existsSync(f) ? r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }) : r.fulfill({ status: 404, body: '' }); };
(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route(u => !/^(data|blob):/.test(u.href), r => r.abort()); await c.route('https://shred.local/**', serve);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await finishSignUp(p);
    await p.evaluate(() => {
      const S = window.__shred.S, D = 864e5, zone = v => ({ scores: { tone: v, spots: v, redness: 12, shine: 30, texture: 10, breakouts: 0, pores: 0 }, counts: { breakouts: 0, pores: 0 }, grain: 0.2 });
      const scan = (id, ago, v) => ({ id, at: Date.now() - ago * D, light: { L: 60, side: 2, warm: 0 }, lightOk: true, v: 99, zones: Object.fromEntries(['forehead', 'nose', 'cheekL', 'cheekR', 'chin'].map(z => [z, zone(v)])) });
      S.profile.age = 30; S.profile.ageBand = '18+'; S.skinCheck = { checks: [scan('h1', 60, 90), scan('h2', 12, 92), scan('h3', 1, 95)], keepPhotos: false, worries: {} };
      const sk = ((S.beauty ||= {}).skin ||= {}); sk.routine = { ...(sk.routine || {}), answers: { type: 'normal', sensitive: 'no', concerns: ['none'] /* 1 Jan 2027: the app never saves this empty; "Just the basics" is 'none' */, preg: 'no', rx: ['none'], at: Date.now() }, adjust: [{ id: 'mine', rule: 'pigment', area: 'face', at: Date.now() - 40 * D, recheckAt: Date.now() - 5 * D, undone: false, offered: true }], products: [] };
      window.__was = JSON.stringify(S.skinCheck.checks);
    });
    const same = () => p.evaluate(() => JSON.stringify(window.__shred.S.skinCheck.checks) === window.__was), BAD = /pigmentation|dark spots|uneven tone/i;
    const words = sel => p.evaluate(q => [...document.querySelectorAll(q)].map(e => { const k = e.cloneNode(true); k.querySelectorAll('button[data-srq], .chip, select, option').forEach(x => x.remove()); return k.textContent; }).join(' ').replace(/\s+/g, ' '), sel);
    for (const [id, boxes] of [['skin', '#skPhotoCheck, #skSummary'], ['skincheck', '#scHistory, #scResult'], ['skinroutine', '#skinroutine .sr-adjust, [data-srreview]'], ['longevity', ''], ['twin', ''], ['progress', ''], ['me', ''], ['skinhair', ''], ['home', '']]) {
      const opened = await p.evaluate(i => { if (!document.getElementById(i)) return false; window.__shred.tab(i); return true; }, id); if (!opened) { console.log(`note ${id}: no such page here`); continue; }
      await p.waitForTimeout(900); await p.evaluate(i => document.querySelectorAll(`#${i} details`).forEach(d => { d.open = true; }), id); await p.waitForTimeout(250);
      check(`${id}: opening it leaves the saved scans as they were`, await same());
      if (boxes) { const t = (await words(boxes)).replace(/Dark spots or uneven tone: a phone picture could not tell these apart[^.]*?(?=[A-Z]|\.|$)/, ''); /* the line that says why there is no result is not a reading */ check(`${id}: neither reading is shown`, !BAD.test(t), t.match(new RegExp(`.{0,120}(${BAD.source}).{0,80}`, 'i'))?.[0]); }
    }
    await p.evaluate(() => window.__shred.tab('skincheck')); await p.waitForTimeout(600); await p.evaluate(() => { document.querySelector('#scMore').open = true; document.querySelector('#scHistory [data-sc=open]')?.click(); }); await p.waitForTimeout(700);
    const old = await words('#scResult'); check('an old scan opens, shows its shine, and neither reading', /Shine/i.test(old) && !BAD.test(old), old); check('viewing an old scan leaves it as it was', await same());
    await p.evaluate(() => window.__shred.tab('skinroutine')); await p.waitForTimeout(800);
    check('the accepted step says it is yours to keep, and asks for no photo', await p.evaluate(() => { const e = document.querySelector('[data-srreview="mine"]'); return !!e && /does not check dark marks any more/.test(e.textContent) && !e.querySelector('[data-go=skincheck]'); }));
    check('the accepted step is still in the routine', await p.evaluate(() => /tinted/i.test(document.querySelector('#skinroutine').textContent) && !window.__shred.S.beauty.skin.routine.adjust[0].undone));
    await p.reload(); await p.waitForFunction(() => window.__shred?.S?.skinCheck, null, { timeout: 20000 }); const kept = await p.evaluate(() => JSON.stringify(window.__shred.S.skinCheck.checks.map(c => [c.id, c.zones])));
    check('after closing and reopening the app both numbers are still in every saved scan', (kept.match(/"spots":9[025]/g) || []).length === 15 && (kept.match(/"tone":9[025]/g) || []).length === 15, kept.slice(0, 200));
    check('no page error', !errs.length, errs.join(' | '));
  } catch (e) { fails++; console.log('FAIL stopped: ' + e.message.slice(0, 300)); } finally { await b.close(); }
  console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
})();
