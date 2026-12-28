// Pictures and word counts of every sign-up branch, at 390 by 844 (27 Dec 2026). Not a test. One browser page at a time.
//   node tools/simplify/signup.cjs --rev=<folder|work> --out=<folder>
const fs = require('fs'), path = require('path'), { launch, fixClock } = require('../../tests/browser.cjs'), { serve } = require('./lib.cjs');
const arg = (k, d) => (process.argv.find(a => a.startsWith(`--${k}=`)) || `--${k}=${d}`).split('=').slice(1).join('='), OUT = path.resolve(arg('out', 'signup-out')); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await launch(), errs = [], only = arg('only', '').split(',').filter(Boolean);
  const HEALTH = ['#obHealth [data-hpc=none]', '#obHealth [data-hps=none]'];
  const run = async (name, go) => {
    if (only.length && !only.includes(name)) return;
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' }); await fixClock(c); await serve(c, arg('rev', 'work'));
    await c.addInitScript(() => { try { localStorage.setItem('shred_launch_flags_v1', '{}'); } catch {} });
    const p = await c.newPage(); p.setDefaultTimeout(4000); p.on('pageerror', e => errs.push(`${name}: ${e.message}`)); let n = 0;
    const pic = async t => { await p.mouse.move(1, 1); await p.waitForTimeout(250); await p.evaluate(() => document.querySelector('#welcome').scrollTo(0, 0)); await p.screenshot({ path: path.join(OUT, `${name}-${++n}-${t}.png`) });
      console.log(`${name}-${n}-${t}`.padEnd(28), await p.evaluate(() => { const w = document.querySelector('#welcome'), t = w.innerText.replace(/\s+/g, ' ').trim(); return `${t.split(' ').length} words, ${[...w.querySelectorAll('button,input,select,summary,a')].filter(e => e.checkVisibility()).length} controls, ${(w.scrollHeight / innerHeight).toFixed(1)} screens`; })); };
    const tap = async (...q) => { for (const s of q) { await p.click(s); await p.waitForTimeout(120); } };
    try {
      await p.goto('https://shred.local/', { timeout: 45000, waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred, null, { timeout: 45000 }); await p.waitForSelector('#obMake', { state: 'visible', timeout: 20000 });
      const start = async (sex = 'man') => { await tap('#obMake', `#aboutYou [data-about=gender][data-val=${sex}]`); await p.fill('#aboutYears', '30'); await tap('#aboutNext'); };
      await go({ p, tap, pic, start });
    } catch (e) { console.log(`STUCK ${name}: ${String(e.message).split('\n')[0]}`); await p.screenshot({ path: path.join(OUT, `${name}-stuck.png`) }); }
    await c.close();
  };
  await run('health', async ({ tap, pic, start }) => { await start('woman'); await tap('#obAreas [data-main=lose]', '#obAddsBox [data-faddgo]', '#obDaysN [data-daysn="4"]', '#obTrainNext'); await pic('questions'); await tap(...HEALTH); await pic('plan'); });
  await run('hurts', async ({ tap, pic, start }) => { await start(); await tap('#obAreas [data-main=muscle]', '[data-fadd=hurts]'); await pic('picked'); await tap('[data-faddgo]'); await pic('where'); await tap('[data-fhurt="Lower back"]'); await pic('safety'); await tap('[data-pcnone]'); await pic('answer'); });
  await run('hyrox', async ({ tap, pic, start }) => { await start(); await tap('#obAreas [data-main=sport]'); await pic('which'); await tap('[data-fsport=hyrox]'); await pic('race'); await tap('[data-fdate=yes]'); await pic('date'); });
  await run('play', async ({ tap, pic, start }) => { await start(); await tap('#obAreas [data-main=muscle]', '[data-fadd=play]', '[data-faddgo]'); await pic('other'); await tap('[data-fos="0:football"]'); await pic('days'); });
  await run('better', async ({ p, tap, pic, start }) => { await start(); await p.click('#obRoute summary').catch(() => {}); await pic('more'); await tap('#obAreas [data-main=well]').catch(() => p.locator('#obAreas button', { hasText: 'Feel better' }).click()); await pic('well'); });
  await run('try', async ({ tap, pic }) => { await tap('#obExplore'); await pic('choices'); });
  if (errs.length) console.log('PAGE ERRORS', errs); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
