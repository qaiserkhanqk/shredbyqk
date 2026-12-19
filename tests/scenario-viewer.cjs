// Scenario viewer (QK only): 5 taps unlock it, a person loads with a banner, real data comes back untouched.
const path = require('path'), fs = require('fs');
const { launch, finishSignUp, fixClock, until } = require('./browser.cjs');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(got ?? '').slice(0, 200)}`}`); if (!ok) fails++; };
const DAY = 864e5, simNow = Date.UTC(2026, 0, 31, 12);
const INDEX = { personas: [{ id: 'test-cricketer', title: 'Test cricketer, cutting', summary: 'Synthetic person for this test', weeks: [1, 26] }] };
const SNAP = { __meta: { simNow }, profile: { name: 'Sim Bowler', sex: 'male', age: 24, heightCm: 180, weightKg: 78, sport: 'cricket', goal: 'lose' },
  sessions: [{ at: simNow - 2 * DAY, exercise: 'squat', reps: 10, sets: 3 }], scans: [], checkins: [], plan: { days: [1, 3, 5], time: '', place: '' } };
(async () => {
  const b = await launch(), c = await b.newContext({ viewport: { width: 400, height: 860 }, serviceWorkers: 'block' });
  await fixClock(c); // 18 Dec 2026 (brief §8): the same moment on every run
  const cloudCalls = [];
  await c.route('https://shred.local/**', r => {
    let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html';
    if (p === '/data/scenarios/index.json') return r.fulfill({ status: 200, body: JSON.stringify(INDEX), headers: { 'content-type': 'application/json' } });
    if (p.startsWith('/data/scenarios/test-cricketer/')) return r.fulfill({ status: 200, body: JSON.stringify(SNAP), headers: { 'content-type': 'application/json' } });
    const f = path.join(ROOT, p); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  await c.route(/supabase\.co/, r => { cloudCalls.push(r.request().url()); r.fulfill({ status: 200, body: '[]' }); });
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  try {
    await p.goto('https://shred.local/'); await p.waitForSelector('#welcome', { state: 'visible', timeout: 20000 }).catch(() => {}); for (let i = 0; i < 8 && await p.isVisible('#welcome').catch(() => false); i++) { await finishSignUp(p, { route: 'physical' }) /* complete brief 13 Dec 2026 stage 3: wellbeing has no programme; this test needs one */; await p.waitForTimeout(400); } // a busy machine renders each step late
    await p.waitForFunction(() => localStorage.getItem('shred_qk_v1'), null, { timeout: 20000 });
    const realName = await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('shred_qk_v1')); S.profile.name = 'Real QK'; localStorage.setItem('shred_qk_v1', JSON.stringify(S)); return S.profile.name; });
    await p.reload(); await until(p, () => !!window.__shred && !!document.querySelector('#meBtn'));
    await p.click('#meBtn'); await until(p, () => document.querySelector('#progress')?.classList.contains('on'));
    check('hidden for everyone by default', !(await p.isVisible('#scenCard')));
    for (let i = 0; i < 5; i++) await p.click('#progress .page-head h1');
    await until(p, () => /Test cricketer/.test(document.querySelector('#scenCard')?.textContent || '')).catch(() => {}); // the check below reports it
    check('5 taps on "Your progress" show the picker', await p.isVisible('#scenCard') && /Test cricketer, cutting/.test(await p.textContent('#scenCard')), await p.evaluate(() => JSON.stringify({ t: document.querySelector('#scenCard')?.textContent, h: document.querySelector('#scenCard')?.hidden, ls: Object.keys(localStorage).filter(k => /scen/i.test(k)), on: document.querySelector('.screen.on')?.id, w: !document.querySelector('#welcome')?.hidden })));
    // 18 Dec 2026 (brief §8): both buttons reload the page. waitForLoadState('load') resolved at once (the page was
    // already loaded) and a fixed 900 ms sleep raced the reload, so wait for the new page's load and for the app.
    const ready = async click => { const nav = p.waitForEvent('load', { timeout: 20000 }); nav.catch(() => {}); await click(); await nav; await until(p, () => !!window.__shred && !!document.querySelector('#meBtn')); };
    await ready(() => p.click('#scenCard [data-scen=load][data-week="26"]'));
    await until(p, () => !!document.querySelector('#scenBanner'));
    check('the person loads, with a banner on screen', await p.isVisible('#scenBanner') && /Test cricketer, cutting/.test(await p.textContent('#scenBanner')) && /week 26/.test(await p.textContent('#scenBanner')), await p.textContent('body').catch(() => ''));
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1')));
    // 18 Dec 2026: "today" is the page's clock (fixed by fixClock), not this machine's.
    const pageNow = await p.evaluate(() => Date.now());
    check("their data is in the app, moved to today's date", st.profile.name === 'Sim Bowler' && Math.abs(st.sessions[0].at - (pageNow - 2 * 864e5)) < 60e3, JSON.stringify({ sessions: st.sessions, pageNow }));
    check('the real data is kept aside', await p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1_real')).profile.name) === realName);
    await ready(() => p.click('#scenBanner [data-scen=exit]'));
    const back = await p.evaluate(() => ({ banner: !!document.querySelector('#scenBanner'), name: JSON.parse(localStorage.getItem('shred_qk_v1')).profile.name, backup: localStorage.getItem('shred_qk_v1_real') }));
    check('"Back to my data" restores everything and the banner goes', !(await p.isVisible('#scenBanner')) && back.name === realName && back.backup === null, JSON.stringify(back).slice(0, 200));
    check('nothing went to the coach server', cloudCalls.length === 0, cloudCalls.join(' '));
  } catch (e) { check('run completed', false, e.message); }
  check('no JavaScript errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log(fails ? `scenario-viewer: ${fails} FAILED` : 'scenario-viewer: all pass');
  process.exitCode = fails ? 1 : 0;
})();
