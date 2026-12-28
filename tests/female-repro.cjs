// Reproduction of the defects listed in docs/briefs/QK-Female-Personalisation-Brief-2026-12-23.txt
// ("REPRODUCE BEFORE EDITING CODE"), through the real screens. Synthetic people only. Today is pinned to 23 Dec 2026.
// It PRINTS what it finds and never fails: it is a record, run before the fix (output kept in
// docs/founder/2026-12-23-female/repro-before.txt) and again after it (repro-after.txt). The pass/fail checks for the
// same behaviour are in tests/female-acceptance.test.mjs and tests/female-signup-ui.cjs.
// Run: node tests/female-repro.cjs
const path = require('path'), fs = require('fs');
const { launch, fixClock } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const say = (name, value) => console.log(`${name}: ${typeof value === 'string' ? value : JSON.stringify(value)}`);
const PROBE = `(async () => {
  const S = JSON.parse(localStorage.getItem('shred_qk_v1') || '{}');
  const TG = await import('/js/train-guard.js'), LS = await import('/js/lifestage.js'), N = await import('/js/nutrition.js');
  const g = TG.conditionGuards(S), ls = LS.lifeStage(S);
  return { lifeStageFrom: S.profile?.lifeStageFrom || null, pregnant: ls.pregnant, postpartum: ls.postpartum, breastfeeding: ls.breastfeeding,
    guards: g.active, noMax: g.noMax, cutHeld: N.deficitHeld({ ...S.profile, goal: 'fatloss' }) };
})()`;

(async () => {
  const b = await launch(), errs = [];
  async function open() {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'Asia/Dubai' });
    await fixClock(c, '2026-12-23T09:00:00+04:00');
    await c.route('https://shred.local/**', r => {
      let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
      const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' } });
    });
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
    await c.addInitScript(() => { try { localStorage.setItem('shred_flags_v2', JSON.stringify({ cycleTracking: true, pregnancyMode: true })); } catch {} });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    return { c, p };
  }
  const toCycle = async p => { await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(200); await p.click('#homeCycle .hc-open'); await p.waitForTimeout(700); await p.check('#cyAgree'); await p.click('[data-act=consent]'); await p.waitForTimeout(600); };
  const openSit = async p => { if (!(await p.isVisible('#cyPregDue').catch(() => false))) { await p.click('#cySituation summary'); await p.waitForTimeout(250); } };
  try {
    { const { c, p } = await open();
      await signUp(p, { gender: 'woman', age: 30, name: 'Synthetic A' });
      await toCycle(p);
      say('A0 before any Cycle answer', await p.evaluate(PROBE));
      await openSit(p); await p.fill('#cyPregDue', '2027-05-23'); await p.click('[data-act=pregStart]'); await p.waitForTimeout(900);
      if (await p.$('[data-act=planYes]')) { say('A1b Cycle asks before her plan may use it', true); await p.click('[data-act=planYes]'); await p.waitForTimeout(700); }
      say('A1 Cycle shows the pregnancy card', !!(await p.$('#cyPregnancy')));
      say('A2 after "Start pregnancy" with due date 23 May 2027 (no set-up chip)', await p.evaluate(PROBE));
      await p.reload(); await p.waitForTimeout(1200);
      say('A3 the same, after a reload', await p.evaluate(PROBE));
      await c.close(); }
    { const { c, p } = await open();
      await signUp(p, { gender: 'woman', age: 30, name: 'Synthetic B' });
      await toCycle(p); await openSit(p);
      const direct = await p.$('#cyPpBirth, #cyPostpartumDate, [data-act=ppStart]');
      say('B0 a direct "start postpartum" control exists in Cycle', !!direct);
      if (direct) { const inp = await p.$('#cyPpBirth, #cyPostpartumDate'); if (inp) await inp.fill('2026-12-10'); await p.click('[data-act=ppStart]'); await p.waitForTimeout(900); }
      if (await p.$('[data-act=planYes]')) { await p.click('[data-act=planYes]'); await p.waitForTimeout(700); }
      say('B1 after postpartum with birth date 10 Dec 2026 (no set-up chip)', await p.evaluate(PROBE));
      await c.close(); }
    { const { c, p } = await open();
      await signUp(p, { gender: 'woman', age: 30, name: 'Synthetic C' });
      await toCycle(p);
      await p.click('#cyYourCycle summary'); await p.waitForTimeout(250);
      const chip = await p.$('#cySetup [data-affect=pregnant], #cySetup [data-val=pregnant], #cySetup [value=pregnant]');
      say('C0 the "pregnant" set-up chip was found', !!chip);
      if (chip) { await chip.click(); await p.waitForTimeout(300); const save = await p.$('#cySetup [data-act=setupSave], [data-act=setupSave]'); if (save) { await save.click(); await p.waitForTimeout(800); } }
      say('C1 after the "pregnant" set-up chip', await p.evaluate(PROBE));
      await c.close(); }
    { const { c, p } = await open();
      // After the fix the single "Pregnant or breastfeeding" tick is gone from sign-up: the card asks each separately.
      await signUp(p, { gender: 'woman', age: 30, name: 'Synthetic D', life: { picks: ['pregnant'], use: true } });
      say('D1 after choosing "Pregnant" on the Cycle & life stage card at sign-up', await p.evaluate(PROBE));
      await c.close(); }
    { const { c, p } = await open();
      await signUp(p, { gender: 'woman', age: 30, name: 'Synthetic E', life: { picks: ['breastfeeding'], use: true } });
      say('E1 after choosing "Breastfeeding or pumping" only', await p.evaluate(PROBE));
      await c.close(); }
  } catch (e) { console.log('STOPPED: ' + (e.stack || e)); }
  if (errs.length) console.log('page errors: ' + errs.join(' | '));
  await b.close();
})();
