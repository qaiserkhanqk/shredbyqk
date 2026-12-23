// Logging a session done outside the app stays reachable when the app starts none (23 Dec 2026, ease build 2).
// "Trained without the app?" used to live only inside the session overview, which a doctor hold never opens.
// It now also shows under the Training card whenever that card is not a workout to start. The hold itself is untouched.
// Synthetic people only. Run (through the shared lock): run-browser.sh "$PWD" tests/train-log-line-ui.cjs Asia/Dubai
const path = require('path'), fs = require('fs');
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(typeof got === 'string' ? got : JSON.stringify(got) ?? '').slice(0, 400)}`}`); if (!ok) fails++; };
const KEY = 'shred_qk_v1';
(async () => {
  const b = await launch(), errs = [];
  async function person(health, size = { width: 375, height: 667 }) {
    const c = await b.newContext({ viewport: size, serviceWorkers: 'block' });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, decodeURIComponent(u)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.clock.install({ time: new Date('2026-12-21T09:00:00+04:00') }); // a Monday: a training day for a new plan
    await p.goto('https://shred.local/'); await p.waitForTimeout(600);
    await signUp(p, { route: 'physical', gender: 'man', name: 'Omar', health });
    await p.waitForFunction(k => !!JSON.parse(localStorage.getItem(k) || '{}').profile, KEY, { timeout: 20000 });
    await p.evaluate(() => window.__shred.tab('train')); await p.waitForTimeout(800);
    return { c, p };
  }
  const line = p => p.evaluate(() => { const el = document.querySelector('#trainLogLine'); if (!el) return null; const r = el.getBoundingClientRect(), bar = document.querySelector('.tabbar, nav.tabs, #tabbar')?.getBoundingClientRect();
    return { shown: !el.hidden && r.height > 0, text: el.textContent.trim(), heights: [...el.querySelectorAll('button')].map(x => Math.round(x.getBoundingClientRect().height)), filled: el.querySelectorAll('.cta').length, card: document.querySelector('#nextTitle')?.textContent, cta: document.querySelector('#nextCta')?.textContent, hasStart: !!document.querySelector('#nextCard:not([hidden]) #nextCta') }; });
  const S = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
  try {
    /* A doctor hold: no workout to start, and the log line is there. */
    { const { c, p } = await person({ ids: [], meds: '', safety: ['doctorNo'] });
      const l = await line(p);
      check('doctor hold: Training offers no workout to start (the hold is untouched)', !/start workout/i.test(l.cta || '') && !await p.isVisible('#todayDetails').catch(() => false), l);
      check('doctor hold: "Trained without the app?" is on the Training screen', !!l && l.shown && /Trained without the app\?/.test(l.text), l);
      check('it is a quiet line: two links, no second filled button', l.filled === 0 && l.heights.length === 2, l);
      check('both links are at least 44 px tall', l.heights.every(h => h >= 44), l.heights);
      const before = (await S(p)).checkins?.length || 0;
      await p.click('#trainLogLine [data-trainlog=log]'); await p.waitForTimeout(400);
      const after = await S(p);
      check('"Log it" saves a check-in to the same store as before (S.checkins), once', (after.checkins?.length || 0) === before + 1, [before, after.checkins?.length]);
      check('it says so in one line', /Session logged/.test(await p.textContent('#toast')), await p.textContent('#toast'));
      check('logging did not lift the hold or start a session', !(after.sessions || []).length && !!after.profile?.exSafety?.doctorNo && !/start workout/i.test((await line(p)).cta || ''), after.profile?.exSafety);
      await p.click('#trainLogLine [data-trainlog=rate]'); await p.waitForTimeout(400);
      check('"Rate effort" opens the same effort sheet', /How hard was today's session\?/.test(await p.textContent('#rsheetTitle').catch(() => '')), await p.textContent('#rsheet').catch(() => ''));
      await c.close(); }

    /* An ordinary training day: the line stays inside the session overview, so Training does not grow. */
    { const { c, p } = await person('none');
      const l = await line(p);
      check('a day with a workout to start: the line is not repeated on the card (it is in the session overview)', !!l && !l.shown, l);
      check('the original line and its ids are still in the page', await p.evaluate(() => !!document.querySelector('#checkinBtn') && !!document.querySelector('#logSession')));
      await c.close(); }
    check('no JavaScript errors', !errs.length, errs.slice(0, 3).join(' | '));
  } catch (e) { check('the test ran to the end', false, e.stack); }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
