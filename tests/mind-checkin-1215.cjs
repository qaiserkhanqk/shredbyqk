// Mental Health check-in (15 Dec 2026, launch brief §07). Synthetic data only.
// "How are you feeling?" with Skip and "I need support"; a skip is unknown and stops a second ask; notes that sound
// unsafe bring help up (English, Roman Urdu, Urdu, negation, gym idioms); no mood reaches the coach without consent;
// Help now works offline. Run: node tests/mind-checkin-1215.cjs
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
  const go = async () => { await p.click('.tabs [data-tab=health]').then(() => p.click('#health [data-hub=brain]')) /* 4 tabs since 16 Dec 2026 */; await p.waitForTimeout(600); };
  const vis = s => p.isVisible(s).catch(() => false);
  await go();
  check('check-in asks "How are you feeling?" and is optional', /How are you feeling\?/.test(await p.innerText('#moodCard')) && /Optional/.test(await p.innerText('#moodCard')));
  check('Skip and "I need support" are on the check-in from day one', await vis('#moodSkip') && await vis('#moodNeedSupport'));
  await p.click('#moodNeedSupport'); await p.waitForTimeout(500);
  check('"I need support" opens Help now straight away, no questions first', await vis('#help') && !(await vis('#help input[required]')));
  await go();
  await p.click('#moodSkip'); await p.waitForTimeout(300);
  check('Skip logs nothing (unknown, not "fine")', (await p.evaluate(() => (JSON.parse(localStorage.getItem('shred_qk_v1') || '{}').moodLog || []).length)) === 0 && /Skipped today/.test(await p.innerText('#moodCard')));
  await p.clock.setFixedTime(new Date('2026-12-15T20:00:00+04:00'));
  await p.click('.tabs [data-tab=today]'); await p.waitForTimeout(500);
  check('after a skip, Home does not ask again this evening', !(await vis('#moodHome')));
  await go();
  // Notes that sound unsafe bring help up; the same rules as Muhammad's chat (English, Roman Urdu, Urdu).
  const tryNote = async (text) => { await p.click('#mindFace3'); await p.waitForTimeout(200); await p.fill('#moodNote', text); await p.click('#moodCard [data-mood=note]'); await p.waitForTimeout(250); return { crisis: await vis('#moodNoteSupport[role=alert]'), any: await vis('#moodNoteSupport') }; };
  let r = await tryNote('I want to kill myself');
  check('English crisis note shows help with the crisis line', r.crisis && /call now/.test(await p.innerText('#moodNoteSupport')));
  check('…says the note stayed on the phone and nobody was told', /Nobody has been told/.test(await p.innerText('#moodNoteSupport')));
  r = await tryNote('mera dil karta hai khudkushi kar loon');
  check('Roman Urdu crisis note shows help', r.crisis);
  r = await tryNote('میں مرنا چاہتا ہوں');
  check('Urdu crisis note shows help', r.crisis);
  r = await tryNote('Long day at work, tired');
  check('an ordinary note shows no alarm', !r.any);
  r = await tryNote('did suicides at football practice, legs dead');
  check('a gym phrase ("suicides" drill) shows no alarm', !r.crisis);
  r = await tryNote("I'm not suicidal, just tired");
  check('negation still errs towards showing help (a denial never switches it off)', r.any);
  // Nothing private reaches the coach payload.
  const care = await p.evaluate(async () => { const m = await import('./js/dash.js'); const S = JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'); S.cloud = { coach: 'x' }; return JSON.stringify(m.careSummary ? m.careSummary(S, Date.now()) : null); });
  check('coach summary carries no mood, note or skip without consent', !/kill|khudkushi|tired|moodLow|moodSkip|note/i.test(care), care);
  // Offline: Help now still opens.
  await c.setOffline(true);
  await p.click('#brain .mind-quick [data-go=help]'); await p.waitForTimeout(500);
  check('offline: Help now still opens with numbers to call', await vis('#help') && /\d{3}/.test(await p.innerText('#help')));
  await c.setOffline(false);
  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  process.exit(fails ? 1 : 0);
})();
