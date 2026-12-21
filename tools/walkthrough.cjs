// Mobile walkthrough of the SHIPPED default build (QK 4.7 brief deliverable 4, 21 Dec 2026).
// Headless Chromium at 390×844 (iPhone-sized viewport), Asia/Karachi, a synthetic person. These are screenshots of the
// real app code in a browser, NOT of the installed iPhone app and not mock-ups. Each picture is one screen as the person
// sees it (viewport only). Usage: NODE_PATH=<playwright> node tools/walkthrough.cjs   env: OUT_DIR (default
// docs/review/qk47/walkthrough), TZ.
process.env.SHRED_DEFAULT_FLAGS = '1';
const path = require('path'), fs = require('fs');
const { launch } = require('../tests/browser.cjs');
const { signUp } = require('../tests/lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const OUT = process.env.OUT_DIR || path.join(ROOT, 'docs/review/qk47/walkthrough');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await launch(), log = [];
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', timezoneId: process.env.TZ || 'Asia/Karachi' });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com|generativelanguage|anthropic/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); p.on('dialog', d => d.accept());
    const shot = async (n, what) => { await p.waitForTimeout(700); const f = `${String(n).padStart(2, '0')}-${what.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}.png`; await p.screenshot({ path: path.join(OUT, f) }); log.push({ file: f, what }); console.log('shot', f); };
    const go = id => p.evaluate(i => window.__shred.tab(i), id);

    await p.goto('https://shred.local/'); await p.waitForSelector('#obMake', { state: 'visible', timeout: 30000 });
    await shot(1, 'First visit welcome');
    await signUp(p, { route: 'physical', short: true, name: 'Ayesha' }); await p.waitForTimeout(1200);
    await go('today'); await shot(2, 'Home after short sign-up');
    await go('train'); await shot(3, 'Training');
    await go('food'); await shot(4, 'Nutrition');
    // Mood check: question 9 answered "Several days" with the others blank (synthetic answer) — support at answer time.
    await go('braincheck'); await p.waitForSelector('#bcForm', { state: 'visible', timeout: 15000 }).catch(() => {});
    await p.click('#bcForm [data-bcform=phq9]').catch(() => {}); await p.waitForTimeout(200);
    await p.click('#bcForm [data-bcans="8"][data-v="1"]').catch(() => {});
    await p.$eval('#bcSupport', e => e.scrollIntoView({ block: 'center' })).catch(() => {});
    await shot(5, 'Mood check support at answer time');
    // Brain: a device night that ended three days ago (synthetic record).
    await p.evaluate(() => { const S = window.__shred.S, D = 864e5, end = new Date(Date.now() - 3 * D); end.setHours(7, 0, 0, 0);
      const lab = new Date(end.getTime() - D), k = `${lab.getFullYear()}-${String(lab.getMonth() + 1).padStart(2, '0')}-${String(lab.getDate()).padStart(2, '0')}`;
      S.health ||= {}; S.health.data ||= {}; S.health.data.nights = { [k]: { end: end.getTime(), asleepMin: 390, sourceName: 'Apple Watch' } }; });
    await go('brain'); await p.$eval('#brain [data-st=sleep]', e => e.scrollIntoView({ block: 'center' })).catch(() => {});
    await shot(6, 'Brain sleep tile with the night date');
    // Chat in Urdu script (the assistant answers in the language it is written to; no AI service is reached here).
    await go('today'); await p.evaluate(() => import('/js/chatui.js').then(m => m.openAssistant())); await p.waitForSelector('#chatSheet:not([hidden])', { timeout: 10000 }).catch(() => {});
    await p.fill('#chatText', 'آج کا ورک آؤٹ دکھاؤ'); await p.$eval('#chatForm', f => f.requestSubmit()); await p.waitForTimeout(2500);
    await shot(7, 'Chat answered in Urdu');
    // Nutrition in Urdu: the page's own اردو button (js/food.js applyLang) turns the page right to left.
    await p.click('#chatSheet [data-close], #chatClose').catch(() => p.keyboard.press('Escape'));
    await go('food'); await p.click('#foodLang'); await p.waitForTimeout(400);
    await shot(8, 'Nutrition in Urdu');
    await p.click('#foodLang'); // back to English, as the person left it
  } finally { await b.close(); }
  fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), viewport: '390x844 @2x, headless Chromium, browser emulation (not the installed app)', shots: log }, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
