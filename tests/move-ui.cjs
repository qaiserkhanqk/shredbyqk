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
        const pix = () => p3.evaluate(() => { const g = document.querySelector('#viewer .mv-canvas3d'), c2 = document.createElement('canvas'); c2.width = g.width; c2.height = g.height;
          const x = c2.getContext('2d'); x.drawImage(g, 0, 0); const d = x.getImageData(0, 0, g.width, g.height).data; let ivory = 0, lime = 0, bg = 0;
          for (let i = 0; i < d.length; i += 4) { const [r, gg, b] = [d[i], d[i + 1], d[i + 2]]; if (r > 170 && gg > 160 && b > 130 && Math.abs(r - gg) < 30) ivory++; else if (gg > 110 && gg > r + 6 && gg > b + 70) lime++; else if (r < 20 && gg < 22 && b < 28) bg++; }
          return { ivory, lime, bg, n: d.length / 4 }; });
        const a = await pix();
        check('3D: ivory bones on the charcoal stage', a.ivory > 3000 && a.bg > a.n * 0.5, JSON.stringify(a));
        await p3.click('#viewer [data-view="front"]'); const fr = await pix(); // from the side the left leg is behind the right one
        check('3D: the highlighted knee is lime (front view)', fr.lime > 300, JSON.stringify(fr));
        await p3.click('#viewer [data-act="reset"]');
        const box = await p3.$('#viewer .mv-canvas3d'); await box.scrollIntoViewIfNeeded(); const bb = await box.boundingBox();
        await p3.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p3.mouse.down(); await p3.mouse.move(bb.x + bb.width / 2 + 160, bb.y + bb.height / 2 + 40, { steps: 6 }); await p3.mouse.up();
        check('3D: dragging turns the skeleton and the label says estimated', /Estimated view \(one camera\)/.test(await t3('#viewer .mv-label')));
        await p3.click('#viewer [data-act="reset"]');
        check('3D: Reset returns to the recorded view', /Recorded view/.test(await t3('#viewer .mv-label')));
        await p3.click('#viewer [data-act="fwd"]'); await p3.click('#viewer [data-act="fwd"]');
        check('3D: frame step works', (await p3.evaluate(() => window.__mv.viewer.clock.i)) === 2);
        const before = await pix(); await p3.evaluate(() => { window.__mv.viewer.clock.scrub(0.25); window.__mv.viewer.draw(); }); const after = await pix();
        check('3D: the picture changes through the squat', Math.abs(before.ivory - after.ivory) > 500, `${before.ivory} → ${after.ivory}`);
        // Joint inspection (15 Dec 2026): isolate the knee, ghost the rest, draw the made-up squat's measured knee range.
        const iso = await p3.$('#viewer [data-act="isolate"]');
        check('3D: "Isolate knee" offered, off at first', !!iso && /Isolate knee/.test(await iso.textContent()) && (await iso.getAttribute('aria-pressed')) === 'false');
        await p3.evaluate(() => { // the deepest frame of the made-up squat (smallest left-knee angle), for the screenshot
          const F = window.__mv.frames, ang = f => { const [h, k, a] = [23, 25, 27].map(i => f.w[i]), u = h.map((v, i) => v - k[i]), v = a.map((x, i) => x - k[i]);
            return Math.acos(u.reduce((s, x, i) => s + x * v[i], 0) / (Math.hypot(...u) * Math.hypot(...v))); };
          let m = 0; F.forEach((f, i) => { if (ang(f) < ang(F[m])) m = i; });
          window.__mv.viewer.clock.scrub((F[m].t - F[0].t) / (F.at(-1).t - F[0].t)); window.__mv.viewer.draw(); });
        const whole = await pix();
        await iso.click();
        const arcPx = () => p3.evaluate(() => { const g = document.querySelector('#viewer .mv-arc'); const d = g.getContext('2d').getImageData(0, 0, g.width, g.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n; });
        const isoPx = await pix(), arcN = await arcPx(), txt = await t3('#viewer .mv-inspect');
        check('3D isolate: pressed, range text from the measurements shown', (await iso.getAttribute('aria-pressed')) === 'true' && /Knee range this set: \d+° to \d+° \(180° is straight\), from the rep counter's measurements/.test(txt), txt);
        check('3D isolate: the rest of the skeleton is ghosted', isoPx.ivory < whole.ivory * 0.75, `${whole.ivory} → ${isoPx.ivory}`);
        check('3D isolate: the range arc is drawn at the knee', arcN > 800, arcN);
        await p3.locator('#viewer .mv-stage').screenshot({ path: path.join(ROOT, 'docs/validation/2026-12-15-movement/skeleton-3d/isolated-knee.png') });
        await iso.click();
        check('3D isolate: off again clears the arc and the text', (await arcPx()) === 0 && await p3.evaluate(() => document.querySelector('#viewer .mv-inspect').hidden));
        // Muscle overlay (15 Dec 2026): the library's Back Squat muscles, loaded only when switched on.
        const red = () => p3.evaluate(() => { const g = document.querySelector('#viewer .mv-canvas3d'), c2 = document.createElement('canvas'); c2.width = g.width; c2.height = g.height;
          const x = c2.getContext('2d'); x.drawImage(g, 0, 0); const d = x.getImageData(0, 0, g.width, g.height).data; let n = 0;
          for (let i = 0; i < d.length; i += 4) if (d[i] > 110 && d[i] > d[i + 1] + 45 && d[i] > d[i + 2] + 45) n++; return n; });
        const mb = await p3.$('#viewer [data-act="muscles"]');
        const asked = () => p3.evaluate(() => performance.getEntriesByType('resource').filter(e => /muscles-\w+\.glb/.test(e.name)).length);
        check('3D muscles: "Show muscles" offered, off, nothing downloaded yet', !!mb && /Show muscles/.test(await mb.textContent()) && (await mb.getAttribute('aria-pressed')) === 'false' && (await asked()) === 0);
        const red0 = await red();
        await mb.click(); await p3.waitForFunction(() => window.__mv.viewer.muscles?.loaded === true && window.__mv.viewer.muscles.on === true, null, { timeout: 15000 }).catch(() => {});
        const red1 = await red(), mtxt = await t3('#viewer .mv-muscles');
        check('3D muscles: on, one muscle file fetched', (await mb.getAttribute('aria-pressed')) === 'true' && /Hide muscles/.test(await mb.textContent()) && (await asked()) === 1);
        check('3D muscles: red muscles drawn on the skeleton', red1 > 4000 && red1 > red0 * 4 + 1000, `${red0} → ${red1}`);
        check('3D muscles: main and also named in words, from the library, not measured', /^Main: Quads\. Also: Glutes, Core\. These are the muscles this exercise usually works, from the exercise library\. Not measured from your set\./.test(mtxt), mtxt);
        await p3.click('#viewer [data-view="front"]');
        await p3.locator('#viewer .mv-stage').screenshot({ path: path.join(ROOT, 'docs/validation/2026-12-15-movement/skeleton-3d/muscles-squat-front.png') });
        await p3.evaluate(() => window.__mv.viewer.setOrbit(-35, 12));
        await p3.locator('#viewer .mv-stage').screenshot({ path: path.join(ROOT, 'docs/validation/2026-12-15-movement/skeleton-3d/muscles-squat-three-quarter.png') });
        await mb.click();
        check('3D muscles: off again hides them and the note', (await red()) < red0 + 200 && await p3.evaluate(() => document.querySelector('#viewer .mv-muscles').hidden) && (await asked()) === 1);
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
        const isoOn = await p3.getAttribute('#viewer [data-act="isolate"]', 'aria-pressed'); if (isoOn === 'true') await p3.click('#viewer [data-act="isolate"]');
        const px0 = await ovPx();
        await p3.click('#viewer [data-act="paths"]');
        const px1 = await ovPx();
        check('paths: on draws joint paths and explains the gaps', px1 > px0 + 500 && /where each joint travelled/.test(await t3('#viewer .mv-muscles:not([hidden])')), `${px0} → ${px1}`);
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
    const k = await c.newPage(); const kl = []; k.on('pageerror', e => errs.push('coach: ' + e.message));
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
