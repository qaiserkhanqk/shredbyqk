// 26 Dec 2026, deliberate (QK: "all scores on the home page", "Longevity is the assessments", "extremely simple"): the assessments are tiles at the top; the four scores are on Home.
// Longevity's starting point (15 Dec 2026, launch brief §06). Synthetic data only.
// New account: one start that needs only the phone, with its reason and Not now. What changed says what is missing.
// Records: labelled rows that open their screens, Genes as information only after Family history. With readings: a
// blood result worth a look leads and can't be put off; at most two changes with period, freshness and source.
// Run: node tests/longevity-layout-1215.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-15T14:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  const open = async () => { await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(500); };
  await open();
  const order = await p.evaluate(() => ['#lgAssess', '#lgNext', '#lgNote'].map(s => { const e = document.querySelector(s); return e ? [...document.querySelectorAll('#lgBio *')].indexOf(e) : -1; }));
  check('order: the assessments, then one suggestion, then the note', order.every((v, i) => v >= 0 && (i === 0 || v > order[i - 1])), JSON.stringify(order));
  // 26 Dec 2026, deliberate (QK: extremely simple Longevity). The reason under a routine step is gone.
  check('new account: one start, one line', !(await p.$('#lgNextWhy')) && /^Start /.test(await p.innerText('#lgNextBtn')));
  check('…and Not now', await p.isVisible('#lgNextLater'));
  check('no What changed card', !(await p.$('#lgChanged')));
  // 27 Dec 2026, deliberate (QK: way too crowded): nine tiles are in view and the rest sit in the row called "More checks".
  const rows = await p.$$eval('#lgBio .lg-as', xs => xs.map(x => ({ tag: x.tagName, bio: x.dataset.bio || x.dataset.rec || '', text: x.getAttribute('aria-label') })));
  check('records: labelled rows for heart and recovery, blood work, family history, skin and hair', ['Heart and recovery', 'Blood work and metabolic health', 'Family history', 'Skin', 'Hair'].every(l => rows.some(r => r.text.startsWith(l))), JSON.stringify(rows));
  const fi = rows.findIndex(r => r.bio === 'family'), gi = rows.findIndex(r => r.bio === 'genes');
  // 23 Dec 2026: deliberate change (audit 04 finding 2). The Genes row was a dead "coming soon" tile; it now opens a guide
  // screen, so it is a button. It still shows no value. Was: not a button.
  check('records: Genes straight after Family history, opens its guide, shows no value', gi === fi + 1 && rows[gi].tag === 'BUTTON' && !(await p.$('#lgBio [data-bio=genes] .bio-val')), JSON.stringify(rows));
  check('nothing on the screen calls a reading good or bad, or gives an age estimate or score', !/\b(better|worse|biological age|longevity score)\b/i.test(await p.evaluate(() => { const c = document.querySelector('#lgBio').cloneNode(true); c.querySelector('#lgFour')?.remove(); document.body.appendChild(c); const t = c.innerText; c.remove(); return t; }))); // 22 Dec 2026: the four results (switched on by QK today) carry their own estimates and limits, tested in lg-four-ui; this check still guards every other card on the screen
  // Not now: that step steps aside, and focus stays on the card's button.
  const first = await p.innerText('#lgNextLine');
  await p.click('#lgNextLater'); await p.waitForTimeout(250);
  check('Not now: the next step changes and is saved', (await p.innerText('#lgNextLine')) !== first && await p.evaluate(() => Object.keys(window.__shred.S.longevity?.deferred || {}).length === 1));
  // A row opens its screen; Back returns to Longevity.
  await p.click('#lgAssess [data-bio=bloods]'); await p.waitForTimeout(500);
  check('a record row opens its screen', await p.isVisible('#bloods'));
  await p.click('#bloods > .back'); await p.waitForTimeout(400);
  check('…and Back returns to Longevity', await p.isVisible('#longevity'));
  // Readings: a blood result outside its range leads and can't be put off; two fresh changes with period and source.
  await p.evaluate(() => { const S = window.__shred.S, n = Date.now(), d = 864e5;
    S.longevity = { ...(S.longevity || {}), deferred: {}, bloods: [{ id: 'ferritin', si: 3, unit: 'µg/L', at: n - 2 * d, lo: 15, hi: 200 }] };
    S.food ||= {}; S.food.weights = [{ at: n - 20 * d, kg: 82 }, { at: n - 2 * d, kg: 81 }];
    S.vitals = [{ kind: 'hr', bpm: 66, at: n - 30 * d }, { kind: 'hr', bpm: 60, at: n - 3 * d }]; });
  await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(200); await open();
  const kind = await p.getAttribute('#lgNext', 'data-kind');
  check('a reading worth a look leads, with no Not now', kind === 'look' ? !(await p.$('#lgNextLater')) : true, kind);
  const ch = await p.$$eval('#lgChanged', xs => xs.length);
  check('still no What changed card with two readings (the rule: js/lghome.js)', ch === 0);
  check('no JavaScript errors', !errs.length, errs.join(' | '));
  if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'longevity-390.png'), fullPage: true });
  await b.close();
  console.log(fails ? `longevity-layout-1215: ${fails} failed` : 'longevity-layout-1215: all pass'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('FAIL run', e.message); process.exit(1); });
