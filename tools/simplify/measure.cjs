// What a member sees, screen by screen, at 390 by 844: words, buttons, cards and separate blocks, on the first screen and
// in the full scroll, with one picture of each. Not a test: it asserts nothing. One browser page at a time.
//   node tools/simplify/measure.cjs --rev=<folder|work> --out=<folder> [--who=new,eight] [--only=train,food] [--full: whole-page pictures too]
const fs = require('fs'), path = require('path');
const { launch, fixClock } = require('../../tests/browser.cjs');
const { passHealth } = require('../../tests/lib/signup.cjs');
const { serve, eightWeeks, WHEN } = require('./lib.cjs');
const arg = (k, d) => (process.argv.find(a => a.startsWith(`--${k}=`)) || `--${k}=${d}`).split('=').slice(1).join('=');
const REV = arg('rev', 'work'), OUT = path.resolve(arg('out', 'simplify-out')), WHO = arg('who', 'new,eight').split(','), ONLY = arg('only', '').split(',').filter(Boolean);
const FULL = process.argv.includes('--full');
fs.mkdirSync(OUT, { recursive: true });

// Runs in the page. A "block" is one separate thing on the page: a card, a row, a heading, a loose line. Wrappers that only
// lay things out are looked through. "filled" is the number of full-colour main buttons.
function count(sel) {
  const root = document.querySelector(sel); if (!root) return null;
  const inner = root.matches('.wdone') ? root : null;
  const tabs = document.querySelector('.tabs')?.getBoundingClientRect(), bottom = inner || !tabs?.height ? innerHeight : Math.min(innerHeight, tabs.top);
  const vis = el => el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true }) && (r => r.width > 1 && r.height > 1)(el.getBoundingClientRect());
  const on = r => r.top + r.height / 2 >= 0 && r.top + r.height / 2 < bottom;
  const out = { first: { words: 0, buttons: 0, cards: 0, blocks: 0, filled: 0 }, full: { words: 0, buttons: 0, cards: 0, blocks: 0, filled: 0 } };
  const add = (k, r) => { out.full[k]++; if (on(r)) out.first[k]++; };
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const p = n.parentElement; if (!p || /^(SCRIPT|STYLE|OPTION)$/.test(p.tagName) || !n.data.trim() || !vis(p) || p.closest('.sr-only')) continue;
    for (const m of n.data.matchAll(/[\p{L}\p{N}][^\s]*/gu)) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const r = g.getBoundingClientRect(); if (r.width > 0 && r.right > 0 && r.left < innerWidth) add('words', r); }
  }
  for (const el of root.querySelectorAll('button, a[href], input:not([type=hidden]):not([type=file]), select, textarea, summary, [role=button]')) if (vis(el)) { const r = el.getBoundingClientRect(); if (r.right > 0 && r.left < innerWidth) add('buttons', r); }
  for (const el of root.querySelectorAll('.card, .tile, .prog-line, .lgt, .tday, .wl-ex, .cam-start')) if (vis(el) && !el.parentElement.closest('.card')) add('cards', el.getBoundingClientRect());
  for (const el of root.querySelectorAll('.cta, .st-cta, .snap-primary')) if (vis(el) && !el.disabled) add('filled', el.getBoundingClientRect());
  const boxed = el => { const c = getComputedStyle(el); return el.matches('.card, button, details, p, h1, h2, label, .page-head, .hero, .scene-hero, .tcal, .food-cal, .seg, .chips-scroll') || c.borderTopWidth !== '0px' || (c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.backgroundColor !== 'transparent'); };
  const walk = el => { for (const c of el.children) { if (!vis(c)) continue; const direct = [...c.childNodes].some(n => n.nodeType === 3 && n.data.trim()); if (boxed(c) || direct || ![...c.children].some(vis)) { if (c.textContent.trim() || c.querySelector('svg,canvas,img') || c.matches('input')) add('blocks', c.getBoundingClientRect()); } else walk(c); } };
  walk(root);
  const sc = inner || document.scrollingElement; out.height = Math.round((inner ? sc.scrollHeight : root.getBoundingClientRect().height) / bottom * 10) / 10;
  return out;
}

