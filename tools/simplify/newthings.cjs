// Pictures of the page gaps built on 27 Dec 2026, each in the state that shows it, at 390 by 844. Not a test: it asserts nothing.
// One browser page at a time. Every member is made up.
//   node tools/simplify/newthings.cjs --out=<folder> [--only=rehab,gut]
const path = require('path'), fs = require('fs'), { launch, fixClock } = require('../../tests/browser.cjs'), { signUp } = require('../../tests/lib/signup.cjs'), { serve, eightWeeks, WHEN, DAY } = require('./lib.cjs');
const arg = (k, d) => (process.argv.find(a => a.startsWith(`--${k}=`)) || `--${k}=${d}`).split('=').slice(1).join('='), OUT = path.resolve(arg('out', 'new-out')), only = arg('only', '').split(',').filter(Boolean);
fs.mkdirSync(OUT, { recursive: true });
const T = +new Date(WHEN), at = (n, h = 13) => { const d = new Date(T + n * DAY); d.setHours(h, 0, 0, 0); return +d; }, key = n => new Date(T + n * DAY).toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
let n = 0; const meal = (d, name, h) => ({ id: 'nm' + ++n, at: at(d, h), name, meal: 'lunch', kcal: 300 + n, protein: 10, qty: 1 });
const SEED = {
  gut: S => {
    S.gut = { warn: [], log: [[-7, 0], [-6, 0], [-5, 0], [-4, 2], [-3, 3], [-2, 3]].map(([d, comfort]) => ({ id: 'g' + ++n, at: at(d, 20), comfort, bloating: 0 })) };
    S.food.log = [...S.food.log.filter(e => e.at < at(-7, 0)), ...[-7, -6, -5].map(d => meal(d, 'Dahi', 13)), ...[-4, -3, -2].map(d => meal(d, 'Karahi', 22)), ...[-7, -6, -5, -4, -3, -2].map(d => meal(d, 'Chai', 8))];
    S.food.dayTags = Object.fromEntries([-4, -3, -2].map(d => [key(d), ['stress']]));
  },
  brain: S => { S.brain = { ...S.brain, games: ['clash', 'grid', 'lights'].map((game, i) => ({ game, at: at(-6 + i), score: [22, 7, 31][i] })) }; },
  posture: S => { S.scans = [{ at: at(-40), view: 'both', findings: ['Shoulder tilt'], m: { sh: 6, hd: 10, kn: 175 } }, { at: at(-2), view: 'both', findings: [], m: { sh: 2, hd: 6, kn: 176 } }]; },
  rehearsal: S => { S.hybrid = { startedAt: at(-14), run: { goal: 'hyrox', days: 4 }, side: { kind: 'gym', goal: 'general', days: 2, practiceDays: [1, 3], matchDay: 5 }, priority: 'balanced' }; },
  fitage: (S, L) => { const { age, sex } = S.profile;
    S.lg = { ...S.lg, fitLog: [[90, 100, 72], [45, 98, 70], [1, 93, 64]].map(([ago, waistCm, rhr]) => ({ id: 'f' + ++n, at: at(-ago), savedAt: at(-ago), day: key(-ago), inputs: { age, sex, waistCm, rhr, rhrProtocol: 'seated-rest', activity: { q: L.FIT_Q, window: L.FIT_WINDOW, pick: 'neither' } } })) }; },
  running: S => { S.runs = []; S.run = { test: null, done: {}, log: [], plan: { id: 'k10', days: 3, startedAt: at(-14) } }; },
};

