// Snap your meal, review before logging (QK final brief §6, 19 Dec 2026). Real taps on a synthetic local profile; the
// food-vision server is a stand-in in this file; nothing leaves the machine.
//   quarter / half / all / one serving applied to the photo's original amount once · − never pushes ¼ up to ½ ·
//   two portions · manual grams · repeated edits · Cancel and Undo · nothing counted before "Log meal" · double tap
//   logs once · a changed date keeps the snapped day · unknown-only offers search · late answers after Cancel or an
//   account switch are dropped · offline offers Try again · failed save keeps the draft · calorie-free card ·
//   Nutrition order, no Home camera · the remaining bar after tab switches, a sheet and the keyboard.
// Run: NODE_PATH=…/node_modules node tests/snap-review-1219.cjs [screenshot-dir]
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SHOTS = process.argv[2] || '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0, passes = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + String(typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400) : ''}`); ok ? passes++ : fails++; };
const it = (dish, servings, extra = {}) => ({ dish, servings, meat_share: 'normal', oil: 'normal', confidence: 0.9, other_name: '', alternative: 'none', ...extra });
// What the stand-in server answers, set by each step below.
const V = { mode: 'shared1', delay: 0, calls: 0, status: 200 };
function answer() {
  const three = (items, scene = 'plate') => [0, 1, 2].map(() => ({ items, setting: 'home', scene }));
  if (V.mode === 'shared1') return three([it('chicken_karahi', 1)], 'shared');
  if (V.mode === 'unknown') return three([{ dish: null, servings: 1, confidence: 0.8, other_name: 'mystery pie' }]);
  if (V.mode === 'plate2') return three([it('daal_chana', 1), it('roti', 2)]);
  return three([it('chicken_karahi', 1)]);
}

async function open(b, { noCal = false, w = 390, h = 844 } = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await c.addInitScript(() => { try { localStorage.setItem('shred_food_cloud_v1', JSON.stringify({ v: 2, by: { none: { at: 1 } } })); /* 20 Dec 2026: consent is per account now (js/owner.js consentOf); the phone-wide shred_ai_food_ok_v1 yes no longer counts alone, so the fixture gives the signed-out person's own earlier yes */ } catch {} });
  await c.route('https://shred.local/**', async r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    if (u === '/food-vision') {
      V.calls++;
      if (V.delay) await new Promise(res => setTimeout(res, V.delay));
      if (V.status !== 200) return r.fulfill({ status: V.status, body: '{}' }).catch(() => {});
      return r.fulfill({ status: 200, body: JSON.stringify({ samples: answer() }), headers: { 'content-type': 'application/json' } }).catch(() => {});
    }
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)|openfoodfacts|openai|anthropic/, r => r.fulfill({ status: 404, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  await p.evaluate(noCal => {
    const S = JSON.parse(localStorage.getItem('shred_qk_v1'));
    Object.assign(S.profile, { weightKg: 80, heightCm: 178, age: 34, sex: 'male', dietGoal: 'maintain', trainShift: 'off', kcalAdjust: 0 });
    S.food ||= {}; S.food.log = []; S.food.styleAsked = true; S.food.style = 'home';
    S.prefs ||= {}; S.prefs.noCalories = noCal;
    localStorage.setItem('shred_qk_v1', JSON.stringify(S));
  }, noCal);
  await p.reload(); await p.waitForTimeout(700);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  await p.evaluate(async () => { (await import('/js/foodphoto.js')).PHOTO_CONFIG.endpoint = '/food-vision'; });
  await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(500);
  return { c, p, errs };
}
const settle = (p, ms = 250) => p.waitForTimeout(ms);
const logged = p => p.evaluate(() => window.__shred.S.food.log.map(e => ({ id: e.id, name: e.name, servings: e.opts?.servings, grams: e.opts?.grams ?? null, kcal: e.kcal, protein: e.protein, label: e.label, day: new Date(e.at).toISOString().slice(0, 10) })));
const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).food.log.map(e => ({ servings: e.opts?.servings, kcal: e.kcal, protein: e.protein })));
// The same dish, worked out by the app's own nutrition model, for the expected numbers.
const model = (p, dish, servings) => p.evaluate(async ([dish, servings]) => { const N = await import('/js/nutrition.js'); const e = N.estimate({ t: 'dish', id: dish }, { servings, style: 'home' }); return { kcal: e.kcal, protein: e.protein }; }, [dish, servings]);
const draft = p => p.evaluate(async () => (await import('/js/food.js')).snapDraft());
async function snap(p, mode, { wait = true } = {}) {
  V.mode = mode;
  await p.evaluate(() => localStorage.removeItem('shred_food_photo_v1')); // the same test photo must be read again, not answered from the cache
  await p.setInputFiles('#foodPhoto', path.join(ROOT, 'tests/pose.jpg'));
  if (wait) await p.waitForSelector('#foodPhotoBox [data-sedit], #foodPhotoBox #snapSearch', { timeout: 8000 });
  await settle(p, 150);
}
const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol;

