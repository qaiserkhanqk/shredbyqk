// 1 Jan 2027, deliberate (QK: short sign-up pages): answers and permission are one page, so there is no Continue; "None" moves on by itself; a man has no Cycle link at sign-up.
// QK female brief (23 Dec 2026), acceptance test 7 and the screen side of tests 1, 5 and the "compact journey":
// the REAL sign-up screens. An adult who chooses Female sees the optional "Cycle & life stage" card before any
// recommendation; everyone else bypasses it and keeps a quiet manual way in. Also Skip, None, unsure, Don't save,
// back, no duplicate prompt, the older single tick, the Home card, a private edit in Me, and the urgent sheet offline.
// Synthetic people only; the clock is pinned to 23 Dec 2026. Run one browser test at a time:
//   node tests/female-signup-ui.cjs            (Asia/Dubai)
//   TZ_NAME=Asia/Karachi node tests/female-signup-ui.cjs
// FEMALE_SHOTS=<folder> also saves the phone-size screens used in docs/founder/2026-12-23-female/README.md.
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp: su, passHealth } = require('./lib/signup.cjs');
const signUp = (p, o) => su(p, { short: true, ...o }); // 1 Jan 2027: the sign-up members get (tests/browser.cjs pins the long one for older tests)
const ROOT = path.resolve(process.env.FEMALE_ROOT || path.join(__dirname, '..')), ZONE = process.env.TZ_NAME || 'Asia/Dubai', SHOTS = process.env.FEMALE_SHOTS || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let pass = 0, fail = 0;
const check = (name, cond, extra) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (extra !== undefined ? ' ' + JSON.stringify(extra) : '')); } };
const STATE = `(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'), p = S.profile || {}; return { card: p.lifeCard || null, from: p.lifeStageFrom || null, flags: p.healthFlags || [], plan: !!(S.program || S.onboarded || (S.plan?.days || []).length || S.targets || p.targets), decisions: (p.stageDecisions || []).length }; })()`;