(async () => {
  const b = await launch(), errs = [], L = await import(path.join(__dirname, '../../js/lg-core.js'));
  const run = async (name, go, { fresh = false } = {}) => {
    if (only.length && !only.includes(name)) return;
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', reducedMotion: 'reduce' });
    await fixClock(c); await serve(c, 'work');
    await c.addInitScript(full => { try { if (!full) localStorage.setItem('shred_launch_flags_v1', '{}'); for (const k of ['qk_openfolds', 'qk_unfold', 'qk_meopen']) localStorage.setItem(k, '0'); } catch {} }, fresh); // the rehab member walks the full sign-up
    const p = await c.newPage(); p.setDefaultTimeout(15000); p.on('dialog', d => d.accept()); p.on('pageerror', e => errs.push(`${name}: ${e.message}`));
    const pic = async (t, sel) => {
      if (sel) await p.evaluate(s => document.querySelector(s)?.scrollIntoView({ block: 'center' }), sel);
      await p.waitForTimeout(500); await p.evaluate(() => document.querySelector('#toast')?.setAttribute('hidden', ''));
      const wide = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), file = `${name}${t ? '-' + t : ''}`;
      await p.screenshot({ path: path.join(OUT, `${file}.png`) }); console.log(`${file}${wide ? '  WIDER THAN THE SCREEN' : ''}`);
    };
    const shut = () => p.evaluate(() => document.querySelectorAll('.sheet-wrap:not([hidden])').forEach(x => { x.hidden = true; }));
    const open = async id => { await shut(); await p.evaluate(id => window.__shred.tab(id), id); await p.waitForTimeout(900); };
    const said = async sel => console.log('  says:', await p.evaluate(s => document.querySelector(s)?.innerText.replace(/\s+/g, ' ').slice(0, 200) || 'NOT SHOWN', sel));
    try {
      await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForSelector('#welcome', { state: 'visible', timeout: 45000 }); await p.waitForTimeout(500);
      if (!fresh) {
        const S = await eightWeeks(); SEED[name]?.(S, L);
        await p.evaluate(s => localStorage.setItem('shred_qk_v1', s), JSON.stringify(S)); await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
        await p.waitForFunction(() => window.__shred && document.querySelector('#today').childElementCount, null, { timeout: 45000 });
      }
      await go({ p, pic, open, shut, said });
    } catch (e) { console.log(`STUCK ${name}: ${String(e.message).split('\n').slice(0, 5).join(' ')}`); await p.screenshot({ path: path.join(OUT, `${name}-stuck.png`) }).catch(() => {}); }
    await c.close();
  };

  await run('rehab', async ({ p, pic, open, shut, said }) => {
    const tap = async s => { await p.click(s); await p.waitForTimeout(250); };
    await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(800); await p.evaluate(() => { window.__shred.S.profile.age = 30; });
    await p.evaluate(() => document.querySelector('#condList [data-cond=mcl]').click()); await p.waitForTimeout(400);
    for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; await (await rows[i].$((await rows[i].getAttribute('data-i')) === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click(); }
    await tap('#safetyGo'); await tap('#seePlan'); await tap('#startPlan'); await open('rehab'); await pic('card', '#rsStart');
    await tap('#rsStart'); await said('.rsess'); await pic('step'); await tap('#rxMain'); await pic('going');
    await shut(); await p.waitForTimeout(800); await said('#rsStart'); await pic('continue', '#rsStart');
    await tap('#rsStart'); await tap('#rxStop'); await pic('stop');
  }, { fresh: true });
  await run('brain', async ({ p, pic, open, said }) => { const q = '#brainRun'; await open('brain'); await p.evaluate(() => [...document.querySelectorAll('#brain button')].find(b => b.textContent.trim() === 'Brain Optimisation')?.click()); await p.waitForTimeout(500); await said(q); await pic('start', q); await p.evaluate(s => document.querySelector(s).click(), q); await pic('game'); });
  await run('bedtime', async ({ p, pic, open, said }) => { await open('progress'); await p.evaluate(() => { for (let e = document.querySelector('#bedRemind'); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }); await said('#bedRemind'); await pic('', '#bedRemind'); });
  await run('running', async ({ p, pic, said }) => { await p.evaluate(() => document.querySelector('#runBtn').click()); await p.waitForTimeout(900); await said('[data-realign]'); await pic('', '[data-realign]'); });
  await run('rehearsal', async ({ p, pic, open, said }) => { await open('hybrid'); await p.click('[data-hyview=rehearsal]'); await p.waitForTimeout(400); await said('#hrIntro'); await pic('', '#hrIntro'); });
  await run('fitage', async ({ pic, open, said }) => { await open('fitage'); await said('[data-fitdir]'); await pic('', '[data-fitdir]'); });
  await run('review', async ({ p, pic, open, said }) => { await open('report'); await pic('page'); await p.evaluate(() => [...document.querySelectorAll('#report button')].find(b => /pdf|share/i.test(b.textContent))?.click()); await p.waitForTimeout(400); await said('#rpShare'); await pic('share', '#rpShare'); });
  await run('family', async ({ pic, open, said }) => { await open('family'); await said('#family'); await pic(''); });
  await run('posture', async ({ p, pic, open, said }) => { await open('scan'); await p.evaluate(() => { document.querySelector('#postureCompare details').open = true; }); await said('#postureCompare'); await pic('', '#postureCompare'); });
  await run('gut', async ({ p, pic, open, said }) => { await open('gut'); await p.evaluate(() => { const d = document.querySelector('#gutDays'); if (d) d.open = true; }); await said('#gutDays'); await pic('', '#gutDays'); });
  if (errs.length) console.log('PAGE ERRORS', errs);
  console.log('DONE'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
