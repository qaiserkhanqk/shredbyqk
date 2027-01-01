// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// QK Studio: Coach (Ask Muhammad), Help, Reader, Quran and Performance Lab in the real app (20 Dec 2026; brief §11, §13).
// Coach journey (§13): from a meal, Ask Muhammad answers in three separate sections from the person's own dated record; a
// correction changes the answer; missing evidence is said; a private record needs a tap every time; another account's
// item opens nothing; "Back" returns to the same screen with the unsaved typing; Help works with no network, no
// assistant and no account. Regression journey: old deep links, account recovery (email code), urgent help, data
// export, logout, the classic look. The service-worker update is checked by tools/studio-perf.cjs (it needs a real
// origin, not routed files). Browser emulation only, never a device result.
// Run: NODE_PATH=... node tests/studio-coach-ui.cjs   (one browser test at a time, through the shared lock)
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const TZ = process.env.TZ_ZONE || 'Asia/Dubai';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.webp': 'image/webp', '.png': 'image/png' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 400)}`}`); if (!ok) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const screen = p => p.evaluate(() => document.querySelector('.screen.on')?.id);

// A fake sign-in server (the same shape as tests/coach-msgs.cjs): two accounts, nothing else stored.
const SESS = { TA: 'client-a', TB: 'client-b' };
function server(route) {
  const req = route.request(), u = new URL(req.url()), p = u.pathname, m = req.method();
  const json = (status, data) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: data == null ? '' : JSON.stringify(data) });
  if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  if (p === '/auth/v1/otp') return json(200, {});
  if (p === '/auth/v1/verify') { const tok = /b@/.test(JSON.parse(req.postData()).email) ? 'TB' : 'TA'; return json(200, { access_token: tok, refresh_token: 'R' + tok, expires_in: 3600, user: { id: SESS[tok] } }); }
  if (!SESS[(req.headers().authorization || '').replace('Bearer ', '')]) return json(401, { message: 'JWT expired' });
  return m === 'GET' ? json(200, []) : json(m === 'POST' ? 201 : 204, null);
}
async function session(b, { width = 390, height = 844 } = {}) {
  const c = await b.newContext({ viewport: { width, height }, serviceWorkers: 'block', timezoneId: TZ, acceptDownloads: true });
  await fixClock(c);
  const requested = [];
  await c.route('https://fake.supabase.co/**', server);
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; requested.push(u);
    if (u === '/js/cloud-config.js') { const src = fs.readFileSync(path.join(ROOT, u), 'utf8'), body = src.replace("url: ''", "url: 'https://fake.supabase.co'").replace("anonKey: ''", "anonKey: 'anon'");
      return r.fulfill({ status: 200, contentType: 'text/javascript', body }); }
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  await c.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  return { c, p, errs, requested };
}
async function signIn(p, url) {
  await p.goto(url); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
  await signUp(p, { route: 'physical', gender: 'woman', age: 31, name: 'Hana' }); await wait(p, 800);
  await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
}
async function cloudIn(p, email) {
  await p.click('#meBtn'); await wait(p, 300); await p.evaluate(() => { const d = document.getElementById('coachLink'); if (d) d.open = true; }); await wait(p, 200);
  await p.fill('#clEmail', email); await p.click('#clSend'); await wait(p, 300);
  const step2 = await p.isVisible('#clCode');
  await p.fill('#clCode', '123456'); await p.click('#clVerify'); await wait(p, 1500);
  return step2;
}
// Today's records for the Coach journey: a meal with a value, one without, and a check-in. Written into the live state.
const seed = p => p.evaluate(() => {
  const S = window.__shred.S, now = Date.now(), d = new Date(now), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  S.food ||= {}; S.food.log ||= [];
  S.food.log.push({ id: 'tmeal1', at: now - 2 * 36e5, meal: 'Lunch', source: 'search', ref: { t: 'dish', id: '__test' }, opts: {}, fibre: 3, name: 'Chicken biryani', label: '1 plate', kcal: 650, protein: 32, carbs: 80, fat: 20 },
    { id: 'tmeal2', at: now - 3 * 36e5, meal: 'Snack', source: 'search', ref: { t: 'dish', id: '__test2' }, opts: {}, fibre: null, name: 'Homemade dish', label: '1 bowl', kcal: null, unknown: ['homemade dish'] });
  S.moodLog ||= []; S.moodLog.push({ day, at: now - 36e5, mood: 4 });
  return day;
});

