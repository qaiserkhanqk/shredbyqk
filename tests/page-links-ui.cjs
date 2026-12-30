// Something entered on one page changes today's advice on the others, with no restart (QK, 29 Dec 2026; js/announce.js,
// js/dept-verdicts.js, js/twin-supervise.js). Made-up member. Run: NODE_PATH=<playwright> node tests/page-links-ui.cjs
const { launch } = require('./browser.cjs'); const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
let fails = 0; const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
setTimeout(() => { console.log('FAIL the run did not finish within 6 minutes'); process.exit(1); }, 6 * 60e3).unref();
(async () => {
  const b = await launch(), errs = [], twin = [], sent = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    p.on('console', m => { if (/^twin check/.test(m.text())) twin.push(m.text()); });
    await p.goto('https://shred.local/'); await p.waitForTimeout(400); await signUp(p, { name: 'Test', age: 30 }); await p.waitForTimeout(1500);
    p.on('request', r => { const u = r.url(); if (!u.startsWith('https://shred.local/') && !/^(data|blob):|fonts\./.test(u)) sent.push(u); });
    const go = async id => { await p.evaluate(x => window.__shred.tab(x), id); await p.waitForTimeout(400); }, saves = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}').dayBrain?.days || {});
    const at = async () => Math.max(0, ...Object.values(await saves()).map(x => x.at || 0));
    /** Waits for a decision made after `t`; false when none came. */
    const newer = async t => { for (let i = 0; i < 40; i++) { if (await at() > t) return true; await p.waitForTimeout(250); } return false; };

    await go('sleep'); check('a new member sees no bedtime advice on Sleep', !(await p.$('#slEarly')));
    let t = await at(); await p.evaluate(() => { const d = document.querySelector('#slEntryFold'); if (d) d.open = true; });
    await p.fill('#slBed', '02:00'); await p.fill('#slWake', '06:30'); await p.waitForTimeout(150); await p.click('#slSave');
    check('Sleep: a short night is saved and today is decided again', await newer(t));
    await p.waitForTimeout(600); await go('today'); await p.waitForTimeout(400);
    check('Home says bed a little earlier, with no restart', /30 minutes earlier/.test(await p.evaluate(() => document.querySelector('#today')?.textContent || '')));
    await go('sleep'); check('Sleep says it too, once', (await p.$$('#slEarly')).length === 1);
    await go('food'); await p.waitForSelector('[data-water="1"]', { timeout: 10000 }); t = await at(); await p.click('[data-water="1"]');
    check('Food: one glass of water reaches today\'s decision', await newer(t));
    t = await at(); await p.waitForTimeout(4000); check('nothing entered, nothing decided again (no loop)', await at() === t, `${t} ${await at()}`);
    check('the Twin found every page following today\'s decision', twin.length === 0, twin.join(' | '));
    check('nothing left the phone', sent.length === 0, sent.join(' '));
    check('no JavaScript errors', errs.length === 0, errs.join(' | '));
    await go('sleep'); await p.screenshot({ path: process.env.SHOT || '/dev/null', type: 'png' }).catch(() => {});
  } catch (e) { check('the run finished', false, e.stack || e.message); }
  await b.close(); console.log(fails ? `\npage-links: ${fails} FAILED` : '\npage-links: all pass'); process.exit(fails ? 1 : 0);
})();
