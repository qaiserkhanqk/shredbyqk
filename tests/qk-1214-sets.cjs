// QK's phone session, 14 Dec 2026: the set list and the camera's fault chips, in the real app.
//  4. Sets: the first set of a weighted exercise is a lighter warm-up row; the set type is chosen from a labelled list
//     (a tap on the set number changes nothing); a set can be removed, with Undo; the last working set carries the
//     evidence-based last-set note; "To failure" cannot be picked on a heavy barbell lift by a beginner.
//  5. Faults: what the camera found, with the fix beside it, as chips on the live screen and on the summary.
//  3. Heels lifting in a goblet squat (side-on) is found.
//  6. After a form check, the list comes back at the exercise that was filmed, not at the top.
// Run: NODE_PATH=... AXE_PATH=... node tests/qk-1214-sets.cjs   (E2E_BROWSER=chromium|firefox|webkit)
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 400)}`}`); if (!ok) fails++; };

// Runs in the page: side-on squat frames; in every rep the heel comes off the floor while the knee is bent.
function installFeed(reps) {
  const rad = d => d * Math.PI / 180;
  const pose = knee => {
    const bend = (180 - knee) / 90, s = rad(Math.min(30, 25 * bend));
    const A = { x: 380, y: 520 }, shin = 110, thigh = 115, torso = 130;
    const K = { x: A.x + shin * Math.sin(s), y: A.y - shin * Math.cos(s) };
    const ta = Math.atan2(Math.cos(s), -Math.sin(s)) + rad(knee);
    const H = { x: K.x + thigh * Math.cos(ta), y: K.y + thigh * Math.sin(ta) };
    const lean = rad(Math.min(45, 40 * bend)), S = { x: H.x + torso * Math.sin(lean), y: H.y - torso * Math.cos(lean) };
    const c = (p, v = 0.95) => ({ x: p.x, y: p.y, v });
    const px = Array.from({ length: 33 }, () => c(H, 0.1));
    const lift = Math.max(0, Math.min(1, (150 - knee) / 40)) * 26; // heel up to 26 px off the floor when deep
    px[0] = c({ x: S.x + 20, y: S.y - 40 }); px[7] = c({ x: S.x + 5, y: S.y - 35 });
    px[11] = c(S); px[13] = c({ x: S.x + 20, y: S.y + 40 }); px[15] = c({ x: S.x + 30, y: S.y + 10 });
    px[23] = c(H); px[25] = c(K); px[27] = c(A); px[29] = c({ x: A.x - 10, y: A.y + 12 - lift }); px[31] = c({ x: A.x + 40, y: A.y + 16 });
    for (const [n, f] of [[11, 12], [13, 14], [15, 16], [23, 24], [25, 26], [27, 28], [29, 30], [31, 32], [7, 8]]) px[f] = { ...px[n], v: 0.3 };
    return px;
  };
  const steps = [[2000, 178, 178]];
  for (let i = 0; i < reps; i++) steps.push([1500, 178, 65], [300, 65, 65], [1000, 65, 178], [800, 178, 178]);
  const total = steps.reduce((a, s) => a + s[0], 0);
  let t0 = null;
  window.__qkFeedDone = false;
  window.__qkFormFeed = now => {
    if (t0 == null) t0 = now;
    let e = now - t0; if (e >= total) { window.__qkFeedDone = true; return pose(178); }
    for (const [d, a, b] of steps) { if (e < d) return pose(a + (b - a) * (e / d)); e -= d; }
    return pose(178);
  };
}

