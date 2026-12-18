// 3D skin and scalp block (prototype, flag skinTissue3D) in a real browser on a 428×926 phone screen.
// Run: node tests/skin3d-ui.cjs [SHOT_PREFIX]   (SHOT_PREFIX, e.g. /tmp/skin3d, saves before/after screenshots)
// Manual, like heart-ui.cjs (needs WebGL; slow under SwiftShader). On a busy machine run it with GL=metal.
// Checks: flag OFF → no block on Hair or Skin; flag ON → the 3D block is shown on both, with its label, credit and
// part labels; it turns when dragged; "Layers apart" and "Hair cycle" change the picture; no page errors.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { signUp } = require('./lib/signup.cjs');
const ROOT = path.resolve(__dirname, '..'), SHOT = process.argv[2];
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary' };
let fails = 0; const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${d ? '  — ' + d : ''}`); if (!ok) fails++; };
const md5 = b => crypto.createHash('md5').update(b).digest('hex').slice(0, 10);

async function run(b, flagOn) {
  const ctx = await b.newContext({ viewport: { width: 428, height: 926 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': T[path.extname(f)] || 'application/octet-stream' } }); });
  await ctx.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/', { timeout: 120000 });
  await p.evaluate(on => localStorage.setItem('shred_proto_flags_v1', JSON.stringify({ skinTissue3D: on })), !!flagOn);
  await signUp(p, { goal: 'lose', name: 'T' });
  const out = { errs };
  for (const [page, sel] of [['hair', '#hrTissue'], ['skin', '#skTissue']]) {
    await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(300);
    await p.evaluate(pg => [...document.querySelectorAll(`#longevity [data-go=${pg}]`)].find(b => b.offsetParent)?.click(), page);
    await p.waitForTimeout(500);
    const r = out[page] = {};
    r.closedRow = flagOn ? await p.evaluate(s => /Explore layers/.test(document.querySelector(`${s} .t3-open`)?.textContent || '') && !document.querySelector(`${s} canvas`), sel) : false;
    if (flagOn) await p.click(`${sel} .t3-open`).catch(() => {});
    if (flagOn) await p.waitForFunction(s => document.querySelector(`${s} [data-t3label]`) || document.querySelector(`${s} .t3-flat`), sel, { timeout: 120000 }).catch(() => {});
    await p.waitForTimeout(1500);
    Object.assign(r, await p.evaluate(s => { const el = document.querySelector(s), cv = el?.querySelector('canvas.t3-3d');
      return { shown: !!el && !el.hidden, w: cv?.getBoundingClientRect().width || 0, label: el?.querySelector('.t3-label')?.textContent || '', badge: el?.querySelector('.t3-badge')?.textContent || '', parts: [...(el?.querySelectorAll('[data-t3part]') || [])].map(b => b.textContent.replace('›', '').trim()), credit: el?.querySelector('.t3-credit')?.textContent || '',
        labels: [...(el?.querySelectorAll('[data-t3label]') || [])].map(g => g.textContent), legend: el?.querySelectorAll('[data-t3legend]').length || 0,
        modes: [...(el?.querySelectorAll('[data-t3mode]') || [])].map(b => b.dataset.t3mode), flat: !!el?.querySelector('.t3-flat') }; }, sel));
    if (!flagOn) { if (SHOT) await p.screenshot({ path: `${SHOT}-${page}-before.png` }); continue; }
    const cv = await p.$(`${sel} canvas.t3-3d`); if (!cv) continue;
    await cv.scrollIntoViewIfNeeded(); await p.waitForTimeout(800);
    if (SHOT) await p.screenshot({ path: `${SHOT}-${page}-after.png` });
    // Evidence pictures of the whole card: scroll it below the app's sticky header first, then shoot the page.
    const snap = async name => { if (!SHOT) return; await p.evaluate(s => document.querySelector(`${s} .t3-stage`).scrollIntoView({ block: 'center' }), sel); await p.waitForTimeout(500); await p.screenshot({ path: `${SHOT}-${page}-${name}.png` }); };
    const shot = async () => md5(await cv.screenshot({ timeout: 5000 }).catch(() => Buffer.from('gone')));
    const a = await shot(); const bb = await cv.boundingBox();
    await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.mouse.move(bb.x + bb.width / 2 + 80, bb.y + bb.height / 2 + 10, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(600);
    r.turned = a !== await shot();
    await p.focus(`${sel} canvas.t3-3d`); const k0 = await shot(); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(700); r.keys = k0 !== await shot();
    const f0 = await shot(); await p.click(`${sel} [data-t3part=follicle]`); await p.waitForTimeout(900);
    r.focus = { changed: f0 !== await shot(), line: !(await p.evaluate(s => document.querySelector(`${s} [data-t3line=follicle]`).hidden, sel)), labels: await p.evaluate(s => [...document.querySelectorAll(`${s} [data-t3label]`)].map(g => g.dataset.t3label), sel), badge: await p.evaluate(s => !!document.querySelector(`${s} .t3-badge`)?.offsetParent, sel) };
    await snap('follicle');
    await p.click(`${sel} [data-t3part=follicle]`); await p.waitForTimeout(500);
    const c0 = await shot(); await p.click(`${sel} [data-t3mode=apart]`); await p.waitForTimeout(1500); r.apart = c0 !== await shot();
    r.apartCaption = await p.textContent(`${sel} .t3-phase`);
    await snap('apart');
    if (r.modes.includes('cycle')) {
      await p.click(`${sel} [data-t3mode=cycle]`); await p.waitForTimeout(1200); const x = await shot(); const cap1 = await p.textContent(`${sel} .t3-phase`);
      await p.evaluate(s => { const sc = document.querySelector(`${s} .t3-scrub`); sc.value = '650'; sc.dispatchEvent(new Event('input')); }, sel); await p.waitForTimeout(800);
      r.cycle = x !== await shot(); r.cycleCaptions = [cap1, await p.textContent(`${sel} .t3-phase`)];
      await snap('cycle');
    }
    r.stats = await p.evaluate(() => null);
  }
  await ctx.close(); return out;
}

