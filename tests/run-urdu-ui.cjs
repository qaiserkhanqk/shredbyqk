// Running in Urdu on the real screen (30 Dec 2026), at 390 and 320 px: every page is in Urdu from right to left, figures and
// paces are drawn in their own order, nothing runs off the side, and English comes back whole. Synthetic person only.
// Run: node tests/run-urdu-ui.cjs   SHOTS=/some/folder saves the pictures (never in the repo).
// 2 Jan 2027: weekends are rest days by default, so this file runs on a fixed Wednesday (tests/browser.cjs fixClock), whatever day it is.
const { launch, finishSignUp, fixClock } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = process.env.SHOTS || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0;
const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + JSON.stringify(d).slice(0, 900) : ''}`); };
const MOCK_GEO = () => { const subs = {}; let n = 0;
  Object.defineProperty(navigator, 'geolocation', { value: { watchPosition(ok) { subs[++n] = ok; return n; }, clearWatch(id) { subs[id] = null; }, getCurrentPosition() {} }, configurable: true });
  window.__geo = { fix(lat, lng, t) { for (const ok of Object.values(subs)) if (ok) ok({ timestamp: t, coords: { latitude: lat, longitude: lng, accuracy: 5, altitude: 10 } }); } }; };
// What a page says and how it is drawn: English left over, figures out of order, anything past the edges.
const LOOK = sel => { const root = document.querySelector(sel); if (!root) return { missing: sel };
  const left = [], order = [], off = [], W = document.documentElement.clientWidth, seen = el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const el = n.parentElement; if (!el || el.closest('script, style, [data-no-ur]')) continue; const v = n.nodeValue, opt = el.closest('option');
    if (!opt && !seen(el)) continue;
    if ((v.replace(/°C|\b(km\/h|m\/s|km|kg|fps|ms|GPS|QK|PMID|doi|s10439)\b/g, '').match(/[A-Za-z]+/g) || []).length) left.push(v.trim().slice(0, 80));
    if (opt) continue;
    const at = i => { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1); return r.getBoundingClientRect(); };
    for (const m of v.matchAll(/\u2066([^\u2069]+)\u2069/g)) { const a = at(m.index + 1), z = at(m.index + m[1].length); if (a.width && z.width && Math.abs(a.top - z.top) < 4 && a.left >= z.left) order.push(m[1]); }
    const r = document.createRange(); r.selectNodeContents(n); for (const q of r.getClientRects()) if (q.width > 1 && (q.left < -1 || q.right > W + 1)) { off.push(v.trim().slice(0, 60)); break; } }
  // Words wider or taller than the button or row they sit in (the words are measured: a button's bigger tap area is not text).
  for (const el of root.querySelectorAll('button, .run-row, .run-blk')) { if (!seen(el)) continue; const r = document.createRange(); r.selectNodeContents(el); const t = [...r.getClientRects()].filter(q => q.width > 1), e = el.getBoundingClientRect(), box = getComputedStyle(el);
    if (box.display !== 'inline' && t.some(q => q.left < e.left - 2 || q.right > e.right + 2) && el.textContent.trim().length > 1) off.push('cut: ' + el.textContent.trim().slice(0, 60)); }
  for (const el of root.querySelectorAll('[aria-label], [placeholder]')) for (const a of ['aria-label', 'placeholder']) { const v = el.getAttribute(a); if (v && /[A-Za-z]{3}/.test(v.replace(/\b(km|GPS)\b/g, ''))) left.push(a + ': ' + v.slice(0, 60)); }
  return { left: [...new Set(left)], order, off: [...new Set(off)], rtl: getComputedStyle(root.firstElementChild || root).direction === 'rtl', words: root.innerText.length }; };
(async () => {
  const b = await launch(), errs = [];
  try { for (const [w, h] of [[390, 844], [320, 640]]) {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h }, deviceScaleFactor: SHOTS ? 2 : 1 });
    await require('./browser.cjs').withUrdu(c); // 30 Dec 2026: Urdu is tested here, and it ships paused (js/urdu-pause.js)
    await c.route('https://shred.local/**', r => { let p = decodeURIComponent(new URL(r.request().url()).pathname); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await fixClock(c, undefined, { dateOnly: true });
    await c.addInitScript(MOCK_GEO);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const get = (f, a) => p.evaluate(f, a), text = s => get(s => document.querySelector(s)?.innerText || '', s), click = async s => { await get(s => document.querySelector(s).click(), s); await p.waitForTimeout(350); };
    const shot = async (n, sel) => { if (!SHOTS) return; await p.waitForTimeout(2600); await get(s => { const e = s && document.querySelector(s); if (!e) { for (let q = document.querySelector('#rsheetBody'); q; q = q.parentElement) q.scrollTop = 0; return; } e.scrollIntoView({ block: 'start' }); for (let q = e.parentElement; q; q = q.parentElement) if (q.scrollTop > 70) { q.scrollTop -= 70; break; } }, sel); await p.waitForTimeout(250); await p.screenshot({ path: path.join(SHOTS, `${w === 320 ? '320-' : ''}${n}.png`) }); };
    const page = async (name, sel = '#runPage') => { await p.waitForTimeout(300); const r = await get(LOOK, sel); check(`${w} ${name}: all in Urdu, right to left`, !r.missing && r.rtl && r.words > 20 && !r.left.length, r); check(`${w} ${name}: figures in order, nothing past the edge`, !r.missing && !r.order.length && !r.off.length, r); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(600);
    const lang = v => get(v => { const s = document.querySelector('#pAppLang'); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, v);
    const open = async () => { await get(() => document.querySelector('#runBtn').click()); await p.waitForSelector('#rsheet:not([hidden]) #runPage', { state: 'attached' }); await p.waitForTimeout(400); };
    const key = await get(async () => { const S = window.__shred.S, R = await import('/js/running.js'), D = 864e5; S.profile.age = 30; S.profile.pain = []; S.readiness = []; S.runs = []; S.gaits = [];
      S.sessions = (S.sessions || []).filter(s => s.kind !== 'run'); S.run = { test: { at: Date.now() - 5 * D, kind: 5000, distM: 5000, secs: 1500, vdot: 38.3 }, done: {}, log: [], plan: null };
      for (let back = 14; back < 21; back++) for (let k = 0; k < 7; k++) { const wd = new Date().getDay(); S.run.plan = { id: 'half', days: 4, startedAt: Date.now() - back * D, weeklyKm: 24, longestKm: 10, weekdays: [0, 2, 4, 5].map(i => (wd + i + k) % 7) };
        const it = R.runningDay(S, Date.now()).find(x => x.kind === 'run'); if (it && /interval|threshold/.test(it.band) && R.moveOptions(S, it.key).some(o => !o.why)) { S.run.log = [{ at: Date.now() - 3 * D, km: 11, key: 'x' }, { at: Date.now() - 6 * D, km: 8, key: 'y' }]; return it.key; } } return null; });
    check(`${w} set up: a hard run today`, !!key); await open(); const english = await text('#rsheetBody'); check(`${w} English first, untouched`, /Start run/.test(english) && !/[آ-ے]/.test(english));
    await lang('ur'); await open();
    await page('Running'); check(`${w} the way back is Urdu too`, /واپس/.test(await text('#rsheetBack')), await text('#rsheetBack')); check(`${w} the title is Urdu`, /دوڑ/.test(await text('#rsheetTitle')), await text('#rsheetTitle')); await shot('16-urdu-running-front'); await shot('17-urdu-todays-run', '#runToday');
    const pace = await text('#runToday'); check(`${w} the pace word on today's card is the one on My paces and the chart key`, /تھریش ہولڈ|انٹرول/.test(pace) && /آسان/.test(await text('.run-key')) && /تھریش ہولڈ/.test(await get(() => { document.querySelector('#runPaces').open = true; return document.querySelector('#runPaces').innerText; })), pace.slice(0, 300));
    await page('My paces'); await shot('20-urdu-my-paces', '#runPaces');
    await click('#runPlanBars [data-runweek="7"]'); await page('a later week'); await shot('18-urdu-week', '.run-nav');
    await click('#runPlanBars [data-runweek="3"]'); await click(`[data-runmove="${key}"]`); await page('Move'); await shot('19-urdu-move', '.run-nav');
    await open(); await click('[data-rr=ask]'); await page('not feeling 100%, warning signs'); await shot('21-urdu-warning-signs', '[data-realign]'); await click('[data-rr=nosign]'); await page('not feeling 100%'); await shot('22-urdu-not-feeling-100', '[data-realign]');
    await click('[data-rr=keep]'); await open(); await click('[data-rr=trip]'); await page('holiday'); await shot('23-urdu-holiday', '[data-realign]');
    await click('[data-rr=trip-keep]');
    // the live run
    await open(); await click('#runGo'); await p.waitForTimeout(500);
    if (await p.$('#hyRecIntro')) { await page('before a run', '#hyRecIntro'); await shot('24-urdu-start-run', '#hyRecIntro'); await click('#hyRecStart'); }
    await p.waitForSelector('#hyRecLive'); await page('waiting for GPS', '#hyRecLive');
    await get(() => { const M = 6371008.8 * Math.PI / 180; let t = Date.now(), d = 0; while (d <= 1500) { window.__geo.fix(25.2 + d / M, 55.27, t); t += 1000; d += 3.3; } }); await p.waitForTimeout(1200);
    await page('on a run', '#hyRecLive'); check(`${w} it still says what it is doing, in Urdu`, /ریکارڈ ہو رہی ہے/.test(await text('#hyLiveState')), await text('#hyLiveState')); await shot('25-urdu-on-a-run', '#hyRecLive');
    await click('#hyRecPause'); check(`${w} Pause and Resume change over in Urdu`, /جاری رکھیں/.test(await text('#hyRecPause')) && /رکی/.test(await text('#hyLiveState')), [await text('#hyRecPause'), await text('#hyLiveState')]);
    await click('#hyRecStop'); await page('after a run', '#hyRecDone'); await shot('26-urdu-run-finished', '#hyRecDone'); await click('#hyRecDiscard');
    // choosing a plan; pregnancy
    await get(() => { const S = window.__shred.S; S.run.plan = null; S.run.pendingPlan = null; }); await open(); await page('choose a plan'); await shot('27-urdu-choose-a-plan', '#runPicker');
    await get(async () => { const S = window.__shred.S, L = await import('/js/lifestage.js'); L.setLifeStage(S.profile, 'health', { pregnant: true }, Date.now() - 30 * 864e5); }); await open(); await page('pregnant'); const pr = await text('#runPage');
    check(`${w} pregnant: the page says easy running only, in Urdu, open on the page`, /آسان دوڑ/.test(pr) && /نہیں/.test(pr), pr.slice(0, 400)); await shot('28-urdu-pregnant', '#runPicker');
    await get(async () => { const S = window.__shred.S, L = await import('/js/lifestage.js'); L.setLifeStage(S.profile, 'health', { pregnant: false }, Date.now()); S.run.plan = { id: 'marathon', level: 'advanced', days: 6, startedAt: Date.now(), weeklyKm: 65, longestKm: 24 }; }); await open(); await page('marathon plan');
    await get(() => { window.__shred.S.run.plan = { id: 'hyrox', days: 4, division: 'women', startedAt: Date.now() - 8 * 864e5, weeklyKm: 24, longestKm: 10 }; }); await open(); await page('run and stations plan');
    // and back to English
    await lang('en'); await get(k => { const S = window.__shred.S; S.run.plan = { id: 'half', days: 4, startedAt: Date.now() - 15 * 864e5, weeklyKm: 24, longestKm: 10 }; }, key); await open();
    const back = await text('#rsheetBody'); check(`${w} English comes back whole`, !/[آ-ے]/.test(back) && !(await p.$('#runPage[dir]')) && /Back/.test(await text('#rsheetBack')) && !/[آ-ے]/.test(await text('#rsheetTitle')), back.match(/.{0,30}[آ-ے]+.{0,30}/)?.[0]);
    await c.close(); }
    check('no page errors', !errs.length, errs);
  } catch (e) { check('the test ran to the end', false, String(e.stack || e)); } finally { await b.close(); }
  console.log(fails ? `${fails} failing` : 'all passed'); process.exit(fails ? 1 : 0);
})();
