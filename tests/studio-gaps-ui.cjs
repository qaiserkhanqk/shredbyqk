// 26 Dec 2026, deliberate (QK: "all scores on the home page", "Longevity is the assessments", "extremely simple"): Studio adds no block of its own to Nutrition or Longevity.
// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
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
// Screenshots are written as PNG; the committed set was converted with cwebp -q 70 (as tools/studio-shots.cjs does).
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
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com|openfoodfacts/, r => r.fulfill({ status: 200, body: '' }));
  if (cloud) await c.route('https://fake.supabase.co/**', cloud.handle); // registered last: Playwright tries the newest route first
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

async function q0seedRehab(p) {
  await p.evaluate(DAY => {
    const S = window.__shred.S, now = Date.now(), start = now - 26 * DAY;
    S.rehab ||= {};
    S.rehab.active = { cond: 'hamstring', startedAt: start, phase: 1, phaseStartedAt: now - 20 * DAY, injured: 'R', postOp: false, diagnosed: true, acts: [], psfs: [{ at: start, score: 5, ratings: [5] }],
      usualMorning: 2, checkins: [], tests: [], kneeTests: [], notes: [], consult: null, painLimit: 3, doseLevel: 1, sessionsPerWeek: 2, lastReassessAt: start };
  }, DAY);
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
    check('empty profile: no sample metric (missing is a gap, never zero or a demo value)', !/\b0 h\b|\b0 steps\b|\bdemo\b|sample/i.test(home), home.slice(0, 400));
    // 28 Dec 2026, deliberate: the rings now stand beside the twin inside this card, so their names are here. A name is not a value: no ring may show a number.
    const rings = await E.p.$$eval('#st-today [data-score]', xs => xs.map(x => x.innerText.replace(/\s+/g, ' ').trim()));
    check('empty profile: every ring is there and none shows a number', rings.length === 8 && rings.every(r => !/\d/.test(r)), rings);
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
        const box = document.querySelector(`#${on} > [data-st-health]`), h = box?.querySelector('[data-st=gap-hero]'); if (!h) return { id, on, hero: false, quiet: !!box?.querySelector('[data-st=gap-note]')?.textContent || (on === 'cycle' && /not medical advice|Period tracking is off\./.test(document.querySelector('#cycleRoot')?.textContent || '')) || (on === 'fitage' && /cannot measure your biological age/.test([...document.querySelectorAll('#fitage > p')].filter(e => e.checkVisibility()).map(e => e.textContent).join(' '))) };
        const acts = [...h.querySelectorAll('[data-st=gap-act]')], a = acts[0], vis = a && !a.hidden && a.offsetParent !== null;
        const tgt = a && document.querySelector(a.dataset.stfocus);
        return { id, on, hero: true, acts: acts.length, vis: !!vis, tgt: !!tgt, tgtHidden: !!tgt && !!tgt.closest('[hidden]'), title: h.querySelector('[data-st=gap-title]')?.textContent, note: !!h.querySelector('[data-st=gap-note]')?.textContent };
      }, [id, on]);
      shapes.push(r);
    }
    // 27 Dec 2026 (QK: "way too crowded", every screen): with nothing saved the card repeated the page, so only its boundary
    // line stays (fitage: the page's own first line is that sentence). The line itself is still required on every route.
    const bad = shapes.filter(r => !r.hero ? !r.quiet : r.acts > 1 || !r.note || (r.acts && r.vis && (!r.tgt || r.tgtHidden)) || (r.acts && !r.vis && r.tgt && !r.tgtHidden));
    check('13 routes: one hero or the note alone, always a note, at most one action, shown only when its classic control is there', !bad.length, JSON.stringify(bad));
    for (const [id, btn] of [['skincheck', '#scStart'], ['scalp', '#spStart']]) { await go(p, id, 600); // 31 Dec 2026: nothing saved = the page's own Scan button and nothing repeating it
      const r = await p.evaluate(([id, btn]) => { const see = e => !!e && !e.hidden && e.offsetParent !== null; return { own: see(document.querySelector(btn)), scans: [...document.querySelectorAll(`#${id} button`)].filter(b => see(b) && /scan (face|scalp)|face scan|scalp photos/i.test(b.textContent)).map(b => b.textContent.trim()), hero: !!document.querySelector(`#${id} > [data-st-health] [data-st=gap-hero]`) }; }, [id, btn]);
      check(`${id}: with the scanner on (its default), one scan button and no second card`, r.own && r.scans.length === 1 && !r.hero, JSON.stringify(r)); }
    // The camera and layer views fill the phone: the page's entrance must not leave a transform behind (it trapped them under the tabs, 31 Dec 2026).
    for (const [id, box] of [['skincheck', 'scCam'], ['skincheck', 'scLayer'], ['scalp', 'slCam'], ['scalp', 'slLayer']]) { await go(p, id, 700);
      const r = await p.evaluate(async b => { const e = document.getElementById(b), was = e.hidden; e.hidden = false; document.body.classList.add('sc-live'); /* set by both scanners when they open */ const live = e.getBoundingClientRect(); document.body.classList.remove('sc-live'); await Promise.all(e.closest('.screen').getAnimations().map(x => x.finished)); const q = e.getBoundingClientRect(), under = document.elementFromPoint(innerWidth / 2, innerHeight - 40), o = { top: q.top, h: Math.round(q.height), want: innerHeight, live: live.top === 0 && Math.round(live.height) === innerHeight, over: !!under && !under.closest('.tabs, .ask-bar') }; e.hidden = was; return o; }, box);
      check(`${id}: #${box} fills the screen, above the tabs`, r.top === 0 && r.h === r.want && r.live && r.over, JSON.stringify(r)); }
    await p.evaluate(() => { const k = 'shred_proto_flags_v1', f = JSON.parse(localStorage.getItem(k) || '{}'); f.scalpScanner = false; localStorage.setItem(k, JSON.stringify(f)); });
    await go(p, 'hair', 300); await go(p, 'scalp', 600);
    check('scalp: with the prototype switch off, no live action and the off notice instead', await p.evaluate(() => { const a = document.querySelector('#scalp > [data-st-health] [data-st=gap-act]'); return (!a || a.hidden) && !document.getElementById('spOff')?.hidden; }), await txt(p, '#scalp'));
    await p.evaluate(() => { const k = 'shred_proto_flags_v1', f = JSON.parse(localStorage.getItem(k) || '{}'); delete f.scalpScanner; localStorage.setItem(k, JSON.stringify(f)); });
    const reach = [];
    for (const r of shapes.filter(x => x.vis)) {
      await go(p, r.id, 600);
      const before = await screen(p);
      const chooser = p.waitForEvent('filechooser', { timeout: 1500 }).then(() => true).catch(() => false); // a photo action opens the classic picker
      await p.click(`#${r.on} > [data-st-health] [data-st=gap-act]`); await wait(p, 500);
      const picked = await chooser;
      const ok = picked || await p.evaluate(on => { const a = document.activeElement; const sheet = document.querySelector('#calmSheet:not([hidden]), #rsheet:not([hidden]), dialog[open]'); return !!sheet || (a && a !== document.body && !a.closest('[data-st-health]')) || document.querySelector('.screen.on')?.id !== on; }, before);
      if (!ok) reach.push(r.id);
      await p.evaluate(() => { document.querySelector('#calmSheet [data-sheetback]')?.click(); const s = document.getElementById('calmSheet'); if (s && !s.hidden) s.click(); document.getElementById('rsheetBack')?.click(); document.querySelector('dialog[open]')?.close(); });
      await wait(p, 200);
    }
    check('13 routes: each live action moves focus to (or opens) the classic control', !reach.length, reach.join());

    // 20 Dec 2026: start-up after a reload in Studio. Module-level state read by tab()/persist() during start-up must be
    // declared before it runs (two `let`s were read in their temporal dead zone: "Cannot access … before initialization").
    const tdz = []; const onC = m => { if (/before initialization/.test(m.text())) tdz.push(m.text().slice(0, 120)); }; p.on('console', onC);
    await go(p, 'vitals', 400); await p.reload(); await p.waitForFunction(() => window.__shred, null, { timeout: 20000 }).catch(() => {}); await wait(p, 1200);
    p.off('console', onC);
    check('reload in Studio: start-up reads no variable before it exists', !tdz.length, tdz.join(' | '));
    await go(p, 'vitals', 600);
    check('reload in Studio: the app starts and the route card is drawn', await p.evaluate(() => !!window.__shred && !!document.querySelector('#vitals > [data-st-health] :is([data-st=gap-hero], [data-st=gap-note])')), await p.evaluate(() => typeof window.__shred));
    // Knee-view leak: leaving Rehab for Train must stop the 4D view inside tab(), read in the same task, 20 times.
    await q0seedRehab(p);
    const leaks = [];
    for (let i = 0; i < 20; i++) {
      await go(p, 'rehab', 250);
      await p.click('[data-st=knee-motion]').catch(() => {}); await wait(p, 120 + (i % 4) * 90); // a frame may be in flight
      const r = await p.evaluate(() => { const had = document.querySelectorAll('.st4d').length; window.__shred.tab('train', 'tab'); return { had, left: document.querySelectorAll('.st4d').length }; });
      if (r.left) leaks.push(`${i}:${r.left}`);
      if (i === 0) check('knee leak: the view was open before the Train tap', r.had >= 1, JSON.stringify(r));
    }
    await wait(p, 900);
    check('knee leak: no 4D view left at the Train tap (read synchronously), 20 of 20', !leaks.length, leaks.join());
    check('knee leak: none appears later either (a frame in flight draws nothing back)', await p.evaluate(() => !document.querySelector('.st4d')));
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
    check('cycle: no ovulation, fertility or pregnancy claim on the Studio card', !/ovulat|fertile|fertility window|pregnan(t|cy) (is|likely|chance)/i.test(await txt(p, '#cycle > [data-st-health]')), await txt(p, '#cycle > [data-st-health]'));
    for (const id of ['hair', 'scalp']) check(`${id}: no density or count figure from a photo`, !/\d+\s*%|density (is|of)|hairs? per/i.test(await (async () => { await go(p, id, 500); return txt(p, `#${await screen(p)} > [data-st-health]`); })()));
    // 27 Dec 2026, deliberate (QK: way too crowded): with nothing answered only the card's safety line shows; the two lines come with the first answer.
    await go(p, 'senses', 500);
    check('senses, nothing answered: the safety line is on the card', /not an eye or hearing test\. Sudden changes go straight to urgent advice/.test(await txt(p, '#senses > [data-st-health]')), await txt(p, '#senses > [data-st-health]'));
    await p.evaluate(async () => { const { AREAS: SENSE_AREAS } = await import('/js/senses.js'), S = window.__shred.S; window.__senses0 = S.senses; S.senses = { ...(S.senses || {}), answers: { [SENSE_AREAS.find(x => x.id === 'eyes').qs[0].id]: false }, answeredAt: Date.now() }; });
    await go(p, 'today', 300); await go(p, 'senses', 500);
    check('senses: eyes and ears said separately', /Eyes:/.test(await txt(p, hero('senses'))) && /Ears and hearing:/.test(await txt(p, hero('senses'))), await txt(p, hero('senses')));
    await p.evaluate(() => { window.__shred.S.senses = window.__senses0; });

    // Skin check: camera denied, the page stays and offers the questions; leaving stops the camera.
    await go(p, 'skincheck', 600);
    await p.click('#scStart').catch(() => {}); await wait(p, 800);
    check('skin check: camera denied (or no model): still on the page, with a way on', await screen(p) === 'skincheck' && !(await p.$eval('#scCam', e => !e.hidden).catch(() => false)), await txt(p, '#scResult'));
    await go(p, 'today', 300);
    check('skin check: leaving stops the camera (no stream left)', await p.evaluate(() => !document.querySelector('#scVideo')?.srcObject && (window.__camTracks || []).every(t => t.readyState === 'ended')));

    // Calm under reduced motion with sound off.
    const R = await session(b, { reduced: true });
    await signIn(R.p, 'https://shred.local/?qkTheme=studio');
    await go(R.p, 'calm', 600);
    await R.p.click('#calmNow'); /* 27 Dec 2026: the page's own button; the card that repeated it is gone while nothing is saved */ await wait(R.p, 400);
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
    // 200 % text at 320 px, and right-to-left (Urdu) at 320 px: the cards still fit.
    await p.setViewportSize({ width: 320, height: 868 });
    const big = [];
    for (const [label, set] of [['200%', () => { document.documentElement.style.fontSize = '200%'; }], ['rtl', () => { document.documentElement.style.fontSize = ''; document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ur'; }]]) {
      await p.evaluate(set);
      for (const id of GAPS) { await go(p, id, 300); const o = await p.evaluate(i => { const h = document.querySelector(`.screen.on > [data-st-health] [data-st=gap-hero]`); return { o: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth, clip: h ? [...h.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible').length : 0 }; }, id); if (o.o > 0 || o.clip) big.push(`${id}@${label}:${o.o}/${o.clip}`); }
    }
    await p.evaluate(() => { document.documentElement.style.fontSize = ''; document.documentElement.dir = 'ltr'; document.documentElement.lang = 'en'; });
    check('13 cards at 320 px with 200 % text and right-to-left: no sideways scroll, nothing clipped', !big.length, big.join(' '));
    await p.setViewportSize({ width: 390, height: 844 });
    check('13 routes at 320–430 px: no sideways scroll', !over.length, over.join(' '));
    check('studio routes: no page errors', !B.errs.length, B.errs.join(' | '));
    await B.c.close();

    /* ---------- Journeys through Studio, against a fake Supabase ---------- */
    const cloud = fakeCloud();
    const J = await session(b, { cloud }), q = J.p;
    await signIn(q, 'https://shred.local/?qkTheme=studio', { name: 'Sara' });
    await cloudIn(q, 'a@example.com');
    await q.fill('#clInvite', 'QKTEST').catch(() => {}); await q.click('#clJoin').catch(() => {}); await wait(q, 1500);
    check('cloud: person A signed in and joined (fake server)', await q.evaluate(() => !!window.__shred.S.cloud?.coach && window.__shred.S.ownerUid === 'client-a'), await q.evaluate(() => JSON.stringify({ c: window.__shred.S.cloud?.coach, o: window.__shred.S.ownerUid })));
    const sync = async () => { await q.evaluate(() => dispatchEvent(new Event('online'))); await wait(q, 1800); };
    const todayKey = await q.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });

    // Food: add, edit, delete stays covered in studio-home-ui; here add → edit through Studio Nutrition.
    await go(q, 'food');
        await q.fill('#foodSearch', 'roti'); await wait(q, 300); await q.click('#foodResults [data-ref*=\'"roti"\']'); await wait(q, 300); await q.click('#fsSave'); await wait(q, 500);
    const h1 = await txt(q, '#foodToday .fs-eat'), e1 = await q.evaluate(() => window.__shred.S.food.log.map(e => ({ id: e.id, kcal: e.kcal, n: e.opts?.servings })));
    await q.click('#foodLog [data-edit]'); await wait(q, 300);
    await q.click('[data-step="0.5"]'); await wait(q, 150); await q.click('#fsSave'); await wait(q, 500);
    const e2 = await q.evaluate(() => window.__shred.S.food.log.map(e => ({ id: e.id, kcal: e.kcal, n: e.opts?.servings, name: e.name })));
    check('food edit: the same entry changed in place (one entry, same id, new amount)', e2.length === 1 && e2[0].id === e1[0].id && e2[0].kcal > e1[0].kcal, JSON.stringify([e1, e2]));
    check('food edit: Studio Nutrition shows the edited value', (await txt(q, '#foodToday .fs-eat')) !== h1, h1);
    // Offline entry → back online → the coach's copy holds it exactly once, also after another sync.
    await J.c.setOffline(true);
        await q.fill('#foodSearch', 'egg'); await wait(q, 400); await q.click('#foodResults [data-ref]'); await wait(q, 300); await q.click('#fsSave'); await wait(q, 500);
    const offName = await q.evaluate(() => window.__shred.S.food.log.at(-1)?.name);
    const sentOffline = cloud.log.filter(r => r.path === '/rest/v1/food_days').length;
    await J.c.setOffline(false); await sync(); await sync();
    const day = cloud.rows.food_days.find(r => r.client_id === 'client-a' && r.at === todayKey);
    const times = (day?.items || []).filter(i => i.name === offName).length;
    check('offline entry: saved on the phone while offline', !!offName && (await q.evaluate(n => window.__shred.S.food.log.filter(e => e.name === n).length, offName)) === 1, offName);
    check('offline entry: replayed once when back online (one item in the day, after two syncs)', times === 1 && cloud.log.filter(r => r.path === '/rest/v1/food_days').length > sentOffline, JSON.stringify(day?.items));

    // Train: Studio start → workout; Quick Log from the exercise sheet; the camera route.
    await go(q, 'train');
    const k0 = await q.evaluate(() => (window.__shred.dayItems() || [])[0]?.[0]);
    await q.click('#nextBtn').catch(() => {}); await wait(q, 500); // 27 Dec 2026: one Start on Training
    if (await q.$('#rsheet:not([hidden]) #planStart')) { await q.click('#planStart'); await wait(q, 700); }
    check('Studio Train opens the workout log', await screen(q) === 'workout', await screen(q));
    const s0 = await sets(q);
    // Quick Log. With the default "quick" logging, Start opens the workout list with weights filled in ("Tick each
    // set as you finish it", js/app.js beginFlow): that list is Quick Log. Studio's "Log set" is its tick.
    check('Quick Log: Studio Train starts the quick log (weights filled in, one ✓ per set)', await q.evaluate(() => (window.__shred.S.prefs?.logMode || 'quick') === 'quick' && !!document.querySelector('#wlList .wl-row.wl-next [data-wltick]')));
    const sq0 = await sets(q);
    await q.click('#st-workout [data-st-logset]'); await wait(q, 800);
    check('Quick Log: one tap on Studio "Log set" logs one set', (await sets(q)) === sq0 + 1, `${sq0} → ${await sets(q)}`);
    await q.evaluate(() => { const r = document.getElementById('rsheet'); if (r && !r.hidden) document.getElementById('rsheetBack')?.click(); document.querySelector('#setLoadChoice')?.close(); });
    // An exercise QK coaches with a timer opens its classic sheet from the same list.
    const coach = await q.$('#wlList [data-wlcoach]');
    if (coach) { await coach.click(); await wait(q, 600); check('Quick Log: a timed exercise opens its classic sheet from the list', await q.evaluate(() => !document.getElementById('setup')?.hidden)); await q.evaluate(() => { document.getElementById('setup').hidden = true; }); }
    await go(q, 'workout', 500);
    const camBtn = await q.$('#wlList [data-wlcam]');
    if (camBtn) {
      await camBtn.click(); await wait(q, 1500);
      const camState = await q.evaluate(() => ({ asks: window.__asks.filter(a => a === 'camera').length, live: (window.__camTracks || []).filter(t => t.readyState === 'live').length, on: document.querySelector('.screen.on')?.id }));
      check('camera route: the form check asks for the camera; denied, nothing keeps running', camState.asks >= 1 && camState.live === 0, JSON.stringify(camState));
      check('camera route: denied, the live view says why', /Camera blocked/.test(await txt(q, '#live, .live, body')), '');
      const nCam = await sets(q);
      await q.click('#endLive'); await wait(q, 800); // the way out a person has: the overlay covers the tabs
      if (await q.isVisible('#doneBtn').catch(() => false)) { await q.click('#doneBtn'); await wait(q, 800); }
      await q.evaluate(() => { document.getElementById('rsheetBack')?.click(); }); await go(q, 'workout', 600);
      check('camera route: a denied camera records no set (End set, then Done)', (await sets(q)) === nCam && !(await q.isVisible('#summary').catch(() => false)), `${nCam} → ${await sets(q)}`);
      check('camera route: back on the workout, Studio still shows the current set', !!(await q.$('#st-workout')) && await screen(q) === 'workout', await screen(q));
    } else check('camera route: no form-check button for these exercises (none has a camera model)', true);

    // Next-load dialog: declined, then closed. The plan does not change.
    const before = await q.evaluate(() => JSON.stringify({ plan: window.__shred.S.plan, prog: window.__shred.S.prog || null }));
    // A weighted exercise with no set yet: its first set, heavy and reported "Max", makes the app offer a lighter next
    // set ("Next set only"). The person ticks that row in the list under the Studio card.
    const dlg = async how => {
      const row = await q.evaluate(() => { const r = [...document.querySelectorAll('#wlList .wl-row:not(.done)')].find(x => x.querySelector('[data-wlf="kg"]') && x.querySelector('[data-wltick]') && !window.__shred.S.sessions.some(s => s.ex === x.dataset.wlk && !s.demo)); return r ? { k: r.dataset.wlk, n: r.dataset.wln } : null; });
      if (!row) return { skipped: 'no weighted exercise without a set' };
      const sel = `#wlList .wl-row[data-wlk="${row.k}"][data-wln="${row.n}"]`;
      await q.evaluate(sel => { const i = document.querySelector(sel + ' [data-wlf="kg"]'); i.value = '60'; i.dispatchEvent(new Event('change', { bubbles: true })); }, sel); await wait(q, 300);
      await q.click(sel + ' [data-wltick]'); await wait(q, 700);
      const feel = await q.$('#wlList .wl-feel [data-wlfeel="0"]'); if (!feel) return { skipped: 'no feel buttons', k: row.k };
      await feel.click(); await wait(q, 500);
      if (!(await q.$('#setLoadChoice[open]'))) return { skipped: 'no dialog (no lighter option)', k: row.k };
      const kg0 = await q.evaluate(k => window.__shred.S.sessions.filter(s => s.ex === k).at(-1)?.nextLoad, row.k);
      if (how === 'keep') await q.click('#setLoadChoice [data-load=keep]'); else await q.keyboard.press('Escape');
      await wait(q, 400);
      const after = await q.evaluate(k => ({ nl: window.__shred.S.sessions.filter(s => s.ex === k).at(-1)?.nextLoad, gone: !document.querySelector('#setLoadChoice') }), row.k);
      return { k: row.k, kg0, ...after };
    };
    await go(q, 'workout', 400);
    const d1 = await dlg('keep');
    if (!d1.skipped) check('next-load dialog: Keep records the safe default and closes', d1.gone && d1.nl?.action === 'keep' && d1.nl.kg === d1.kg0?.kg, JSON.stringify(d1));
    else check(`next-load dialog (Keep): not reached — ${d1.skipped}`, false, JSON.stringify(d1));
    const d2 = await dlg('close');
    if (!d2.skipped) check('next-load dialog: closing (Escape) keeps the safe default', d2.gone && d2.nl?.action === 'keep', JSON.stringify(d2));
    else check(`next-load dialog (close): not reached — ${d2.skipped}`, false, JSON.stringify(d2));
    check('next-load dialog: the plan and progression are unchanged after Keep / close', before === await q.evaluate(() => JSON.stringify({ plan: window.__shred.S.plan, prog: window.__shred.S.prog || null })));

    // Duplicate cloud sync of a set: synced twice, and once more after a reply was lost. Counted once.
    await sync();
    cloud.lose(); await sync(); await sync();
    const local = await q.evaluate(() => window.__shred.S.sessions.filter(s => !s.demo).map(s => `${Date.parse(new Date(s.at).toISOString())}|${s.ex}`));
    const server = cloud.rows.sessions.filter(r => r.client_id === 'client-a').map(r => `${Date.parse(r.at)}|${r.ex}`);
    const posts = cloud.log.filter(r => r.path === '/rest/v1/sessions' && r.method === 'POST').length;
    check('set sync: every set on the server once, with the time it was logged (no copy with a new time)', local.length > 0 && server.length === local.length && local.every(k => server.filter(x => x === k).length === 1), JSON.stringify({ local, server }));
    check('set sync: the sets were sent more than once (retries really happened)', posts >= 2, posts);

    // Restrictions other than pain hold the Studio proposed load.
    // 27 Dec 2026, deliberate (QK: "way too crowded"): the set card left Training. The held weight is now in the hold line, on
    // Training and on the workout bar; it is read here on the bar, for the exercise whose own weight was raised above last time.
    // (Since 27 Dec 2026 the row itself is held too, a member's OWN raised weight included: tests/joint-hold-weight.test.mjs.)
    const proposed = async () => { await q.evaluate(() => window.__shred.openWorkLog([window.__holdK])); await wait(q, 700);
      return q.evaluate(() => { const S = window.__shred.S, t0 = new Date().setHours(0, 0, 0, 0), why = document.querySelector('#st-workout [data-st-hold]')?.textContent || '', m = /last time: ([\d.]+)/.exec(why);
        const l = S.sessions.filter(s => s.ex === window.__holdK && s.kg > 0 && !s.demo && s.type !== 'W' && s.at < t0).sort((a, b) => b.at - a.at)[0];
        return { last: l ? l.kg : null, prop: m ? +m[1] : null, why, name: window.__holdK }; }); };
    // A last working set two days ago, lighter than today's plan, so an increase would show.
    await q.evaluate(DAY => { const S = window.__shred.S, k = (window.__shred.dayItems() || []).find(r => window.__shred.rxFor(r[0])?.kg > 0)?.[0]; if (!k) return; window.__holdK = k; const r = window.__shred.rxFor(k); S.sessions = S.sessions.filter(s => s.ex !== k); const kg = 40; for (let i = 0; i < 3; i++) S.sessions.unshift({ ex: k, at: Date.now() - 2 * DAY + i * 3e5, kg, reps: 8, good: 8, target: 8 });
      // The person told QK a heavier usual weight (the classic "I know my weight" override), so today's plan is above last time.
      ((S.prog ||= {}).override ||= {})[k] = { kg: 50, at: Date.now() - DAY, known: true }; S.wl = null; }, DAY);
    const free = await proposed();
    check('restrictions: baseline read (a last time, and no hold line when nothing holds)', !!free && free.last != null && !free.why, JSON.stringify(free));
    await q.evaluate(() => { const S = window.__shred.S; (S.rehab ||= {}).warning = { at: Date.now(), level: 'urgent', hits: ['q1'] }; });
    const urg = await proposed();
    check('urgent rehab hold: the proposed load is not above last time, and says why (not "pain")', !urg || urg.prop == null || (urg.prop <= urg.last && !/you reported pain/.test(urg.why)), JSON.stringify({ free, urg }));
    await q.evaluate(() => { delete window.__shred.S.rehab.warning; });
    await q.evaluate(DAY => { const S = window.__shred.S, k = (window.__shred.dayItems() || [])[0]?.[0]; S.jointFlags = (S.jointFlags || []).concat(Object.keys(window.__shred.S.sessions.reduce((a, s) => (a[s.ex] = 1, a), {})).map(ex => ({ ex, at: Date.now() - DAY, area: 'knee' }))); }, DAY);
    const jf = await proposed();
    check('injury restriction (joint pain flagged on the exercise): Studio proposed not above last time, with that reason', !!jf && jf.prop != null && jf.prop <= jf.last && /joint pain was flagged/.test(jf.why), JSON.stringify({ free, jf }));
    await q.evaluate(() => { window.__shred.S.jointFlags = []; });

    // Ask Muhammad from Studio (coach-rest-perf.md open items 1–2): Nutrition, Train, Bloods, Brain carry only a reference;
    // asking from the workout leaves the rest timer running and keeps typed input.
    const askOpen = async sel => { await q.click(sel); await wait(q, 600); return q.evaluate(() => ({ on: document.querySelector('.screen.on')?.id, kind: document.querySelector('#askQK')?.dataset.kind, status: document.querySelector('#askQK')?.dataset.status })); };
    const askBack = async () => { await q.evaluate(() => (document.querySelector('[data-askback]') || document.getElementById('askBack2'))?.click()); await wait(q, 700); };
    await go(q, 'food');
    // the per-meal Ask button left with the Studio block; Talk, at the top of every page, answers about any meal.
    await q.evaluate(DAY => { const S = window.__shred.S, now = Date.now(), d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      (S.longevity ||= {}).bloods = [{ id: 'ldl', si: 3.6, value: 3.6, unit: 'mmol/L', at: now - 20 * DAY, lo: null, hi: 3, via: 'report', confirmed: true, source: 'City Lab' }];
      S.moodLog = (S.moodLog || []).filter(m => m.day !== day).concat([{ day, at: now - 3600e3, mood: 4, energy: 2 }]); }, DAY);
    await go(q, 'bloods', 700);
    const resBtn = await q.$('#bloods [data-askqk^="result:"]');
    check('Ask Muhammad: Bloods offers it on a result, by test and sample time only', !!resBtn && /^result:ldl@\d+$/.test(await resBtn.getAttribute('data-askqk')), resBtn ? await resBtn.getAttribute('data-askqk') : await txt(q, '#bloods > [data-st-health]'));
    if (resBtn) { const a = await askOpen('#bloods [data-askqk^="result:"]'); check('Ask Muhammad (result): asks before reading a private record', a.on === 'talk' && a.kind === 'result' && a.status === 'needs-permission', JSON.stringify(a)); await askBack(); }
    await go(q, 'brain', 700);
    const ckBtn = await q.$('#brain [data-askqk^="checkin:"]');
    check('Ask Muhammad: Mind offers it on today\'s check-in, by day only', !!ckBtn && /^checkin:\d{4}-\d{2}-\d{2}$/.test(await ckBtn.getAttribute('data-askqk')), ckBtn ? await ckBtn.getAttribute('data-askqk') : 'none');
    // 26 Dec 2026, deliberate (QK: extremely simple Mind): it sits in the closed "Focus and energy" fold on the Brain side, so open that as a member does.
    if (ckBtn) { await q.click('.mind-seg [data-mindview=brain]'); await wait(q, 400); if (!(await q.$eval('#brain .st-brain-more', d => d.open))) await q.click('#brain .st-brain-more > summary'); await wait(q, 300); }
    if (ckBtn) { const a = await askOpen('#brain [data-askqk^="checkin:"]'); check('Ask Muhammad (check-in): asks before reading a private record', a.kind === 'checkin' && a.status === 'needs-permission', JSON.stringify(a)); await askBack(); }
    // Workout: a set logged (rest timer running), a weight typed, then Ask Muhammad about last time and back.
    await q.evaluate(() => { /* 29 Dec 2026: the day opens with McGill's Big 3 (no weight, no earlier set), so this opens the list without them */ const ids = (window.__shred.dayItems() || []).map(x => x[0]).filter(k => !['mcgillCurlUp', 'sidePlank', 'birdDog'].includes(k)); /* and the list now stays on the lift last ticked; an earlier check here ticked one with no earlier day, so that note is cleared */ if (window.__shred.S.wl) delete window.__shred.S.wl.onEx; window.__shred.openWorkLog(ids); }); await wait(q, 700);
    const exBtnSel = '#st-workout [data-askqk^="exercise:"]';
    const openMore = () => q.evaluate(() => { if (!document.querySelector('#st-workout [data-askqk]')) document.querySelector('#st-workout [data-st-barmore]')?.click(); }); // behind the dots since 27 Dec 2026
    await q.click('#st-workout [data-st-logset]').catch(() => {}); await wait(q, 900);
    await q.evaluate(() => { const r = document.getElementById('rsheet'); if (r && !r.hidden) document.getElementById('rsheetBack')?.click(); document.querySelector('#setLoadChoice')?.close(); }); await wait(q, 200);
    const rest1 = await q.evaluate(() => ({ shown: !document.getElementById('wlRest')?.hidden, t: document.getElementById('wlRestT')?.textContent }));
    const typed = await q.evaluate(() => { const i = document.querySelector('#wlList .wl-row.wl-next [data-wlf="kg"]'); if (!i) return null; i.focus(); i.value = '33.5'; i.dispatchEvent(new Event('input', { bubbles: true })); return { k: i.closest('.wl-row').dataset.wlk, n: i.closest('.wl-row').dataset.wln }; });
    await openMore(); await wait(q, 200);
    const exBtn = await q.$(exBtnSel);
    if (exBtn && typed) {
      check('Ask Muhammad: Train offers it about last time, by time and exercise only', /^exercise:\d+\|[\w-]+$/.test(await exBtn.getAttribute('data-askqk')), await exBtn.getAttribute('data-askqk'));
      const a = await askOpen(exBtnSel);
      check('Ask Muhammad (set): the answer opens from the record', a.on === 'talk' && a.kind === 'exercise' && a.status === 'ok', JSON.stringify(a));
      await askBack();
      const back = await q.evaluate(t => ({ on: document.querySelector('.screen.on')?.id, rest: !document.getElementById('wlRest')?.hidden, t: document.getElementById('wlRestT')?.textContent, v: document.querySelector(`#wlList .wl-row[data-wlk="${t.k}"][data-wln="${t.n}"] [data-wlf="kg"]`)?.value }), typed);
      const secs = x => { const m = /(\d+):(\d+)/.exec(x || ''); return m ? +m[1] * 60 + +m[2] : null; };
      check('Ask Muhammad from the workout: back on the workout, the rest timer still running and not restarted', back.on === 'workout' && (!rest1.shown || (back.rest && (secs(back.t) == null ? back.t === 'Ready' : secs(back.t) <= secs(rest1.t)))), JSON.stringify({ rest1, back }));
      check('Ask Muhammad from the workout: the typed weight is still there', back.v === '33.5', JSON.stringify(back));
    } else check('Ask Muhammad: Train button present (needs a set from before today)', false, JSON.stringify({ exBtn: !!exBtn, typed }));
    // Two accounts on one phone: B is refused while A's records are here; after "Delete all my data" B sees none of A's.
    await q.evaluate(() => document.getElementById('clOut')?.click()); await wait(q, 500);
    const atB = cloud.log.length;
    await cloudIn(q, 'b@example.com');
    check('two accounts: B is refused while the phone holds A\'s records, and B\'s account gets no request', await q.evaluate(() => window.__shred.S.ownerUid === 'client-a' && !window.__shred.S.cloud?.session) && !cloud.log.slice(atB).some(r => r.who === 'client-b'));
    await q.evaluate(() => { const i = document.getElementById('wipeConfirm'); i.value = 'DELETE'; i.dispatchEvent(new Event('input')); document.getElementById('wipeBtn').click(); });
    await q.waitForLoadState('load'); await wait(q, 2000);
    if (await q.isVisible('#obSignIn').catch(() => false)) await q.click('#obSignIn'); else await q.click('#meBtn').catch(() => {});
    await wait(q, 400); await cloudIn(q, 'b@example.com');
    check('two accounts: after the wipe B connects', await q.evaluate(() => window.__shred.S.ownerUid === 'client-b'), await q.evaluate(() => window.__shred.S.ownerUid));
    const leak = [];
    const aNames = [...new Set([...e2.map(x => x.name), offName].filter(Boolean))];
    for (const id of ['today', 'food', 'train', 'bloods', 'brain']) { await go(q, id, 600); const on = await screen(q); const t = await txt(q, `#${on}`);
      const hit = [/\bSara\b/.test(t) && 'name', /3\.6\s*mmol/.test(t) && 'blood result', /Last time\s*40/.test(t) && 'last set', /Done today: change it/.test(t) && 'check-in', ...aNames.filter(n => t.includes(n))].filter(Boolean);
      if (hit.length) leak.push(`${id}:${hit.join('+')}`); }
    check('two accounts: no Studio page shows A\'s name, meals or sets after the switch', !leak.length && await q.evaluate(() => !window.__shred.S.food?.log?.length && !window.__shred.S.sessions.some(s => !s.demo)), leak.join());
    check('journeys: no page errors', !J.errs.length, J.errs.join(' | '));
    await J.c.close();
  } catch (e) { fails++; console.log('FAIL test crashed —', e && e.stack || e); } finally { await b.close(); }
  console.log(`studio-gaps-ui (${TZ}): ${n - fails}/${n} passed`);
  process.exit(fails ? 1 : 0);
})();
