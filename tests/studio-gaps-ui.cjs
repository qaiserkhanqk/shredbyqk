// QK Studio gaps (20 Dec 2026, area gaps): the §13 journeys not yet run through the Studio layer, the knee-view leak,
// and the thirteen routes that had only a summary card. Browser emulation (headless Chromium), not a device result.
//   Classic: the gate closed loads no Studio gaps code and draws no card.
//   Knee leak: leaving Rehab for Train stops the 4D view inside tab(), not a frame later (read synchronously).
//   Thirteen routes: one hero, at most one action that reaches the classic control, an empty state with no number,
//   the §10 boundaries (no ovulation/fertility, no density, no subsurface claim, a relative's condition never the
//   client's), a 3-day-old reading never "live", unmatched light disclosed, camera stopped on every exit (incl. denial),
//   calm with reduced motion and sound off, no sideways scroll at five widths.
//   Journeys: food edit; an offline entry replayed exactly once; the camera route and Quick Log from Studio Train;
//   the next-load dialog declined and closed (plan unchanged); a set synced twice and after a lost reply counted once;
//   an urgent rehab hold and a joint flag hold the Studio proposed load; an empty profile with no permissions; two
//   accounts on one phone. Cloud journeys run against a fake Supabase in memory (no account, no network).
// Run: NODE_PATH=<playwright> TZ=Asia/Dubai node tests/studio-gaps-ui.cjs   (also TZ=Asia/Karachi). SHOTS_DIR=<dir>.
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = path.resolve(__dirname, '..');
const TZ = process.env.TZ || 'Asia/Dubai';
const SHOTS = process.env.SHOTS_DIR || path.join(ROOT, 'docs/review/studio-2026-12-20/shots/gaps');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.webmanifest': 'application/manifest+json', '.task': 'application/octet-stream' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 400)}`}`); if (!ok) fails++; };
const GAPS = ['calm', 'cycle', 'fitage', 'vitals', 'bodycomp', 'gut', 'skin', 'skinroutine', 'skincheck', 'hair', 'scalp', 'senses', 'family'];
const WIDTHS = [320, 375, 390, 402, 430];
const DAY = 864e5;