(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
    const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co|fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  const camErrs = []; p.on('console', m => { if (m.type() === 'error' && /\[cam\]/.test(m.text())) camErrs.push(m.text()); });
  const state = () => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
  const rows = k => p.evaluate(k => [...document.querySelectorAll(`#wlList [data-wlex="${k}"] .wl-row`)].map(r => ({ n: r.dataset.wln, badge: r.querySelector('.wl-type').textContent.trim(), type: r.querySelector('[data-wltypesel]').value, label: r.querySelector('[data-wltypesel]').selectedOptions[0].textContent.trim(), kg: r.querySelector('[data-wlf=kg]')?.value, last: r.dataset.wllast || '', chip: r.querySelector('.wl-lastchip')?.textContent || '' })), k);
  const axe = async (sel, name) => {
    if (!(process.env.AXE_PATH && fs.existsSync(process.env.AXE_PATH))) return;
    if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ content: fs.readFileSync(process.env.AXE_PATH, 'utf8') });
    const v = await p.evaluate(async s => (await window.axe.run(s, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map(x => `${x.id}: ${x.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`), sel);
    check(`no accessibility violations: ${name} (axe, WCAG A and AA)`, v.length === 0, v.join(' | '));
  };
  try {
    await p.goto('https://shred.local/?demo'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {});
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    // Lifts done before (two days ago), so the app knows the working weights. A beginner, for the barbell rule.
    await p.evaluate(() => {
      const S = JSON.parse(localStorage.getItem('shred_qk_v1')), at = Date.now() - 2 * 864e5;
      S.prefs = { ...(S.prefs || {}), checkin: false, logMode: 'quick' }; delete S.prefs.warmFirst; S.profile.experience = 'new'; S.profile.pain = []; S.profile.equip = [];
      const add = (ex, name, kg, i) => S.sessions.push({ at: at + i * 60000, ex, name, reps: 10, kg, rir: 2.5, manual: true, target: 10, planSets: 3 });
      ['gobletSquat', 'gobletSquat', 'gobletSquat'].forEach((k, i) => add(k, 'Goblet Squat', 24, i));
      ['squat', 'squat', 'squat'].forEach((k, i) => add(k, 'Back Squat', 60, 10 + i));
      ['legPress', 'legPress', 'legPress'].forEach((k, i) => add(k, 'Leg Press', 100, 20 + i));
      localStorage.setItem('shred_qk_v1', JSON.stringify(S));
    });
    await p.reload(); await p.waitForTimeout(1500);
    const ids = ['squat', 'legPress', 'dbRow', 'lateralRaise', 'gobletSquat', 'pushUp'];
    await p.evaluate(ids => window.__shred.openWorkLog(ids), ids); await p.waitForTimeout(800);

    // --- 4. sets
    let g = await rows('gobletSquat');
    const work0 = g.filter(r => r.type === '').length;
    check('first set of a weighted exercise is a warm-up row, labelled "Warm-up"', g[0]?.type === 'W' && g[0].label === 'Warm-up' && g[0].badge === 'W', JSON.stringify(g));
    check('…at about half the working weight, and never as heavy as it', +g[0].kg > 0 && +g[0].kg <= +g[1].kg * 0.55, `${g[0].kg} vs ${g[1].kg}`);
    check('…the second row is working set 1, and the planned working sets are all still there', g[1]?.type === '' && g[1].badge === '1' && work0 >= 2, JSON.stringify(g));
    const pu = await rows('pushUp');
    check('a bodyweight exercise gets no automatic warm-up row', pu.every(r => r.type !== 'W'), JSON.stringify(pu));
    check('every row shows its set type in a labelled chooser', g.every(r => ['Working set', 'Warm-up'].includes(r.label)) && await p.evaluate(() => [...document.querySelectorAll('#wlList .wl-typesel > span')].every(s => s.textContent === 'Set type')));
    // a tap on the set number no longer changes the type
    await p.evaluate(() => document.querySelector('#wlList [data-wlex="gobletSquat"] .wl-row[data-wln="2"] .wl-type').click()); await p.waitForTimeout(250);
    check('a tap on the set number changes nothing (no hidden tap-to-cycle)', (await rows('gobletSquat'))[1].type === '');
    const lastRow = g.filter(r => r.type === '').at(-1);
    check('the last working set is marked "Last set" with reps to leave', /Last set · (0-1|2) left/.test(lastRow.chip) && ['near', 'reserve'].includes(lastRow.last), JSON.stringify(lastRow));
    const note = await p.evaluate(() => document.querySelector('#wlList [data-wlex="gobletSquat"] .wl-lastnote')?.textContent || '');
    check('…with the last-set note under the rows (never "go to failure")', /Last set: /.test(note) && !/to failure\b(?! sets are off)/i.test(note.replace(/To-failure sets are off[^.]*\./, '')), note);
    // heavy barbell lift + beginner: to failure is not offered
    const sqF = await p.evaluate(() => { const o = document.querySelector('#wlList [data-wlex="squat"] .wl-row[data-wln="2"] [data-wltypesel] option[value="F"]'); return { dis: o.disabled, txt: o.textContent }; });
    check('"To failure" cannot be picked on a barbell squat', sqF.dis && /not today/.test(sqF.txt), JSON.stringify(sqF));
    const sqNote = await p.evaluate(() => document.querySelector('#wlList [data-wlex="squat"] .wl-lastnote')?.textContent || '');
    check('…and its last set says to stop with 2 good reps left', /stop with 2 good reps left/.test(sqNote) && /To-failure sets are off/.test(sqNote), sqNote);
    // chooser: drop set on row 3
    await p.selectOption('#wlList [data-wlex="gobletSquat"] .wl-row[data-wln="3"] [data-wltypesel]', 'D'); await p.waitForTimeout(300);
    g = await rows('gobletSquat');
    check('choosing "Drop set" from the list sets it, and the row shows it', g[2].type === 'D' && g[2].label === 'Drop set' && g[2].badge === 'D', JSON.stringify(g[2]));
    // remove + undo
    const before = g.length;
    await p.click('#wlList [data-wlex="gobletSquat"] .wl-row[data-wln="3"] [data-wldel]'); await p.waitForTimeout(300);
    g = await rows('gobletSquat');
    check('Remove takes the set out', g.length === before - 1 && !g.some(r => r.type === 'D'), JSON.stringify(g));
    check('…and offers Undo', await p.isVisible('#toast .toast-act') && /Set 3 removed/.test(await p.textContent('#toast')));
    await p.click('#toast .toast-act'); await p.waitForTimeout(300);
    g = await rows('gobletSquat');
    check('Undo puts the set back as it was (a drop set in row 3)', g.length === before && g[2].type === 'D', JSON.stringify(g));
    await p.selectOption('#wlList [data-wlex="gobletSquat"] .wl-row[data-wln="3"] [data-wltypesel]', ''); await p.waitForTimeout(300);
    // add a set, then remove it again
    await p.click('#wlList [data-wladd="gobletSquat"]'); await p.waitForTimeout(250);
    check('Add set adds a row', (await rows('gobletSquat')).length === before + 1);
    await p.click(`#wlList [data-wlex="gobletSquat"] .wl-row[data-wln="${before + 1}"] [data-wldel]`); await p.waitForTimeout(250);
    check('…and the added set can be removed', (await rows('gobletSquat')).length === before);
    await axe('#wlList', 'the set list');
    // tick the warm-up and all working sets: what is saved
    for (let n = 1; n <= before; n++) { await p.evaluate(n => { const r = document.querySelector(`#wlList [data-wlex="gobletSquat"] .wl-row[data-wln="${n}"]`); r.scrollIntoView({ block: 'center' }); r.querySelector('[data-wltick]').click(); }, n); await p.waitForTimeout(350); await p.evaluate(() => document.querySelector('#wlRestSkip')?.click()); }
    let S = await state(); const today = S.sessions.filter(s => s.ex === 'gobletSquat' && s.at > Date.now() - 3600e3);
    check('the warm-up is saved as a warm-up (type W), lighter than the working sets', today[0]?.type === 'W' && today[0].kg < today[1].kg, JSON.stringify(today.map(s => [s.type, s.kg, s.last])));
    check('the working sets are saved as working sets, the last one flagged as the last set', today.slice(1).every(s => !s.type) && !!today.at(-1).last && today.slice(1, -1).every(s => !s.last), JSON.stringify(today.map(s => [s.type, s.kg, s.last])));
    const prog = await p.evaluate(async () => { const m = await import('/js/progression.js'); const S = JSON.parse(localStorage.getItem('shred_qk_v1')); const sets = S.sessions.filter(s => s.ex === 'gobletSquat'); return { n: sets.length, hasW: sets.some(s => s.type === 'W'), ok: typeof m.liftClass === 'function' }; });
    check('progression module still loads with the new records', prog.ok && prog.hasW);
    // switch: warm-up set first off → no automatic row on an exercise not started
    await p.evaluate(() => document.querySelector('#wlWarmToggle').click()); await p.waitForTimeout(300);
    check('"Warm-up set first: off" takes the automatic warm-up off exercises not started', (await rows('legPress')).every(r => r.type !== 'W') && /off/.test(await p.textContent('#wlWarmToggle')), JSON.stringify(await rows('legPress')));
    check('…and keeps a warm-up that was already done', (await rows('gobletSquat'))[0].type === 'W');
    await p.evaluate(() => document.querySelector('#wlWarmToggle').click()); await p.waitForTimeout(300);
    check('switching it back on adds it again', (await rows('legPress'))[0].type === 'W');

    // --- 3, 5, 6: form check on the 5th exercise, heels lifting
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.evaluate(installFeed, 4);
    await p.evaluate(() => document.querySelector('#wlList [data-wladd="gobletSquat"]').click()); await p.waitForTimeout(200); // a set left to do
    await p.evaluate(() => document.querySelector('#wlList [data-wlcam="gobletSquat"]').click());
    await p.waitForFunction(() => window.__qkFeedDone, null, { timeout: 40000 }); await p.waitForTimeout(600);
    const live = await p.evaluate(() => { const u = document.querySelector('#liveFaults'); return { hidden: u.hidden, text: u.innerText, n: u.querySelectorAll('.fchip').length, cls: [...u.querySelectorAll('.fchip')].map(x => x.className).join(' ') }; });
    check('live screen: a chip says what the camera found (heels lifting), with the fix beside it', !live.hidden && live.n >= 1 && /heel/i.test(live.text) && /p[012]/.test(live.cls), JSON.stringify(live));
    check('…the chip carries words and a count, not colour alone', await p.evaluate(() => [...document.querySelectorAll('#liveFaults .fchip')].every(c => c.querySelector('.fchip-k')?.textContent.trim() && c.querySelector('.fchip-fix')?.textContent.trim() && /\d/.test(c.querySelector('.fchip-n')?.textContent || ''))));
    await axe('#liveFaults', 'the live fault chips');
    const liveClean = await p.textContent('#cleanCt');
    await p.evaluate(() => document.querySelector('#endLive').click()); await p.waitForTimeout(800);
    check('ending the set shows the summary', await p.isVisible('#summary'));
    const sum = await p.evaluate(() => ({ box: !document.querySelector('#sFaultsBox').hidden, text: document.querySelector('#sFaults').innerText, clean: document.querySelector('#sClean')?.textContent || '' }));
    check('summary: "What the camera found" lists the heel fault with its fix', sum.box && /heel/i.test(sum.text), JSON.stringify(sum));
    check('the clean count on the summary is the same text as the live one', sum.clean === liveClean, `live "${liveClean}" vs summary "${sum.clean}"`);
    await axe('#sFaultsBox', 'the summary fault chips');
    S = await state(); const set = S.sessions.filter(s => s.ex === 'gobletSquat').at(-1);
    check('the saved set: 4 reps, none clean (heels lifted on every rep)', set?.reps === 4 && set.good === 0 && (set.faults?.sq_heels || 0) >= 2, JSON.stringify(set));
    await p.evaluate(() => document.querySelector('#doneBtn').click()); await p.waitForTimeout(900);
    const pos = await p.evaluate(() => { const r = document.querySelector('#wlList [data-wlex="gobletSquat"]').getBoundingClientRect(); return { y: window.scrollY, top: r.top, bottom: r.bottom, h: innerHeight }; });
    check('Done comes back to the list at the exercise that was filmed (5th), not at the top', pos.y > 200 && pos.top < pos.h * 0.6 && pos.bottom > 0, JSON.stringify(pos));
  } catch (e) { check('ran without throwing', false, e.stack); }
  check('no page errors', !errs.length, errs.join(' | '));
  check('the camera loop logged no frame errors', !camErrs.length, camErrs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? `qk-1214-sets: ${fails} FAILED` : 'qk-1214-sets: all pass'); process.exitCode = fails ? 1 : 0;
})();
