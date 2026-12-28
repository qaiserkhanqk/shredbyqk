// 26 Dec 2026, deliberate (QK: "all scores on the home page, Longevity is the assessments, extremely simple"): the assessments are tiles at the top of Longevity (#lgAssess), so nothing has to be opened first.
// QK's iPhone test, 11 Dec 2026: Training shows only the programme the person picked; a hybrid week shows on Training;
// picking another programme replaces the old one; Longevity → Body composition opens body composition (not the food
// log); the fingertip HRV result explains RMSSD and no longer says the camera "reads HRV a little high".
// Run: NODE_PATH=<playwright> node tests/phonefix-ui.cjs
const { launch, finishSignUp, fixClock } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };

// A steady fingertip through the native PulseCamera plugin, 10× faster than real time (as tests/pulse-native.cjs).
function fakeNative() {
  const speed = 10, fps = 240; let timer = 0, cb = null, simT = 1000, ibi = 0.9, next = 1000.5, prev = 1000;
  const sample = () => { simT += 1 / fps; while (simT >= next) { prev = next; ibi = 0.9 + 0.04 * Math.sin(next * 1.3) + (Math.random() - 0.5) * 0.02; next += ibi; }
    const ph = (simT - prev) / ibi, pulse = Math.exp(-((ph - 0.15) ** 2) / 0.01) + 0.4 * Math.exp(-((ph - 0.45) ** 2) / 0.02), n = () => (Math.random() - 0.5) * 0.3;
    return { r: 200 - 3 * pulse + n(), g: 40 - 0.8 * pulse + n(), b: 25 + n() }; };
  const PulseCamera = {
    async start() { clearInterval(timer); timer = setInterval(() => { const d = { t: [], r: [], g: [], b: [] }; for (let i = 0; i < fps / 4; i++) { const s = sample(); d.t.push(simT); d.r.push(s.r); d.g.push(s.g); d.b.push(s.b); } cb?.(d); }, 1000 / (4 * speed)); return { fps: 240, torch: true }; },
    async stop() { clearInterval(timer); cb = null; }, async lock() {}, async unlock() {}, async torchLevel(o) { return { torchLevel: o.level }; },
    async addListener(ev, fn) { cb = fn; return { remove: async () => { cb = null; } }; }, async removeAllListeners() { cb = null; },
  };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { PulseCamera } };
}

