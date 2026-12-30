// Browser test of flow logging, the "worth talking to a doctor" card, the overdue next step and the doctor summary
// (js/cycle/doctorchecks.js; docs/research/cycle-audit-2026-11-29.md). Synthetic data only.
// Run: node tests/cycle-ui-flow.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch, openCycle } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const NAMED = /pcos|polycystic|endometriosis|fibroid|thyroid|cancer|anaemi|menorrhagia|amenorrh/i;

(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  async function page(viewport = { width: 390, height: 844 }) {
    const c = await b.newContext({ serviceWorkers: 'block', viewport }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.addInitScript(f => localStorage.setItem('shred_flags_v2', JSON.stringify(f)), { cycleTracking: true });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await openCycle(p); await p.waitForTimeout(600);
    await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForTimeout(500);
    return { c, p };
  }
  /** Period starts on the given days, each 5 days long when that fits before today. Written through the encrypted repository. */
  const seed = (p, starts) => p.evaluate(async d => {
    const S = await import('/js/cycle/store.js'), M = await import('/js/cycle/model.js'), D = await import('/js/cycle/dates.js');
    const repo = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: localStorage.getItem('shred_cycle_uid') });
    await repo.update(s => { for (const st of d.starts) { const per = M.logPeriodStart(s, st, { today: d.today }); const end = D.addDays(st, 4); if (end <= d.today) M.logPeriodEnd(s, per.id, end, { today: d.today }); } });
  }, { starts, today: day(0) });
  const stored = (p, date) => p.evaluate(async t => { const S = await import('/js/cycle/store.js'); const r = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: localStorage.getItem('shred_cycle_uid') }); return r.read().days[t] || {}; }, date);
  const atRest = p => p.evaluate(() => new Promise(res => { const r = indexedDB.open('shred_cycle_keys'); r.onsuccess = () => { const q = r.result.transaction('records').objectStore('records').getAll(); q.onsuccess = () => res(JSON.stringify(q.result)); }; }));
  const text = async (p, sel) => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ');
  const logFlow = async (p, date, flow, impact) => { await p.fill('#cyDate', date); await p.selectOption('#cyFlow', flow); await p.selectOption('#cyFlowImpact', impact); await p.click('#cyLog > [data-act=saveDay]'); await p.waitForTimeout(500); };
  const reopen = async p => { await p.reload(); await openCycle(p); await p.waitForTimeout(900); };
  const REGULAR = [day(-87), day(-59), day(-31), day(-3)];
  try {
    { // heavy flow that gets in the way of her day, on two cycles
      const { c, p } = await page();
      await seed(p, REGULAR); await reopen(p);
      check('the log has a flow choice: light, medium, heavy, very heavy', (await p.$$eval('#cyFlow option', os => os.map(o => o.textContent).join())) === 'Not logged,Light,Medium,Heavy,Very heavy');
      check('…and asks "Does your bleeding get in the way of your day?" (yes or no)', /Does your bleeding get in the way of your day\?/.test(await text(p, '#cyFlowRow')) && (await p.$$eval('#cyFlowImpact option', os => os.map(o => o.value).join())) === ',yes,no');
      check('regular cycles and nothing logged about flow: no doctor card', (await p.$('#cyDoctor')) === null);
      await logFlow(p, day(-3), 'heavy', 'yes');
      const d1 = await stored(p, day(-3));
      check('saving keeps the flow and the answer for that day', d1.flow === 'heavy' && d1.flowImpact === 'yes', JSON.stringify(d1));
      check('heavy flow in the way on one cycle: still no card', (await p.$('#cyDoctor')) === null);
      await logFlow(p, day(-31), 'very_heavy', 'yes');
      const card = await text(p, '#cyDoctor');
      check('on two cycles: the card appears, worded "This is worth talking to a doctor about"', /This is worth talking to a doctor about/.test(card), card.slice(0, 200));
      check('…with the numbers from her logs', /In 2 cycles in the last 6 months, you logged heavy or very heavy bleeding that got in the way of your day \(2 days in total\)/.test(card), card.slice(0, 400));
      check('…not a diagnosis, no condition named, and marked as awaiting clinician review', /not a diagnosis/.test(card) && !NAMED.test(card) && !/\b(diagnose[sd]?|treat(s|ed|ment)?|cure[sd]?)\b/i.test(card) && /awaiting clinician review/.test(card));
      check('…with the published source one tap away', /NICE NG88/.test(card) && (await p.$$eval('#cyDoctor details a', as => as.every(a => a.href.startsWith('https://') && a.rel.includes('noopener')))));
      check('at rest the record is encrypted: no flow value is readable in storage', await (async () => { const raw = await atRest(p); return raw.length > 50 && !/very_heavy|flowImpact|"heavy"/.test(raw) && /AES-GCM-256/.test(raw); })());
      await p.click('#cyHistory summary'); await p.waitForTimeout(200);
      const hist = await text(p, '#cyHistory');
      check('her history shows the flow she logged', /flow heavy/.test(hist) && /flow very heavy/.test(hist) && /bleeding got in the way: yes/.test(hist), hist.slice(-400));
      await p.click('#cyDoctor [data-act=doctorSummary]'); await p.waitForTimeout(500);
      const sum = await text(p, '#cySummary');
      check('the doctor summary includes flow', /Flow: logged on 2 days: heavy 1, very heavy 1\./.test(sum) && /"Does your bleeding get in the way of your day\?" Yes on 2 days, no on 0 days\./.test(sum), sum.slice(0, 900));
      check('…and the checks, with the same figures', /Points worth raising/.test(sum) && /In 2 cycles in the last 6 months, you logged heavy or very heavy bleeding/.test(sum) && /not a diagnosis/.test(sum));
      await p.click('#cyDoctor [data-act=doctorHide]'); await p.waitForTimeout(500);
      check('"Hide for now" removes the card; the summary still lists it', (await p.$('#cyDoctor')) === null && /In 2 cycles in the last 6 months/.test(await text(p, '#cySummary')));
      await reopen(p);
      check('…and it stays hidden after reopening the app', (await p.$('#cyDoctor')) === null && (await p.$('#cyEstimate')) !== null);
      await c.close();
    }
    { // ordinary logs: no card
      const { c, p } = await page();
      await seed(p, REGULAR); await reopen(p);
      await logFlow(p, day(-3), 'medium', 'no'); await logFlow(p, day(-31), 'heavy', 'no'); await logFlow(p, day(-59), 'light', 'no');
      check('normal logs (regular cycles, flow not in the way): no doctor card', (await p.$('#cyDoctor')) === null);
      const out = await text(p, '#cyOutside');
      check('the "8 in 10" line says who it was measured on, and that hers may differ', /research group of women with fairly regular cycles/.test(out) && /8 in 10/.test(out) && /earlier or later/.test(out), out);
      check('not overdue: no pregnancy-test line', (await p.$('#cyOverdueNext')) === null);
      check('the pain question is not shown while Pain logging is off', (await p.$('#cyPainImpact')) === null);
      await p.click('#cySettings summary'); await p.check('[data-cat=pain]'); await p.waitForTimeout(500);
      check('with Pain on, the log asks "Did pain stop you doing your usual things?"', /Did pain stop you doing your usual things\?/.test(await text(p, '#cyLog')) && (await p.$('#cyPainImpact')) !== null);
      await p.fill('#cyDate', day(-3)); await p.selectOption('[data-sym=pain]', 'severe'); await p.selectOption('#cyPainImpact', 'yes'); await p.click('#cyLog > [data-act=saveDay]'); await p.waitForTimeout(500);
      const d = await stored(p, day(-3));
      check('…and saves her answer with the day', d.pain === 'severe' && d.painImpact === 'yes' && d.flow === 'medium', JSON.stringify(d));
      await p.click('#cySettings [data-act=summary]'); await p.waitForTimeout(500);
      const sum = await text(p, '#cySummary');
      check('the doctor summary lists flow and says no check was met', /Flow: logged on 3 days: light 1, medium 1, heavy 1\./.test(sum) && /None of the checks were met in these logs/.test(sum), sum.slice(0, 900));
      await c.close();
    }
    { // later than her range: a next step; small screen
      const { c, p } = await page({ width: 320, height: 568 });
      await seed(p, [day(-124), day(-96), day(-68), day(-40)]); await reopen(p);
      const next = await text(p, '#cyOverdueNext');
      check('overdue: a home pregnancy test is suggested if pregnancy is possible', /If there's a chance you could be pregnant, a home pregnancy test can tell you/.test(next), next);
      check('…and a doctor at 3 months; the app says it can\'t tell whether she is pregnant', /3 months after your last one/.test(next) && /talk to a doctor/.test(next) && /can't tell whether you are pregnant/.test(next));
      await seed(p, []); // nothing new
      const { c: c2, p: p2 } = await page({ width: 320, height: 568 });
      await seed(p2, [day(-180), day(-152), day(-124), day(-96)]); await reopen(p2);
      const n2 = await text(p2, '#cyOverdueNext'), card = await text(p2, '#cyDoctor');
      check('no period logged for over 90 days: the next step is a doctor', /It has been 96 days since your last logged period/.test(n2) && /worth talking to a doctor about/.test(n2), n2);
      check('…and the calm card shows it with the number of days', /No period has been logged for 96 days/.test(card) && /log it and this goes away/.test(card), card.slice(0, 300));
      const overflow = await p2.evaluate(() => Math.max(0, document.scrollingElement.scrollWidth - window.innerWidth));
      check('iPhone SE size: the cards fit the screen', overflow === 0, `${overflow}px`);
      await c2.close(); await c.close();
    }
  } catch (e) { check('run completed', false, e.stack); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED of ${count}` : `ALL PASS (${count})`); process.exit(fails ? 1 : 0);
})();
