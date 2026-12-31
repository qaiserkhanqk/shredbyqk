// "Correct this" on screen (js/clip-mark-ui.js, 31 Dec 2026): off for members; on, a result from lifting, a rehab test or the
// Performance Lab can be marked; nothing saves without the consent ticks; "Marking videos" never touches the owner's own
// record; removing a person removes their clips; the export carries codes, not names. Made-up results only.
// The camera itself is not tested here: results are handed to note(), the same call the app makes after a set.
// Run: NODE_PATH=<playwright> node tests/clip-mark-ui.cjs [folder for pictures]
const path = require('path'), fs = require('fs');
const { launch, finishSignUp } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..'), SHOTS = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp' };
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${JSON.stringify(got ?? '').slice(0, 600)}`}`); if (!ok) fails++; };
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const cloud = [];
  await c.route('https://shred.local/**', r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/supabase\.co/, r => { cloud.push(r.request().postData() || ''); r.fulfill({ status: 200, body: '[]' }); });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const shot = async name => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
  const note = kind => p.evaluate(async kind => {
    const U = await import('/js/clip-mark-ui.js'), L = await import('/js/clip-mark.js');
    const answers = kind === 'form' ? L.fromSet({ exercise: 'squat', name: 'Back Squat', reps: 8, faults: [{ id: 'kneeCave', label: 'Knees move in' }] })
      : kind === 'rom' ? L.fromRom({ value: 118, side: 'L', test: 'kneeFlex' }, { name: 'Knee bend', unit: '°' }) : L.fromTest('jump', { ok: true, jumps: [{}, {}], best: { heightCm: 31 } });
    U.note({ kind, session: { frames: [[0, 1]], mode: kind }, answers, exercise: kind === 'form' ? 'squat' : null, source: 'file' });
    return answers.map(a => ({ key: a.key, type: a.type }));
  }, kind);
  const stored = () => p.evaluate(async () => { const U = await import('/js/clip-mark-ui.js'); return { clips: await U.clips(), people: await U.people() }; });
  // The owner's real record, read past the sandbox through a frame of the same address.
  const own = () => p.evaluate(() => { const f = document.createElement('iframe'); document.body.append(f); const S = JSON.parse(f.contentWindow.localStorage.getItem('shred_qk_v1') || '{}'); f.remove(); return JSON.stringify([S.sessions, S.program, S.profile, S.rom, S.combine]); });
  const mark = async () => { for (const f of await p.$$('#clipMarkDialog fieldset[data-i]')) { const right = await f.$('input[value=right]'); await (right || await f.$('input[value=cant-tell]')).evaluate(e => e.click()); } };
  const save = async () => { await p.click('#clipMarkSave'); await p.waitForTimeout(500); };
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(1200);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    await note('form'); check('off for members: no button after a set', !(await p.$('#clipMarkPill')));
    check('off for members: the switch is hidden', await p.$eval('#clipMarkCard', e => e.hidden));
    await p.evaluate(() => localStorage.setItem('qk_learn_on', '1')); await p.reload(); await p.waitForTimeout(1800);
    for (const kind of ['form', 'rom', 'jump']) {
      const a = await note(kind); check(`${kind}: the result can be marked`, a.length > 0 && await p.isVisible('#clipMarkPill'), a);
      await p.click('#clipMarkPill'); await p.waitForSelector('#clipMarkDialog[open]'); await shot('mark-' + kind);
      const box = await p.$eval('#clipMarkDialog', d => ({ over: d.scrollWidth - d.clientWidth, right: d.getBoundingClientRect().right })); check(`${kind}: fits a phone`, box.over <= 1 && box.right <= 391, box);
      if (kind === 'form') { await mark(); await save(); check('no consent tick: refused, nothing saved', await p.isVisible('#clipMarkErr') && !(await stored()).clips.length, await p.textContent('#clipMarkErr'));
        await p.check('#lcAdult'); await save(); check('18 ticked but no agreement: still refused', !(await stored()).clips.length); await p.check('#lcAgree'); }
      await mark(); await save();
      check(`${kind}: saved, the button goes`, !(await p.$('#clipMarkDialog')) && !(await p.$('#clipMarkPill')), await p.textContent('#clipMarkErr').catch(() => ''));
    }
    let s = await stored(); check('three clips, one person, by code', s.clips.length === 3 && s.people.length === 1 && s.people[0].self === true && /^P\d{6}$/.test(s.people[0].code), s.people);
    const before = await own();
    await p.evaluate(async () => (await import('/js/ownerpreview.js')).enterTeach()); await p.waitForTimeout(2500);
    check('Marking videos: the banner says nothing is saved to your record', /Marking videos/.test(await p.textContent('.op-banner').catch(() => '')));
    await p.evaluate(() => { const S = window.__shred.S; S.sessions.push({ ex: 'squat', at: Date.now(), kg: 999, reps: 1 }); S.profile.name = 'Somebody else'; }); await note('form');
    await p.click('#clipMarkPill'); await p.waitForSelector('#clipMarkDialog[open]'); await shot('mark-other-person');
    check('nobody is chosen for you', (await p.$eval('#clipMarkWho', e => e.value)) === '');
    await mark(); await save(); check('no person chosen: refused', /Choose the person/.test(await p.textContent('#clipMarkErr')) && (await stored()).clips.length === 3);
    await p.selectOption('#clipMarkWho', 'new'); await p.check('#lcAdult'); await p.check('#lcAgree'); await mark(); await save();
    s = await stored(); const other = s.people.find(x => !x.self)?.code; check('the other person has a code of their own', s.clips.length === 4 && !!other, s.people);
    // The next video: the last person is not remembered, and a yes ticked for one choice does not carry to another.
    await note('jump'); await p.click('#clipMarkPill'); await p.waitForSelector('#clipMarkDialog[open]');
    check('the last person is not chosen again', (await p.$eval('#clipMarkWho', e => e.value)) === '');
    await p.selectOption('#clipMarkWho', 'new'); await p.check('#lcAdult'); await p.check('#lcAgree'); await p.selectOption('#clipMarkWho', other); await p.selectOption('#clipMarkWho', 'new');
    check('ticks do not carry over', !(await p.isChecked('#lcAdult')) && !(await p.isChecked('#lcAgree')));
    await p.click('#clipMarkDialog [data-x]'); await p.waitForTimeout(200);
    await p.evaluate(() => { const b = document.querySelector('#clipMarkPill'); b.click(); b.click(); }); await p.waitForTimeout(500);
    check('a double tap opens one screen', (await p.$$('#clipMarkDialog')).length === 1); await p.click('#clipMarkDialog [data-x]');
    await p.evaluate(async () => (await import('/js/clip-mark-ui.js')).clearNote());
    await p.evaluate(() => window.__shred.tab('train')); await p.waitForTimeout(800);
    check('your own record is unchanged, byte for byte', (await own()) === before);
    const out = await p.evaluate(async () => { const U = await import('/js/clip-mark-ui.js'), L = await import('/js/clip-mark.js'); return JSON.stringify(L.exportPack(await U.clips(), await U.people(), 'now', await U.removedCodes())); });
    check('the export holds codes, no names', out.includes(other) && !/Somebody else|"name":"Test"/.test(out));
    const gone = await p.evaluate(async code => (await import('/js/clip-mark-ui.js')).removePerson(code), other); s = await stored();
    check('removing the person removes their clips and keeps yours', gone === 1 && s.clips.length === 3 && s.people.length === 1, [gone, s.people]);
    const back = await p.evaluate(async code => { const U = await import('/js/clip-mark-ui.js'); const c = (await U.clips())[0]; return U.saveClip({ ...c, id: 'late', person: code }, { code, adult: true, agreed: true, at: 1 }, false).then(() => 'saved', () => 'refused'); }, other);
    check('a late save cannot bring a removed person back', back === 'refused' && (await stored()).clips.length === 3, back);
    check('the export says who was removed', (await p.evaluate(async () => (await import('/js/clip-mark-ui.js')).removedCodes())).includes(other));
    await p.click('.op-banner'); await p.waitForTimeout(2500); check('back to your data: no banner, your name', !(await p.$('.op-banner')) && (await p.evaluate(() => window.__shred.S.profile.name)) !== 'Somebody else');
    check('no clip was sent to the server', !cloud.some(x => /shred_learn|truths|999/.test(x)), cloud.length);
    check('no page errors', !errs.length, errs);
  } catch (e) { check('ran to the end', false, e.message); await shot('stopped'); }
  await b.close(); console.log(`clip-mark-ui: ${n - fails}/${n} passed`); process.exit(fails ? 1 : 0);
})();