(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const ctx = async (init) => { const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await fixClock(c); // 18 Dec 2026 (brief §8): every context starts at the same moment, whatever today is
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    if (init) await c.addInitScript(init);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); return p; };
  try {
    const p = await ctx();
    await p.goto('https://shred.local/'); await finishSignUp(p); await p.waitForTimeout(600);
    const seed = async fn => { await p.evaluate(`(() => { const S = window.__shred.S; (${fn})(S); localStorage.setItem('shred_qk_v1', JSON.stringify(S)); })()`); await p.reload(); await p.waitForTimeout(1000); };
    const train = async () => { await p.evaluate(() => document.querySelector('.tabs [data-tab=train]').click()); await p.waitForTimeout(500); };
    const vis = sel => p.isVisible(sel).catch(() => false);
    const progCards = async () => { const out = []; for (const s of ['#athleteTools', '#rehabTools', '#hybridLine', '#painLine', '#perfLine', '#hyTrainLine']) if (await p.isVisible(s)) out.push(s); return out; };
    // isVisible, not offsetWidth: Chromium lays out the inside of a closed <details> (content-visibility), so a size proves nothing.

    // 1. A general gym user: only the gym programme, nothing about sport, hybrid, athletes or rehab.
    await seed(S => { Object.assign(S.profile, { goal: 'muscle', area: 'physical', focus: 'train', also: [] }); S.program = { id: 'hypertrophyLab', start: Date.now() - 3 * 864e5, blockStart: Date.now() - 3 * 864e5, block: 1, log: [] }; delete S.hybrid; delete S.trainPick; S.rehab = {}; S.athlete = { sport: 'cricket', role: 'spin', phase: 'in' }; });
    await train();
    check('gym user: Training shows their gym programme', await vis('#progLine') && /Hypertrophy|programme/i.test(await p.textContent('#progHero')), await p.textContent('#progHero'));
    let shown = await progCards();
    check('gym user: no sport, hybrid, athlete or rehab cards on Training', shown.length === 0, shown.join(', '));
    await p.evaluate(() => { const d = document.querySelector('#trainRest'); if (d) d.open = true; }); // 27 Dec 2026, deliberate (QK: simplify Training): where you train, tools and changing programme sit under one "More"
    check('…the other programme types sit behind one closed "Other programmes" fold', await vis('#progSwitch > summary') && !(await p.evaluate(() => document.querySelector('#progSwitch').open)) && (await p.$$('#train details#progSwitch')).length === 1);
    await p.click('#progSwitch > summary'); await p.waitForTimeout(150);
    check('…opening it offers hybrid and rehab, not the gym programme they already have, and no Performance lab (athletes only)', await vis('#hybridLine') && !(await vis('#perfLabBtn')) && await vis('#painLine') && !(await vis('#pickGym')));
    check('no "accurate" or "validated" wording on Training', !/\b(accurate|validated)\b/i.test(await p.textContent('#train')));

    // 2. A hybrid user: their hybrid week on Training, even with a sport plan picked earlier (QK's phone).
    await seed(S => { Object.assign(S.profile, { goal: 'muscle', area: 'performance', also: [] }); S.athlete = { sport: 'cricket', role: 'spin', phase: 'in' };
      S.program = { id: 'ath-cricket-spin-in', start: Date.now() - 6 * 864e5, blockStart: Date.now() - 6 * 864e5, block: 1, log: [] }; delete S.trainPick; S.rehab = {};
      S.hybrid = { startedAt: Date.now() - 864e5, run: { goal: 'k10', days: 3 }, side: { kind: 'gym', goal: 'general', days: 2, practiceDays: [1, 3], matchDay: 5 }, priority: 'balanced' }; });
    await train(); await p.waitForSelector('#hyTrainWeek', { timeout: 4000 }).catch(() => {});
    const hero = await p.textContent('#progHero');
    check('hybrid user: Training shows the hybrid week as their programme', /Hybrid athlete/.test(hero) && (await p.$$('#hyTrainWeek .hy-hero-day')).length === 7, hero.slice(0, 200));
    check('…not the earlier cricket plan', !/cricket|in-season/i.test(hero) && !(await vis('#nextCard')) && !(await vis('#trainCal')), hero.slice(0, 120));
    shown = await progCards();
    check('…and no sport or rehab cards with it', shown.join() === '#hyTrainLine', shown.join(', '));
    // QK 2026-12-12 ("where is the workout?"): today's hybrid gym session starts the normal workout.
    // 18 Dec 2026 (brief §8): this used to pick the gym day from the week as adjusted for the REAL today, then fake
    // Date.prototype.getDay, so the adjusted week (and the result) changed with the weekday the suite ran on. Now the
    // page clock is moved to each of the next seven days in turn and the first day whose own adjusted week has a gym
    // session is used, then the clock goes back.
    const t0 = await p.evaluate(() => Date.now()); let gymDay = false;
    for (let i = 0; i < 7; i++) {
      await p.clock.setSystemTime(new Date(t0 + i * 864e5));
      const has = await p.evaluate(async () => { const m = await import('/js/hybrid-ui.js'); const { w } = m.currentWeek(), td = (new Date().getDay() + 6) % 7; return !!w.days.find(x => x.dow === td)?.items.some(s => s.kind === 'gym' && s.items?.length); });
      if (!has) continue;
      gymDay = true;
      await p.evaluate(() => { document.querySelector('.tabs [data-tab=today]').click(); document.querySelector('.tabs [data-tab=train]').click(); });
      await p.waitForSelector('#hyStartGym', { timeout: 4000 }).catch(() => {});
      check('hybrid gym day: Training has a Start button for today\'s workout', await vis('#hyStartGym'));
      if (await vis('#hyStartGym')) {
        await p.click('#hyStartGym'); await p.waitForTimeout(600);
        check('...and it opens today\'s workout with the hybrid gym session in it', await vis('#rsheet') && /Hybrid athlete/.test(await p.textContent('#rsheetTitle')) && (await p.$$('#planRows > *')).length > 0, await p.textContent('#rsheetTitle').catch(() => ''));
        await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      }
      break;
    }
    check('the hybrid week has a gym day within the next seven days (so the check above ran)', gymDay);
    await p.clock.setSystemTime(new Date(t0 + 1000));
    // Home's workout card reads the same programme (coordinator 2026-12-11): today's hybrid session, not the gym or cricket plan.
    const hyToday = (hero.match(/today: ([^\n·]+?)(?:\s{2,}|\n|$)/) || [])[1]?.replace(/[›\u203a]/g, '').trim() || '';
    await p.evaluate(() => document.querySelector('.tabs [data-tab=today]').click()); await p.waitForTimeout(600);
    const hw = (await p.textContent('#homeWorkout')).replace(/\s+/g, ' ');
    check('hybrid user: Home names today\'s hybrid session, not the cricket plan', /Hybrid athlete · week \d/.test(hw) && !/cricket|spin/i.test(hw)
      && (hyToday === 'rest' ? /Rest day/.test(hw) : hyToday.split(' + ').every(t => hw.includes(t))), `${hw} | today: ${hyToday}`);
    await train();
    await p.click('#hyTrainLine'); await p.waitForTimeout(500);
    check('tapping it opens the hybrid week', await vis('#hyWeekCard'));

    // 3. Switching programme replaces the old one: hybrid → gym programme.
    await train(); await p.evaluate(() => { document.querySelector('#trainRest').open = true; }); await p.click('#progSwitch > summary'); await p.waitForTimeout(150);
    check('a hybrid user can go back to a gym programme from the fold', await vis('#pickGym') && !(await vis('#hybridLine')));
    await p.click('#pickGym'); await p.waitForTimeout(500); await p.click('#pickGymGo'); await p.waitForTimeout(700);
    let st = await p.evaluate(() => ({ kind: document.querySelector('#train').dataset.kind, prog: window.__shred.S.program?.id, hero: document.querySelector('#progHero').textContent }));
    check('picking the gym programme makes it the one on Training; the hybrid week stops showing', st.kind === 'gym' && !/^ath-/.test(st.prog) && !/Hybrid athlete/.test(st.hero) && !(await vis('#hyTrainWeek')), JSON.stringify(st).slice(0, 200));
    check('…and the sport tools go with the old sport plan', !(await vis('#athleteTools')));
    await p.evaluate(() => { document.querySelector('#trainRest').open = true; }); await p.click('#progSwitch > summary').catch(() => {}); await p.waitForTimeout(150);
    if (!(await p.evaluate(() => document.querySelector('#progSwitch').open))) { await p.click('#progSwitch > summary'); await p.waitForTimeout(150); }
    await p.click('#hybridLine'); await p.waitForTimeout(500); await train(); await p.waitForSelector('#hyTrainWeek', { timeout: 4000 }).catch(() => {});
    check('picking Hybrid athlete again brings the hybrid week back in place of the gym programme', await vis('#hyTrainWeek') && !(await vis('#progLine')));
    await p.reload(); await p.waitForTimeout(1000); await train(); await p.waitForSelector('#hyTrainWeek', { timeout: 4000 }).catch(() => {});
    check('…and it stays the programme after a reload', await vis('#hyTrainWeek'));

    // Rehab only with an active plan.
    await seed(S => { delete S.hybrid; delete S.trainPick; Object.assign(S.profile, { goal: 'muscle', area: 'physical', also: ['rehab'] }); S.program = { id: 'hypertrophyLab', start: Date.now(), blockStart: Date.now(), block: 1, log: [] }; S.rehab = {}; });
    await train();
    check('no rehab plan: no Rehab section on Training, even with "also rehab" in Profile', !(await vis('#rehabTools')));

    // 4. Longevity → Body composition opens body composition.
    await seed(S => { S.food = S.food || {}; S.food.weights = [{ at: Date.now() - 20 * 864e5, kg: 82 }, { at: Date.now() - 864e5, kg: 80.6 }]; S.scans = [{ at: Date.now() - 2 * 864e5, bf: 19.8, weight: 80.8, waistCm: 86 }]; });
    await p.evaluate(() => document.querySelector('.tabs [data-tab=longevity]').click()); await p.waitForTimeout(700);
    // 27 Dec 2026, deliberate (QK: way too crowded): this tile sits in the row called "More checks".
    await p.click('#lgMore > summary'); await p.waitForTimeout(200); check('Longevity has the Body composition tile', await vis('#lgBio [data-bio=body]')); await p.click('#lgBio [data-bio=body]'); await p.waitForTimeout(700);
    const on = await p.evaluate(() => document.querySelector('.screen.on')?.id), bc = (await p.textContent('#bodycomp').catch(() => '')) || '';
    check('tapping it opens the body composition screen, not the food log', on === 'bodycomp' && !(await vis('#food')), on);
    check('…showing weight, body fat, fat-free mass, waist and a trend', /80\.6/.test(bc) && /19\.8/.test(bc) && /Fat-free mass/.test(bc) && /64\.8/.test(bc) && /86/.test(bc) && /Down 1\.4 kg over 19 days/.test(bc), bc.replace(/\s+/g, ' ').slice(0, 300));
    check('…with a way back to Longevity', /Longevity/.test(await p.textContent('#bodycomp > .back')));
    check('…and no grades or diagnosis words', !/\b(diagnos(e|is)|healthy|unhealthy|obese|accurate|validated)\b/i.test(bc.replace('Not a diagnosis', '')));
    const tiles = await p.evaluate(() => [...document.querySelectorAll('#lgBio .bio-tile[data-go]')].map(b => [b.dataset.bio, b.dataset.go]));
    // 18 Dec 2026: the Longevity clinic layout (a0d793bb) added the brain check and senses tiles, each with its own screen.
    // 19 Dec 2026: the gut tile (merged with the twin/sources work) opens its own #gut screen.
    const want = { fitage: 'fitage', heart: 'vitals', skin: 'skin', hair: 'hair', bloods: 'bloods', body: 'bodycomp', family: 'family', braincheck: 'braincheck', senses: 'senses', gut: 'gut', genes: 'genes' }; // 23 Dec 2026: the Genes tile opens its guide (js/genes-ui.js); it was a dead tile
    check('every Longevity tile goes where its label says', tiles.every(([k, g]) => want[k] === g), JSON.stringify(tiles));

    // 5. HRV result: RMSSD explained; the removed sentence is gone.
    const q = await ctx(fakeNative);
    await q.goto('https://shred.local/'); await finishSignUp(q);
    await q.evaluate(() => document.querySelector('#vHrv').click());
    const got = await q.waitForSelector('#mResult:not([hidden])', { timeout: 25000 }).then(() => true).catch(() => false);
    const what = got ? await q.textContent('#mWhat') : '';
    check('HRV result explains RMSSD in plain words', got && /RMSSD: how much the gap between heartbeats varies/.test(what) && /Higher usually means better recovered/.test(what) && /your own readings/.test(what), what);
    check('…and no longer says the camera reads HRV a little high', got && !/a little high/i.test(what) && !/only compares it with your own readings/.test(what), what);
    check('…no "accurate" or "validated" claim', !/\b(accurate|validated)\b/i.test(what));
  } catch (e) { check('suite ran', false, e.stack); }
  check('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(`\n${count - fails}/${count} passed`);
  process.exit(fails ? 1 : 0);
})();