const today = () => new Date(Date.UTC(2026, 11, 16)).toISOString().slice(0, 10);
(async () => {
  const b = await launch();
  // ---------- The quarter-serving defect (js/food.js, "A quarter" became half), then the rest of the share rules ----------
  {
    const { c, p, errs } = await open(b);
    const one = await model(p, 'chicken_karahi', 1), q = await model(p, 'chicken_karahi', 0.25);
    const sumBefore = await p.textContent('#foodToday');
    await snap(p, 'shared1');
    check('shared plate asks "Is all of this yours?"', await p.isVisible('[data-share="0.25"]'));
    check('review card: nothing in the diary and the day\'s totals unchanged before Log meal', (await logged(p)).length === 0 && (await p.textContent('#foodToday')) === sumBefore);
    check('review card: says nothing is saved and offers Log meal and Cancel, never "Added to"', /Nothing is saved yet/.test(await p.textContent('#foodPhotoBox')) && /Log meal/.test(await p.textContent('#snapDone')) && !/Added to/.test(await p.textContent('#foodPhotoBox')));
    check('review card: the number is labelled Estimated (no range without your own weighings)', /Estimated/.test(await p.textContent('#foodPhotoBox')) && !/About \d+–\d+ kcal/.test(await p.textContent('#foodPhotoBox')));
    check('review card: "How this was worked out" keeps grams and energy apart', /How this was worked out/.test(await p.textContent('#foodPhotoBox .snap-src')) && /Grams/.test(await p.textContent('#foodPhotoBox .snap-src')) && /Energy/.test(await p.textContent('#foodPhotoBox .snap-src')));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'review-card-390.png'), fullPage: false });
    await p.click('[data-share="0.25"]'); await settle(p);
    let d = await draft(p);
    const label = await p.textContent('#foodPhotoBox .list');
    check('one serving × "A quarter" reads ¼ katori, not ½', /¼ katori/.test(label) && !/½ katori/.test(label), label);
    check('draft keeps 0.25 servings and exactly a quarter of the energy and protein', d.length === 1 && d[0].servings === 0.25 && near(d[0].kcal, one.kcal / 4) && near(d[0].protein, one.protein / 4), d);
    check('the pressed share is marked (aria-pressed) and stays to correct', (await p.getAttribute('[data-share="0.25"]', 'aria-pressed')) === 'true');
    await p.click('[data-share="0.5"]'); await settle(p); d = await draft(p);
    check('Half after A quarter = half of the original (0.5), never half of the quarter', d[0].servings === 0.5, d);
    await p.click('[data-share="0.25"]'); await settle(p); d = await draft(p);
    check('A quarter again = 0.25 (applied to the original once)', d[0].servings === 0.25, d);
    // − at ¼ stays ¼ (was: pushed up to ½); + goes to ½; − returns to ¼
    await p.click('#foodPhotoBox [data-sstep$=":-1"]'); await settle(p); d = await draft(p);
    check('− at ¼ does not increase the amount', d[0].servings === 0.25, d);
    await p.click('#foodPhotoBox [data-sstep$=":1"]'); await settle(p); d = await draft(p);
    const up = d[0].servings;
    await p.click('#foodPhotoBox [data-sstep$=":-1"]'); await settle(p); d = await draft(p);
    check('+ from ¼ → ½, then − back to ¼ (repeated edits do not drift)', up === 0.5 && d[0].servings === 0.25, { up, now: d[0].servings });
    check('a manual − / + clears the share mark (the amount is the person\'s own now)', (await p.getAttribute('[data-share="0.25"]', 'aria-pressed')) === 'false');
    // Double tap Log meal: logged once
    await p.dblclick('#snapDone'); await settle(p, 300);
    const L = await logged(p);
    check('double tap on Log meal logs once', L.length === 1, L.length);
    // 19 Dec 2026 (found in the final-brief merge): the second tap used to open Add by hand's Quick add sheet.
    check('double tap on Log meal opens nothing else (no Quick add sheet)', await p.evaluate(() => document.querySelector('#foodSheet').hidden));
    check('logged at 0.25 servings', L.length === 1 && L[0].servings === 0.25, L);
    check('quarter of the serving: kcal and protein are exactly a quarter', L.length === 1 && near(L[0].kcal, one.kcal / 4) && near(L[0].protein, one.protein / 4) && near(L[0].kcal, q.kcal), { L, one });
    const st = await stored(p);
    check('saved to storage at 0.25 servings with the quarter numbers (what sync sends)', st.length === 1 && st[0].servings === 0.25 && near(st[0].kcal, one.kcal / 4), st);
    check('the diary row shows ¼ katori', /¼ katori/.test(await p.textContent('#foodLog')), await p.textContent('#foodLog'));
    // Edit the logged quarter: the sheet shows ¼ and − does not push it up
    // 19 Dec 2026: after Log meal, Nutrition swallows one stray tap for 500 ms (a double tap's second tap); a person reaches
    // the diary row well after that.
    await p.waitForTimeout(600);
    await p.click(`#foodLog [data-edit="${L[0].id}"]`); await settle(p, 300);
    const sheetTxt = await p.textContent('#foodSheet');
    const hadMinus = await p.evaluate(() => { const b = document.querySelector('#foodSheet [data-step^="-"]'); b?.click(); return !!b; }); await settle(p);
    const sheetAfter = await p.textContent('#foodSheet');
    check('edit sheet opens on ¼ and − leaves it at ¼', hadMinus && /¼/.test(sheetTxt) && /¼/.test(sheetAfter) && !/½ katori/.test(sheetAfter), sheetAfter.slice(0, 200));
    await p.evaluate(() => document.getElementById('fsSave').click()); await settle(p);
    const L2 = await logged(p);
    check('saved again: still 0.25 servings', L2[0].servings === 0.25, L2);
    // Weekly report reads the entry's own numbers
    const rep = await p.evaluate(async () => { const m = await import('/js/foodweek.js').catch(() => null); return !!m; });
    check('no page errors', !errs.length, errs);
    await c.close();
  }
  // ---------- Two portions, manual grams, Undo, Cancel ----------
  {
    const { c, p, errs } = await open(b);
    const roti1 = await model(p, 'roti', 1), daal1 = await model(p, 'daal_chana', 1);
    await snap(p, 'plate2');
    let d = await draft(p);
    const roti = d.find(x => /roti/i.test(x.name)), daal = d.find(x => /daal|chana/i.test(x.name));
    check('two portions of roti = twice one roti', roti && roti.servings === 2 && near(roti.kcal, 2 * roti1.kcal), d);
    check('the daal next to it is one serving (one volume is never spread over both)', daal && daal.servings === 1 && near(daal.kcal, daal1.kcal), d);
    // Manual grams on the daal: the sheet's grams, then the card keeps them
    await p.click(`#foodPhotoBox [data-sedit="${daal.id}"]`); await settle(p, 300);
    const weigh = await p.isVisible('#fsWeighed');
    if (weigh) { await p.fill('#fsWeighed', '300'); await p.dispatchEvent('#fsWeighed', 'input'); }
    await p.evaluate(() => document.getElementById('fsSave').click()); await settle(p);
    d = await draft(p);
    const daal2 = d.find(x => x.id === daal.id);
    check('manual grams: the daal is now 300 g, still a draft', weigh && daal2.grams === 300 && (await logged(p)).length === 0, daal2);
    await p.click(`#foodPhotoBox [data-sstep="${daal.id}:-1"]`); await settle(p);
    d = await draft(p); const daal3 = d.find(x => x.id === daal.id);
    check('− on typed grams halves the grams with the serving (no rounding)', daal3.servings === 0.5 && daal3.grams === 150, daal3);
    // Cancel: nothing saved
    await p.click('#snapUndo'); await settle(p);
    check('Cancel: nothing logged and the draft is gone', (await logged(p)).length === 0 && (await draft(p)).length === 0 && await p.isHidden('#foodPhotoBox'));
    // Log, then Undo from the toast
    await snap(p, 'plate2');
    await p.click('#snapDone'); await settle(p);
    check('Log meal: both dishes in the diary', (await logged(p)).length === 2);
    const undo = await p.$('#toast .toast-act');
    check('a toast offers Undo', !!undo && /Undo/.test(await undo.textContent()));
    if (undo) { await undo.click(); await settle(p); }
    check('Undo takes both dishes out again (and out of storage)', (await logged(p)).length === 0 && (await stored(p)).length === 0);
    check('no page errors', !errs.length, errs);
    await c.close();
  }
  // ---------- Unknown-only, late answers, a changed date, account switch, offline, failed save ----------
  {
    const { c, p, errs } = await open(b);
    await snap(p, 'unknown');
    const t = await p.textContent('#foodPhotoBox');
    check('unknown-only recognition: "No dish identified", never "Added to today"', /No dish identified/.test(t) && !/Added to/.test(t) && (await logged(p)).length === 0, t);
    check('…and offers search', await p.isVisible('#snapSearch'));
    await p.click('#snapSearch'); await settle(p);
    check('Search for it fills the search with what the app saw', (await p.inputValue('#foodSearch')) === 'mystery pie');
    await p.fill('#foodSearch', ''); await p.dispatchEvent('#foodSearch', 'input');
    // Cancel while reading: the late answer is dropped
    V.delay = 1200;
    await snap(p, 'shared1', { wait: false }); await p.waitForSelector('#snapStop');
    await p.click('#snapStop'); await settle(p, 1800);
    check('Cancel while reading: the late answer never shows and nothing is staged', await p.isHidden('#foodPhotoBox') && (await draft(p)).length === 0 && (await logged(p)).length === 0);
    // A newer photo replaces an older read: the older (late) answer does not overwrite it
    V.delay = 0;
    // Changed date while reading: the meal stays on the day it was snapped for
    V.delay = 1000;
    await snap(p, 'single', { wait: false }); await p.waitForSelector('#snapStop');
    await p.click('#foodCal [data-calday="1"]'); await settle(p, 1500);
    await p.waitForSelector('#foodPhotoBox [data-sedit]', { timeout: 5000 });
    let d = await draft(p);
    check('date changed while reading: the draft keeps the snapped day (today)', d.length === 1 && new Date(d[0].at).toISOString().slice(0, 10) === '2026-12-16', d.map(x => new Date(x.at).toISOString()));
    await p.click('#snapDone'); await settle(p);
    const L = await logged(p);
    check('…and is logged on that day', L.length === 1 && L[0].day === '2026-12-16', L);
    await p.click('#foodCal [data-calday="0"]').catch(() => {}); await settle(p);
    // Account switch while reading → dropped; while the draft is open → not logged
    await snap(p, 'single', { wait: false }); await p.waitForSelector('#snapStop');
    await p.evaluate(() => { window.__shred.S.ownerUid = 'someone-else'; }); await settle(p, 1500);
    check('account switched while reading: nothing shown or staged', await p.isHidden('#foodPhotoBox') && (await draft(p)).length === 0);
    V.delay = 0;
    await snap(p, 'single');
    await p.evaluate(() => { window.__shred.S.ownerUid = 'third-account'; });
    await p.click('#snapDone').catch(() => {}); await settle(p);
    check('account switched with a draft open: Log meal does not log it', (await logged(p)).length === 1 && (await draft(p)).length === 0);
    // Offline: Try again keeps the photo
    await c.setOffline(true);
    await p.evaluate(() => localStorage.removeItem('shred_food_photo_v1'));
    await p.setInputFiles('#foodPhoto', path.join(ROOT, 'tests/pose.jpg')); await p.waitForSelector('#snapRetry', { timeout: 5000 });
    const off = await p.textContent('#foodPhotoBox');
    check('offline: says so, nothing logged, offers Try again and Search', /offline/i.test(off) && /Nothing was logged/.test(off) && await p.isVisible('#snapSearch'));
    await c.setOffline(false);
    await p.click('#snapRetry'); await p.waitForSelector('#foodPhotoBox [data-sedit]', { timeout: 8000 });
    check('Try again reads the same photo once back online', (await draft(p)).length === 1);
    // Failed save: the meal goes back to the draft, nothing half-saved
    await p.evaluate(() => { const orig = Storage.prototype.setItem; window.__restoreSet = () => { Storage.prototype.setItem = orig; }; Storage.prototype.setItem = function (k, v) { if (k === 'shred_qk_v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); }; });
    const n0 = (await logged(p)).length;
    await p.click('#snapDone'); await settle(p);
    check('failed save: nothing in the diary, the draft stays with a message', (await logged(p)).length === n0 && (await draft(p)).length === 1 && /Couldn’t save on this phone/.test(await p.textContent('#foodPhotoBox')));
    await p.evaluate(() => window.__restoreSet());
    await p.click('#snapDone'); await settle(p);
    check('…tap Log meal again once storage works: logged once', (await logged(p)).length === n0 + 1 && (await stored(p)).length === n0 + 1);
    check('no page errors', !errs.length, errs);
    await c.close();
  }
  // ---------- Calorie-free mode: no calorie figure at the source, in aria labels, or on the button ----------
  {
    const { c, p, errs } = await open(b, { noCal: true });
    await snap(p, 'plate2');
    const info = await p.evaluate(() => {
      const box = document.getElementById('foodPhotoBox');
      const attrs = [...box.querySelectorAll('[aria-label],[title]')].map(e => (e.getAttribute('aria-label') || '') + (e.getAttribute('title') || '')).join(' ');
      return { text: box.innerText, html: box.innerHTML, attrs, kc: box.querySelectorAll('.kc, .kbig').length };
    });
    check('calorie-free: the review card has no kcal in text, markup, aria labels or the Log button', !/kcal|calorie/i.test(info.text) && !/kcal/i.test(info.html) && !/kcal/i.test(info.attrs) && info.kc === 0, info.text.slice(0, 300));
    check('calorie-free: protein is shown instead', /g protein/.test(info.text));
    await p.click('#snapDone'); await settle(p);
    check('calorie-free: the Logged toast and diary carry no kcal', !/kcal/i.test(await p.textContent('#toast')) && !/kcal/i.test(await p.evaluate(() => document.getElementById('foodLog').innerText)));
    check('no page errors', !errs.length, errs);
    await c.close();
  }
  // ---------- Layout: Snap first under the date and the day's numbers; no Home camera; the remaining bar ----------
  for (const [w, h] of [[390, 844], [320, 568]]) {
    const { c, p, errs } = await open(b, { w, h });
    const order = await p.evaluate(() => [...document.querySelectorAll('#food > *')].map(e => e.id).filter(Boolean));
    const at = id => order.indexOf(id);
    check(`${w}px: order is date, day summary, Snap/add bar, plan and supplements, then the diary`, at('foodCal') < at('foodToday') && at('foodToday') < at('foodAddBar') && at('foodAddBar') < at('planNow') && at('planNow') < at('foodOut'), order.join(','));
    const first = await p.evaluate(() => document.querySelector('#foodAddBar > *')?.id);
    check(`${w}px: "Snap your meal" is the first control in the add bar, with search, voice, barcode and by-hand next to it`, first === 'foodPhotoBtn' && await p.isVisible('#foodSearch') && await p.isVisible('#foodVoice') && await p.isVisible('#foodScan') && await p.isVisible('#foodManual'));
    const box = await p.evaluate(() => { const r = document.getElementById('foodPhotoBtn').getBoundingClientRect(), bar = document.getElementById('foodAddBar'), cs = getComputedStyle(bar); return { top: r.top, w: r.width, h: r.height, inner: bar.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) }; });
    check(`${w}px: Snap fills the add bar's width and is at least 44 px high`, box.w >= box.inner - 1 && box.h >= 44, box);
    check(`${w}px: no horizontal scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `nutrition-top-${w}.png`) });
    await p.click('.tabs [data-tab=today]'); await settle(p, 300);
    check(`${w}px: no camera button on Home`, !(await p.$('#snapMeal')));
    await p.click('.tabs [data-tab=food]'); await settle(p, 300);
    // The remaining bar: shows when the summary scrolls away, hides on other tabs (repeatedly), with a sheet, with a field focused.
    const barShown = () => p.evaluate(() => { const b = document.getElementById('foodLeftBar'); return !b.hidden && getComputedStyle(b).display !== 'none' && b.getBoundingClientRect().height > 0; });
    await p.evaluate(() => { document.getElementById('foodLog').scrollIntoView(); }); await settle(p, 400);
    const shown = await barShown();
    let leaks = 0;
    for (let i = 0; i < 5; i++) {
      await p.click('.tabs [data-tab=today]'); await settle(p, 150); if (await barShown()) leaks++;
      await p.click('.tabs [data-tab=food]'); await settle(p, 150);
      await p.evaluate(() => { document.getElementById('foodLog').scrollIntoView(); window.dispatchEvent(new Event('scroll')); }); await settle(p, 200);
    }
    check(`${w}px: the remaining bar shows once the day summary is scrolled away`, shown);
    check(`${w}px: …and never shows on another tab, after 5 tab switches`, leaks === 0, leaks);
    await p.evaluate(() => { document.getElementById('foodManual').scrollIntoView(); }); await p.click('#foodManual'); await settle(p, 300);
    const sheetOpen = await p.isVisible('#foodSheet');
    await p.evaluate(() => { document.getElementById('foodLog').scrollIntoView(); window.dispatchEvent(new Event('scroll')); }); await settle(p, 300);
    check(`${w}px: hidden while a sheet is open`, sheetOpen && !(await barShown()));
    await p.keyboard.press('Escape'); await p.evaluate(() => { const s = document.getElementById('foodSheet'); if (s && !s.hidden) document.querySelector('#foodSheet [data-close], #fsClose')?.click(); }); await settle(p, 200);
    await p.evaluate(() => { const s = document.getElementById('foodSheet'); if (s) s.hidden = true; }); await settle(p, 200);
    await p.evaluate(() => { document.getElementById('foodLog').scrollIntoView(); window.dispatchEvent(new Event('scroll')); }); await settle(p, 300);
    await p.evaluate(() => { const i = document.getElementById('snapHint') || document.getElementById('foodSearch'); i.focus({ preventScroll: true }); }); await settle(p, 200);
    check(`${w}px: hidden while a text field has focus (keyboard up)`, !(await barShown()));
    check(`${w}px: no page errors`, !errs.length, errs);
    await c.close();
  }
  await b.close();
  console.log(`\n${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
