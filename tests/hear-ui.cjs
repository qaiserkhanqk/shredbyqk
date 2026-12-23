// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// Browser test: being heard in chat (js/hear.js, master brief 13 Dec 2026). The reply appears only after the setting
// is saved, nothing is sent, Undo puts it back, and the setting is honoured on the screen it belongs to.
// Run: NODE_PATH=<playwright> node tests/hear-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
    await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const sent = []; await c.route(/supabase|\/functions\/|\/rest\/v1\//, r => { sent.push(r.request().url()); r.fulfill({ status: 500, body: '' }); });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    const K = 'shred_qk_v1', read = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), K);
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    // complete brief 13 Dec 2026 §2: nine-stage sign-up (Welcome first, route after body, name on About you) via the shared helper.
    await signUp(p, { goal: 'muscle', name: 'Sara' }); await p.waitForTimeout(300);
    const say = async t => { await p.fill('#chatText', t); await p.press('#chatText', 'Enter'); await p.waitForTimeout(500); return p.evaluate(() => [...document.querySelectorAll('#chatThread .chat-msg')].at(-1)?.innerText || ''); };
    await p.evaluate(() => { scrollTo(0, 0); }); /* 19 Dec 2026: Muhammad opens from Talk to Muhammad */ await p.click('#talkBtn'); await p.waitForTimeout(400); await p.click('#talkAssistant [data-talk-chat]'); await p.waitForTimeout(300);

    let last = await say('Stop asking me about my weight.');
    let st = await read();
    check('"Stop asking me about my weight" → reply after the save, with Undo', /turned off weight check-ins/.test(last) && /Undo/.test(last) && (st.prefs?.mutedTopics || []).includes('weight'), last);
    await p.click('#chatThread [data-chatundo]'); await p.waitForTimeout(300);
    st = await read();
    check('Undo turns weight check-ins back on and says so', !(st.prefs?.mutedTopics || []).includes('weight') && /Undone/.test(await p.textContent('#chatThread')));

    last = await say("Work was awful. Please don't give me advice.");
    st = await read();
    check('"don\'t give me advice" → "I\'m listening", listening until tonight', /I'm listening/.test(last) && st.prefs?.listenUntil > Date.now(), last);
    check('…and the words are not stored anywhere in the saved state', !JSON.stringify(st).includes('awful'));

    last = await say('please leave faith out of the breathing');
    st = await read();
    check('"leave faith out" → secular calm saved', st.prefs?.secularCalm === true && /secular/.test(last), last);

    check('nothing was sent to the server for these', !sent.length, sent.join(' '));
    check('no page errors', !errs.length, errs.join(' | '));
    await c.close();
  } catch (e) { console.error(e); fails++; }
  await b.close();
  console.log(fails ? `\nhear-ui: ${fails} FAILED` : '\nhear-ui: all pass');
  process.exit(fails ? 1 : 0);
})();