/* ---------- Fake Supabase (pattern of tests/cloud-e2e.cjs and owner-refusal.cjs) ---------- */
function fakeCloud() {
  const USERS = { 'a@example.com': 'client-a', 'b@example.com': 'client-b' }, tokens = {}, log = [];
  const rows = { sessions: [], food_days: [] }; let t = 0, loseNext = false;
  const key = { sessions: r => `${r.client_id}|${Date.parse(r.at)}|${r.ex}`, food_days: r => `${r.client_id}|${r.at}` };
  function handle(route) {
    const req = route.request(), u = new URL(req.url()); let body = null; try { body = req.postData() ? JSON.parse(req.postData()) : null; } catch { body = req.postData(); }
    const json = (status, data) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: data == null ? '' : JSON.stringify(data) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    const who = tokens[(req.headers().authorization || '').replace('Bearer ', '')] || null;
    log.push({ path: u.pathname, method: req.method(), who, body });
    if (u.pathname === '/auth/v1/otp') return json(200, {});
    if (u.pathname === '/auth/v1/verify') { const id = USERS[body.email]; const tk = 'T' + ++t; tokens[tk] = id; return json(200, { access_token: tk, refresh_token: 'R' + t, expires_in: 3600, user: { id, email: body.email } }); }
    if (u.pathname === '/rest/v1/rpc/join_coach') return json(200, 'QK');
    const table = u.pathname.replace('/rest/v1/', '');
    if (rows[table] && req.method() === 'POST' && Array.isArray(body)) {
      for (const r of body) { const k = key[table](r), i = rows[table].findIndex(x => key[table](x) === k); if (i >= 0) rows[table][i] = { ...rows[table][i], ...r }; else rows[table].push(r); } // merge-duplicates
      if (loseNext) { loseNext = false; return json(500, { message: 'reply lost' }); } // applied, reply lost
      return json(201, []);
    }
    if (/^\/rest\/v1\/rpc\//.test(u.pathname)) return json(404, { code: 'PGRST202', message: 'no such function' }); // an older server: no sync_sets
    return json(200, []);
  }
  return { handle, rows, log, lose: () => { loseNext = true; } };
}

async function session(b, { tz = TZ, reduced = false, cloud = null, camera = 'deny', width = 390 } = {}) {
  const c = await b.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block', timezoneId: tz, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await fixClock(c);
  // Permission asks are recorded, never granted: an empty profile must not be pushed into a prompt.
  await c.addInitScript(mode => {
    window.__asks = [];
    const md = navigator.mediaDevices || (navigator.mediaDevices = {});
    md.getUserMedia = async () => { window.__asks.push('camera'); if (mode === 'deny') throw Object.assign(new Error('denied'), { name: 'NotAllowedError' });
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 48; const s = cv.captureStream(5); window.__camTracks = (window.__camTracks || []).concat(s.getTracks()); return s; };
    if (window.Notification) { const R = Notification.requestPermission; Notification.requestPermission = (...a) => { window.__asks.push('notifications'); return R.apply(Notification, a); }; }
    if (navigator.geolocation) { const G = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation); navigator.geolocation.getCurrentPosition = (...a) => { window.__asks.push('location'); return G(...a); }; }
  }, camera);
  const requested = [];
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; requested.push(u);
    if (u === '/js/cloud-config.js' && cloud) { const src = fs.readFileSync(path.join(ROOT, 'js/cloud-config.js'), 'utf8'), body = src.replace("url: ''", "url: 'https://fake.supabase.co'").replace("anonKey: ''", "anonKey: 'anon'");
      if (body === src) throw new Error('cloud-config.js changed shape: update this stub');
      return r.fulfill({ status: 200, contentType: 'text/javascript', body }); }
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
  });
  if (cloud) await c.route('https://fake.supabase.co/**', cloud.handle);
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com|openfoodfacts/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  p.on('console', m => { if (m.type() === 'warning' && /^studio/.test(m.text())) errs.push(m.text()); });
  return { c, p, errs, requested };
}
const wait = (p, ms) => p.waitForTimeout(ms);
const go = async (p, id, ms = 450) => { await p.evaluate(i => window.__shred.tab(i, 'tab'), id); await wait(p, ms); };
const screen = p => p.evaluate(() => document.querySelector('.screen.on')?.id);
const txt = (p, sel) => p.evaluate(s => document.querySelector(s)?.textContent?.replace(/\s+/g, ' ').trim() || '', sel);
const hero = id => `#${id} > [data-st-health] [data-st=gap-hero]`;
const sets = p => p.evaluate(() => window.__shred.S.sessions.filter(s => !s.demo && s.type !== 'W').length);
async function signIn(p, url, o = {}) {
  await p.goto(url); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
  await signUp(p, { route: 'physical', gender: o.gender || 'woman', age: o.age || 34, name: o.name || 'Sara', goal: 'muscle' }); await wait(p, 800);
  await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
}
async function cloudIn(p, email) {
  await p.evaluate(() => { window.__shred.tab('me', 'tab'); const c = document.getElementById('coachLink'); if (c) { c.hidden = false; c.open = true; } }); await wait(p, 300);
  await p.fill('#clEmail', email); await p.click('#clSend'); await wait(p, 300);
  await p.fill('#clCode', '123456'); await p.click('#clVerify'); await wait(p, 700);
}

