// Browser test: the coach's desk on the dashboard, in demo mode (no server; sample clients are the page's own demo
// data). Five-star roadmap, Coaching, 22 Dec 2026. Covers: "Who needs me today" (ranked, rules shown, done for today),
// private notes and tags (saved in this browser only, never on the wire), the weekly review round, saved message and
// programme templates, one programme to several clients (and it reaches "this phone"), and the backup record.
// Run only through the shared runner: run-browser.sh "$PWD" tests/coach-desk-ui.cjs Asia/Dubai
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 600) : ''}`); };
(async () => {
  const b = await launch(), errs = [], outside = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 }, acceptDownloads: true }); await c.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch {} });
  await c.route('**/*', r => { const u = r.request().url(); if (u.startsWith('https://shred.local/')) return serve(r); if (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u)) return r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }); if (/^(data|blob):/.test(u)) return r.continue(); outside.push(`${r.request().method()} ${u} ${r.request().postData() || ''}`); r.fulfill({ status: 204, body: '' }); });
  const p = await c.newPage(); p.on('pageerror', e => errs.push('app: ' + e.message)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(500);

  const q = await c.newPage(); q.on('pageerror', e => errs.push('coach: ' + e.message));
  await q.goto('https://shred.local/coach.html'); await q.waitForTimeout(1500);
  const text = sel => q.evaluate(s => document.querySelector(s)?.innerText || '', sel);
  const desk = () => q.evaluate(() => JSON.parse(localStorage.getItem('qk_coach_desk') || 'null'));

  // ---- who needs me today ----
  check('sample mode is labelled on the page', await q.evaluate(() => { const d = document.querySelector('#cdDemo'); return !!d && !d.hidden && /sample|demo/i.test(d.innerText); }), await text('#cdDemo'));
  check('"Who needs me today" is the first card, above Alerts', await q.evaluate(() => !!(document.querySelector('#cdTriage').compareDocumentPosition(document.querySelector('#cdAlerts')) & Node.DOCUMENT_POSITION_FOLLOWING) && [...document.querySelectorAll('section.card')].find(x => x.offsetParent)?.id === 'cdTriage'), await q.evaluate(() => [...document.querySelectorAll('section.card')].find(x => x.offsetParent)?.id));
  const rows = await q.evaluate(() => [...document.querySelectorAll('#cdTriageList > [data-trrow]')].map(r => ({ id: r.dataset.trrow, rule: r.dataset.rule, t: r.innerText })));
  check('one row per client, no client twice', rows.length >= 4 && new Set(rows.map(r => r.id)).size === rows.length, JSON.stringify(rows.map(r => r.id)));
  const RANK = ['support', 'handed', 'review', 'care', 'readiness', 'missed', 'load', 'jump', 'form', 'recovery', 'checkin', 'programme', 'hello', 'quiet', 'cheer'];
  check('rows are in rule order, most urgent first', rows.every((r, i) => !i || RANK.indexOf(rows[i - 1].rule) <= RANK.indexOf(r.rule)), rows.map(r => r.rule).join());
  const bilal = rows.find(r => r.id === 'd4'), omar = rows.find(r => r.id === 'd2'), lena = rows.find(r => r.id === 'd3');
  check('Bilal: his top reason with the fact behind it, and the rest under "Also"', !!bilal && /Bilal Raza · /.test(bilal.t) && /Also: /.test(bilal.t), bilal?.t);
  check('Omar: training load, with the ratio', !!omar && /Omar Khan · Training load jumped/.test(omar.t) && /×2\.\d\d/.test(omar.t) /* 23 Dec 2026 (build 2): the alert now reads "×2.07" and "a change in load", not "ratio" */ && /Also: jump height down/i.test(omar.t), omar?.t);
  check('Lena: check-ins stopped', !!lena && /Lena Fischer · Check-ins stopped/.test(lena.t), lena?.t);
  check('the count in the corner matches the rows', new RegExp(`^${rows.length} to look at`).test(await text('#cdTriageCount')), await text('#cdTriageCount'));
  await q.click('#cdTriage details > summary'); await q.waitForTimeout(150);
  const rules = await text('#cdTriageRules');
  check('the ranking rules are on the page: 15 of them, thresholds marked [J]', (await q.evaluate(() => document.querySelectorAll('#cdTriageRules .tr-rules li').length)) === 15 && /\[J\]/.test(rules) && /under 50 out of 100/.test(rules) && /not a statement about anyone's health/.test(rules), rules.slice(0, 300));
  const allText = () => q.evaluate(() => ['#cdTriage', '#cdBulk', '#cdDesk'].map(s => document.querySelector(s)?.innerText || '').join('\n'));
  const BANNED = /\b(accurate|validated|diagnos\w*|treat\w*|cure[sd]?|unlock\w*|elevate\w*|revolutionise\w*|game-changer)\b/i;
  check('no banned word on the new cards', !BANNED.test(await allText()), (await allText()).match(BANNED)?.[0]);

  await q.click('#cdTriageList [data-trdone=d2]'); await q.waitForTimeout(200);
  check('"Done for today" moves Omar under Done today', await q.evaluate(() => !document.querySelector('#cdTriageList > [data-trrow=d2]') && !!document.querySelector('#cdTriageList .tr-done [data-trrow=d2]')) && /1 done today/.test(await text('#cdTriageCount')), await text('#cdTriageCount'));
  check('…and the Alerts card still shows his alerts (nothing is hidden elsewhere)', /Omar Khan · Training load jumped/.test(await text('#cdAlertsList')));
  await q.reload(); await q.waitForTimeout(1500);
  check('…it stays done after a reload', await q.evaluate(() => !document.querySelector('#cdTriageList > [data-trrow=d2]') && !!document.querySelector('#cdTriageList .tr-done [data-trrow=d2]')));
  await q.evaluate(() => { document.querySelector('#cdTriageList .tr-done').open = true; }); await q.click('#cdTriageList [data-trundo=d2]'); await q.waitForTimeout(200);
  check('…Undo puts him back', await q.evaluate(() => !!document.querySelector('#cdTriageList > [data-trrow=d2]')));
  await q.click('#cdTriageList [data-triage=d4]'); await q.waitForTimeout(400);
  check('tapping a row opens that client', /Bilal Raza/.test(await text('#cdDetail h2')), await text('#cdDetail h2'));
  // 23 Dec 2026 (build 2, training): the week is counted in full sessions, with short ones apart, and the rule is one tap away.
  { const adh = await text('#cdAdh'), det = (await text('#cdDetail')).replace(/\s+/g, ' ');
    check('the client card counts full sessions, never a one-set day as a session', /full session/.test(adh) && !/\bdays\b/.test(adh), adh);
    check('"What counts as full?" is a fold with the rule in plain words', await q.evaluate(() => { const d = document.querySelector('#cdAdhWhy'); return !!d && d.tagName === 'DETAILS' && !d.open && /6 working sets/.test(d.textContent) && /20 minutes/.test(d.textContent); }));
    check('load is spoken of as a change in load, never as injury risk', !/injury risk|risk of injury|at risk/i.test(det), (det.match(/.{30}(injury risk|risk of injury|at risk).{30}/i) || [])[0]); }

  // ---- private notes and tags ----
  check('the notes block says who can see it', /Only you see these/.test(await text('#cdNotes')) && /never sent to Bilal/.test(await text('#cdNotes')), await text('#cdNotes'));
  await q.fill('#cnText', 'Prefers mornings. <b>Knee</b> flared after the long run.'); await q.click('[data-cnadd]'); await q.waitForTimeout(200);
  await q.fill('#cnText', 'Wedding on 3 Jan, away that week'); await q.click('[data-cnadd]'); await q.waitForTimeout(200);
  check('two notes saved, newest first, typed markup shown as text', await q.evaluate(() => { const n = [...document.querySelectorAll('#cdNotes .cn-note')]; return n.length === 2 && /Wedding/.test(n[0].innerText) && /<b>Knee<\/b>/.test(n[1].innerText) && !document.querySelector('#cdNotes .cn-note b'); }), await text('#cdNotes .cn-list'));
  await q.click('#cdNotes .cn-note:nth-child(2) [data-cnpin]'); await q.waitForTimeout(150);
  check('pinning moves a note to the top', /Pinned/.test(await text('#cdNotes .cn-note:first-child')) && /Knee/.test(await text('#cdNotes .cn-note:first-child')));
  await q.click('#cdNotes .cn-note:first-child [data-cnedit]'); await q.waitForTimeout(150); await q.fill('#cnEdit', 'Prefers mornings. Knee eased by Friday.'); await q.click('[data-cnsave]'); await q.waitForTimeout(150);
  check('editing a note keeps it and marks it edited', /Knee eased by Friday/.test(await text('#cdNotes .cn-note:first-child')) && /edited/.test(await text('#cdNotes .cn-note:first-child')));
  await q.click('#cdNotes .cn-note:nth-child(2) [data-cndel]'); await q.waitForTimeout(100);
  check('delete asks once more before removing', (await q.evaluate(() => document.querySelectorAll('#cdNotes .cn-note').length)) === 2 && /Delete for good\?/.test(await text('#cdNotes .cn-note:nth-child(2)')));
  await q.click('#cdNotes .cn-note:nth-child(2) [data-cndel]'); await q.waitForTimeout(150);
  check('…then removes only that note', (await q.evaluate(() => document.querySelectorAll('#cdNotes .cn-note').length)) === 1 && /Your private notes · 1/i.test(await text('#cdNotes')), await text('#cdNotes')); // the eyebrow is drawn in capitals
  await q.fill('#cnTags', 'Online, Ramadan group'); await q.dispatchEvent('#cnTags', 'change'); await q.waitForTimeout(200);
  await q.click('#cdList [data-client=d1]'); await q.waitForTimeout(300); await q.fill('#cnTags', 'online'); await q.dispatchEvent('#cnTags', 'change'); await q.waitForTimeout(200);
  check('tags appear above the client list with counts', /Online · 2/.test(await text('#cdTagFilter')) && /Ramadan group · 1/.test(await text('#cdTagFilter')), await text('#cdTagFilter'));
  await q.click('#cdTagFilter [data-tag="Ramadan group"]'); await q.waitForTimeout(200);
  check('picking a tag filters the list to those clients', (await q.evaluate(() => [...document.querySelectorAll('#cdList [data-client]')].map(x => x.dataset.client).join())) === 'd4', await q.evaluate(() => [...document.querySelectorAll('#cdList [data-client]')].map(x => x.dataset.client).join()));
  await q.click('#cdTagFilter [data-tag="Ramadan group"]'); await q.waitForTimeout(200);
  check('…and tapping it again shows everyone', (await q.evaluate(() => document.querySelectorAll('#cdList [data-client]').length)) >= 6);
  let d = await desk();
  check('the desk is stored under one key, in the demo record', !!d && d.v === 1 && d.coaches?.demo?.notes?.d4?.length === 1 && d.coaches.demo.tags.d1[0] === 'online', JSON.stringify(d)?.slice(0, 300));
  check('the client app\'s own saved data holds none of it', await q.evaluate(() => !/Knee eased|Ramadan group/.test(localStorage.getItem('shred_qk_v1') || '')));

  // ---- saved message templates ----
  await q.click('#cdList [data-client=d4]'); await q.waitForTimeout(300);
  await q.fill('#cdText', 'Bilal, shall we swap the long run for a bike day this week?'); await q.click('[data-mtsave]'); await q.waitForTimeout(250);
  d = await desk();
  check('"Save this message as a template" stores it with {name} in place of the first name', d.coaches.demo.templates.messages[0]?.text === '{name}, shall we swap the long run for a bike day this week?', JSON.stringify(d.coaches.demo.templates.messages));
  const kindOf = id => q.evaluate(() => document.querySelector('#cdSendMsg')?.dataset.kind);
  const k4 = await kindOf(); let other = null;
  for (const id of ['d1', 'd2', 'd3', 'd5', 'd6']) { await q.click(`#cdList [data-client=${id}]`); await q.waitForTimeout(200); if (await kindOf() === k4) { other = id; break; } }
  if (other) { const first = (await text('#cdDetail h2')).trim().split(/\s+/)[0];
    check('the saved message is offered for another client of the same kind, with their name', await q.evaluate(f => [...document.querySelectorAll('#cdDetail .cd-tpl button.mine')].some(x => x.textContent.startsWith(`${f}, shall we swap`)), first), await text('#cdDetail .cd-tpl'));
    await q.click('#cdDetail .cd-tpl button.mine'); await q.waitForTimeout(100);
    check('…tapping it fills the message box', /shall we swap the long run/.test(await q.inputValue('#cdText'))); }
  else check('the saved message is offered again on the same client', await q.evaluate(() => { document.querySelector('#cdList [data-client=d4]').click(); return true; }) && (await q.waitForTimeout(250), await q.evaluate(() => !!document.querySelector('#cdDetail .cd-tpl button.mine'))));

  // ---- the weekly review round ----
  const total = await q.evaluate(() => document.querySelectorAll('#cdWeekList [data-ws]').length);
  check('review line starts at none reviewed', new RegExp(`^0 of ${total} reviewed this week · ${total} to go`).test(await text('#cdReviewLine')), await text('#cdReviewLine'));
  const firstWs = await q.evaluate(() => document.querySelector('#cdWeekList [data-ws]').dataset.ws);
  await q.evaluate(id => { document.querySelector(`#cdWeekList [data-ws="${id}"]`).open = true; }, firstWs);
  await q.fill(`#cdWeekList [data-rvnote="${firstWs}"]`, 'Hold volume, ask about sleep on Friday'); await q.click(`#cdWeekList [data-rvmark="${firstWs}"]`); await q.waitForTimeout(300);
  check('marking one reviewed updates the line', new RegExp(`^1 of ${total} reviewed this week · ${total - 1} to go`).test(await text('#cdReviewLine')), await text('#cdReviewLine'));
  check('…the reviewed client moves to the end with a dated chip', await q.evaluate(id => { const l = [...document.querySelectorAll('#cdWeekList [data-ws]')]; return l.at(-1).dataset.ws === id && /Reviewed \w{3} \d+ \w{3}/.test(l.at(-1).querySelector('[data-reviewed]')?.textContent || ''); }, firstWs));
  check('…the private line is kept in the box', (await q.inputValue(`#cdWeekList [data-rvnote="${firstWs}"]`)) === 'Hold volume, ask about sleep on Friday');
  await q.click(`#cdList [data-client="${firstWs}"]`); await q.waitForTimeout(250);
  check('…and shown in that client\'s notes block', /Reviewed \w{3} \d+ \w{3}: Hold volume, ask about sleep on Friday/.test(await text('#cdNotes')), await text('#cdNotes'));
  await q.evaluate(id => { document.querySelector(`#cdWeekList [data-ws="${id}"]`).open = true; }, firstWs); await q.click(`#cdWeekList [data-rvundo="${firstWs}"]`); await q.waitForTimeout(250);
  check('"Not reviewed after all" puts them back', new RegExp(`^0 of ${total} reviewed`).test(await text('#cdReviewLine')));
  await q.evaluate(id => { document.querySelector(`#cdWeekList [data-ws="${id}"]`).open = true; }, firstWs); await q.click(`#cdWeekList [data-rvmark="${firstWs}"]`); await q.waitForTimeout(250);

  // ---- programme templates and several clients at once ----
  check('Send is off until a programme and clients are picked', await q.evaluate(() => document.querySelector('#bkSend').disabled) && /Tick the clients/.test(await text('#bkCount')));
  const gym = await q.evaluate(() => { const o = [...document.querySelectorAll('#bkProg optgroup')][0].querySelector('option'); return { id: o.value, label: o.textContent }; });
  await q.selectOption('#bkProg', gym.id); await q.fill('#bkNote', 'Three weeks of this, then we review.'); await q.fill('#bkName', 'New starter'); await q.click('#bkSave'); await q.waitForTimeout(200);
  check('a programme template is saved and listed', /New starter/.test(await text('#bkTpls')), await text('#bkTpls'));
  await q.selectOption('#bkProg', ''); await q.fill('#bkNote', ''); await q.click('#bkTpls [data-bktpl]'); await q.waitForTimeout(150);
  check('tapping the template fills the programme and its note', (await q.inputValue('#bkProg')) === gym.id && (await q.inputValue('#bkNote')) === 'Three weeks of this, then we review.');
  await q.click('#bkQuick [data-bktag="Online"]'); await q.waitForTimeout(150);
  check('"Tag: Online" ticks the two tagged clients', (await q.evaluate(() => [...document.querySelectorAll('#bkWho input:checked')].map(x => x.dataset.bkc).sort().join())) === 'd1,d4');
  await q.check('#bkWho [data-bkc="this-phone"]'); await q.waitForTimeout(150);
  check('the count line says who gets it', /goes to 3 clients/.test(await text('#bkCount')) && /Send to 3 clients/.test(await text('#bkSend')), await text('#bkCount'));
  await q.click('#bkSend'); await q.waitForTimeout(500);
  check('sent: the result line counts them and says what sample mode does', /sent to 3 clients/.test(await text('#bkResult')) && /Sample mode: only "this phone" really receives it/.test(await text('#bkResult')), await text('#bkResult'));
  check('the dashboard records the programme for each', await q.evaluate(g => { const pr = JSON.parse(localStorage.getItem('qk_coach_programs') || '{}'); return ['d1', 'd4', 'this-phone'].every(id => pr[id]?.id === g && pr[id].note === 'Three weeks of this, then we review.' && pr[id].acceptedAt === null); }, gym.id), await q.evaluate(() => localStorage.getItem('qk_coach_programs')));
  check('ticks are cleared after sending', (await q.evaluate(() => document.querySelectorAll('#bkWho input:checked').length)) === 0);
  await q.check('#bkWho [data-bkc="d1"]'); await q.check('#bkWho [data-bkc="d2"]'); await q.waitForTimeout(150);
  check('sending the same programme again leaves out the client it is already waiting for', /already waiting/.test(await text('#bkWho')) && /goes to 1 client · 1 left out/.test(await text('#bkCount')), await text('#bkCount'));
  await q.click('#bkQuick [data-bkall="0"]'); await q.waitForTimeout(100);
  await p.reload(); await p.waitForTimeout(1200);
  check('"this phone" (the client app) shows the programme QK set, with the note', await p.evaluate(() => { const a = document.querySelector('#assignCard'); return !!a && !a.hidden && /Three weeks of this, then we review\./.test(a.innerText); }), await p.evaluate(() => document.querySelector('#assignCard')?.innerText));

  // ---- your desk: counts, backup, restore ----
  check('Your desk counts what is stored', /1 private note on 1 client · 1 saved message · 1 programme template/.test(await text('#dkCounts')), await text('#dkCounts'));
  const [dl] = await Promise.all([q.waitForEvent('download'), q.click('#dkExport')]);
  const file = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  check('the backup file is named and dated, and holds notes, tags, templates and review marks', /^shred-coach-desk-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()) && file.kind === 'shred-coach-desk' && file.desk.notes.d4.length === 1 && file.desk.tags.d4.length === 2 && file.desk.templates.programmes.length === 1 && Object.keys(file.desk.reviews).length === 1 && file.names.d4 === 'Bilal Raza', dl.suggestedFilename());
  await q.evaluate(() => localStorage.removeItem('qk_coach_desk')); await q.reload(); await q.waitForTimeout(1500);
  check('with the browser data cleared the desk is empty', /0 private notes on 0 clients/.test(await text('#dkCounts')));
  await q.setInputFiles('#dkRestore', { name: 'shred-coach-desk.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) }); await q.waitForTimeout(400);
  check('bringing the backup back restores it', /1 private note on 1 client · 1 saved message · 1 programme template/.test(await text('#dkCounts')) && /Online · 2/.test(await text('#cdTagFilter')), await text('#dkCounts'));
  await q.setInputFiles('#dkRestore', { name: 'other.json', mimeType: 'application/json', buffer: Buffer.from('{"kind":"shred-backup","v":1}') }); await q.waitForTimeout(300);
  check('a file of another kind is refused and changes nothing', /not a coach desk backup/.test(await text('#toast')) && /1 private note on 1 client/.test(await text('#dkCounts')), await text('#toast'));

  // ---- layout and privacy ----
  check('nothing on the page is wider than the phone screen', await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), await q.evaluate(() => document.documentElement.scrollWidth));
  check('new buttons are at least 44 px tall', await q.evaluate(() => [...document.querySelectorAll('#cdTriageList .ghost, #bkSend, #bkSave, #dkExport, [data-cnadd], [data-rvmark]')].filter(x => x.offsetParent).every(x => x.getBoundingClientRect().height >= 43.5)), await q.evaluate(() => [...document.querySelectorAll('#cdTriageList .ghost, #bkSend, #bkSave, #dkExport, [data-cnadd], [data-rvmark]')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 43.5).map(x => `${x.id || x.className}:${x.getBoundingClientRect().height}`).join()));
  check('demo mode sent nothing outside the page: no note, tag or template left the browser', outside.length === 0, outside.join(' | '));
  check('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `coach-desk-ui: ${fails} of ${count} FAILED` : `coach-desk-ui: all ${count} pass`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
