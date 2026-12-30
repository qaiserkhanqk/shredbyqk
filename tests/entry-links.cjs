// The two starts, campaign links and the optional invitation on screen (owner's brief §3, 17 Dec 2026).
// docs/launch/link-contract.md. Run: node tests/entry-links.cjs   (AXE_PATH=…/axe.min.js for the accessibility check)
const { launch, withUrdu } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let AXE = process.env.AXE_PATH; try { AXE ||= require.resolve('axe-core/axe.min.js'); } catch {}
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const NOW = new Date('2026-12-17T14:00:00+04:00');
const INVITE = `m${Math.floor(NOW.getTime() / 864e5).toString(36)}-abcdef`; // a member's invitation made today
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  async function fresh(url = '/', { w = 390, h = 844, tz = 'Asia/Dubai', time = NOW, init = null, urdu = false } = {}) {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: w, height: h }, timezoneId: tz });
    await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    if (urdu) await withUrdu(c);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    if (init) await p.addInitScript(init);
    await p.clock.install({ time });
    await p.goto('https://shred.local' + url); await p.waitForTimeout(500); return { c, p };
  }
  const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
  const counts = s => Object.values(s.acq?.days || {}).reduce((o, d) => { for (const [k, n] of Object.entries(d)) o[k] = (o[k] || 0) + n; return o; }, {});
  const sheetText = p => p.textContent('#entrySheet').catch(() => '');
  try {
    // 1. The two starts on the first screen, with sign-in kept.
    { const { c, p } = await fresh();
      check('first screen: "Try something now" and "Build my plan", sign-in still there', /Try something now/.test(await p.textContent('#obExplore')) && /Build my plan/.test(await p.textContent('#obMake')) && await p.isVisible('#obSignIn'));
      await p.click('#obExplore');
      check('Try something now opens the strength, quiet break and movement choices', await p.isVisible('#qkStart') && await p.isVisible('[data-qs-intent=strength]') && await p.isVisible('[data-qs-intent=quiet]') && await p.isVisible('[data-qs-intent=move]'));
      check('…plus one meal, with no weight asked', await p.isVisible('#qkStartMeal') && !(await p.isVisible('#obWeight')));
      await p.click('#qkStartMeal'); await p.waitForTimeout(400);
      check('Log one meal opens Nutrition, no sign-up', !(await p.isVisible('#welcome')) && (await p.evaluate(() => document.querySelector('.screen.on')?.id)) === 'food');
      const s = await S(p);
      check('the start is counted as a route, nothing else about the person', counts(s)['route|meal|-|guest'] === 1 && !JSON.stringify(s.acq).match(/@|uid/), JSON.stringify(counts(s)));
      // 18 Dec 2026 (V300 audit, Phase 3): the meal shortcut is a quick start in the shared lifecycle record, and a
      // genuine meal afterwards is one activation. Before the fix all four of these were empty.
      const ms = s.measure?.milestones || {};
      check('Log one meal is a start: first_start, quick_start and the meal quick start are recorded', ms.first_start > 0 && ms.quick_start === ms.first_start && s.measure?.quickStart?.meal === ms.first_start, JSON.stringify(s.measure || null));
      check('…choosing it is not an activation (no success yet)', !counts(s)['success|-|-|guest']);
      await p.evaluate(() => { const S = window.__shred.S; (S.food ||= {}).log ||= []; S.food.log.push({ id: 'g1', at: Date.now(), meal: 'Lunch', source: 'search', ref: { t: 'dish', i: 4 }, kcal: 500 }); });
      await p.click('body'); await p.clock.runFor(1200); await p.waitForTimeout(100);
      const life = await p.evaluate(async () => { const U = await import('/js/usage.js'); const S = window.__shred.S; return { L: U.lifecycle(S), m: U.cohortMember(S) }; });
      const s2 = await S(p);
      check('a genuine guest meal: one acquisition success, first_action set, a cohort member', counts(s2)['success|-|-|guest'] === 1 && life.L.first_action > 0 && !!life.m && life.m.firstActionAt === life.L.first_action, JSON.stringify({ n: counts(s2), life }));
      await p.click('body'); await p.clock.runFor(1200); await p.waitForTimeout(100);
      check('…and it is not counted twice', counts(await S(p))['success|-|-|guest'] === 1);
      await c.close(); }
    { const { c, p } = await fresh();
      await p.click('#obMake');
      check('Build my plan opens the sign-up ("A little about you")', await p.isVisible('#obAbout'));
      check('…and the owner-scoped sign-up draft starts as before', !!(await p.evaluate(() => localStorage.getItem('shred_signup_draft'))));
      await c.close(); }

    // 2. A member's invitation link: preview first, the address bar cleaned, safety asked once, then a short session.
    { const { c, p } = await fresh(`/?go=strength&c=${INVITE}`);
      const t = await sheetText(p);
      check('invite link: a preview of the real destination opens first', await p.isVisible('#entrySheet') && /A short strength session/.test(t) && /Someone invited you/.test(t), t);
      check('…the address bar no longer carries the code', !(await p.evaluate(() => location.search)), await p.evaluate(() => location.href));
      check('…remembering the link is optional and off', await p.isVisible('#entryRemember') && !(await p.isChecked('#entryRemember')));
      if (AXE) { await p.addScriptTag({ path: AXE }); const v = await p.evaluate(async () => (await axe.run('#entrySheet')).violations.filter(x => ['critical', 'serious'].includes(x.impact)).map(x => x.id)); check('preview has no serious accessibility problems', !v.length, v.join()); }
      else check('axe-core available (set AXE_PATH)', false, 'axe-core missing');
      await p.click('[data-entry=go]');
      check('strength from a link asks the short safety question first', await p.isVisible('#entrySafetyQ'));
      await p.click('[data-entry=safe]'); await p.waitForTimeout(600);
      check('then the short session is set for today and Home opens', !(await p.isVisible('#welcome')) && !(await p.isVisible('#entrySheet')));
      let s = await S(p), n = counts(s);
      check('exposure, landing, route and consent (no) counted under "invite"', n['exposure|-|invite|guest'] === 1 && n['landing|-|invite|guest'] === 1 && n['route|strength|invite|guest'] === 1 && n['consent|no|invite|guest'] === 1, JSON.stringify(n));
      check('without permission no source is kept', !s.acq.src);
      check('the code itself is kept only to spot a repeat, never in the counts', !JSON.stringify(s.acq.days).includes(INVITE));
      check('…and declined, the raw code is not stored anywhere on the phone (18 Dec 2026)', !(await p.evaluate(() => JSON.stringify(localStorage))).includes(INVITE.split('-')[1]));
      // Repeated: the same link again shows the preview but is not counted twice.
      await p.goto(`https://shred.local/?go=strength&c=${INVITE}`); await p.waitForTimeout(500);
      s = await S(p); n = counts(s);
      check('repeated link: preview again, exposure still counted once', await p.isVisible('#entrySheet') && n['exposure|-|invite|guest'] === 1, JSON.stringify(n));
      // A returning client: the link does not replace their plan.
      await p.click('[data-entry=close]');
      check('Not now closes it and changes nothing', !(await p.isVisible('#entrySheet')));
      await c.close(); }
    { const { c, p } = await fresh();
      await signUp(p, { route: 'physical' }); await p.waitForTimeout(400);
      const before = JSON.stringify((await S(p)).program);
      await p.goto('https://shred.local/?go=plan&c=v-squat01'); await p.waitForTimeout(500);
      check('returning client: asked before replacing the plan, Keep first', await p.isVisible('[data-entry=keep]') && await p.isVisible('[data-entry=rebuild]') && /Keep or build a new one|Keep it, or build a new one/.test(await sheetText(p)));
      await p.click('[data-entry=keep]'); await p.waitForTimeout(300);
      check('Keep my plan leaves the plan exactly as it was', JSON.stringify((await S(p)).program) === before && !(await p.isVisible('#welcome')));
      await c.close(); }

    // 3. Invalid, sensitive, offline and preview-only links.
    { const { c, p } = await fresh('/?go=nowhere&c=v-x');
      check('invalid link: says it was not recognised, nothing starts', /recognised/.test(await sheetText(p)) && !(await p.isVisible('[data-entry=go]')));
      await c.close(); }
    { const { c, p } = await fresh('/?go=try&c=v-squat01&member_id=zq-member-991&symptoms=knee%20pain&coach=QK7F3A');
      // 28 Dec 2026: the number was a bare 991, which the app's own random ids can contain by chance. Now a value only the link
      // could bring, and the names of the extras are looked for too.
      const all = await p.evaluate(() => JSON.stringify(localStorage));
      check('sensitive extras: removed, not kept, the preview says so', /removed and not kept/.test(await sheetText(p)) && !/zq-member|member_id|symptoms|knee|QK7F3A/i.test(all) && !(await p.isVisible('#entryRemember')));
      await c.close(); }
    { const { c, p } = await fresh('/?go=calm&c=v-squat01', { init: () => Object.defineProperty(navigator, 'onLine', { get: () => false }) });
      check('offline link: preview still opens and says nothing changes', /offline/i.test(await sheetText(p)));
      await c.close(); }
    { const { c, p } = await fresh('/#link-preview?go=meal&c=v-squat01');
      check('local preview route: shows the card and records nothing', /Preview only/.test(await sheetText(p)) && /Log one meal/.test(await sheetText(p)) && !(await S(p)).acq);
      await c.close(); }

    { const { c, p } = await fresh('/?go=try&l=ur'); // as it ships: an old Urdu link opens in English, left to right
      check('Urdu paused: an Urdu link opens in English', /Try something now/.test(await sheetText(p)) && !(await p.evaluate(() => !!document.querySelector('#entrySheet [dir=rtl]'))));
      await c.close(); }
    // 4. Pakistan and UAE: Urdu and Roman Urdu on a small screen; Karachi (UTC+5) vs Dubai (UTC+4) day keys.
    for (const [l, re] of [['ur', /ابھی کچھ آزمائیں/], ['roman', /Abhi kuch try karein/], ['en', /Try something now/]]) {
      const { c, p } = await fresh(`/?go=try&l=${l}`, { w: 320, h: 568, urdu: l !== 'en' }); // 31 Dec 2026: Urdu ships paused (js/urdu-pause.js), so it is switched on for its own two checks
      const fit = await p.evaluate(() => { const s = document.querySelector('.entry-sheet'); return s && s.scrollWidth <= s.clientWidth + 1 && s.getBoundingClientRect().right <= innerWidth + 1; });
      check(`${l}: preview text at 320 px wide, no sideways scroll`, re.test(await sheetText(p)) && fit);
      if (l === 'ur') check('Urdu preview reads right to left', await p.evaluate(() => !!document.querySelector('#entrySheet [dir=rtl]')));
      await c.close();
    }
    const edge = new Date('2026-12-16T19:30:00Z'); // 00:30 on the 17th in Karachi, 23:30 on the 16th in Dubai
    const days = [];
    for (const tz of ['Asia/Karachi', 'Asia/Dubai']) {
      const { c, p } = await fresh(`/?go=calm&c=v-squat01`, { tz, time: edge });
      days.push(Object.keys((await S(p)).acq?.days || {}).join());
      await c.close();
    }
    check('the same instant counts on 17 Dec in Karachi and 16 Dec in Dubai', days[0] === '2026-12-17' && days[1] === '2026-12-16', days.join(' / '));

    // 5. The optional invitation after a workout: editable, native share, cancel records nothing; never in distress.
    { const { c, p } = await fresh('/', { init: () => { window.__shareCalls = 0; navigator.share = async () => { window.__shareCalls++; const e = new Error('cancel'); e.name = 'AbortError'; throw e; }; } });
      await signUp(p, { route: 'physical' }); await p.waitForTimeout(300);
      // 18 Dec 2026 (V300 audit, Phase 3): no public https address configured (the shipped default), or a localhost,
      // device-only or capacitor one: no invitation, and the day's offer is not used up.
      const off = await p.evaluate(async () => {
        document.querySelector('#done').hidden = false; const m = await import('/js/entry-ui.js'), L = await import('/js/entry-links.js'), out = [];
        for (const b of ['', 'capacitor://localhost', 'https://localhost', 'http://shred.example.com', 'https://shred.local']) { L.ENTRY.publicBase = b; out.push(m.offerAfterDone({}) === false && !document.querySelector('#inviteFold') && !window.__shred.S.acqShareAt); }
        L.ENTRY.publicBase = 'https://shred.example.com/'; return out;
      });
      check('no valid public address: no invitation and no cooldown recorded (unset, capacitor, localhost, http, .local)', off.every(Boolean), JSON.stringify(off));
      const offered = await p.evaluate(async () => { const m = await import('/js/entry-ui.js'); return m.offerAfterDone({}); });
      check('after a real workout the invitation sits folded at the bottom', offered && await p.isVisible('#inviteFold') && !(await p.evaluate(() => document.querySelector('#inviteFold').open)));
      await p.click('#inviteFold summary');
      check('default words are generic and editable', (await p.inputValue('#inviteWords')) === 'Try a short session with me');
      await p.fill('#inviteWords', 'Come try this with me');
      const pv = await p.textContent('#invitePreviewText');
      check('the preview shows the edited words and a link with only go, c and l', /^Come try this with me\s*https:\/\/shred\.example\.com\/\?go=try&c=m[a-z0-9]+-[a-z0-9]{6}$/.test(pv.trim()), pv);
      check('…no member ID, coach code or results in the link', !/uid|coach|member|kg|score/i.test(pv.split('\n')[1] || pv));
      const before = JSON.stringify((await S(p)).acq || null);
      await p.click('#inviteShare'); await p.waitForTimeout(300);
      check('the phone\'s share sheet is used', (await p.evaluate(() => window.__shareCalls)) === 1);
      check('cancel: no "sent" message and no credit recorded', !/sent/i.test(await p.textContent('#toast').catch(() => '')) && JSON.stringify((await S(p)).acq || null) === before);
      await p.evaluate(() => document.querySelector('#inviteFold')?.remove());
      const again = await p.evaluate(async () => (await import('/js/entry-ui.js')).offerAfterDone({}));
      check('offered at most once a day', again === false);
      await c.close(); }
    { const { c, p } = await fresh();
      await signUp(p, { route: 'physical' }); await p.waitForTimeout(300);
      const r = await p.evaluate(async () => {
        const raw = JSON.parse(localStorage.getItem('shred_qk_v1')); const m = await import('/js/entry-ui.js');
        (await import('/js/entry-links.js')).ENTRY.publicBase = 'https://shred.example.com/'; // so only distress/pain can stop it
        const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        window.__shred.S.moodLog = [{ day, at: Date.now(), mood: 1 }]; const low = m.offerAfterDone({});
        window.__shred.S.moodLog = []; const adverse = m.offerAfterDone({ adverse: true });
        return { low, adverse, raw: !!raw };
      });
      check('no invitation on a very low mood day or after a session with pain flagged', r.low === false && r.adverse === false, JSON.stringify(r));
      await c.close(); }
  } catch (e) { fails++; console.log('FAIL crashed: ' + e.message); }
  const real = errs.filter(e => !/ResizeObserver|Failed to fetch|NetworkError|Load failed/.test(e));
  check('no page errors', !real.length, real.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'entry links: all pass');
  process.exit(fails ? 1 : 0);
})();
