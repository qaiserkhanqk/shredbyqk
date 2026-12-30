// First look, in the real app, at the parts added on 29 Dec 2026: "Healthy knees" on Training, the picture in the rehab
// session, "Rest today" after a stopped rehab session, and the sign-in question once the owner's account is deleted.
// Synthetic data only. Run: node tests/prehab-ui.cjs   (SHOTS=/some/folder keeps pictures of each screen)
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.wasm': 'application/wasm' };
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); };
const serve = r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
  // A made-up server address, so the sign-in box works; every call to it is answered with nothing (below).
  if (u === '/js/cloud-config.js') { const src = fs.readFileSync(path.join(ROOT, u), 'utf8'), body = src.replace("url: ''", "url: 'https://fake.supabase.co'").replace("anonKey: ''", "anonKey: 'anon'"); if (body === src) throw new Error('cloud-config.js changed shape'); return r.fulfill({ status: 200, contentType: 'text/javascript', body }); } const f = path.join(ROOT, decodeURIComponent(u));
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
(async () => {
  const b = await launch(), errs = [];
  const open = async route => {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await require('./browser.cjs').withUrdu(c); // 30 Dec 2026: Urdu is tested here, and it ships paused (js/urdu-pause.js)
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); await signUp(p, route); await p.waitForTimeout(700);
    return { c, p, vis: s => p.isVisible(s).catch(() => false), text: s => p.innerText(s).catch(() => ''), tap: async s => { await p.click(s); await p.waitForTimeout(250); },
      shot: async name => { if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, name + '.png') }); },
      wide: () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth) };
  };
  try {
    // ---------- Healthy knees ----------
    let x = await open({ route: 'physical', age: 30 }), { p, vis, text, tap, shot } = x;
    const train = async () => { await p.evaluate(() => window.__shred.tab('train')); await p.waitForTimeout(400); };
    const openFold = () => p.evaluate(() => { for (let e = document.querySelector('#prehabOffer'); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; });
    const S = fn => p.evaluate(fn), sheet = () => text('#rsheetBody'), pick = i => tap(`#rsheetBody [data-preask="${i}"]`);
    await train(); check('nothing new on Training itself before it is started', !(await vis('#prehabCard')));
    await openFold(); await p.waitForTimeout(200); await p.locator('#prehabOffer').scrollIntoViewIfNeeded();
    check('the offer sits in the fold', await vis('#prehabOffer [data-pre=start]') && /Healthy knees/.test(await text('#prehabOffer')), await text('#prehabOffer')); await shot('1-offer');
    await tap('#prehabOffer [data-pre=start]'); check('first question: knee trouble now', /Any knee trouble now\?/.test(await sheet()), await sheet()); await shot('2-question');
    await pick(0); check('second question: past injury or operation', /ACL injury or a knee operation/.test(await sheet())); await pick(0);
    check('the guided session opens at exercise 1 of 6', /1 of 6/i.test(await sheet()) && /Bodyweight Squat/.test(await sheet()), await sheet());
    await p.waitForTimeout(300); check('...with its drawing', await p.$$eval('#rsheetBody .rsess-pic img', a => a.length > 0 && a.every(i => i.complete && i.naturalWidth > 0)).catch(() => false)); await shot('3-session');
    for (let i = 0; i < 4; i++) { await tap('#rxSkip'); if (i === 2) check('low step: named so, and no drawing of a high box', /low step/.test(await sheet()) && !(await vis('#rsheetBody .rsess-pic')), await sheet()); }
    check('a balance hold counts seconds', /30/.test(await text('#rxNum'))); await tap('#rxStop');
    check('Stop asks why', /Why are you stopping\?/.test(await sheet()) && !(await vis('#rxMain')), await sheet()); await shot('4-stop'); await pick(2);
    check('just stopping: the card is up on Training and says Continue', !(await vis('#rsheet')) && await vis('#prehabCard') && /Continue/.test(await text('#prehabCard')) && /0 of 3/.test(await text('#prehabCard')), await text('#prehabCard'));
    await p.locator('#prehabCard').scrollIntoViewIfNeeded(); await shot('5-card');
    check('the name and the step do not touch', await p.$eval('#prehabCard .stack-s > div', d => { const [a, c] = [...d.children].map(e => e.getBoundingClientRect()); return c.left - a.right >= 8; }).catch(() => false));
    check('the offer is gone once it runs', !(await vis('#prehabOffer [data-pre]'))); check('no sideways scroll', (await x.wide()) <= 0);
    await tap('#prehabCard [data-pre=start]'); check('Continue picks up at the same exercise', /5 of 6/i.test(await sheet()), await sheet());
    await S(() => { const s = window.__shred.S.prehab; s.sess.sets = { singleLegBalance: 1 }; }); await tap('#rxSkip'); await tap('#rxSkip');
    check('all dealt with: did your knee hurt?', /Did your knee hurt\?/.test(await sheet()), await sheet()); await pick(0);
    check('done: 1 of 3, nothing more today', /1 of 3/.test(await text('#prehabCard')) && /Done for today/.test(await text('#prehabCard')) && !(await vis('#prehabCard [data-pre=start]')), await text('#prehabCard')); await shot('6-done');
    check('no workout was logged', await S(() => !(window.__shred.S.sessions || []).some(s => s.guided && !s.demo)));
    await S(() => { const S = window.__shred.S, y = Date.now() - 864e5; S.prehab.from = S.prehab.stepAt = y - 864e5; S.prehab.done = [y]; }); await train();
    await tap('#prehabCard [data-pre=start]'); check('next time: any trouble since?', /Any knee trouble since last time\?/.test(await sheet()), await sheet()); await pick(1); await p.waitForTimeout(300);
    check('yes: the app\'s own knee safety questions', /Knee/i.test(await sheet()) && /Any of these right now\?/.test(await sheet()), await sheet()); await shot('7-knee-questions');
    check('...and the plan is paused', await S(() => !!window.__shred.S.prehab.paused && window.__shred.S.profile.pain.includes('knee')));
    await p.keyboard.press('Escape'); await train(); check('the card offers help, not a start', await vis('#prehabCard [data-pre=help]') && !(await vis('#prehabCard [data-pre=start]')), await text('#prehabCard')); await shot('8-paused');
    await S(() => { const S = window.__shred.S; S.food.lang = 'ur'; }); await train(); check('Urdu card reads right to left', await p.$eval('#prehabCard > div', e => e.dir === 'rtl' && /صحت مند گھٹنے/.test(e.textContent)).catch(() => false)); await p.locator('#prehabCard').scrollIntoViewIfNeeded(); await shot('9-urdu');
    await S(() => { const S = window.__shred.S; S.food.lang = 'en'; delete S.prehab; S.profile.pain = []; S.profile.age = 16; S.profile.ageBand = 'under18'; }); await train(); await openFold(); check('under 18: neither card nor offer', !(await vis('#prehabCard')) && !(await vis('#prehabOffer')));

    // ---------- the sign-in question after the account on this phone was deleted ----------
    await S(() => { const S = window.__shred.S; S.profile.age = 30; S.profile.ageBand = '18+'; S.ownerUid = 'old-account'; S.serviceExit = { at: Date.now() - 1000, uid: 'old-account' }; S.sessions = [{ at: Date.now() - 9 * 864e5, ex: 'squat', reps: 5, name: 'Squat' }];
      window.__shred.tab(document.querySelector('#clVerify').closest('.screen').id); });
    await p.waitForTimeout(400);
    await S(() => { for (let e = document.querySelector('#clStep2'); e && e !== document.body; e = e.parentElement) { if (e.tagName === 'DETAILS') e.open = true; if (!e.classList.contains('screen')) e.hidden = false; } console.log('at', document.querySelector('#clVerify').closest('.screen').id); document.querySelector('#clVerify').click(); });
    await p.waitForTimeout(500); const askT = await p.textContent('#clAsk').catch(() => '');
    check('the entries are asked about, not refused', /entries already on this phone yours\?/i.test(askT), askT); check('...on screen, with three answers', await vis('#clAsk [data-ask=mine]') && await vis('#clAsk [data-ask=aside]') && await vis('#clAsk [data-ask=later]'));
    if (await vis('#clAsk')) { await p.locator('#clAsk').scrollIntoViewIfNeeded(); await shot('10-sign-in'); }
    await x.c.close();

    // ---------- the rehab session: its picture, and a stop ----------
    x = await open({ route: 'rehab', injury: 'Knee', name: 'Test' }); ({ p, vis, text, tap, shot } = x);
    await p.evaluate(() => { window.__shred.S.profile.age = 30; }); await tap('#condList [data-cond=meniscus]');
    for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; await (await rows[i].$((await rows[i].getAttribute('data-i')) === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click(); }
    await tap('#safetyGo'); await tap('#seePlan'); await tap('#startPlan'); await p.waitForTimeout(400);
    await tap('#rsStart'); const total = +(/of (\d+)/i.exec(await text('#rsheetBody'))?.[1] || 0); let pics = 0, broken = 0;
    for (let i = 0; i < total; i++) { await p.waitForTimeout(250); const r = await p.$$eval('#rsheetBody .rsess-pic img', a => a.map(z => z.complete && z.naturalWidth > 0)); if (r.length) { pics++; if (pics === 1) await shot('11-rehab-picture'); } if (r.includes(false)) broken++; if (i < total - 1) await tap('#rxSkip'); }
    console.log(`     rehab session: ${total} exercises, ${pics} with a drawing`); check('rehab session: every drawing shown has loaded', total > 0 && broken === 0, `${broken} broken`); check('rehab session: at least one drawing', pics > 0);
    await tap('#rxStop'); await p.waitForTimeout(200); await shot('12-rehab-stop'); check('Stop opens the app\'s stop questions', await vis('#rsheet') && !(await vis('#rxMain')), await text('#rsheetBody')); await p.keyboard.press('Escape');
    await p.evaluate(() => { const S = window.__shred.S, a = S.rehab.active, now = Date.now(); a.startedAt = now - 5 * 864e5; delete a.paused; a.stops = [{ at: now - 6e5 }]; a.checkins = [{ at: now - 3e5, pain: 2, during: 2, after: 2 }]; window.__shred.renderRehab(); window.__shred.tab('today'); }); await p.waitForTimeout(700);
    const home = await text('#today'); await shot('13-home-after-stop'); console.log('     Home after a stop: ' + home.replace(/\s+/g, ' ').slice(0, 260));
    check('Home after a stop and check-in: rest, and not "done"', /Rest today\. See you tomorrow\./.test(home) && !/is done|is complete|nice work/i.test(home), home);
    if (await vis('#tcWhyToday')) { await tap('#tcWhyToday'); check('"Why today?" does not say it was done either', !/session is done|is complete/i.test(await text('#today') + await text('#rsheetBody'))); } check('no sideways scroll on Home', (await x.wide()) <= 0);
  } catch (e) { check('ran to the end', false, e.stack); }
  check('no errors on the page', !errs.length, errs.join(' | '));
  await b.close(); console.log(`prehab-ui: ${n - fails} of ${n} checks passed`); process.exit(fails ? 1 : 0);
})();
