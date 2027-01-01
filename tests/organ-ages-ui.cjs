// Organ ages in a real browser at phone size (31 Dec 2026). It runs on the shipped switch; one check turns it off. Made-up data only. SHOTS=<folder> also saves pictures. Run: node tests/organ-ages-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = process.env.SHOTS || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok ? '  — ' + String(detail).slice(0, 500) : ''}`); if (!ok) fails++; };
(async () => {
  const b = await launch();
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
    await c.route('**/*', r => { const x = new URL(r.request().url()); if (x.origin !== 'https://shred.local') return r.abort();
      const f = path.join(ROOT, x.pathname === '/' ? '/index.html' : x.pathname); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' }); });
    const p = await c.newPage(), errs = []; p.setDefaultTimeout(8000); p.setDefaultNavigationTimeout(30000); p.on('pageerror', e => errs.push(e.message));
    await p.clock.install({ time: new Date('2026-12-31T09:00:00+04:00') });
    const ready = () => p.waitForFunction(() => window.__shred?.tab);
    await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' }); await ready(); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    // One made-up adult; each state changes only what it names. The app's own live state is changed and the tab redrawn: no reload.
    const open = async (o = {}, on = true) => {
      await p.evaluate(async ([o, on]) => {
        const { readResult } = await import('/js/bloods.js'), S = window.__shred.S, at = +new Date(2026, 11, 1, 12);
        const mk = (id, value, unit) => ({ ...readResult({ id, value, unit, at }).entry, via: 'report', source: 'Example lab (made up)', resultId: id });
        S.profile = { ...S.profile, sex: 'male', age: 43, ageSetAt: Date.now(), ageBand: '18+', heightCm: 178, weightKg: 88, healthFlags: [], healthConfirmedNone: true, ...o.profile };
        if (S.food) S.food.weights = []; S.scans = []; if (S.food?.supp) S.food.supp.confirmedNone = o.profile?.healthConfirmedNone !== false;
        S.longevity = { ...(S.longevity || {}), bloods: [mk('alt', 25, 'U/L'), mk('ldl', 118, 'mg/dL'), mk('egfr', 92, 'mL/min/1.73m²')].filter(e => e.id) };
        S.lg = { smokes: { v: false, at: 1 }, metab: { region: null, waistCm: null, waistDate: null, treat: { bp: false }, bp: { sys: 138, dia: 84, setting: 'clinic', date: '2026-12-20' } }, ...o.lg };
        if (S.safety) S.safety = {}; localStorage.setItem('shred_lg_flags_v1', JSON.stringify(on ? {} : { organAges: false }));
        window.__shred.tab('today'); window.__shred.tab('longevity');
      }, [o, on]);
      await p.waitForSelector('[data-lgact="organs"]', { state: 'attached' }); await p.waitForTimeout(150);
      await p.evaluate(() => document.querySelector('[data-lgact="organs"]').click()); await p.waitForSelector('#lgOrgans'); await p.waitForTimeout(250);
    };
    const txt = (s = '#lgOrgans') => p.innerText(s);
    // A picture is taken on a tall page, so the bars at the bottom do not cover the middle of the list.
    const shot = async name => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await p.setViewportSize({ width: 390, height: 1500 }); await p.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); }); /* a scripted tap leaves a keyboard outline a finger does not */ await p.waitForTimeout(250); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(150); };

    const age = /about \d|over 74|Not older/, heart = '#lgOrgans [data-organ="heart"]', plan = () => p.evaluate(() => { const S = window.__shred.S; return JSON.stringify([S.plan, S.program, S.food?.targets, S.food?.supp, S.longevity]); });

    await open({}, false); const off = await p.$$eval('#lgOrgans [data-organ]:not([data-organ="heart"])', xs => xs.map(x => x.outerHTML)); check('switch off: the page is as it was, with no age', !/You are|about \d/.test(await txt()) && off.length === 7, await txt());
    await open(); const t = await txt(); check('the heart has an age beside the real one', /You are 43/.test(t) && /about \d\d/.test(t), t);
    // Changed 31 Dec 2026 on QK's word: this used to look for seven "No age" labels.
    check('no "No age" anywhere, and the other seven organs are exactly as before', !/No age|Lungs/.test(t) && JSON.stringify(await p.$$eval('#lgOrgans [data-organ]:not([data-organ="heart"])', xs => xs.map(x => x.outerHTML))) === JSON.stringify(off), t);
    check('no blood result inside the heart; LDL is under Arteries', !/LDL|mg\/dL|saved results/i.test(await txt(heart)) && /LDL/.test(await p.textContent('#lgOrgans [data-organ="arteries"]')), await txt(heart)); await shot('1-heart-age');
    const wide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1); check('no sideways scrolling', await wide());
    const small = await p.$$eval('#lgOrgans button, #lgOrgans summary', xs => xs.filter(x => x.offsetParent).map(x => [x.textContent.trim().slice(0, 30), Math.round(x.getBoundingClientRect().height)]).filter(x => x[1] < 44)); check('taps are at least 44 px tall', !small.length, JSON.stringify(small));
    await p.evaluate(() => { document.documentElement.style.fontSize = '200%'; }); check('200% text: no sideways scrolling', await wide()); await p.evaluate(() => { document.documentElement.style.fontSize = ''; });
    await p.click(`${heart} > summary`); await p.click('#lgOrgans [data-organ="arteries"] > summary'); await p.click('#lgOrgans [data-organ="kidneys"] > summary'); await shot('2-other-organs');

    await open({ lg: { smokes: null } }); check('only smoking is asked', /Do you smoke/.test(await txt()) && await p.locator(`${heart} button`).count() === 2); const was = await plan(); await shot('3-one-question');
    await p.click('[data-lgsmoke="yes"]'); await p.waitForTimeout(250); check('one tap gives the age, with smoking first', age.test(await txt()) && /What raises it\s+Smoking/.test(await txt()), await txt()); check('the answer changes no plan', was === await plan()); await shot('4-smoking');
    await p.click('[data-lgsmoke="ask"]'); await p.waitForTimeout(250); check('the answer can be changed', /Do you smoke/.test(await txt()));

    // Every button must end at the box itself, seen on the screen, on the shipped closed sections (tests/browser.cjs opens them for other files).
    await p.evaluate(() => { localStorage.setItem('qk_meopen', '0'); });
    const lands = async (name, box) => { await p.waitForTimeout(1200); const at = await p.evaluate(q => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 20)); return { top: Math.round(r.top), seen: e.checkVisibility(), clear: e === top || e.contains(top) }; }, box); check(`${name} opens at its box`, !!at && at.seen && at.clear && at.top >= 0 && at.top < 800, JSON.stringify(at)); };
    const tapNeed = name => p.locator(`${heart} button`, { hasText: new RegExp(`^${name}$`) }).click();
    const seen = { sys: 138, dia: 84, setting: 'clinic', date: '2026-12-20' };
    await open({ profile: { weightKg: null, heightCm: null }, lg: { metab: null, smokes: null } }); check('a lot missing: two at a time', await p.locator(`${heart} button`).count() === 2, await txt(heart)); await shot('5-details-missing');
    await tapNeed('Blood pressure'); await lands('Blood pressure', '#lg4Sys');
    await open({ profile: { healthConfirmedNone: false, healthFlags: ['asthma'] }, lg: { metab: { treat: {}, bp: seen } } }); await tapNeed('Blood pressure medicine: yes or no'); await lands('Blood pressure medicine', '#lg4T_bp');
    await open({ profile: { weightKg: null } }); await tapNeed('Weight'); await lands('Weight', '#wkKg');
    await open({ profile: { heightCm: null } }); await tapNeed('Height'); await lands('Height', '#pHeight');
    await open({ profile: { sex: '' } }); await tapNeed('Sex'); await lands('Sex', '#pSex');
    await open({ profile: { age: null, ageBand: '18+' } }); await tapNeed('Age'); await lands('Age', '#pAge');
    await open({ profile: { healthConfirmedNone: false } }); await tapNeed('Health conditions'); await lands('Health conditions', '#hpBody');
    await p.evaluate(() => { const d = document.querySelector('#foodMore'); if (d) d.open = false; window.__shred.tab('bodycomp'); }); await p.waitForSelector('#bcWeigh'); await p.evaluate(() => document.querySelector('#bcWeigh').click()); await lands('"Log a weigh-in" on body composition', '#wkKg');

    await open({ profile: { weightKg: 70 }, lg: { metab: { treat: { bp: false }, bp: { ...seen, sys: 112, dia: 72 } } } }); check('a younger heart has no number', /Not older than you/.test(await txt()) && !/about \d/.test(await txt()), await txt()); await shot('6-not-older');
    // Every hold, with the switch on.
    const hold = async (name, o, re, pic) => { await open(o); const x = await txt(); check(`${name}: no age`, re.test(x) && !age.test(x) && !/You are/.test(x), x); if (pic) await shot(pic); };
    await hold('a heart condition', { profile: { healthFlags: ['cardiac', 'heart'], healthConfirmedNone: false } }, /Not for people with a heart condition/, '7-heart-condition');
    await hold('pregnancy', { profile: { sex: 'female', healthFlags: ['pregnant'], healthConfirmedNone: false } }, /Not shown in pregnancy/);
    await hold('soon after a birth', { profile: { sex: 'female', healthFlags: ['postpartum'], healthConfirmedNone: false } }, /Not shown soon after a birth/);
    await hold('aged 28', { profile: { age: 28 } }, /Only for ages 30 to 74/); await hold('aged 78', { profile: { age: 78 } }, /Only for ages 30 to 74/);
    await hold('unwell', { lg: { acuteIllness: true } }, /feel well again/);
    await hold('a very high reading, warning first', { lg: { metab: { treat: { bp: false }, bp: { sys: 190, dia: 104, setting: 'clinic', date: '2026-12-31' } } } }, /needs attention first[\s\S]*Heart/, '8-warning-first');
    await p.click('#lgOrgans [data-lg4act="bp"]'); await p.waitForTimeout(250); check('it opens the advice for that reading', await p.isVisible('#lg4Bp'));
    await open({ profile: { age: 16, ageBand: 'under18' } }); check('under 18: the old page, no age', !/You are|Do you smoke|estimate/.test(await txt()) && !age.test(await txt()), await txt());
    check('no errors on the page', !errs.length, errs.join(' | '));
  } finally { await b.close(); }
  console.log(`organ-ages-ui: ${n - fails} of ${n} pass`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