(async () => {
  const b = await launch(), all = { rev: REV, when: WHEN, screens: {} }, errs = [];
  for (const who of WHO) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' });
    await fixClock(c); await serve(c, REV);
    await c.addInitScript(() => { try { localStorage.setItem('shred_launch_flags_v1', '{}'); for (const k of ['qk_meopen', 'qk_wlopen', 'qk_doneall']) localStorage.setItem(k, '0'); } catch {} });
    const p = await c.newPage(); p.setDefaultTimeout(45000); p.on('dialog', d => d.accept()); p.on('pageerror', e => errs.push(`${who}: ${e.message}`));
    const wait = ms => p.waitForTimeout(ms);
    const see = async (name, sel, steps) => {
      if (ONLY.length && !ONLY.includes(name)) return;
      try {
        await steps?.(); await wait(700); await p.evaluate(() => { document.querySelector('#toast')?.setAttribute('hidden', ''); scrollTo(0, 0); }); await wait(120);
        await p.screenshot({ path: path.join(OUT, `${who}-${name}.png`) });
        if (FULL && sel[0] === '#' && !/welcome|done/.test(sel)) await p.screenshot({ path: path.join(OUT, `${who}-${name}-full.png`), fullPage: true });
        const m = await p.evaluate(count, sel); all.screens[`${who}/${name}`] = m;
        console.log(`${`${who}/${name}`.padEnd(20)} first: ${JSON.stringify(m.first)}  full: ${JSON.stringify(m.full)}  screens: ${m.height}`);
      } catch (e) { console.log(`MISSED ${who}/${name}: ${String(e.message).split('\n')[0]}`); }
    };
    const tab = t => async () => { await p.evaluate(() => document.querySelectorAll('.sheet-wrap:not([hidden])').forEach(x => x.hidden = true)); await p.click(t === 'progress' ? '#meBtn' : `.tabs [data-tab=${t}]`); };
    await p.goto('https://shred.local/', { timeout: 45000, waitUntil: 'domcontentloaded' }); await p.waitForSelector('#welcome', { state: 'visible' }); await wait(500);
    if (who === 'new' && !arg('deep', '')) {
      await see('signup-1', '#welcome');
      await p.click('#obMake'); await see('signup-2-about', '#welcome');
      await p.click('#aboutYou [data-about=gender][data-val=man]'); await p.fill('#aboutYears', '30'); await p.click('#aboutNext'); await see('signup-3-goal', '#welcome');
      await p.click('#obAreas [data-main=lose]'); await see('signup-4-adds', '#welcome');
      await p.click('#obAddsBox [data-faddgo]'); await see('signup-5-week', '#welcome');
      await p.click('#obDaysN [data-daysn="4"]'); await p.click('#obTrainNext'); await wait(300);
      await passHealth(p, 'none'); await see('signup-6-plan', '#welcome'); await p.click('#obDone');
    } else {
      const S = await eightWeeks(); S.plan.days = [...new Set([...S.plan.days, new Date(WHEN).getDay()])];
      await p.evaluate(s => { localStorage.setItem('shred_qk_v1', s); }, JSON.stringify(S)); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred && document.querySelector('#today').childElementCount, null, { timeout: 45000 });
    }
    await wait(1200);
    // The screens one tap deeper (27 Dec 2026): --deep=rehab,sleep. Opened by the app's own tab(), as a link would.
    const deep = arg('deep', '').split(',').filter(Boolean);
    if (deep.length) { for (const id of deep) await see(id, `#${id}`, async () => { await p.evaluate(id => { document.querySelectorAll('.sheet-wrap:not([hidden])').forEach(x => { x.hidden = true; }); window.__shred.tab(id); }, id); await wait(500); }); await c.close(); continue; }
    await see('home', '#today', tab('today'));
    await see('train', '#train', tab('train'));
    await see('food', '#food', tab('food'));
    await see('longevity', '#longevity', tab('longevity'));
    await see('mind', '#brain', tab('brain'));
    await see('me', '#progress', tab('progress'));
    if (!ONLY.length || ONLY.includes('workout') || ONLY.includes('done') || ONLY.includes('overview')) {
      try {
        await p.evaluate(() => { const S = window.__shred.S; S.plan.days = [...new Set([...(S.plan.days || []), new Date().getDay()])]; }); await tab('today')();
        await tab('train')(); await wait(500); await p.click('#nextBtn'); await see('overview', '.sheet-wrap:not([hidden]) .sheet');
        await p.click('#planStart'); await wait(900);
        for (let i = 0; i < 4 && !(await p.isVisible('#workout')); i++) { const x = await p.$('.sheet-wrap:not([hidden]) .cta:visible'); if (x) await x.click(); await wait(600); }
        await see('workout', '#workout');
        await p.evaluate(() => document.querySelectorAll('#wlList [data-wltick], #wlList .wl-tick').forEach((x, i) => i < 9 && x.click())); await wait(600); await p.click('#wlFinish'); await wait(900);
        for (let i = 0; i < 4 && !(await p.isVisible('#done')); i++) { const x = await p.$('.sheet-wrap:not([hidden]) .cta:visible'); if (x) await x.click(); await wait(600); }
        await see('done', '#done');
      } catch (e) { console.log(`MISSED ${who} workout: ${String(e.message).split('\n')[0]}`); await p.screenshot({ path: path.join(OUT, `${who}-stuck.png`) }); }
    }
    await c.close();
  }
  if (errs.length) console.log('PAGE ERRORS', errs);
  fs.writeFileSync(path.join(OUT, `counts-${WHO.join('-')}.json`), JSON.stringify(all, null, 1)); console.log('DONE'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
