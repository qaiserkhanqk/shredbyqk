// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// Browser test: Help now and "What would help right now?" (js/helpnow-ui.js). One tap from Mind and from chat,
// numbers as tel links, country switch, a tool then "Did this help?" (worse stops it), hide/restore, coach sharing off
// by default. Run: NODE_PATH=<playwright> node tests/helpnow-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Dubai' }); await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push('app: ' + e.message)); p.on('dialog', d => d.accept());
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(800);
    const go = id => p.evaluate(id => { const x = document.createElement('button'); x.dataset.go = id; x.hidden = true; document.body.appendChild(x); x.click(); x.remove(); }, id);
    // 31 Dec 2026: at night the sleep page opened over "I need help now", where a section opens as a full page.
    { const n = await c.newPage(); await n.addInitScript(() => { const D = Date, at = new D(2027, 0, 5, 23, 30).getTime() - D.now(); globalThis.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + at); } static now() { return D.now() + at; } }; });
      await n.goto('https://shred.local/'); await n.waitForTimeout(900);
      const night = await n.evaluate(async () => { document.documentElement.dataset.pages = '1'; const x = document.createElement('button'); x.dataset.go = 'brain'; x.hidden = true; document.body.appendChild(x); x.click(); x.remove(); await new Promise(r => setTimeout(r, 1200));
        const b = [...document.querySelectorAll('#mhCard button')].find(x => /^I need help now/.test(x.textContent.trim())); if (!b) return 'no button'; const r = b.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return { hour: new Date().getHours(), top: b === top || b.contains(top), sleepOpen: !!document.getElementById('mpWind')?.open }; });
      check('at night, "I need help now" is not covered by the sleep page', night.hour === 23 && night.top === true && !night.sleepOpen, JSON.stringify(night)); await n.close(); }
    await go('brain'); await p.waitForTimeout(700);
    const t0 = await p.evaluate(() => document.getElementById('mhCard')?.textContent || '');
    check('Mind starts with "What would help right now?"', /What would help right now\?/.test(t0) && /I need help now/.test(t0), t0.slice(0, 200));
    await p.click('#brain .mind-quick [data-go="help"]'); await p.waitForTimeout(500);
    const on = await p.evaluate(() => document.getElementById('help').classList.contains('on'));
    const tels = await p.$$eval('#helpRoot a.help-call', a => a.map(x => x.getAttribute('href')));
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-help.png', fullPage: true });
    check('"Help now" is one tap from Mind', on);
    // 1 Jan 2027, deliberate: signed up and now in Dubai shows the UAE only. Both together: tests/chat-emergency-ui.cjs.
    check('in Dubai: the UAE numbers as call links', tels.join() === 'tel:998,tel:999', tels.join());
    const ht = await p.evaluate(() => document.getElementById('helpRoot').textContent);
    check('says nobody is watching and the coach is not told unless chosen', /does not read your notes or check-ins for emergencies/.test(ht) && /coach is not told anything unless you choose/.test(ht));
    check('a draft to someone trusted, never sent by the app', /Nothing is sent unless you send it/.test(ht) && /^sms:/.test(await p.getAttribute('#helpSms', 'href')));
    await p.click('[data-helpset="uk"]'); await p.waitForTimeout(300);
    const uk = await p.$$eval('#helpRoot a.help-call', a => a.map(x => x.getAttribute('href')));
    check('choosing UK shows UK numbers only', uk.includes('tel:999') && uk.includes('tel:116123') && !uk.includes('tel:1122'), uk.join());
    await p.click('[data-helpask]'); await p.waitForTimeout(300);
    check('"Let QK know" is honest: not yet seen by a person', /Not yet seen by a person/.test(await p.evaluate(() => document.getElementById('helpRoot').textContent)));
    // From chat.
    /* 19 Dec 2026: Muhammad opens from Talk to Muhammad (the floating button is retired) */ await p.click('#talkBtn'); await p.waitForTimeout(400); await p.click('#talkAssistant [data-talk-chat]'); await p.waitForTimeout(900);
    await p.click('#chatSheet [data-chatgo="help"]'); await p.waitForTimeout(500);
    check('"Help now" is one tap from chat', await p.evaluate(() => document.getElementById('help').classList.contains('on') && document.getElementById('chatSheet').hidden));
    // A tool, then "Did this help?"
    await go('brain'); await p.waitForTimeout(500);
    await p.evaluate(() => { const d = document.querySelector('#mhMore'); if (d) d.open = true; }); // 27 Dec 2026, deliberate (QK: "way too crowded"): three of the tools sit under "More ways"; both help buttons do not
    await p.click('[data-mhopen="ground"]'); await p.waitForTimeout(600);
    check('grounding opens (no breathing exercise needed)', await p.evaluate(() => !!document.getElementById('grBox')));
    await p.click('#bpClose'); await p.waitForTimeout(300);
    await go('brain'); await p.waitForTimeout(500);
    check('"Did this help?" is asked after the tool', /did this help\?/i.test(await p.evaluate(() => document.getElementById('mhAsk')?.textContent || '')));
    await p.click('[data-mhans="worse"]'); await p.waitForTimeout(300);
    const w = await p.evaluate(() => document.getElementById('mhCard').textContent);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-mind.png' });
    check('"Worse": stops it, offers a person and help now, not the same tool', /Let's stop that one/.test(w) && /Reach someone I trust/.test(w) && /I need help now/.test(w) && !(await p.$('[data-mhopen="ground"]')));
    await go('brain'); await p.waitForTimeout(400);
    await p.click('[data-mhopen="step"]'); await p.waitForTimeout(300);
    check('"One small next step" gives one concrete step', !!(await p.$('#mhStep')));
    await p.click('[data-mhans="off"]'); await p.waitForTimeout(300);
    check('"Don\'t suggest this again" hides it, with a way back', !(await p.$('[data-mhopen="step"]')) && !!(await p.$('[data-mhon="step"]')));
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
    check('answers saved on the phone (tool helped/worse counts), model notes it', saved.mindTools?.ground?.worse === 1 && saved.mindTools?.step?.off === true && saved.pmodel?.tools?.ground?.worse === 1, JSON.stringify(saved.mindTools));
    check('low-mood sharing with the coach is off by default', await p.evaluate(() => !document.getElementById('mhShareMood').checked) && saved.profile?.shareMoodLow !== true);
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `helpnow-ui: ${fails} FAILED` : 'helpnow-ui: all pass');
  process.exit(fails ? 1 : 0);
})();
