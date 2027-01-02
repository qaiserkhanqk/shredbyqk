// Browser test of the Cycle screen's Today block (js/cycle/todayblock.js; QK, 2026-12-12). Synthetic data only.
// Run: node tests/cycle-ui-today.cjs
const { launch, openCycle } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

(async () => {
  const b = await launch(), errs = [];
  const serve = r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  };
  async function page() {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.addInitScript(f => localStorage.setItem('shred_flags_v2', JSON.stringify(f)), { cycleTracking: true });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await openCycle(p); await p.waitForTimeout(600);
    await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForTimeout(500);
    return { c, p };
  }
  // Period starts on the given days, each closed after 5 days when that fits before today.
  const seed = (p, starts) => p.evaluate(async d => {
    const S = await import('/js/cycle/store.js'), M = await import('/js/cycle/model.js'), D = await import('/js/cycle/dates.js');
    const repo = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: localStorage.getItem('shred_cycle_uid') });
    await repo.update(s => { for (const st of d.starts) { const per = M.logPeriodStart(s, st, { today: d.today }); const end = D.addDays(st, 4); if (end <= d.today) M.logPeriodEnd(s, per.id, end, { today: d.today }); } });
  }, { starts, today: day(0) });
  const periods = p => p.evaluate(async () => {
    const S = await import('/js/cycle/store.js');
    const r = await S.openCycleRepo({ storage: S.indexedDbStorage(), keys: S.indexedDbKeys(), userId: localStorage.getItem('shred_cycle_uid') });
    return r.read().periods.map(x => ({ start: x.start, end: x.end || null }));
  });
  const reopen = async p => { await p.reload(); await openCycle(p); await p.waitForTimeout(900); };
  const block = p => p.evaluate(() => {
    const q = s => document.querySelector(s), t = q('#cyToday');
    if (!t) return null;
    const cards = [...document.querySelectorAll('#cycleRoot > *')].filter(e => e.getBoundingClientRect().height > 0);
    return { line: q('#cyTodayLine').textContent, btn: q('#cyTodayBtn')?.textContent || null, other: t.querySelector('[data-act=tickOpen]')?.textContent || null,
      text: t.textContent.replace(/\s+/g, ' '), index: cards.indexOf(t), before: cards.slice(0, cards.indexOf(t)).map(e => e.id || e.className).join(), top: Math.round(t.getBoundingClientRect().top), h: innerHeight };
  });
  try {
    { // A brand-new log: nothing to estimate from, and one button.
      const { c, p } = await page();
      const t = await block(p);
      // 1 Jan 2027, deliberate (QK: scores first): her three numbers come between them in this long layout. Nothing else may.
      check('new user: only the not-contraception line and her numbers stand above the Today block', t && t.before === 'cy-banner,cyNumbers' && t.top < t.h / 2, JSON.stringify(t));
      check('new user: it says there is no estimate yet, with one button', /No estimate yet/.test(t.line) && t.btn === 'My period started today' && t.other === 'Pick days', JSON.stringify(t));
      await p.click('#cyTodayBtn'); await p.waitForTimeout(700);
      const ps = await periods(p);
      check('one tap saves a start for today only', ps.length === 1 && ps[0].start === day(0) && !ps[0].end, JSON.stringify(ps));
      const t2 = await block(p);
      check('after the tap: "Day 1", and no second button on the same day', /^Day 1\. Period start saved for today\./.test(t2.line) && !t2.btn, JSON.stringify(t2));
      await c.close();
    }
    { // Regular cycles, mid-cycle: the range, the button, the caveat.
      const { c, p } = await page();
      await seed(p, [day(-98), day(-70), day(-42), day(-14)]); await reopen(p);
      const t = await block(p);
      check('mid-cycle: day and expected range in one line', /^Day 15\. Next period expected \d+ \w+( to \d+ \w+)?\.$/.test(t.line), t && t.line);
      // 23 Dec 2026: deliberate wording change. "It can be early or late." became "It can come earlier or later." (no "late" about a period).
      check('mid-cycle: one start button and the short caveat', t.btn === 'My period started today' && /An estimate from your own dates\. It can come earlier or later\./.test(await p.textContent('#cyNextBox')), JSON.stringify(t));
      check('wording: periods only', !/fertil|ovulat|safe day|conceiv|contracept/i.test(t.text), t.text);
      // 29 Dec 2026, deliberate: "another day" is now ticked on the calendar; the typed date stays in the day log.
      await p.click('#cyLogChoice [data-act=tickOpen]'); await p.waitForTimeout(700);
      check('"Pick days" brings the calendar into view, ready to tick', await p.evaluate(() => { const r = document.querySelector('#cyCalendar[data-ticking] .cy-tick').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
      await c.close();
    }
    { // A period in progress: the button is the end, and it saves today.
      const { c, p } = await page();
      await seed(p, [day(-58), day(-30), day(-2)]); await reopen(p);
      const t = await block(p);
      check('period open: "Day 3 of your period" and an end button', /^Day 3 of your period\.$/.test(t.line) && (t.btn === 'My period ended today' || t.btn === null), JSON.stringify(t));
      if (t.btn) {
        await p.click('#cyTodayBtn'); await p.waitForTimeout(700);
        const ps = await periods(p), last = ps.sort((a, z) => (a.start < z.start ? -1 : 1)).at(-1);
        check('end button closes the open period today', last.end === day(0), JSON.stringify(last));
        const t2 = await block(p);
        check('then the block offers the next start again', t2.btn === 'My period started today', JSON.stringify(t2));
      } else check('period open while a question is showing: the question answers it (no second button)', await p.isVisible('.cy-ask'));
      await c.close();
    }
    check('no page errors', !errs.length, errs.join(' | '));
  } finally { await b.close(); }
  console.log(fails ? `${fails} FAILED` : 'cycle-ui-today: all pass'); process.exit(fails ? 1 : 0);
})();
