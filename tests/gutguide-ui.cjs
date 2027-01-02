// Gut guide in a real browser (18 Dec 2026): Longevity's Gut health row → the guide (plants this week, fermented days,
// fibre, build a plate) → the 3D viewer with organs on → tap an organ → foods that help → back to the guide.
// Run: NODE_PATH=<playwright> node tests/gutguide-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
const SHOTS = path.join(ROOT, 'docs', 'gut'); fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, decodeURIComponent(p));
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };

(async () => {
  const b = await launch(), errs = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(150); };
    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await signUp(p, { goal: 'muscle', name: 'Test' }); await p.waitForTimeout(800);

    // Two meals logged today, the way Nutrition saves them. 28 Dec 2026: logged now; an hour ago is last week just after midnight on a Monday.
    await p.evaluate(() => { const S = window.__shred.S; (S.food ||= {}).log ||= []; const now = Date.now();
      S.food.log.push({ id: 'g1', at: now, meal: 'lunch', name: 'Daal chawal', fibre: 9 }, { id: 'g2', at: now, meal: 'lunch', name: 'Dahi', fibre: 0 }); });
    await tap('.tabs [data-tab=longevity]'); await p.waitForTimeout(400);
    // 19 Dec 2026 (journey brief "Gut and digestion"): the two Gut entries are one card. Same facts as before (title, this
    // week's plants, fermented days, the guide opens from it); #lgGut is now its "Review food patterns" button, and the
    // card also offers "Log a symptom". Exactly one Gut entry in the records.
    // 26 Dec 2026, deliberate (QK: Longevity is the assessments): the plants bar left the page; the count is in the guide itself.
    check('Longevity has a Gut tile at the top', !!(await p.$('#lgAssess [data-bio=gut], #lgAssess [data-rec=gut]')));
    check('this week\'s plants are counted: 2 of 30', await p.evaluate(async () => { const G = await import('./js/gutguide.js'), w = G.week(window.__shred.S); return `${w.count} of ${w.goal}`; }) === '2 of 30');
    check('one Gut entry on Longevity', (await p.$$eval('#lgAssess > *', xs => xs.filter(x => /gut/i.test(x.textContent)).length)) === 1);
    check('the Gut screen has a way to the guide too', !!(await p.$('#gut #lgGut[data-gut=open]')));
    await p.click('#lgAssess [data-go=gut]'); await p.waitForTimeout(500); await p.click('#gut #lgGut[data-gut=open]'); await p.waitForSelector('.gg-sheet', { timeout: 5000 }).catch(() => {});
    check('the gut guide opens', (await p.textContent('#ggTitle').catch(() => '')).trim() === 'Your gut');
    check('the ring counts the logged plants', /2 of 30 different plants/.test(await p.getAttribute('.gg-ring', 'aria-label') || ''));
    check('logged plants show as from the log and cannot be untapped', await p.$eval('.gg-chip[data-id=daal]', e => e.disabled && /log/.test(e.textContent)));
    check('the next idea fills a missing group', /fruit|palak|salad/i.test(await p.textContent('.gg-idea').catch(() => '')));

    await tap('[data-gg=group][data-g=veg]'); await tap('.gg-chip[data-id=spinach]');
    check('tapping a plant adds it and the ring moves', /3 of 30/.test(await p.getAttribute('.gg-ring', 'aria-label')) && await p.$eval('.gg-chip[data-id=spinach]', e => e.getAttribute('aria-pressed') === 'true'));
    check('the tap is saved', await p.evaluate(() => window.__shred.S.gutGuide?.ticks?.some(t => t.id === 'spinach')));
    check('focus stays on the tapped chip', await p.evaluate(() => document.activeElement?.dataset?.id === 'spinach'));
    await tap('.gg-chip[data-id=spinach]');
    check('tapping again takes it off', /2 of 30/.test(await p.getAttribute('.gg-ring', 'aria-label')));
    await tap('.gg-chip[data-id=spinach]');
    check('fermented days: today is filled from the logged dahi', await p.$eval('.gg-week li.today', e => e.classList.contains('on')));
    check('fibre line uses the food log against the app target', /About 9 g of fibre a day this week/.test(await p.textContent('#ggFibre')));

    // Build a plate
    for (const id of ['naan', 'chicken', 'spinach']) await tap(`.gg-chip[data-gg=plate][data-id=${id}]`);
    check('the plate shows what it covers', /Covers 2 of 5/.test(await p.textContent('#ggPlateLine')), await p.textContent('#ggPlateLine'));
    // 1 Jan 2027, stricter (QK: ask food allergies once): no food is suggested before the allergy answer.
    check('no swap before the allergy question is answered', !(await p.$('.gg-swap')));
    await p.evaluate(async () => { const A = await import('/js/allergy-ask.js'); A.saveAllergy(window.__shred.S.food, 'none'); }); await tap('.gg-chip[data-gg=plate][data-id=guava]'); await tap('.gg-chip[data-gg=plate][data-id=guava]');
    check('it offers a swap for maida naan', /chakki atta roti/.test(await p.textContent('.gg-swap')));
    await tap('.gg-swap [data-gg=swap]');
    check('Swap it puts roti on the plate instead', await p.$$eval('.gg-on-plate', es => es.map(e => e.dataset.id).join()) === 'atta,chicken,spinach');
    for (const id of ['guava', 'dahi']) await tap(`.gg-chip[data-gg=plate][data-id=${id}]`);
    check('a full plate is praised', /well-covered plate: 3 different plants/.test(await p.textContent('#ggPlateLine')), await p.textContent('#ggPlateLine'));
    check('the plate is not saved', await p.evaluate(() => !JSON.stringify(window.__shred.S).includes('"plate"')));
    check('sources carry DOI links', (await p.$$('.gg-sheet a[href^="https://doi.org/10."]')).length >= 7);
    check('warning signs are there', /Blood in your poo/.test(await p.textContent('.gg-warn')));
    await p.$eval('.gg-sheet', e => e.scrollTo(0, 0)); await p.waitForTimeout(150); await p.screenshot({ path: path.join(SHOTS, 'gut-guide.png') });
    await p.$eval('#ggPlateH', e => e.scrollIntoView()); await p.waitForTimeout(150); await p.screenshot({ path: path.join(SHOTS, 'gut-plate.png') });

    // 3D: organs on, large intestine selected, foods that help
    await tap('[data-gg="3d"][data-organ="large intestine"]');
    await p.waitForSelector('.av-sheet:not(.gg-sheet)', { timeout: 5000 }).catch(() => {});
    check('the 3D viewer opens on the gut', (await p.textContent('#avTitle').catch(() => '')).trim() === 'Your gut');
    check('organs start shown', await p.getAttribute('[data-av=organs]', 'aria-pressed') === 'true' && await p.isVisible('.av-organ-note'));
    check('the large intestine is selected, with what it does', /Large intestine/.test(await p.textContent('.av-info h3')) && /home to most of your gut bacteria/.test(await p.textContent('.av-info')));
    check('foods that help, each tip with its source', /Daal \(lentils\)/.test(await p.textContent('.av-foods')) && (await p.$$('.av-info a[href^="https://doi.org/"]')).length === 4);
    // Add to my plan (QK, 18 Dec 2026): only on a tap; before a plan exists the choice is saved for the first plan.
    check('organ foods the plan can cook carry an add button', (await p.$$('.av-foods [data-av=plan]')).length >= 5 && !(await p.$('.av-foods [data-av=plan][data-food=kiwi]')));
    check('nothing was added to the plan by just showing foods', await p.evaluate(() => !window.__shred.S.food?.planAnswers?.likes?.breakfast?.includes('oats')));
    await tap('.av-foods [data-av=plan][data-food=oats]');
    check('tapping Oats + saves it for the plan', await p.evaluate(() => window.__shred.S.food?.planAnswers?.likes?.breakfast?.includes('oats')) && /Saved\. Oats will be in your plan/.test(await p.textContent('#avPlanMsg')), await p.textContent('#avPlanMsg').catch(() => ''));
    check('focus stays on the food button', await p.evaluate(() => document.activeElement?.dataset?.food === 'oats'));
    const made = await p.evaluate(async () => { const m = await import('/js/food.js'); Object.assign(window.__shred.S.profile, { weightKg: 75, heightCm: 175, age: 30 }); const N = await import('/js/nutrition.js'); const r = m.chatMakePlan('make me a diet plan'); window.__planR = JSON.stringify({ r, t: !!N.targets(window.__shred.S.profile), m: N.maintenance(window.__shred.S.profile) }).slice(0, 300); return !!window.__shred.S.food?.plan; });
    if (made) {
      await tap('.av-foods [data-av=plan][data-food=lassi]');
      check('with a plan: lassi goes into the plan and the plan is rebuilt', await p.evaluate(() => window.__shred.S.food.planAnswers.likes.snack.includes('lassi')) && /Lassi is (in your diet plan now|now one of the foods your plan picks from)/.test(await p.textContent('#avPlanMsg')), await p.textContent('#avPlanMsg'));
      await tap('.av-foods [data-av=plan][data-food=daal]');
      check('a food already chosen says so', /Daal is already one of your plan's choices/.test(await p.textContent('#avPlanMsg')));
    } else check('a plan could be made for the test person', false, await p.evaluate(() => window.__planR));
    check('organs are listed as parts', await p.$$eval('.av-list [data-id^="organ:"]', es => es.length) === 8);
    // 18 Dec 2026: the larger viewer now ships on, and its parts list sits in the "Layers, zoom and search" fold.
    await p.evaluate(() => { const t = document.querySelector('.av-sheet:not(.gg-sheet) .av-tools'); if (t) t.open = true; });
    await tap('.av-list [data-id="organ:liver"]');
    check('picking the liver shows its guideline tip', /Mediterranean-style/.test(await p.textContent('.av-info')));
    await tap('.av-list [data-id="organ:pancreas"]');
    check('the pancreas gets no food advice', /No food advice for this organ/.test(await p.textContent('.av-info')));
    // Organ tap targets on the canvas (the organ file loads after the muscles).
    await p.waitForFunction(() => !!document.querySelector('.av-canvas'), null, { timeout: 5000 });
    await p.waitForTimeout(2500);
    await p.$eval('.av-sheet:not(.gg-sheet)', e => e.scrollTo(0, 0)); await p.waitForTimeout(300); await p.screenshot({ path: path.join(SHOTS, 'gut-3d-organs.png') });
    await p.$eval('.av-info', e => e.scrollIntoView()); await p.waitForTimeout(150); await p.screenshot({ path: path.join(SHOTS, 'gut-3d-info.png') });
    await tap('.av-list [data-id="organ:large intestine"]');
    await tap('[data-av=gut]'); await p.waitForSelector('.gg-sheet', { timeout: 5000 }).catch(() => {});
    check('"Open the gut guide" goes back to the guide', !!(await p.$('.gg-sheet')) && !(await p.$('.av-sheet:not(.gg-sheet)')));
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    check('the plant logged in the guide counts: 3 of 30 this week', await p.evaluate(async () => { const G = await import('./js/gutguide.js'), w = G.week(window.__shred.S); return `${w.count} of ${w.goal}`; }) === '3 of 30');

    // Organ tap on the canvas: open the viewer directly and tap where the liver is drawn.
    const hit = await p.evaluate(async () => {
      const { openAnatomy } = await import('/js/anatomy-viewer-ui.js');
      const v = openAnatomy({ feature: 'gut', organ: 'stomach' }, { S: window.__shred.S });
      for (let i = 0; i < 60 && !v.projected().some(q => q.id === 'organ:liver'); i++) await new Promise(r => setTimeout(r, 100));
      const pts = v.projected().filter(q => q.id === 'organ:liver'); v.close();
      return { n: pts.length, organs: [...new Set(v.projected().filter(q => q.id.startsWith('organ:')).map(q => q.id))].length };
    });
    check('organs are tap targets on the 3D body', hit.n > 0 && hit.organs === 8, JSON.stringify(hit));
    check('no page errors', !errs.length, errs.join(' | '));
  } catch (e) { check('ran without throwing', false, e.stack); }
  await b.close();
  console.log(`gutguide-ui: ${count - fails}/${count} passed`);
  process.exit(fails ? 1 : 0);
})();
