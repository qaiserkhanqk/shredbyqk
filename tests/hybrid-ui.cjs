// Hybrid athlete in the real app: sign-up offer → setup → week → record a simulated run (mock GPS) → summary →
// privacy and progress. Run: node tests/hybrid-ui.cjs
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
// Mock geolocation: the test pushes fixes itself through window.__geo.fix(lat, lng, t).
const MOCK_GEO = () => {
  const subs = {}; let n = 0;
  const geo = { watchPosition(ok) { subs[++n] = ok; return n; }, clearWatch(id) { subs[id] = null; }, getCurrentPosition() {} };
  Object.defineProperty(navigator, 'geolocation', { value: geo, configurable: true });
  window.__geo = { fix(lat, lng, t, alt = 10) { for (const ok of Object.values(subs)) if (ok) ok({ timestamp: t, coords: { latitude: lat, longitude: lng, accuracy: 5, altitude: alt } }); } };
};
(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    await c.addInitScript(MOCK_GEO);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
    const text = async sel => (await p.textContent(sel)) || '';
    // complete brief 13 Dec 2026 §2: Welcome → about you → body → route ("Gym + running", the old "Hybrid athlete") →
    // usual week → hybrid's own week questions → food → optional health → plan. The route list now comes after the body step.
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await tap('#obMake'); await p.fill('#aboutName', 'Test'); await tap('#aboutYou [data-about=gender][data-val=man]'); await p.fill('#aboutYears', '30'); await tap('#aboutNext'); /* 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan. */ await tap('#obBodySkip');
    // complete brief 13 Dec 2026 §2: label "Hybrid athlete" became "Gym + running"; still right after the sport route.
    check('sign-up offers "Gym + running" on the route choice, right after sports performance', await p.isVisible('#obAreas #obHybrid') && /Gym \+ running/.test(await text('#obHybrid')) && await p.evaluate(() => document.querySelector('#obAreas [data-area=performance]').nextElementSibling?.id === 'obHybrid'));
    check('the goal step has no separate hybrid button any more', (await p.$$('#obGoal #obHybrid')).length === 0);
    await tap('#obHybrid');
    // complete brief 13 Dec 2026 §2: every route goes to the usual week next (was: straight to about you, which now comes first).
    check('hybrid skips the goal question (to the usual week), stored as physical health', await p.isVisible('#obLife') && !(await p.isVisible('#obGoal')) && await p.evaluate(() => window.__shred.S.profile.area === 'physical' && window.__shred.S.profile.focus === 'train'));
    check('choosing it sets the hybrid goal', await p.evaluate(() => window.__shred.S.profile.goal === 'hybrid'));
    await tap('#obLifeSkip');
    // complete brief 13 Dec 2026 §2: hybrid now has its own week questions (#obHybridQ) instead of the shared training
    // step, so the old "home shows the kit choices" check has no hybrid screen to run on; the body-goal and style rows
    // must still not appear.
    check('hybrid is asked its own week questions, without the body-goal or style rows', await p.isVisible('#obHybridQ') && await p.isVisible('#obRunGoal') && await p.isVisible('#obRunDays') && !(await p.isVisible('#obBodyQ')) && !(await p.isVisible('#obStyleQ')));
    await tap('#obHybridNext'); await tap('#obFoodSkip'); await tap('#obMindSkip'); /* 23 Dec 2026 (female brief, deliberate): the health step now comes before bloods */ await tap('#obHealth [data-hpc=none]'); await tap('#obHealth [data-hps=none]'); await tap('#obBloodsLater'); await tap('#obDone');
    await p.waitForTimeout(600);
    await p.evaluate(() => { window.__shred.S.profile.age = 30; });

    // Training tab entry → setup
    await p.evaluate(() => document.querySelector('[data-tab=train]')?.click()); await p.waitForTimeout(300);
    // A hybrid sign-up: the hybrid week is the programme on Training (QK 2026-12-11), so the entry is the programme card.
    await p.waitForSelector('#hyTrainLine', { timeout: 4000 }).catch(() => {});
    // complete brief 13 Dec 2026 §2: "Use my plan" now saves the hybrid week chosen at sign-up, so Training shows that
    // week (was: a card asking to build it) and the hybrid screen opens on the week; the setup is one Edit away.
    check('the Training tab shows the hybrid programme card with the week from sign-up', await p.isVisible('#hyTrainLine') && /HYBRID ATHLETE|Hybrid athlete/i.test(await text('#progHero')) && !/Build your hybrid week/.test(await text('#progHero')), (await text('#progHero')).slice(0, 120));
    await tap('#hyTrainLine'); await p.waitForSelector('#hyWeek .hy-day', { timeout: 4000 }).catch(() => {});
    check('the hybrid screen opens on the saved week', (await p.$$('#hyWeek .hy-day')).length === 7 && await p.isVisible('#hyEdit'));
    await tap('#hyEdit'); await p.waitForSelector('#hySetup', { timeout: 4000 }).catch(() => {});
    check('Edit opens the setup', await p.isVisible('#hySetup'));
    await p.selectOption('#hyRunGoal', 'half'); await p.selectOption('#hyRunDays', '4');
    await p.selectOption('#hyGymGoal', 'strength'); await p.selectOption('#hyGymDays', '3'); await p.selectOption('#hyPriority', 'run');
    await tap('#hySave'); await p.waitForTimeout(300);
    // complete brief 13 Dec 2026 section 4: sign-up saved 5 active days with no doubles, so 4 runs + 3 gym cannot fit. The
    // setup now stays open with the solver's explanation and one-tap fixes, instead of saving an all-rest week.
    check('a week that cannot fit is explained, with fixes, and not saved', await p.isVisible('#hySaveConflict') && (await p.$$('#hySaveConflict [data-hychoice]')).length > 0 && await p.evaluate(() => window.__shred.S.hybrid.side.goal !== 'strength'), await text('#hySaveConflict').catch(() => ''));
    await tap('#hySaveConflict [data-hychoice="0"]'); await p.waitForTimeout(300);
    check('one week with 7 days shows', (await p.$$('#hyWeek .hy-day')).length === 7);
    const wk = await text('#hyWeek');
    check('the week has a long run, gym sessions and "Why" lines', /Long run/i.test(wk) && /Why:/.test(wk) && await p.evaluate(() => window.__shred.S.hybrid.side.goal === 'strength'));
    check('no promised outcomes or treat/cure words in the week', !/\b(cures?|treats?|prevents?|guarantee)\b/i.test(await text('#hybridRoot')));
    // Switching to sport regenerates
    await tap('#hyEdit'); await tap('[data-hyside=sport]');
    check('switching to "+ Sport" shows sport, match day and training days', await p.isVisible('#hySport') && await p.isVisible('#hyMatchDay') && (await p.$$('#hyPractice [data-hyprac]')).length === 7);
    await p.selectOption('#hySport', 'football'); await p.selectOption('#hyMatchDay', '5'); await tap('#hySave'); await p.waitForTimeout(300);
    // complete brief 13 Dec 2026 section 4: the same saved 5-day limit applies to the sport week; when it cannot fit,
    // the person picks one of the whole fixes offered (each is checked to fit before it is shown).
    if (await p.isVisible('#hySaveConflict')) { check('the sport week offers a fix that fits', (await p.$$('#hySaveConflict [data-hychoice]')).length > 0, await text('#hySaveConflict')); await tap('#hySaveConflict [data-hychoice="0"]'); await p.waitForTimeout(300); }
    check('the sport week shows the match on Saturday', /Match/i.test(await text('#hyWeek .hy-day[data-dow="5"]')));

    // Record a simulated run: 2.2 km north at 3.3 m/s, with a 30 s stop at 1.1 km.
    await tap('[data-hyview=record]');
    check('the record screen explains location use and privacy', /saved on this phone only/i.test(await text('#hyRecIntro')) && /screen on/i.test(await text('#hyRecIntro')));
    await tap('#hyRecStart'); await p.waitForTimeout(200);
    check('recording starts and waits for GPS', await p.isVisible('#hyRecLive'));
    await p.evaluate(() => {
      const lat0 = 25.2, lng0 = 55.27, M = 6371008.8 * Math.PI / 180; let t = Date.now(), d = 0, stopped = false;
      while (d <= 2200) { window.__geo.fix(lat0 + d / M, lng0, t); if (!stopped && d >= 1100) { stopped = true; for (let k = 0; k < 30; k++) { t += 1000; window.__geo.fix(lat0 + d / M, lng0, t); } } t += 1000; d += 3.3; }
    });
    await p.waitForTimeout(1200);
    check('live distance reads about 2.2 km', Math.abs(parseFloat(await text('#hyLiveDist')) - 2.2) < 0.05, await text('#hyLiveDist'));
    await tap('#hyRecStop');
    check('finish asks for effort', await p.isVisible('#hyRpe'));
    await p.selectOption('#hyRpe', '6'); await tap('#hyRecSave'); await p.waitForTimeout(300);
    const sum = await text('#hyRunSummary');
    check('summary: km splits, best 1 km, effort score', (await p.$$('#hySplits .hy-row')).length === 3 && /1 km/.test(await text('#hyBest')) && /Effort score/.test(sum));
    check('moving time leaves out the 30 s stop (about 11:07)', /11:0\d|11:1\d/.test(sum), sum.slice(0, 200));
    check('the route map is drawn on the phone (no tile server)', !!(await p.$('#hyMap polyline')) && !(await p.$('#hyMap image')));
    check('the run is saved, private, with a privacy zone made at its start', await p.evaluate(() => { const S = window.__shred.S; return S.runs.length === 1 && S.runs[0].private === true && S.runPrivacy.zones.length === 1 && S.runPrivacy.zones[0].radiusM === 500; }));
    check('the run counts as training load', await p.evaluate(() => window.__shred.S.loads.some(l => l.kind === 'run' && l.rpe === 6)));
    check('the share preview has no map unless maps are turned on', /No map/.test(await text('#hyShare')));

    // Privacy settings
    await tap('[data-hyview=privacy]');
    check('privacy explains the defaults and the zone shows 500 m', /Every run is private/.test(await text('#hyPrivacy')) && /500 m/.test(await text('#hyPrivacy')));
    await p.evaluate(() => { window.__shred.S.profile.age = 16; }); await tap('[data-hyview=privacy]');
    check('under 18: the share-map switch is locked', await p.isDisabled('#hyShareMap'));
    await p.evaluate(() => { window.__shred.S.profile.age = 30; });

    // Progress, heatmap, social
    await tap('[data-hyview=progress]');
    check('progress shows running bests, strength and body in one place, plus fitness and freshness', /1 km/.test(await text('#hyProgress')) && /Strength/.test(await text('#hyProgress')) && /Body/.test(await text('#hyProgress')) && /does not predict injury/.test(await text('#hyFF')));
    await tap('[data-hyview=heat]');
    check('personal heatmap draws squares', (await p.$$('#hyHeatMap rect')).length > 5);
    await tap('[data-hyview=social]');
    check('social is personal until the server is on', /Just you for now/.test(await text('#hySocial')) && await p.isDisabled('#hyClubs [data-hyclub]'));
    // Accessibility of every hybrid view (axe-core, when installed: npm install --no-save axe-core@4.10.2)
    let AXE = process.env.AXE_PATH; try { AXE ||= require.resolve('axe-core/axe.min.js'); } catch {}
    if (AXE && fs.existsSync(AXE)) {
      for (const v of ['week', 'record', 'runs', 'progress', 'segments', 'routes', 'heat', 'social', 'privacy']) {
        await tap(`[data-hyview=${v}]`); await p.evaluate(() => document.querySelectorAll('#hybrid details').forEach(d => { d.open = true; }));
        if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ path: AXE });
        const r = await p.evaluate(() => axe.run('#hybrid', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
        const bad = r.violations.filter(x => ['critical', 'serious'].includes(x.impact));
        check(`hybrid ${v}: no critical or serious WCAG A/AA violations`, bad.length === 0, bad.map(x => `${x.id}: ${x.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | ')}`).join(' ;; '));
      }
    } else console.log('note: axe-core not installed, hybrid accessibility audit skipped');
    check('no page errors', errs.length === 0, errs.join(' | '));
  } catch (e) { fails++; console.log('FAIL crashed:', e.message); } finally { await b.close(); }
  console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
})();
