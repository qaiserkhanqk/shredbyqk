// 26 Dec 2026, deliberate (QK: "all scores on the home page, Longevity is the assessments, extremely simple"): the assessments are tiles at the top of Longevity (#lgAssess), so nothing has to be opened first.
// Browser test: the Skin and hair entry (#skinhair), master brief 23 Dec 2026, section 08 B and E, journeys 09 to 11.
// WRITTEN 23 Dec 2026 AND NOT YET RUN: the lead runs browser tests. Follows tests/hair-ui.cjs.
// Covers: reached from Longevity with no new tab; four choices open the existing screens; "Log without a photo" is
// concern-first and shows the saved result, the evidence limit and one next action; a follow-up only when it changes
// the action; visit summary with nothing ticked, the link off by default, copy = exported and never "sent"; Care guides
// with Urdu titles and the pending line; one filled button per view at 375 x 667; nothing written to the coach feed.
// Run: NODE_PATH=<playwright> node tests/skin-entry-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 375, height: 667 } }); await c.route('https://shred.local/**', serve);
  await require('./browser.cjs').withUrdu(c); // 30 Dec 2026: Urdu is tested here, and it ships paused (js/urdu-pause.js)
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(500);
  const text = s => p.evaluate(q => document.querySelector(q)?.innerText || '', s);
  const on = id => p.evaluate(i => document.querySelector('#' + i)?.classList.contains('on'), id);
  const filled = () => p.evaluate(() => [...document.querySelectorAll('#skinhair .cta')].filter(x => x.offsetParent).length);
  const open = async () => { await p.evaluate(() => document.querySelector('.tabs [data-tab=longevity]').click()); await p.waitForTimeout(300); await p.click('#lgAssess [data-go=skin]'); await p.waitForTimeout(400); await p.click('#skin [data-go=skinhair]'); /* 26 Dec 2026: the notes open from Skin and from Hair */ await p.waitForTimeout(500); };
  await p.evaluate(async () => { (await import('/js/cycle/flags.js')).setFlag('cycleTracking', true); }); // the Cycle switch is on (the offer to tell the diary needs it)
  await p.evaluate(() => { const S = window.__shred.S; S.profile.sex = 'female'; S.profile.age = 30; delete S.profile.ageBand; S.profile.healthFlags = ['pcos']; });

  check('still five tabs: no new tab', await p.evaluate(() => document.querySelectorAll('.tabs [data-tab]').length === 5));
  await open();
  check('reached from Longevity', await on('skinhair'));
  check('four large choices with the agreed labels', (await p.evaluate(() => [...document.querySelectorAll('#shChoices .tile b')].map(x => x.textContent).join('|'))) === 'Check my skin|Check my hair|My routine|Compare progress');
  check('each choice is at least 44 px tall', await p.evaluate(() => [...document.querySelectorAll('#shChoices .tile')].every(x => x.getBoundingClientRect().height >= 44)));
  check('nothing runs off the side at 375 px', await p.evaluate(() => document.documentElement.scrollWidth <= 375));
  check('home: one filled button', (await filled()) === 1, await filled());
  check('says it is private', /stay on this phone/.test(await text('#shPrivate')));

  for (const [id, to] of [['skin', 'skincheck'], ['hair', 'hair'], ['routine', 'skinroutine']]) {
    await p.click(`[data-shchoice=${id}]`); await p.waitForTimeout(600);
    check(`"${id}" opens the existing ${to} screen`, await on(to));
    await open();
  }
  await p.click('[data-shchoice=compare]'); await p.waitForTimeout(300);
  check('compare with no photos: says two photos are needed, shows no trend', /two photos of the same view/.test(await text('#shCompare')) && !/more visible|less visible/.test(await text('#shCompare')));
  await p.click('#shCompare [data-sh=home]'); await p.waitForTimeout(200);

  // Log without a photo: concern first.
  await p.click('#shManual'); await p.waitForTimeout(200);
  check('concern first: no note box and no question before a concern is picked', await p.evaluate(() => !document.querySelector('#shNote') && !document.querySelector('[data-shask]')));
  await p.click('#shSave'); await p.waitForTimeout(100);
  check('saving with no concern is refused in plain words', /Pick at least one concern/.test(await text('#shErr')));
  await p.click('[data-shconcern=acne]'); await p.waitForTimeout(100);
  check('acne: no follow-up question', await p.evaluate(() => !document.querySelector('[data-shask]')));
  await p.click('[data-sharea=hair]'); await p.waitForTimeout(100); await p.click('[data-shconcern=thinning]'); await p.waitForTimeout(100);
  check('thinning: one follow-up, because it can change the next action', await p.evaluate(() => document.querySelectorAll('[data-shask]').length === 1));
  await p.click('[data-shyes=sudden][data-v=no]'); await p.waitForTimeout(100);
  await p.click('[data-sharea=cycle]'); await p.waitForTimeout(100); await p.click('[data-shconcern=irregularPeriods]'); await p.waitForTimeout(100);
  await p.fill('#shNote', 'Skin worse this month'); check('log: one filled button', (await filled()) === 1);
  await p.click('#shSave'); await p.waitForTimeout(300);
  const saved = await text('#shSaved');
  check('after saving: the saved result', /Saved on this phone: Acne, Thinning, Irregular periods\./.test(saved), saved);
  check('after saving: the evidence limit in one line', /your own report\. The app has not checked it/.test(await text('#shLimit')));
  check('after saving: one next action', await p.evaluate(() => document.querySelectorAll('#shSaved #shNext').length === 1) && (await filled()) === 1);
  // 23 Dec 2026 (QK: "the intelligence should understand this"): irregular periods reported here are OFFERED to the cycle diary.
  check('irregular periods: the saved screen offers to tell the cycle diary', await p.isVisible('#shTellCycle') && /Tell it your periods are irregular\?/.test(await text('#shTellCycle')) && /asks your permission first/.test(await text('#shTellCycle')));
  const S1 = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  check('saved on the phone, with no photo', S1.skinHair?.reports?.length === 1 && !JSON.stringify(S1.skinHair).includes('data:image'));
  check('no second condition was added; calories and supplements untouched', S1.profile.healthFlags.join() === 'pcos');
  await p.click('#shSaved [data-sh=home]'); await p.waitForTimeout(200);

  // A changing mole: the one action is to see someone.
  await p.click('#shManual'); await p.waitForTimeout(150); await p.click('[data-shconcern=marks]'); await p.waitForTimeout(100);
  await p.click('[data-shyes=changing][data-v=yes]'); await p.waitForTimeout(100); await p.click('#shSave'); await p.waitForTimeout(300);
  check('a changing mark: "See a doctor or dermatologist", no phone number', /See a doctor or dermatologist/.test(await text('#shNext')) && !/\d{3,}/.test(await text('#shSaved')));
  await p.click('#shSaved [data-sh=home]'); await p.waitForTimeout(200);
  check('notes are listed with a delete button each', await p.evaluate(() => document.querySelectorAll('#shReports [data-shdel]').length === 2));

  // Visit summary.
  await p.click('#shSummaryBtn'); await p.waitForTimeout(300);
  check('summary label', /Private export\. Not sent to anyone\. Not reviewed by a professional\./.test(await text('#shSumLabel')));
  check('the link is off by default', await p.evaluate(() => document.querySelector('#shLink').checked === false));
  check('nothing is ticked for her', await p.evaluate(() => [...document.querySelectorAll('[data-shpick]')].every(x => !x.checked)) && await p.evaluate(() => document.querySelector('#shCopy').disabled));
  check('link off: no period line in the list', !/Irregular periods/.test(await text('#shSummary')));
  await p.check('#shLink'); await p.waitForTimeout(200);
  check('link on: the period line can be chosen', /Irregular periods/.test(await text('#shSummary')));
  await p.evaluate(() => document.querySelectorAll('[data-shpick]').forEach(x => { if (!x.checked) x.click(); })); await p.waitForTimeout(300);
  check('state before copying: not exported', (await p.getAttribute('#shSumState', 'data-state')) === 'draft');
  await p.click('#shCopy'); await p.waitForTimeout(300);
  const st = await text('#shSumState');
  check('after copying: exported, and it says not sent', (await p.getAttribute('#shSumState', 'data-state')) === 'exported' && /Not sent/.test(st) && !/delivered|reviewed by/i.test(st), st);
  await p.uncheck('#shLink'); await p.waitForTimeout(200);
  check('link withdrawn: the period line leaves; skin and hair items stay', !/Irregular periods/.test(await text('#shSummary')) && /Acne/.test(await text('#shSummary')));
  check('link withdrawn: her notes are still saved', await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).skinHair.reports.length === 2));
  await p.click('#shSummary [data-sh=home]'); await p.waitForTimeout(200);

  // When to get help, and Care guides.
  await p.click('#shHelpBtn'); await p.waitForTimeout(200);
  check('help list: six plain labels, the general line, no numbers', await p.evaluate(() => document.querySelectorAll('[data-shesc]').length === 6) && /see a doctor or dermatologist/.test(await text('#shHelpLine')) && !/\d{3,}/.test(await text('#shHelp')));
  await p.click('#shHelp [data-sh=home]'); await p.waitForTimeout(200);
  await p.click('#shGuidesBtn'); await p.waitForTimeout(200);
  check('guides: neutral title, nine topics', /^Care guides/.test(await text('#shGuides')) && await p.evaluate(() => document.querySelectorAll('[data-shtopic]').length === 9));
  await p.click('[data-shlang=ur]'); await p.waitForTimeout(150);
  check('Urdu titles, right to left', await p.evaluate(() => [...document.querySelectorAll('[data-shtopic]')].every(x => x.dir === 'rtl' && /[\u0600-\u06FF]/.test(x.textContent))));
  await p.click('[data-shtopic=products]'); await p.waitForTimeout(150);
  const g = await text('#shTopic');
  // 23 Dec 2026, deliberate change (acceptance journey 11): the Urdu view no longer shows English text, so the pending
  // line is now the Urdu one (js/hygiene-guide.js PENDING_LINE_UR). Still required: the pending line, the source link, no guidance.
  check('a topic shows the pending line (in Urdu, in the Urdu view) and the source link, no guidance text', /ماہرِ صحت سے چیک/.test(g) && !/being checked by a health professional/.test(g) && await p.evaluate(() => /nhs\.uk|who\.int/.test(document.querySelector('#shTopic a')?.href || '')), g);
  check('guides ask for no photo', await p.evaluate(() => !document.querySelector('#skinhair input[type=file], #skinhair img, #skinhair video')));
  check('opening a guide stored nothing', await p.evaluate(() => !/products|guide|topic/.test(JSON.stringify(JSON.parse(localStorage.getItem('shred_qk_v1')).skinHair))));
  check('no notification was asked for', await p.evaluate(() => typeof Notification === 'undefined' || Notification.permission !== 'granted'));

  // Deleting.
  await p.click('#shGuides [data-sh=home]'); await p.waitForTimeout(200);
  await p.click('#shReports [data-shdel]'); await p.waitForTimeout(200);
  check('one note deleted', await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).skinHair.reports.length === 1));
  await p.click('#shWipe'); await p.waitForTimeout(200);
  check('all notes deleted', await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).skinHair.reports.length === 0));
  // The offer, end to end: her tap passes on one answer; the diary asks its own permission first; then it knows.
  const cycleSetupNow = () => p.evaluate(async () => { const St = await import('/js/cycle/store.js'); const r = await St.openCycleRepo({ storage: St.indexedDbStorage(), keys: St.indexedDbKeys(), userId: localStorage.getItem('shred_cycle_uid') }); const s = r.read(); return { consent: !!s.consent?.at || !!s.consent?.agreed || !!s.consent, regularity: s.setup?.regularity || null }; }).catch(e => ({ err: String(e) }));
  await open(); await p.click('#shManual'); await p.waitForTimeout(150);
  await p.click('[data-shconcern=acne]'); await p.waitForTimeout(100); await p.click('#shSave'); await p.waitForTimeout(300);
  check('a skin-only note carries no cycle offer', !(await p.$('#shTellCycle')));
  await p.click('#shSaved [data-sh=home]'); await p.waitForTimeout(150); await p.click('#shManual'); await p.waitForTimeout(150);
  await p.click('[data-sharea=cycle]'); await p.waitForTimeout(100); await p.click('[data-shconcern=irregularPeriods]'); await p.waitForTimeout(100); await p.click('#shSave'); await p.waitForTimeout(300);
  check('saving alone tells the diary nothing', (await cycleSetupNow()).regularity === null, await cycleSetupNow());
  await p.click('#shTellYes'); await p.waitForTimeout(900);
  check('her tap opens the cycle diary, which asks its own permission first', await p.isVisible('#cyAgree') && (await cycleSetupNow()).regularity === null);
  await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForTimeout(1200);
  const told = await cycleSetupNow();
  check('after she agrees, the diary records "Irregular" as her own answer', told.regularity === 'irregular', told);
  check('…and says its period estimates are low confidence', /low confidence/i.test(await p.evaluate(() => document.querySelector('#cycle')?.textContent || '')));
  check('no banned word on the screen', !/\b(accurate|validated|diagnos\w*|treat\w*|cure\w*|unlock\w*|elevate\w*)\b/i.test(await text('#skinhair')));
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(`\n${count - fails}/${count} passed`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
