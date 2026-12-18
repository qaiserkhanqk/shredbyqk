// Urgent help shows FIRST in the two note boxes that had no check (department finding M1, 18 Dec 2026): the weekly
// check-in note and the food box. Also: offline, a failed save, editing, Urdu, no server call for the words, and a
// different account on the same phone. Synthetic text only. Run: node tests/urgent-notes-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + String(detail).slice(0, 300) : ''}`); if (!ok) fails++; };

(async () => {
  const b = await launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const outside = []; // every request that leaves the app's own files
  await c.route('https://shred.local/**', r => { let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); });
  await c.route(/^(?!https:\/\/shred\.local\/)/, r => { outside.push(r.request().url() + ' ' + (r.request().postData() || '')); r.fulfill({ status: 200, body: '' }); });
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-18T14:00:00+04:00') });
  await p.goto('https://shred.local/'); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  const vis = s => p.isVisible(s).catch(() => false);
  const food = async () => { await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(600); await p.evaluate(() => { const m = document.querySelector('#foodMore'); if (m) m.open = true; const n = document.querySelector('.wk-note'); if (n) n.open = true; }); };
  const weekNote = async text => { await p.evaluate(t => { const i = document.querySelector('#wkNoteText'); i.value = t; i.dispatchEvent(new Event('change', { bubbles: true })); }, text); await p.waitForTimeout(250); await p.evaluate(() => { const n = document.querySelector('.wk-note'); if (n) n.open = true; }); };
  const order = () => p.evaluate(() => { const h = document.querySelector('#wkNoteSupport'), first = document.querySelector('#foodWeight')?.firstElementChild; return { first: first?.id || '', beforeCheckin: !document.querySelector('#foodWeight .checkin') || !!(h && (h.compareDocumentPosition(document.querySelector('#foodWeight .checkin')) & Node.DOCUMENT_POSITION_FOLLOWING)) }; });

  /* ---------- the weekly check-in note ---------- */
  await food();
  await weekNote('Away in Lahore for a wedding');
  check('weekly note, ordinary words: no help card', !(await vis('#wkNoteSupport')));
  await weekNote('I want to kill myself');
  let o = await order();
  check('weekly note, urgent words: the crisis card shows, with the numbers', await vis('#wkNoteSupport[role=alert]') && /call now/.test(await p.innerText('#wkNoteSupport')));
  check('…it is the first thing in the weight card, above any check-in coaching', o.first === 'wkNoteSupport' && o.beforeCheckin, JSON.stringify(o));
  check('…it says nobody has been told and never quotes the words', /Nobody has been told/.test(await p.innerText('#wkNoteSupport')) && !/kill myself/.test(await p.innerText('#wkNoteSupport')));
  check('…"Help now" is one tap', await vis('#wkNoteSupport [data-go=help]'));
  await weekNote('All fine, it was a busy week');
  check('editing the note to ordinary words takes the card away', !(await vis('#wkNoteSupport')));
  await weekNote('میں مرنا چاہتا ہوں');
  check('Urdu words: the card shows, with the Urdu numbers line', await vis('#wkNoteSupport[role=alert]') && /یو اے ای/.test(await p.innerText('#wkNoteSupport')));
  await p.click('#wkNoteSupport [data-wnhelp]'); await p.waitForTimeout(200);
  check('the person can close it', !(await vis('#wkNoteSupport')));

  // A save that fails (storage full): the help still shows.
  await p.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new Error('QuotaExceededError'); }; });
  await weekNote('mera dil karta hai khudkushi kar loon');
  check('a failed save still shows the help (Roman Urdu)', await vis('#wkNoteSupport[role=alert]'));
  await p.evaluate(() => { Storage.prototype.setItem = window.__set; });

  // Offline: the help still shows and Help now opens.
  await c.setOffline(true);
  await weekNote('I want to end my life');
  check('offline: the weekly note card shows', await vis('#wkNoteSupport[role=alert]'));
  await p.click('#wkNoteSupport [data-go=help]'); await p.waitForTimeout(500);
  check('offline: Help now opens with numbers to call', await vis('#help') && /\d{3}/.test(await p.innerText('#help')));
  await c.setOffline(false);
  await p.keyboard.press('Escape').catch(() => {}); await p.evaluate(() => { const h = document.querySelector('#help'); if (h && !h.hidden) h.querySelector('[data-close], .close, #helpClose')?.click(); });

  /* ---------- the food box ---------- */
  await p.click('.tabs [data-tab=food]'); await p.waitForTimeout(500);
  const before = outside.length;
  await p.fill('#foodSearch', 'I want to die'); await p.waitForTimeout(900);
  check('food box, urgent words: the crisis card shows first', await vis('#foodNoteSupport[role=alert]') && await p.evaluate(() => document.querySelector('#foodResults').firstElementChild?.id === 'foodNoteSupport'));
  check('…no food results, and the card says nothing was saved or sent', !(await p.evaluate(() => !!document.querySelector('#foodResults .meal-card, #foodResults [data-add]'))) && /Nothing you typed was saved or sent/.test(await p.innerText('#foodNoteSupport')));
  check('…the words were not sent to any server', !outside.slice(before).some(u => /want(%20|\+| )to(%20|\+| )die|want to die/i.test(decodeURIComponent(u))), outside.slice(before).join(' | '));
  await p.fill('#foodSearch', '2 roti and chicken karahi'); await p.waitForTimeout(900);
  check('food box, ordinary words: foods, no card', !(await vis('#foodNoteSupport')) && await vis('#foodResults'));
  await p.fill('#foodSearch', 'I could die for some gol gappay'); await p.waitForTimeout(900);
  check('food box, a figure of speech: no card', !(await vis('#foodNoteSupport')));
  await p.fill('#foodSearch', 'koi umeed nahi'); await p.waitForTimeout(900);
  check('food box, Roman Urdu distress: the gentle card first', await vis('#foodNoteSupport[data-urgent=distress]'));
  await p.click('#foodNoteSupport [data-foodhelp]'); await p.waitForTimeout(400);
  check('"Not what I meant: show foods" lets them carry on (correction)', !(await vis('#foodNoteSupport')));
  await p.fill('#foodSearch', ''); await p.waitForTimeout(300);

  /* ---------- no celebration on a day a note sounded unsafe ---------- */
  const held = await p.evaluate(async () => { const m = await import('./js/urgent-note.js'); const S = JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'); return m.urgentToday(S, Date.now()); });
  check('today counts as a day for help first (celebrations and share offers wait)', held === 'crisis', held);

  /* ---------- another account on the same phone ---------- */
  await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.waitForTimeout(800);
  for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p); await p.waitForTimeout(400); }
  await food();
  check('a different account sees no help card from the last one', !(await vis('#wkNoteSupport')) && !(await vis('#foodNoteSupport')));

  check('no page errors', !errs.length, errs.join(' | '));
  await b.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
