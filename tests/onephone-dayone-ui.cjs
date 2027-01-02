// One-phone brief §2 (QK, 22 Dec 2026): a new member with one ordinary phone, who refuses the camera and has no watch
// and no blood report, still gets a useful first day. Nothing missing is shown as a zero, a normal result or a fault.
//   node tests/onephone-dayone-ui.cjs   (needs Playwright; NODE_PATH=…/node_modules)
const path = require('path'), fs = require('fs');
// 2 Jan 2027: weekends are rest days by default, so this file runs on a fixed Wednesday (tests/browser.cjs fixClock), whatever day it is.
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = path.resolve(__dirname, '..'), SHOTS = path.join(ROOT, 'docs/review/one-phone-2026-12-22/screens');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
let fails = 0; const check = (name, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(typeof got === 'string' ? got : JSON.stringify(got ?? '')).slice(0, 500)}`}`); if (!ok) fails++; };
const K = 'shred_qk_v1';
(async () => {
  const b = await launch();
  try {
    // No camera, microphone, notification or location permission is granted, and no health bridge exists in a browser.
    const c = await b.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, serviceWorkers: 'block', timezoneId: process.env.TZ || 'Asia/Karachi', permissions: [] });
    await c.addInitScript(() => { const deny = () => Promise.reject(Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' })); try { Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: deny, enumerateDevices: () => Promise.resolve([]) }, configurable: true }); } catch {} window.__camAsked = 0; });
    await fixClock(c, undefined, { dateOnly: true });
    let offline = false; const outside = [];
    await c.route('**/*', r => { const u = r.request().url();
      if (u.startsWith('https://shred.local/')) { if (offline) return r.abort(); let pth = new URL(u).pathname; if (pth === '/') pth = '/index.html'; const f = path.join(ROOT, pth); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); return r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } }); }
      if (/^(blob|data):/.test(u)) return r.continue();
      if (!/fonts\.(googleapis|gstatic)\.com/.test(u)) outside.push(u); r.fulfill({ status: 200, body: '' }); });
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const wait = ms => p.waitForTimeout(ms), go = id => p.evaluate(i => window.__shred.tab(i), id), read = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), K);
    const text = sel => p.$eval(sel, e => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => '');
    const shown = async id => p.evaluate(i => { const s = document.getElementById(i); return !!s && s.classList.contains('on') && s.textContent.trim().length > 40; }, id);
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    await signUp(p, { goal: 'muscle', name: 'Test Member One' }); await wait(900);
    await p.waitForFunction(k => localStorage.getItem(k), K, { timeout: 20000 });
    fs.mkdirSync(SHOTS, { recursive: true });

    // 22 Dec 2026: Home orders its cards by the hour (js/ux-fold.js, js/homeplan.js). In the evening the check-in card sits
    // under "More for today", a closed fold, so the test opens the fold first, as a member would. Before this the test
    // passed or timed out depending on the time of day it ran. No expectation changed.
    const openCheck = async () => { await p.evaluate(() => { const el = document.querySelector('#morningCheck'), fold = el?.closest('details'); if (fold && !fold.open) fold.open = true; el?.scrollIntoView({ block: 'center' }); }); await wait(150); await p.click('#morningCheck'); await wait(300); };
    /* Home */
    await go('today'); await wait(600);
    check('Home opens on a small phone (375×667) with no error', await shown('today') && !errs.length, errs.join(' | '));
    const home = await text('#today');
    check('Home shows no zero score for things never measured', !/\b0\s*\/\s*100\b|score:?\s*0\b/i.test(home), home.slice(0, 400));
    check('Home does not demand a watch, a blood report or the camera', !/(connect|pair) (a|your) (watch|ring|strap) to (continue|start)|required/i.test(home));
    check('no sideways scrolling on Home', await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 1);
    await p.screenshot({ path: path.join(SHOTS, '13-dayone-home-no-devices.png') });

    /* Check-in by hand: untouched sliders are not answers */
    if (await p.isVisible('#readyChange').catch(() => false)) await p.click('#readyChange');
    await openCheck();
    check('check-in: each slider shows "–" until it is moved', (await p.$$eval('#rdSv, #rdFv, #rdTv, #rdMv', xs => xs.map(x => x.textContent))).join('') === '––––' && (await p.$$('#rsheet input[data-unanswered]')).length === 4);
    await p.screenshot({ path: path.join(SHOTS, '14-dayone-checkin-unanswered.png') });
    await p.click('#rdSave'); await wait(300);
    check('check-in: Save with nothing moved saves nothing', !((await read()).readiness || []).length && await p.isVisible('#rdSave'), (await read()).readiness);
    await p.fill('#rdT', '6'); await wait(100);
    check('check-in: a moved slider shows its number', (await text('#rdTv')) === '6' && (await p.$$('#rsheet input[data-unanswered]')).length === 3);
    await p.click('#rdSave'); await wait(400);
    let S = await read(), r0 = S.readiness[0];
    check('check-in: one answer saved, the other three left unanswered (not 3, not 4)', S.readiness.length === 1 && r0.stress === 6 && r0.sleepQ === undefined && r0.fatigue === undefined && r0.soreness === undefined && r0.partial === true && !r0.detailed, r0);
    const card1 = await text('#readyCard');
    check('Home after a part answer: "Check-in part answered", no score, no NaN, nothing called good', /Check-in part answered/.test(card1) && (await text('#readyScore')) === '' && !/NaN|undefined|all look good|Train as planned/.test(card1), card1.slice(0, 300));
    check('Home after a part answer: the link asks for the rest', /Finish check-in/ /* 27 Dec 2026: shorter words */.test(await text('#morningCheck')), await text('#morningCheck'));
    if (await p.isVisible('#readyChange').catch(() => false)) await p.click('#readyChange');
    await openCheck();
    check('check-in (edit): the saved answer is back, the others still "–"', (await text('#rdTv')) === '6' && (await text('#rdSv')) === '–');
    for (const [id, v] of [['#rdS', '2'], ['#rdF', '3'], ['#rdT', '2'], ['#rdM', '2']]) await p.fill(id, v);
    await p.fill('#rdH', '7.5'); await p.click('#rdSave'); await wait(400);
    S = await read(); r0 = S.readiness[S.readiness.length - 1];
    check('check-in: all four answered → one full check-in for today (the edit replaced the part answer)', S.readiness.length === 1 && r0.detailed === true && r0.sleepQ === 2 && r0.fatigue === 3 && r0.stress === 2 && r0.soreness === 2 && r0.sleepH === 7.5, r0);

    check('a good full check-in: no easier-session offer', !(await p.isVisible('#readyOffer')));

    /* A poor full check-in offers an easier session; nothing changes until her tap; Undo puts it back */
    if (await p.isVisible('#readyChange').catch(() => false)) await p.click('#readyChange');
    await openCheck();
    for (const id of ['#rdS', '#rdF', '#rdT', '#rdM']) await p.fill(id, '6');
    await p.fill('#rdH', '5'); await p.click('#rdSave'); await wait(500);
    S = await read();
    check('poor full check-in: the easier session is offered, not applied', await p.isVisible('#readyEasier') && /Your plan stays as written unless you choose/.test(await text('#readyOfferText')) && !S.readyOffer && !S.checkin, [await text('#readyOffer'), S.readyOffer]);
    check('…the card still gives its advice and score', /lighter|Rest day/ /* 1 Jan 2027 (QK): was "Recovery day" */.test(await text('#readyTitle')) && /\d+\/100/.test(await text('#readyScore')), await text('#readyCard'));
    const stepBefore = await text('#nextCard');
    check('…and Home\'s next step is still her plan, not a recovery day', !/recovery day|^\s*rest day/i.test(stepBefore) && !/recovery day|^\s*rest day/i.test(await text('#todayCard')), stepBefore.slice(0, 200));
    await wait(3200); // let the earlier toast clear before the picture
    await p.evaluate(() => document.querySelector('#readyOffer')?.scrollIntoView({ block: 'center' }));
    await p.screenshot({ path: path.join(SHOTS, '16-checkin-offer-not-applied.png') });
    await p.click('#readyEasier'); await wait(400);
    S = await read();
    check('her tap: easier session set for today only, with Undo', S.readyOffer?.day === await p.evaluate(() => new Date().toDateString()) /* the app's own day key, read in the page's time zone */ && await p.isVisible('#readyEasierUndo') && !(await p.isVisible('#readyEasier')) && /Easier session set for today only/.test(await text('#readyOfferText')), [S.readyOffer, await text('#readyOffer')]);
    const stepAfter = (await text('#nextCard')) + ' ' + (await text('#todayCard'));
    check('…and only now does Home\'s next step follow it', stepAfter !== stepBefore + ' ' && /recover|lighter|easier|rest/i.test(stepAfter), stepAfter.slice(0, 240));
    await p.click('#readyEasierUndo'); await wait(400);
    S = await read();
    check('Undo: back to the plan, and the offer is there again', !S.readyOffer && await p.isVisible('#readyEasier') && !/recovery day|^\s*rest day/i.test(await text('#nextCard')), await text('#nextCard'));

    /* No blood report, no Longevity data: clear empty states, nothing implied */
    await go('bloods'); await p.waitForSelector('#lgBloods #bdHead', { timeout: 15000 }); await wait(300);
    const bl = await text('#bloods');
    check('Blood results: an obvious way to add a report', await p.isVisible('[data-bdup]') && /Add report/.test(await text('[data-bdup]')), await text('[data-bdup]'));
    // "Drink water as normal" in the how-to-prepare advice is an instruction, not a claim about a result, so "as normal" is not counted.
    const claim = /\b(?<!as )(normal|healthy|all clear|in range)\b/i.exec(bl);
    check('Blood results: with nothing saved, nothing is called normal, healthy or in range', !claim, claim && bl.slice(Math.max(0, claim.index - 120), claim.index + 80));
    check('Blood results: no report list and no alert when there is nothing', !(await p.$('#brCard')) && !(await p.$('#bdAlerts .ba-item')));
    await go('longevity'); await wait(600);
    check('Longevity opens with nothing saved and shows no made-up result', await shown('longevity') && !/\b\d{2}\s*years\b/.test(await text('#longevity')), (await text('#longevity')).slice(0, 300));

    /* Fitness Age: optional lab report, apart from the estimate; add, remove, undo */
    await go('fitage'); await wait(500);
    check('lab report card is optional and says so', /No lab report added\. That is fine: nothing here needs one/.test(await text('#lfNote')), await text('#lfCard'));
    await p.click('[data-lfopen]'); await p.click('[data-lfsave]'); await wait(200);
    check('an empty lab entry is refused with plain reasons and nothing is saved', (await p.$$('#lfProblems li')).length >= 3 && !((await read()).longevity?.tests || []).some(t => t.measured));
    await p.fill('#lfValue', '45,2'); await p.fill('#lfDate', '2026-11-30'); await p.selectOption('#lfMethod', 'treadmill'); await p.fill('#lfSource', 'Synthetic Sports Lab'); await p.click('[data-lfsave]'); await wait(300);
    const lf = await text('#lfList');
    check('lab VO₂ max saved with its date, method, lab and unit, labelled as measured', /VO₂ max\s*45\.2 mL\/kg\/min/.test(lf) && /Measured in a lab · 30 Nov 2026 · Synthetic Sports Lab/.test(lf) && /Treadmill test/.test(lf), lf);
    await p.screenshot({ path: path.join(SHOTS, '15-lab-measured-fitness.png') });
    await p.click('[data-lfrm]'); await wait(200);
    check('remove → gone, with Undo', !(await p.$('#lfList')) && await p.isVisible('[data-lfundo]'));
    await p.click('[data-lfundo]'); await wait(200);
    check('Undo → back', /45\.2/.test(await text('#lfList')));

    /* Things to do with no equipment */
    for (const [id, name] of [['calm', 'breathing'], ['brain', 'Mind'], ['braincheck', 'cognitive checks'], ['train', 'Training'], ['food', 'Nutrition'], ['rehab', 'rehab']]) {
      const before = errs.length; await go(id).catch(() => {}); await wait(500);
      check(`${name} opens with no device and no error`, await shown(id) && errs.length === before, errs.slice(before).join(' | ') || id);
    }

    /* The camera refused: a plain message and a way to carry on by hand */
    await go('train'); await wait(400);
    check('Training offers a way to log by hand', /by hand|Log (a )?set|without the camera|type it in|Log it/i.test(await text('#train')), (await text('#train')).slice(0, 300));

    /* Offline after first load: the log is kept, nothing is lost on return */
    offline = true; await c.setOffline(true);
    await go('today'); await wait(300);
    if (await p.isVisible('#readyChange').catch(() => false)) await p.click('#readyChange');
    await openCheck();
    await p.fill('#rdM', '5'); await p.fill('#rdS', '2'); await p.fill('#rdF', '3'); await p.fill('#rdT', '2'); await p.click('#rdSave'); await wait(400);
    S = await read();
    check('offline: an edit to today\'s check-in is saved on the phone', S.readiness.length === 1 && S.readiness[0].soreness === 5);
    offline = false; await c.setOffline(false); await p.reload(); await wait(900);
    S = await read();
    check('back online after a reload: the entry is still there, once (no duplicate)', S.readiness.length === 1 && S.readiness[0].soreness === 5 && S.longevity.tests.filter(t => t.measured && !t.deletedAt).length === 1);
    check('nothing was sent anywhere but this app during the whole first day', outside.length === 0, outside.slice(0, 5));
    check('no page errors', !errs.length, errs.join(' | '));
    await c.close();
  } catch (e) { fails++; console.log('FAIL crashed:', e.message.split('\n').slice(0, 5).join(' / ')); }
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'onephone-dayone-ui: all pass'); process.exit(fails ? 1 : 0);
})();
