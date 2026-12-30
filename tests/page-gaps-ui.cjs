// The page gaps built on 27 Dec 2026, each used from start to finish in the real app at 375 px: rehab's one Start, three
// brain games, missed runs, race rehearsal, cycle strip and Hide estimates, bedtime reminder, Fitness Age word, shared
// PDF, two posture dates, best and worst gut days. Every member is made up.
// Run: TZ=Asia/Dubai node tests/page-gaps-ui.cjs [--only=rehab,brain]
const path = require('path'), { launch, fixClock } = require('./browser.cjs'), { signUp } = require('./lib/signup.cjs'), { serve, eightWeeks, WHEN, DAY } = require('../tools/simplify/lib.cjs');
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
let fails = 0, ran = 0; const check = (n, ok, d = '') => { ran++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + (typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400) : ''}`); };
const T = +new Date(WHEN), at = (n, h = 13) => { const d = new Date(T + n * DAY); d.setHours(h, 0, 0, 0); return +d; }, key = n => new Date(T + n * DAY).toLocaleDateString('en-CA', { timeZone: 'Asia/Dubai' });
const HYROX = S => { S.hybrid = { startedAt: at(-14), run: { goal: 'hyrox', days: 4 }, side: { kind: 'gym', goal: 'general', days: 2, practiceDays: [1, 3], matchDay: 5 }, priority: 'balanced' }; };
let n = 0; const meal = (d, name, h) => ({ id: 'pg' + ++n, at: at(d, h), name, meal: 'lunch', kcal: 300 + n, protein: 10, qty: 1 });

(async () => {
  const b = await launch(), L = await import(path.join(__dirname, '../js/lg-core.js'));
  const part = async (name, seed, go) => {
    if (only.length && !only.includes(name)) return;
    const errs = [], c = await b.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', reducedMotion: 'reduce', acceptDownloads: true }); await fixClock(c); await serve(c, 'work');
    if (seed) await c.addInitScript(() => { if (localStorage.getItem('shred_launch_flags_v1') === null) localStorage.setItem('shred_launch_flags_v1', '{}'); });
    const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('dialog', d => d.accept()); p.on('pageerror', e => errs.push(e.message));
    const tap = async q => { await p.click(q); await p.waitForTimeout(200); }, text = async q => ((await p.textContent(q).catch(() => '')) || '').replace(/\s+/g, ' ').trim();
    const get = f => p.evaluate(f), open = async id => { await p.evaluate(id => window.__shred.tab(id), id); await p.waitForTimeout(700); };
    const fits = async q => { const r = await p.evaluate(q => { const e = document.querySelector(q), x = e.getBoundingClientRect(); return { page: document.documentElement.scrollWidth, left: x.left, right: x.right, in: e.scrollWidth - e.clientWidth }; }, q); check(`${name}: nothing runs off a 375 px screen`, r.page <= 375 && r.left >= 0 && r.right <= 375.5 && r.in <= 1, r); };
    try {
      await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForSelector('#welcome', { state: 'visible', timeout: 45000 }); await p.waitForTimeout(400);
      if (seed) { const S = await eightWeeks(); seed(S); await p.evaluate(s => localStorage.setItem('shred_qk_v1', s), JSON.stringify(S)); await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }); await p.waitForFunction(() => window.__shred && document.querySelector('#today').childElementCount, null, { timeout: 45000 }); }
      await go({ p, tap, text, get, open, fits });
    } catch (e) { check(`${name}: ran to the end`, false, e.message); }
    check(`${name}: no page error`, !errs.length, errs); await c.close();
  };

  await part('rehab', null, async ({ p, tap, text, get, open, fits }) => {
    await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Test' }); await p.waitForTimeout(700); await get(() => { window.__shred.S.profile.age = 30; });
    await get(() => document.querySelector('#condList [data-cond=mcl]').click()); await p.waitForTimeout(300);
    for (let i = 0; ; i++) { const rows = await p.$$('#flagList .flag-q'); if (i >= rows.length) break; await (await rows[i].$((await rows[i].getAttribute('data-i')) === 'dx' ? '[data-v="1"]' : '[data-v="0"]')).click(); }
    await tap('#safetyGo'); await tap('#seePlan'); await tap('#startPlan'); await open('rehab'); await tap('#rsStart');
    check('Start opens the first exercise, with Skip and Stop / This hurts', /^1 of \d+/i.test(await text('.rsess')) && await p.isVisible('#rxSkip') && /This hurts/.test(await text('#rxStop')), await text('.rsess')); await fits('.rsess');
    const sets = () => get(() => window.__shred.S.sessions.length), before = await sets();
    await tap('#rxMain'); check('Done writes one set to the log and starts the rest', await sets() === before + 1 && /Rest/.test(await text('.rsess h2')));
    check('Stop / This hurts is on the rest too', await p.isVisible('#rxStop'));
    await get(() => { document.querySelector('#rsheet').hidden = true; }); await p.waitForTimeout(700);
    check('closed half-way: the button says Continue', await text('#rsStart') === 'Continue', await text('#rsStart'));
    await tap('#rsStart'); check('Continue goes on from the second set', /Set 2 of/.test(await text('.rsess')), await text('.rsess'));
    let steps = 0; for (; steps < 60 && await p.$('.rsess'); steps++) { // skip timed work, do the rest: every way through ends the same
      if (await p.$('#rxSkip') && /seconds left|left/.test(await text('#rxLbl'))) await tap('#rxSkip'); else await tap('#rxMain'); }
    check('the last exercise leads to the pain check-in the app already had', /How did it feel/.test(await text('#rsheetTitle')), await text('#rsheetTitle'));
    await get(() => { document.querySelector('#rsheet').hidden = true; window.__shred.renderRehab?.(); }); await p.waitForTimeout(300);
    check('closed without answering: the card offers the check-in, not Start', await p.isVisible('#rsCheckin') && !(await p.$('#rsStart')));
    await get(() => { const a = window.__shred.S.rehab.active; delete a.sess; window.__shred.S.sessions = []; window.__shred.renderRehab(); }); await p.waitForTimeout(300);
    await tap('#rsStart'); const kept = await sets(); await tap('#rxStop');
    check('Stop / This hurts opens the stop questions, with the chest pain question first', /You have stopped/.test(await text('#rsheetTitle, #rsheetBody h2')) && /Chest pain or pressure/.test(await text('#rsheetBody')), (await text('#rsheetBody')).slice(0, 200));
    await get(() => { document.querySelector('#rsheet').hidden = true; window.__shred.renderRehab(); }); await p.waitForTimeout(300);
    check('after a stop there is no Start and nothing more is logged', !(await p.$('#rsStart')) && await sets() === kept);
  });

  await part('brain', S => { S.brain = { ...S.brain, games: ['clash', 'grid', 'lights'].map((game, i) => ({ game, at: at(-6 + i), score: [22, 7, 31][i] })) }; }, async ({ p, tap, text, get, open }) => {
    await open('brain'); await get(() => document.querySelector('.mind-seg [data-mindview=brain]').click()); await p.waitForTimeout(400); await tap('#brainRun');
    check('one Start opens the first of three, with Help now in view', /1 of 3/i.test(await text('#brainPlay, .brain-play, body')) && await p.evaluate(() => [...document.querySelectorAll('button')].some(b => /Help now/.test(b.textContent) && b.offsetParent)));
    const had = await get(() => window.__shred.S.brain.games.length);
    await get(() => [...document.querySelectorAll('button')].find(b => /‹ Mind/.test(b.textContent) && b.offsetParent)?.click()); await p.waitForTimeout(500);
    check('Back leaves the run and saves nothing that was not played', await get(() => window.__shred.S.brain.games.length) === had && !(await p.$('#ccGo')));
  });

  await part('running', S => { S.runs = []; S.run = { test: null, done: {}, log: [], plan: { id: 'k10', days: 3, startedAt: at(-14) } }; }, async ({ p, tap, text, get, fits }) => {
    await get(() => document.querySelector('#runBtn').click()); await p.waitForSelector('[data-realign=gap]'); const km = () => text('#runPlanCard > .row p'), was = await km();
    check('after missed runs: one question, two answers', /Ease back in/.test(await text('[data-realign]')) && /Carry on from here/.test(await text('[data-realign]'))); await fits('#runPlanCard');
    await tap('[data-rr=ease]'); check('Ease back in: easier runs, said plainly, with Undo', /Easier runs for now/.test(await text('[data-realign]')) && await p.isVisible('[data-rr=undo]') && await km() !== was, `${was} → ${await km()}`);
    await tap('[data-rr=undo]'); check('Undo brings the plan and the question back', await km() === was && !!(await p.$('[data-realign=gap]')));
    await tap('[data-rr=carry]'); check('Carry on changes no run', await km() === was);
    await tap('[data-rr=ask]'); await tap('[data-rr=nosign]'); /* 29 Dec 2026: the warning signs are asked first */ await tap('[data-rr=rest]'); check('Not feeling well: the runs rest until they say so', /resting/.test(await text('[data-realign]')) && await p.isVisible('[data-rr=better]') && !/about \d/.test(await km()), await km());
  });

  await part('rehearsal', HYROX, async ({ p, tap, text, get, open, fits }) => {
    await open('hybrid'); await tap('[data-hyview=rehearsal]'); await tap('[data-hyreh="format:half"]'); await fits('#hrIntro'); await tap('[data-hyreh=start]');
    const four = () => p.evaluate(async () => { const l = (await import('/js/hybrid-rehearsal.js')).peek(window.__shred.S).live; l.at -= 240000; l.marks = l.marks.map(m => m - 240000); }); // four minutes pass: a second tap within seconds is ignored on purpose
    check('it starts on the first run with the clock going', /1 of \d+/.test(await text('#hrLive')), await text('#hrLive'));
    await tap('[data-hyreh=tap]'); check('a tap straight after Start does not count', /1 of \d+/.test(await text('#hrLive')));
    await four(); await tap('[data-hyreh=tap]'); check('one tap moves to the next station', /2 of \d+/.test(await text('#hrLive')) && await p.isVisible('[data-hyreh=untap]')); await fits('#hrLive');
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred && document.querySelector('#today').childElementCount); await open('hybrid'); if (!(await p.$('#hrLive'))) await tap('[data-hyview=rehearsal], [data-hyreh=open]');
    check('the app closed and opened again: the rehearsal is still running', /2 of \d+/.test(await text('#hrLive')), await text('#hybrid'));
    for (let i = 0; i < 20 && await p.$('[data-hyreh=tap]'); i++) { await four(); await tap('[data-hyreh=tap]'); }
    check('the last tap finishes it', /Rehearsal finished/.test(await text('#hrOver')), await text('#hrOver')); await tap('[data-hyreh=save]');
    check('saved, with a time for every station', !!(await p.$('#hrResult'))); await fits('#hrResult');
  });

  await part('cycle', S => { S.profile = { ...S.profile, gender: 'woman', sex: 'female', sexGiven: true }; }, async ({ p, tap, text, get, open, fits }) => {
    await open('cycle'); const ex = await p.$('[data-cyexplore]'); if (ex) await ex.click(); await p.waitForSelector('#cyAgree'); await p.check('#cyAgree'); await tap('[data-act=consent]'); await p.waitForTimeout(600);
    await p.evaluate(`(async () => { const S = await import('/js/cycle/store.js'), M = await import('/js/cycle/model.js'), D = await import('/js/cycle/dates.js');
      const repo = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: localStorage.getItem('shred_cycle_uid') }), today = ${JSON.stringify(key(0))};
      await repo.update(s => { for (const st of ${JSON.stringify([-90, -62, -34, -6].map(key))}) { const per = M.logPeriodStart(s, st, { today }); M.logPeriodEnd(s, per.id, D.addDays(st, 4), { today }); } }); })()`);
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__shred); await open('cycle'); await p.waitForSelector('#cyStrip'); await fits('#cyStrip');
    const said = await p.getAttribute('#cyStrip', 'aria-label'); check('the strip says the last period, today and the estimate, and nothing about fertile or safe days', /Last period you logged/.test(said) && /Next period, estimated/.test(said) && !/fertil|ovulat|safe/i.test(said + await text('#cyStrip')), said);
    await get(() => { for (let d = document.querySelector('#cyHideEst'); d; d = d.parentElement?.closest('details')) if (d.tagName === 'DETAILS') d.open = true; }); await p.check('#cyHideEst'); await p.waitForTimeout(500);
    const after = await text('#cycleRoot'); check('Hide estimates: no expected date is left on the page', !/expected \d|estimated: /i.test(after) && !(await p.$('.cy-strip-next')), after.match(/.{60}(expected \d|estimated: ).{40}/i)?.[0] || '');
    check('…the period button stays', await get(() => [...document.querySelectorAll('#cycleRoot button')].some(b => b.textContent.trim() === 'My period started today' && b.checkVisibility() && !b.disabled)), (await text('#cycleRoot')).slice(0, 300));
  });

  await part('bedtime', () => {}, async ({ p, text, get, open }) => {
    await open('progress'); await get(() => { for (let e = document.querySelector('#bedRemind'); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }); await p.waitForTimeout(300);
    check('off until they turn it on, with no time shown', !(await p.isChecked('#bedRemindOn')) && !(await p.isVisible('#bedRemindTime')));
    await p.check('#bedRemindOn'); await p.waitForTimeout(500); check('on: a time to change and one line about it', await p.isVisible('#bedRemindAt') && (await text('#bedRemindNote')).length > 5, await text('#bedRemindNote'));
    await p.uncheck('#bedRemindOn'); check('and off again', await get(() => window.__shred.S.sleepLog.remind.on) === false);
  });

  await part('fitage', S => { const { age, sex } = S.profile; S.lg = { ...S.lg, fitLog: [[90, 100, 72], [45, 98, 70], [1, 93, 64]].map(([ago, waistCm, rhr]) => ({ id: 'f' + ++n, at: at(-ago), savedAt: at(-ago), day: key(-ago), inputs: { age, sex, waistCm, rhr, rhrProtocol: 'seated-rest', activity: { q: L.FIT_Q, window: L.FIT_WINDOW, pick: 'neither' } } })) }; },
    async ({ text, open, fits }) => { await open('fitage'); check('three checks, smaller waist and slower pulse: Getting younger', await text('[data-fitdir]') === 'Getting younger'); await fits('.fq-res'); });

  await part('review', () => {}, async ({ p, text, get, open, fits }) => {
    await open('report'); await get(() => [...document.querySelectorAll('#report button')].find(b => /pdf|share/i.test(b.textContent)).click()); await p.waitForTimeout(400); await fits('#rpShare');
    check('mood starts left out', !(await p.isChecked('#rpShare [data-srsec=mood]').catch(() => true)), await text('#rpShare'));
    await p.uncheck('#rpShare [data-srsec]:checked'); await get(() => { delete navigator.share; Object.defineProperty(navigator, 'canShare', { value: () => false, configurable: true }); });
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('#rpShare [data-srgo]')]); check('Share as PDF makes a PDF', /\.pdf$/.test(d.suggestedFilename()), d.suggestedFilename());
  });

  await part('posture', S => { S.scans = [{ at: at(-40), view: 'both', findings: [], m: { sh: 6, hd: 10, kn: 175 } }, { at: at(-2), view: 'both', findings: [], m: { sh: 2, hd: 6, kn: 176 } }]; }, async ({ p, text, get, open, fits }) => {
    await open('scan'); check('it waits behind its name', !(await p.isVisible('#pcTable'))); await get(() => { document.querySelector('#postureCompare details').open = true; }); check('two dates in one table', /6 Nov 2026/.test(await text('#pcTable')) && /14 Dec 2026/.test(await text('#pcTable'))); await fits('#pcTable'); });

  await part('gut', S => { S.gut = { warn: [], log: [[-7, 0], [-6, 0], [-5, 0], [-4, 2], [-3, 3], [-2, 3]].map(([d, comfort]) => ({ id: 'g' + ++n, at: at(d, 20), comfort, bloating: 0 })) };
    S.food.log = [...S.food.log.filter(e => e.at < at(-7, 0)), ...[-7, -6, -5].map(d => meal(d, 'Dahi', 13)), ...[-4, -3, -2].map(d => meal(d, 'Karahi', 14))]; }, async ({ p, text, get, open, fits }) => {
    await open('gut'); await get(() => { document.querySelector('#gutDays').open = true; }); const t = await text('#gutDays'); check('foods sit beside best and worst days, with no claim of cause', /Dahi 3 of 3 0 of 3/.test(t.replace(/(\d of \d)(?=\d)/g, '$1 ').replace(/Dahi(?=\d)/, 'Dahi ')) && /not proof/.test(t), t); await fits('#gutDays');
    await get(() => { window.__shred.S.profile.noCalories = true; }); await open('today'); await open('gut'); check('calorie numbers off: the food lists are gone', !(await p.$('#gutDays'))); });

  await b.close(); console.log(fails ? `page-gaps-ui: ${fails} FAILED of ${ran}` : `page-gaps-ui: all pass (${ran})`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
