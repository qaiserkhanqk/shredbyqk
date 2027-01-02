// Friends and moments on the screen (js/community/friends-ui.js, 1 Jan 2027), with canned answers from a made-up server:
// nothing ticked beforehand, one yes is one call, a photo goes only from Share, numbers go only after a yes. 375 and 320.
// The real server rules: tests/club-friends.pglite.mjs. SHOTS=folder saves pictures. Run: TZ=Asia/Dubai node tests/friends-ui.cjs
const fs = require('fs'), path = require('path');
const ICON = 'icons/apple-touch-icon.png';
const { launch } = require('./browser.cjs'), { signUp } = require('./lib/signup.cjs'), J = require('./lib/journeys.cjs');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png' };
let fails = 0; const check = (n, ok, got) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${ok ? '' : `  — ${String(typeof got === 'string' ? got : JSON.stringify(got) ?? '').slice(0, 400)}`}`); if (!ok) fails++; };
const key = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const ME = '00000000-0000-0000-0000-000000000001', ALI = '00000000-0000-0000-0000-000000000002', YAS = '00000000-0000-0000-0000-000000000003', G = '00000000-0000-0000-0000-00000000000a', M = '00000000-0000-0000-0000-00000000000b';
const pic = fs.readFileSync(path.join(J.ROOT, ICON));
(async () => {
  const plain = { neutral: 1, drawing: 0, sexy: 0, porn: 0, hentai: 0 }; let scores = { ...plain, neutral: 0, porn: 1 };
  let lead = false; const sent = [], mine = { [ALI]: [], [YAS]: [] }, moments = [{ id: M, mine: false, by: ALI, name: 'Ali', what: 'padel', mins: 60, day: key(0), caption: 'Good game', comments: [] }];
  const gone = [], reports = [{ id: M, kind: 'moment', n: 1, at: new Date().toISOString(), words: 'Good game', why: ['unsafe'] }, { id: ALI, kind: 'comment', n: 2, why: ['unkind', 'spam'], at: new Date().toISOString(), words: 'Rude words' }];
  const answer = (n, a) => {
    sent.push([n, a]);
    if (n === 'club_home') return { me: ME, adult: true, on: { a1: false, a4: true }, at: new Date().toISOString(), clubs: [{ club: { id: G, kind: 'group', name: 'Us', tz: 'Asia/Dubai' }, member: { id: 'm', perm_v: 1, show_name: 'Sam', muted: false }, people: [[ME, 'Sam'], [ALI, 'Ali'], [YAS, 'Yas']].filter(x => !gone.includes(x[0])).map(([id, name]) => ({ id, name, me: id === ME })), starts: [], wins: [] }] };
    if (n === 'club_friends') return { people: [{ id: ME, name: 'Sam', me: true, mine: [], theirs: {} }, { id: YAS, name: 'Yas', me: false, mine: mine[YAS], theirs: {} }, { id: ALI, name: 'Ali', me: false, mine: mine[ALI], theirs: { sleep: { val: 88, day: key(0) }, recovery: { val: 71, day: key(0) }, effort: { val: 240, day: key(1) }, streak: { val: 6, day: key(0) } } }].filter(x => !gone.includes(x.id)), moments, lead };
    if (n === 'club_friend_share') { mine[a.who] = a.is_on ? [...mine[a.who], a.what] : mine[a.who].filter(k => k !== a.what); return a.is_on; }
    if (n === 'club_friend_reports') return { items: reports, own: 0 };
    if (n === 'club_friend_report_photo') return pic.toString('base64');
    if (n === 'club_friend_moderate') { reports.splice(reports.findIndex(r => r.id === a.report), 1); return true; }
    if (n === 'club_friend_remove') { gone.push(a.who); return true; }
    if (n === 'club_moment_photo') return pic.toString('base64');
    if (n === 'club_moment_post') { moments.unshift({ id: '00000000-0000-0000-0000-00000000000c', mine: true, by: ME, name: 'Sam', what: a.p.what, mins: a.p.mins, day: a.p.day, caption: a.p.caption || null, comments: [] }); return moments[0].id; }
    if (n === 'club_comment') { moments.find(m => m.id === a.mid).comments.push({ id: '00000000-0000-0000-0000-00000000000d', mine: true, name: 'Sam', body: a.words }); return 'k'; }
    return n === 'club_friend_put' ? 1 : null;
  };
  const b = await launch(), c = await b.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: 'block' });
  await c.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, body: '' }));
  await c.route('https://fake.supabase.co/**', r => {
    const q = r.request(), p = new URL(q.url()).pathname, H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, json = d => r.fulfill({ status: 200, contentType: 'application/json', headers: H, body: JSON.stringify(d) });
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H });
    if (/\/auth\/v1\/(verify|token)/.test(p)) return json({ access_token: 'T', refresh_token: 'R', expires_in: 9e6, expires_at: Math.floor(Date.now() / 1000) + 9e6, user: { id: ME, email: 'sam@test.invalid' } });
    const m = p.match(/\/rpc\/(club_\w+)$/); return json(m ? answer(m[1], JSON.parse(q.postData() || '{}')) : q.method() === 'GET' ? [] : {});
  });
  await c.route('https://shred.local/**', r => {
    let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html'; const f = path.join(J.ROOT, u); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    if (u === '/js/community/photo-model.js' && scores !== 'real') return r.fulfill({ status: 200, contentType: 'text/javascript', body: `export const load = async () => async () => (${JSON.stringify(scores)});` }); // a made-up checker: no explicit picture is ever used here
    let body = fs.readFileSync(f); if (u === '/js/cloud-config.js') body = String(body).replace("url: ''", "url: 'https://fake.supabase.co'").replace("anonKey: ''", "anonKey: 'anon'");
    return r.fulfill({ status: 200, body, headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
  });
  const p = await c.newPage(), errs = []; p.setDefaultTimeout(15000); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  const text = () => p.evaluate(() => document.querySelector('#clubSheet')?.innerText || ''), calls = n => sent.filter(x => x[0] === n), tap = async s => { await p.click('#clubSheet ' + s); await p.waitForTimeout(600); };
  const look = async name => { for (const w of [375, 320]) { await p.setViewportSize({ width: w, height: 812 }); await p.waitForTimeout(250);
    check(`${name}, ${w}: it fits`, await p.evaluate(() => [...document.querySelectorAll('#clubSheet *')].every(x => { const r = x.getBoundingClientRect(); return !r.width || (r.right <= innerWidth + 1 && r.left >= -1); })));
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `friends-${name}-${w}.png`) }); } await p.setViewportSize({ width: 375, height: 812 }); };
  const openGroup = async () => { await p.click('#meBtn'); await p.click('#clubCard [data-club=open]'); await p.waitForTimeout(1500); await tap('[data-club="go:group"]'); };
  try {
    await p.goto('https://shred.local/'); await p.waitForTimeout(800); await signUp(p, { route: 'physical', name: 'Sam' });
    await J.seed(p, (S, a) => { S.profile.age = 32; S.acts = { log: [{ id: 'x', kind: 'activity', activity: 'padel', start: a - 90 * 6e4, mins: 60 }, { id: 'y', kind: 'activity', activity: 'physio', start: a - 200 * 6e4, mins: 30 }] }; S.loads = [{ at: a - 6e5, rpe: 6, minutes: 30, kind: 'gym' }]; }, Date.now());
    await p.click('#meBtn'); await p.click('#coachLink summary'); await p.fill('#clEmail', 'sam@test.invalid'); await p.click('#clSend'); await p.waitForTimeout(300); await p.fill('#clCode', '123456'); await p.click('#clVerify'); await p.waitForTimeout(800);
    if (await p.isVisible('#clAsk [data-ask=mine]').catch(() => false)) await p.click('#clAsk [data-ask=mine]');
    check('switched off: no card and no request', !(await p.$('#clubCard')) && !sent.length, sent);
    await p.evaluate(() => localStorage.setItem('shred_club_flags_v1', '{"clubFriends":true}')); await p.reload(); await p.waitForTimeout(1500);
    await openGroup(); let t = await text();
    check('a friend\'s four numbers, today\'s first', /Ali[\s\S]*88%[\s\S]*71%[\s\S]*240[\s\S]*yesterday[\s\S]*6[\s\S]*Yas/.test(t), t);
    check('no number of mine has been sent', !calls('club_friend_put').length);
    check('their photo shows', await p.$eval(`[data-pic="${M}"] img`, i => i.src.startsWith('data:image/jpeg')).catch(() => false)); await look('group');
    await tap(`[data-club="fshare:${ALI}"]`); check('no Remove button for somebody who does not run the group', !(await p.$('#clubSheet [data-club^="fremove"]'))); check('nothing is ticked beforehand', (await p.$$('#clubSheet [data-frk]')).length === 4 && !(await p.$$('#clubSheet [data-frk]:checked')).length); await look('share');
    await p.check('#clubSheet [data-frk="effort"]'); await p.waitForTimeout(900);
    check('one tick is one yes, for one person and one number', calls('club_friend_share').length === 1 && calls('club_friend_share')[0][1].who === ALI && calls('club_friend_share')[0][1].what === 'effort');
    check('then only that number is sent', calls('club_friend_put').length >= 1 && calls('club_friend_put').every(x => Object.keys(x[1].vals).join() === 'effort') && calls('club_friend_put')[0][1].vals.effort === 180, calls('club_friend_put'));
    await tap('[data-club="go:group"]'); await p.fill(`#frC-${M}`, 'Well played'); await tap(`[data-club="fsay:${M}"]`); check('a comment shows', /Well played/.test(await text()), await text());
    await tap(`[data-club="freport:moment:${M}"]`); check('reporting asks why, and sends nothing yet', /Unkind/.test(await text()) && !calls('club_report').length, await text()); await look('report');
    await tap('[data-club="fwhy:unsafe"]'); check('then sends the reason chosen', calls('club_report').length === 1 && calls('club_report')[0][1].why === 'unsafe' && calls('club_report')[0][1].ref === M);
    await tap('[data-club="fnew"]'); t = await text();
    check('physical therapy is not offered, nobody is picked, Share is off', /Padel/.test(t) && !/therapy/i.test(t) && !(await p.$$('[data-frto]:checked')).length && await p.isDisabled('[data-club="fpost"]'), t);
    await p.setInputFiles('#frPhoto', path.join(J.ROOT, ICON)); await p.waitForTimeout(900); check('a photo the check refuses is not added, and the app says so', !(await p.$('#clubSheet .fr-pic img[alt="Your photo"]')) && /cannot be shared/.test(await text()), await text()); await look('refused');
    scores = plain; await p.reload(); await p.waitForTimeout(1500); await openGroup(); await tap('[data-club="fnew"]');
    await p.setInputFiles('#frPhoto', path.join(J.ROOT, ICON)); await p.waitForTimeout(900); check('a photo alone is not enough', await p.isDisabled('[data-club="fpost"]') && !calls('club_moment_post').length);
    await p.check(`[data-frto="${ALI}"]`); await look('photo'); await tap('[data-club="fpost"]'); await p.waitForTimeout(700);
    const q = calls('club_moment_post')[0]?.[1].p; check('it goes to the one person picked, as a plain JPEG, with nothing else about the activity', calls('club_moment_post').length === 1 && q.to.join() === ALI && q.photo.startsWith('/9j/') && Object.keys(q).sort().join() === 'caption,club,day,mins,photo,to,what', q && Object.keys(q));
    check('and shows in the group as mine', /You[\s\S]*Padel, 60 min/.test(await text()), await text());
    lead = true; await p.reload(); await p.waitForTimeout(1500); await openGroup(); await tap(`[data-club="fshare:${YAS}"]`); await look('share-lead');
    await tap(`[data-club="fremove:${YAS}"]`); await p.waitForTimeout(700); t = await text();
    check('the person who runs the group can remove a friend, who then leaves the list', gone.join() === YAS && !/Yas/.test(t) && /Ali/.test(t), t);
    await p.evaluate(() => localStorage.removeItem('shred_club_flags_v1')); await p.reload(); await p.waitForTimeout(1500); await p.click('#meBtn'); await p.click('#clubCard [data-club=open]'); await p.waitForTimeout(1200); await tap('[data-club="go:more"]'); t = await text();
    check('every switch off again: somebody who used it can still export and delete, and gets nothing else', await p.$('#clubSheet [data-club=delete]') && /photos/.test(t) && !(await p.$('#clubSheet [data-club="go:group"]')), t); await look('delete');
    await p.evaluate(() => localStorage.setItem('shred_club_flags_v1', '{"clubFriends":true}'));
    /* the moderator's page, on the coach page */
    const q2 = await c.newPage(); q2.setDefaultTimeout(15000); q2.on('pageerror', e => errs.push('coach: ' + e.message)); q2.on('dialog', d => d.accept()); await q2.setViewportSize({ width: 900, height: 900 });
    await q2.goto('https://shred.local/coach.html'); await q2.evaluate(id => localStorage.setItem('qk_coach_session', JSON.stringify({ access_token: 'T', refresh_token: 'R', expires_at: Math.floor(Date.now() / 1000) + 9e6, user: { id, email: 'coach@test.invalid' } })), ME);
    await q2.reload(); await q2.waitForSelector('#friendMod'); await q2.waitForTimeout(900);
    const mt = () => q2.$eval('#friendMod', e => e.innerText);
    check('the closed card says how many are waiting', /2 to review/.test(await mt()), await mt());
    check('a notice at the top of the page says so too', await q2.evaluate(() => { const n = document.querySelector('#friendModNote'); return !!n && n === document.querySelector('main.cd').firstElementChild && /2 reports/.test(n.innerText); }));
    await q2.click('#friendModNote button'); await q2.waitForTimeout(600); check('no photo opens by itself', /Rude words/.test(await mt()) && !(await q2.$('#friendMod img')) && !calls('club_friend_report_photo').length, await mt());
    for (const w of [900, 375, 320]) { await q2.setViewportSize({ width: w, height: 812 }); await q2.waitForTimeout(250); check(`reports, ${w}: it fits`, await q2.evaluate(() => [...document.querySelectorAll('#friendMod *')].every(x => { const r = x.getBoundingClientRect(); return !r.width || (r.right <= innerWidth + 1 && r.left >= -1); })));
      if (process.env.SHOTS) { await q2.$eval('#friendMod', e => e.scrollIntoView()); await q2.screenshot({ path: path.join(process.env.SHOTS, `friends-reports-${w}.png`) }); } }
    await q2.click(`#friendMod [data-fm="photo:${M}"]`); await q2.waitForTimeout(500); check('Show photo opens that one', !!(await q2.$('#friendMod img')));
    await q2.click(`#friendMod [data-fm="keep:${ALI}"]`); await q2.waitForTimeout(600); await q2.click(`#friendMod [data-fm="remove:${M}"]`); await q2.waitForTimeout(600);
    check('Keep and Remove each send one answer, and the list empties', calls('club_friend_moderate').map(x => x[1].action).join() === 'keep,remove' && /nothing to review/i.test(await mt()), await mt());
    check('no errors on the page', !errs.length, errs);
  } catch (e) { check('the test ran to the end', false, e.stack); }
  await b.close(); console.log(fails ? `friends-ui: ${fails} FAILED` : 'friends-ui: all pass'); process.exitCode = fails ? 1 : 0;
})();
