// Mind library and programmes (#mindlib), its one row on Mind, and the Sleep screen's takeaway, sleep owed and
// short-night offer. 23 Dec 2026 (software build-out). Synthetic data only.
// Run: TZ=Asia/Dubai node tests/mind-lib-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail !== '' ? '  — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 400) : ''}`); if (!ok) fails++; };
const KEY = 'shred_qk_v1';

(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  async function open(time, opts = {}) {
    const c = await b.newContext({ viewport: { width: 375, height: 667 }, serviceWorkers: 'block', ...opts });
    await c.route('https://shred.local/**', serve);
    await c.route(/supabase\.co|fonts\.(googleapis|gstatic)|everyayah|quran\.com/, r => r.fulfill({ status: 200, body: '' }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.clock.install({ time: new Date(time) });
    await p.addInitScript(() => { try { localStorage.setItem('qk_openfolds', '1'); } catch { /* opaque page */ } }); // 26 Dec 2026, deliberate (QK: extremely simple Mind): these tools sit in "More"
    await p.goto('https://shred.local/'); await p.waitForTimeout(800);
    for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
    return { c, p };
  }
  const mind = async p => { await p.click('.tabs [data-tab=brain]'); await p.waitForTimeout(700); };
  const seed = async (p, fn, arg) => { await p.evaluate(([k, f, a]) => { const s = JSON.parse(localStorage.getItem(k) || '{}'); new Function('s', 'a', 'now', `(${f})(s, a, now)`)(s, a, Date.now()); localStorage.setItem(k, JSON.stringify(s)); }, [KEY, fn.toString(), arg]); await p.reload(); await p.waitForTimeout(900); };
  const saved = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
  const vis = (p, s) => p.isVisible(s).catch(() => false);
  const text = (p, s) => p.textContent(s).catch(() => '');
  const fold = async p => { await mind(p); if (!(await p.evaluate(() => document.querySelector('#mindFold').open))) { await p.click('#mindFold > summary'); await p.waitForTimeout(200); } };
  const lib = async p => { await fold(p); await p.click('#mlOpen'); await p.waitForTimeout(400); };

  /* ---------- 1. The entry on Mind: a tile inside the existing "Mind tools" fold ---------- */
  let { c, p } = await open('2026-12-23T15:00:00+04:00');
  await mind(p);
  check('the entry is inside the existing "Mind tools" fold, which is closed: Mind gets no taller', await p.evaluate(() => { const d = document.querySelector('#mindFold'); return !!d && !d.open && !!d.querySelector('#mlOpen') && d.querySelector('#mindTools').firstElementChild.id === 'mlOpen'; }));
  check('nothing was added outside that fold', await p.evaluate(() => !document.querySelector('#mindLibRow') && [...document.querySelectorAll('#brain [data-go=mindlib]')].filter(e => e.id !== 'mindMore' || !e.hidden).length === 1)); // 1 Jan 2027: "More tools" belongs to the members' front page and is hidden in this long layout
  check('the fold is below Help now, the mood check-in, "Your week" and the wind-down', await p.evaluate(() => { const f = (a, b) => (document.querySelector(a).compareDocumentPosition(document.querySelector(b)) & 4) > 0; return f('.mind-quick', '#mindFold') && f('#moodMind', '#mindFold') && f('#mindPlus', '#mindFold'); }));
  check('Help now is still the first button on Mind', await p.evaluate(() => document.querySelector('#brain .mind-quick button').textContent.trim() === 'Help now'));
  await p.click('#mindFold > summary'); await p.waitForTimeout(250);
  check('the tile is 44 px or more and not a filled button', await p.evaluate(() => { const r = document.querySelector('#mlOpen'); return r.getBoundingClientRect().height >= 44 && !r.classList.contains('cta'); }));
  check('the tile says what to try and why, in one line', /^Try .+\. A common pick for the daytime\.$/.test(await text(p, '#mlRowSub')), await text(p, '#mlRowSub'));
  check('the five tools that were there are still there', (await p.$$('#mindTools .tile')).length === 6 && await p.evaluate(() => ['worry', 'ground', 'gratitude', 'journal', 'imagery'].every(k => document.querySelector(`#mindTools [data-brain=${k}]`))));

  /* ---------- 2. The library ---------- */
  await p.click('#mlOpen'); await p.waitForTimeout(400);
  check('the library opens as its own screen, with a way back to Mind', await p.evaluate(() => document.querySelector('#mindlib').classList.contains('on')) && /Mind/.test(await text(p, '#mindlib > .back')));
  check('Help now is the first control in the library, with its own words', await p.evaluate(() => { const b = document.querySelector('#mindLibRoot button'); return b.textContent.trim() === 'Help now' && b.dataset.go === 'help' && b.getBoundingClientRect().height >= 44; }));
  const tools = await p.$$eval('#mlTools .ml-tool', xs => xs.map(x => ({ id: x.id, open: x.open, sum: x.querySelector('summary').textContent.trim() })));
  check('eleven tools for someone who has not chosen faith content, every one folded', tools.length === 11 && tools.every(t => !t.open) && !tools.some(t => t.id === 'mlTool_dhikr'), tools.map(t => t.id));
  check('each fold shows the name and how long', tools.every(t => /about \d+ min/.test(t.sum)), tools.map(t => t.sum));
  check('exactly one filled button in the view', await p.evaluate(() => document.querySelectorAll('#mindlib .cta').length === 1 && !!document.querySelector('#mlFirstGo.cta')));
  check('two programmes, folded', await p.evaluate(() => { const d = [...document.querySelectorAll('#mlPaths .ml-path')]; return d.length === 2 && d.every(x => !x.open); }));
  check('no sideways scroll at 375 px', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await p.click('#mlTool_pmr > summary'); await p.waitForTimeout(150);
  check('a tool opens to: what it is, the steps, when to stop, Start, and a closed "Why?"', await p.evaluate(() => { const d = document.querySelector('#mlTool_pmr'); return d.open && d.querySelectorAll('.ml-steps li').length === 4 && !!d.querySelector('.ml-stop') && /Start · about 3 min/.test(d.querySelector('#mlGo_pmr').textContent) && !d.querySelector('#mlWhy_pmr').open; }));
  check('the reasons and sources are kept for reviewers but not shown (QK, 26 Dec 2026)', await p.evaluate(() => { if (document.querySelector('#mlWhy_pmr').getClientRects().length) return false; const li = [...document.querySelectorAll('#mlWhy_pmr li')].map(x => x.textContent); return li.length === 3 && /PMID 38281450/.test(li[1]) && /PMID 40519356/.test(li[2]); }));
  check('every button and link in the library is 44 px tall or more', await p.evaluate(() => [...document.querySelectorAll('#mindLibRoot button, #mindLibRoot summary')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 44).map(x => x.id || x.textContent.trim().slice(0, 20))), '');
  const small = await p.evaluate(() => [...document.querySelectorAll('#mindLibRoot button, #mindLibRoot summary')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 44).map(x => (x.id || x.textContent.trim().slice(0, 20)) + ':' + Math.round(x.getBoundingClientRect().height)));
  check('…none is under 44 px', small.length === 0, small);

  /* ---------- 3. The timed guide ---------- */
  await p.click('#mlGo_pmr'); await p.waitForTimeout(300);
  check('Start opens the guide: step 1 of 16, its words, a clock, Next as the one filled button', /step 1 of 16/.test(await text(p, '#mlGuide .eyebrow')) && /Get comfortable|comfortable/.test(await text(p, '#mlGuideText')) && (await text(p, '#mlGuideLeft')) === '10s' && await p.evaluate(() => document.querySelectorAll('#mindlib .cta').length === 1 && document.querySelector('#mlGuideNext').classList.contains('cta')));
  check('the use is saved on the phone', (await saved(p)).mindLib.uses.length === 1 && (await saved(p)).mindLib.uses[0].id === 'pmr');
  await p.clock.runFor(4000);
  check('the clock counts down', (await text(p, '#mlGuideLeft')) === '6s', await text(p, '#mlGuideLeft'));
  await p.click('#mlGuidePause'); await p.clock.runFor(20000);
  check('Pause holds the seconds', (await text(p, '#mlGuideLeft')) === '6s' && /Carry on/.test(await text(p, '#mlGuidePause')));
  await p.click('#mlGuidePause'); await p.clock.runFor(7000);
  check('when the seconds run out the guide moves on by itself', /step 2 of 16/.test(await text(p, '#mlGuide .eyebrow')), await text(p, '#mlGuide .eyebrow'));
  check('the words on screen are announced politely to a screen reader', await p.getAttribute('#mlGuideText', 'aria-live') === 'polite');
  check('reading aloud is off until she turns it on', !(await p.isChecked('#mlVoice')));
  for (let i = 0; i < 15; i++) { await p.click('#mlGuideNext'); await p.waitForTimeout(40); }
  check('after the last step: "Did that help?" with three answers and Skip', await vis(p, '#mlAsk') && (await p.$$eval('#mlAsk .ml-ans button', xs => xs.map(x => x.textContent))).join('|') === 'Better|About the same|Worse');
  await p.click('#mlAsk [data-ml="ans:pmr:better"]'); await p.waitForTimeout(300);
  check('her answer is saved and the library is back', (await saved(p)).mindLib.uses[0].ans === 'better' && await vis(p, '#mlTools') && !(await vis(p, '#mlGuide')));
  check('"What helped me" lists it in plain words', /Muscle relaxation: helped 1 of 1 time\./.test(await text(p, '#mlHelpedList')));

  /* ---------- 4. What shows first, and undo ---------- */
  await seed(p, (s, a, now) => { const u = (d, ans) => ({ id: 'pmr', at: now - d * 864e5, slot: 'day', ans, asked: true }); s.mindLib = { uses: [u(3, 'better'), u(2, 'better'), u(1, 'same')] }; });
  await lib(p);
  check('a tool she said helped is first, with one line saying why', (await p.getAttribute('#mlFirst', 'data-tool')) === 'pmr' && (await text(p, '#mlFirstWhy')) === 'You said it helped on 2 of 3 afternoons.', await text(p, '#mlFirstWhy'));
  await p.click('#mlUsual'); await p.waitForTimeout(250);
  check('"Use the usual order" puts the usual pick back, keeps her answers, and offers to learn again', (await p.getAttribute('#mlFirst', 'data-basis')) === 'time' && (await saved(p)).mindLib.uses.length === 3 && await vis(p, '#mlLearnOn'));
  await p.click('#mlLearnOn'); await p.waitForTimeout(250);
  check('learning back on: her tool is first again', (await p.getAttribute('#mlFirst', 'data-tool')) === 'pmr');
  await p.click('#mlNotThis'); await p.waitForTimeout(250);
  check('"Not this one" steps it aside', (await p.getAttribute('#mlFirst', 'data-tool')) !== 'pmr');

  /* ---------- 5. Nothing is suggested while the care card is up ---------- */
  await seed(p, (s, a, now) => { const d = n => { const x = new Date(now - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }; s.moodLog = [2, 1, 0].map(n => ({ day: d(n), at: now - n * 864e5, mood: 1 })); delete s.moodCare; });
  await fold(p);
  const care = await p.evaluate(() => !!document.querySelector('#moodMind')?.textContent.match(/talk|support|doctor|not alone/i));
  check('with three lowest days the care card is up (existing rule, unchanged)', care);
  check('…and the tile suggests no tool', !/^Try /.test(await text(p, '#mlRowSub')), await text(p, '#mlRowSub'));
  await p.click('#mlOpen'); await p.waitForTimeout(300);
  check('…and the library has no "First for you" card, but Help now and every tool are there', !(await vis(p, '#mlFirst')) && await vis(p, '#mlHelp') && (await p.$$('#mlTools .ml-tool')).length === 11);

  /* ---------- 6. A programme ---------- */
  await seed(p, s => { delete s.moodLog; delete s.mindLib; });
  await lib(p);
  await p.click('#mlPath_sleep14 > summary'); await p.waitForTimeout(150);
  check('the sleep reset lists 14 steps; the held step is not among them', (await p.$$('#mlPath_sleep14 .ml-steps li')).length === 14 && !/time in bed|restrict/i.test(await text(p, '#mlPath_sleep14 .ml-steps')));
  check('it says no days are counted', /No days are counted\./.test(await text(p, '#mlPath_sleep14')));
  await p.click('#mlStart_sleep14'); await p.waitForTimeout(250);
  check('started: step 1 of 14, with a button to the Sleep screen', /Step 1 of 14 is ready when you are\./.test(await text(p, '#mlPathLine')) && await vis(p, '#mlStep [data-go=sleep]'));
  await p.click('#mlStepDone'); await p.waitForTimeout(250);
  check('step done: saved, one line, Undo offered, no second step today', (await saved(p)).mindLib.path.done.length === 1 && /That is today's step\./.test(await text(p, '#mlPathLine')) && await vis(p, '#mlStepUndo') && !(await vis(p, '#mlStep')));
  await p.clock.setFixedTime(new Date('2027-01-20T09:00:00+04:00')); await p.reload(); await p.waitForTimeout(900);
  await lib(p);
  check('four weeks away: a welcome, the place kept, no count of days', (await text(p, '#mlPathLine')) === 'Welcome back. Step 2 of 14 is where you left it.' && !/missed|behind|streak|days/i.test(await text(p, '#mlPathLine')), await text(p, '#mlPathLine'));
  check('her programme is open on arrival and the wake-time step has a time field', await p.evaluate(() => document.querySelector('#mlPath_sleep14').open) && await vis(p, '#mlWake'));
  await fold(p);
  check('the tile on Mind shows her place in the programme', /2-week sleep reset: Welcome back\. Step 2 of 14/.test(await text(p, '#mlRowSub')), await text(p, '#mlRowSub'));
  await p.click('#mlOpen'); await p.waitForTimeout(300);
  await p.fill('#mlWake', '06:30'); await p.click('#mlStepDone'); await p.waitForTimeout(250);
  check('the wake time she picks is saved with the step', (await saved(p)).mindLib.wake === '06:30' && (await saved(p)).mindLib.path.done.length === 2);
  await p.click('#mlPathAway'); await p.waitForTimeout(250);
  check('put away: the place is kept and "Carry on" is offered', (await saved(p)).mindLib.path === null && /2 of 14 done/.test(await text(p, '#mlPath_sleep14 > summary')));
  await c.close();

  /* ---------- 7. Faith content is opt-in ---------- */
  ({ c, p } = await open('2026-12-23T15:00:00+04:00'));
  await seed(p, s => { s.calmPrefs = { ...(s.calmPrefs || {}), dua: true }; s.prefs = { ...(s.prefs || {}), secularCalm: false }; });
  await lib(p);
  check('someone who chose faith content sees the faith tool, last in the list', await vis(p, '#mlTool_dhikr') && (await p.$$eval('#mlTools .ml-tool', xs => xs[xs.length - 1].id)) === 'mlTool_dhikr');
  await c.close();

  /* ---------- 8. Sleep: takeaway, sleep owed, the short-night offer ---------- */
  ({ c, p } = await open('2026-12-22T10:00:00+04:00'));
  await seed(p, (s, a, now) => { s.sleepLog = { nights: {} }; for (let n = 0; n < 40; n++) { const x = new Date(now - n * 864e5), d = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; s.sleepLog.nights[d] = { at: now - n * 864e5, sleepH: n < 7 ? 6 : 7.5 }; } });
  await p.evaluate(() => window.__shred?.tab ? window.__shred.tab('sleep') : document.querySelector('[data-go=sleep]').click()); await p.waitForTimeout(500);
  check('Sleep: one plain takeaway above the details', (await text(p, '#slTake')) === 'You are about 10 h 30 min short of your own usual this week. An earlier night or two brings it back.', await text(p, '#slTake'));
  check('Sleep: the owed line counts against her own usual', (await p.$$eval('#slLines li', xs => xs.map(x => x.textContent))).includes('Sleep owed against your own usual: about 10 h 30 min, from 7 nights.'));
  check('Sleep: one short night shows an offer with a link to the check-in, not a filled button', /Last night was short for you: 6 h 00 min, against your usual 7 h 30 min\./.test(await text(p, '#slShortLine')) && await p.evaluate(() => { const b = document.querySelector('#slShortGo'); return b.dataset.go === 'today' && !b.classList.contains('cta') && b.getBoundingClientRect().height >= 44; }));
  check('Sleep: nothing was changed by showing the offer', await p.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); return !s.readyOffer && !s.checkin; }, KEY));
  check('Sleep: one line says why Recovery and today\'s offer can differ', (await text(p, '#slWhyDiffer')) === 'Recovery looks back over your week of full check-ins. Today\'s offer looks at this morning only. So the two can differ.');
  check('Sleep: still one filled button (Save this night)', await p.evaluate(() => document.querySelectorAll('#sleep .cta').length === 1));
  await p.click('#slShortGo'); await p.waitForTimeout(400);
  check('the link lands on Home, where the check-in and its easier-session choice live', await p.evaluate(() => document.querySelector('#today').classList.contains('on')));
  await c.close();

  check('no page errors', errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log(fails ? `mind-lib-ui: ${fails} FAILED` : 'mind-lib-ui: all pass');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
