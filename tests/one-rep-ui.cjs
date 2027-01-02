// The one-rep max on the Strength card (js/strength-ui.js, js/lifthistory.js; 1 Jan 2027): the number with its date and change,
// See all, Add entry, and the records on a lift's history sheet. At 375 and 320 wide. SHOTS=folder saves pictures.
// Run: TZ=Asia/Dubai node tests/one-rep-ui.cjs
const path = require('path'), fs = require('fs'), { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(typeof got === 'string' ? got : JSON.stringify(got) ?? '').slice(0, 400)}`}`); if (!ok) fails++; };
const BAD = /\baccurate|validated|diagnos|\btreat|\bcure|unlock|elevate|revolutionise|game-changer|guarantee|undefined|NaN|\bnull\b/i;
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u);
    return fs.existsSync(f) ? r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }) : r.fulfill({ status: 404, body: '' }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message));
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s), shot = n => (process.env.SHOTS ? p.screenshot({ path: path.join(process.env.SHOTS, n + '.png') }) : null);
  const fits = s => p.evaluate(s => { const e = document.querySelector(s), w = innerWidth; return !!e && [...e.querySelectorAll('*')].every(x => { const r = x.getBoundingClientRect(); return !r.width || (r.right <= w + 1 && r.left >= -1); }); }, s);
  const open = async () => { await p.reload({ timeout: 40000 }); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelector('#meBtn').click()); await p.waitForTimeout(900); await p.evaluate(() => { for (let e = document.querySelector('#stOne'); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; document.querySelector('#strengthCard').scrollIntoView({ block: 'start' }); }); await p.waitForTimeout(300); };
  try {
    await p.goto('https://shred.local/', { timeout: 40000 }); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')), now = Date.now(), D = 864e5, mk = (ex, name, d, kg, reps, m = 0) => ({ at: now - d * D + m * 60000, ex, name, kg, reps, rir: 2.5, manual: true });
      S.prefs = { ...(S.prefs || {}), checkin: false }; delete S.wl;
      S.sessions = [mk('squat', 'Barbell Squat', 15, 80, 5), mk('squat', 'Barbell Squat', 15, 80, 5, 4), mk('benchPress', 'Bench Press', 9, 60, 5), mk('squat', 'Barbell Squat', 8, 85, 5), mk('benchPress', 'Bench Press', 2, 57.5, 5), mk('squat', 'Barbell Squat', 1, 90, 4), mk('squat', 'Barbell Squat', 1, 90, 3, 5)];
      localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    for (const w of [375, 320]) {
      await p.setViewportSize({ width: w, height: 812 }); await open();
      if (!await p.isVisible('#stOne .or-now')) console.log('hidden by', await p.evaluate(() => { const o = []; for (let e = document.querySelector('#stOne'); e && e !== document.body; e = e.parentElement) o.push(`${e.tagName}#${e.id}.${e.className} hidden=${e.hidden} open=${e.open} display=${getComputedStyle(e).display}`); return o.join(' | '); }));
      check(`${w}: the card opens with the estimate and its change`, await p.isVisible('#stOne .or-now') && /102 kg/.test(await text('#stOne')) && /\+3%/.test(await text('#stOne')), await text('#stOne'));
      check(`${w}: the number sits above the lift picker and the chart`, await p.evaluate(() => document.querySelector('#stOne').getBoundingClientRect().top < document.querySelector('#stLift').getBoundingClientRect().top));
      check(`${w}: nothing runs off the side`, await fits('#strengthCard')); await shot(`1rm-card-${w}`);
      await p.click('[data-orall]'); await p.waitForTimeout(300);
      check(`${w}: See all lists each lift, most trained first`, /squat[\s\S]*102 kg[\s\S]*bench[\s\S]*67 kg[\s\S]*−4%/i.test(await text('#orAll')) && await fits('#orAll'), await text('#orAll')); await shot(`1rm-all-${w}`);
      await p.click('[data-orex="squat"]'); await p.waitForTimeout(300); const sheet = await text('#rsheetBody');
      check(`${w}: a lift's sheet opens with the number and its records`, /102 kg/.test(sheet) && /Personal records/i.test(sheet) && /90 kg × 4/.test(await text('#orRecs')) && /88%/.test(await text('#orRecs')) && /630 kg/.test(await text('#orRecs')), sheet);
      check(`${w}: none of the banned words, and it fits`, !BAD.test(sheet) && await fits('#rsheetBody'), sheet); await shot(`1rm-sheet-${w}`);
      await p.evaluate(() => document.querySelector('#orRecs').scrollIntoView({ block: 'center' })); await shot(`1rm-records-${w}`);
    }
    await open(); const count = k => p.evaluate(k => (JSON.parse(localStorage.getItem('shred_qk_v1'))[k] || []).length, k), was = await count('sessions');
    await p.click('#stOne [data-oradd]'); await p.waitForTimeout(300); await shot('1rm-add-320'); await p.click('#orSave');
    check('an empty entry is refused, in words', /Check the weight/.test(await text('#orBad')) && await count('maxLog') === 0);
    await p.fill('#orKg', '110'); await p.fill('#orReps', '1'); await p.click('#orSave'); await p.waitForTimeout(500);
    const e = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).maxLog?.[0]);
    check('an entry is saved once, apart from the workouts, and the sheet shows the new number', await count('maxLog') === 1 && await count('sessions') === was && e?.kg === 110 && e.reps === 1 && /113\.5 kg/.test(await text('#rsheetBody .or-now')), [e, await text('#rsheetBody .or-now')]);
    check('no errors on the page', !errs.length, errs);
  } catch (e) { check('the test ran to the end', false, e.stack); }
  await b.close(); console.log(fails ? `one-rep-ui: ${fails} FAILED` : 'one-rep-ui: all pass'); process.exitCode = fails ? 1 : 0;
})();
