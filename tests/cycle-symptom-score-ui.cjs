// The monthly symptom check on the Cycle screen (js/cycle/symptom-score*.js). Made-up answers only.
const { launch } = require('./browser.cjs'); const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 400)}`}`); if (!ok) fails++; };
(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
    await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.addInitScript(() => localStorage.setItem('shred_flags_v2', JSON.stringify({ cycleTracking: true, midlifeMode: true })));
    await c.addInitScript(() => { if (!localStorage.getItem('shred_qk_v1')) localStorage.setItem('shred_qk_v1', JSON.stringify({ profile: { name: 'Hina', gender: 'woman', sex: 'female', sexGiven: true, age: 51, signedUp: true, signedUpAt: Date.now() - 9 * 864e5 }, sessions: [] })); }); // a saved made-up member: this file is not about sign-up
    c.setDefaultTimeout(60000); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const text = async s => ((await p.textContent(s).catch(() => '')) || '').replace(/\s+/g, ' ');
    await p.goto('https://shred.local/', { timeout: 60000 }); await p.waitForFunction(() => !!window.__shred?.S); await p.evaluate(() => { document.querySelector('#welcome').hidden = true; window.__shred.tab('cycle'); }); await p.waitForSelector('#cyAgree'); await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForSelector('#cySituation');
    check('no life stage chosen: not offered, even at 51', !(await p.$('#cyScore')));
    check('agreeing to Cycle does not open her situation by itself', !(await p.$eval('#cySituation', d => d.open)));
    await p.click('#cySituation summary'); await p.waitForTimeout(200); await p.check('[data-sit=perimenopause]'); await p.waitForSelector('#cyScore');
    check('perimenopause or menopause ticked: one card, one button, its limits in one line', /Start the check/.test(await text('#cyScore')) && /not a tested questionnaire/.test(await text('#cyScore')) && (await p.$$('#cyScore button')).length === 1, await text('#cyScore'));
    await p.click('[data-act=ssOpen]'); await p.waitForTimeout(200);
    check('Save waits for every answer', await p.isDisabled('[data-act=ssSave]') && (await p.$$('#cyScore [data-act=ssPick]')).length === 36);
    for (const id of ['heat', 'sleep', 'mood', 'focus', 'energy', 'aches', 'heart', 'dryness', 'bladder']) await p.click(`[data-act=ssPick][data-item=${id}][data-v="${id === 'heat' ? 3 : 1}"]`);
    check('a redraw keeps her taps', (await p.$$('#cyScore [data-act=ssPick][aria-pressed=true]')).length === 9 && await p.isDisabled('[data-act=ssSave]'));
    await p.click('[data-act=ssSign][data-sign=harm]'); check('thoughts of self-harm: Help now at the tap', await p.isVisible('#cyScore [data-sssign=harm] [data-go=help]'));
    await p.click('[data-act=ssSign][data-sign=harm]'); await p.click('[data-act=ssSign][data-sign=bleedAfter]');
    check('bleeding after menopause: doctor line at the tap', /always needs a check/.test(await text('#cyScore')));
    const oneLine = await p.evaluate(() => [...document.querySelectorAll('#cyScore [data-act=ssPick][data-v="0"]')].every(b => Math.abs(b.getBoundingClientRect().top - b.parentElement.lastElementChild.getBoundingClientRect().top) < 2)); check('the four answers sit on one line', oneLine);
    await p.setViewportSize({ width: 320, height: 640 }); check('…and fit their buttons on a 320 px phone', await p.evaluate(() => [...document.querySelectorAll('#cyScore .ss-four .mchip')].every(b => b.scrollWidth <= b.clientWidth + 1 && b.getBoundingClientRect().height < 50))); await p.setViewportSize({ width: 375, height: 812 });
    const size = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth, small: [...document.querySelectorAll('#cyScore button')].filter(b => b.getBoundingClientRect().height < 32).length }));
    check('fits a small phone with tappable buttons', size.wide <= 376 && !size.small, JSON.stringify(size));
    fs.mkdirSync('/tmp/shred-shots', { recursive: true }); await (await p.$('#cyScore')).screenshot({ path: '/tmp/shred-shots/symptom-form.png' });
    await p.click('[data-act=ssSave]'); await p.waitForSelector('[data-act=ssUndo]'); const done = await text('#cyScore');
    check('saved: score, bar, doctor line, next month, Undo', /11\/27/.test(done) && !!(await p.$('#cyScore .bar i')) && /see a doctor/.test(done) && /Next check/.test(done) && !!(await p.$('[data-act=ssUndo]')) && !(await p.$('[data-act=ssOpen]')), done);
    check('nothing about it is in the main app record', !(await p.evaluate(() => JSON.stringify(window.__shred.S))).includes('bleedAfter'));
    await p.click('[data-act=ssChecked]'); await p.waitForSelector('[data-sssign]', { state: 'detached' }); check('"I have had this checked" closes the line', !(await p.$('[data-sssign]')));
    await p.click('[data-act=ssUndo]'); await p.waitForSelector('[data-act=ssOpen]'); check('Undo takes it back', !!(await p.$('[data-act=ssOpen]')) && !/\/27/.test(await text('#cyScore')));
    // Two earlier months, put in through the store the screen uses, then one more by hand: change over time.
    await p.evaluate(async () => { const { openCycleRepo, indexedDbKeys, indexedDbStorage, webLock, localUserId } = await import('/js/cycle/store.js'); const D = await import('/js/cycle/dates.js'), SS = await import('/js/cycle/symptom-score.js');
      const repo = await openCycleRepo({ storage: indexedDbStorage(), keys: indexedDbKeys(), lock: webLock(), userId: localUserId() }); const all = v => Object.fromEntries(SS.ITEMS.map(x => [x.id, v]));
      await repo.update(s => { for (const [d, v] of [[90, 3], [45, 2]]) SS.saveCheck(s, { answers: all(v), none: true }, { today: D.addDays(D.today(), -d) }); }); new BroadcastChannel('shred-cycle').postMessage('changed'); });
    await p.waitForFunction(() => /18\/27/.test(document.querySelector('#cyScore')?.textContent || '')); check('it is due again after 28 days', !!(await p.$('[data-act=ssOpen]')) && /18\/27/.test(await text('#cyScore')), await text('#cyScore'));
    await p.click('[data-act=ssOpen]'); for (const id of ['heat', 'sleep', 'mood', 'focus', 'energy', 'aches', 'heart', 'dryness', 'bladder']) await p.click(`[data-act=ssPick][data-item=${id}][data-v="1"]`); await p.click('[data-act=ssSign][data-sign=none]'); await p.click('[data-act=ssSave]'); await p.waitForSelector('[data-sschange]');
    check('change over time: less than last time, earlier months as bars', /9\/27/.test(await text('#cyScore')) && /Less than last time/.test(await text('#cyScore')) && (await p.$$('#cyScoreHistory .bar')).length === 2, await text('#cyScore'));
    check('the score and its date do not run together', await p.evaluate(() => [...document.querySelectorAll('#cyScore .card-head')].every(r => r.lastElementChild.getBoundingClientRect().left - r.firstElementChild.getBoundingClientRect().right > 8)));
    await (await p.$('#cyScore')).screenshot({ path: '/tmp/shred-shots/symptom-result.png' });
    await p.evaluate(() => { window.__shred.S.profile.age = 16; }); await p.click('#cySituation summary').catch(() => {}); await p.evaluate(() => new BroadcastChannel('shred-cycle').postMessage('changed')); await p.waitForSelector('#cyScore', { state: 'detached' }).catch(() => {});
    check('under 18: not shown', !(await p.$('#cyScore')));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran without throwing', false, e.message); }
  await b.close(); console.log(fails ? `cycle-symptom-score-ui: ${fails} FAILED of ${n}` : `cycle-symptom-score-ui: all pass (${n})`); process.exit(fails ? 1 : 0);
})();