(async () => {
  // Software WebGL by default (same as heart-ui). GL=metal uses the Mac's GPU, for when the machine is too busy for SwiftShader
  // to draw a frame in time (the block then rightly switches to its flat drawing and the 3D checks cannot run).
  const gl = process.env.GL === 'metal' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ args: gl });
  const off = await run(b, false);
  check('flag off: no 3D block on Hair or Skin', !off.hair.shown && !off.skin.shown);
  const on = await run(b, true);
  for (const pg of ['hair', 'skin']) {
    const r = on[pg];
    check(`${pg}: 3D block shown, at least 300 px wide`, r.shown && !r.flat && r.w >= 300, JSON.stringify({ shown: r.shown, flat: r.flat, w: r.w }));
    check(`${pg}: opens from a closed "Explore layers" row (one tap away)`, r.closedRow);
    check(`${pg}: "Anatomy example" badge on the drawing, also while a part is selected`, r.badge === 'Anatomy example' && r.focus?.badge, r.badge);
    check(`${pg}: four selectable parts`, r.parts.join('|') === 'Epidermis|Dermis|Subcutaneous tissue|Hair follicle', r.parts.join('|'));
    check(`${pg}: selecting Hair follicle picks it out, explains it and keeps only its labels`, r.focus?.changed && r.focus.line && r.focus.labels.length > 0 && r.focus.labels.every(l => ['shaft', 'follicle', 'bulb', 'sebaceous', 'arrector'].includes(l)), JSON.stringify(r.focus));
    check(`${pg}: arrow keys turn it`, r.keys);
    check(`${pg}: says it is an illustration, with its credit`, /not a picture of yours/.test(r.label) && /published measurements/.test(r.credit), r.label);
    check(`${pg}: parts are labelled on the drawing and in the legend`, r.labels.length >= 5 && r.legend >= 10, r.labels.join(','));
    check(`${pg}: dragging turns it`, r.turned);
    check(`${pg}: "Layers apart" pulls the layers apart`, r.apart && /pulled apart/.test(r.apartCaption || ''), r.apartCaption);
  }
  check('hair: hair-cycle animation plays with phase captions', on.hair.cycle && /anagen/.test(on.hair.cycleCaptions[0]) && /catagen|telogen/.test(on.hair.cycleCaptions[1]), JSON.stringify(on.hair.cycleCaptions));
  check('skin: no hair-cycle mode on face skin', !on.skin.modes.includes('cycle'));
  const banned = /\b(diagnos\w*|treat\w*|cure\w*|accurate|validated)\b/i;
  const texts = fs.readFileSync(path.join(ROOT, 'js/skin3d.js'), 'utf8').match(/'[^']*'|`[^`]*`/g).join(' ');
  check('no "diagnose / treat / cure / accurate / validated" in its words', !banned.test(texts), (texts.match(banned) || [])[0]);
  check('no page errors', !off.errs.length && !on.errs.length, [...off.errs, ...on.errs].join(' | '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
