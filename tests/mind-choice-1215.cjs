// Mind: one tab, two choices (15 Dec 2026, launch brief §06). Synthetic data only.
// Mental Health first by default, Help/Peace/Quran above both, last choice remembered on this phone, Brain
// Optimisation leads with today's practice, then programme, library, history last. Run: node tests/mind-choice-1215.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  /* 27 Dec 2026, deliberate: since QK's simpler screens (26-27 Dec) these cards wait in a closed fold; the test opens the folds, as the others do. */
  await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch { /* opaque page */ } });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-15T14:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  const go = async () => { await p.click('.tabs [data-tab=brain]'); await p.waitForTimeout(600); };
  await go();
  const vis = s => p.isVisible(s).catch(() => false);
  check('Mind: two plainly named choices', (await p.$$eval('.mind-seg [data-mindview]', xs => xs.map(x => x.innerText.trim()))).join('|') === 'Mental Health|Brain Optimisation');
  check('first visit opens Mental Health with the mood check-in', await vis('#mindMental') && !(await vis('#mindBrain')) && await vis('#moodMind') && (await p.getAttribute('.mind-seg [data-mindview=mental]', 'aria-pressed')) === 'true');
  check('Help now, Peace and Quran are above the choices', await vis('#brain .mind-quick [data-go=help]') && await vis('#brain .mind-quick [data-go=calm]') && await vis('#brain .mind-quick [data-go=reader]'));
  check('Mind tools sit in Mental Health', await p.evaluate(() => !!document.querySelector('#mindMental #mindFold') && !document.querySelector('#mindBrain #mindFold')));
  // Brain Optimisation: one tap from Mind to see it, one more to start = two taps (brief §09 budget).
  await p.click('.mind-seg [data-mindview=brain]'); await p.waitForTimeout(300);
  check('Brain Optimisation shows today\'s practice first with its duration and Start', await vis('#mindBrain .next-brain') && /Takes/.test(await p.innerText('.next-brain')) && /^Start /.test(await p.innerText('.next-brain .cta')));
  const ord = await p.evaluate(() => ['.brain-score', '.next-brain', '#brainProgramme', '#brainLibraryHead', '#gamesFold', '#labFold'].map(s => { const e = document.querySelector('#mindBrain ' + s); return e ? e.getBoundingClientRect().top : -1; }));
  // 1 Jan 2027, deliberate (QK: scores at the start of every screen): the score leads; it was last.
  check('order: score, practice, programme, then library', ord.every((v, i) => v >= 0 && (i === 0 || v >= ord[i - 1])), JSON.stringify(ord));
  check('score is labelled as a habit score, not a test of the brain', /doesn't measure how well your brain works/.test(await p.innerText('.brain-score')));
  check('Mental Health hidden while Brain Optimisation is chosen', !(await vis('#mindMental')) && await vis('#brain .mind-quick [data-go=help]'));
  // Remembered on this phone after a reload.
  await p.reload(); await p.waitForTimeout(900); await go();
  check('last choice is remembered on this phone', await vis('#mindBrain .next-brain') && (await p.evaluate(() => localStorage.getItem('shred-mind-view'))) === 'brain');
  check('…and never put in synced state', !(await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('shred_qk_v1') || '{}')).includes('mind-view'))));
  // 27 Dec 2026, deliberate: since QK's simpler Home (26 Dec, index.html) the Peace and Brain shortcuts are not drawn there, as both
  // have their own tab. So this checks that they stay away, and that Brain Optimisation opens from Mental Health in one tap.
  await p.click('.mind-seg [data-mindview=mental]'); await p.waitForTimeout(200);
  await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(400);
  check('Home draws no second way into Mind', !(await vis('#today [data-go=brain][data-mindview=brain]')));
  await go(); await p.click('.mind-seg [data-mindview=brain]'); await p.waitForTimeout(700);
  check('Mind: one tap from Mental Health opens Brain Optimisation', await vis('#mindBrain .next-brain'));
  // Start the practice; Done for today then shows one result in context.
  await p.click('.next-brain .cta'); await p.waitForTimeout(400);
  check('Start opens the practice', await p.evaluate(() => { const o = document.querySelector('#brainPlay'); return !!o && !o.hidden; }));
  await p.setViewportSize({ width: 320, height: 568 }); await p.keyboard.press('Escape').catch(() => {});
  await p.evaluate(() => document.querySelectorAll('[id^=bp] .close, #bpClose').forEach(b => b.click()));
  await p.waitForTimeout(300);
  const segBox = await p.$eval('.mind-seg', e => { const r = e.getBoundingClientRect(); return { w: r.width, sw: e.scrollWidth, h: [...e.children].map(c => c.getBoundingClientRect().height) }; });
  check('320 px: both choices fit without clipping and are 44 px tall', segBox.sw <= segBox.w + 1 && segBox.h.every(h => h >= 44), JSON.stringify(segBox));
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  process.exit(fails ? 1 : 0);
})();
