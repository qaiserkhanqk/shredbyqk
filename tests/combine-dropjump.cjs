// Athlete Combine on screen: the optional single-leg landing screen ("Landing control · single leg").
// Shown to athletes in cutting sports only, as a closed "Optional" fold; under-18s need a parent's agreement (the
// Performance Lab's own record); a recording ends in plain sentences about left against right and today against the
// person's own earlier screens; the matching training waits for a yes. Logic: tests/combine-dropjump.test.mjs.
// Run: node tests/combine-dropjump.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 400) : ''}`); if (!ok) fails++; };
const BANNED = /risk score|predict|prevent|diagnos|accurate|validated/i;

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); });
  await c.route(/supabase\.co/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const vis = s => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, s);
  const text = s => p.evaluate(s => document.querySelector(s)?.innerText || '', s);
  const S = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const openFold = () => p.evaluate(() => { const d = document.querySelector('#djFold'); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); } });
  const setUp = async (combine, also = ['sport']) => {
    await p.evaluate(([combine, also]) => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.also = also; if (!also.length) { delete S.athlete; S.program = null; S.profile.area = 'fitness'; } S.combine = { sex: 'm', massKg: 75, ready: true, results: {}, history: {}, checks: {}, ...combine }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); }, [combine, also]);
    await p.goto('https://shred.local/?tab=combine', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#combineRoot #combHow', { state: 'attached', timeout: 60000 }); await p.waitForTimeout(600);
  };
  // A single-leg drop jump facing the phone, 3 landings at 120 fps: the landing knee drifts kneeInPx to the midline.
  const film = (mode, side, kneeInPx) => p.evaluate(async ([mode, side, kneeInPx]) => {
    const P = (x, y) => ({ x, y, v: 1 }), frames = [], sx = side === 'L' ? 1 : -1;
    const J = side === 'L' ? [23, 25, 27, 29, 31] : [24, 26, 28, 30, 32], O = side === 'L' ? [24, 26, 28, 30, 32] : [23, 25, 27, 29, 31];
    for (let t = 0; t < 11; t += 1 / 120) {
      const k = Math.min(2, Math.floor(t / 3.2)), u = t - k * 3.2;
      const up = t >= 9.6 ? 0 : u < 0.6 ? 100 : u < 0.8 ? 100 * (1 - (u - 0.6) / 0.2) : u < 2.4 || k === 2 ? 0 : Math.min(100, (u - 2.4) / 0.3 * 100);
      const g = u >= 0.8 && u < 1.6 && t < 9.6 ? Math.min(1, (u - 0.8) / 0.15) : 0;
      const fy = 600 - up, hy = fy - 190, px = Array.from({ length: 33 }, () => P(400, hy - 150)), hx = 400 + sx * 20, ox = 400 - sx * 20;
      px[11] = P(430, hy - 110); px[12] = P(370, hy - 110); px[23] = P(420, hy); px[24] = P(380, hy);
      px[J[0]] = P(hx, hy); px[J[1]] = P(hx - sx * kneeInPx * g, hy + 95); px[J[2]] = P(hx, fy); px[J[3]] = P(hx, fy + 6); px[J[4]] = P(hx + sx * 8, fy + 6);
      px[O[0]] = P(ox, hy); px[O[1]] = P(ox, hy + 80); px[O[2]] = P(ox, fy - 70); px[O[3]] = P(ox, fy - 64); px[O[4]] = P(ox - sx * 8, fy - 64);
      frames.push({ t: t * 1000, px });
    }
    const out = (await import('/js/combine/ui.js')).finishCombine(mode, frames, { issues: [], notes: [] }, { side });
    const box = document.querySelector('#combineResult'); box.hidden = false; box.innerHTML = out.html;
    return { ok: out.ok, say: out.say };
  }, [mode, side, kneeInPx]);

  await p.goto('https://shred.local/', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }

  // 1. Who sees it.
  await setUp({ sport: 'football', role: 'cm', age: 24 }, []);
  check('not shown to someone who is not in the app as an athlete', !(await p.$('#djFold')));
  await setUp({ sport: 'cricket', role: 'spin', age: 24 });
  check('not shown to an athlete outside the cutting sports', !(await p.$('#djFold')));
  await setUp({ sport: 'football', role: 'cm', age: 24 });
  check('shown to a football athlete, inside the Combine', await p.evaluate(() => !!document.querySelector('#combineRoot #djFold')));
  check('…as a closed fold marked "Optional", never opened for them', await p.evaluate(() => { const d = document.querySelector('#djFold'); return !!d && !d.open && /Optional/.test(d.querySelector('summary').innerText); }), await text('#djFold summary'));
  const tests0 = await p.evaluate(() => document.querySelector('#combineRoot .bar')?.parentElement.innerText || '');
  check('…and it is not one of the counted tests', /0 of 3 tests done/.test(tests0) && !(await p.$('#combineRoot .stack > details [data-crec^="c_dj_"]:not(#djFold *)')), tests0);

  // 2. What it says before anything is filmed.
  await openFold();
  const intro = await text('#djFold');
  check('says it is optional, compares only with your own screens and other leg, and gives no score', /You can skip this/.test(intro) && /own earlier screens/.test(intro) && /other leg/.test(intro) && /no score and no pass or fail/.test(intro), intro);
  check('how to film: low box, front and side, 3 each leg, 60 fps; the gentler squat option', /20–30 cm/.test(intro) && /Front view/i.test(intro) && /Side view/i.test(intro) && /60 fps/.test(intro) && /gentler option/i.test(intro));
  check('record and upload for each leg, front and side', await p.evaluate(() => ['c_dj_front', 'c_dj_side'].every(m => ['L', 'R'].every(s => document.querySelector(`#djFold [data-crec="${m}"][data-side="${s}"]`) && document.querySelector(`#djFold [data-cup="${m}"][data-side="${s}"]`))) && !!document.querySelector('#djFold [data-crec="c_dj_sls"]')));
  check('says the camera is one phone, not checked against lab equipment', /have not been checked against lab equipment/.test(intro));

  // 3. A recording: left leg, then right leg, the same day.
  const a = await film('c_dj_front', 'L', 20);
  check('left leg filmed: saved to the athlete\'s own history', a.ok && (await S()).combine.dropJump?.entries.length === 1, JSON.stringify(a));
  check('first screen: nothing to compare yet, and it says so', /first screen|other leg on the same day/.test(await text('#djResult')) && /first screen/.test((await openFold(), await text('#djSeen'))), await text('#djResult'));
  const r = await film('c_dj_front', 'R', 0);
  const res = await text('#djResult');
  check('right leg filmed: says what was seen, left against right', r.ok && /Your left knee moved inwards about \d+° more on landing than your right\./.test(res) && /left knee moved inwards/.test(r.say), res);
  await openFold();
  const seen = await text('#djSeen');
  check('the fold shows the same sentence, both legs\' angles, and the matching training', /What the camera saw/i.test(seen) && /Your left knee moved inwards about \d+° more on landing than your right\./.test(seen) && /left \d+° · right -?\d+°/.test(seen) && /Step-down/i.test(seen) && /only if you say yes/.test(seen), seen);
  const st = await S();
  check('nothing stored but angles, counts and dates', st.combine.dropJump.entries.every(e => Object.keys(e).sort().join() === 'at,fps,m,n,side,view') && !/score|band|risk|grade/i.test(JSON.stringify(st.combine.dropJump)), JSON.stringify(st.combine.dropJump).slice(0, 300));
  check('the programme is not changed until the athlete says yes', await vis('#combFocusAsk') && !(st.combine.focusApplied?.fixes || []).some(f => /one leg/.test(f.title)), JSON.stringify(st.combine.focusApplied));
  await p.click('#combineRoot #combFocusAsk [data-cact=focusYes]'); await p.waitForTimeout(300);
  check('"Update my programme" adds the matching training', ((await S()).combine.focusApplied?.fixes || []).some(f => /Knee moving inwards on one leg/.test(f.title)), JSON.stringify((await S()).combine.focusApplied));

  // 4. Against the athlete's own earlier screen.
  await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); for (const e of S.combine.dropJump.entries) e.at -= 35 * 864e5; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  await p.goto('https://shred.local/?tab=combine', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('#combineRoot #combHow', { state: 'attached', timeout: 60000 }); await p.waitForTimeout(600);
  const again = await film('c_dj_front', 'L', 2);
  check('5 weeks on: "less … than last time", with the date', again.ok && /Your left knee moved inwards about \d+° less on landing than last time \(\d+ \w+\)\./.test(await text('#djResult')), await text('#djResult'));

  // 5. Wording on screen.
  await openFold();
  const all = `${await text('#djFold')}\n${await text('#djResult')}`;
  check('the screen\'s words pass the sign-off list', all.length > 500 && !BANNED.test(all) && !/\brisk|injur|ACL/i.test(all), (all.match(new RegExp(BANNED.source + '|\\brisk|injur|ACL', 'gi')) || []).join());

  // 6. Under 18: the Performance Lab's parent agreement.
  await p.evaluate(() => localStorage.removeItem('shred_perflab_v1'));
  await setUp({ sport: 'hockey', role: 'mid', age: 15 });
  await p.waitForTimeout(500); await openFold();
  check('under 18: asks for a parent or guardian first, no record buttons', await vis('#djParent') && !(await p.$('#djFold [data-crec]')) && /parent or guardian must agree/.test(await text('#djFold')), await text('#djFold'));
  const blocked = await film('c_dj_front', 'L', 10);
  check('…and a recording is not read without it', !blocked.ok && /parent or guardian/.test(blocked.say) && !(await S()).combine.dropJump, JSON.stringify(blocked));
  await p.fill('#djParent', 'Parent A'); await p.click('#djFold [data-cact=djParentGo]'); await p.waitForTimeout(300);
  check('the box must be ticked', await vis('#djParent'));
  await p.check('#djParentOk'); await p.click('#djFold [data-cact=djParentGo]'); await p.waitForTimeout(400);
  const pf = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_perflab_v1') || 'null'));
  const me = pf?.athletes.find(x => x.userId === 'local-me');
  check('agreement is written to the Performance Lab\'s own record', me?.parentConsentAt > 0 && me.parentConsentBy === 'Parent A', JSON.stringify(me));
  await openFold();
  check('…and the screen opens, noting the agreement', !!(await p.$('#djFold [data-crec="c_dj_front"]')) && /agreement recorded \(Parent A\)/.test(await text('#djFold')), await text('#djFold'));
  check('the Performance Lab\'s own check now passes for this athlete too', await p.evaluate(async () => { const P = await import('/js/perflab.js'), db = P.loadDb(), a = P.athleteOf(db, P.LOCAL_ME)[0]; return P.uploadGate({ ...a, age: 15, ageSetAt: Date.now() }).ok; }));

  // 7. The live screen names the test and asks for the right view.
  await p.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error('no camera in the test')); });
  await p.click('#djFold [data-crec="c_dj_side"][data-side="R"]').catch(() => {}); await p.waitForTimeout(500);
  const eyebrow = await text('#liveEyebrow');
  check('recording screen: "Landing control · single leg · side view · right"', /Landing control · single leg · side view · right/i.test(eyebrow), eyebrow);

  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} FAILED` : 'combine-dropjump: all pass'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
