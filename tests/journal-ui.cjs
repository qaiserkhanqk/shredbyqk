// The member's own daily items (js/journal.js, js/daytags.js; 1 Jan 2027): typed to Muhammad, added on one tap, counted on the
// Nutrition page, taken out again; a medicine is never added. 375 and 320 wide. SHOTS=folder saves pictures.
// Run: TZ=Asia/Dubai node tests/journal-ui.cjs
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
  const say = async t => { await p.fill('#chatText', t); await p.click('#chatForm .cta'); await p.waitForTimeout(1800); return p.evaluate(() => [...document.querySelectorAll('#chatThread .chat-msg.assistant')].pop()?.innerText || ''); };
  const F = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).food || {});
  try {
    await p.goto('https://shred.local/', { timeout: 60000 }); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p, { route: 'physical' }); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    await p.click('#talkBtn'); await p.waitForTimeout(400); await p.click('#talkAssistant [data-talk-chat]'); await p.waitForSelector('#chatSheet:not([hidden])'); await p.waitForTimeout(500);
    const med = await say("I've been taking ibuprofen every morning. Can I track that?");
    check('a medicine gets no "Add to journal" button', !(await p.$$eval('#chatThread [data-chatact]', x => x.some(b => /journal/i.test(b.textContent)))) && !/in your journal/i.test(med), med);
    const r = await say("I've been having a ginger shot every morning. Can I track that?");
    check('Muhammad says it back and offers one button', /Ginger shot/.test(r) && /Add to journal/.test(r) && !BAD.test(r), r); await shot('journal-chat-375');
    check('nothing is added before the tap', !((await F()).customTags || []).length);
    await p.locator('#chatThread [data-chatact]').last().click(); await p.waitForTimeout(500);
    check('one tap adds it and marks today', (await F()).customTags?.[0]?.label === 'Ginger shot' && Object.values((await F()).dayTags || {}).flat().includes('c:ginger-shot'), await F());
    await p.click('#chatThread [data-chatgo="food-journal"]'); await p.waitForTimeout(900);
    for (const w of [375, 320]) {
      await p.setViewportSize({ width: w, height: 812 }); await p.evaluate(() => document.querySelector('#tagFold').scrollIntoView({ block: 'start' })); await p.waitForTimeout(300);
      check(`${w}: the link opens the journal, with the item on`, await p.isVisible('.jr-row') && await p.$eval('[data-daytag="c:ginger-shot"]', b => b.getAttribute('aria-pressed') === 'true'));
      check(`${w}: it fits`, await fits('#foodTags')); await shot(`journal-${w}`);
    }
    await p.click('[data-jstep="1"]'); await p.fill('[data-jat]', '08:15'); await p.waitForTimeout(300);
    const note = Object.values((await F()).dayNotes || {})[0]?.['c:ginger-shot']; check('how many and what time are saved', note?.n === 2 && note?.at === '08:15', note);
    await p.click('[data-jstep="-1"]'); await p.click('[data-jstep="-1"]'); await p.waitForTimeout(200); check('down to none: not had today, the item stays', !(await p.$('.jr-row')) && (await F()).customTags.length === 1);
    p.once('dialog', d => d.accept('Ibuprofen')); await p.click('[data-daytag-add]'); await p.waitForTimeout(200); check('the Add button refuses a medicine too', (await F()).customTags.length === 1);
    p.once('dialog', d => d.accept('Cold shower')); await p.click('[data-daytag-add]'); await p.waitForTimeout(200); check('the Add button adds an item', (await F()).customTags.length === 2);
    p.once('dialog', d => d.accept()); await p.click('[data-jgone]'); await p.waitForTimeout(200); check('an item can be taken out', (await F()).customTags.length === 1 && !(await p.$('.jr-row')));
    check('no errors on the page', !errs.length, errs);
  } catch (e) { check('the test ran to the end', false, e.stack); }
  await b.close(); console.log(fails ? `journal-ui: ${fails} FAILED` : 'journal-ui: all pass'); process.exitCode = fails ? 1 : 0;
})();
