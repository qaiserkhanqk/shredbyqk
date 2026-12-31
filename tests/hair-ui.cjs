// Browser test: the Hair screen in Longevity. UAE pre-fill, profile, plan with evidence labels, red-flag doctor card,
// comb count, patterns hidden until 6 weeks, under-18 view, and "Delete all my data" clears hair.
// Run: NODE_PATH=<playwright> node tests/hair-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} }); await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(500);
  const text = s => p.evaluate(q => document.querySelector(q)?.innerText || '', s);
  await p.evaluate(() => { const S = window.__shred.S; S.profile.shopsIn = 'ae'; S.profile.sex = 'female'; S.profile.age = 30; delete S.profile.ageBand; });

  await p.click('.tabs [data-tab=longevity]'); await p.waitForTimeout(300);
  // 14 Dec 2026: the Longevity tab can now hold more than one Hair button (the biology tile and the new focus/lever
  // cards), so any one of them being visible counts.
  check('Longevity shows a Hair button', await p.evaluate(() => [...document.querySelectorAll('#longevity [data-go=hair]')].some(b => b.offsetParent)));
  await p.click('#longevity [data-go=hair]'); await p.waitForTimeout(500);
  check('Hair screen opens', await p.evaluate(() => document.querySelector('#hair').classList.contains('on')));
  check('UAE: water pre-filled as desalinated, with the reason', await p.evaluate(() => window.__shred.S.beauty.hair.profile.water === 'desal'), await text('#hrProfile'));
  check('one question at a time', await p.evaluate(() => document.querySelectorAll('#hrProfile .hr-q').length === 1));
  check('no plan until the questions are answered', /Answer the questions/.test(await text('#hrPlan')));
  const pick = async (q, o) => { await p.click(`[data-hrq="${q}|${o}"]`); await p.waitForTimeout(80); if (await p.$('[data-hrnext]')) { await p.click('[data-hrnext]'); await p.waitForTimeout(80); } };
  await pick('type', 'curly'); await pick('texture', 'medium'); await pick('scalp', 'dry'); await pick('concerns', 'shedding'); await pick('howLong', 'lt3m');
  await pick('styling', 'tight'); await pick('wash', 'weekly');
  // 31 Dec 2026, deliberate (30 Dec change): the water answer filled in from the country is a guess, so it is asked, not counted as her answer.
  check('the filled-in water answer is asked, with the reason', await p.isVisible('[data-hrq="water|desal"]') && /desalinated/.test(await text('#hrWaterWhy')));
  await pick('water', 'desal'); await pick('diet', 'mixed'); await pick('recent', 'birth'); await pick('other', 'none');
  const plan = await p.textContent('#hrPlan');
  // QK 2026-12-10: one short line per card, the rest in a "More" fold, and no evidence-level labels on screen.
  check('plan shows the tight-styles card, with no evidence label', /Loosen tight styles/.test(plan) && !/Strong evidence|Moderate evidence|Limited evidence|how strong the evidence/.test(plan), plan.slice(0, 300));
  check('plan shows the hard-water card and no hair-loss claim', /Desalinated or hard water/.test(plan) && /No study has shown/.test(plan));
  check('each card shows one short line; the rest is folded under "More"', await p.evaluate(() => [...document.querySelectorAll('.hr-card')].every(c => { const l = c.querySelector(':scope > span.small'); return l && l.textContent.split(/[.!?](\s|$)/).filter(x => x && x.trim()).length <= 1 && c.querySelector(':scope > details > summary')?.textContent === 'More'; })));
  check('biotin card with the blood-test warning', /Biotin/.test(plan) && /blood test/.test(plan));
  // 26 Dec 2026, deliberate (QK: no references on member screens): sources stay in the code (js/beauty), never on the card.
  check('each card has a why in its fold, and shows no reference', await p.evaluate(() => { const cs = [...document.querySelectorAll('.hr-card')]; cs.forEach(c => c.querySelectorAll('details').forEach(d => { d.open = true; })); const ok = cs.length > 0 && cs.every(c => /Why:/.test(c.textContent) && !/Source:|PMID|doi:/i.test(c.innerText)); cs.forEach(c => c.querySelectorAll('details').forEach(d => { d.open = false; })); return ok; }));
  check('no paid placements line', /No paid placements/.test(plan));
  check('no long disclaimer; one short footer; doctor list is a fold', !/general hair care, not medical advice|does not check your hair/.test(await p.textContent('#hair')) && /General guidance, not a diagnosis\./.test(await p.textContent('#hrDoctor')) && await p.evaluate(() => document.querySelector('#hrDoctorFold')?.tagName === 'DETAILS'));
  await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: path.join(ROOT, 'docs/screenshots/hair.png'), fullPage: true });
  check('no doctor card yet', await p.evaluate(() => document.querySelector('#hrFlags').hidden));
  check('food card lists dishes from the food list', /Daal masoor|Rajma|Cholay/.test(await text('#hrFood')), await text('#hrFood'));
  check('profile collapses when all answered', /Change answers/.test(await text('#hrProfile')));
  await p.click('[data-hredit]'); await p.waitForTimeout(100);
  // 31 Dec 2026: the reason belongs to the app's guess, so it shows where that is asked (checked above) and not beside an answer she gave.
  check('"Change answers" lists them all, and her own water answer needs no reason', await p.evaluate(() => document.querySelectorAll('#hrProfile .hr-q').length > 8 && !document.querySelector('#hrWaterWhy') && window.__shred.S.beauty.hair.profile.water === 'desal'));
  await pick('other', 'patches');
  check('red flag (bald patches) → doctor card shown first', await p.evaluate(() => !document.querySelector('#hrFlags').hidden) && /see a doctor/i.test(await text('#hrFlags')) && /Bald patches/.test(await text('#hrFlags')));
  await pick('other', 'none');

  await p.fill('#hrCount', '14'); await p.click('[data-hrcount]'); await p.waitForTimeout(200);
  check('comb count saved', await p.evaluate(() => window.__shred.S.beauty.hair.counts.length === 1 && window.__shred.S.beauty.hair.counts[0].n === 14) && /Last count 14/.test(await text('#hrComb')));
  check('patterns hidden below 6 weeks', /after 6 weekly counts/.test(await text('#hrLinks')) && /you have 1/.test(await text('#hrLinks')), await text('#hrLinks'));
  // 14 Dec 2026: each count and its three check-ins must fall in one week. Anchored to the latest Wednesday noon that has
  // passed, so the fixture holds on every weekday (from "now" it failed on Mondays and Tuesdays).
  await p.evaluate(() => { const S = window.__shred.S, W = 7 * 864e5, d0 = new Date(); d0.setHours(12, 0, 0, 0);
    d0.setDate(d0.getDate() - ((d0.getDay() - 3 + 7) % 7)); if (d0.getTime() > Date.now()) d0.setDate(d0.getDate() - 7); const now = d0.getTime();
    S.beauty.hair.counts = [10, 12, 30, 11, 32, 12, 31, 10].map((n, i) => ({ at: now - (7 - i) * W, n }));
    S.readiness = []; S.beauty.hair.counts.forEach((c, i) => { for (let d = 0; d < 3; d++) S.readiness.push({ at: c.at - d * 864e5, sleepQ: i % 2 ? 2 : 6, stress: i % 2 ? 2 : 6 }); }); });
  await p.click('#hair > .back'); await p.waitForTimeout(200); await p.click('#longevity [data-go=hair]'); await p.waitForTimeout(400);
  const links = await text('#hrLinks');
  check('after 8 weeks: sleep and stress pattern with weeks behind it, and "patterns, not causes"', /Sleep and stress/.test(links) && /Based on \d+ weeks/.test(links) && /do not show that one thing caused/.test(links), links);
  check('chart drawn', await p.evaluate(() => !!document.querySelector('#hrComb svg polyline')));
  check('cycle option offered (off by default)', await p.evaluate(() => { const x = document.querySelector('[data-hrcycle]'); return x && !x.checked; }));
  check('no sideways scrolling', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));

  // Under 18: tips only
  await p.evaluate(() => { window.__shred.S.profile.age = 16; }); await p.click('#hair > .back'); await p.waitForTimeout(200); await p.click('#longevity [data-go=hair]'); await p.waitForTimeout(400);
  check('under 18: parent note, no comb count, photos or patterns, no biotin card', /parent/.test(await text('#hrMinor')) && await p.evaluate(() => document.querySelector('#hrComb').hidden && document.querySelector('#hrPhoto').hidden && document.querySelector('#hrLinks').hidden) && !/Biotin/.test(await text('#hrPlan')));

  // Delete all my data removes hair too
  await p.evaluate(() => { const S = window.__shred.S; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
  check('hair data is in the saved app store (so it is in the backup file)', await p.evaluate(() => !!JSON.parse(localStorage.getItem('shred_qk_v1')).beauty?.hair?.counts?.length));
  await p.evaluate(() => { const w = document.querySelector('#wipeConfirm'); w.value = 'DELETE'; w.dispatchEvent(new Event('input')); document.querySelector('#wipeBtn').click(); });
  await p.waitForTimeout(1500);
  check('after "Delete all my data" no hair data is left', await p.evaluate(() => !JSON.parse(localStorage.getItem('shred_qk_v1') || '{}').beauty?.hair?.counts));
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(`\n${count - fails}/${count} passed`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
