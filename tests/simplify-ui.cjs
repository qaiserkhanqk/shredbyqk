// The simpler screens as they ship (27 Dec 2026, QK: "the app is way too crowded"): nothing pre-opened, both shells' flags
// at their shipped values, one made-up member with 8 weeks of history. Checks that daily jobs kept their taps and that
// help, pain, delete and back-up are still where they were.
//   node tests/simplify-ui.cjs   (NODE_PATH and TZ=Asia/Dubai as for the other browser tests)
const { launch, fixClock } = require('./browser.cjs');
const { serve, eightWeeks, WHEN } = require('../tools/simplify/lib.cjs');
let ok = 0, bad = 0;
const check = (n, v, d) => { v ? ok++ : bad++; console.log(`${v ? 'ok  ' : 'FAIL'} ${n}${v || d === undefined ? '' : `  → ${JSON.stringify(d)}`}`); };
(async () => {
  const b = await launch(), errs = [];
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' });
  await fixClock(c); await serve(c, 'work');
  await c.addInitScript(() => { try { localStorage.setItem('shred_launch_flags_v1', '{}'); for (const k of ['qk_meopen', 'qk_wlopen', 'qk_doneall', 'qk_openfolds', 'qk_unfold']) localStorage.setItem(k, '0'); } catch {} });
  const p = await c.newPage(); p.setDefaultTimeout(25000); p.on('dialog', d => d.accept()); p.on('pageerror', e => errs.push(e.message));
  const wait = ms => p.waitForTimeout(ms), tab = async t => { await p.click(t === 'progress' ? '#meBtn' : `.tabs [data-tab=${t}]`); await wait(600); };
  const S = f => p.evaluate(`(S => (${f})(S))(window.__shred.S)`), wide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const inView = sel => p.evaluate(s => { const e = [...document.querySelectorAll(s)].find(x => x.checkVisibility()); if (!e) return false; const r = e.getBoundingClientRect(), t = document.querySelector('.tabs').getBoundingClientRect().top; return r.height > 0 && r.top >= 0 && r.bottom <= t; }, sel);
  const seed = await eightWeeks(); seed.plan.days = [...new Set([...seed.plan.days, new Date(WHEN).getDay()])];
  const today = new Date(WHEN).toDateString(); seed.readiness = (seed.readiness || []).filter(x => new Date(x.at).toDateString() !== today); // how you feel is still open today
  await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForSelector('#welcome', { state: 'visible', timeout: 45000 });
  await p.evaluate(s => localStorage.setItem('shred_qk_v1', s), JSON.stringify(seed)); await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForFunction(() => window.__shred && document.querySelector('#readyCard [data-feel]')?.checkVisibility() && document.querySelector('#scoreCard .hs-metric'), null, { timeout: 45000 }); await wait(1200);
  const part = async (name, f) => { try { await f(); } catch (e) { { const l = e.message.split('\n'), k = l.filter(x => /Timeout|waiting for loc|intercepts/.test(x)).slice(0, 3); check(`${name}: ran to the end`, false, k.length ? k : l.slice(0, 3)); } } };

  await part('Home', async () => {
    // 1 Jan 2027, deliberate (QK: no workout on Home; the check-in is its own card under the twin and the leaderboard). The same checks, there.
    check('Home: no workout on it', !(await p.isVisible('#today .st-primary')) && !(await p.isVisible('#today #nextCard')));
    check('Home: Great, OK and Rough on the check-in card', (await p.$$eval('#readyCard [data-feel]', e => e.filter(x => x.checkVisibility()).length)) === 3);
    check('Home: the question is asked once', (await p.$$eval('#today [data-feel=ok], #today [data-st-feel=ok]', e => e.filter(x => x.checkVisibility()).length)) === 1);
    check('Home: at most one ring asks', (await p.$$('#scoreCard .hs-metric.next')).length <= 1);
    check('Home: the asking ring is never blood, metabolic or genes', !(await p.$('#scoreCard .hs-metric.next:is([data-score=bio], [data-score=met])')));
    await p.click('#readyCard [data-feel=rough]'); await wait(500);
    check('Home: one tap saves how you feel', await S('S => S.readiness.at(-1)?.feel === "rough"'));
    check('Home: the question goes once it is answered', !(await p.isVisible('#readyCard .feel')) && !(await p.isVisible('#st-today [data-st-feel]')));
    check('Home: the easier session is offered there, not applied', !(await S('S => S.readyOffer')) && (await p.isVisible('#readyOffer')));
    await p.click('#scoreCard [data-score=nutrition]'); await wait(600);
    check('A ring opens its page with "‹ Home" on top', (await p.textContent('#food > .back')).trim() === '‹ Home' && await p.isVisible('#food > .back'));
    await p.click('#food > .back'); await wait(500); check('…and Back returns to Home', await p.isVisible('#today'));
    check('Home: nothing runs past the edge', await wide());
  });
  await part('Nutrition', async () => {
    await tab('food'); check('Nutrition from the tab has no Back', !(await p.isVisible('#food > .back')));
    // 1 Jan 2027, deliberate (QK: Nutrition like MacroFactor, js/foodviews.js): adding food is the bar above the tabs; the day's food follows the numbers.
    await p.click('#foodAllergy [data-alg=none]'); await wait(300); // 1 Jan 2027, deliberate (QK: ask food allergies once): the question sits there until it is answered
    check('Nutrition: the day\'s food follows the numbers, and the add bar is in reach', await p.evaluate(() => { const v = [...document.querySelectorAll('#food > *')].filter(e => e.checkVisibility() && e.getBoundingClientRect().height > 2).map(e => e.id).filter(x => x !== 'foodTips'); return v.indexOf('foodLogPage') === v.indexOf('foodToday') + 1 && document.querySelector('#foodDock').checkVisibility(); }), await p.evaluate(() => [...document.querySelectorAll('#food > *')].filter(e => e.checkVisibility()).map(e => e.id + ':' + Math.round(e.getBoundingClientRect().height)).join()));
    await p.click('[data-dock=search]'); await wait(400); check('Nutrition: a usual meal is one tap from the add bar', await inView('#foodQuick button')); await p.click('#foodAddPage > summary'); await wait(300); // water sits under the day's food
    await p.click('#foodExtra > summary'); await wait(300); await p.click('#foodDaily [data-water="1"]'); await wait(300); check('Nutrition: water is one tap from its row' /* 1 Jan 2027: was on the page itself; the row shows the amount */, !/^0 L/.test((await p.textContent('#foodDaily')).replace(/^\s*Water\s*/i, '')));
    await p.click('#foodExtra > summary'); await wait(300); check('…and its cross goes back to Today', await p.evaluate(() => !document.querySelector('#foodExtra').open && document.querySelector('[data-fview=today]').checkVisibility()));
    await p.click('[data-fview=plan]'); await wait(200); await p.click('#foodSettings > summary'); await wait(200);
    check('Nutrition: one home for food settings', await p.evaluate(() => ['#foodTargets', '#foodPrefs', '#foodBowls', '#foodMemory'].every(q => { const e = document.querySelector(q); return !e || e.closest('#foodSettings'); })));
    await p.click('#foodSettings > summary'); check('Nutrition: nothing runs past the edge', await wide());
  });
  await part('Longevity', async () => {
    await tab('longevity'); // 1 Jan 2027, deliberate (QK: one scan leads, then four big rings; the other checks under "More checks")
    check('Longevity: four big rings first, and the scan', await inView('#lgAssess .lg-big') && (await p.$$('#lgAssess .lg-big')).length === 4 && await p.isVisible('#lgOneScan'));
    check('Longevity: at most one suggestion', (await p.$$('#lgNext')).length <= 1);
    await p.click('#lgMore > summary'); check('Longevity: the rest behind "More checks"', (await p.$$('#lgMore .lg-as')).length >= 3);
    check('Longevity: a check worth a look is never folded', !(await p.$('#lgMore .lg-as.look')));
  });
  await part('Mind', async () => {
    await tab('brain'); check('Mind: "Help now" is on the first screen', await inView('#brain > .mind-quick [data-go=help]'));
    await p.click('#mindHub [data-mindview=mental]'); await wait(600); // 1 Jan 2027, deliberate (QK: a simple front page): Mental Health is one tap in, with Help now still on top
    for (const [n, s] of [['Help now', '#brain > .mind-quick [data-go=help]'], ['I need help now', '#mhCard .mh-list [data-mhopen=help]'], ['Reach someone I trust', '#mhCard .mh-list [data-mhopen=person]']]) check(`Mental Health: "${n}" is on the first screen`, await inView(s));
    await p.click('#mhMore > summary'); check('Mind: every tool is still there', (await p.$$('#mhCard [data-mhopen]')).length === 7, (await p.$$('#mhCard [data-mhopen]')).length);
    await p.click('#mhMore > summary'); check('Mind: the mood faces need no extra tap', await p.isVisible('#moodMind .mood-face'));
    await p.click('#brain > .mind-quick [data-go=help]'); await wait(400); check('Mind: Help now opens the call buttons in one tap', await p.isVisible('#helpCall .help-call'));
  });
  await part('Me', async () => {
    await tab('progress'); check('Me opens on Progress', await p.isVisible('#meProgress') && !(await p.isVisible('#meSettings')));
    check('Me: back up, delete and privacy are on the first screen', await inView('.me-index [data-meto="#backupCard"]') && await inView('.me-index [data-meto="#wipeCard"]') && await inView('.me-index [data-privacy]'));
    await p.click('.me-index [data-meto="#wipeCard"]'); await wait(700); check('Me: Delete data opens in one tap', await p.isVisible('#wipeConfirm'));
    check('Me: still asks for DELETE to be typed', await p.isDisabled('#wipeBtn'));
    for (let i = 0; i < 3; i++) { await p.keyboard.press('Escape'); await wait(120); } /* 28 Dec 2026, deliberate (QK: pages that open and close): the open page is closed first */ await p.click('[data-mehalf=progress]'); await p.click('#toSettings'); await wait(200); check('Me: Settings is one tap', await p.isVisible('#remindersCard') && !(await p.isVisible('#meProgress')));
    await p.click('#remindersCard > summary'); await wait(200); check('Me: the reminder switches are on one page', (await Promise.all(['#remindCal', '#tNotify', '#tMealRemind', '#pCareOn', '#flagBloodRemind', '#tLockDetail'].map(q => p.isVisible(q)))).every(Boolean));
    await p.selectOption('#tMealRemind', 'off'); await wait(200); await tab('food'); await tab('progress'); await p.click('#toSettings'); check('Me: a moved switch still saves', (await p.inputValue('#tMealRemind')) === 'off');
    check('Me: nothing runs past the edge', await wide());
  });
  await part('Training', async () => {
    await tab('train'); check('Training: Start and pain help are on the first screen', await inView('#nextBtn') && await inView('#painLink'));
    await p.click('#nextBtn'); await wait(700); await p.click('#planStart'); await wait(900);
    for (let i = 0; i < 4 && !(await p.isVisible('#workout')); i++) { const x = await p.$('.sheet-wrap:not([hidden]) .cta:visible'); if (x) await x.click(); await wait(600); }
    check('Workout: Log set and This hurts are always in reach', await inView('#st-workout [data-st-logset]') && await inView('#st-workout [data-st-hurt]'));
    const done = () => p.$$eval('#wlList .wl-row.done', x => x.length), n0 = await done();
    await p.click('#st-workout [data-st-logset]'); await wait(700); check('Workout: Log set logs one set in one tap', (await done()) === n0 + 1, [n0, await done()]);
    check('Workout: one exercise is open', (await p.$$('#wlList .wl-ex:not(.later):not(.done)')).length <= 2);
    const over = await p.evaluate(() => { const t = document.querySelector('#toast'); if (!t?.checkVisibility()) return null; const r = t.getBoundingClientRect(); return [...document.querySelectorAll('button')].filter(x => x.checkVisibility() && !t.contains(x)).filter(x => { const q = x.getBoundingClientRect(); return q.top < r.bottom && q.bottom > r.top && q.left < r.right && q.right > r.left && document.elementFromPoint((Math.max(q.left, r.left) + Math.min(q.right, r.right)) / 2, (Math.max(q.top, r.top) + Math.min(q.bottom, r.bottom)) / 2)?.closest('#toast'); }).map(x => x.textContent.trim()); });
    check('Workout: a pop-up covers no button', !over || !over.length, over);
    await p.evaluate(() => { const r = document.querySelector('#wlRest'); if (r && !r.hidden) document.querySelector('#wlRestSkip')?.click(); }); await wait(200);
    await p.click('#st-workout [data-st-hurt]'); await wait(500); check('Workout: This hurts opens the pain questions in one tap', await p.isVisible('.sheet-wrap:not([hidden]) .sheet'));
    check('Workout: nothing runs past the edge', await wide());
  });
  await part('Deeper screens', async () => {
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForFunction(() => window.__shred); // the pain sheet from the last part is still open
    const go = async id => { await p.evaluate(i => window.__shred.tab(i), id); await wait(500); }, body = id => p.evaluate(i => document.getElementById(i).innerText.replace(/\s+/g, ' '), id);
    for (const id of ['rehab', 'perflab', 'combine', 'gait', 'hybrid', 'lab', 'scan', 'bloods', 'cycle', 'braincheck', 'sleep', 'fitage', 'genes', 'family', 'senses', 'hearing', 'gut', 'bodycomp', 'mindlib', 'calm', 'vitals', 'quran', 'reader', 'board', 'report', 'talk']) {
      await go(id); check(`${id}: one title at most, nothing past the edge`, (await p.$$eval(`#${id} h1`, x => x.filter(e => e.checkVisibility()).length)) <= 1 && await wide()); }
    await go('rehab'); check('Rehab: the not-a-diagnosis line shows', /doesn't diagnose or treat/.test(await body('rehab')));
    // 31 Dec 2026, deliberate (30 Dec change): with no sore area on the profile, Rehab asks where it hurts instead of opening on Knee.
    check('Rehab: asks where it hurts first', /Where does it hurt\?/.test(await body('rehab')) && !(await p.$('#areaChips .on')) && !(await p.$('#condNamed')));
    await p.click('#areaChips [data-area="Knee"]'); await wait(300);
    check('Rehab: "Already diagnosed" and Joints wait behind their names', await p.isVisible('#condNamed > summary') && !(await p.$eval('#condNamed', d => d.open)) && !(await p.$eval('#jtCard', d => d.open)));
    await p.click('#condNamed > summary'); check('Rehab: every named condition is one tap away', await p.isVisible('#condNamed button'));
    await S('S => { S.joints.flares.push({ id: "f1", start: Date.now() }); }'); await go('train'); await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForFunction(() => window.__shred);
    await S('S => { (S.joints ||= {}).flares = [{ id: "f1", start: Date.now() }]; }'); await go('rehab'); check('Rehab: Joints is open once something is recorded there', await p.$eval('#jtCard', d => d.open));
    await S('S => { S.joints.flares = []; }');
    for (const id of ['braincheck', 'gut', 'vitals', 'senses']) { await go(id); check(`${id}: "See a doctor if" is not behind anything`, await p.evaluate(i => { const e = document.querySelector(`#${i} [data-lppart=doctor]`); return !!e?.checkVisibility(); }, id)); }
    await go('braincheck'); check('Brain and mood: Help now is at the top', /Help now/.test(await body('braincheck')));
    // 30 Dec 2026: Cycle switched off shows no estimate, so it says only that nothing is saved; the limit stands above the tick to agree.
    await go('cycle'); check('cycle, off: it says nothing is saved', /Period tracking is off\. Nothing about your cycle is saved/.test(await body('cycle')));
    await p.click('[data-cyexplore]'); await p.waitForSelector('#cyAgree', { state: 'attached' }); check('cycle: its limit stands above the tick to agree', await p.evaluate(() => { const b = document.querySelector('#cycle .cy-banner'), t = document.querySelector('#cyAgree'); return !!b?.checkVisibility() && /not medical advice\. Don't use them for contraception/.test(b.textContent) && !!t && !!(b.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING); }));
    for (const [id, re] of [['fitage', /cannot measure your biological age/], ['hearing', /not a hearing test/], ['senses', /not an eye or hearing test/], ['bloods', /General guidance, not a diagnosis/], ['family', /never counted as yours/]]) { await go(id); check(`${id}: its limit is still said`, re.test(await body(id))); }
    await go('sleep'); check('Sleep: three nights, the rest one tap away', (await p.$$eval('#slList [data-slday]', x => x.filter(e => e.checkVisibility()).length)) === 3);
    await p.click('#slList > ul :is([data-sledit], [data-sladd])'); await wait(300); check('Sleep: Add or Change opens the form in one tap', await p.isVisible('#slEntry'));
  });
  check('no page errors', !errs.length, errs);
  console.log(`\n${ok} passed, ${bad} failed`); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
