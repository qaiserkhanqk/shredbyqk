// 26 Dec 2026, deliberate (QK: "all scores on the home page, Longevity is the assessments, extremely simple"): the assessments are tiles at the top of Longevity (#lgAssess), so nothing has to be opened first.
// The Longevity page as one journey, in the running app (26 Dec 2026, Longevity brief sections 04 to 07): one leading action
// on the whole screen, "Not now" everywhere, the short guided check, who is not offered it, the private month, Urdu, large
// text and 320 to 430 px. Made-up people only.
// Run: node tests/longevity-lead-ui.cjs   (SHOTS=<folder> also saves screenshots)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = process.env.SHOTS || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0, n = 0; const check = (name, ok, detail = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };
if (OUT) fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await require('./browser.cjs').withUrdu(c); // 30 Dec 2026: Urdu is tested here, and it ships paused (js/urdu-pause.js)
  await c.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== 'shred.local') return r.abort(); const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname)); return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }) : r.fulfill({ status: 404, body: '' }); });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const shot = async (name, sel) => { if (!OUT) return; const el = await p.$(sel); if (el) { await el.scrollIntoViewIfNeeded(); await el.screenshot({ path: path.join(OUT, name + '.png') }); } };
  const goto = () => p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' });
  const seed = async (o = {}) => { await p.goto('https://shred.local/package.json'); await p.evaluate(o => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); Object.assign(S.profile, { sex: 'male', age: 43 }); (S.profile.exSafety ||= {}).answeredAt ||= 1; /* 26 Dec 2026, deliberate: a physical test needs the sign-up safety check answered; section 4b covers a skip */ delete S.profile.waistCm; delete S.lifestage; S.fitage = []; S.vitals = []; S.lg = {}; S.longevity = {}; (S.prefs ||= {}).hideFitnessAge = false; Object.assign(S, o); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, o); await goto(); await p.waitForFunction(() => window.__shred?.tab, null, { timeout: 30000 }); };
  const longevity = async () => { await p.evaluate(() => window.__shred.tab('longevity')); await p.waitForSelector('#lgAssess, #lgFour h2', { timeout: 30000 }); };
  const detail = async () => { await longevity(); if (await p.$('#lgFour [data-lg4back]')) await p.click('#lgFour [data-lg4back]'); await p.click('#lgAssess [data-lgact=fit]'); await p.waitForSelector('#lgFour .lg4 h2', { timeout: 15000 }).catch(() => {}); };
  const screen = async () => { await p.evaluate(() => window.__shred.tab('fitage')); await p.waitForSelector('#fitage', { state: 'visible', timeout: 30000 }); };
  const phys = async () => { await p.click('#lgAssess [data-lgact=phys]'); await p.waitForTimeout(150); }; // 26 Dec 2026: the physical check is a row in All checks
  const next = async () => ({ line: await text('#lgNextLine'), cta: await text('#lgNextBtn') });
  const YES = async () => { for (const [k, v] of [['space', 'yes'], ['support', 'yes'], ['unsteady', 'no']]) await p.click(`input[name=pcPre_${k}][value=${v}]`); };
  const later = { deferred: { fitage: Date.now() + 9e8 } }; // Fitness Age put off, so the guided check is next
  try {
    await goto(); await p.waitForTimeout(800); for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 30000 });
    // 1. A new member: one filled button on the whole page. Tap count from the page to a saved result.
    await seed(); await longevity(); let x = await next(); check('new: one start', x.cta === 'Start my longevity check', JSON.stringify(x));
    const filled = await p.evaluate(() => [...document.querySelectorAll('#longevity .cta, #longevity .st-cta')].filter(e => e.offsetParent && !e.closest('details:not([open])')).map(e => e.textContent.trim()));
    check('new: one filled button on the whole screen, Studio part included', filled.length === 1, filled.join(' | ')); await shot('10-empty', '#lgBio');
    await p.evaluate(() => { window.__taps = 0; document.addEventListener('click', e => { if (e.isTrusted && e.target.closest('button, input[type=radio], label')) window.__taps++; }, true); });
    await p.click('#lgNextBtn'); await p.waitForSelector('#lg4FWaist'); check('the start card steps aside while the check is open', !(await p.$('#lgNext')));
    await p.fill('#lg4FWaist', '87'); await p.fill('#lg4FRhr', '65'); await p.click('#lg4FQ input[value=moderate]'); await p.click('[data-lg4fit]'); await p.waitForTimeout(250);
    check('saved: the group shows at once', (await text('#lg4FitRes')).includes('30–39')); console.log('INFO taps from the page to a saved result:', await p.evaluate(() => window.__taps), '(and 2 numbers typed)');
    x = await next(); check('saved: the page does not ask for the same check again', !/longevity check yet|Fitness age check yet/i.test(await text('#longevity')), JSON.stringify(x));
    await longevity(); check('saved: the ring shows it, and it is not listed twice', await p.evaluate(async () => { const m = await import('./js/longevity-ui.js'); return /30–39/.test(m.ringsForHome(window.__shred.S).find(r => r.key === 'fit').label); }) && (await p.$$('#lgAssess [data-lgact=fit], #lgAssess [data-bio=fitage]')).length === 1); await shot('11-returning', '#lgBio');
    // 2. Not now, once, for every routine place.
    await seed(); await longevity(); await p.click('#lgNextLater'); await p.waitForTimeout(200); x = await next(); check('Not now: something else, and never a blood report', x.cta !== 'Start my longevity check' && !/blood/i.test(x.cta), JSON.stringify(x));
    // 3. The guided check: goal, questions, set-up, result.
    await seed({ longevity: later }); await longevity(); x = await next(); check('guided: the goal question is offered', x.cta === 'Choose a goal', JSON.stringify(x));
    await p.click('#lgNextBtn'); await p.waitForSelector('#pcGoals'); await shot('12-goal', '#lgFour'); await p.click('[data-pc=goal]'); check('guided: nothing chosen is said, not guessed', /Choose one, or skip/.test(await text('#pcMsg')));
    await p.click('input[name=pcGoal][value=stairs]'); await p.click('[data-pc=goal]'); check('guided: one check, and why', /30-second chair rise/.test(await text('#lgFour')) && /same leg muscles as stairs/.test(await text('#lgFour')));
    await p.click('[data-pc=safety]'); await p.click('[data-pc=start]'); check('guided: the questions cannot be skipped', /Answer the three questions/.test(await text('#pcMsg')));
    await p.click('input[name=pcPre_space][value=yes]'); await p.click('input[name=pcPre_support][value=yes]'); await p.click('input[name=pcPre_unsteady][value=yes]'); await p.click('[data-pc=start]'); check('guided: unsteady or a fall: not alone, no timer', /Do not do this test alone/.test(await text('#pcMsg')) && !(await p.$('#pcRun')));
    await p.click('input[name=pcPre_unsteady][value=no]'); await p.click('[data-pc=start]'); await p.waitForSelector('#pcRun'); await p.fill('#pcChair', '45'); await shot('13-setup', '#lgFour');
    await p.click('[data-pc=later]'); await p.waitForTimeout(200); check('guided: paused, nothing scored', !((await store()).lg.physical.log || []).length && (await store()).lg.physical.draft.setup.chairCm === 45); await longevity(); check('guided: Continue my check', (await next()).cta === 'Continue my check', JSON.stringify(await next()));
    await p.click('#lgNextBtn'); check('guided: resuming asks the safety questions again', !!(await p.$('input[name=pcPre_space]')) && !(await p.$('input[name^=pcPre]:checked')));
    await YES(); await p.click('[data-pc=start]'); await p.click('#pcRun'); await p.waitForTimeout(700); check('guided: a clear Stop', (await text('#pcRun')) === 'Stop'); await p.click('#pcRun'); await p.waitForTimeout(200); check('guided: stopped early asks how it ended', !!(await p.$('input[name=pcStop]')) && !(await p.$('input[name=pcStop]:checked')));
    await p.click('input[name=pcStop][value=tired]'); await p.click('[data-pc=save]'); await p.waitForTimeout(200); let log = (await store()).lg.physical.log; check('guided: a stopped check has no number, not a zero', log.length === 1 && log[0].value === null && /no result/.test(await text('#pcResult')), JSON.stringify(log));
    const T = Date.now(), old = { id: 'pc-old', at: T - 30 * 864e5, day: '2026-11-26', tz: 'Asia/Dubai', test: 'chair', v: 'phys-1', setup: { chairCm: 45, arms: false, assisted: false }, src: 'manual', rev: 1, status: 'done', kind: 'usual', stop: 'none', value: 11 };
    await seed({ longevity: later, lg: { physical: { goal: { id: 'stairs', at: T }, log: [old] } } }); await longevity(); check('guided: due after four weeks', (await next()).cta === 'Do it again', JSON.stringify(await next()));
    await p.click('#lgNextBtn'); await p.click('[data-pc=safety]'); await YES(); await p.click('[data-pc=start]'); check('guided: the last set-up is filled in', (await p.inputValue('#pcChair')) === '45'); await p.click('[data-pc=enter]'); await p.fill('#pcVal', '13'); await p.click('[data-pc=save]'); await p.waitForTimeout(200);
    let t = await text('#lgFour'); check('guided: 13, up from 11, same set-up, one action, a date', /13 times in 30 seconds/.test(t) && /Up from 11 times/.test(t) && /same set-up/.test(t) && /Worth repeating after/.test(t), t); await shot('14-guided-result', '#lgFour');
    await p.click('[data-pcday=easier]'); await p.waitForTimeout(200); await p.click('#lgFour .cta[data-lg4back]'); check('simple: no month summary on the page (its rules: tests/lg-lead-month.test.mjs)', !(await p.$('#lgMonth'))); // 26 Dec 2026, deliberate (QK: extremely simple Longevity).
    // 4. Who is not offered it.
    const held = async (name, o, re, pic) => { await seed({ longevity: later, ...o }); await longevity(); check(`${name}: not the leading action`, !/goal|check again/i.test((await next()).cta), JSON.stringify(await next())); await phys(); await p.waitForTimeout(200); const h = await text('#lgFour'); check(`${name}: no test, with a reason`, re.test(h) && !(await p.$('#pcRun, [data-pc=safety], #pcGoals')), h); if (pic) await shot(pic, '#lgFour'); await p.click('#lgFour [data-lg4back]'); };
    const prof = (await store()).profile;
    await held('chest pain when active', { profile: { ...prof, age: 43, sex: 'male', exSafety: { exertional: true, answeredAt: T } } }, /see a doctor before training/i, '16-safety-held');
    await held('pregnant', { profile: { ...prof, age: 30, sex: 'female', pregnant: true } }, /not offered during pregnancy/);
    await held('aged 16', { profile: { ...prof, age: 16, sex: 'male', ageBand: 'under18' } }, /for adults/);
    // 4b. 26 Dec 2026: the sign-up safety check was skipped. The check is still offered, but it asks for those answers first.
    const skipped = { longevity: later, profile: { ...prof, age: 43, sex: 'male', exSafety: { skippedAt: T } } };
    await seed(skipped); await longevity(); check('skipped safety check: the physical check is still offered', (await next()).cta === 'Choose a goal', JSON.stringify(await next())); await p.click('#lgNextBtn'); await p.waitForSelector('#pcHeld');
    check('skipped: no goal, question or timer, one clear button', !(await p.$('#pcGoals, #pcRun, [data-pc=safety]')) && await p.isVisible('[data-pc=health]'), await text('#lgPhys')); await shot('20-safety-first', '#lgFour');
    await p.click('[data-pc=health]'); await p.waitForSelector('#hpBody [data-hps=none]', { state: 'visible' }); await p.click('#hpBody [data-hps=none]'); await p.click('#hpSave'); await p.waitForTimeout(300); check('skipped: the button opens the questions, and the answer is saved', !!(await store()).profile.exSafety.answeredAt);
    await longevity(); if (await p.$('#lgFour [data-lg4back]')) await p.click('#lgFour [data-lg4back]'); await phys(); check('answered: the check opens', !!(await p.$('#pcGoals')), await text('#lgPhys'));
    // 5. A very high blood pressure reading: first, and no Not now.
    const today = await p.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
    await seed({ profile: { ...prof, age: 43, sex: 'male' }, lg: { metab: { bp: { sys: 195, dia: 125, setting: 'home', date: today } } } }); await longevity(); check('195/125: leads, cannot be put off', (await p.getAttribute('#lgNext', 'data-kind')) === 'urgent' && !(await p.$('#lgNextLater')) && await p.isVisible('#lg4Bp')); await shot('17-urgent', '#lgBio');
    check('195/125: exercise suggestions are closed straight after the start', await p.evaluate(() => !!window.__shred.S.profile.exSafety?.urgent?.bp));
    // 5b. 26 Dec 2026, audit T11: a doctor's clearance, then "Yes" to emergency symptoms. Exercise closes again.
    const bpHold = () => p.evaluate(() => !!window.__shred.S.profile.exSafety?.urgent?.bp); p.on('dialog', d => d.accept());
    const clear = async () => { await p.evaluate(() => document.dispatchEvent(new CustomEvent('qk:health-profile'))); await p.waitForSelector('#hpClear', { state: 'visible' }); await p.click('#hpClear'); await p.waitForTimeout(300); };
    await clear(); check('cleared by a doctor: the hold lifts', !(await bpHold())); await longevity(); await p.click('[data-lg4bpsym=yes]'); await p.waitForTimeout(300); check('then Yes to symptoms: exercise closes again, ambulance line shown', await bpHold() && /Call an ambulance now/.test(await text('#lg4Bp')), await text('#lg4Bp'));
    await clear(); await p.reload(); await p.waitForFunction(() => window.__shred?.tab, null, { timeout: 30000 }); await longevity(); check('a clearance after the Yes stands, also after a restart', !(await bpHold()));
    // 5b2. "No" first, then symptoms start: one button, and it works on a reading that is two months old too.
    for (const [name, d] of [['today', today], ['two months old', '2026-10-20']]) {
      await seed({ profile: { ...prof, age: 43, sex: 'male' }, lg: { metab: { bp: { sys: 195, dia: 125, setting: 'home', date: d } } } }); await longevity(); if (d === today) { await p.click('[data-lg4bpsym=no]'); await p.waitForTimeout(250); }
      check(`${name}: "I have symptoms now" is there, big enough to tap`, (await p.evaluate(() => document.querySelector('#lg4BpNow')?.getBoundingClientRect().height || 0)) >= 43.5, await text('#lg4Bp')); await shot(`22-now-${d === today ? 'today' : 'old'}`, '#lg4Bp');
      await p.click('#lg4BpNow'); await p.waitForTimeout(250); check(`${name}: tapped, ambulance line first, exercise paused, button gone`, /Call an ambulance now/.test(await text('#lg4Bp')) && await bpHold() && !(await p.$('#lg4BpNow')), await text('#lg4Bp')); }
    // 5b3. Audit T01: "Call an ambulance now" gives links that call, first on the page, and no form opens. Links are read, never tapped.
    const calls = s => p.evaluate(s => [...document.querySelectorAll(s + ' a[href^="tel:"]')].filter(a => a.offsetParent).map(a => ({ n: a.getAttribute('href').slice(4), h: a.getBoundingClientRect().height, r: a.getBoundingClientRect().right })), s);
    for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 844 }); await longevity(); const a = await calls('#lgNext'), b = await calls('#lg4Bp');
      check(`emergency, ${w} px: the numbers can be called from the next step and the alert`, [a, b].every(x => x.map(y => y.n).join() === '998,1122,15' && x.every(y => y.h >= 43.5 && y.r <= w)) && !(await p.$('#lgNextBtn, #lgNextLater')), JSON.stringify([a, b])); }
    await shot('23-call-lead', '#lgNext'); await shot('23-call-alert', '#lg4Bp');
    await seed({ profile: { ...prof, age: 43, sex: 'male' }, lg: { metab: { bp: { sys: 195, dia: 125, setting: 'home', date: today } } } }); await longevity(); await p.click('#lgNextBtn'); await p.waitForTimeout(200);
    check('195/125, no symptoms: the button goes to the advice, not the form', await p.evaluate(() => document.activeElement?.id) === 'lg4Bp' && !(await p.$('#lg4Sys')));
    // 5c. A hold that is on stays on when a pregnancy is recorded.
    await seed({ profile: { ...prof, age: 30, sex: 'female' }, lg: { metab: { bp: { sys: 195, dia: 125, setting: 'home', date: today } } } }); await longevity(); check('woman, 195/125: held', await bpHold());
    await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.pregnant = true; window.__shred.S.profile.pregnant = true; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }); await p.reload(); await p.waitForFunction(() => window.__shred?.tab, null, { timeout: 30000 }); await longevity();
    check('then pregnant: still held, and it says why', await bpHold() && /exercise stays paused until you record that a doctor has cleared you/.test(await text('#lg4Bp')) && (await p.getAttribute('#lgNext', 'data-kind')) === 'urgent', await text('#lg4Bp')); await shot('21-pregnant-held', '#lgFour');
    // 6. Widths, large text, Urdu.
    await seed({ profile: { ...prof, age: 43, sex: 'male' }, longevity: later });
    for (const [w, big] of [[320, 0], [390, 0], [430, 0], [320, 1]]) { await p.setViewportSize({ width: w, height: 844 }); await p.evaluate(b => { document.documentElement.style.fontSize = b ? '26px' : ''; }, big); await longevity(); await phys(); await p.waitForTimeout(150);
      const m = await p.evaluate(() => { const f = document.querySelector('#lgFour'); return { over: Math.max(0, f.scrollWidth - f.clientWidth), small: [...f.querySelectorAll('button, .fq-opt')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 43.5).map(e => e.textContent.trim().slice(0, 30)), unnamed: [...f.querySelectorAll('input:not([type=radio]):not([type=checkbox])')].filter(e => !e.closest('label')).length }; });
      check(`${w} px${big ? ', large text' : ''}: nothing cut off, 44 px targets, every box labelled`, m.over <= 1 && !m.small.length && !m.unnamed, JSON.stringify(m)); await p.click('#lgFour [data-lg4back]'); }
    await p.evaluate(() => { document.documentElement.style.fontSize = ''; }); await p.setViewportSize({ width: 390, height: 844 });
    // 7. Keyboard: a radio is reached and chosen without a tap.
    await longevity(); await phys(); await p.focus('input[name=pcGoal]'); await p.keyboard.press('ArrowDown'); check('keyboard: arrows move the choice', !!(await p.$('input[name=pcGoal]:checked')));
    // 7b. No camera: a plain message, and the timer still works. No network: saving works and survives a reload.
    await seed({ longevity: later, lg: { physical: { goal: { id: 'stairs', at: T } } } }); await longevity(); await phys(); await p.click('[data-pc=safety]'); await YES(); await p.click('[data-pc=start]');
    if (await p.$('[data-pc=camera]')) { await p.evaluate(() => { const no = async () => { throw new DOMException('no', 'NotAllowedError'); }; if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = no; else Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: no } }); }); await p.click('[data-pc=camera]'); await p.click('#rsheetBody [data-side=go]'); await p.waitForTimeout(2500);
      const live = await p.evaluate(() => [...document.querySelectorAll('video')].filter(v => v.srcObject?.getTracks().some(t => t.readyState === 'live')).length); check('camera refused: it says so, and no camera is left running', live === 0 && /camera/i.test(await p.evaluate(() => document.body.innerText)) && !((await store()).lg.physical.log || []).length, String(live)); await p.screenshot({ path: (OUT || require('os').tmpdir()) + '/18-camera-refused.png' }); await p.click('#endLive'); await p.waitForTimeout(800); check('camera refused: Stop goes back to the private check, to type the count', await p.isVisible('#lgPhys #pcVal') && /could not count/.test(await text('#lgPhys')) && !((await store()).rehab?.tests || []).length, await p.evaluate(() => [...document.querySelectorAll('section')].filter(e => e.offsetParent).map(e => e.id).join())); await seed({ longevity: later, lg: { physical: { goal: { id: 'stairs', at: T } } } }); await longevity(); await phys(); await p.click('[data-pc=safety]'); await YES(); await p.click('[data-pc=start]'); }
    await p.context().setOffline(true); await p.click('[data-pc=enter]'); await p.fill('#pcVal', '12'); await p.dblclick('[data-pc=save]'); await p.waitForTimeout(250); await p.context().setOffline(false); await p.reload(); await p.waitForTimeout(600);
    check('no network and a double tap: one record, still there after a restart', (await store()).lg.physical.log.filter(r => r.value === 12).length === 1, JSON.stringify((await store()).lg.physical.log));
    // 7c. Urdu: the check and the month are in Urdu, right to left.
    await seed({ longevity: later }); await p.evaluate(() => { (window.__shred.S.food ||= {}).lang = 'ur'; document.dispatchEvent(new CustomEvent('qk:lang', { detail: 'ur' })); window.dispatchEvent(new CustomEvent('qk:lang', { detail: 'ur' })); }); await longevity(); await phys(); await p.waitForTimeout(600);
    const ur = await p.evaluate(() => { const e = document.querySelector('#lgPhys'); return { dir: e.dir || e.getAttribute('dir'), left: (e.innerText.match(/[A-Za-z]{3,}/g) || []) }; }); check('Urdu: right to left, no English left in the check', ur.dir === 'rtl' && !ur.left.length, JSON.stringify(ur)); await shot('19-urdu', '#lgFour');
    await seed({ profile: { ...prof, age: 43, sex: 'male' }, lg: { metab: { bp: { sys: 195, dia: 125, setting: 'home', date: '2026-10-20' } } } }); await p.evaluate(() => { (window.__shred.S.food ||= {}).lang = 'ur'; document.dispatchEvent(new CustomEvent('qk:lang', { detail: 'ur' })); window.dispatchEvent(new CustomEvent('qk:lang', { detail: 'ur' })); }); await longevity(); await p.waitForTimeout(600); check('Urdu: the button is in Urdu, before it is tapped', /[\u0600-\u06FF]/.test(await text('#lg4BpNow')) && !/[A-Za-z]/.test(await text('#lg4BpNow')), await text('#lg4BpNow'));
    await p.click('#lg4BpNow'); await p.waitForTimeout(600); const uc = await p.evaluate(() => [...document.querySelectorAll('#lgNext a[href^="tel:"], #lg4Bp a[href^="tel:"]')].map(a => a.innerText)); check('Urdu: the call links are in Urdu', uc.length === 6 && uc.every(t => /[\u0600-\u06FF]/.test(t) && !/[A-Za-z]/.test(t)), JSON.stringify(uc)); await shot('24-call-urdu', '#lgNext');
    // 8. Nothing private in what the rest of the app reads.
    check('no private check in the shared list', (await store()).fitage.length === 0);
  } catch (e) { check('the run finished', false, e.stack); }
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close(); console.log(`longevity-lead-ui: ${n - fails} passed, ${fails} failed`); process.exit(fails ? 1 : 0);
})();
