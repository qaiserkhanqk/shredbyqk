// Pictures and counts of the Cycle page in use, at 390 by 844 (27 Dec 2026). Not a test. One browser page at a time.
//   node tools/simplify/cycle.cjs --rev=<folder|work> --out=<folder> [--only=mid,period]
// The member is made up: three logged 28-day cycles, then day 7 (mid) or day 2 (period) of the next.
const fs = require('fs'), path = require('path'), { launch, fixClock } = require('../../tests/browser.cjs'), { serve, eightWeeks, WHEN, DAY } = require('./lib.cjs');
const arg = (k, d) => (process.argv.find(a => a.startsWith(`--${k}=`)) || `--${k}=${d}`).split('=').slice(1).join('='), OUT = path.resolve(arg('out', 'cycle-out')), only = arg('only', '').split(',').filter(Boolean);
const day = n => new Date(+new Date(WHEN) + n * DAY).toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
const STATES = { mid: [-90, -62, -34, -6], period: [-85, -57, -29, -1] };
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await launch(), errs = [];
  for (const [name, offs] of Object.entries(STATES)) {
    if (only.length && !only.includes(name)) continue;
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' }); await fixClock(c); await serve(c, arg('rev', 'work'));
    await c.addInitScript(() => { try { localStorage.setItem('shred_launch_flags_v1', '{}'); for (const k of ['qk_meopen', 'qk_openfolds', 'qk_unfold']) localStorage.setItem(k, '0'); } catch {} });
    const p = await c.newPage(); p.setDefaultTimeout(45000); p.on('pageerror', e => errs.push(`${name}: ${e.message}`)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForSelector('#welcome', { state: 'visible' });
    await p.evaluate(s => localStorage.setItem('shred_qk_v1', s), JSON.stringify(await eightWeeks())); await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForFunction(() => window.__shred);
    const open = async () => { await p.evaluate(() => window.__shred.tab('cycle')); await p.waitForTimeout(1200); };
    await open(); const ex = await p.$('[data-cyexplore]'); if (ex) { await ex.click(); await p.waitForTimeout(700); }
    await p.waitForSelector('#cyAgree'); await p.screenshot({ path: path.join(OUT, `${name}-0-consent.png`) }); await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForTimeout(900);
    await p.evaluate(`(async () => { const S = await import('/js/cycle/store.js'), M = await import('/js/cycle/model.js'), D = await import('/js/cycle/dates.js');
      const repo = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: localStorage.getItem('shred_cycle_uid') }), today = ${JSON.stringify(day(0))};
      await repo.update(s => { M.setCategory(s, 'pain', true); for (const st of ${JSON.stringify(offs.map(day))}) { const per = M.logPeriodStart(s, st, { today }); const end = D.addDays(st, 4); if (end <= today) M.logPeriodEnd(s, per.id, end, { today }); } M.logDay(s, ${JSON.stringify(day(offs[offs.length - 1]))}, { flow: 'medium', pain: 'mild' }, { today }); }); })()`);
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForFunction(() => window.__shred); await open(); await p.waitForTimeout(800);
    console.log(name, await p.evaluate(() => { const v = e => e.checkVisibility() && e.getBoundingClientRect().height > 0, r = document.querySelector('#cycle'), t = r.innerText.replace(/\s+/g, ' ').trim();
      const first = [...r.querySelectorAll('button,input,select,summary,a')].filter(v), h = document.documentElement.scrollHeight / innerHeight;
      return JSON.stringify({ words: t.split(' ').length, controls: first.length, screens: +h.toFixed(1), blocks: [...document.querySelectorAll('#cycleRoot > *')].filter(v).map(e => `${e.id || e.className}: ${(e.innerText || '').replace(/\s+/g, ' ').slice(0, 46)} [${Math.round(e.getBoundingClientRect().height)}]`) }, null, 1); }));
    await p.screenshot({ path: path.join(OUT, `${name}.png`) }); await p.screenshot({ path: path.join(OUT, `${name}-full.png`), fullPage: true }); await c.close();
  }
  if (errs.length) console.log('PAGE ERRORS', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
