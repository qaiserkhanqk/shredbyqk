// Home and navigation in the real app (QK final brief §4, 19 Dec 2026). Run: node tests/home-final-ui.cjs
// Checks: Home's order on screen (daily name first, then the score grid, My standing, today's priorities); the eight
// tiles, a dash for missing, one panel with source, time, reason, action and correction, focus kept on the tile; no
// permanent help card on Home and the Urdu line on Help; My standing (unlinked, joined, offline, another account);
// a quick-start member on a recovery day gets the Today card, never "Start workout"; Board from Home and bare Cycle
// Back; the left rail at 1024 px with the same five labelled destinations and state; 320/375/390/430 px, landscape,
// 200% text, RTL and high contrast with no sideways scroll and 44 px targets. SHOTS=1 saves screenshots under
// docs/review/final-2026-12-19/shots/home/.
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = process.env.SHRED_ROOT || path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'docs/review/final-2026-12-19/shots/home'), SHOTS = !!process.env.SHOTS;
const ONLY = process.env.ONLY || 'ABCDEF'; // e.g. ONLY=C runs only the recovery-day case
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const KEY = 'shred_qk_v1';
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 300)}`}`); if (!ok) fails++; };

(async () => {
  const b = await launch(), errs = [];
  async function open(width, height, { hour = 9, scale = 1, motion = 'no-preference', contrast = 'no-preference', rtl = false } = {}) {
    const c = await b.newContext({ viewport: { width, height }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai', reducedMotion: motion, forcedColors: contrast === 'more' ? 'active' : 'none' });
    await fixClock(c);
    await c.route('https://shred.local/**', r => {
      let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
      const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
    });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(h => { Date.prototype.getHours = function () { return h; }; }, hour);
    if (scale !== 1 || rtl) await p.addInitScript(([s, r]) => document.addEventListener('DOMContentLoaded', () => { if (s !== 1) document.documentElement.style.fontSize = `${s * 100}%`; if (r) document.documentElement.dir = 'rtl'; }), [scale, rtl]);
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    return { c, p };
  }
  const wait = (p, ms) => p.waitForTimeout(ms);
  const reopen = async (p, f) => {
    await p.evaluate(([K, src]) => { const S = JSON.parse(localStorage.getItem(K)); new Function('S', src)(S); localStorage.setItem(K, JSON.stringify(S)); }, [KEY, `(${f})(S)`]);
    await p.reload(); await wait(p, 1000); await p.evaluate(() => scrollTo(0, 0));
  };
  const toHome = async p => { await p.click('.tabs [data-tab=today]'); await wait(p, 600); await p.evaluate(() => scrollTo(0, 0)); };
  const shot = async (p, name) => { if (!SHOTS) return; fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: path.join(OUT, name) }); };
  const layout = p => p.evaluate(() => {
    const vis = el => !!el && !el.hidden && el.getBoundingClientRect().height > 0 && getComputedStyle(el).visibility !== 'hidden';
    const kids = [...document.querySelectorAll('#today > *')].filter(vis);
    const small = [...document.querySelectorAll('#today button, #today a, .tabs button')].filter(vis).filter(el => !el.closest('details:not([open]) > :not(summary)')).map(el => ({ el, r: el.getBoundingClientRect() })).filter(x => x.r.height < 43.5 && !x.el.closest('.hs-winlist, .faith-more, .ws-walk, .fb-ask')).map(x => `${x.el.id || x.el.className || x.el.tagName}:${Math.round(x.r.width)}x${Math.round(x.r.height)} "${x.el.textContent.trim().slice(0, 24)}"`);
    return { first: kids[0]?.id, order: kids.map(e => e.id).filter(Boolean), overflow: document.documentElement.scrollWidth - innerWidth, small };
  });

  try {
    /* ---- A. A new member at 390 × 844: order, tiles, panel, focus, help ---- */
    if (ONLY.includes('A')) {
      const { c, p } = await open(390, 844);
      await signUp(p, { route: 'physical', gender: 'woman', age: 31, name: 'Hana' }); await wait(p, 800);
      await toHome(p);
      const l = await layout(p);
      check('A1 the daily name of Allah is the first thing on Home', l.first === 'faithCard', l.order.join());
      // 19 Dec 2026 (QK client-journey brief §2 step 4): deliberate order change. Was: daily name, score grid, My standing,
      // then the primary card at index 3. Now: daily name, the date (the unnamed .hero), ONE primary card, then the compact
      // measures strip (#scoreCard); My standing stays hidden until asked for (see B0). The tile, panel and focus checks
      // below are unchanged; they open "All scores" first.
      const pri = l.order.indexOf('todayCard') >= 0 ? l.order.indexOf('todayCard') : l.order.indexOf('qkToday');
      check('A2 then the date and ONE primary card, with the measures strip after it and no standing until asked', pri === 1 && l.order.indexOf('scoreCard') > pri && !l.order.includes('homeStanding') && await p.evaluate(() => { const d = document.querySelector('#dateLine'), c = document.querySelector('#faithCard'); return !!d?.textContent && d.getBoundingClientRect().top > c.getBoundingClientRect().top; }), l.order.join());
      check('A3 one primary card', ['todayCard', 'qkToday'].filter(id => l.order.includes(id)).length === 1, l.order.join());
      await p.click('#hsAllBtn'); await wait(p, 250); // All scores: the eight tiles, one tap away
      check('A4 the Arabic name is marked Arabic and right-to-left', await p.evaluate(() => { const a = document.querySelector('#faithCard .ar'); return a?.getAttribute('dir') === 'rtl' && a?.getAttribute('lang') === 'ar'; }));
      const tiles = await p.$$eval('#scoreCard [data-score]', els => els.map(e => ({ k: e.dataset.score, label: e.getAttribute('aria-label'), text: e.textContent.replace(/\s+/g, ' ').trim(), h: Math.round(e.getBoundingClientRect().height) })));
      check('A5 eight score tiles in the brief\'s order', tiles.map(t => t.k).join() === 'health,nutrition,activity,workout,sleep,recovery,brain,fitness', tiles.map(t => t.k).join());
      check('A6 a new member sees dashes, never 0, and each tile says "no data" to a screen reader', tiles.every(t => /–/.test(t.text) && !/\b0\b/.test(t.text) && /no data yet|no estimate yet/.test(t.label)), JSON.stringify(tiles.slice(0, 3)));
      check('A7 Sleep is labelled as duration for screen readers', /Sleep duration/.test(tiles.find(t => t.k === 'sleep')?.label || ''));
      check('A8 every tile is at least 44 px tall', tiles.every(t => t.h >= 44), tiles.map(t => t.h).join());
      await p.focus('#scoreCard [data-score=sleep]'); await p.keyboard.press('Enter'); await wait(p, 250);
      const d = await p.evaluate(() => ({ text: document.querySelector('#hsTileDetail')?.innerText || '', hidden: document.querySelector('#hsTileDetail')?.hidden, exp: document.querySelector('#scoreCard [data-score=sleep]')?.getAttribute('aria-expanded'), focus: document.activeElement?.dataset?.score }));
      check('A9 a tile opens one panel: source, time window, reason, action and correction', !d.hidden && /From:/.test(d.text) && /Time:/.test(d.text) && /Something wrong\?/.test(d.text) && /Answer “How do you feel today\?”/.test(d.text), d.text);
      check('A10 the tile says it is expanded and keeps the focus after the update', d.exp === 'true' && d.focus === 'sleep', JSON.stringify(d));
      await p.click('#scoreCard [data-score=fitness]'); await wait(p, 250);
      const fa = await p.evaluate(() => document.querySelector('#hsTileDetail')?.innerText || '');
      /* 26 Dec 2026, deliberate (Longevity, js/scoreview.js): Fitness Age is now the nearest age group, and says what it cannot measure */ check('A11 Fitness Age is an estimate, given as the nearest age group; one panel at a time', /nearest age group for your estimated/.test(fa) && /cannot measure cellular age/.test(fa) && (await p.$$eval('#scoreCard [data-score][aria-expanded=true]', e => e.length)) === 1, fa); // 19 Dec 2026: tiles only; the open All scores link is expanded too
      await shot(p, 'after-390-tile-open.png');
      await p.click('#scoreCard [data-score=fitness]'); await wait(p, 200);
      check('A12 no permanent help card on Home', !(await p.$('#today #qkHelp')) && !/Get help now/.test(await p.textContent('#today')));
      await p.evaluate(() => scrollTo(0, 0)); await shot(p, 'after-390x844.png');
      await p.click('.tabs [data-tab=brain]'); await wait(p, 500);
      await p.click('#brain [data-go=help]'); await wait(p, 600);
      const ur = await p.evaluate(() => { const e = document.querySelector('#helpUr'); return { on: document.querySelector('.screen.on')?.id, t: e?.textContent || '', dir: e?.getAttribute('dir'), lang: e?.getAttribute('lang') }; });
      check('A13 Mind › Help now keeps the Urdu crisis line (right-to-left)', ur.on === 'help' && ur.t.length > 10 && ur.dir === 'rtl' && ur.lang === 'ur', JSON.stringify(ur));
      /* ---- B. My standing (on request since 19 Dec 2026: the link under the strip opens it) ---- */
      await toHome(p);
      check('B0 My standing is hidden until asked for; the link says what it is', await p.evaluate(() => document.querySelector('#homeStanding').hidden && /^My standing/.test(document.querySelector('#hsStandBtn')?.textContent || '')));
      await p.click('#hsStandBtn'); await wait(p, 250);
      const st = await p.evaluate(() => ({ state: document.querySelector('#homeStanding')?.dataset.state, text: document.querySelector('#homeStanding')?.innerText.replace(/\s+/g, ' ') || '' }));
      check('B1 not linked to a coach: My standing says not ranked and how to join; points labelled as points', st.state === 'unlinked' && /Not ranked/.test(st.text) && /points/.test(st.text) && /not health scores/.test(st.text), JSON.stringify(st));
      check('B2 the periods are labelled', /Week · /.test(st.text) && /Month · /.test(st.text), st.text);
      // Board from Home: Back returns to Home.
      await p.click('#homeStanding [data-board=week]'); await wait(p, 800);
      const bb = await p.evaluate(() => { const x = document.querySelector('#board > .back'); return { on: document.querySelector('.screen.on')?.id, text: x?.textContent.trim(), hidden: x?.hidden }; });
      check('B3 Home › leaderboard: Back says Home', bb.on === 'board' && bb.text === '‹ Home' && !bb.hidden, JSON.stringify(bb));
      await p.click('#board > .back'); await wait(p, 600);
      check('B4 …and returns to Home', await p.evaluate(() => document.querySelector('.screen.on')?.id) === 'today');
      // Joined, with a saved rank for this account and period; then offline; then another account's saved rank.
      const seed = S => {
        const now = Date.now(); S.profile.compConsent = 'named'; S.cloud = { ...(S.cloud || {}), coach: 'team' };
        const fmt = t => { const d = new Date(t + 4 * 3600e3); return d.toISOString().slice(0, 10); };
        const dub = new Date(now + 4 * 3600e3), dow = (dub.getUTCDay() + 6) % 7, mon = fmt(now - dow * 864e5);
        S.board = { week: { period: `W${mon}`, rank: 4, players: 30, score: 41, uid: null, coach: 'team', gap: '12 points behind #3.', at: now - 3600e3 } };
      };
      await reopen(p, seed);
      if (await p.$('#hsStandBtn[aria-expanded=false]')) { await p.click('#hsStandBtn'); await wait(p, 250); }
      const st2 = await p.evaluate(() => ({ state: document.querySelector('#homeStanding')?.dataset.state, text: document.querySelector('#homeStanding')?.innerText.replace(/\s+/g, ' ') || '' }));
      // No coach link on this phone (the test app has no server): a saved rank is never shown, and none is invented.
      // The joined, offline, stale and other-account states are checked as data in tests/home-order.test.mjs §4.
      check('B5 a saved rank without a coach link is not shown; no rank is invented', !/#4/.test(st2.text) && st2.state === 'unlinked', JSON.stringify(st2));
      await c.close();
    }

    /* ---- C. Quick-start member on a recovery day: no "Start workout" (defect reproduced 19 Dec 2026) ---- */
    if (ONLY.includes('C')) {
      const { c, p } = await open(375, 667, { hour: 10 });
      await signUp(p, { route: 'physical', gender: 'man', age: 34, name: 'Omar' }); await wait(p, 800);
      await reopen(p, S => {
        const now = Date.now(); S.profile.quickStart = now - 864e5; delete S.profile.fullSetup;
        S.qkToday = { day: new Date(now).toISOString().slice(0, 10), intent: 'strength', mins: 20 };
        S.readiness = [...(S.readiness || []), { at: now - 60e3, feel: 'rough', sleepQ: 8, fatigue: 8, stress: 8, soreness: 8, sleepH: 4 }];
        // 22 Dec 2026, expected behaviour changed (QK one-phone brief §5): a rough check-in by itself no longer turns the
        // day into a recovery day; it is offered and she taps "Make today easier". This scenario is that recovery day,
        // so her tap is part of it. The two checks below are unchanged. Before her tap the day stays her plan
        // (tests/onephone-dayone-ui.cjs checks that side).
        S.readyOffer = { day: new Date(now).toDateString(), at: now, via: 'home' };
      });
      await toHome(p);
      const h = await p.evaluate(() => {
        const vis = el => !!el && !el.hidden && el.getBoundingClientRect().height > 0;
        const lead = ['qkToday', 'todayCard'].filter(id => vis(document.getElementById(id)));
        const btns = [...document.querySelectorAll('#qkToday button, #todayCard button')].filter(vis).map(b => b.textContent.trim());
        return { lead, btns, eyebrow: document.querySelector('#tcEyebrow')?.textContent || '', line: document.querySelector('#tcLine')?.textContent || '' };
      });
      check('C1 recovery day, quick-start member: the Today card leads, not the quick-start card', h.lead.join() === 'todayCard', JSON.stringify(h));
      check('C2 …and nothing on the primary card offers a workout or a strength session', !h.btns.some(t => /start (today's )?workout|^start$|^strength/i.test(t)), JSON.stringify(h));
      await c.close();
    }

    /* ---- D. Bare Cycle Back (opened from a link, no trail) ---- */
    if (ONLY.includes('D')) {
      const { c, p } = await open(390, 844);
      await signUp(p, { route: 'physical', gender: 'woman', age: 29, name: 'Zara' }); await wait(p, 800);
      await p.evaluate(() => { const f = JSON.parse(localStorage.getItem('shred_flags_v2') || '{}'); f.cycleTracking = true; localStorage.setItem('shred_flags_v2', JSON.stringify(f)); });
      await p.reload(); await wait(p, 900);
      await p.evaluate(() => window.__shred.tab('cycle', 'link')); await wait(p, 900);
      const cb = await p.evaluate(() => { const x = document.querySelector('#cycle > .back'); return { on: document.querySelector('.screen.on')?.id, text: x?.textContent.trim(), hidden: x?.hidden }; });
      check('D1 Cycle opened from a link: Back is visible and names its destination', cb.on === 'cycle' && !cb.hidden && /^‹ (Home|Longevity|Me)$/.test(cb.text || ''), JSON.stringify(cb));
      await p.click('#cycle > .back'); await wait(p, 600);
      check('D2 …and it leaves Cycle', await p.evaluate(() => document.querySelector('.screen.on')?.id) !== 'cycle');
      await c.close();
    }

    /* ---- E. Wide screen: the left rail ---- */
    if (ONLY.includes('E')) {
      const { c, p } = await open(1024, 768);
      await signUp(p, { route: 'physical', gender: 'man', age: 40, name: 'Bilal' }); await wait(p, 800);
      await toHome(p);
      const r = await p.evaluate(() => {
        const nav = document.querySelector('.tabs nav'), rr = nav.getBoundingClientRect(), app = document.querySelector('.app').getBoundingClientRect();
        const btns = [...nav.querySelectorAll('button')].filter(b => !b.hidden && b.getBoundingClientRect().height > 0);
        return { x: Math.round(rr.left), w: Math.round(rr.width), h: Math.round(rr.height), vertical: btns.length > 1 && btns[1].getBoundingClientRect().top > btns[0].getBoundingClientRect().bottom - 1,
          labels: btns.map(b => b.textContent.trim()), cur: btns.filter(b => b.getAttribute('aria-current') === 'page').map(b => b.dataset.tab), navs: document.querySelectorAll('nav[aria-label="Main"]').length,
          clear: app.left >= rr.right, minH: Math.min(...btns.map(b => b.getBoundingClientRect().height)) };
      });
      check('E1 at 1024 px the five destinations are a labelled left rail', r.x < 40 && r.vertical && r.labels.join() === 'Training,Nutrition,Home,Longevity,Mind', JSON.stringify(r));
      check('E2 …with the same state (Home is the current page) and one navigation only', r.cur.join() === 'today' && r.navs === 1, JSON.stringify(r));
      check('E3 …clear of the content, 44 px targets', r.clear && r.minH >= 44, JSON.stringify(r));
      await p.click('.tabs [data-tab=longevity]'); await wait(p, 500);
      check('E4 …and switching keeps it in step', await p.evaluate(() => [...document.querySelectorAll('.tabs [aria-current=page]')].map(b => b.dataset.tab).join()) === 'longevity');
      await toHome(p); await shot(p, 'after-1024-rail.png');
      await c.close();
    }

    /* ---- F. Widths, short screens, landscape, 200% text, reduced motion, high contrast, RTL ---- */
    if (ONLY.includes('F')) for (const v of [
      { w: 320, h: 568, tag: '320x568' }, { w: 375, h: 667, tag: '375x667' }, { w: 390, h: 844, tag: '390x844' }, { w: 430, h: 932, tag: '430x932' },
      { w: 844, h: 390, tag: 'landscape-844x390' }, { w: 390, h: 844, scale: 2, tag: '390-200pc-text' }, { w: 390, h: 844, motion: 'reduce', contrast: 'more', tag: '390-contrast-motion' }, { w: 390, h: 844, rtl: true, tag: '390-rtl' },
    ]) {
      const { c, p } = await open(v.w, v.h, { scale: v.scale || 1, motion: v.motion, contrast: v.contrast, rtl: v.rtl });
      await signUp(p, { route: 'physical', gender: 'man', age: 30, name: 'Lee' }); await wait(p, 800);
      await toHome(p);
      const l = await layout(p);
      // 19 Dec 2026 (journey brief): was 'faithCard,scoreCard,homeStanding'. Now the daily name, one action, then the strip.
      check(`F ${v.tag}: daily name first, then one action, then the measures strip`, l.order[0] === 'faithCard' && ['todayCard', 'qkToday'].includes(l.order[1]) && l.order.indexOf('scoreCard') > 1 && !l.order.includes('homeStanding'), l.order.slice(0, 5).join());
      check(`F ${v.tag}: no sideways scroll`, l.overflow <= 1, String(l.overflow));
      check(`F ${v.tag}: Home and tab targets at least 44 px`, l.small.length === 0, l.small.slice(0, 4).join(' | '));
      if (!v.scale && v.h >= 800) check(`F ${v.tag}: the primary action is on the first screen`, await p.evaluate(h => { const b = [...document.querySelectorAll('#todayCard button.cta, #qkToday button.cta')].find(x => !x.hidden && x.getBoundingClientRect().height > 0); return !!b && b.getBoundingClientRect().bottom <= h - 56; }, v.h));
      if (['320x568', '375x667', '390x844', '430x932', 'landscape-844x390', '390-200pc-text', '390-rtl'].includes(v.tag)) await shot(p, `after-${v.tag}.png`);
      await c.close();
    }
    check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) { check('run completed', false, e.stack); }
  await b.close();
  console.log(fails ? `home-final-ui: ${fails} of ${n} failed` : `home-final-ui: all ${n} pass`); process.exit(fails ? 1 : 0);
})();
