// Browser test: the emergency button in Muhammad's chat, through the app's real start-up, a real sign-up and real taps.
// Run: NODE_PATH=<playwright> node tests/chat-emergency-ui.cjs   (SHOT=<path prefix> saves screenshots)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const start = async (timezoneId, storageState) => {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 375, height: 667 }, timezoneId, ...(storageState ? { storageState } : {}) });
    await c.route('https://shred.local/**', serve); await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await p.waitForTimeout(600); await finishSignUp(p); await p.waitForTimeout(600);
    return { c, p };
  };
  const openChat = async p => { await p.click('#talkBtn'); await p.waitForTimeout(400); await p.click('#talkAssistant [data-talk-chat]'); await p.waitForSelector('#chatSheet:not([hidden])'); await p.waitForTimeout(500); };
  const tels = p => p.$$eval('#chatSos a', a => a.map(x => x.getAttribute('href')));
  // Each button's middle is on the screen and nothing lies over it.
  const clear = p => p.$$eval('#chatSos a, #chatSos button', a => a.length > 0 && a.every(x => { const q = x.getBoundingClientRect(), t = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); return q.top >= 0 && q.bottom <= innerHeight && q.left >= 0 && q.right <= innerWidth && (x === t || x.contains(t)); }));
  // The page must offer every number the button offers, in the same countries, and no number when the button has none.
  const agree = async (p, name, want) => { const btn = await tels(p); await p.click('#chatSheet .chat-head [data-chatgo="help"]'); await p.waitForTimeout(400);
    const page = await p.evaluate(() => ({ tel: [...document.querySelectorAll('#help a[href^="tel:"]')].map(a => a.getAttribute('href')), ids: [...document.querySelectorAll('#helpCall [data-helpcountry]')].map(x => x.dataset.helpcountry).join(), ask: !!document.querySelector('#helpAskCountry'), ur: !document.getElementById('helpUr').hidden }));
    check(`${name}: page and button agree (${want || 'asks'})`, page.ids === want && btn.every(x => page.tel.includes(x)) && (btn.length ? !page.ask : !page.tel.length && page.ask === (want === '')) && page.ur === /uae|pakistan/.test(want), JSON.stringify({ btn, page })); };
  const shot = async (p, n) => { if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}-${n}.png` }); };
  // A real tap at the button's middle. The call itself is stopped here; what is checked is that the tap reaches the link.
  const tap = async (p, sel) => { await p.evaluate(() => { window.__tap = null; document.addEventListener('click', e => { const a = e.target.closest('a[href^="tel:"]'); if (a) { window.__tap = [a.getAttribute('href'), e.defaultPrevented]; e.preventDefault(); } }, { once: true }); });
    const r = await p.locator(sel).first().boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); return p.evaluate(() => window.__tap); };
  try {
    const { c, p } = await start('Asia/Dubai');
    await openChat(p);
    check('signed up in Dubai: 998 only', same(await tels(p), ['tel:998']), String(await tels(p)));
    check('on screen and uncovered, 375 wide', await clear(p)); await shot(p, '375');
    check('a tap calls 998', same(await tap(p, '#chatSos a'), ['tel:998', false]), String(await p.evaluate(() => window.__tap)));
    for (const [w, h, n] of [[375, 400, '375-keyboard'], [320, 568, '320'], [320, 315, '320-keyboard']]) {
      await p.setViewportSize({ width: w, height: h }); await p.click('#chatText'); await p.waitForTimeout(400);
      await p.evaluate(() => { const s = document.querySelector('.chat-sheet'); s.scrollTop = s.scrollHeight; }); await p.waitForTimeout(200);
      check(`${n}: the button is on screen while typing`, await clear(p));
      check(`${n}: the message box and Send are on screen and uncovered`, await p.evaluate(() => ['#chatText', '#chatForm .cta'].every(q => { const x = document.querySelector(q), r = x.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.bottom <= innerHeight && (x === t || x.contains(t)); })));
      await shot(p, n);
    }
    await p.setViewportSize({ width: 375, height: 667 });
    await p.fill('#chatText', 'How much protein do I need?'); await p.click('#chatForm .cta'); await p.waitForTimeout(2500);
    check('still there after a message is sent', await clear(p) && same(await tels(p), ['tel:998']));
    const state = await c.storageState(); await agree(p, 'Dubai', 'uae'); await shot(p, 'help-dubai'); await c.close();
    // The same phone in other places, and each country chosen on Help now.
    const away = await start('Asia/Karachi', state); await openChat(away.p);
    check('signed up in Dubai, now in Karachi: both, each named', same(await tels(away.p), ['tel:998', 'tel:1122', 'tel:15']) && /UAE\s*998[\s\S]*Pakistan\s*1122[\s\S]*Pakistan police\s*15/.test(await away.p.innerText('#chatSos')), await away.p.innerText('#chatSos'));
    await away.p.setViewportSize({ width: 320, height: 315 }); await away.p.click('#chatText'); await away.p.waitForTimeout(400); await shot(away.p, '320-keyboard-both');
    check('320-keyboard, both countries: every number on screen', await clear(away.p));
    check('320-keyboard, both countries: two rows at most', await away.p.evaluate(() => document.getElementById('chatSos').offsetHeight <= 112), String(await away.p.evaluate(() => document.getElementById('chatSos').offsetHeight)));
    await away.p.setViewportSize({ width: 375, height: 667 });
    await agree(away.p, 'Karachi after Dubai', 'uae,pakistan'); check('the page keeps the 1122 note', /only parts of other provinces/.test(await away.p.innerText('#helpCall'))); await openChat(away.p);
    for (const [id, want] of Object.entries({ uae: ['998'], pakistan: ['1122', '15'], uk: ['999'], us: ['911'], canada: ['911'], australia: ['000'], germany: ['112'], india: [], singapore: ['995'] })) {
      await away.p.click('#chatSheet .chat-head [data-chatgo="help"]'); await away.p.waitForTimeout(300);
      await away.p.evaluate(() => { const d = document.querySelector('#helpWhere'); if (d) d.open = true; }); await away.p.click(`[data-helpset="${id}"]`); await away.p.waitForTimeout(200); await openChat(away.p);
      check(`chosen on Help now: ${id} ${want}`, same(await tels(away.p), want.map(n => 'tel:' + n)), String(await tels(away.p)));
      await agree(away.p, `chosen ${id}`, id); await openChat(away.p);
    }
    await away.c.close();
    const paris = await start('Europe/Paris', state); await openChat(paris.p);
    check('in Paris: no guessed number', !(await tels(paris.p)).length && await clear(paris.p)); await shot(paris.p, 'paris');
    await tap(paris.p, '#chatSos [data-chatsos]'); await paris.p.waitForTimeout(500);
    check('its button closes the chat and opens Help now', await paris.p.evaluate(() => document.getElementById('help').classList.contains('on') && document.getElementById('chatSheet').hidden));
    const ask = await paris.p.evaluate(() => { const t = document.getElementById('help'), q = document.getElementById('helpAskCountry'); return { q: q?.innerText || '', tel: t.querySelectorAll('a[href^="tel:"]').length, urdu: !document.getElementById('helpUr').hidden, top: q ? q.getBoundingClientRect().top < innerHeight : false }; });
    check('the page asks for the country first and shows no number', /Which country are you in\?/.test(ask.q) && /local emergency number/.test(ask.q) && !ask.tel && !ask.urdu && ask.top, JSON.stringify(ask));
    await shot(paris.p, 'paris-help'); await paris.p.click('#helpAskCountry [data-helpset="germany"]'); await paris.p.waitForTimeout(300);
    check('Germany: ambulance 112, police 110, with the day they were checked', await paris.p.evaluate(() => { const t = document.getElementById('helpCall').innerText; return /Ambulance\s*112/.test(t) && /Police\s*110/.test(t) && /checked 2027-01-01/.test(t); }));
    check('choosing a country there shows its number', await paris.p.evaluate(() => !document.getElementById('helpAskCountry') && !!document.querySelector('#helpCall a[href="tel:112"]')));
    await openChat(paris.p); check('and the button follows', same(await tels(paris.p), ['tel:112'])); await paris.c.close();
  } catch (e) { check('ran to the end', false, e.message); }
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close(); console.log(`${count - fails}/${count} passed`); process.exit(fails ? 1 : 0);
})();