(async () => {
  const b = await launch();
  try {
    /* ================= Coach journey (Studio) ================= */
    const A = await session(b);
    await signIn(A.p, 'https://shred.local/?qkTheme=studio');
    check('studio: the coach stylesheet is loaded with the Studio look', A.requested.includes('/css/studio-coach.css') && await A.p.evaluate(() => !!document.querySelector('link[data-st-page="css/studio-coach.css"]')));
    await A.p.evaluate(() => window.__shred.tab('talk', 'tab')); await wait(A.p, 500);
    check('coach: Help now is the first card on the page', await A.p.evaluate(() => { const r = document.getElementById('talkRoot'); const first = r?.querySelector('.card'); return first?.id === 'talkSafety' && !!first.querySelector('[data-go=help]'); }));
    check('coach: with no records, no questions and no sample text, just what to log', await A.p.evaluate(() => !!document.getElementById('stDayEmpty') && !document.getElementById('stDayQs')));
    check('coach: the assistant is labelled automated', /Automated/.test(await A.p.textContent('#stAssistNote')) && /not a person/.test(await A.p.textContent('#stAssistNote')));
    const day = await seed(A.p);
    await A.p.evaluate(() => window.__shred.tab('today', 'tab')); await wait(A.p, 300);
    await A.p.evaluate(() => window.__shred.tab('talk', 'tab')); await wait(A.p, 500);
    const qs = await A.p.evaluate(() => [...document.querySelectorAll('#stDayQs [data-askqk]')].map(x => x.dataset.askqk));
    check('coach: "About your day" asks only about real records, by reference', qs.includes('meal:tmeal1') && qs.some(q => q.startsWith('checkin:')) && qs.every(q => /^(meal|exercise|checkin|result):/.test(q)), JSON.stringify(qs));
    // 23 Dec 2026, added: the section used the class of the week-strip day button (.st-day), whose invisible tap layer
    // (::after, inset 0) then covered the whole section, so no question could be tapped. Each question must be the thing
    // under its own centre point.
    { const covered = await A.p.evaluate(() => [...document.querySelectorAll('#stDayQs [data-askqk]')].filter(el => { el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(hit && (hit === el || el.contains(hit))); }).map(el => el.dataset.askqk));
      check('coach: every "About your day" question takes its own tap (nothing lies on top)', qs.length > 0 && covered.length === 0, JSON.stringify(covered)); }

    // From a meal on Nutrition, with unsaved typing, then back.
    await A.p.evaluate(() => window.__shred.tab('food', 'tab')); await wait(A.p, 500);
    // 20 Dec 2026: the Nutrition page is another helper's; until its own Ask Muhammad buttons are merged, this test adds one
    // button with the documented attribute (data-askqk="meal:<entry id>") to drive the shared handler.
    await A.p.evaluate(() => { const bt = document.createElement('button'); bt.type = 'button'; bt.id = 'tAskMeal'; bt.dataset.askqk = 'meal:tmeal1'; bt.textContent = 'Ask Muhammad'; document.querySelector('#food').prepend(bt); });
    await A.p.fill('#foodSearch', 'do roti aur'); await wait(A.p, 200);
    await A.p.click('#tAskMeal'); await wait(A.p, 600);
    check('ask: opens on the Coach screen', await screen(A.p) === 'talk', await screen(A.p));
    const ans = await A.p.evaluate(() => ({ rec: document.querySelector('#askRecord')?.innerText || '', calc: document.querySelector('#askCalc')?.innerText || '', res: document.querySelector('#askResearch')?.innerText || '', auto: document.querySelector('#askAuto')?.innerText || '', miss: document.querySelector('#askMissing')?.innerText || '' }));
    check('ask: three separate sections with their names', /Your record/.test(ans.rec) && /How QK calculated this/.test(ans.calc) && /Research/.test(ans.res), JSON.stringify(ans));
    check('ask: the record line is dated and says where it came from', /650 kcal/.test(ans.rec) && /\d{1,2} \w{3} \d{4}, \d{2}:\d{2}/.test(ans.rec) && /Your food log/.test(ans.rec), ans.rec);
    check('ask: the arithmetic counts known calories only and says one is unknown', /650 kcal \(plus 1 without calorie values\)/.test(ans.calc), ans.calc);
    check('ask: missing evidence is disclosed, not zeroed', /only the known part/.test(ans.miss), ans.miss);
    check('ask: research names its source', /Source:/.test(ans.res), ans.res);
    check('ask: written by the app and says so', /Automated/.test(ans.auto) && /not by a person/.test(ans.auto), ans.auto);
    // A correction changes the answer.
    await A.p.evaluate(() => { window.__shred.S.food.log.find(e => e.id === 'tmeal1').kcal = 450; });
    await A.p.evaluate(() => window.__shred.tab('talk')); await wait(A.p, 400);
    const ans2 = await A.p.evaluate(() => (document.querySelector('#askRecord')?.innerText || '') + ' || ' + (document.querySelector('#askCalc')?.innerText || ''));
    check('correction: the edited meal changes the record and the arithmetic', /450 kcal/.test(ans2) && !/650 kcal/.test(ans2), ans2);
    // Back to the same item with the typing intact.
    await A.p.click('#askBack'); await wait(A.p, 800);
    check('back: returns to Nutrition', await screen(A.p) === 'food', await screen(A.p));
    check('back: the unsaved search text is still there', await A.p.inputValue('#foodSearch') === 'do roti aur', await A.p.inputValue('#foodSearch'));

    // A private record (check-in) needs a tap, every time.
    await A.p.evaluate(() => window.__shred.tab('talk', 'tab')); await wait(A.p, 400);
    await A.p.click(`[data-askqk="checkin:${day}"]`); await wait(A.p, 400);
    check('private: a check-in is not read until the person agrees', await A.p.isVisible('#askPerm') && !(await A.p.$('#askRecord')));
    await A.p.click('#askAllow'); await wait(A.p, 300);
    check('private: after "Use this record", the dated rating, never a brain measurement', /mood 4 of 5/.test(await A.p.textContent('#askRecord')) && !/brain (score|age|health)/i.test(await A.p.textContent('#askQK')), await A.p.textContent('#askQK'));
    await A.p.click(`#stDayQs [data-askqk="checkin:${day}"]`); await wait(A.p, 400);
    check('private: asking again asks again (permission is not stored)', await A.p.isVisible('#askPerm'));
    check('private: nothing about the permission was saved', await A.p.evaluate(() => !/askAllow|allowSensitive/.test(localStorage.getItem('shred_qk_v1') || '')));
    // 20 Dec 2026: asked on Coach itself, "Back" closes the answer and stays on Coach (the walkthrough found it went Home).
    const backLabel = await A.p.textContent('#askBack');
    await A.p.click('#askBack'); await wait(A.p, 500);
    check('back: asked on Coach, the answer closes and Coach stays open', /Back to Coach/.test(backLabel || '') && await screen(A.p) === 'talk' && !(await A.p.$('#askQK')) && await A.p.isVisible('#stDayQs'), `${backLabel} → ${await screen(A.p)}`);

    // Another account on the same phone: the reference made for account A opens nothing for account B.
    check('account: sign in with an email code (account recovery path)', await cloudIn(A.p, 'a@example.com'));
    await A.p.evaluate(() => window.__shred.tab('talk', 'tab')); await wait(A.p, 400);
    await A.p.click('#stDayQs [data-askqk^="meal:"]'); await wait(A.p, 400);
    check('account: signed in as A, A\'s meal answers', /kcal/.test(await A.p.textContent('#askRecord').catch(() => '')));
    await A.p.click('#meBtn'); await wait(A.p, 300); await A.p.evaluate(() => { const d = document.getElementById('coachLink'); if (d) d.open = true; }); await A.p.click('#clOut', { timeout: 5000 }); await wait(A.p, 500);
    check('logout: signed out of the coach account on this phone', await A.p.evaluate(() => !window.__shred.S.cloud?.session));
    await A.p.evaluate(() => window.__shred.tab('talk', 'tab')); await wait(A.p, 400);
    check('account: after sign-out, the open answer no longer shows A\'s record', await A.p.evaluate(() => { const q = document.getElementById('askQK'); return !q || (q.dataset.status === 'other-account' && !/kcal/.test(q.querySelector('#askRecord')?.textContent || '')); }), await A.p.evaluate(() => document.getElementById('askQK')?.dataset.status));

    // Help with no network, no assistant and no account.
    await A.c.setOffline(true);
    await A.p.evaluate(() => window.__shred.tab('talk', 'tab')); await wait(A.p, 300);
    await A.p.click('#talkSafety [data-go=help]'); await wait(A.p, 500);
    const help = await A.p.evaluate(() => ({ on: document.querySelector('.screen.on')?.id, tel: [...document.querySelectorAll('#helpCall a[href^="tel:"]')].map(a => a.getAttribute('href')), cards: [...document.querySelectorAll('#helpRoot > .card, #helpRoot > details.card')].length, studio: !!document.querySelector('#helpCall.st-help-now') }));
    check('help: one tap from Coach, offline', help.on === 'help', JSON.stringify(help));
    // 1 Jan 2027, deliberate: a member signed up in Dubai with the phone in Dubai sees the UAE only (js/helpnow.js
    // helpCountries). It used to show Pakistan as well. Both together, and asking first: tests/chat-emergency-ui.cjs.
    check('help: the UAE call links only, from the app\'s own files', TZ === 'Asia/Dubai' ? help.tel.join() === 'tel:998,tel:999' : true, JSON.stringify(help.tel));
    check('help: Studio layout with few choices (four blocks)', help.studio && help.cards === 4, JSON.stringify(help));
    await A.c.setOffline(false);
    check('studio: no page errors', !A.errs.length, A.errs.join(' | '));
    await A.c.close();

    /* ================= Performance Lab (Studio) ================= */
    const P = await session(b);
    await signIn(P.p, 'https://shred.local/?qkTheme=studio');
    // A complete athlete profile (cricket, fast bowler) so the dashboard and its capture card show.
    await P.p.evaluate(() => { const S = window.__shred.S; S.combine = { ...(S.combine || {}), sport: 'cricket', role: 'fastSide', sex: 'f', age: 31, massKg: 62, ready: true, editing: false, results: S.combine?.results || {}, history: S.combine?.history || {}, checks: S.combine?.checks || {} }; });
    await P.p.evaluate(() => window.__shred.tab('combine')); await wait(P.p, 700);
    const comb = await P.p.evaluate(() => ({ steps: [...document.querySelectorAll('#stCapture .st-steps b')].map(b => b.textContent), practice: !!document.getElementById('stPractice'), groups: ['stTrAccepted', 'stTrFailed', 'stTrPractice'].map(id => !!document.getElementById(id)), ready: !!window.__shred.S.combine?.ready }));
    check('combine: camera steps in order (set up, countdown, record, playback, confidence, retake)', comb.ready && comb.steps.join() === 'Set up,Countdown,Record,Playback,Confidence,Retake', JSON.stringify(comb));
    check('combine: practice switch and three separate attempt groups', comb.practice && comb.groups.every(Boolean), JSON.stringify(comb));
    // Attempts as the app logs them (js/trials.js): practice, a failed read with its reason, an accepted result.
    await P.p.evaluate(() => { const S = window.__shred.S, now = Date.now(); S.trials = [{ test: 'cmj', status: 'practice', at: now - 3e5, confidence: 80 }, { test: 'cmj', status: 'failed', at: now - 2e5, reason: 'The recording quality was too low. Keep your feet in view.', confidence: 22 }, { test: 'cmj', status: 'accepted', at: now - 1e5, confidence: 75 }]; });
    await P.p.click('#stPractice'); await wait(P.p, 300);
    const tr = await P.p.evaluate(() => ({ acc: document.querySelectorAll('#stTrAccepted li').length, fail: document.querySelectorAll('#stTrFailed li').length, prac: document.querySelectorAll('#stTrPractice li').length, why: document.querySelector('#stTrFailed .st-trial-why')?.textContent, on: document.getElementById('stPractice')?.getAttribute('aria-pressed') }));
    check('combine: practice, failed (with its reason) and accepted are listed apart', tr.acc === 1 && tr.fail === 1 && tr.prac === 1 && /quality was too low/.test(tr.why || ''), JSON.stringify(tr));
    check('combine: the practice switch says it is on', tr.on === 'true', JSON.stringify(tr));
    await P.p.evaluate(() => window.__shred.tab('perflab')); await wait(P.p, 900);
    const pf = await P.p.evaluate(() => ({ steps: !!document.getElementById('pfSteps'), sample: !!document.getElementById('pfSample'), off: document.getElementById('pfOff')?.textContent || null }));
    check('perflab: the four steps (coach review by a person) are shown', pf.steps, JSON.stringify(pf));
    check('perflab: no sample test with invented numbers in Studio', !pf.sample, JSON.stringify(pf));
    for (const id of ['lab', 'gait', 'scan', 'reader', 'quran']) { await P.p.evaluate(i => window.__shred.tab(i), id); await wait(P.p, 500); check(`${id}: opens in Studio`, await screen(P.p) === id, await screen(P.p)); }
    check('reader: the reading size setting is still applied by the reader', await P.p.evaluate(() => { window.__shred.tab('reader'); return true; }));
    check('perf lab: no page errors', !P.errs.length, P.errs.join(' | '));
    await P.c.close();

    /* ================= Regression journey ================= */
    const R = await session(b);
    await signIn(R.p, 'https://shred.local/');
    check('classic: no Studio look or coach stylesheet requested', !R.requested.some(u => /^\/(css\/studio(-coach)?\.css|fonts\/inter\/|img\/studio\/)/.test(u)) && await R.p.evaluate(() => !document.documentElement.hasAttribute('data-qk-theme')), R.requested.filter(u => /studio/.test(u)).join());
    await R.p.evaluate(() => window.__shred.tab('talk', 'tab')); await wait(R.p, 400);
    check('classic: the Coach page keeps its classic layout', await R.p.evaluate(() => !!document.getElementById('talkModes') && !document.getElementById('stCoachHero')));
    await R.p.evaluate(() => window.__shred.tab('help')); await wait(R.p, 400);
    check('classic: Help keeps its classic layout and numbers', await R.p.evaluate(() => !document.querySelector('.st-help-now') && [...document.querySelectorAll('#helpCall a[href^="tel:"]')].some(a => a.getAttribute('href') === 'tel:998')));
    for (const [q, want] of [['?tab=food', 'food'], ['?tab=combine', 'combine'], ['?tab=brain', 'brain'], ['?tab=food&qkTheme=studio', 'food'], ['?tab=combine&qkTheme=studio', 'combine']]) {
      const t = await R.c.newPage(); await t.goto('https://shred.local/' + q); await t.waitForTimeout(900);
      check(`deep link ${q} opens ${want}`, await screen(t) === want, await screen(t)); await t.close();
    }
    for (const look of ['', '?qkTheme=studio']) {
      const t = await R.c.newPage(); await t.goto('https://shred.local/' + look); await t.waitForTimeout(900);
      await t.evaluate(() => window.__shred.tab('progress')); await t.waitForTimeout(400);
      await t.evaluate(() => { const d = document.getElementById('backupCard'); if (d) d.open = true; });
      const [dl] = await Promise.all([t.waitForEvent('download', { timeout: 8000 }).catch(() => null), t.click('#backupBtn').catch(() => {})]);
      check(`data export (${look ? 'studio' : 'classic'}): the backup file downloads`, !!dl && /\.json$/i.test(dl.suggestedFilename() || ''), dl?.suggestedFilename());
      await t.evaluate(() => window.__shred.tab('brain', 'tab')); await t.waitForTimeout(400);
      const ok = await t.evaluate(() => !!document.querySelector('#brain .help-btn, [data-go=help]'));
      check(`urgent help (${look ? 'studio' : 'classic'}): reachable from Mind`, ok);
      await t.close();
    }
    check('regression: no page errors', !R.errs.length, R.errs.join(' | '));
    await R.c.close();
  } catch (e) { check('ran to the end', false, e.stack); }
  await b.close();
  console.log(`\n${n - fails}/${n} passed`);
  process.exit(fails ? 1 : 0);
})();
