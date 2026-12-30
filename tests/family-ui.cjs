// 26 Dec 2026, deliberate (QK: "all scores on the home page, Longevity is the assessments, extremely simple"): the assessments are tiles at the top of Longevity (#lgAssess), so nothing has to be opened first.
// Browser test: Longevity → Family history (js/family-ui.js). An invented adult opens the tile, adds two relatives'
// conditions, sees the doctor list, removes one, deletes it all; nothing reaches the coach copy.
// Run: NODE_PATH=<playwright> node tests/family-ui.cjs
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
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push('app: ' + e.message)); p.on('dialog', d => d.accept());
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(800);
    await p.evaluate(() => { const S = window.__shred.S; S.profile.age = 35; S.longevity = { ...(S.longevity || {}), bloods: [{ id: 'hba1c', si: 5.4, unit: '%', at: Date.now() - 864e5 }] }; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); });
    await p.reload(); await p.waitForTimeout(1200);
    const go = id => p.evaluate(id => { const x = document.createElement('button'); x.dataset.go = id; x.hidden = true; document.body.appendChild(x); x.click(); x.remove(); }, id);
    await go('longevity'); await p.waitForTimeout(700);
    const tile = await p.$('#lgBio [data-bio="family"]');
    check('Longevity has a "Family history" tile', !!tile && /Family history/.test(await tile.getAttribute('aria-label')) && /Family/.test(await tile.textContent()));
    // 27 Dec 2026, deliberate (QK: simplify Longevity): the tile sits in the row called "More checks".
    if (!(await tile.isVisible())) { await p.click('#lgBio summary:has-text("More checks")'); await p.waitForTimeout(200); }
    check('"More checks" shows the Family history tile', await tile.isVisible()); await tile.click(); await p.waitForTimeout(600);
    const screen = () => p.evaluate(() => document.getElementById('famRoot')?.textContent || '');
    let t = await screen();
    check('the tile opens the screen, which says it stays on the phone and does not change the plan', await p.evaluate(() => document.getElementById('family').classList.contains('on')) && /Stays on this phone, and in any backup file you download yourself/.test(t) && /does not change your training or food plan/.test(t), t.slice(0, 200));
    check('every answer is offered: add, none, don\'t know, prefer not to say, skip', ['Yes, add a condition', 'None that I know of', "I don't know my family history", 'Prefer not to say', 'Skip for now'].every(x => t.includes(x)));
    await p.click('[data-famadd]'); await p.waitForTimeout(300);
    // 30 Dec 2026, deliberate (user test): the form used to open on Diabetes, Mother, Type 1.
    await p.click('[data-famsave]'); check('nothing is filled in, and an empty form is not saved', await p.evaluate(() => !document.getElementById('famK').value && !document.getElementById('famWho').value && /Choose an answer/.test(document.getElementById('famErr').textContent) && !window.__shred.S.family));
    await p.selectOption('#famK', 'diabetes'); await p.selectOption('#famWho', 'father'); await p.selectOption('#famType', 'type2');
    check('grandparent side and age are hidden for a father with diabetes', await p.evaluate(() => document.getElementById('famSideF').hidden && document.getElementById('famAgeF').hidden));
    await p.click('[data-famsave]'); await p.waitForTimeout(300);
    check('saving without the keep-on-phone tick is refused, with a reason', /Tick "Keep this on my phone"/.test(await screen()) && !(await p.evaluate(() => window.__shred.S.family)));
    await p.check('#famKeep'); await p.click('[data-famsave]'); await p.waitForTimeout(400);
    await p.click('[data-famadd]'); await p.waitForTimeout(300);
    await p.selectOption('#famK', 'heart'); await p.selectOption('#famWho', 'grandparent');
    check('grandparent + heart asks the side and the age', await p.evaluate(() => !document.getElementById('famSideF').hidden && !document.getElementById('famAgeF').hidden && document.getElementById('famTypeF').hidden));
    await p.selectOption('#famSide', 'paternal'); await p.selectOption('#famAge', 'before50');
    check('the tick is only asked the first time', !(await p.$('#famKeep')));
    await p.click('[data-famsave]'); await p.waitForTimeout(400);
    t = await screen();
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT, fullPage: true });
    check('both relatives are listed in plain words', /Father: Diabetes \(Type 2\)/.test(t) && /Grandparent, father's side: Heart attack or heart disease, before 50/.test(t), t.slice(0, 400));
    check('the doctor list uses the HbA1c already on the phone', /take your latest HbA1c or glucose result/.test(t) && /Heart disease in the family/.test(t));
    check('it says it is not a diagnosis or a risk score', /not a diagnosis/.test(t) && /does not give you a risk score/.test(t));
    check('no banned or claim words on the screen', !/you will get|risk of|likely to|cure|prevent|unlock|elevate|game-changer|accurate|validated/i.test(t));
    const sync = await p.evaluate(async () => { const BT = await import('/js/brain-today.js'); return JSON.stringify(BT.forSync(window.__shred.S, BT.decideToday(window.__shred.S, {})) || {}); });
    check('family history is not in the coach copy', !/family|diabetes|Heart attack|grandparent/i.test(sync), sync.slice(0, 200));
    // 18 Dec 2026: F1. Sharing with the coach is a preview (exact fields, destination), then approve or decline.
    const share = () => p.evaluate(() => document.getElementById('famShare')?.textContent || '');
    check('no coach linked: sharing says "not available yet", with no button to send', /Not available yet: you have no coach linked/.test(await share()) && !(await p.$('[data-famshareprev]')), (await share()).slice(0, 200));
    await p.evaluate(() => { window.__shred.S.cloud = { ...(window.__shred.S.cloud || {}), coach: 'Coach Test' }; });
    await go('longevity'); await go('family'); await p.waitForTimeout(400);
    check('with a coach linked: not shared yet, nothing sent', /Not shared\. Nothing about your family history has been sent/.test(await share()));
    await p.click('[data-famshareprev]'); await p.waitForTimeout(300);
    const pv = await p.evaluate(() => document.getElementById('famSharePreview')?.textContent || '');
    check('the preview lists the exact names, the destination and what is not sent', /Diabetes/.test(pv) && /Heart attack or heart disease/.test(pv) && /Coach Test, your linked coach, through your Shred account/.test(pv) && /Not sent: which relative/.test(pv) && !/Father|Grandparent|before 50|Type 2/.test(pv), pv);
    await p.click('[data-famshareno]'); await p.waitForTimeout(300);
    check('"Don\'t share" leaves it off', /Not shared/.test(await share()) && await p.evaluate(() => !window.__shred.S.family.shareCoach));
    await p.click('[data-famshareprev]'); await p.waitForTimeout(200); await p.click('[data-famshareok]'); await p.waitForTimeout(300);
    check('approving says it waits for the next sync (not "sent")', /Waiting to send to Coach Test/.test(await share()) && !/Sent to/.test(await share()), await share());
    await p.click('[data-famsharewd]'); await p.waitForTimeout(300);
    check('"Stop sharing" turns it off', /Not shared/.test(await share()) && await p.evaluate(() => !window.__shred.S.family.shareCoach));
    await go('longevity'); await p.waitForTimeout(500);
    check('the row now shows "2 entries noted"', /2\s*entries noted/.test(await p.$eval('#lgBio [data-bio="family"]', e => e.textContent)));
    await go('family'); await p.waitForTimeout(400);
    await p.click('[data-famdel="0"]'); await p.waitForTimeout(300);
    t = await screen();
    check('Remove takes one relative off', !/Father: Diabetes/.test(t) && /Grandparent/.test(t));
    await p.click('[data-famforget]'); await p.waitForTimeout(400);
    const left = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')).family);
    check('"Delete my family history" removes it from the phone', left === undefined && /Yes, add a condition/.test(await screen()), JSON.stringify(left));
    await p.click('[data-famans="private"]'); await p.waitForTimeout(300);
    check('"Prefer not to say" is saved as its own answer, with no doctor list', /You answered: Prefer not to say|You preferred not to say/.test(await screen()) && !(await p.$('#famDoctor')));
    await p.evaluate(() => { window.__shred.S.profile.age = 16; });
    await go('longevity'); await go('family'); await p.waitForTimeout(400);
    check('under-18: the screen says it is for adults and shows nothing else', /for adults/.test(await screen()) && !(await p.$('#famDoctor')) && !(await p.$('[data-famadd]')));
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `family-ui: ${fails} FAILED` : 'family-ui: all pass');
  process.exit(fails ? 1 : 0);
})();
