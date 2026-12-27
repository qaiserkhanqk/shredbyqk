// "Was this useful?" on Home and the usage-count consent (brief §8). Synthetic member, frozen clock.
// 19 Dec 2026 (QK final brief §4): today's wins moved from the score card into their own box under the priorities
// (#homeWins), so the selectors below read #homeWins; the behaviour checked is unchanged.
// Run: NODE_PATH=<playwright> TZ=Asia/Dubai node tests/feedback-ui.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const NOW = new Date('2026-12-15T14:00:00+04:00').getTime(), DAY = 864e5;
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 375, height: 800 } }); await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.clock.install({ time: new Date(NOW) });
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p, { route: 'physical' }); await p.waitForTimeout(500);
  const set = async fn => { await p.evaluate(fn); await p.evaluate(() => localStorage.setItem('shred_qk_v1', JSON.stringify(window.__shred.S))); await p.reload(); await p.waitForTimeout(800); };
  // Day 1 member with a win: not asked (settling in).
  await set(() => { const S = window.__shred.S; S.profile.startedAt = Date.now() - 864e5; S.sessions = [{ at: Date.now() - 2 * 3600e3, ex: 'squat', reps: 8, kg: 40 }]; });
  check('first days: no question', !(await p.$('#homeWins .fb-ask')));
  // Ten days in, trained today: asked once.
  // 19 Dec 2026 (follow-up brief Phase 4): "Was this useful?" now shares the one-optional-question-a-day allowance
  // (js/askbudget.js), so this member already answered today's Home question (laterQ.day = today) and no other optional
  // question was shown today (askLog empty). Behaviour checked unchanged.
  await set(() => { const S = window.__shred.S, d = new Date(); S.profile.startedAt = Date.now() - 10 * 864e5; S.profile.laterQ = { ...(S.profile.laterQ || {}), day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }; S.askLog = []; });
  // 15 Dec 2026 (after screenshots): asked once the member opens their wins, never on the collapsed card.
  check('after a win, from day 4: not on the collapsed card', !(await p.$('#homeWins .fb-ask')));
  await p.evaluate(() => { const d = document.querySelector('#homeWins').closest('details'); if (d) d.open = true; }); await p.click('#homeWins [data-hs=wins]'); await p.waitForTimeout(200);
  check('opening today\'s wins: "Was this useful?" shown', !!(await p.$('#homeWins .fb-ask')), await p.textContent('#homeWins'));
  const openBefore = await p.evaluate(() => !!window.__shred.S.prefs?.scoreOpen);
  await p.click('#homeWins [data-fb=no]'); await p.waitForTimeout(200);
  check('tapping it does not open the score card', (await p.evaluate(() => !!window.__shred.S.prefs?.scoreOpen)) === openBefore);
  check('"Not really" offers the brief\'s reasons', /Score looks wrong/.test(await p.textContent('#homeWins .fb-ask')) && /Technical problem/.test(await p.textContent('#homeWins .fb-ask')));
  await p.click('#homeWins [data-fbr="Score looks wrong"]'); await p.fill('#homeWins [data-fbnote]', 'my walk did not count');
  await p.click('#homeWins [data-fbsend]'); await p.waitForTimeout(200);
  const fb = await p.evaluate(() => window.__shred.S.feedback);
  check('answer saved with the reason and the private note', fb?.answers?.[0]?.reason === 'Score looks wrong' && fb.answers[0].note === 'my walk did not count', JSON.stringify(fb));
  // 17 Dec 2026 (owner's brief §5B): renders no longer count home_open; a visit is counted once Home has been on screen
  // (home_visit). Was: d.home_open >= 1.
  check('counts: Home visited, feedback no', await p.evaluate(() => { const d = Object.values(window.__shred.S.measure?.days || {})[0] || {}; return d.home_visit >= 1 && !d.home_open && d.feedback_no === 1; }));
  check('the note is not in anything that could be uploaded', await p.evaluate(() => !JSON.stringify(window.__shred.S.measure).includes('walk')));
  await p.reload(); await p.waitForTimeout(800);
  check('not asked again after answering', !(await p.$('#homeWins .fb-ask')));
  // 19 Dec 2026 (follow-up brief Phase 4, recheck): "Not really" is kept the moment it is tapped, even if the member
  // leaves without choosing a reason; and "Don't ask me optional questions" stops this question too.
  await set(() => { const S = window.__shred.S; S.feedback = { answers: [] }; const d = new Date(); S.profile.laterQ = { ...(S.profile.laterQ || {}), day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }; S.askLog = []; });
  await p.evaluate(() => { const d = document.querySelector('#homeWins').closest('details'); if (d) d.open = true; }); await p.click('#homeWins [data-hs=wins]').catch(() => {}); await p.waitForTimeout(200);
  await p.click('#homeWins [data-fb=no]'); await p.waitForTimeout(100);
  await p.reload(); await p.waitForTimeout(800); // left without Send
  check('"Not really" kept without a reason or Send', await p.evaluate(() => { const a = window.__shred.S.feedback?.answers || []; return a.length === 1 && a[0].ans === 'no' && a[0].reason === null; }), await p.evaluate(() => JSON.stringify(window.__shred.S.feedback)));
  await set(() => { const S = window.__shred.S; S.feedback = { answers: [] }; const d = new Date(); S.profile.laterQ = { ...(S.profile.laterQ || {}), day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }; S.askLog = []; (S.prefs ||= {}).askNone = true; });
  // (same set-up as the "Not really" check above, where the question was shown: only askNone differs)
  await p.evaluate(() => { const d = document.querySelector('#homeWins').closest('details'); if (d) d.open = true; }); await p.click('#homeWins [data-hs=wins]').catch(() => {}); await p.waitForTimeout(200);
  check('"Don\'t ask me optional questions": not asked (wins open)', !!(await p.$('#homeWins [data-hs=wins][aria-expanded=true]')) && !(await p.$('#homeWins .fb-ask')));
  await set(() => { const S = window.__shred.S; S.prefs.askNone = false; });
  check('usage sharing is off by default', await p.evaluate(() => window.__shred.S.prefs?.shareUsage !== true));
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(200);
  check('320 px: no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  check('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `${fails} of ${count} FAILED` : `feedback ui: all pass (${count})`); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