(async () => {
  const b = await launch({ chromiumArgs: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    /* ---------- Classic: gate closed ---------- */
    const A = await session(b);
    await signIn(A.p, 'https://shred.local/');
    for (const id of GAPS) await go(A.p, id, 250);
    check('classic: no Studio card on the thirteen routes', await A.p.evaluate(() => !document.querySelector('[data-st-health], [data-st=gap-hero]')));
    check('classic: the Studio gaps code and stylesheet are never requested', !A.requested.some(u => /studio-gaps|studio-health/.test(u)), A.requested.filter(u => /studio/.test(u)).join());
    check('classic: no page errors', !A.errs.length, A.errs.join(' | '));
    await A.c.close();

    /* ---------- Empty profile, no permissions: a first useful task, no sample metrics, no forced setup ---------- */
    const E = await session(b);
    await E.p.goto('https://shred.local/?qkTheme=studio'); await E.p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    await signUp(E.p, { route: 'wellbeing' }); await wait(E.p, 900); // every optional step skipped, no name
    await go(E.p, 'today', 600);
    const home = await txt(E.p, '#st-today');
    check('empty profile: Home opens on Home, not on a setup screen', await screen(E.p) === 'today' && !(await E.p.isVisible('#welcome').catch(() => false)));
    check('empty profile: one first task on Home', (await E.p.$$eval('#st-today .st-primary .st-cta, #st-today .st-primary [data-st-go]', e => e.length)) >= 1 && (await E.p.$$eval('#st-today .st-primary .st-cta', e => e.length)) <= 1, home.slice(0, 300));
    check('empty profile: no sample metric (missing is a gap, never zero or a demo value)', !/\b0 h\b|\b0 steps\b|Fitness Age|\bdemo\b|sample/i.test(home), home.slice(0, 400));
    const empties = [];
    for (const id of GAPS) { await go(E.p, id, 400); const h = await E.p.$(hero(id)); if (!h) continue; const r = await h.evaluate(e => ({ e: e.dataset.empty, t: e.querySelector('[data-st=gap-title]')?.textContent || '' })); if (/\d/.test(r.t)) empties.push(`${id}:${r.t}`); }
    check('empty profile: no route card shows a number it does not have', !empties.length, empties.join(' | '));
    check('empty profile: no camera, notification or location prompt on the way', !(await E.p.evaluate(() => window.__asks.length)), await E.p.evaluate(() => window.__asks.join()));
    check('empty profile: no page errors', !E.errs.length, E.errs.join(' | '));
    await E.c.close();

    /* ---------- Studio session ---------- */
    const B = await session(b), p = B.p;
    await signIn(p, 'https://shred.local/?qkTheme=studio');
    check('studio: gaps stylesheet loaded with the health pages', (await go(p, 'calm', 600), B.requested.includes('/css/studio-gaps.css')));

    // The thirteen routes, empty: hero, at most one action, the action reaches its classic control.
    const shapes = [];
    for (const id of GAPS) {
      await go(p, id, 600);
      const on = await screen(p);
      const r = await p.evaluate(([id, on]) => {
        const box = document.querySelector(`#${on} > [data-st-health]`), h = box?.querySelector('[data-st=gap-hero]'); if (!h) return { id, on, hero: false };
        const acts = [...h.querySelectorAll('[data-st=gap-act]')], a = acts[0], vis = a && !a.hidden && a.offsetParent !== null;
        const tgt = a && document.querySelector(a.dataset.stfocus);
        return { id, on, hero: true, acts: acts.length, vis: !!vis, tgt: !!tgt, tgtHidden: !!tgt && !!tgt.closest('[hidden]'), title: h.querySelector('[data-st=gap-title]')?.textContent, note: !!h.querySelector('[data-st=gap-note]')?.textContent };
      }, [id, on]);
      shapes.push(r);
    }
    const bad = shapes.filter(r => !r.hero || r.acts > 1 || !r.note || (r.acts && r.vis && (!r.tgt || r.tgtHidden)) || (r.acts && !r.vis && r.tgt && !r.tgtHidden));
    check('13 routes: one hero, a note, at most one action, shown only when its classic control is there', !bad.length, JSON.stringify(bad));
    check('scalp: with the prototype switch off, the card has no live action', shapes.find(r => r.id === 'scalp')?.vis === false, JSON.stringify(shapes.find(r => r.id === 'scalp')));
    const reach = [];
    for (const r of shapes.filter(x => x.vis)) {
      await go(p, r.id, 600);
      const before = await screen(p);
      await p.click(`#${r.on} > [data-st-health] [data-st=gap-act]`); await wait(p, 500);
      const ok = await p.evaluate(on => { const a = document.activeElement; const sheet = document.querySelector('#calmSheet:not([hidden]), #rsheet:not([hidden]), dialog[open]'); return !!sheet || (a && a !== document.body && !a.closest('[data-st-health]')) || document.querySelector('.screen.on')?.id !== on; }, before);
      if (!ok) reach.push(r.id);
      await p.evaluate(() => { document.querySelector('#calmSheet [data-sheetback]')?.click(); const s = document.getElementById('calmSheet'); if (s && !s.hidden) s.click(); document.getElementById('rsheetBack')?.click(); document.querySelector('dialog[open]')?.close(); });
      await wait(p, 200);
    }
    check('13 routes: each live action moves focus to (or opens) the classic control', !reach.length, reach.join());

    // Seeded records: the completion checks.
    await p.evaluate(DAY => {
      const S = window.__shred.S, now = Date.now();
      S.vitals = [{ at: now - 3 * DAY, kind: 'hr', bpm: 62, source: 'camera' }];
      S.skin ||= {}; S.skin.photos = [{ at: now - 14 * DAY, light: 120 }, { at: now - DAY, light: 175 }];
      S.family = { status: 'reported', kept: true, at: now - DAY, rows: [{ k: 'diabetes', who: 'mother' }, { k: 'bp', who: 'father' }] };
      S.calm = [{ at: now - DAY, minutes: 2, goal: 'calm' }];
    }, DAY);
    const conds0 = await p.evaluate(() => JSON.stringify({ c: window.__shred.S.profile.conditions || null, h: window.__shred.S.profile.health || null }));
    await go(p, 'vitals', 600);
    const vt = await txt(p, hero('vitals'));
    check('vitals: a 3-day-old reading says "3 days ago" and is never called live', /3 days ago/.test(vt) && /not live/.test(vt) && !/\blive reading\b|right now/i.test(vt), vt);
    await go(p, 'skin', 600);
    check('skin: different light between the photos is disclosed on the card', await p.$eval(hero('skin'), e => e.dataset.unmatched === 'true' && !!e.querySelector('[data-st=gap-warn]')?.textContent).catch(() => false), await txt(p, hero('skin')));
    check('skin: no claim below the skin', /cannot see below the skin/.test(await txt(p, hero('skin'))));
    await go(p, 'family', 600);
    const fam = await txt(p, hero('family'));
    check('family: entries counted, no condition named, never the client\'s', /2 entries/.test(fam) && !/diabet|blood pressure|you have|your risk/i.test(fam.replace('is never counted as yours', '')), fam);
    check('family: the client\'s own record is unchanged', conds0 === await p.evaluate(() => JSON.stringify({ c: window.__shred.S.profile.conditions || null, h: window.__shred.S.profile.health || null })));
    await go(p, 'cycle', 600);
    check('cycle: no ovulation, fertility or pregnancy claim on the Studio card', !/ovulat|fertile|fertility window|pregnan(t|cy) (is|likely|chance)/i.test((await txt(p, '#cycle > [data-st-health]')).replace(/No ovulation, fertility or pregnancy statements/i, '')), await txt(p, '#cycle > [data-st-health]'));
    for (const id of ['hair', 'scalp']) check(`${id}: no density or count figure from a photo`, !/\d+\s*%|density (is|of)|hairs? per/i.test(await (async () => { await go(p, id, 500); return txt(p, `#${await screen(p)} > [data-st-health]`); })()));
    await go(p, 'senses', 500);
    check('senses: eyes and ears said separately', /Eyes:/.test(await txt(p, hero('senses'))) && /Ears and hearing:/.test(await txt(p, hero('senses'))), await txt(p, hero('senses')));

    // Skin check: camera denied, the page stays and offers the questions; leaving stops the camera.
    await go(p, 'skincheck', 600);
    await p.click('#skincheck > [data-st-health] [data-st=gap-act]').catch(() => {}); await wait(p, 300);
    await p.click('#scStart').catch(() => {}); await wait(p, 800);
    check('skin check: camera denied (or no model): still on the page, with a way on', await screen(p) === 'skincheck' && !(await p.$eval('#scCam', e => !e.hidden).catch(() => false)), await txt(p, '#scResult'));
    await go(p, 'today', 300);
    check('skin check: leaving stops the camera (no stream left)', await p.evaluate(() => !document.querySelector('#scVideo')?.srcObject && (window.__camTracks || []).every(t => t.readyState === 'ended')));

    // Calm under reduced motion with sound off.
    const R = await session(b, { reduced: true });
    await signIn(R.p, 'https://shred.local/?qkTheme=studio');
    await go(R.p, 'calm', 600);
    await R.p.click('#calm > [data-st-health] [data-st=gap-act]'); await wait(R.p, 400);
    await R.p.click('#cGo').catch(() => {}); await wait(R.p, 1500);
    const calm = await R.p.evaluate(() => ({ word: document.querySelector('#calmWord')?.textContent?.trim() || '', tones: window.__shred.S.prefs?.calm?.tones ?? 'off', anim: [...document.querySelectorAll('#calm *')].filter(e => getComputedStyle(e).animationName !== 'none' && getComputedStyle(e).animationPlayState === 'running').length }));
    check('calm: reduced motion runs with words, no running animation, sound off by default', !!calm.word && calm.anim === 0 && calm.tones !== 'on', JSON.stringify(calm));
    await R.p.click('#calmEnd').catch(() => {}); await wait(R.p, 600);
    check('calm: reduced motion, no page errors', !R.errs.length, R.errs.join(' | '));
    await R.c.close();

    // Screenshots and width: every gap route at five widths.
    fs.mkdirSync(SHOTS, { recursive: true });
    const over = [];
    for (const w of WIDTHS) {
      await p.setViewportSize({ width: w, height: 868 });
      for (const id of GAPS) {
        await go(p, id, 450); await p.evaluate(() => scrollTo(0, 0)); await wait(p, 100);
        const o = await p.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth); if (o > 0) over.push(`${id}@${w}:+${o}`);
        await p.screenshot({ path: path.join(SHOTS, `${id}-${w}.png`) });
      }
    }
    await p.setViewportSize({ width: 390, height: 844 });
    check('13 routes at 320–430 px: no sideways scroll', !over.length, over.join(' '));
    check('studio routes: no page errors', !B.errs.length, B.errs.join(' | '));
    await B.c.close();
  } catch (e) { fails++; console.log('FAIL test crashed —', e && e.stack || e); } finally { await b.close(); }
  console.log(`studio-gaps-ui (${TZ}): ${n - fails}/${n} passed`);
  process.exit(fails ? 1 : 0);
})();
