// Sign-up: the one optional "Connect Apple Health" tap (js/app.js, js/health-ui.js connectAtSignup; QK, 23 Dec 2026).
// Synthetic data only; the Health plugin is a stand-in. Run: node tests/health-signup-connect.cjs
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };

async function page(b, { native, refuse = false }) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  if (native) await c.addInitScript(([refuse]) => {
    const asked = [], writes = []; window.__asked = asked; window.__writes = writes;
    const t = Date.now() - 2 * 864e5;
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { Health: {
      async requestAuthorization({ types, write = [] }) { if (refuse) throw new Error('Health data unavailable'); asked.push(...types); writes.push(...write); return { granted: null }; },
      async read({ types }) { return { samples: types.includes('body_mass') && asked.includes('body_mass') ? [{ type: 'body_mass', value: 81.4, unit: 'kg', start: t, end: t, tzOffsetMin: 240, source: { name: 'Scale', bundleId: 'scale' }, mine: false }] : [] }; },
    } } };
  }, [refuse]);
  await c.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 30000 });
  await p.click('#obMake'); await p.waitForSelector('#obAbout', { state: 'visible', timeout: 10000 });
  return { c, p, errs };
}

(async () => {
  const b = await launch();
  try {
    { // In a browser there is no health store: the card is not shown and sign-up is unchanged.
      const { c, p, errs } = await page(b, { native: false });
      check('website: no Apple Health card on "A little about you"', !(await p.isVisible('#obHealthLink')));
      check('website: no page errors', !errs.length, errs.join(' | ')); await c.close();
    }
    { // In the phone app: one tap, one sheet, nothing written, sign-up goes on.
      const { c, p, errs } = await page(b, { native: true });
      check('phone app: the card is shown on the first sign-up step', await p.isVisible('#obHealthLink'));
      check('the button names Apple Health', /^Connect Apple Health$/.test((await p.textContent('#obHealthBtn')).trim()));
      const why = await p.textContent('#obHealthWhy');
      check('one short line says what is read, that it stays on the phone, and that it can be skipped', /sleep, heart rate, steps and weight/.test(why) && /stays on this phone/.test(why) && /skip/i.test(why) && why.split(/\s+/).length <= 30, why);
      check('nothing is asked before the tap', (await p.evaluate(() => window.__asked.length)) === 0);
      await p.click('#obHealthBtn'); await p.waitForFunction(() => !document.getElementById('obHealthDone').hidden, null, { timeout: 10000 });
      const asked = await p.evaluate(() => window.__asked), writes = await p.evaluate(() => window.__writes);
      check('one request covers sleep, heart, breathing, temperature, blood oxygen, fitness estimate and weight', ['sleep', 'resting_hr', 'hrv_sdnn', 'breathing_rate', 'skin_temp', 'spo2', 'vo2max', 'body_mass'].every(t => asked.includes(t)), asked.join(','));
      check('sign-up asks to write nothing', writes.length === 0, writes.join(','));
      const done = await p.textContent('#obHealthDone');
      check('it says Connected and how WHOOP, Oura or Garmin get in', /^Connected\./.test(done) && /WHOOP, Oura or Garmin/.test(done) && /Apple Health/.test(done), done);
      check('the button is gone after connecting', !(await p.isVisible('#obHealthBtn')));
      check('the scale weight is offered in the weight box, not saved', (await p.inputValue('#obWeight')) === '81.4' && !(await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}').profile?.weightKg)));
      check('the choice is remembered for Me', await p.evaluate(() => { const h = window.__shred?.S?.health; return !!h?.asked?.sleep && !!h?.asked?.spo2; }));
      check('sign-up still goes on: Next is there', await p.isVisible('#aboutNext'));
      // Urdu (23 Dec 2026): when the app's language is Urdu the card is in Urdu script, right to left; names stay as written.
      await p.evaluate(() => document.dispatchEvent(new CustomEvent('qk:lang', { detail: { lang: 'ur' } }))); await p.waitForTimeout(300);
      const ur = await p.evaluate(() => { const el = document.getElementById('obHealthLink'); return { dir: el.getAttribute('dir'), lang: el.getAttribute('lang'), text: el.innerText }; });
      check('Urdu: the card is right-to-left, in Urdu script, with no English sentence left', ur.dir === 'rtl' && ur.lang === 'ur' && /[\u0600-\u06FF]{3}/.test(ur.text) && !/[A-Za-z]{3,}/.test(ur.text.replace(/Apple Health|WHOOP|Oura|Garmin/g, '')), JSON.stringify(ur));
      await p.evaluate(() => document.dispatchEvent(new CustomEvent('qk:lang', { detail: { lang: 'en' } }))); await p.waitForTimeout(200);
      check('…and back in English when the language is English', /^Connected\./.test((await p.textContent('#obHealthDone')).trim()));
      check('phone app: no page errors', !errs.length, errs.join(' | ')); await c.close();
    }
    { // Health not available on the device: a plain line, and sign-up is not blocked.
      const { c, p, errs } = await page(b, { native: true, refuse: true });
      await p.click('#obHealthBtn'); await p.waitForFunction(() => !document.getElementById('obHealthDone').hidden, null, { timeout: 10000 });
      check('a refusal says so plainly and points to Me', /Could not connect just now\. You can do this later in Me\./.test(await p.textContent('#obHealthDone')));
      check('…and the button and Next are still usable', await p.isEnabled('#obHealthBtn') && await p.isVisible('#aboutNext'));
      check('refusal: no page errors', !errs.length, errs.join(' | ')); await c.close();
    }
  } catch (e) { check('run completed', false, e.stack); }
  await b.close();
  console.log(fails ? `health-signup-connect: ${fails} FAILED` : 'health-signup-connect: all pass'); process.exit(fails ? 1 : 0);
})();
