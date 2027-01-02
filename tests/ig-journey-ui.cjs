// Browser test: "From Instagram" and "My week of meals" in the Food tab (QK brief 02, 25 Dec 2026).
// It drives the real screens against tools/ig-share-server.mjs: the real function handler with an in-memory store,
// a made-up secret and made-up accounts. NOT a test of a real Instagram account; the screens say "Local test data".
// Run: node tests/ig-journey-ui.cjs   (SHOT=/path/prefix saves the screenshots used in docs/brief-02)
const { launch, finishSignUp } = require('./browser.cjs');
const { spawn } = require('child_process');
const path = require('path');
const ROOT = path.resolve(__dirname, '..'), K = 'shred_qk_v1', PORT = +process.env.IG_LOCAL_PORT || 8796, BASE = `http://127.0.0.1:${PORT}`;
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); };
const KARAHI = 'Chicken karahi serves 4\n1 kg boneless chicken\n300 g tomatoes\n400 g dahi\n280 g onion\n40 g oil';
(async () => {
  const srv = spawn(process.execPath, [path.join(ROOT, 'tools/ig-share-server.mjs')], { env: { ...process.env, IG_LOCAL_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('local test server did not start')), 20000); srv.stdout.on('data', d => { if (/LOCAL TEST server/.test(String(d))) { clearTimeout(t); ok(); } }); srv.on('exit', () => no(new Error('local test server stopped'))); });
  const b = await launch(), errs = [];
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com|open-meteo|openfoodfacts/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const S = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)), K);
  const setS = f => p.evaluate(([k, f]) => { const S = JSON.parse(localStorage.getItem(k)); new Function('S', f)(S); localStorage.setItem(k, JSON.stringify(S)); }, [K, f]);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, s);
  const tap = async (s, wait = 500) => { await p.click(s); await p.waitForTimeout(wait); };
  const shot = async (n, sel) => { if (!process.env.SHOT) return; await p.waitForTimeout(4500); /* let any short message leave the screen */ await p.evaluate(() => { for (const e of document.querySelectorAll('#foodSheet, #foodSheet *')) if (e.scrollTop > 0) e.scrollTop = 0; }); await p.waitForTimeout(200); const el = sel && await p.$(sel); await (el || p).screenshot({ path: `${process.env.SHOT}-${n}.png` }); };
  const send = body => p.evaluate(async ([u, body]) => (await fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).status, [`${BASE}/dev/share`, body]);
  const reel = (code, title) => ({ type: 'ig_reel', payload: { url: `https://www.instagram.com/reel/${code}/`, ...(title ? { title } : {}) } });
  const food = async () => { await p.goto(BASE + '/'); await p.waitForTimeout(1500); await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(1200); };
  try {
    await p.goto(BASE + '/'); await p.waitForTimeout(500); await p.evaluate(() => localStorage.setItem('qk_openfolds', '1')); /* 27 Dec 2026: the week card sits under Nutrition's "More" */ await finishSignUp(p, { route: 'physical' }); await p.waitForTimeout(800);
    await setS(`Object.assign(S.profile ||= {}, { sex: 'male', age: 30, weightKg: 80, heightCm: 178, goal: 'cut' }); (S.food ||= {}).restrict = {}; Object.assign(S.food, { allergyState: 'none', allergyAt: 1 });`); // 2 Jan 2027: no recipe is used until the food allergy question is answered (QK, 1 Jan 2027), so this member has answered None.

    /* 26 Dec 2026 (QK: every feature on for clients): the week plan ships on; "From Instagram" stays off, it needs the server and Meta. */
    await food();
    check('as shipped, the Food tab has the week card and no "From Instagram"', /My week of meals/.test(await text('#foodIg')) && !/From Instagram/.test(await text('#foodIg')), await text('#foodIg'));
    const before = await S();
    check('…and nothing about shares or a week is stored', !before.food?.ig && !before.food?.week && !before.food?.weekDraft);

    /* Switched on for this device only, pointed at the local test server. */
    await p.evaluate(base => { localStorage.setItem('shred_week_flags_v1', '{"weekPlan":true}'); localStorage.setItem('shred_ig_flags_v1', '{"fromInstagram":true,"directShare":true}'); localStorage.setItem('shred_ig_local_v1', base + '/functions/v1/ig-webhook/'); localStorage.setItem('shred_ig_local_user_v1', 'tester'); }, BASE);
    await food();
    const card = await text('#foodIg');
    check('the card appears, marked as local test data', await vis('#foodIg') && /Local test data/.test(card) && /not connected to Instagram/.test(card) && /From Instagram/.test(card) && /My week of meals/.test(card), card);
    // 26 Dec 2026: in the Studio look the button took the whole row and the words beside it were one letter per line.
    const wide = await p.evaluate(() => [...document.querySelectorAll('#foodIg .ig-what')].map(e => { const r = e.getBoundingClientRect(), k = e.closest('.ig-row').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), inside: r.right <= k.right + 1 && [...e.parentElement.children].every(x => x.getBoundingClientRect().right <= k.right + 1) }; }));
    check('the words on each row have room to be read', wide.length >= 2 && wide.every(x => x.w >= 150 && x.h < 130 && x.inside), JSON.stringify(wide));
    await p.evaluate(() => document.getElementById('foodIg').scrollIntoView({ block: 'center' })); await shot('01-food-tab-card');

    await tap('#foodIg [data-ig=home]');
    const consent = await text('#foodSheet');
    check('first it asks, in plain words, and says the password is never typed into QK', /Send recipes to QK/.test(consent) && /Connect my Instagram/.test(consent) && /never calls a recipe halal or allergy-safe/.test(consent), consent.slice(0, 300));
    await shot('02-consent');
    await tap('[data-igact=consent-yes]'); if (await vis('[data-igact=code]')) await tap('[data-igact=code]', 900);
    const code = (await text('.ig-code b')).trim();
    check('a short code is shown, with how long it lasts', /^QK-[A-Z0-9]{8}$/.test(code) && /works once/.test(await text('#foodSheet')), code);
    await shot('03-code');
    await tap('[data-igact=sent]', 900);
    check('before the code is sent from Instagram, "I have sent it" says nothing has arrived', /Nothing has arrived yet/.test(await text('#foodSheet')));
    check('the test sender delivers the code (signed on this computer)', (await send({ from: '5550001234', text: code })) === 200);
    await tap('[data-igact=sent]', 900);
    const ask = await text('#foodSheet');
    check('the app asks "Is this your Instagram?" with only the last three digits of the id', /Is this your Instagram\?/.test(ask) && /…234\b/.test(ask) && !/5550001234/.test(ask), ask.slice(0, 200));
    await shot('04-confirm');
    await tap('[data-igact=pair-yes]', 1200);
    check('connected, with nothing sent yet', /Recipes you sent/.test(await text('#foodSheet')) && /Nothing yet/.test(await text('#foodSheet')) && (await S()).food.ig.link.state === 'connected');

    /* Four shares: a complete recipe, a caption with no amounts, a post that is not food, one against halal. */
    for (const a of [reel('KARAHI00001', KARAHI), reel('BIRYANI0001', 'The best chicken biryani you will make this Eid'), reel('SHOES000001', 'New drop Friday 👟 sizes 6 to 12, limited pairs'), reel('BACON000001', 'Bacon pasta serves 2\n200 g bacon\n200 g pasta\n20 g oil'), reel('NOCAPTION01', null)]) await send({ from: '5550001234', attachments: [a] });
    await tap('[data-igact=refresh]', 1500);
    const list = await text('#foodSheet');
    check('the karahi is a "Recipe from your share" with QK\'s own number for one serving of 4', /Recipe from your share · 1/i.test(list) && /Chicken karahi/.test(list) && /One serving of 4: 488 kcal/.test(list), list.slice(0, 600));
    check('the biryani with no amounts is a "QK version, inspired by your save"', /QK version, inspired by your save · 1/i.test(list) && /gives no amounts/.test(list));
    check('the shoe post and the post with no caption are "Needs more detail", kept as ideas', /Needs more detail · 2/i.test(list) && /does not look like a recipe/.test(list) && /did not pass on the caption/.test(list));
    check('the bacon pasta is "Not for your plan", and says why without calling anything else halal', /Not for your plan · 1/i.test(list) && /not halal/.test(list) && !/is halal|halal ✓|allergy-safe ✓/i.test(list));
    check('no words the app never uses', !/\b(accurate|validated|diagnose|treat|cure|unlock|elevate|revolutionise|game-changer)\b/i.test(list + consent + card));
    await shot('05-recipes-you-sent');
    const st = await S();
    check('only what is needed is kept on the phone: no caption text, no sender id', !JSON.stringify(st.food.ig).includes('5550001234') && !JSON.stringify(st.food.ig).includes('limited pairs'));

    /* Plan my week. */
    await tap('#foodSheet [data-ig=week]', 2500);
    const prev = await text('#foodSheet'), s2 = await S();
    check('"Plan my week" shows a preview of seven dates and changes nothing yet', /Preview/i.test(prev) && /Nothing changes until you tap Use this week/.test(prev) && s2.food.weekDraft?.keys.length === 7 && !s2.food.week, prev.slice(0, 300));
    check('the karahi is in the preview, marked as from the member\'s share, with leftovers the next day', /Chicken karahi/.test(prev) && s2.food.weekDraft.placed.length >= 1 && Object.values(s2.food.weekDraft.days).some(d => d.plan.meals.some(m => m.from?.leftover)), prev.slice(0, 500));
    check('every day of the preview meets its targets', s2.food.weekDraft.meetsTargets === true);
    check('the preview is marked as local test data too', /Local test data/.test(prev));
    await shot('06-week-preview');
    await p.click('[data-wk=approve]');
    const said = await p.waitForFunction(() => /Your week is set/.test(document.body.innerText), null, { timeout: 8000 }).then(() => true, () => false); // the message is on screen for a few seconds only
    await p.waitForTimeout(600);
    const s3 = await S();
    check('"Use this week" stores the week', !!s3.food.week && s3.food.week.id === s2.food.weekDraft.id && !s3.food.weekDraft);
    check('the sheet closes and says the week is set, with Undo', !(await vis('#foodSheet')) && said);
    await tap('#foodIg [data-ig=week]', 1200);
    check('"See my week" shows the approved week', /In use/i.test(await text('#foodSheet')) && /This is the week you approved/.test(await text('#foodSheet')));
    await shot('07-week-in-use');
    await tap('#foodSheet [data-wk=shop]', 1200);
    const shop = await text('#foodSheet');
    check('the shopping list is built from the same week', /Shopping list|shopping/i.test(shop) && /Chicken/.test(shop) && !/kcal/.test(shop.replace(/Local test data[^\n]*/, '')), shop.slice(0, 400));
    await shot('08-shopping-list');

    /* The Food tab's own plan for today now comes from the week. */
    await food();
    const today = await text('#planNow'), s4 = await S(), dk = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const mine = s4.food.week.days[dk(new Date())].plan.meals.map(m => m.options[0]?.title).filter(Boolean);
    check('today\'s plan on the Food tab is today\'s date in the week', mine.length > 0 && mine.some(t => today.includes(t)), `${today.slice(0, 200)} | ${mine.join(', ')}`);
    check('the card says the week is in use', /in use/.test(await text('#foodIg')) && /See my week/.test(await text('#foodIg')));
    await p.evaluate(() => document.getElementById('foodIg').scrollIntoView({ block: 'start' })); await shot('09-food-tab-week-in-use');

    /* Disconnect and delete. */
    await tap('#foodIg [data-ig=home]', 900); await p.evaluate(() => { const d = document.querySelector('.ig-leave'); if (d) d.open = true; });
    await tap('[data-igact=disconnect-delete]', 1500);
    const s5 = await S();
    check('"Disconnect and delete" removes the imported recipes; the approved week and the diary stay', s5.food.ig.link.state === 'none' && Object.keys(s5.food.ig.shares).length === 0 && !!s5.food.week);
    check('a share sent after disconnecting is not taken', (await send({ from: '5550001234', attachments: [reel('AFTER000001', KARAHI)] })) === 200 && (await p.evaluate(async u => (await (await fetch(u + 'list', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer dev-tester' }, body: '{}' })).json()).shares.length, BASE + '/functions/v1/ig-webhook/')) === 0);
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.kill();
  console.log(`\n${count - fails}/${count} passed${fails ? `, ${fails} FAILED` : ''} (local test data; no real Instagram account)`);
  process.exit(fails ? 1 : 0);
})();
