// One genuine route decision = one funnel event (follow-up brief 19 Dec 2026, Phase 6).
// Reproduction: a guest opens ?go=plan and taps Continue. Before the fix the phone recorded one exposure, one landing
// and TWO plan routes (the link handler recorded one, then its programmatic click on "Build my plan" recorded a second
// through the first-screen listener); the meal route recorded one. This file covers every acceptance case in Phase 6.
// Run: node tests/acq-decisions.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const TZ = process.env.TZ || 'Asia/Dubai';
const NOW = new Date('2026-12-19T14:00:00+04:00');
const INVITE = `m${Math.floor(NOW.getTime() / 864e5).toString(36)}-qrstuv`;
(async () => {
  const b = await launch(), errs = [], reqs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  async function fresh(url = '/', { time = NOW, init = null, ctx = null } = {}) {
    const c = ctx || await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, timezoneId: TZ });
    if (!ctx) {
      await c.route('https://shred.local/**', serve);
      await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    }
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    p.on('request', r => { if (!r.url().startsWith('https://shred.local/') && !/fonts\./.test(r.url())) reqs.push(r.url()); });
    if (init) await p.addInitScript(init);
    await p.clock.install({ time });
    await p.goto('https://shred.local' + url); await p.waitForTimeout(500); return { c, p };
  }
  const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
  const counts = s => Object.values(s.acq?.days || {}).reduce((o, d) => { for (const [k, n] of Object.entries(d)) o[k] = (o[k] || 0) + n; return o; }, {});
  const kindN = (n, kind) => Object.entries(n).filter(([k]) => k.startsWith(kind + '|')).reduce((t, [, v]) => t + v, 0);
  const ms = s => s.measure?.milestones || {};
  // Back to the first screen: the real Back button when it is there, otherwise the welcome screen shown again.
  const goBack = async p => { if (await p.isVisible('#obBack')) { while (await p.isVisible('#obBack')) { await p.click('#obBack'); await p.waitForTimeout(60); } }
    await p.evaluate(() => { document.querySelector('#welcome').hidden = false; document.querySelectorAll('#welcome .ob').forEach(o => { o.hidden = o.id !== 'ob2'; }); document.querySelector('#obStart').hidden = false; document.querySelector('#qkStart').hidden = true; }); };
  try {
    // 1. Guest plan entry: the reproduction.
    { const { c, p } = await fresh('/?go=plan&c=v-squat01');
      await p.click('[data-entry=go]'); await p.waitForTimeout(300);
      const s = await S(p), n = counts(s);
      check('guest plan link: exactly one exposure, one landing, one plan route', n['exposure|-|video|guest'] === 1 && n['landing|-|video|guest'] === 1 && n['route|plan|video|guest'] === 1 && kindN(n, 'route') === 1, JSON.stringify(n));
      check('…the sign-up opens (signup started is its own lifecycle event, once)', await p.isVisible('#obAbout') && ms(s).signup > 0);
      check('…choosing a route is not a plan preview, plan accepted, success or payment', !ms(s).preview_shown && !ms(s).plan_accepted && !ms(s).onboarding_done && !kindN(n, 'success') && !kindN(n, 'payment'), JSON.stringify({ ms: ms(s), n }));
      // Repeated Continue: the same sheet tapped again after it closed, and "Build my plan" tapped again after Back.
      await goBack(p); await p.click('#obMake'); await p.waitForTimeout(200);
      check('repeated "Build my plan" after Back is the same decision: still one plan route', kindN(counts(await S(p)), 'route') === 1, JSON.stringify(counts(await S(p))));
      // Browser reload: the address bar was cleaned, so nothing new is shown or counted; tapping the same start again
      // on the same day is still the same decision.
      await p.reload(); await p.waitForTimeout(500);
      check('reload: no preview again, nothing new counted', !(await p.isVisible('#entrySheet')) && JSON.stringify(counts(await S(p))) === JSON.stringify(n));
      await c.close(); }

    // 2. Guest meal entry (the control: it recorded one route before the fix as well).
    { const { c, p } = await fresh('/?go=meal&c=v-squat01');
      await p.click('[data-entry=go]'); await p.waitForTimeout(300);
      const s = await S(p), n = counts(s);
      check('guest meal link: one exposure, one landing, one meal route', n['exposure|-|video|guest'] === 1 && n['landing|-|video|guest'] === 1 && n['route|meal|video|guest'] === 1 && kindN(n, 'route') === 1, JSON.stringify(n));
      check('…Food opens; a meal quick start is recorded once, no success until a meal is logged', (await p.evaluate(() => document.querySelector('.screen.on')?.id)) === 'food' && s.measure?.quickStart?.meal > 0 && !kindN(n, 'success'));
      await c.close(); }

    // 3. Guest strength entry: safety asked once, then the short session. Double-tapping the safety answer counts once.
    { const { c, p } = await fresh('/?go=strength&c=v-squat01');
      await p.click('[data-entry=go]');
      check('strength link asks the safety question first', await p.isVisible('#entrySafetyQ'));
      await p.evaluate(() => { const x = document.querySelector('[data-entry=safe]'); x.click(); x.click(); });
      await p.waitForTimeout(500);
      const s = await S(p), n = counts(s);
      check('guest strength link (safety answer double-tapped): one landing, one strength route', n['landing|-|video|guest'] === 1 && n['route|strength|video|guest'] === 1 && kindN(n, 'route') === 1, JSON.stringify(n));
      check('…the strength quick start is recorded once', s.measure?.quickStart?.strength > 0);
      await c.close(); }

    // 4. Repeated Continue in one go (a double tap on the button before the sheet closes).
    { const { c, p } = await fresh('/?go=plan&c=v-squat01');
      await p.evaluate(() => { const x = document.querySelector('[data-entry=go]'); x.click(); x.click(); x.click(); });
      await p.waitForTimeout(300);
      const n = counts(await S(p));
      check('Continue tapped three times: one landing, one plan route', n['landing|-|video|guest'] === 1 && kindN(n, 'route') === 1, JSON.stringify(n));
      await c.close(); }

    // 5. Signed-up existing client (local account): a link never touches the plan; one route.
    { const { c, p } = await fresh('/');
      await signUp(p, { route: 'physical' }); await p.waitForTimeout(300);
      const before = await S(p), prog = JSON.stringify(before.program), nb = counts(before);
      await p.goto('https://shred.local/?go=strength&c=v-squat01'); await p.waitForTimeout(500);
      await p.click('[data-entry=go]'); await p.waitForTimeout(300);
      const s = await S(p), n = counts(s);
      check('existing client: no safety re-ask, Train opens, plan unchanged', !(await p.isVisible('#entrySafetyQ')) && JSON.stringify(s.program) === prog);
      check('…one landing and one strength route added', (n['landing|-|video|guest'] || 0) === 1 && (n['route|strength|video|guest'] || 0) === 1 && kindN(n, 'route') - kindN(nb, 'route') === 1, JSON.stringify({ nb, n }));
      await c.close(); }

    // 6. Cancelled preview: exposure only.
    { const { c, p } = await fresh('/?go=plan&c=v-squat01');
      await p.click('[data-entry=close]'); await p.waitForTimeout(200);
      const s = await S(p), n = counts(s);
      check('"Not now": one exposure, no landing, route or consent', n['exposure|-|video|guest'] === 1 && !kindN(n, 'landing') && !kindN(n, 'route') && !kindN(n, 'consent'), JSON.stringify(n));
      check('…and no sign-up, start or plan', !ms(s).signup && !ms(s).first_start && !s.program && !s.profile?.signedUp, JSON.stringify(ms(s)));
      await c.close(); }

    // 7. Development preview (#link-preview): read-only even when its button is tapped.
    for (const dest of ['plan', 'meal', 'strength', 'calm', 'try']) {
      const { c, p } = await fresh(`/#link-preview?go=${dest}&c=v-squat01`);
      const btn = await p.$('#entryActs button.cta');
      if (btn) await btn.click(); await p.waitForTimeout(300);
      const s = await S(p);
      check(`development preview (${dest}): tapping its button records and changes nothing`, !s.acq && !s.measure?.milestones?.signup && !s.measure?.milestones?.first_start && !s.measure?.quickStart && !s.profile?.signedUp && !s.program && !(await p.evaluate(() => localStorage.getItem('shred_signup_draft'))), JSON.stringify({ acq: s.acq, m: s.measure, p: s.profile }));
      await c.close();
    }

    // 8. Returning referral: the same link opened again later, followed through again — counted once.
    { const { c, p } = await fresh(`/?go=strength&c=${INVITE}`);
      await p.check('#entryRemember'); await p.click('[data-entry=go]'); await p.click('[data-entry=safe]'); await p.waitForTimeout(300);
      const n1 = counts(await S(p));
      await p.close();
      const { p: p2 } = await fresh(`/?go=strength&c=${INVITE}`, { ctx: c, time: new Date(NOW.getTime() + 3 * 864e5) });
      await p2.click('[data-entry=go]'); await p2.waitForTimeout(400);
      const s2 = await S(p2), n2 = counts(s2);
      check('returning referral, three days later: exposure, landing and route each still once', kindN(n2, 'exposure') === 1 && kindN(n2, 'landing') === 1 && kindN(n2, 'route') === 1 && kindN(n2, 'consent') === 1, JSON.stringify({ n1, n2 }));
      check('…the remembered source (consent yes) is still only the channel', s2.acq?.src?.channel === 'invite' && !JSON.stringify(s2.acq).includes(INVITE.split('-')[1]));
      await c.close(); }

    // 9. Declined attribution: nothing remembered, no raw code anywhere, decision keys carry no code.
    { const { c, p } = await fresh(`/?go=meal&c=${INVITE}`);
      await p.click('[data-entry=go]'); await p.waitForTimeout(300);
      const s = await S(p), all = await p.evaluate(() => JSON.stringify(localStorage));
      check('declined attribution: consent no, no source kept, no raw code stored', counts(s)['consent|no|invite|guest'] === 1 && !s.acq.src && !all.includes(INVITE.split('-')[1]) && !all.includes(INVITE));
      await c.close(); }

    // 10. Offline completion, then back online: counted once, nothing uploaded.
    { const { c, p } = await fresh('/?go=meal&c=v-squat01', { init: () => { window.__on = false; Object.defineProperty(navigator, 'onLine', { get: () => window.__on }); } });
      await p.click('[data-entry=go]'); await p.waitForTimeout(300);
      const n1 = counts(await S(p));
      await p.evaluate(() => { window.__on = true; window.dispatchEvent(new Event('online')); document.dispatchEvent(new Event('visibilitychange')); });
      await p.click('body'); await p.clock.runFor(2000); await p.waitForTimeout(200);
      const n2 = counts(await S(p));
      check('offline Continue then back online: one landing, one route, unchanged after reconnecting', kindN(n1, 'route') === 1 && kindN(n1, 'landing') === 1 && JSON.stringify(n1) === JSON.stringify(n2), JSON.stringify({ n1, n2 }));
      check('…and no acquisition request leaves the phone', !reqs.some(u => /acq|funnel|events/i.test(u)), reqs.join(' '));
      await c.close(); }

    // 11. Account switching on a shared phone: a different person's choice is their own decision; the same person's
    //     repeat is not.
    { const { c, p } = await fresh('/');
      await p.evaluate(() => { window.__shred.S.ownerUid = 'acct-A'; });
      await p.click('#obMake'); await p.waitForTimeout(150);
      await goBack(p); await p.click('#obMake'); await p.waitForTimeout(150);
      const nA = counts(await S(p));
      await p.evaluate(() => { window.__shred.S.ownerUid = 'acct-B'; });
      await goBack(p); await p.click('#obMake'); await p.waitForTimeout(150);
      const s = await S(p), nB = counts(s), raw = await p.evaluate(() => localStorage.getItem('shred_qk_v1'));
      check('account A taps "Build my plan" twice: one route', kindN(nA, 'route') === 1, JSON.stringify(nA));
      check('account B on the same phone: its own decision counts', kindN(nB, 'route') === 2, JSON.stringify(nB));
      // (S.acq.by, the funnel's owner on this phone, predates this change and is local only; the decision ids are hashed.)
      check('…no account ID in the decision ids or the counts', !JSON.stringify({ once: s.acq.once, days: s.acq.days }).includes('acct-') && Object.keys(s.acq.once || {}).length === 2, JSON.stringify(s.acq.once));
      await c.close(); }

    // 12. First-screen starts without a link: one route each, the meal shortcut once however often it is tapped.
    { const { c, p } = await fresh('/');
      await p.click('#obExplore');
      await p.evaluate(() => { const m = document.querySelector('#qkStartMeal'); m.click(); });
      await goBack(p); await p.click('#obExplore'); await p.evaluate(() => document.querySelector('#qkStartMeal').click());
      const n = counts(await S(p));
      check('first screen: "Try something now" once and the meal shortcut once, each one route', n['route|try|-|guest'] === 1 && n['route|meal|-|guest'] === 1 && kindN(n, 'route') === 2, JSON.stringify(n));
      await c.close(); }
  } catch (e) { fails++; console.log('FAIL crashed: ' + e.message); }
  const real = errs.filter(e => !/ResizeObserver|Failed to fetch|NetworkError|Load failed/.test(e));
  check('no page errors', !real.length, real.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'acquisition decisions: all pass');
  process.exit(fails ? 1 : 0);
})();
