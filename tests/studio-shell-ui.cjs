// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// QK Studio preview shell in the real app (20 Dec 2026, QK Wellness Lab brief §02.5/§03; js/studio-shell.js).
// Classic (gate closed): nothing Studio is requested or added, the classic five tabs and their order are unchanged.
// Studio (?qkTheme=studio, and the saved owner switch): exactly five visible destinations on the same router, every old
// deep link opens the same screen as classic, all 37 screens open and light one of the five, Mind and urgent help stay
// reachable, and no width from 320 to 430 px scrolls sideways. Screenshots: SHOTS_DIR=<dir>.
// Run: NODE_PATH=... node tests/studio-shell-ui.cjs   (one browser test at a time, through the shared lock)
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS_DIR || null;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.webp': 'image/webp' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 400)}`}`); if (!ok) fails++; };

const SCREENS = ['today', 'train', 'food', 'health', 'brain', 'reader', 'quran', 'report', 'board', 'hybrid', 'perflab', 'lab', 'skin', 'skinroutine', 'skincheck', 'braincheck', 'senses', 'hearing', 'gut', 'hair', 'scalp', 'longevity', 'bloods', 'help', 'talk', 'family', 'bodycomp', 'fitage', 'vitals', 'calm', 'cycle', 'gait', 'combine', 'scan', 'rehab', 'workout', 'progress'];
const LINKS = ['?tab=food', '?tab=train', '?tab=today', '?tab=progress', '?tab=calm', '?tab=brain', '?tab=mind', '?tab=health', '?tab=longevity', '?tab=combine', '?tab=cycle', '?tab=rehab', '?calm', '?start=today', '?tab=nope'];
const WIDTHS = [320, 375, 390, 402, 430];

async function session(b, { studioSwitch = false } = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
  await c.addInitScript(on => { try { if (on) localStorage.setItem('shred_launch_flags_v1', JSON.stringify({ studioShell: true, shortPlan: false })); } catch {} }, studioSwitch); // 21 Dec 2026: shortPlan now ships on; this file signs up through the full path
  await fixClock(c);
  const requested = [];
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; requested.push(u);
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  return { c, p, errs, requested };
}
const wait = (p, ms) => p.waitForTimeout(ms);
const screen = p => p.evaluate(() => document.querySelector('.screen.on')?.id);
const bar = p => p.evaluate(() => [...document.querySelectorAll('.tabs nav button')].filter(x => !x.hidden && getComputedStyle(x).display !== 'none').map(x => ({ tab: x.dataset.tab, label: x.textContent.trim() })));
const lit = p => p.evaluate(() => [...document.querySelectorAll('.tabs nav button.on')].map(x => x.dataset.tab));
const overflow = p => p.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth);
async function openLinks(c, query) {
  const out = {};
  for (const l of LINKS) {
    const q = await c.newPage(); await q.goto('https://shred.local/' + (query ? `${l}&${query}` : l)); await q.waitForTimeout(900);
    out[l] = await screen(q); await q.close();
  }
  return out;
}
async function signIn(p, url) {
  await p.goto(url); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
  await signUp(p, { route: 'physical', gender: 'woman', age: 31, name: 'Hana' }); await wait(p, 800);
  await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
  await p.evaluate(() => { const f = JSON.parse(localStorage.getItem('shred_flags_v2') || '{}'); f.cycleTracking = true; localStorage.setItem('shred_flags_v2', JSON.stringify(f)); });
}

