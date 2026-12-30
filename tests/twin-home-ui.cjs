// 25 Dec 2026 (Digital Twin brief, section 06): "Why today?" on Home in a real browser at phone size: an ordinary
// day, a conflict (an urgent finding arrives while the sheet is open) and withdrawal of consent. Synthetic data only.
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-23T09:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  const vis = s => p.isVisible(s).catch(() => false);
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const edit = fn => p.evaluate(`(() => { const k = 'shred_qk_v1', S = JSON.parse(localStorage.getItem(k)); (${fn})(S); localStorage.setItem(k, JSON.stringify(S)); })()`);
  const home = async () => { await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(400); };
  const sheet = () => p.innerText('#rsheetBody').catch(() => '');
  await edit(S => { S.plan = { ...(S.plan || {}), days: [0, 1, 2, 3, 4, 5, 6], minutes: 45, setAt: Date.now() - 14 * 864e5 }; S.care = { ...(S.care || {}), pausedUntil: Date.now() + 864e5 }; const t = Date.now(); S.program = { id: 'massMonster', start: t, blockStart: t, block: 1, log: [], days: 4 }; });
  await p.reload(); await p.waitForTimeout(900); await home();
  // Headings are drawn in capitals by the style sheet, so heading checks ignore case.
  const txt = () => sheet();
  check('Home has the "Why today?" link in the today card', await vis('#tcWhyToday'));
  const d0 = await p.evaluate(() => { const d = globalThis.__qkDecision?.(); return d && { restricted: d.restricted, start: d.permitted.includes('start-workout'), tasks: d.tasks.map(t => [t.dept, t.state]), policy: d.policy, perm: d.permission }; });
  check('ordinary day: one decision, training offered, a gym task in today\'s plan, personalisation off by default', d0 && d0.restricted === false && d0.start === true && d0.tasks.some(t => t[0] === 'training') && d0.perm.on === false, JSON.stringify(d0));
  await p.click('#tcWhyToday'); await p.waitForTimeout(300);
  let s = await txt();
  check('the sheet opens with today\'s plan and the planning choice', /Why today\?/.test(s) && /Today's plan/i.test(s) && /Joined-up planning/i.test(s) && /not a medical assessment/.test(s), s.slice(0, 300));
  check('no score or risk wording', !/\bscore\b|\brisk\b/i.test(s), (s.match(/.{20}(score|risk).{20}/i) || [''])[0]);
  check('the sheet and Home name the same next step', await p.evaluate(() => { const d = globalThis.__qkDecision(); return document.getElementById('twHead').textContent.trim() === (d.primary.label || 'Today') && document.getElementById('tcLine').textContent.trim() === d.primary.label; }));
  const targets = await p.$$eval('#rsheetBody button', bs => bs.filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return [b.textContent.trim(), Math.round(r.width), Math.round(r.height)]; }));
  check('every button in the sheet is at least 44 px tall', targets.length > 0 && targets.every(t => t[2] >= 44), JSON.stringify(targets.filter(t => t[2] < 44)));

  // Consent: choose sleep, save; private departments are not on offer; then turn it off.
  await p.click('#rsheetBody [data-tw="consent-edit"]'); await p.waitForTimeout(200);
  const cats = await p.$$eval('#rsheetBody [data-tw-cat]', xs => xs.map(x => x.dataset.twCat));
  check('cycle, blood results, Longevity, genes and skin are never offered for joined-up planning', cats.includes('sleep') && !cats.some(c => ['cycle', 'bloods', 'longevity', 'genes', 'skin', 'supplements'].includes(c)), cats.join());
  check('before saving, nothing is stored', !(await state()).twin?.plan);
  await p.check('#rsheetBody [data-tw-cat="sleep"]'); await p.click('#rsheetBody [data-tw="consent-save"]'); await p.waitForTimeout(300);
  let st = (await state()).twin?.plan;
  check('the choice is saved per category, with a version', st?.cats?.sleep === true && Object.keys(st.cats).length === 1 && st.rev === 1, JSON.stringify(st));
  const d1 = await p.evaluate(() => { const d = globalThis.__qkDecision(); return { perm: d.permission, sleep: d.departments.sleep || null, rev: d.revision }; });
  check('the decision now carries the permission, and Sleep answers honestly (no night recorded is "no recent information")', d1.perm.on === true && d1.sleep && d1.sleep.withheld === false && /No recent information/.test(d1.sleep.line), JSON.stringify(d1));
  await p.click('#rsheetBody [data-tw="consent-edit"]'); await p.waitForTimeout(150); await p.click('#rsheetBody [data-tw="consent-off"]'); await p.waitForTimeout(300);
  st = (await state()).twin?.plan;
  check('withdrawing turns everything off and raises the version', st?.withdrawnAt > 0 && st.rev === 2 && Object.keys(st.cats).length === 0, JSON.stringify(st));
  const d2 = await p.evaluate(() => { const d = globalThis.__qkDecision(); return { perm: d.permission, sleep: d.departments.sleep || null, start: d.permitted.includes('start-workout'), rev: d.revision }; });
  check('after withdrawal Sleep is no longer used, the basic plan carries on, and the decision has a new revision', d2.perm.on === false && !d2.sleep && d2.start === true && d2.rev > d1.rev, JSON.stringify(d2));
  check('the sheet says it is off and nothing else changed', /Joined-up planning is off/.test(await txt()));

  // 29 Dec 2026 (QK: "Yes, result only"): a private page is offered on its own box, unticked, and sends one word only.
  await p.click('#rsheetBody [data-tw="consent-edit"]'); await p.waitForTimeout(200);
  check('private pages are asked for apart, unticked, and Cycle is not offered to someone who does not use it', await p.evaluate(() => { const l = document.querySelector('#rsheetBody [data-tw-cat="r:longevity"]'); return !!document.getElementById('twResults') && !!l && !l.checked && !document.querySelector('#rsheetBody [data-tw-cat="r:cycle"]'); }));
  if (process.env.SHOT) { await p.evaluate(() => document.getElementById('twResults').scrollIntoView({ block: 'center' })); await p.waitForTimeout(200); await p.screenshot({ path: process.env.SHOT }); }
  await p.check('#rsheetBody [data-tw-cat="r:longevity"]'); await p.click('#rsheetBody [data-tw="consent-save"]'); await p.waitForTimeout(300);
  const dr = await p.evaluate(() => { const d = globalThis.__qkDecision(); return { perm: d.permission, depts: Object.keys(d.departments) }; });
  check('allowed: the page is not named on the closed sheet, and the day\'s decision holds nothing from it', /Private pages send one word only/.test(await txt()) && !/Longevity/.test(await p.evaluate(() => document.querySelector('#twWhy h3:last-of-type + p')?.textContent || '')) && !dr.depts.includes('longevity'), JSON.stringify(dr));
  await p.click('#rsheetBody [data-tw="consent-edit"]'); await p.waitForTimeout(150); await p.click('#rsheetBody [data-tw="consent-off"]'); await p.waitForTimeout(300);
  check('"Use none" takes the private page back too', Object.keys((await state()).twin.plan.cats).length === 0 && !/Private pages send/.test(await txt()));

  // "Not today" on the gym task, then put it back. One tap, one change; the plan itself is untouched.
  const plan0 = JSON.stringify((await state()).plan), prog0 = JSON.stringify((await state()).program);
  await p.click('#rsheetBody [data-tw^="no:"]'); await p.waitForTimeout(250);
  let tk = Object.values((await state()).decision?.tasks || {});
  check('"Not today" sets the item aside and keeps it explainable', tk.some(t => t.state === 'declined') && /Not today/.test(await txt()) && /You set one item aside/.test(await txt()), JSON.stringify(tk));
  check('setting an item aside changes no plan and no programme', JSON.stringify((await state()).plan) === plan0 && JSON.stringify((await state()).program) === prog0);
  await p.click('#rsheetBody [data-tw^="back:"]'); await p.waitForTimeout(250);
  tk = Object.values((await state()).decision?.tasks || {});
  check('"Put it back" restores it', tk.every(t => t.state !== 'declined'), JSON.stringify(tk));

  // "Open" on the gym task goes through the dispatcher and lands on Train, once.
  await p.reload(); await p.waitForTimeout(900); await home(); await p.click('#tcWhyToday'); await p.waitForTimeout(300); // reload: the sheet from the step above is still open
  const openBtn = await p.evaluate(() => { const d = globalThis.__qkDecision(); const t = d.tasks.find(x => x.dept === 'training'); return t ? `#rsheetBody [data-tw="do:${t.id}"]` : null; });
  if (openBtn && await vis(openBtn)) { await p.dblclick(openBtn).catch(() => {}); await p.waitForTimeout(600); }
  check('"Open" on the gym task lands on Train (a double tap is one opening)', !!openBtn && await p.evaluate(() => [...document.querySelectorAll('.screen.on')].map(x => x.id).join()) === 'train', openBtn || 'no gym task button');

  // A conflict: an urgent finding is recorded by a department while the sheet is open. Open must not start anything.
  await edit(S => { const e = ((S.profile ||= {}).exSafety ||= {}); (e.urgent ||= {}).bloods = { at: Date.now(), level: 'urgent' }; });
  await p.reload(); await p.waitForTimeout(900); await home();
  const d3 = await p.evaluate(() => { const d = globalThis.__qkDecision(); return { restricted: d.restricted, reason: d.reason, start: d.permitted.includes('start-workout'), rehab: d.permitted.includes('start-rehab'), steps: d.permitted.includes('step-challenge'), help: d.permitted.includes('help'), log: d.permitted.includes('log-food'), tasks: d.tasks.map(t => [t.dept, t.state]) }; });
  check('an urgent finding closes training, a rehab start and step challenges; help and logging stay', d3.restricted && !d3.start && !d3.rehab && !d3.steps && d3.help && d3.log, JSON.stringify(d3));
  check('the general line names no marker, value or department', !/blood|potassium|glucose|result/i.test(d3.reason), d3.reason);
  check('the gym task is held back, not offered', d3.tasks.some(t => t[0] === 'training' && t[1] === 'blocked'), JSON.stringify(d3.tasks));
  await p.evaluate(() => globalThis.__qkWhyToday()); await p.waitForTimeout(300);
  s = await txt();
  check('the sheet says training is off, offers Help now, and has no Open button for the held task', /Training is off today/.test(s) && await vis('#rsheetBody [data-tw=help]') && !(await vis('#rsheetBody [data-tw^="do:"]')) && /Held back today/i.test(s) && !/How do you feel today/.test(s), s.slice(0, 300));
  check('Home agrees: the today card is restricted', await p.evaluate(() => document.getElementById('today').dataset.restricted === '1'));
  check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await b.close();
  console.log(fails ? `twin-home-ui: ${fails} FAILED` : 'twin-home-ui: all pass'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
