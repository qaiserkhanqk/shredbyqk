// Me → Settings as six sections that open (js/me-sections.js), with real taps (audit 2026-12-22 fix, 23 Dec 2026).
// Checks the shipped first view (sections closed), that every control that was on the page before is still there with
// the same id, that links from elsewhere open the right section, and prints the before/after words and controls.
// "Before" is the same build with the grouping switched off (localStorage qk_meflat = 1), so the two are comparable.
// Run: node tests/me-sections-ui.cjs
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 500)}`}`); if (!ok) fails++; };

(async () => {
  const b = await launch(), errs = [];
  async function open(mode) { // mode: 'shipped' (sections closed), 'flat' (the old layout)
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
    await fixClock(c);
    await c.route('https://shred.local/**', r => {
      let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
      const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
    });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    // The shared fixture opens the sections for other files; this file tests the real first view, so it switches that off.
    await p.addInitScript(m => { localStorage.setItem('qk_meopen', '0'); if (m === 'flat') localStorage.setItem('qk_meflat', '1'); }, mode);
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    await signUp(p, { name: 'Sara' });
    await p.evaluate(() => document.querySelector('.tabbar [data-tab=progress], [data-tab=progress]')?.click()); await p.waitForTimeout(600);
    if (!(await p.evaluate(() => document.querySelector('#progress').classList.contains('on')))) { await p.evaluate(() => document.querySelector('#meBtn, [data-go=progress]')?.click()); await p.waitForTimeout(600); }
    return { c, p };
  }
  // What a person can see without opening anything: words, and controls (buttons, links, inputs, selects, summaries).
  const measure = (p, from) => p.evaluate(sel => {
    const root = document.querySelector('#progress'), start = sel ? document.querySelector(sel) : null;
    const seen = el => { if (!el.getClientRects().length) return false; const st = getComputedStyle(el); if (st.visibility === 'hidden' || st.display === 'none') return false; for (let d = el.parentElement?.closest('details'); d; d = d.parentElement?.closest('details')) if (!d.open && !el.closest('summary')?.parentElement?.isSameNode(d)) return false; return true; };
    const after = el => !start || !!(start.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) || el === start;
    let words = 0; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let t = w.nextNode(); t; t = w.nextNode()) { const el = t.parentElement; if (!el || !after(el) || !seen(el)) continue; words += (t.nodeValue.match(/[A-Za-z0-9'’]+/g) || []).length; }
    const controls = [...root.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, summary')].filter(el => after(el) && seen(el)).length;
    return { words, controls };
  }, from);
  const ids = p => p.evaluate(() => [...document.querySelectorAll('#progress [id]')].filter(el => !el.classList.contains('me-sec')).map(el => el.id).sort());
  try {
    const flat = await open('flat'), flatAll = await measure(flat.p), flatSet = await measure(flat.p, '#settingsHead'), flatIds = await ids(flat.p);
    const flatCtl = await flat.p.evaluate(() => document.querySelectorAll('#progress button, #progress a[href], #progress input, #progress select, #progress textarea, #progress summary').length);
    await flat.c.close();
    const { c, p } = await open('shipped');
    // 27 Dec 2026, deliberate (QK: "way too crowded"): Me has two halves; Settings is one tap. Each half is measured as a member sees it.
    const all = await measure(p), nowIds = await ids(p); await p.click('#toSettings'); await p.waitForTimeout(150); const set = await measure(p, '#settingsHead');
    console.log(`MEASURE Me, first view, whole screen: before ${flatAll.words} words, ${flatAll.controls} controls; after ${all.words} words, ${all.controls} controls`);
    console.log(`MEASURE Me, first view, Settings part: before ${flatSet.words} words, ${flatSet.controls} controls; after ${set.words} words, ${set.controls} controls`);
    check('Settings shows fewer words on first view than before', set.words < flatSet.words, JSON.stringify([flatSet, set]));
    check('Settings shows fewer controls on first view than before', set.controls < flatSet.controls, JSON.stringify([flatSet, set]));
    const rows = await p.evaluate(() => { const out = []; for (let el = document.querySelector('#settingsHead').nextElementSibling; el; el = el.nextElementSibling) if (el.getClientRects().length) out.push(el.id + ':' + (el.querySelector('summary')?.textContent || el.textContent).trim().slice(0, 40)); return out; });
    check('Settings is a short list: seven rows, reminders in one place first', rows.length === 7 && /^remindersCard:Reminders/.test(rows[0]) && /^meSecPlan:Training days/.test(rows[1]) && /^meSecHealth:/.test(rows[2]) && /^meSecYou:/.test(rows[3]) && /^memberCard:Membership/.test(rows[4]) && /^meSecPrefs:/.test(rows[5]) && /^meSecData:/.test(rows[6]), JSON.stringify(rows));
    check('every section starts closed', await p.evaluate(() => [...document.querySelectorAll('#progress details.me-sec')].every(d => !d.open)));
    check('nothing removed: every id that was on Me before is still there', flatIds.every(i => nowIds.includes(i)), flatIds.filter(i => !nowIds.includes(i)).join());
    // 27 Dec 2026, counted one by one: five section rows, three reminder settings gathered here from other pages, three shortcuts beside them.
    check('…and the page holds the same controls, plus five rows, three gathered reminders and three shortcuts', await p.evaluate(() => document.querySelectorAll('#progress button, #progress a[href], #progress input, #progress select, #progress textarea, #progress summary').length) === flatCtl + 11, `${flatCtl} + 11, now ${await p.evaluate(() => document.querySelectorAll('#progress button, #progress a[href], #progress input, #progress select, #progress textarea, #progress summary').length)}`);
    check('no id appears twice', await p.evaluate(() => { const a = [...document.querySelectorAll('#progress [id]')].map(e => e.id); return a.length === new Set(a).size; }));
    check('each row is a 44 px target', await p.evaluate(() => [...document.querySelectorAll('#progress details.me-sec > summary')].every(s => s.getBoundingClientRect().height >= 43.5)));

    /* A tap opens a section; the cards inside work as before. */
    // 28 Dec 2026, deliberate (QK: pages that open and close): an open section is a page, so it is closed before the next one.
    const shut = async () => { for (let i = 0; i < 4; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(80); } };
    await p.click('#meSecPlan > summary'); await p.waitForTimeout(150);
    check('tap "Training days and reminders": the Training days card and the two choices show', await p.isVisible('#planCard > summary') && await p.isVisible('#pLearnAdj') && await p.isVisible('#choiceModeSetting'));
    await p.click('#planCard > summary'); await p.waitForTimeout(150);
    check('…and Training days opens with its day chips and time', await p.isVisible('#planDays') && await p.isVisible('#planAt'));
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    check('the learn switch starts on', await p.isChecked('#pLearnAdj'));
    await p.click('#pLearnAdj'); await p.waitForTimeout(150);
    check('switching it off is saved', await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).prefs?.learnAdjust === false));
    await p.click('#pLearnAdj'); await p.waitForTimeout(150);
    check('…and on again', await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).prefs?.learnAdjust === true));

    /* Links from elsewhere open the right section. */
    await p.evaluate(() => window.scrollTo(0, 0));
    await shut(); await p.click('.me-index [data-meto="#backupCard"]'); await p.waitForTimeout(500);
    check('"Back up" at the top opens Your data and privacy and the backup card', await p.evaluate(() => document.querySelector('#meSecData').open && document.querySelector('#backupCard').open) && await p.isVisible('#backupBtn'));
    await shut(); await p.click('#toSettings'); await p.click('#meSecHealth > summary'); await p.click('#sourcesCard > summary'); await p.waitForTimeout(300); // 27 Dec 2026: the top link went; it is in Settings
    check('"Data sources" opens in Health and devices', await p.evaluate(() => document.querySelector('#meSecHealth').open && document.querySelector('#sourcesCard').open));
    await p.evaluate(() => window.scrollTo(0, 0));
    await shut(); await p.click('#toSettings'); await p.click('#memberCard > summary'); await p.waitForTimeout(300); // 27 Dec 2026: a row in Settings, no second link
    check('"Membership" in Settings opens the Membership card', await p.evaluate(() => document.querySelector('#memberCard').open));
    await p.evaluate(() => { document.querySelector('#meSecYou').open = false; document.querySelector('#profileCard').open = true; }); await p.waitForTimeout(200);
    check('a card opened by the app inside a closed section opens the section', await p.evaluate(() => document.querySelector('#meSecYou').open) && await p.isVisible('#pName'));
    check('Health profile sits in Health and devices and opens', await p.evaluate(() => !!document.querySelector('#meSecHealth #hpCard')));
    await shut(); await p.click('#meSecData > summary'); await p.waitForTimeout(150);
    check('Delete all data is still reachable', await p.evaluate(() => !!document.querySelector('#meSecData #wipeCard')) && (await p.click('#wipeCard > summary'), await p.waitForTimeout(150), await p.evaluate(() => document.querySelector('#wipeCard').open)));
    await c.close();
    check('no page errors', errs.length === 0, errs.join(' | '));
  } catch (e) { check('ran to the end', false, e.stack); }
  await b.close();
  console.log(fails ? `me-sections-ui: ${fails} of ${n} FAILED` : `me-sections-ui: all ${n} pass`);
  process.exit(fails ? 1 : 0);
})();
