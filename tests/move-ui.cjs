// Movement-brief screens on move-preview.html (sample data only, 15 Dec 2026): skeleton replay, rest-timer review,
// plan change (Accept / Keep original / Edit / Undo), rehab results, coach console, athlete receipt; WCAG A/AA with axe,
// reduced motion (no autoplay), right-to-left layout. Also checks the app itself never loads these screens while the
// switches are off. Run: node tests/move-ui.cjs
const { launch } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let AXE = process.env.AXE_PATH; try { AXE ||= require.resolve('axe-core/axe.min.js'); } catch { /* reported below */ }
let fails = 0, n = 0;
const check = (name, ok, detail = '') => { n++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const BANNED = /\b(accurate|validated|diagnos\w*|treat(ment|s|ed)?|cure[sd]?)\b/i;

(async () => {
  const b = await launch({ chromiumArgs: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = []; // software WebGL2 for the 3D skeleton
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    // 15 Dec 2026, deliberate change: the preview now opens the anatomical 3D skeleton. The 2D drawing is still what a
    // phone without WebGL2 gets, so its checks run on ?flat; the 3D viewer has its own block below.
    await p.goto('https://shred.local/move-preview.html?flat'); await p.waitForSelector('.mv-canvas'); await p.waitForTimeout(300);
    const text = async sel => (await p.textContent(sel)) || '';

    // Viewer + replay
    check('styles load lazily, once', (await p.$$('link[data-move-css]')).length === 1);
    check('reduced motion: replay does not start on its own', (await p.evaluate(() => window.__mv.viewer.clock.playing)) === false);
    check('recorded view labelled as recorded', /Recorded view/.test(await text('.mv-label')));
    await p.click('[data-act="fwd"]'); await p.click('[data-act="fwd"]'); await p.click('[data-act="fwd"]');
    const i3 = await p.evaluate(() => window.__mv.viewer.clock.i);
    check('frame step moves one recorded frame at a time', i3 === 3, `i=${i3}`);
    await p.click('[data-view="front"]');
    check('another view is labelled estimated (one camera)', /Estimated view \(one camera\)/.test(await text('.mv-label')));
    check('changing view keeps the replay clock', (await p.evaluate(() => window.__mv.viewer.clock.i)) === i3);
    await p.click('[data-speed="0.25"]');
    check('speed 0.25× selected and shown pressed', (await p.getAttribute('[data-speed="0.25"]', 'aria-pressed')) === 'true' && (await p.evaluate(() => window.__mv.viewer.clock.speed)) === 0.25);
    await p.click('[data-act="play"]'); await p.waitForTimeout(400); await p.click('[data-act="play"]');
    const t1 = await p.evaluate(() => window.__mv.viewer.clock.t);
    check('play advances source time slowly at 0.25×', t1 > 100 && t1 < 400, `t=${t1}`);
    await p.fill('[data-act="scrub"]', '1000'); await p.dispatchEvent('[data-act="scrub"]', 'input');
    check('scrub to the end lands on the last recorded frame', (await p.evaluate(() => { const c = window.__mv.viewer.clock; return c.i === c.length - 1; })));
    check('skeleton is said to be illustrative, not a scan', /not a scan of your bones/.test(await text('.mv-note')));
    const px = await p.evaluate(() => { const cv = document.querySelector('.mv-canvas'); const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let lit = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] > 190) lit++; return lit; });
    check('skeleton is drawn (ivory pixels on the stage)', px > 500, `lit=${px}`);

    // Anatomical 3D skeleton (BodyParts3D, js/skeleton3d.js)
    {
      const p3 = await c.newPage(); p3.on('pageerror', e => errs.push(e.message));
      await p3.goto('https://shred.local/move-preview.html');
      const is3d = await p3.evaluate(() => window.__mv.ready);
      check('3D skeleton loads from the local files and draws with WebGL2', is3d === true);
      if (is3d) {
        const t3 = async sel => (await p3.textContent(sel)) || '';
        check('3D: recording camera view labelled as recorded', /Recorded view/.test(await t3('#viewer .mv-label')));
        check('3D: CC BY attribution under the viewer', /BodyParts3D, © The Database Center for Life Science/.test(await t3('#viewer .mv-note')) && /CC BY 4\.0/.test(await t3('#viewer .mv-note')));
        check('3D: still says it is not a scan of your bones', /not a scan of your bones/.test(await t3('#viewer .mv-note')));
        // 17 Dec 2026, QK master brief rev 3 (deliberate change): graphite studio instead of near-black, muscles and bones
        // together by default with no lime, no ghosting and no arc; the measurement is a thin neutral line on request.
        const pix = () => p3.evaluate(() => { const g = document.querySelector('#viewer .mv-canvas3d'), c2 = document.createElement('canvas'); c2.width = g.width; c2.height = g.height;
          const x = c2.getContext('2d'); x.drawImage(g, 0, 0); const d = x.getImageData(0, 0, g.width, g.height).data; let ivory = 0, lime = 0, bg = 0, red = 0;
          for (let i = 0; i < d.length; i += 4) { const [r, gg, b] = [d[i], d[i + 1], d[i + 2]]; if (r > 170 && gg > 160 && b > 130 && Math.abs(r - gg) < 30) ivory++; else if (gg > 110 && gg > r + 6 && gg > b + 70) lime++; else if (r > 90 && r > gg + 45 && r > b + 45) red++; else if (r < 45 && gg < 48 && b < 54 && Math.abs(r - b) < 14) bg++; }
          return { ivory, lime, bg, red, n: d.length / 4 }; });
        const asked = () => p3.evaluate(() => performance.getEntriesByType('resource').filter(e => /muscles-\w+\.glb/.test(e.name)).length);
        await p3.waitForFunction(() => window.__mv.viewer.muscles?.loaded === true, null, { timeout: 15000 }).catch(() => {});
        const a = await pix();
        check('3D: ivory bones and red muscles on the graphite studio, by default', a.ivory > 1500 && a.red > 4000 && a.bg > a.n * 0.5 && (await asked()) === 1, JSON.stringify(a));
        check('3D: muscles on by default, Combined pressed, one file fetched', (await p3.getAttribute('#viewer [data-layer="combined"]', 'aria-pressed')) === 'true' && (await p3.evaluate(() => window.__mv.viewer.muscles.layer)) === 'combined');
        await p3.click('#viewer [data-view="front"]'); const fr = await pix();
        check('3D: no lime inside the body viewport by default (front view)', fr.lime < 20, JSON.stringify(fr));
        await p3.click('#viewer [data-act="reset"]');
        const box = await p3.$('#viewer .mv-canvas3d'); await box.scrollIntoViewIfNeeded(); const bb = await box.boundingBox();
        await p3.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p3.mouse.down(); await p3.mouse.move(bb.x + bb.width / 2 + 160, bb.y + bb.height / 2 + 40, { steps: 6 }); await p3.mouse.up();
        check('3D: dragging turns the skeleton and the label says estimated', /Estimated view \(one camera\)/.test(await t3('#viewer .mv-label')));
        await p3.click('#viewer [data-act="reset"]');
        check('3D: Reset returns to the recorded view', /Recorded view/.test(await t3('#viewer .mv-label')));
        await p3.click('#viewer [data-act="fwd"]'); await p3.click('#viewer [data-act="fwd"]');
        check('3D: frame step works', (await p3.evaluate(() => window.__mv.viewer.clock.i)) === 2);
        const before = await pix(); await p3.evaluate(() => { window.__mv.viewer.clock.scrub(0.25); window.__mv.viewer.draw(); }); const after = await pix();
        check('3D: the picture changes through the squat', Math.abs(before.ivory - after.ivory) + Math.abs(before.red - after.red) > 500, `${before.ivory}/${before.red} → ${after.ivory}/${after.red}`);
        // Measurement (replaces "Isolate knee"): off at first, then a thin neutral line and the number outside the body.
        const ms = await p3.$('#viewer [data-act="measure"]');
        check('3D measure: "Measure knee" offered, off at first, nothing on the overlay', !!ms && /Measure knee/.test(await ms.textContent()) && (await ms.getAttribute('aria-pressed')) === 'false' && !(await p3.$('#viewer .mv-arc')));
        await p3.evaluate(() => { // the deepest frame of the made-up squat (smallest left-knee angle), for the screenshot
          const F = window.__mv.frames, ang = f => { const [h, k, a] = [23, 25, 27].map(i => f.w[i]), u = h.map((v, i) => v - k[i]), v = a.map((x, i) => x - k[i]);
            return Math.acos(u.reduce((s, x, i) => s + x * v[i], 0) / (Math.hypot(...u) * Math.hypot(...v))); };
          let m = 0; F.forEach((f, i) => { if (ang(f) < ang(F[m])) m = i; });
          window.__mv.viewer.clock.scrub((F[m].t - F[0].t) / (F.at(-1).t - F[0].t)); window.__mv.viewer.draw(); });
        const whole = await pix();
        await ms.click();
        const arcPx = () => p3.evaluate(() => { const g = document.querySelector('#viewer .mv-arc'); if (!g) return 0; const d = g.getContext('2d').getImageData(0, 0, g.width, g.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n; });
        const msPx = await pix(), arcN = await arcPx(), txt = await t3('#viewer .mv-inspect');
        check('3D measure: pressed, one wording from the measurements', (await ms.getAttribute('aria-pressed')) === 'true' && /Knee bend this set: \d+° to \d+° \(0° = straight\), from the rep counter's measurements/.test(txt) && !/180° is straight/.test(txt), txt);
        check('3D measure: the body is not ghosted or tinted', Math.abs(msPx.ivory - whole.ivory) < whole.ivory * 0.05 + 50 && msPx.lime < 20, `${whole.ivory} → ${msPx.ivory}`);
        check('3D measure: a thin line and its label drawn (not a wedge)', arcN > 300 && arcN < 40000, arcN);
        check('3D measure: the label is outside the silhouette', await p3.evaluate(() => /Knee bend/.test(window.__mv.viewer.measure.drawn || '')));
        await p3.locator('#viewer .mv-stage').screenshot({ path: path.join(ROOT, 'docs/validation/2026-12-15-movement/skeleton-3d/isolated-knee.png') });
        await ms.click();
        check('3D measure: off again clears the line and the text', (await arcPx()) === 0 && await p3.evaluate(() => document.querySelector('#viewer .mv-inspect').hidden));
        // Layers: Muscles / Bones / Combined. Exercise targets only on request, with a neutral legend.
        await p3.click('#viewer [data-layer="bones"]'); const bonesOnly = await pix();
        check('3D layers: Bones hides the muscles', bonesOnly.red < 300 && bonesOnly.ivory > whole.ivory, JSON.stringify(bonesOnly));
        await p3.click('#viewer [data-layer="muscles"]'); const musOnly = await pix();
        check('3D layers: Muscles shows the muscles without the bones under them', musOnly.red > 4000 && musOnly.ivory < bonesOnly.ivory, JSON.stringify(musOnly));
        await p3.click('#viewer [data-layer="combined"]');
        await p3.fill('#viewer [data-act="seethrough"]', '85'); await p3.dispatchEvent('#viewer [data-act="seethrough"]', 'input'); const see = await pix();
        check('3D see-through: bones show through the muscles', see.ivory > whole.ivory * 1.1 && see.red < whole.red * 0.7 && see.lime < 20, `ivory ${whole.ivory} → ${see.ivory}, red ${whole.red} → ${see.red}`);
        await p3.fill('#viewer [data-act="seethrough"]', '0'); await p3.dispatchEvent('#viewer [data-act="seethrough"]', 'input');
        const tg = await p3.$('#viewer [data-act="targets"]');
        check('3D targets: off by default', !!tg && (await tg.getAttribute('aria-pressed')) === 'false' && !/Legend/.test(await t3('#viewer .mv-muscles')));
        await tg.click();
        const mtxt = await t3('#viewer .mv-muscles');
        check('3D targets: on request, neutral legend in words from the library, not measured', /Legend: brighter red = main target: Quads/.test(mtxt) && /Not measured from your movement/.test(mtxt) && (await pix()).lime < 20, mtxt);
        await p3.click('#viewer [data-view="front"]');
        await p3.locator('#viewer .mv-stage').screenshot({ path: path.join(ROOT, 'docs/validation/2026-12-15-movement/skeleton-3d/muscles-squat-front.png') });
        await p3.evaluate(() => window.__mv.viewer.setOrbit(-35, 12));
        await p3.locator('#viewer .mv-stage').screenshot({ path: path.join(ROOT, 'docs/validation/2026-12-15-movement/skeleton-3d/muscles-squat-three-quarter.png') });
        await tg.click();
        check('3D targets: off again, still one muscle file fetched', (await tg.getAttribute('aria-pressed')) === 'false' && (await asked()) === 1);
        // 17 Dec 2026 (brief §9): close-up regions, the selfie mirror, movement paths and a matched comparison.
        await p3.click('#viewer [data-view="front"]');
        const shot3 = () => p3.evaluate(() => document.querySelector('#viewer .mv-canvas3d').toDataURL());
        const wholePic = await shot3();
        await p3.click('#viewer [data-act="region"][data-region="head"]');
        check('close-up: Skull and jaw pressed, the picture changes, the label says close-up', (await p3.getAttribute('#viewer [data-region="head"]', 'aria-pressed')) === 'true' && (await shot3()) !== wholePic && /Close-up: skull and jaw/.test(await t3('#viewer .mv-label')), await t3('#viewer .mv-label'));
        await p3.locator('#viewer .mv-stage').screenshot({ path: path.join(ROOT, 'docs/validation/2026-12-15-movement/skeleton-3d/closeup-skull.png') });
        for (const r of ['spine', 'handL', 'handR', 'feet']) { await p3.click(`#viewer [data-region="${r}"]`); await p3.locator('#viewer .mv-stage').screenshot({ path: path.join(ROOT, `docs/validation/2026-12-15-movement/skeleton-3d/closeup-${r}.png`) }); }
        await p3.click('#viewer [data-act="region"][data-region=""]');
        check('close-up: Whole body returns to the full skeleton', (await p3.evaluate(() => window.__mv.viewer.region)) === null && !/Close-up/.test(await t3('#viewer .mv-label')));
        const mbtn = '#viewer [data-act="mirror"]';
        check('mirror: offered, off for a back-camera recording', !!(await p3.$(mbtn)) && (await p3.getAttribute(mbtn, 'aria-pressed')) === 'false' && !(await p3.evaluate(() => document.querySelector('#viewer').classList.contains('mv-mirrored'))));
        await p3.click(mbtn);
        const flip = await p3.evaluate(() => getComputedStyle(document.querySelector('#viewer .mv-canvas3d')).transform);
        check('mirror: on flips only the drawing and says so; the label text is not flipped', /matrix\(-1/.test(flip) && /Mirrored, as you saw yourself/.test(await t3('#viewer .mv-label')) && (await p3.evaluate(() => getComputedStyle(document.querySelector('#viewer .mv-label')).transform)) === 'none', flip);
        await p3.click(mbtn);
        const ovPx = () => p3.evaluate(() => { const g = document.querySelector('#viewer .mv-arc'); if (!g) return 0; const d = g.getContext('2d').getImageData(0, 0, g.width, g.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n; });
        const isoOn = await p3.getAttribute('#viewer [data-act="measure"]', 'aria-pressed'); if (isoOn === 'true') await p3.click('#viewer [data-act="measure"]');
        const px0 = await ovPx();
        await p3.click('#viewer [data-act="paths"]');
        const px1 = await ovPx();
        // 17 Dec 2026, QK master brief rev 3: the muscle note is shown by default now, so the legend is read from every note.
        check('paths: on draws joint paths and explains the gaps', px1 > px0 + 500 && /where each joint travelled/.test(await p3.evaluate(() => [...document.querySelectorAll('#viewer .mv-muscles')].map(x => x.textContent).join(' '))), `${px0} → ${px1}`);
        await p3.locator('#viewer .mv-stage').screenshot({ path: path.join(ROOT, 'docs/validation/2026-12-15-movement/skeleton-3d/paths-squat.png') });
        await p3.click('#viewer [data-act="paths"]');
        await p3.click('#viewer [data-act="compare"]');
        const px2 = await ovPx();
        check('compare: dashed earlier outline drawn, matched by share of the movement', px2 > px0 + 300 && /matched by how far through the movement/.test(await p3.evaluate(() => [...document.querySelectorAll('#viewer .mv-muscles')].map(x => x.textContent).join(' '))), `${px0} → ${px2}`);
        await p3.locator('#viewer .mv-stage').screenshot({ path: path.join(ROOT, 'docs/validation/2026-12-15-movement/skeleton-3d/compare-squat.png') });
        await p3.click('#viewer [data-act="compare"]');
        check('paths and compare off: overlay back to empty', (await ovPx()) <= px0);
        // 100 mount/destroy cycles on one root: one click moves only the live viewer, once.
        const cyc = await p3.evaluate(async () => {
          const U = await import('/js/move-ui.js'), root = document.createElement('div'); document.body.appendChild(root);
          const fr = window.__mv.frames; let v = null;
          for (let i = 0; i < 100; i++) { v = U.mountViewer(root, fr, { recordedView: 'side' }); if (i < 99) v.destroy(); }
          const i0 = v.clock.i; root.querySelector('[data-act="fwd"]').click(); const i1 = v.clock.i;
          const n = root.querySelectorAll('.mv-canvas').length; v.destroy(); root.remove(); return { moved: i1 - i0, canvases: n };
        });
        check('100 mount/destroy cycles: one viewer left, one click moves it exactly one frame', cyc.moved === 1 && cyc.canvases === 1, JSON.stringify(cyc));
      }
      await p3.close();
    }

    // Rest-timer review
    const rv = await text('#review');
    check('set review: completed vs checked, last two shallower', /10 reps completed\. I could check 8\./.test(rv) && /last two were shallower/i.test(rv), rv);
    check('set review: replay picks and Continue', (await p.$$('#review [data-replay]')).length >= 2 && !!(await p.$('#review [data-act="continue"]')));

    // Plan change
    check('plan preview shows before and after with reasons', /60 kg × 8/.test(await text('#plan')) && /Why: 6 of 8 reps/.test(await text('#plan')));
    check('Keep original is the default-styled choice', !!(await p.$('#plan [data-plan="keep"].mv-default')));
    await p.click('#plan [data-plan="accept"]');
    check('Accept changes the next set and offers Undo', /Changed for the next set/.test(await text('#plan')) && !!(await p.$('#plan [data-plan="undo"]')));
    await p.click('#plan [data-plan="undo"]');
    check('Undo puts the plan back', /Back to your plan/.test(await text('#plan')) && !!(await p.$('#plan [data-plan="accept"]')));
    await p.click('#plan [data-plan="edit"]'); await p.fill('#plan [data-edit] input', '55'); await p.click('#plan [data-edit] button');
    check('Edit sets your own weight', /55 kg × 8/.test(await text('#plan')));
    await p.click('#plan [data-plan="undo"]');
    await p.click('#plan [data-plan="keep"]');
    check('Keep original keeps the plan', /Kept your plan: 60 kg × 8/.test(await text('#plan')));

    // Rehab results
    const rh = await text('#rehab');
    check('rehab results answer the three questions', /What could we check\?/.test(rh) && /What's my next step\?/.test(rh) && /When do I check again\?/.test(rh));
    check('a check we could not do says why, with Try again and Skip', /Not checked\. Your feet were out of the picture/.test(rh) && !!(await p.$('#rehab [data-retry]')) && !!(await p.$('#rehab [data-skip]')));

    // Coach console
    check('coach queue lists status and data quality in words', /Awaiting review/.test(await text('#queue')) && /Partial: some measures withheld/.test(await text('#queue')));
    const ws = await text('#workspace');
    check('workspace: inspect-turn events with jump buttons', /Plant:/.test(ws) && (await p.$$('#workspace [data-jump]')).length >= 3);
    check('workspace: withheld measures and limits said plainly', /Withheld: Hip rotation/.test(ws) && /What this cannot tell us/.test(ws));
    const choices = await p.$$eval('#workspace [data-coach]', bs => bs.map(x => x.dataset.coach));
    check('workspace: approval choices', ['draft', 'approve-some', 'apply', 'report-only', 'retake', 'refer'].every(k => choices.includes(k)), choices.join(','));
    check('angle curve shades parts not measured', (await p.$$('#workspace .mv-gap')).length >= 1);

    // Athlete receipt
    check('before approval the athlete sees only the status', /Your coach is reviewing your assessment\./.test(await text('#receipt-before')) && !/plant leg/.test(await text('#receipt-before')));
    const ra = await text('#receipt-after');
    check('after approval: athlete lines only, no staff numbers', /plant leg held steady/.test(ra) && !/Valgus|14°/.test(ra));

    // Words
    const all = await p.evaluate(() => document.querySelector('main').innerText);
    check('no banned claim words on any screen', !BANNED.test(all), (all.match(BANNED) || [])[0]);

    // Accessibility
    if (!AXE || !fs.existsSync(AXE)) check('axe-core installed (npm install --no-save axe-core@4.10.2)', false);
    else {
      await p.addScriptTag({ path: AXE });
      const r = await p.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
      check('axe WCAG A/AA: no violations', r.violations.length === 0, r.violations.map(v => `${v.id} (${v.nodes.length})`).join(', '));
    }
    const small = await p.$$eval('.mv-viewer button, .mv-card button', bs => bs.filter(x => { const r = x.getBoundingClientRect(); return r.width && (r.height < 44 || r.width < 44); }).length);
    check('every button is at least 44 × 44', small === 0, `${small} too small`);

    // Right-to-left
    await p.evaluate(() => { document.documentElement.dir = 'rtl'; });
    const flip = await p.evaluate(() => { const l = document.querySelector('.mv-label').getBoundingClientRect(), s = document.querySelector('.mv-stage').getBoundingClientRect(); return l.right > s.left + s.width / 2; });
    check('right-to-left: view label moves to the right', flip);

    // Phone width
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(150);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check('phone width: nothing wider than the screen (coach table excepted)', over <= 0 || await p.evaluate(() => document.querySelector('.mv-table').scrollWidth > window.innerWidth), `+${over}px`);

    // The app with switches off never loads these screens
    const a = await c.newPage(); const loaded = [];
    a.on('request', r => { if (/move-ui|move\.css|move-preview/.test(r.url())) loaded.push(r.url()); });
    await a.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
    await a.goto('https://shred.local/'); await a.waitForTimeout(800);
    check('switches off: the app does not load the movement screens', loaded.length === 0, loaded.join(', '));

    // Coach console (coach.html): hidden with the switch off; queue + workspace with it on.
    // 18 Dec 2026, deliberate change: QK switched every feature on, so the "off" path is now switched off explicitly here.
    const k = await c.newPage(); const kl = []; await k.addInitScript(() => { if (!localStorage.getItem('shred_move_flags_v1')) localStorage.setItem('shred_move_flags_v1', JSON.stringify({ pairCapture: false })); }); k.on('pageerror', e => errs.push('coach: ' + e.message));
    k.on('request', r => { if (/move-ui/.test(r.url())) kl.push(r.url()); });
    await k.goto('https://shred.local/coach.html'); await k.waitForTimeout(900);
    check('coach page, switch off: queue hidden, screen code not loaded', (await k.$eval('#cdMoveQueue', e => e.hidden)) && kl.length === 0);
    await k.evaluate(() => localStorage.setItem('shred_move_flags_v1', JSON.stringify({ pairCapture: true })));
    await k.reload(); await k.waitForTimeout(1200);
    check('coach page, switch on: queue shown', !(await k.$eval('#cdMoveQueue', e => e.hidden)) && (await k.$$('#mqRoot tbody tr')).length >= 1, `${(await k.$$('#mqRoot tbody tr')).length} rows`);
    const rev = await k.$('#mqRoot [data-next]');
    if (rev) { await rev.click(); await k.waitForTimeout(200); check('coach page: Review opens the workspace with limits', /What this cannot tell us/.test((await k.textContent('#mqWork')) || '')); }
    else check('coach page: a test waiting for review in the demo club', false);

    check('no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) { fails++; console.log('FAIL crashed:', e.message); }
  finally { await b.close(); }
  console.log(fails ? `${fails} FAILED of ${n}` : `ALL PASS (${n})`); process.exit(fails ? 1 : 0);
})();
