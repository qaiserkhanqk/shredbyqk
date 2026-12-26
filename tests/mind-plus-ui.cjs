// Mind, 22 Dec 2026 (five-star): welcome back, "Your week" with the mood history, the wind-down routine, the extra
// breathing patterns in Peace (with reduced motion), and the two faith-wording fixes. Synthetic data only.
// Run: TZ=Asia/Dubai node tests/mind-plus-ui.cjs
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
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', acceptDownloads: true, ...opts });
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

  /* ---------- 1. A new person, in the afternoon ---------- */
  let { c, p } = await open('2026-12-23T15:00:00+04:00'); // a Wednesday
  await mind(p);
  check('new person: no welcome-back card', !(await vis(p, '#mpBack')) && await p.evaluate(() => document.querySelector('#mindBack').hidden));
  check('new person: "Your week" explains itself instead of drawing an empty chart', await vis(p, '#mpWeekEmpty') && /after your first check-in/.test(await text(p, '#mpWeekEmpty')));
  check('new person: the wind-down is there, folded, in the daytime', await vis(p, '#mpWind > summary') && !(await p.evaluate(() => document.querySelector('#mpWind').open)));
  check('Help now is still the first button on Mind, above everything added', await p.evaluate(() => {
    const help = [...document.querySelectorAll('#brain button')].find(x => x.textContent.trim() === 'Help now'), first = document.querySelector('#brain .mind-quick button');
    const r = help.getBoundingClientRect(), after = s => (help.compareDocumentPosition(document.querySelector(s)) & 4) > 0;
    // #mindBack is hidden for a new person (no box to measure), so its place is checked by document order here and by position in part 5.
    return !!help && help === first && r.height >= 44 && r.bottom <= document.querySelector('#mindPlus').getBoundingClientRect().top && after('#mindBack') && after('#mindPlus');
  }));
  check('order on screen: mood check-in, then your week, then the tools', await p.evaluate(() => { const f = (a, b) => (document.querySelector(a).compareDocumentPosition(document.querySelector(b)) & 4) > 0; return f('#mindHelp', '#mindBack') && f('#mindBack', '#moodMind') && f('#moodMind', '#mindPlus') && f('#mindPlus', '#mindToolsHost'); }));
  check('nothing added is a filled button', await p.evaluate(() => !document.querySelector('#mindPlus .cta, #mindBack .cta, #mindPlus .primary, #mindBack .primary')));

  /* ---------- 2. Your week, with history ---------- */
  await seed(p, (s, a, now) => {
    const e = (day, mood, energy, note) => ({ day, at: new Date(day + 'T12:00:00').getTime(), mood, ...(energy ? { energy } : {}), ...(note ? { note } : {}) });
    s.moodLog = [e('2026-11-17', 2), e('2026-12-15', 2, 1, 'Slept badly'), e('2026-12-16', 2), e('2026-12-18', 5, 3), e('2026-12-21', 3, 2), e('2026-12-22', 3, 1, 'Long day at work <b>x</b>'), e('2026-12-23', 4)];
    s.calm = [{ at: new Date('2026-12-22T21:00:00').getTime(), goal: 'anxiety', minutes: 5, before: 5, after: 3 }];
  });
  await mind(p);
  const lines = await p.$$eval('#mpWeekLines p', xs => xs.map(x => x.textContent));
  check('this week: plain lines', lines[0] === '3 check-ins so far this week.' && lines[1] === 'Most often: Okay (2 days).' && lines[2] === 'From Okay (Mon) to Good (Wed).' && lines[3] === 'Also this week: 1 breathing session.', lines);
  check('this week: seven day cells, three filled, later days dimmed', await p.evaluate(() => { const d = [...document.querySelectorAll('#mpWeek .mp-day')]; return d.length === 7 && d.filter(x => x.classList.contains('on')).length === 3 && d.filter(x => x.classList.contains('later')).length === 4; }));
  check('the label names the week', (await text(p, '#mpWeekLabel')) === 'This week · 21 to 27 Dec', await text(p, '#mpWeekLabel'));
  check('the day strip is described for a screen reader', /Monday: Okay, Tuesday: Okay, Wednesday: Good, Thursday: not yet/.test(await p.getAttribute('#mpWeek .mp-days', 'aria-label')));
  check('"Later" is off on the current week; "Earlier" is on', await p.isDisabled('#mpLater') && !(await p.isDisabled('#mpEarlier')));
  await p.click('#mpEarlier'); await p.waitForTimeout(200);
  const lastLines = await p.$$eval('#mpWeekLines p', xs => xs.map(x => x.textContent));
  check('earlier: last week, described the same way', (await text(p, '#mpWeekLabel')) === 'Last week · 14 to 20 Dec' && lastLines[0] === '3 of 7 days checked in.' && lastLines.includes('From Low (Tue) to Great (Fri).'), lastLines);
  await p.click('#mpDaysFold > summary'); await p.waitForTimeout(150);
  check('day by day: an older note can be read back', /Tue 15 Dec · Low · energy low/.test(await text(p, '#mpDaysFold')) && /Slept badly/.test(await text(p, '#mpDaysFold')));
  for (let i = 0; i < 6; i++) if (!(await p.isDisabled('#mpEarlier'))) { await p.click('#mpEarlier'); await p.waitForTimeout(80); }
  check('earlier stops at the oldest week with a check-in', await p.isDisabled('#mpEarlier') && /16 to 22 Nov/.test(await text(p, '#mpWeekLabel')), await text(p, '#mpWeekLabel'));
  for (let i = 0; i < 8; i++) if (!(await p.isDisabled('#mpLater'))) { await p.click('#mpLater'); await p.waitForTimeout(80); }
  check('later returns to this week', /^This week/.test(await text(p, '#mpWeekLabel')));
  check('a note is shown as text, never as markup', await p.evaluate(() => !document.querySelector('#mpDaysFold b:not(.mp-row > span > b)') || ![...document.querySelectorAll('#mpDaysFold .mp-note b')].length) && /Long day at work <b>x<\/b>/.test(await text(p, '#mpDaysFold')));
  // Remove a note: two taps, and the check-in itself stays.
  check('a fold the person opened stays open from week to week', await p.evaluate(() => document.querySelector('#mpDaysFold').open));
  await p.click('[data-mp="askdel:2026-12-22"]'); await p.waitForTimeout(150);
  check('remove note asks first', await vis(p, '[data-mp="del:2026-12-22"]') && await vis(p, '[data-mp="keep"]') && (await saved(p)).moodLog.find(x => x.day === '2026-12-22').note != null);
  await p.click('[data-mp="keep"]'); await p.waitForTimeout(150);
  check('"Keep it" keeps it', !(await vis(p, '[data-mp="del:2026-12-22"]')) && /Long day at work/.test(await text(p, '#mpDaysFold')));
  await p.click('[data-mp="askdel:2026-12-22"]'); await p.waitForTimeout(100); await p.click('[data-mp="del:2026-12-22"]'); await p.waitForTimeout(300);
  const after = (await saved(p)).moodLog.find(x => x.day === '2026-12-22');
  check('removed: the words are gone from the screen and the phone; the face and energy stay', !/Long day at work/.test(await text(p, '#mpWeek')) && !('note' in after) && after.mood === 3 && after.energy === 1, after);
  check('removed: the week still counts three check-ins', (await p.$$eval('#mpWeekLines p', xs => xs[0].textContent)) === '3 check-ins so far this week.');
  // Tap targets, with every fold open.
  await p.evaluate(() => document.querySelectorAll('#mindPlus details').forEach(d => { d.open = true; }));
  await p.waitForTimeout(150);
  const small = await p.evaluate(() => [...document.querySelectorAll('#mindPlus button, #mindPlus summary, #mindPlus label.check')].filter(el => el.offsetParent !== null).map(el => ({ t: el.textContent.trim().slice(0, 30), h: Math.round(el.getBoundingClientRect().height) })).filter(x => x.h < 44));
  check('every tap target added to Mind is at least 44 px tall', small.length === 0, small);
  check('no sideways scroll at 390 px', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  // The person's own copy.
  for (const [btn, ext, re] of [['#mpSaveTxt', 'txt', /My mood check-ins[\s\S]*not a test result or an assessment[\s\S]*Wed 23 Dec 2026: Good[\s\S]*Slept badly/], ['#mpSaveCsv', 'csv', /^date,[^\n]*\n2026-11-17,2,Low,,\n[\s\S]*2026-12-15,2,Low,Low,Slept badly/]]) {
    let body = '', name = '';
    try { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }), p.click(btn)]); name = d.suggestedFilename(); body = fs.readFileSync(await d.path(), 'utf8'); } catch (e) { body = 'no download: ' + e.message; }
    check(`save a copy (${ext}): a file named for the day, holding the check-ins and notes`, name === `mood-log-2026-12-23.${ext}` && re.test(body), [name, body.slice(0, 200)]);
  }
  check('the copy says where it goes', /not sent anywhere by the app/.test(await text(p, '#mpSaveFold')) && /keep it somewhere private/.test(await text(p, '#mpSaveFold')));

  /* ---------- 3. Wind-down ---------- */
  check('daytime: says it is for tonight', (await text(p, '#mpWindStatus')) === 'For the end of the day. It will be here tonight.');
  await p.check('#mpWind_lights'); await p.waitForTimeout(250);
  check('a tick is saved and counted, and the fold stays open', (await text(p, '#mpWindStatus')) === '1 of 5 ticked tonight.' && await p.evaluate(() => document.querySelector('#mpWind').open) && JSON.stringify((await saved(p)).mindPlus.wind.nights) === '{"2026-12-23":["lights"]}', (await saved(p)).mindPlus);
  await p.uncheck('#mpWind_lights'); await p.waitForTimeout(250);
  check('unticking removes it', (await saved(p)).mindPlus.wind.nights['2026-12-23'] === undefined);
  check('the evidence line is modest and names its source', /one small sleep-laboratory study \(Scullin et al\. 2018/.test(await text(p, '#mpWind')) && /not treatment for a sleep problem/.test(await text(p, '#mpWind')));
  await p.click('#mpWindList'); await p.waitForTimeout(900);
  check('"Open the journal" opens the journal on the "tomorrow" prompt', await vis(p, '#jrText') && await p.evaluate(() => document.querySelector('#jrBox .mchip.on')?.dataset.jp === 'tomorrow'));
  await p.click('#bpClose'); await p.waitForTimeout(400);
  await p.click('#mpWindGood'); await p.waitForTimeout(700);
  const grat = await text(p, '#brainPlay'); // the Mind tools overlay (js/brainui.js ov())
  check('faith not chosen: the gratitude sheet has no "Alhamdulillah"', /Small counts\. One line each\./.test(grat) && !/Alhamdulillah/.test(grat), grat);
  await p.click('#bpClose'); await p.waitForTimeout(400);
  await p.click('#mpWindBreathe'); await p.waitForTimeout(700);
  check('"Start breathing" opens Peace on the night goal for 5 minutes, at the usual tension question', await p.evaluate(() => document.querySelector('#calm').classList.contains('on')) && await vis(p, '#calmSheetTitle') && /· 5 min$/.test((await text(p, '#calmSheetBody .eyebrow')).trim()) && await p.evaluate(() => document.querySelector('#calmGoals .goal.on')?.dataset.goal === 'sleep'), await text(p, '#calmSheetBody .eyebrow'));
  check('the saved Peace goal is not rewritten by a wind-down', (await saved(p)).calmPrefs?.lastGoal !== 'sleep', (await saved(p)).calmPrefs);
  await c.close();

  /* ---------- 4. Night: the wind-down opens by itself; all four that count make it done ---------- */
  ({ c, p } = await open('2026-12-23T22:30:00+04:00'));
  await mind(p);
  check('at night the wind-down is open without a tap', await p.evaluate(() => document.querySelector('#mpWind').open) && (await text(p, '#mpWindStatus')) === 'Ready when you are.');
  for (const id of ['lights', 'list', 'breathe', 'down']) { await p.check('#mpWind_' + id); await p.waitForTimeout(200); }
  check('four ticks: done for tonight, with no count of nights anywhere', (await text(p, '#mpWindStatus')) === 'Done for tonight. Sleep well.' && !/streak|in a row|nights running/i.test(await text(p, '#mpWind')));
  await c.close();
  ({ c, p } = await open('2026-12-24T01:30:00+04:00'));
  await seed(p, s => { s.mindPlus = { wind: { nights: { '2026-12-23': ['lights'] } } }; });
  await mind(p);
  check('after midnight it is still the same night', await p.isChecked('#mpWind_lights') && (await text(p, '#mpWindStatus')) === '1 of 5 ticked tonight.');
  await c.close();

  /* ---------- 5. Welcome back ---------- */
  ({ c, p } = await open('2026-12-23T15:00:00+04:00'));
  await seed(p, (s, a, now) => { const t = now - 12 * 864e5, x = new Date(t); s.moodLog = [{ day: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`, at: t, mood: 3 }]; });
  await mind(p);
  const back = await text(p, '#mpBack');
  check('12 days away: welcome back, with nothing to catch up on', await vis(p, '#mpBack') && /Welcome back/.test(back) && /Nothing to catch up on/.test(back));
  check('it never says how long, or what was missed', !/\d|streak|missed|a while|haven|should/i.test(back.replace('Two minutes', '')), back);
  check('it sits below Help now and the help card, above the mood check-in, and covers nothing', await p.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(), help = [...document.querySelectorAll('#brain button')].find(x => x.textContent.trim() === 'Help now').getBoundingClientRect(), bk = r('#mpBack'); return help.bottom <= bk.top && bk.bottom <= r('#moodMind').top + 1 && getComputedStyle(document.querySelector('#mpBack')).position === 'static'; }));
  check('its buttons are 44 px and not filled', await p.evaluate(() => [...document.querySelectorAll('#mpBack button')].every(x => x.getBoundingClientRect().height >= 44 && !x.classList.contains('cta'))));
  await p.click('#mpBackClose'); await p.waitForTimeout(250);
  check('"Not now" puts it away', !(await vis(p, '#mpBack')) && (await saved(p)).mindPlus.backSeen > 0);
  await p.reload(); await p.waitForTimeout(800); await mind(p);
  check('it stays away after a restart', !(await vis(p, '#mpBack')));
  await seed(p, s => { delete s.mindPlus; });
  await mind(p);
  await p.click('#mpBackGo'); await p.waitForTimeout(700);
  check('"Two minutes of slow breathing" opens Peace for 2 minutes and puts the card away', await p.evaluate(() => document.querySelector('#calm').classList.contains('on')) && /· 2 min$/.test((await text(p, '#calmSheetBody .eyebrow')).trim()) && (await saved(p)).mindPlus.backSeen > 0);
  await c.close();
  // The care card speaks first and alone.
  ({ c, p } = await open('2026-12-23T15:00:00+04:00'));
  await seed(p, (s, a, now) => { const e = n => { const t = now - n * 864e5, x = new Date(t); return { day: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`, at: t, mood: 1 }; }; s.moodLog = [0, 1, 2, 3].map(e); });
  await mind(p);
  check('with the low-mood care card up there is no welcome-back card, and the care card is unchanged above the week', !(await vis(p, '#mpBack')) && await p.evaluate(() => { const care = document.querySelector('#moodMind'); return !!care && care.textContent.length > 40 && (care.compareDocumentPosition(document.querySelector('#mindPlus')) & 4) > 0; }));
  check('the week view describes four lowest days without comment', (await p.$$eval('#mpWeekLines p', xs => xs.map(x => x.textContent))).every(l => !/sorry|worr|concern|help|support|should|doctor/i.test(l)), await p.$$eval('#mpWeekLines p', xs => xs.map(x => x.textContent)));
  await c.close();

  /* ---------- 6. Peace: the new patterns, with reduced motion ---------- */
  ({ c, p } = await open('2026-12-23T15:00:00+04:00', { reducedMotion: 'reduce' }));
  await mind(p); await p.click('#brain [data-go="calm"]'); await p.waitForTimeout(700);
  await p.evaluate(() => { document.querySelector('#calmSettings').closest('details').open = true; }); await p.waitForTimeout(150);
  const opts = await p.$$eval('#cBreath option', xs => xs.map(x => x.value));
  check('five breathing styles, the two older ones first', opts.join() === 'slow,sigh,calm46,box,b478', opts);
  check('the default style has no caution and no extra note', !(await vis(p, '#cBreathCaution')) && !(await vis(p, '#cBreathNote')));
  await p.selectOption('#cBreath', 'calm46'); await p.waitForTimeout(250);
  check('4 in, 6 out: a modest note with its source, no caution', /Van Diest et al\. 2014/.test(await text(p, '#cBreathNote')) && /one small study/.test(await text(p, '#cBreathNote')) && !(await vis(p, '#cBreathCaution')));
  await p.selectOption('#cBreath', 'b478'); await p.waitForTimeout(250);
  check('4-7-8: says the evidence is thin, and shows the breath-hold caution', /little other evidence/.test(await text(p, '#cBreathNote')) && /stop and breathe normally/.test(await text(p, '#cBreathCaution')));
  await p.selectOption('#cBreath', 'box'); await p.waitForTimeout(250);
  check('box: source and caution shown; the choice is saved in the existing Peace settings', /Balban et al\. 2023/.test(await text(p, '#cBreathNote')) && await vis(p, '#cBreathCaution') && (await saved(p)).calmPrefs.breath === 'box');
  check('the settings text avoids the words the app never uses', !/\b(accurate|validated|diagnos\w*|cure\w*|unlock|elevate)\b/i.test(await text(p, '#calmSettings')));
  await p.click('#calmStart'); await p.waitForTimeout(400);
  check('the tension question still comes first', await vis(p, '#calmSheetTitle') && /How tense do you feel/.test(await text(p, '#calmSheetTitle')));
  await p.click('#cGo'); await p.waitForTimeout(600);
  const seen = new Set(); let holdCount = false, scaled = false, faded = false;
  for (let i = 0; i < 70; i++) {
    const s = await p.evaluate(() => { const w = document.querySelector('#calmWord'), c = document.querySelector('#calmCircle'); return { w: w?.textContent || '', tr: c?.style.transform || '', op: c?.style.opacity || '' }; });
    if (/^Breathe in/.test(s.w)) seen.add('in'); if (/^Hold/.test(s.w)) seen.add('hold'); if (/^Breathe out/.test(s.w)) seen.add('out');
    if (/^Hold · [1-4]$/.test(s.w)) holdCount = true; if (/scale\((?!1\))/.test(s.tr)) scaled = true; if (s.op !== '') faded = true;
    if (seen.size === 3 && holdCount) break;
    await p.waitForTimeout(450);
  }
  check('box session: the screen says Breathe in, Hold and Breathe out in turn', seen.size === 3, [...seen]);
  check('box session: a hold counts down its seconds', holdCount);
  check('reduced motion: the circle fades and never grows or shrinks', faded && !scaled);
  await c.close();

  /* ---------- 7. Faith wording only for someone who chose it ---------- */
  ({ c, p } = await open('2026-12-23T15:00:00+04:00'));
  await seed(p, s => { s.calmPrefs = { ...(s.calmPrefs || {}), quran: true, dua: true }; });
  await mind(p); await p.evaluate(() => { document.querySelector('#mpWind').open = true; }); await p.click('#mpWindGood'); await p.waitForTimeout(800);
  check('faith chosen: the gratitude sheet keeps "Alhamdulillah for…"', /One line each\. Alhamdulillah for…/.test(await text(p, '#brainPlay')), await text(p, '#brainPlay'));
  await p.click('#bpClose'); await p.waitForTimeout(300);
  check('nothing added to Mind carries faith wording, even for someone who chose it', !/\b(dua|recitation|quran|alhamdulillah|allah|prayer)\b/i.test(await text(p, '#mindPlus')));
  await c.close();

  if (process.argv[2]) { ({ c, p } = await open('2026-12-23T22:30:00+04:00')); await seed(p, s => { const e = (day, mood, energy, note) => ({ day, at: new Date(day + 'T12:00:00').getTime(), mood, energy, note }); s.moodLog = [e('2026-12-21', 3, 2), e('2026-12-22', 3, 1, 'Long day'), e('2026-12-23', 4, 2)]; }); await mind(p); await p.evaluate(() => document.querySelector('#mindPlus').scrollIntoView({ block: 'start' })); await p.screenshot({ path: process.argv[2] }); await c.close(); }
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  console.log(fails ? `mind-plus-ui: ${fails} FAILED` : 'mind-plus-ui: all pass'); process.exit(fails ? 1 : 0);
})();