(async () => {
  const b = await launch(), errs = [];
  async function open(seed) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: ZONE });
    await fixClock(c, ZONE === 'Asia/Karachi' ? '2026-12-23T09:00:00+05:00' : '2026-12-23T09:00:00+04:00');
    await c.route('https://shred.local/**', r => {
      let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
      const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
    });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    await c.addInitScript(() => { try { localStorage.setItem('shred_launch_flags_v1', '{}'); localStorage.setItem('qk_meopen', '0'); } catch {} }); // the switches as shipped
    if (seed) await c.addInitScript(s => { try { if (!localStorage.getItem('shred_qk_v1')) localStorage.setItem('shred_qk_v1', s); } catch {} }, JSON.stringify(seed));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await p.waitForTimeout(900);
    return { c, p };
  }
  const shot = async (p, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
  const vis = (p, sel) => p.isVisible(sel).catch(() => false);
  const tap = async (p, sel) => { await p.click(sel); await p.waitForTimeout(90); };
  const finish = async p => { if (await vis(p, '#obBloodsLater')) await tap(p, '#obBloodsLater'); await p.waitForSelector('#ob3:not([hidden])', { timeout: 6000 }); await tap(p, '#obDone'); await p.waitForTimeout(500); };
  const home = async p => { await p.evaluate(() => document.querySelector('.tabs [data-tab=today]')?.click()); await p.waitForTimeout(400); };
  try {
    /* ---- A. Female, 30: the card comes before the conditions question, the lab checklist and the plan ---- */
    { const { c, p } = await open();
      await signUp(p, { gender: 'woman', age: 30, name: 'Synthetic Amna', route: 'physical', goal: 'lose', stopAt: 'health' });
      await p.waitForSelector('#obHealth:not([hidden]) [data-lcp]', { timeout: 6000 });
      check('A card is shown to an adult who chose Female', (await p.textContent('#obHealth h2')).trim() === 'Cycle & life stage');
      check('A it comes before the bloods step and before the plan', !(await vis(p, '#obBloods')) && !(await vis(p, '#ob3')));
      { const st = await p.evaluate(STATE); if (st.plan || st.card) console.log('note A state at the card: ' + JSON.stringify(st) + ' ' + await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('shred_qk_v1') || '{}').plan || null).slice(0, 200)));
        check('A nothing is recommended or generated yet', st.plan === false && st.card === null); }
      check('A two short groups, and no permission asked before an answer', /Periods/.test(await p.textContent('#obHealth')) && /Right now/.test(await p.textContent('#obHealth')) && !(await p.$('#obHealth [data-lc=use]')));
      check('A eleven chips, none pre-selected', (await p.$$('#obHealth [data-lcp]')).length === 11 && (await p.$$('#obHealth [data-lcp][aria-pressed=true]')).length === 0);
      check('A Skip and the urgent link are on the card', await vis(p, '#obHealth [data-lc=skip]') && await vis(p, '#obHealth [data-lc=urgent]'));
      const small = await p.evaluate(() => [...document.querySelectorAll('#obHealth [data-lcp], #obHealth [data-lc=skip]')].map(e => e.getBoundingClientRect()).filter(r => r.height < 44 || r.right > innerWidth + 1).length);
      check('A every control is at least 44 px tall and inside a 390 px screen', small === 0, small);
      await shot(p, 'after-01-card');
      await tap(p, '#obHealth [data-lcp=pregnant]'); await tap(p, '#obHealth [data-lcp=regular]'); await tap(p, '#obHealth [data-lcp=irregular]');
      check('A period answers replace each other; overlapping answers stay', (await p.$$eval('#obHealth [data-lcp][aria-pressed=true]', e => e.map(x => x.dataset.lcp))).join() === 'irregular,pregnant');
      check('A before saving she sees what it changes and what stays private', await vis(p, '#obHealth [data-lc=use]') && await vis(p, '#obHealth [data-lc=dont]') && /private/i.test(await p.textContent('#obHealth')));
      check('A nothing is written before she chooses', (await p.evaluate(STATE)).card === null && (await p.evaluate(STATE)).from === null);
      await shot(p, 'after-02-consent');
      await tap(p, '#obHealth [data-lc=use]');
      const s1 = await p.evaluate(STATE);
      check('A "Use for my plan": answer saved with a dated permission, and the plan reader has it', s1.card?.state === 'answered' && !!s1.card.consent.plan && s1.from?.health?.pregnant === true && s1.card.pattern === 'irregular');
      check('A one short follow-up at most, and it can be skipped', await vis(p, '#obHealth [data-lc=fuSkip]') && (await p.$$('#obHealth [data-lcfu]')).length >= 2);
      await shot(p, 'after-03-follow-up');
      await tap(p, '#obHealth [data-lc=fuSkip]');
      await p.waitForSelector('#obHealth #hpNext', { timeout: 4000 });
      check('A then the conditions question, with no "Pregnant or breastfeeding" chip', !(await p.$('#obHealth [data-hpc=pregnant]')) && !!(await p.$('#obHealth [data-hpc=diabetes]')));
      check('A no manual link for her there (she has just answered)', !(await p.$('#hpLife')));
      await passHealth(p, 'none');
      check('A the plan comes straight after the health answers; no blood step in the short sign-up', await vis(p, '#ob3') && !(await vis(p, '#obBloods')));
      check('A no progesterone or cycle-timed test on her checklist', !/progesterone|day 21|cycle day/i.test(await p.textContent('#obBloods')));
      await shot(p, 'after-04-bloods-step');
      await finish(p); await home(p);
      const s2 = await p.evaluate(STATE);
      check('A the plan exists only now, and one decision record was written', s2.plan === true && s2.decisions === 1, s2);
      check('A Home shows one action, one easier option and the reason', await vis(p, '#stageToday #stAction') && await vis(p, '#stageToday #stAlt') && /pregnant/.test(await p.textContent('#stReason')));
      check('A Home\'s line agrees with the workout planned below it (her session, with the swaps), straight after sign-up with no reload', /session today/.test(await p.textContent('#stAction')), await p.textContent('#stAction'));
      check('A Home lists exactly what is paused, including her calorie cut', /calorie cut/i.test(await p.textContent('#stageToday')));
      await p.evaluate(() => document.querySelector('#stageToday')?.scrollIntoView({ block: 'start' })); await p.waitForTimeout(200); await shot(p, 'after-05-home-day-one');
      // urgent help with no connection
      await c.setOffline(true);
      const wrong = await p.$('#stageToday [data-stfeel=wrong]');
      if (wrong) { await wrong.click(); await p.waitForTimeout(500); }
      else { await p.evaluate(() => document.querySelector('#stageToday [data-st=urgent]')?.click()); await p.waitForTimeout(500); }
      const ut = (await p.textContent('#lcUrgent').catch(() => '')) || '';
      check('A offline: "Something feels wrong" opens the warning signs at once', await vis(p, '#lcUrgent') && /emergency/i.test(ut), ut.slice(0, 80));
      check('A only 998 (UAE) and 1122 (Pakistan); no other number', /998/.test(ut) && /1122/.test(ut) && !/\b(111|999|911|1166)\b/.test(ut));
      await shot(p, 'after-06-urgent-offline');
      await p.evaluate(() => document.querySelector('#lcUrgent')?.close?.()); await c.setOffline(false); await p.waitForTimeout(200);
      if (wrong) check('A after "something feels wrong" no workout or food prompt sits in the card', (await p.getAttribute('#stageToday', 'data-urgent')) === '1' && !(await p.$('#stageToday [data-st=train]')));
      await c.close(); }

    /* ---- B. Skip: nothing written, no card on Home, plan unchanged, asked once only ---- */
    { const { c, p } = await open();
      await signUp(p, { gender: 'woman', age: 30, name: 'Synthetic Bushra', stopAt: 'health' });
      await p.waitForSelector('#obHealth [data-lc=skip]'); await tap(p, '#obHealth [data-lc=skip]');
      const s = await p.evaluate(STATE);
      check('B Skip writes no answer and no export', s.card?.state === 'skipped' && !s.card.stages && s.from === null);
      // back, then forward: the card is not asked a second time in this sign-up
      await tap(p, '#obBack'); await p.waitForTimeout(200);
      for (const sel of ['#obMindSkip', '#obTrainNext', '#obFlowNext', '#obWeekNext']) if (await vis(p, sel)) await tap(p, sel);
      if (!(await vis(p, '#obHealth'))) console.log('note B after Back: ' + await p.evaluate(() => [...document.querySelectorAll('#welcome [id^=ob]')].filter(e => e.offsetHeight).map(e => e.id).join()));
      await p.waitForSelector('#obHealth:not([hidden])');
      check('B back and forward: no duplicate prompt', !(await p.$('#obHealth [data-lcp]')) && !!(await p.$('#obHealth #hpNext')));
      await passHealth(p, 'none'); await finish(p); await home(p);
      check('B Home shows no life-stage card', !(await vis(p, '#stageToday')));
      await shot(p, 'after-07-skip-home');
      await c.close(); }

    /* ---- C. None of these; D. unsure; E. Don't save ---- */
    { const { c, p } = await open();
      await signUp(p, { gender: 'woman', age: 41, name: 'Synthetic Chanda', stopAt: 'health' });
      await p.waitForSelector('#obHealth [data-lcp=none]'); await tap(p, '#obHealth [data-lcp=pregnant]'); await tap(p, '#obHealth [data-lcp=none]');
      await p.waitForSelector('#obHealth #hpNext');
      const s = await p.evaluate(STATE);
      check('C None: saved as her answer with nothing sensitive and no permission needed', s.card?.state === 'none' && s.from === null && !s.card.stages);
      await c.close(); }
    { const { c, p } = await open();
      await signUp(p, { gender: 'woman', age: 30, name: 'Synthetic Dua', stopAt: 'health' });
      await p.waitForSelector('#obHealth [data-lcp=unsure]'); await tap(p, '#obHealth [data-lcp=unsure]');
      if (await vis(p, '#obHealth [data-lc=use]')) await tap(p, '#obHealth [data-lc=use]');
      if (await vis(p, '#obHealth [data-lc=fuSkip]')) await tap(p, '#obHealth [data-lc=fuSkip]');
      await p.waitForSelector('#obHealth #hpNext');
      const s = await p.evaluate(STATE);
      check('D unsure: kept as "unsure", no stage assumed, no plan hold', s.card?.unsure === true && !(s.from?.health && Object.values(s.from.health).some(v => v === true)));
      await c.close(); }
    { const { c, p } = await open();
      await signUp(p, { gender: 'woman', age: 30, name: 'Synthetic Eman', stopAt: 'health' });
      await p.waitForSelector('#obHealth [data-lcp=pregnant]'); await tap(p, '#obHealth [data-lcp=pregnant]'); await tap(p, '#obHealth [data-lc=dont]');
      await p.waitForSelector('#obHealth #hpNext');
      const s = await p.evaluate(STATE);
      check('E "Don\'t save": no answer, no export, sign-up carries on', s.card?.state === 'declined' && !s.card.stages && s.from === null);
      await passHealth(p, 'none'); await finish(p); await home(p);
      check('E Home shows no life-stage card and nothing about a pregnancy', !(await vis(p, '#stageToday')) && !/pregnan/i.test(await p.textContent('#today, main').catch(() => '')));
      await c.close(); }

    /* ---- F. Male, and "prefer not to say": no card; a quiet manual link; a minor: nothing ---- */
    { const { c, p } = await open();
      await signUp(p, { gender: 'man', age: 30, name: 'Synthetic Faraz', stopAt: 'health' });
      await p.waitForSelector('#obHealth #hpNext');
      check('F Male: the card is bypassed', !(await p.$('#obHealth [data-lcp]')));
      check('F Male: no Cycle link at sign-up', !(await p.$('#hpLife')));
      await shot(p, 'after-08-male-bypass');
      await passHealth(p, 'none'); await finish(p); await home(p);
      check('F Male: no life-stage card on Home', !(await vis(p, '#stageToday')));
      await c.close(); }
    { const { c, p } = await open();
      await signUp(p, { gender: 'other', age: 30, name: 'Synthetic Gul', stopAt: 'health' });
      await p.waitForSelector('#obHealth #hpNext');
      check('G other / prefer not to say: bypassed, manual link kept', !(await p.$('#obHealth [data-lcp]')) && await vis(p, '#hpLife'));
      await tap(p, '#hpLife'); check('G the link opens the same card', !!(await p.$('#obHealth [data-lcp=none]')));
      await c.close(); }
    { const { c, p } = await open();
      await signUp(p, { gender: 'woman', age: 16, name: 'Synthetic Hira', goal: 'muscle', stopAt: 'health' }).catch(e => console.log('note: under-18 sign-up path differs: ' + e.message.split('\n')[0]));
      const onHealth = await vis(p, '#obHealth');
      check('H under 18: no card and no manual link', !(await p.$('#obHealth [data-lcp]')) && !(await p.$('#hpLife')) && onHealth, { onHealth, at: await p.evaluate(() => [...document.querySelectorAll('#welcome [id^=ob]')].filter(e => e.offsetHeight).map(e => e.id).join()) }); // 1 Jan 2027, stricter: she has to have reached the health page
      await c.close(); }

    /* ---- I. The older single tick; a private edit in Me; the next day's plan ---- */
    { const { c, p } = await open();
      await signUp(p, { gender: 'woman', age: 30, name: 'Synthetic Iqra', life: 'skip' }); await home(p);
      // an older record: the single tick, as stored before this change
      await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.healthFlags = [...(S.profile.healthFlags || []), 'pregnant']; S.profile.goal = 'lose'; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
      await p.reload(); await p.waitForTimeout(1300); await home(p);
      const t = (await p.textContent('#stageToday').catch(() => '')) || '';
      check('I older tick: the plan stays careful with neutral words (never "you are pregnant")', await vis(p, '#stageToday') && /pregnant or breastfeeding/.test(t) && !/While you are pregnant/.test(t), t.slice(0, 120));
      await shot(p, 'after-09-legacy-tick-home');
      await p.evaluate(() => window.__shred?.tab ? window.__shred.tab('progress') : document.querySelector('#meBtn')?.click()); await p.waitForTimeout(500);
      await p.evaluate(() => { for (let d = document.querySelector('#hpCard'); d; d = d.parentElement) if (d.tagName === 'DETAILS') d.open = true; document.querySelector('#hpCard')?.scrollIntoView({ block: 'start' }); }); await p.waitForTimeout(300);
      check('I Me: the card block is there, says the earlier answer is unclear, and offers to clear it up', await vis(p, '#lcBlock') && await vis(p, '#lcUnclear') && await vis(p, '#lcBlock [data-lcb=edit]'));
      await shot(p, 'after-10-me-block');
      await tap(p, '#lcBlock [data-lcb=edit]'); await tap(p, '#lcBlock [data-lcp=breastfeeding]'); await tap(p, '#lcBlock [data-lc=continue]');
      if (await vis(p, '#lcBlock [data-lc=use]')) await tap(p, '#lcBlock [data-lc=use]');
      check('I in Me too: at most one follow-up, skippable', (await p.$$('#lcBlock [data-lc=fuSkip]')).length <= 1);
      if (await vis(p, '#lcBlock [data-lc=fuSkip]')) await tap(p, '#lcBlock [data-lc=fuSkip]');
      await p.waitForTimeout(300);
      const s = await p.evaluate(STATE);
      check('I private edit: breastfeeding saved, the older tick is gone', s.card?.stages?.breastfeeding === true && !s.flags.includes('pregnant') && s.from?.health?.breastfeeding === true, s);
      await home(p);
      const t2 = (await p.textContent('#stageToday').catch(() => '')) || '';
      check('I the plan changes at once: the breastfeeding reason, not the unclear one', /breastfeeding or pumping/.test(t2) && !/is ticked/.test(t2), t2.slice(0, 120));
      check('I a second decision record was written', (await p.evaluate(STATE)).decisions >= 2);
      await shot(p, 'after-11-home-after-edit');
      // withdraw
      await p.evaluate(() => window.__shred?.tab ? window.__shred.tab('progress') : document.querySelector('#meBtn')?.click()); await p.waitForTimeout(400);
      await p.evaluate(() => { for (let d = document.querySelector('#hpCard'); d; d = d.parentElement) if (d.tagName === 'DETAILS') d.open = true; }); await p.waitForTimeout(200);
      if (await p.$('#lcBlock [data-lcb=withdraw]')) { await tap(p, '#lcBlock [data-lcb=withdraw]'); await p.waitForTimeout(300);
        const w = await p.evaluate(STATE);
        check('I "Stop using this for my plan": answers deleted on this phone', w.card?.state === 'declined' && !w.card.stages && !w.from?.health, w);
        await home(p); check('I Home card is gone after withdrawal', !(await vis(p, '#stageToday'))); }
      else check('I a withdraw control exists in Me', false);
      await c.close(); }
    { // J. 29 Dec 2026: a workout plan started from the Home card is no longer offered by that card, without a reload.
      const E = await require('../tools/simplify/lib.cjs').eightWeeks(); Object.assign(E.profile, { sex: 'female', sexGiven: true, gender: 'woman', age: 31 });
      const { c, p } = await open(E);
      await p.evaluate(async () => { const LC = await import('/js/lifestage-card.js'), S = window.__shred.S; LC.applyCard(S, { picks: ['trying'], use: true }, Date.now()); (await import('/js/lifestage-card-ui.js')).renderHome(); });
      check('J "Trying": the Home card offers the plans', await vis(p, '#stPlans'));
      if (await p.$('#stPlans')) { await p.evaluate(() => document.querySelector('[data-stplan=see]').click()); await p.waitForTimeout(300); await p.click('#momList [data-prog]'); await p.click('[data-progstart]'); await p.waitForTimeout(500);
        check('J the plan has started, and the card stops offering it at once', await p.evaluate(() => /^mom-ready/.test(window.__shred.S.program?.id || '') && !document.querySelector('#stPlans') && !!document.querySelector('#stAction')), await p.evaluate(() => window.__shred.S.program)); }
      await c.close(); }
  } catch (e) { fail++; console.log('STOPPED: ' + (e.stack || e)); }
  check('no page errors', errs.length === 0, errs.slice(0, 4));
  console.log(`female-signup-ui (${ZONE}): ${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
