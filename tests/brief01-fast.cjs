// Brief 01 (25 Dec 2026): the everyday path in a real browser. Synthetic member, no account, no network beyond the app's
// own files (every outside request is refused and counted). Two things:
//   1. the trip journey through the real chat and Home: one preview, Accept / Review / Keep current, saved offline,
//      still there after a restart, cancelled from Home;
//   2. measured timings, PRINTED and never used to pass or fail (this machine's load decides them, not the code):
//      cold and warm open, tap-to-reply for an answer made on the phone, and which scripts load before first use.
// Run: NODE_PATH=<playwright> node tests/brief01-fast.cjs      (add --json for the figures as JSON on the last line)
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let fails = 0; const M = {};
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const got = []; // every app file asked for, in order
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); got.push(p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const outside = []; await c.route(u => !/^https:\/\/(shred\.local|fonts\.(googleapis|gstatic)\.com)\//.test(u.href), r => { outside.push(r.request().url()); r.fulfill({ status: 500, body: '' }); });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    const K = 'shred_qk_v1', read = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), K);
    const nav = () => p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) }; });

    /* ---------- cold open ---------- */
    let t = Date.now(); await p.goto('https://shred.local/', { timeout: 120000 }); await p.waitForSelector('#obMake', { state: 'visible', timeout: 120000 });
    M.coldFirstUsefulMs = Date.now() - t; M.coldNav = await nav(); M.coldFiles = got.length; M.coldPlacesLoaded = got.some(f => /places-/.test(f));
    await signUp(p, { goal: 'muscle', name: 'Synthetic' }); await p.waitForTimeout(300);
    check('sign-up reaches Home with no outside request needed', await p.isVisible('#talkBtn'));

    /* ---------- warm open (same browser, files cached by the test server only in the sense of a second visit) ---------- */
    got.length = 0; t = Date.now(); await p.reload({ timeout: 120000 }); await p.waitForSelector('#talkBtn', { state: 'visible', timeout: 120000 });
    M.warmFirstUsefulMs = Date.now() - t; M.warmNav = await nav(); M.warmFiles = got.length; M.warmPlacesLoaded = got.some(f => /places-/.test(f));

    /* ---------- Muhammad: an answer made on the phone ---------- */
    await p.evaluate(() => scrollTo(0, 0)); await p.click('#talkBtn'); await p.waitForTimeout(300); await p.click('#talkAssistant [data-talk-chat]'); await p.waitForSelector('#chatText', { state: 'visible' });
    const count = () => p.evaluate(() => document.querySelectorAll('#chatThread .chat-msg.assistant').length);
    const say = async text => { const n = await count(); await p.fill('#chatText', text); const t0 = Date.now(); await p.press('#chatText', 'Enter');
      await p.waitForFunction(k => document.querySelectorAll('#chatThread .chat-msg.assistant').length > k, n, { timeout: 60000 }); const ms = Date.now() - t0;
      return { ms, text: await p.evaluate(() => [...document.querySelectorAll('#chatThread .chat-msg.assistant')].at(-1).innerText) }; };
    const before = await read();
    let r = await say("I'm going to Dubai for three days and won't have a gym.");
    M.tripQuestionMs = r.ms;
    check('the trip sentence gets ONE short question, not a form', /Which day do you leave\?/.test(r.text), r.text.slice(0, 200));
    r = await say('tomorrow'); M.tripPreviewMs = r.ms;
    check('one combined preview: training, food, recovery and reminders together', ['Training:', 'Food:', 'Recovery:', 'Reminders:'].every(k => r.text.includes(k)) && /For these dates only/.test(r.text), r.text.slice(0, 400));
    const btns = () => p.evaluate(() => [...document.querySelectorAll('#chatThread .chat-msg.assistant')].at(-1).querySelectorAll('[data-trip]').length ? [...[...document.querySelectorAll('#chatThread .chat-msg.assistant')].at(-1).querySelectorAll('[data-trip]')].map(x => x.textContent.trim()) : []);
    check('three choices: Accept, Review, Keep current', (await btns()).join('|') === 'Accept|Review|Keep current', (await btns()).join('|'));
    check('showing the preview changed nothing saved', JSON.stringify((await read()).trips || null) === JSON.stringify(before.trips || null) && JSON.stringify((await read()).plan) === JSON.stringify(before.plan));
    // The restaurant lists load by themselves once the phone is idle (js/app.js), so by now they may be there. Recorded, not judged:
    // whether they were asked for before the first screen was usable is in coldPlacesLoaded / warmPlacesLoaded below.
    M.placesFilesByNow = got.filter(f => /places-/.test(f)).length;
    // Review: day by day, same card
    await p.click('#chatThread .chat-msg.assistant:last-of-type [data-trip^="review"]'); await p.waitForTimeout(200);
    const reviewed = await p.evaluate(() => [...document.querySelectorAll('#chatThread .chat-msg.assistant')].at(-1).innerText);
    check('Review shows each day; Accept and Keep current are still there', /\d{1,2} (Dec|Jan): /.test(reviewed) && (await btns()).join('|') === 'Accept|Keep current', reviewed.slice(-300));
    // Accept with the phone offline
    await c.setOffline(true); const t1 = Date.now();
    await p.click('#chatThread .chat-msg.assistant:last-of-type [data-trip^="accept"]');
    await p.waitForFunction(() => /Done: on for/.test([...document.querySelectorAll('#chatThread .chat-msg.assistant')].at(-1).innerText), null, { timeout: 30000 }); M.acceptMs = Date.now() - t1;
    let S = await read();
    check('Accept, offline: one trip saved on the phone, marked as saved offline', S.trips?.list?.length === 1 && S.trips.list[0].status === 'accepted' && S.trips.list[0].sync === 'saved-offline', JSON.stringify(S.trips?.list?.[0] || null).slice(0, 300));
    check('the weekly plan was not rewritten', JSON.stringify(S.plan) === JSON.stringify(before.plan));
    check('the card says so and offers Cancel', await p.evaluate(() => { const m = [...document.querySelectorAll('#chatThread .chat-msg.assistant')].at(-1); return /no connection was needed/.test(m.innerText) && !!m.querySelector('[data-trip^="cancel"]'); }));
    await c.setOffline(false);
    // Said again: the same trip, already on
    r = await say("I'm going to Dubai tomorrow for three days and won't have a gym."); 
    await p.click('#chatThread .chat-msg.assistant:last-of-type [data-trip^="accept"]'); await p.waitForTimeout(300);
    check('said and accepted again: still one trip (applied once)', (await read()).trips.list.length === 1);
    // Restart
    await p.reload({ timeout: 120000 }); await p.waitForSelector('#talkBtn', { state: 'visible', timeout: 120000 }); await p.waitForTimeout(2500);
    check('after a restart the trip is still there, and Home says so in one line', (await read()).trips.list[0].status === 'accepted' && await p.evaluate(() => { const el = document.querySelector('#tripLine'); return !!el && !el.hidden && /Trip plan (from|on)/.test(el.textContent); }), await p.evaluate(() => document.querySelector('#tripLine')?.outerHTML || 'no line'));
    // Cancel from Home
    await p.evaluate(() => document.querySelector('#tripLine [data-tripcancel]').click()); await p.waitForTimeout(400);
    S = await read();
    check('Cancel on Home: the trip is off, the line is gone, the plan is as it was', S.trips.list[0].status === 'cancelled' && await p.evaluate(() => document.querySelector('#tripLine').hidden) && JSON.stringify(S.plan) === JSON.stringify(before.plan));
    // Keep current on a fresh one
    await p.evaluate(() => scrollTo(0, 0)); await p.click('#talkBtn'); await p.waitForTimeout(300); await p.click('#talkAssistant [data-talk-chat]'); await p.waitForSelector('#chatText', { state: 'visible' });
    r = await say('travelling to Lahore tomorrow for 2 days, no gym'); const b4 = JSON.stringify((await read()).trips.list);
    await p.click('#chatThread .chat-msg.assistant:last-of-type [data-trip^="keep"]'); await p.waitForTimeout(300);
    check('Keep current: no trip is added and the card says nothing changed', JSON.stringify((await read()).trips.list) === b4 && /Nothing changed/.test(await p.evaluate(() => [...document.querySelectorAll('#chatThread .chat-msg.assistant')].at(-1).innerText)));
    // A plain local answer, timed
    r = await say('Stop asking me about my weight.'); M.localReplyMs = r.ms;
    check('an everyday request is answered on the phone', r.text.length > 10, r.text.slice(0, 120));
    check('nothing left the phone in the whole run', outside.length === 0, outside.slice(0, 5).join(' '));
    check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.log('FAIL the run stopped  — ' + (e.stack || e.message).split('\n').slice(0, 3).join(' | ')); }
  finally { await b.close(); }
  console.log('\nMeasured on this machine (figures only; they do not decide pass or fail):');
  for (const [k, v] of Object.entries(M)) console.log(`  ${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`);
  console.log(fails ? `\n${fails} FAILED` : '\nall passed');
  if (process.argv.includes('--json')) console.log(JSON.stringify(M));
  process.exit(fails ? 1 : 0);
})();