(async () => {
  const b = await launch();
  try {
    /* ---------- Classic: the gate is closed ---------- */
    const A = await session(b);
    await signIn(A.p, 'https://shred.local/');
    await A.p.reload(); await wait(A.p, 1200);
    check('classic: no Studio attribute, stylesheet or added controls', await A.p.evaluate(() => !document.documentElement.hasAttribute('data-qk-theme') && !document.getElementById('studioCss') && !document.getElementById('stCoachTab') && !document.getElementById('stHealthLinks') && !document.documentElement.hasAttribute('data-st-area')));
    const classicBar = await bar(A.p);
    check('classic: the five tabs, in the classic order, with the classic names', classicBar.map(x => x.tab).join() === 'train,food,today,longevity,brain' && classicBar.map(x => x.label).join() === 'Training,Nutrition,Home,Longevity,Mind', JSON.stringify(classicBar));
    // 27 Dec 2026, deliberate (QK: simplify Longevity): one title, no small line above it.
    check('classic: the Longevity page is headed Longevity', await A.p.evaluate(() => document.querySelector('#longevity .page-head h1')?.textContent) === 'Longevity');
    const classicLit = {};
    for (const id of SCREENS) { await A.p.evaluate(i => window.__shred.tab(i), id); await wait(A.p, 120); classicLit[id] = { on: await screen(A.p), lit: (await lit(A.p)).join() }; }
    await A.p.evaluate(() => window.__shred.tab('today', 'tab')); await wait(A.p, 300);
    await A.p.click('.tabs [data-tab=brain]'); await wait(A.p, 500);
    await A.p.click('#brain .help-btn'); await wait(A.p, 500);
    check('classic: urgent help is one tap from Mind', await screen(A.p) === 'help', await screen(A.p));
    const classicLinks = await openLinks(A.c, '');
    check('classic: every old deep link opens a real screen', Object.values(classicLinks).every(Boolean), JSON.stringify(classicLinks));
    // 20 Dec 2026: the gate module js/studio-shell.js is always imported (it decides); js/studio*.js without "-shell" is the
    // separate recording tool. What must never load in classic is the Studio look: its stylesheet, font and images.
    check('classic: no Studio stylesheet, font or image is requested', !A.requested.some(u => /^\/(css\/studio\.css|fonts\/inter\/|img\/studio\/)/.test(u)), A.requested.filter(u => /css\/studio|inter|img\/studio/.test(u)).join());
    check('classic: no page errors', !A.errs.length, A.errs.join(' | '));
    await A.c.close();

    /* ---------- Studio for one load: ?qkTheme=studio ---------- */
    const B = await session(b);
    await signIn(B.p, 'https://shred.local/?qkTheme=studio');
    await B.p.goto('https://shred.local/?qkTheme=studio'); await wait(B.p, 1400);
    check('studio: attribute and stylesheet present', await B.p.evaluate(() => document.documentElement.getAttribute('data-qk-theme') === 'studio' && !!document.getElementById('studioCss')));
    const sBar = await bar(B.p);
    // 21 Dec 2026: QK "reorder the tabs": Studio uses his order (same as classic); Coach is the Talk to Muhammad button at the top.
    check('studio: exactly five destinations — Training, Nutrition, Home, Longevity, Mind', sBar.map(x => x.label).join() === 'Training,Nutrition,Home,Longevity,Mind' && sBar.map(x => x.tab).join() === 'train,food,today,longevity,brain', JSON.stringify(sBar));
    check('studio: Home is the middle tab', sBar[2]?.tab === 'today');
    check('studio: Inter loads from the app, not the web', B.requested.includes('/fonts/inter/Inter-400.woff') || await B.p.evaluate(() => document.fonts.check('16px Inter')), B.requested.filter(u => /inter/.test(u)).join());
    // 27 Dec 2026, deliberate (QK: the member's own twin on Home): its one 3D body file is allowed, nothing else is.
    check('studio: no image, video or anatomy bundle loads with the shell', !B.requested.some(u => /^\/(img\/studio|media|models(?!\/twin\/body\.bin$))\//.test(u) || /anatomy|leg4d|\.mp4$/.test(u)), B.requested.filter(u => /img\/studio|media\/|models\/|anatomy|mp4/.test(u)).join());
    for (const t of ['train', 'food', 'longevity', 'brain', 'today']) { await B.p.click(`.tabs [data-tab=${t}]`); await wait(B.p, 450); const on = await screen(B.p), l = await lit(B.p); check(`studio: the ${t} tab opens ${t} and lights only itself`, on === t && l.join() === t, `${on} / ${l}`); }
    const area = await B.p.evaluate(() => document.documentElement.getAttribute('data-st-area'));
    check('studio: Home carries the Home accent', area === 'home', area);
    let bad = [];
    for (const id of SCREENS) {
      await B.p.evaluate(i => window.__shred.tab(i), id); await wait(B.p, 120);
      const on = await screen(B.p), l = await lit(B.p);
      if (on !== classicLit[id].on || l.length > 1 || (l.length === 1 && !sBar.some(x => x.tab === l[0]))) bad.push(`${id}→${on} lit ${l}`);
    }
    check('studio: all 37 screens open as in classic and light at most one of the five', !bad.length, bad.join('; '));
    await B.p.evaluate(() => window.__shred.tab('calm')); await wait(B.p, 200);
    check('studio: Mind screens light Mind', (await lit(B.p)).join() === 'brain', (await lit(B.p)).join());
    // Mind and urgent help from the five
    await B.p.click('.tabs [data-tab=longevity]'); await wait(B.p, 450);
    check('studio: Longevity adds no shortcut row; blood and brain are tiles', await B.p.evaluate(() => !document.getElementById('stHealthLinks') && ['bloods', 'braincheck'].every(x => document.querySelector(`#lgAssess [data-go=${x}]`)))); // 26 Dec 2026, deliberate (QK)
    await B.p.click('.tabs [data-tab=brain]'); await wait(B.p, 500);
    check('studio: Mind opens from its own tab', await screen(B.p) === 'brain', await screen(B.p));
    await B.p.click('#brain .help-btn'); await wait(B.p, 500);
    check('studio: urgent help one tap from Mind', await screen(B.p) === 'help');
    await B.p.click('.tabs [data-tab=longevity]'); await wait(B.p, 400); await B.p.click('.tabs [data-tab=brain]'); await wait(B.p, 400); await B.p.click('#brain .help-btn'); await wait(B.p, 500);
    check('studio: urgent help one tap from Longevity', await screen(B.p) === 'help');
    await B.p.click('#talkBtn'); await wait(B.p, 600);
    check('studio: Talk to Muhammad at the top opens Coach', await screen(B.p) === 'talk', await screen(B.p));
    const talkHelp = await B.p.$('#talk [data-go=help]');
    if (talkHelp && await talkHelp.isVisible()) { await talkHelp.click(); await wait(B.p, 500); check('studio: urgent help one tap from Coach', await screen(B.p) === 'help', await screen(B.p)); }
    else check('studio: urgent help visible on Coach', false, 'no visible [data-go=help] on #talk');
    // Deep links: same screen as classic (Studio kept by the query; a link reset is fine)
    const studioLinks = await openLinks(B.c, 'qkTheme=studio');
    const diff = LINKS.filter(l => studioLinks[l] !== classicLinks[l]);
    check('studio: every old deep link opens the same screen as classic', !diff.length, diff.map(l => `${l}: ${classicLinks[l]} vs ${studioLinks[l]}`).join('; '));
    // Account, profile and faith header stay in the top bar
    await B.p.evaluate(() => window.__shred.tab('today', 'tab')); await wait(B.p, 300);
    check('studio: profile button (account and settings) still opens Me', await B.p.evaluate(() => !!document.getElementById('meBtn')) && (await (async () => { await B.p.click('#meBtn'); await wait(B.p, 500); return screen(B.p); })()) === 'progress');
    // Widths
    const over = [];
    for (const w of WIDTHS) {
      await B.p.setViewportSize({ width: w, height: 868 });
      for (const t of ['today', 'train', 'food', 'longevity', 'talk']) {
        await B.p.evaluate(i => window.__shred.tab(i, 'tab'), t); await wait(B.p, 350);
        const o = await overflow(B.p); if (o > 0) over.push(`${t}@${w}:+${o}px`);
        if (SHOTS && (t === 'today' || w === 390)) await B.p.screenshot({ path: path.join(SHOTS, `studio-${t}-${w}.png`) });
      }
    }
    check('studio: no horizontal overflow at 320/375/390/402/430 on the five', !over.length, over.join(', '));
    // Tab names and Home's day labels stay on one line at every width (a wrapped "My / Health" or "Toda / y" read badly at 320).
    const wraps = [];
    for (const w of WIDTHS) {
      await B.p.setViewportSize({ width: w, height: 868 }); await B.p.evaluate(() => window.__shred.tab('today', 'tab')); await wait(B.p, 300);
      const r = await B.p.evaluate(() => [...document.querySelectorAll('.tabs nav button:not([hidden]), #today .tcal-d .tcal-w')].filter(x => { const lh = parseFloat(getComputedStyle(x).lineHeight) || parseFloat(getComputedStyle(x).fontSize) * 1.4; const t = x.matches('button') ? [...x.childNodes].filter(n => n.nodeType === 3).map(n => { const rg = document.createRange(); rg.selectNodeContents(n); return rg.getClientRects().length; }) : [x.getClientRects().length && Math.round(x.getBoundingClientRect().height / lh)]; return t.some(k => k > 1); }).map(x => x.textContent.trim()));
      if (r.length) wraps.push(`${w}: ${r.join('/')}`);
    }
    check('studio: tab names and day labels on one line at every width', !wraps.length, wraps.join('; '));
    // Back leaves Studio consistent: the classic back stack is used
    await B.p.setViewportSize({ width: 390, height: 844 });
    await B.p.evaluate(() => window.__shred.tab('longevity', 'tab')); await wait(B.p, 300);
    await B.p.click('#lgAssess [data-go=bloods]'); await wait(B.p, 500);
    const backName = await B.p.evaluate(() => document.querySelector('#bloods > .back')?.textContent.trim());
    const backTo = await B.p.evaluate(() => { const bb = document.querySelector('#bloods > .back'); bb?.click(); return !!bb; }); await wait(B.p, 500);
    check('studio: Back from Blood results says Longevity and returns there', backTo && /Longevity/.test(backName || '') && await screen(B.p) === 'longevity', `${backName} → ${await screen(B.p)}`);
    check('studio: no page errors', !B.errs.length, B.errs.join(' | '));
    await B.c.close();

    /* ---------- Studio from the saved owner switch, and ?qkTheme=classic beats it ---------- */
    const C = await session(b, { studioSwitch: true });
    await signIn(C.p, 'https://shred.local/');
    await C.p.reload(); await wait(C.p, 1200);
    check('owner switch on: Studio without a URL', (await bar(C.p)).map(x => x.label).join() === 'Training,Nutrition,Home,Longevity,Mind' && await C.p.evaluate(() => document.documentElement.getAttribute('data-qk-theme') === 'studio'));
    await C.p.goto('https://shred.local/?qkTheme=classic'); await wait(C.p, 1200);
    check('?qkTheme=classic beats the saved switch', (await bar(C.p)).map(x => x.label).join() === 'Training,Nutrition,Home,Longevity,Mind' && await C.p.evaluate(() => !document.documentElement.hasAttribute('data-qk-theme')));
    check('owner switch: no page errors', !C.errs.length, C.errs.join(' | '));
    await C.c.close();
  } finally { await b.close(); }
  console.log(fails ? `\nstudio-shell-ui: ${fails} of ${n} failed` : `\nstudio-shell-ui: all ${n} passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
