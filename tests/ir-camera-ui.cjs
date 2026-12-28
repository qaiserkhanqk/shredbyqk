// Injury & Recovery brief, sections 05 and G (camera helper, 25 Dec 2026). The one-phone movement check and the
// optional "Add a scan or report", in the real app at 390 px. FICTIONAL DATA: the person, the readings and the file
// are made up; the readings are fed through the demo hook (no camera, no pose model), so nothing here says anything
// about how well the camera measures. Screenshots go to docs/injury-recovery/shots/.
// Run: node tests/ir-camera-ui.cjs
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SHOTS = path.join(ROOT, 'docs/injury-recovery/shots');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.task': 'application/octet-stream' };
let fails = 0, passes = 0;
const check = (name, ok, detail = '') => { ok ? passes++ : fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'); // a made-up, empty PDF
const DICOM = Buffer.concat([Buffer.alloc(128), Buffer.from('DICM'), Buffer.alloc(64)]);

(async () => {
  const b = await launch();
  try {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const errs = [], net = [];
    await c.addInitScript(() => { try { localStorage.setItem('qk_demo', '1'); } catch {} });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    p.on('request', r => { if (!r.url().startsWith('https://shred.local/') && !/fonts\./.test(r.url())) net.push(r.url()); if (/%PDF|scan-report/.test(r.postData() || '')) net.push('BODY ' + r.url()); });
    await p.clock.install({ time: new Date('2026-12-16T14:00:00+04:00') });
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(160); };
    const text = async sel => ((await p.textContent(sel).catch(() => '')) || '').replace(/\s+/g, ' ');
    const shot = async (name, sel = null) => { const f = path.join(SHOTS, name + '.png'); if (sel) await (await p.$(sel)).screenshot({ path: f }); else await p.screenshot({ path: f }); };
    const label = async words => p.evaluate(w => { let e = document.getElementById('irLabel'); if (!e) { e = document.createElement('div'); e.id = 'irLabel'; e.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;background:#111;color:#fff;font:600 11px system-ui;padding:4px 8px;text-align:center;pointer-events:none'; document.body.appendChild(e); } e.textContent = w; }, words);
    const wide = async () => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

    await p.goto('https://shred.local/'); await p.waitForTimeout(400);
    await signUp(p, { route: 'rehab', injury: 'Knee', name: 'Sample Person' }); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__shred.S.profile.age = 30; window.__shred.S.profile.ageSetAt = Date.now(); });
    await label('FICTIONAL DATA · test build · no real person, reading or file');
    await tap('#areaChips [data-area="Knee"]'); await tap('[data-screen=Knee]');
    for (const row of await p.$$('#flagList .flag-q')) await (await row.$('[data-v="0"]')).click();
    await tap('#safetyGo');

    // ── Optional "Add a scan or report" in step 2 ──
    check('the fold is offered and closed by default (optional)', !!(await p.$('#imFold')) && !(await p.$eval('#imFold', e => e.open)));
    await tap('#rsheetBody [data-choice=sideSel] [data-val=L], #rsheetBody [data-v=L]').catch(() => {});
    await p.evaluate(() => { const b = [...document.querySelectorAll('#rsheetBody button')].find(x => x.textContent.trim() === 'Left'); b && b.click(); });
    await tap('#imFold > summary');
    const picks = await p.$$eval('#imIntake [data-pick]', bs => bs.map(x => ({ t: x.textContent.trim(), h: x.getBoundingClientRect().height })));
    check('three large actions: Take a photo, Choose from photos, Choose a file', picks.map(x => x.t).join('|') === 'Take a photo|Choose from photos|Choose a file' && picks.every(x => x.h >= 44), JSON.stringify(picks));
    check('"Skip for now" is there, and no text box has to be filled', (await p.isVisible('#ri-skip')) && !(await p.$('#imIntake textarea')) && !(await p.$('#imWords')));
    check('the 13-row tick list is gone from the client form', !(await p.$('#imTicks')) && (await p.$$('#imIntake [id^=imT_]')).length === 0);
    check('one question with Yes / No / I\'m not sure', /Did your doctor or physio ask you to avoid anything\?/.test(await text('#ri-answer')) && (await p.$$eval('#ri-answer label', l => l.map(x => x.textContent.trim()).join('|'))) === 'Yes|No|I’m not sure');
    check('copy: scan pictures are welcome', /picture of your MRI or X-ray/.test(await text('#imIntake')) && !/not the scan pictures/i.test(await text('#imFold')));
    check('urgent help is reachable', await p.isVisible('#ri-help'));
    // Unsupported file: a DICOM file renamed .jpg is refused at the save, and the answer is kept.
    await p.setInputFiles('#imIntake [data-input=folder]', { name: 'scan.dcm', mimeType: 'application/dicom', buffer: DICOM });
    check('a DICOM file is refused with a plain reason', /Choose a PDF or a photo/.test(await text('#ri-notice')), await text('#ri-notice'));
    await p.setInputFiles('#imIntake [data-input=folder]', { name: 'big.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(10 * 1024 * 1024 + 1, 37) });
    check('a file over 10 MB is refused', /10 MB|too large|smaller/i.test(await text('#ri-notice')), await text('#ri-notice'));
    await p.setInputFiles('#imIntake [data-input=folder]', { name: 'scan-report.pdf', mimeType: 'application/pdf', buffer: PDF });
    check('a chosen file says its contents were not checked', /Contents haven’t been checked/.test(await text('#ri-fallback')));
    await tap('#ri-answer input[value=yes]');
    await tap('#ri-limits input[value=running]'); await tap('#ri-limits input[value=jumping]');
    check('no sideways scroll at 390 px (upload)', !(await wide()));
    await p.$eval('#imFold', e => e.scrollIntoView({ block: 'start' })); await shot('03-optional-upload');
    await tap('#ri-help');
    check('urgent help opens in place, with the form still there', (await p.isVisible('#riUrgent')) && (await p.isVisible('#ri-next')) && /998|1122|emergency/i.test(await text('#riUrgent')), await text('#imUrgent'));
    // No consent: the limit is saved, the file is not.
    await tap('#ri-next');
    const afterNoConsent = await p.evaluate(() => ({ limits: (window.__shred.S.rehab.limits || []).length, files: (window.__shred.S.rehab.imaging || []).length }));
    check('without consent the file is not kept, and the limit already is', afterNoConsent.limits === 1 && afterNoConsent.files === 0 && /keep this file or remove it/.test(await text('#ri-notice')), JSON.stringify(afterNoConsent));
    await p.check('#ri-consent');
    await Promise.all([p.click('#ri-next'), p.click('#ri-next').catch(() => {})]); await p.waitForTimeout(500); // double tap
    const saved = await p.evaluate(() => ({ limits: window.__shred.S.rehab.limits || [], files: window.__shred.S.rehab.imaging || [] }));
    check('a double tap saves one file and one limit', saved.limits.length === 1 && saved.files.length === 1, JSON.stringify([saved.limits.length, saved.files.length]));
    check('the limit has no end date and names running and jumping', saved.limits[0] && !saved.limits[0].until && ['running', 'jumping'].every(k => saved.limits[0].limits.includes(k)), JSON.stringify(saved.limits[0]));
    check('the file is "on this phone only", and affects no plan by itself', saved.files[0]?.delivery === 'phone' && saved.files[0]?.affectsPlan === false && saved.files[0]?.restrictions === '');
    check('truthful state after saving', /Saved on this phone only\. No one has received this\./.test(await text('#imDone')), await text('#imDone'));

    // ── The movement check ──
    await tap('#seePlan'); await p.waitForTimeout(300);
    check('the check opens with the camera first and a no-camera way out', (await p.isVisible('#scrGo')) && (await p.isVisible('#scrTech')) && /No camera or no space/.test(await text('#scrTech')));
    check('no sideways scroll at 390 px (movement check)', !(await wide()));
    await shot('01-movement-check');
    // A made-up reading through the same save path as the camera (demo hook).
    const fed = await p.evaluate(() => window.__shred.romSample([], 80));
    check('a made-up 80° reading is stored through the capture request', fed === true);
    const rec = await p.evaluate(() => window.__shred.S.rehab.intake.results[0]);
    check('the record carries view, protocol and take, and no pixels', !!rec && rec.value === 80 && !!rec.view && /^rom:kneeFlexion/.test(rec.protocol || '') && !!rec.take && !JSON.stringify(rec).includes('data:image'), JSON.stringify(rec));
    const replay = await p.evaluate(() => { const S = window.__shred.S, n = S.rehab.intake.results.length; return { n, idx: S.rehab.intake.idx }; });
    await p.waitForTimeout(200);
    // The no-camera fallback: technical skip for the rest.
    await shot('02-no-camera-fallback');
    for (let i = 0; i < 4; i++) { if (await p.$('#scrTech')) await tap('#scrTech'); }
    await p.waitForTimeout(400);
    const res = await p.evaluate(() => window.__shred.S.rehab.intake?.results || null);
    const body = await text('#rsheetBody');
    check('a technical skip is its own event: not pain, not "unable"', res.filter(r => r.skipped).every(r => r.reason === 'tech') && res.filter(r => r.skipped).length === 4 && !/too painful|couldn.t get into position/i.test(body), body.slice(0, 300));
    await p.$eval('#rsheetBody', e => { e.scrollTop = 0; });
    const next = await p.$('#toPlan, #seeResultPlan, #rsheetBody .cta');
    if (!(await p.$('#moveToday')) && next) { await next.click(); await p.waitForTimeout(300); }
    const plan = await text('#rsheetBody');
    check('"How you\'re moving today" and "Where your plan starts" are separate', (await p.isVisible('#moveToday')) && (await p.isVisible('#planStartsAt')) && /How you're moving today/i.test(plan) && /Where your plan starts/i.test(plan), plan.slice(0, 400));
    check('"about 80° today", and unmeasured stays visibly unknown', /about 80° today/.test(plan) && /not measured/.test(plan), plan.slice(0, 500));
    check('each unmeasured check is said once, with one line on what that means', (plan.match(/Knee bend \(right\)/g) || []).length === 1 && /stays unknown, so that part of your plan stays cautious/.test(await text('#moveUnknown')));
    check('the plan starts in phase 1 (later entry is off)', /Phase 1 of 3/.test(await text('#planStartsAt')), await text('#planStartsAt'));
    check('details sit behind "Why this plan?"', !(await p.$eval('#whyPlan', e => e.open)) && /Why this plan\?/.test(await text('#whyPlan summary')));
    check('no tear grade, healing percentage or sport clearance in the plan screen', !/grade [1-3I]|% healed|percent healed|cleared for sport|ready for sport\b(?! )/i.test(plan.replace(/or that you are ready for sport/g, '')));
    await p.$eval('#rsheetTitle', e => e.scrollIntoView({ block: 'start' })); await shot('05-how-you-are-moving-today');
    await tap('#startPlan'); await p.waitForTimeout(500);
    const st = await p.evaluate(() => ({ phase: window.__shred.S.rehab.active?.phase, cond: window.__shred.S.rehab.active?.cond }));
    check('the programme is created in phase 1', st.phase === 0 && st.cond === 'kneeCheck', JSON.stringify(st));

    // ── The limit on the programme ──
    check('the limit is shown on the programme, with no end date', (await p.isVisible('#limitHold')) && /running/i.test(await text('#limitHold')) && /clinician/i.test(await text('#limitHold')), await text('#limitHold'));
    check('the scan card says where the file is', /On this phone only\. No one has received this\./.test(await text('#imagingCard')), (await text('#imagingCard')).slice(0, 300));

    // ── One prescription: jump to phase 2 (test only) and open the wall sit ──
    await p.evaluate(() => { window.__shred.S.rehab.active.phase = 1; window.__shred.tab('rehab'); }); await p.waitForTimeout(300);
    const row = await text('#rehabActive [data-train=wallSit]');
    check('phase 2 lists the wall sit for 30 seconds', /×30 s/.test(row), row);
    await tap('#rehabActive [data-train=wallSit]'); await p.waitForTimeout(200);
    if (await p.isVisible('#startGuided')) { await tap('#startGuided'); await p.waitForTimeout(300);
      check('the timer runs the plan\'s 30 seconds, not the library\'s 45', (await text('#repNum')) === '30', await text('#repNum'));
      await tap('#endLive'); await p.waitForTimeout(300); if (await p.isVisible('#doneBtn')) await tap('#doneBtn'); } else check('the wall sit opened a guided set', false, 'no #startGuided');
    await p.evaluate(() => { ['#summary', '#live', '#setup'].forEach(s => { const e = document.querySelector(s); if (e) e.hidden = true; }); window.__shred.tab('rehab'); }); await p.waitForTimeout(300);

    // ── A weight-bearing limit, said aloud (no file), from the programme card ──
    await p.$eval('#imagingCard', e => e.scrollIntoView({ block: 'start' }));
    await tap('#imdFold > summary');
    await tap('#imdIntake input[value=yes]'); await tap('#imdIntake input[value="weight-bearing"]');
    await tap('#imdIntake #ri-next'); await p.waitForTimeout(500);
    const two = await p.evaluate(() => ({ limits: (window.__shred.S.rehab.limits || []).map(h => h.limits), files: (window.__shred.S.rehab.imaging || []).length }));
    check('verbal advice alone is recorded (no file needed)', two.limits.length === 2 && two.files === 1 && two.limits[1].includes('weight-bearing'), JSON.stringify(two));
    const rows = await p.$$eval('#rehabActive [data-train]', bs => bs.map(x => x.getAttribute('data-train')));
    check('the matching exercises leave today\'s list', !rows.includes('wallSit') && !rows.includes('sitToStand') && rows.includes('clamshell'), rows.join());
    check('the hold names what is paused', /Paused today:.*Wall Sit/i.test(await text('#limitHold')), await text('#limitHold'));
    check('no "next phase" while a limit is on', !(await p.$('#nextPhase')));
    await p.$eval('#limitHold', e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(100); await shot('04-safety-hold');
    check('no sideways scroll at 390 px (programme)', !(await wide()));
    const blocked = await p.evaluate(async () => { const m = await import('/js/ir-camera-ui.js'); const S = window.__shred.S; return { wall: m.exerciseHeld(S, 'wallSit'), hop: m.testHeld(S, 'hop', { lower: true }), chair: m.testHeld(S, 'chairStand30', { lower: true }), bend: m.testHeld(S, 'kneeFlexion', { lower: true }) }; });
    check('the matching tests are held too; an unloaded bend check is not', blocked.wall && blocked.hop && blocked.chair && !blocked.bend, JSON.stringify(blocked));
    const rem = await p.evaluate(async () => { const m = await import('/js/rehab-remind.js'); const S = window.__shred.S; S.rehab.active.remind = { on: true, days: [0, 1, 2, 3, 4, 5, 6], time: '18:00' }; const before = m.rehabSchedule(S).length; S.rehab.limits.push({ id: 'x', eventId: 'x', at: Date.now(), episode: 'ep:Knee', side: 'both', limits: ['unsure'], answer: 'unsure', pauseAll: true }); const after = m.rehabSchedule(S).length; S.rehab.limits.pop(); return { before, after }; });
    check('reminders stop when a limit pauses the whole session', rem.before > 0 && rem.after === 0, JSON.stringify(rem));

    // ── Deleting the file keeps the limits ──
    await p.evaluate(() => window.__shred.tab('rehab')); await p.waitForTimeout(200);
    await tap('#imagingCard [data-imdel]'); await p.waitForTimeout(400);
    const del = await p.evaluate(() => ({ limits: (window.__shred.S.rehab.limits || []).length, files: (window.__shred.S.rehab.imaging || []).length }));
    check('deleting the file while a hold is active keeps the hold', del.files === 0 && del.limits === 2 && (await p.isVisible('#limitHold')), JSON.stringify(del));
    // "No" and skip never lift a limit.
    await tap('#imdFold > summary'); await tap('#imdIntake input[value=no]'); await tap('#imdIntake #ri-next'); await p.waitForTimeout(400);
    check('answering "No" later does not lift an earlier limit', (await p.evaluate(() => (window.__shred.S.rehab.limits || []).filter(h => !h.supersededBy).length)) === 2 && (await p.isVisible('#limitHold')));

    check('nothing left the phone', net.length === 0, net.join(' '));
    check('no page errors', errs.length === 0, errs.join(' | '));
  } finally { await b.close(); }
  console.log(`\nir-camera-ui: ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
