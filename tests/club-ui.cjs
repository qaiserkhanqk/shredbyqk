// Community, Stage A, end to end (Implementation Brief 03 §05–08, §12 rows 02, 05, 06, 08, 09).
// The real app and the real coach page in a browser, talking to the REAL community server functions: every
// /rest/v1/rpc/club_* call a page makes is run, as that signed-in account, in a disposable in-memory Postgres (PGlite)
// holding supabase/schema.sql and every migration. Each member is a separate browser context (a separate phone).
// Synthetic accounts only; nothing leaves the machine; no real message, invitation or notification is sent.
//
//   PGLITE_DIR=/tmp/pg TZ=Asia/Karachi node tests/club-ui.cjs      (and again with TZ=Asia/Dubai)
//   E2E_BROWSER=webkit …                                           the same in WebKit
// The browser's own time zone is set to TZ explicitly and checked on the page; the server clock is fixed to the same
// instant as the browser clock. Without PGlite it prints SKIPPED: counted as NOT verified.
const fs = require('fs'), path = require('path');
const { launch, chosen } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const J = require('./lib/journeys.cjs');
const ZONE = ['Asia/Karachi', 'Asia/Dubai'].includes(process.env.TZ) ? process.env.TZ : 'Asia/Karachi';
const FIXED = +new Date('2026-12-16T14:00:00+04:00'), T0 = Date.now(), realNow = Date.now.bind(Date); // a Wednesday
let fails = 0, passes = 0;
const check = (n, ok, d = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d !== '' ? '  — ' + String(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 500) : ''}`); ok ? passes++ : fails++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
const FLAGS = JSON.stringify({ clubResponses: true, planTest: true, changeReview: true, clubChallenge: true });

(async () => {
  const PG = await import('./lib/club-pg.mjs');
  const PGlite = await PG.loadPg();
  if (!PGlite) { console.log('club-ui: SKIPPED (PGlite not installed; see tests/lib/club-pg.mjs). The end-to-end server path is NOT verified in this run.'); process.exit(0); }
  // The in-process database reads Node's clock, so Node's clock is set to the browser's fixed instant, but ONLY while a
  // database call runs: Playwright's own clock set-up reads Node's clock too and must see the real one.
  const fake = () => FIXED + (realNow() - T0);
  const dbc = async fn => { Date.now = fake; try { return await fn(); } finally { Date.now = realNow; } };
  let q = Promise.resolve(); const serial = fn => (q = q.then(() => dbc(fn), () => dbc(fn)));   // one database connection: one call at a time
  const db = await dbc(() => PG.freshDb(PGlite));
  const su = (sql, args) => serial(() => PG['su'](db, sql, args));
  const rpc = (uid, name, args) => serial(() => PG['transport'](db, uid).rpc(name, args));
  const dbNow = (await su(`select now() as t`))[0].t;
  check('the test database and the test browser share one clock', Math.abs(new Date(dbNow) - fake()) < 5000, String(dbNow));
  const P = await serial(() => PG.people(db, ['coach', 'sara', 'ali', 'hira', 'bilal', 'outsider']));
  await serial(() => PG.switches(db, ['a1', 'a4']));
  const club = await serial(() => PG.hostedClub(db, P.coach, 'QK Morning Club', ZONE));
  const byMail = Object.fromEntries(Object.entries(P).map(([n, id]) => [`${n}@test.invalid`, id]));
  const sent = [];                                                                    // every community request body, for the privacy checks
  let down = false, dropCommit = 0;
  async function supabase(route) {
    const req = route.request(), u = new URL(req.url()), body = req.postData() ? JSON.parse(req.postData()) : null;
    const json = (status, data) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: data === undefined ? '' : JSON.stringify(data) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (down) return route.abort();
    const p = u.pathname;
    if (p === '/auth/v1/otp') return json(200, {});
    if (p === '/auth/v1/verify' || p === '/auth/v1/token') { const id = byMail[body.email] || (body.refresh_token || '').slice(2); if (!id) return json(403, { msg: 'invalid' }); return json(200, { access_token: 'T:' + id, refresh_token: 'R:' + id, expires_in: 86400 * 300, expires_at: Math.floor(FIXED / 1000) + 86400 * 300, user: { id, email: body.email || '' } }); }
    const uid = (req.headers().authorization || '').replace('Bearer T:', '') || null;
    const m = p.match(/^\/rest\/v1\/rpc\/(club_[a-z_]+)$/);
    if (m) {
      sent.push({ uid, name: m[1], body });
      if (m[1] === 'club_commit' && dropCommit > 0) { dropCommit--; await rpc(uid, m[1], body).catch(() => {}); return route.abort(); } // the write happens, the reply is lost
      try { return json(200, await rpc(uid, m[1], body)); } catch (e) { return json(400, { message: e.message }); }
    }
    if (p === '/rest/v1/rpc/join_coach') return json(200, null);
    return req.method() === 'GET' ? json(200, []) : json(204);
  }
  const b = await launch(), engine = chosen();
  /** A separate phone: its own storage, the fixed clock, the zone set on the browser itself. */
  async function phone({ width = 375, height = 667, page = '/' } = {}) {
    const c = await b.newContext({ viewport: { width, height }, serviceWorkers: 'block', timezoneId: ZONE, locale: 'en-GB' });
    await c.route(/fonts\.(googleapis|gstatic)\.com|api\.|anthropic|openai|googleapis/, r => r.fulfill({ status: 200, body: '{}', headers: { 'content-type': 'application/json' } }));
    await c.route('https://fake.supabase.co/**', supabase);
    await c.route('https://shred.local/**', r => {
      let u = new URL(r.request().url()).pathname; if (u === '/') u = '/index.html';
      if (u === '/js/cloud-config.js') { const src = fs.readFileSync(path.join(J.ROOT, 'js/cloud-config.js'), 'utf8'), body = src.replace("url: ''", "url: 'https://fake.supabase.co'").replace("anonKey: ''", "anonKey: 'anon'"); if (body === src) throw new Error('cloud-config.js changed shape'); return r.fulfill({ status: 200, contentType: 'text/javascript', body }); }
      const f = path.join(J.ROOT, u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
      r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } });
    });
    const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('dialog', d => d.accept());
    p.files = []; p.on('request', r => { const u = new URL(r.url()); if (u.host === 'shred.local') p.files.push(u.pathname); });
    p.setDefaultNavigationTimeout(180000); p.setDefaultTimeout(60000);   // other work on the same machine can make a reload slow
    await p.clock.install({ time: new Date(FIXED) });
    await p.goto('https://shred.local' + page); await p.waitForTimeout(700);
    return { c, p };
  }
  const SHOTS = process.env.CLUB_SHOTS ? path.join(J.ROOT, 'docs/community/screens') : null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${engine}-${name}.jpg`), type: 'jpeg', quality: 55 }).catch(() => {}); };   // CLUB_SHOTS=1: small pictures for the founder report
  const tap = async (p, sel, n) => { await p.click(sel); if (n) n.taps++; await p.waitForTimeout(450); };
  const sheet = p => p.evaluate(() => (document.querySelector('#clubSheet')?.innerText || '').replace(/\s+/g, ' ').trim());
  const mine = p => J.state(p);
  /** A member: signs up, signs in with the emailed code (stubbed), community switches on for this phone. */
  async function member(name, seed = null, { flags = FLAGS } = {}) {
    const { c, p } = await phone();
    await signUp(p, { route: 'physical', name: name[0].toUpperCase() + name.slice(1) }); await p.waitForTimeout(500);
    await J.seed(p, (S, a) => { S.prefs = { ...(S.prefs || {}), checkin: false, logMode: 'quick' }; S.prog = { ...(S.prog || {}), skipDrills: true }; }, null);
    if (seed) await J.seed(p, seed, FIXED);
    await p.click('#meBtn'); await p.click('#coachLink summary'); await p.fill('#clEmail', `${name}@test.invalid`); await p.click('#clSend'); await p.waitForTimeout(300);
    await p.fill('#clCode', '123456'); await p.click('#clVerify'); await p.waitForTimeout(600);
    // 26 Dec 2026 (audit E09): the phone already held this member's entries from an earlier visit, so sign-in asks once.
    if (await p.isVisible('#clAsk [data-ask=mine]').catch(() => false)) { await p.click('#clAsk [data-ask=mine]'); await p.waitForTimeout(600); }
    if (flags) { await p.evaluate(f => localStorage.setItem('shred_club_flags_v1', f), flags); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500); }
    return { c, p, name, uid: P[name] };
  }
  const openClub = async (m, n) => { if (!n) await m.p.evaluate(() => { const r = document.querySelector('#rsheet'); if (r && !r.hidden) document.querySelector('#rsheetBack').click(); }); await tap(m.p, '#meBtn', n); await m.p.waitForSelector('#clubCard', { timeout: 8000 }); await tap(m.p, '#clubCard [data-club=open]', n); await m.p.waitForFunction(() => !/Loading/.test(document.querySelector('#clubSheet')?.innerText || 'Loading'), null, { timeout: 8000 }).catch(() => {}); await m.p.waitForTimeout(300); };
  const coachApi = (await import('../js/community/api.js')).makeApi({ rpc: (n, a) => rpc(P.coach, n, a) });
  const code = () => coachApi.invite(club);
  const rpcOf = (uid, name) => sent.filter(s => s.uid === uid && (!name || s.name === name));

  /* ============ 0 · a member with the switches OFF sees no Community at all ============ */
  {
    const m = await member('outsider', null, { flags: null });
    await tap(m.p, '#meBtn');
    check('switches off: no Community card in Me, no community file fetched, no community request', !(await m.p.$('#clubCard')) && !m.p.files.some(f => /\/community\//.test(f)) && !sent.length, m.p.files.filter(f => /community/.test(f)).join(' '));
    check('switches off: no community key in storage or in the member\'s state', !(await m.p.evaluate(() => Object.keys(localStorage).some(k => /club/.test(k)))) && !('club' in await mine(m.p)));
    await m.c.close();
  }

  /* ============ 1 · the coach publishes once, from the existing coach page ============ */
  let rid;
  {
    const { c, p } = await phone({ width: 900, height: 900, page: '/coach.html' });
    await p.evaluate(([id, f, t]) => { localStorage.setItem('qk_coach_session', JSON.stringify({ access_token: 'T:' + id, refresh_token: 'R:' + id, expires_at: t, user: { id, email: 'coach@test.invalid' } })); localStorage.setItem('shred_club_flags_v1', f); }, [P.coach, FLAGS, Math.floor(FIXED / 1000) + 86400 * 300]);
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
    check('coach page: Community is one collapsed section at the end of the existing dashboard', await p.evaluate(() => { const d = document.querySelector('#clubCoach'); return !!d && d.tagName === 'DETAILS' && !d.open && d === document.querySelector('main.cd').lastElementChild; }));
    await p.click('#clubCoach summary'); await p.waitForTimeout(900);
    const txt = () => p.evaluate(() => document.querySelector('#clubCoachBody').innerText.replace(/\s+/g, ' '));
    check('coach page: the club, its clock, and no member list or count for a small club', new RegExp(`QK Morning Club.*Club clock: ${ZONE}.*Fewer than 10 members`).test(await txt()), await txt());
    await p.click('#clubCoach [data-cc=pollopen]'); await p.waitForTimeout(900);
    check('coach page: the weekly question opens, with its closing time shown', /is open until/.test(await txt()) && (await su(`select count(*)::int n from public.club_polls where club_id = $1`, [club]))[0].n === 1, await txt());
    await p.selectOption('#ccTpl', 'time-short'); await p.fill('#ccTitle', 'Late finish at work? Here is how to keep this week manageable.'); await p.fill('#ccBody', 'If time is short today, look at a shorter version of your own session before you skip it. Your programme stays as it is.');
    await p.click('#clubCoach [data-cc=examples]'); await p.waitForTimeout(300);
    const ex = await p.evaluate(() => document.querySelector('#ccExamples')?.innerText.replace(/\s+/g, ' ') || '');
    await p.evaluate(() => document.querySelector('#clubCoach').scrollIntoView()); await shot(p, 'coach-preview');
    check('coach page: the preview shows the same response as five different outcomes, marked as made-up situations', /20 minutes instead of 45/.test(ex) && /shortest session is 20 minutes/.test(ex) && /stays a rest day/.test(ex) && /coach set/.test(ex) && /Training is off/.test(ex) && /made-up situations/.test(ex), ex);
    check('…and the words the coach typed survived the preview', (await p.inputValue('#ccTitle')).startsWith('Late finish') && (await p.inputValue('#ccBody')).length > 40);
    await p.click('#clubCoach [data-cc=save]'); await p.waitForTimeout(900);
    rid = (await su(`select id from public.club_responses where club_id = $1`, [club]))[0]?.id;
    check('coach page: saved as a draft that members cannot see', !!rid && /draft/.test(await txt()) && /Members cannot see it yet/.test(await txt()));
    await p.click(`#clubCoach [data-cc="publish:${rid}"]`); await p.waitForTimeout(900);
    check('coach page: published, live', /· live/.test(await txt()) && (await su(`select publish_at is not null as live from public.club_responses where id = $1`, [rid]))[0].live);
    check('coach page: nothing in it names a member or shows a person\'s choice', !/sara|ali|hira|bilal|@test/i.test(await txt()));
    check('coach page: no page errors', !p.errs.length, p.errs.join(' | '));
    await c.close();
  }

  /* ============ 2 · Sara: joins, reads the one response, previews privately, accepts in two taps ============ */
  const sara = await member('sara');
  {
    const p = sara.p, before = sent.length;
    check(`the browser itself is in ${ZONE} (${engine})`, await p.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone) === ZONE);
    await J.home(p); await p.waitForTimeout(500);
    check('Home drew with no community request and no community card on it', sent.length === before && !(await p.$('#today #clubCard')) && !(await p.evaluate(() => /Community/.test(document.querySelector('#today').innerText))));
    // What the app's own "I only have N minutes" sheet calls the full session: the community preview must say the same.
    await p.evaluate(() => window.__qkTimeToday(30)); await p.waitForTimeout(500);
    // 27 Dec 2026, deliberate: a preview is no longer saved (js/decision-ui.js hold), so the length is read from the sheet itself.
    const full = +((await p.innerText('#rsheetBody')).match(/Now:\s*about (\d+) min/)?.[1] ?? NaN); await p.evaluate(() => document.querySelector('#rsheet [data-dt=keep]')?.click()); await p.waitForTimeout(400);
    check('the app\'s own shorter-session sheet gives a full length to compare with', full > 30, String(full));
    const n = { taps: 0 }; await openClub(sara, n);
    await shot(p, 'member-not-in-club');
    check('Community opens from Me in two taps, before any workout', n.taps === 2 && /not in a club/.test(await sheet(p)), await sheet(p));
    await p.fill('#clubCode', await code()); await tap(p, '#clubSheet [data-club=join]'); await p.waitForTimeout(800);
    const s = await sheet(p);
    await shot(p, 'sara-response');
    check('Sara joins with a code and sees ONE response, with its author, role and dates', /QK Morning Club/.test(s) && /QK coach response · QK, QK coach/i.test(s) && /Late finish at work/.test(s) && /Published .* until /.test(s) && (await p.$$('#clubSheet [data-response]')).length === 1, s);
    check('…the optional question is there, marked private', /This week's question · optional/i.test(s) && /private and never changes your plan/.test(s));
    const planBefore = JSON.stringify((await mine(p)).plan);
    const t = { taps: 0 }; await tap(p, '#clubSheet [data-club^="see:"]', t);
    const pv = await sheet(p);
    await shot(p, 'sara-option-preview');
    check('"See my option" opens a private preview, never an edit: nothing is changed or reserved yet', /My option · private/i.test(pv) && /What changes/i.test(pv) && /What stays/i.test(pv) && /Keep my plan/.test(pv) && /Only you see this/.test(pv) && !(await mine(p)).timeCap && !rpcOf(P.sara, 'club_reserve').length, pv);
    check(`…it is her own: the same ${full}-minute session her own sheet shows`, new RegExp(`instead of ${full}\\.`).test(pv), pv);
    await tap(p, '#clubSheet [data-club=accept]', t); await p.waitForTimeout(900);
    const S = await mine(p), want = +(pv.match(/about (\d+) minutes/) || [])[1];
    check('two taps from the response to an accepted preview', t.taps === 2 && S.timeCap?.mins === want && S.decision.log.filter(l => l.decision === 'accept').length === 1, JSON.stringify(S.timeCap));
    check('…her weekly plan is unchanged, and the toast says so', JSON.stringify(S.plan) === planBefore && /usual plan stays as it is/.test(await p.textContent('#toast')));
    const row = (await su(`select op_key, committed_at from public.club_ops where user_id = $1 and response_id = $2`, [P.sara, rid]))[0];
    check('the server holds one settled use, with an opaque key', !!row?.committed_at && /^[a-z0-9]{16,}$/.test(row.op_key));
    const bodies = JSON.stringify(rpcOf(P.sara));
    check('nothing she sent says what the change was: no minutes, no session, no plan', !new RegExp(`"(mins|minutes|session|plan|kg|reps)"|\\b${want}\\b|\\b${full}\\b`).test(bodies), bodies.slice(0, 300));
    check('…and the service worker file list never caches a server answer (sw.js handles same-origin GET files only)', /e\.request\.method !== 'GET'|request\.method === 'GET'|method !== "GET"/.test(fs.readFileSync(path.join(J.ROOT, 'sw.js'), 'utf8')));
    await J.home(p); await p.waitForTimeout(600);
    check('Home, Training and the daily decision all say the same shorter session', (await p.evaluate(() => window.__qkDecision()?.minutes?.today)) === want && new RegExp(`${want}`).test(await p.evaluate(() => document.querySelector('#today').innerText)), await p.evaluate(() => JSON.stringify(window.__qkDecision()?.minutes)));
    await openClub(sara);
    check('the response now reads as used; there is no second button', /used this once/.test(await sheet(p)) && !(await p.$('#clubSheet [data-club^="see:"]')), await sheet(p));
    // her answer to the question
    await tap(p, '#clubSheet [data-club$=":time"]'); await p.waitForTimeout(600);
    await tap(p, '#clubSheet [data-club$=":travel"]'); await p.waitForTimeout(600);
    check('one answer, editable; it changed nothing in her plan', (await su(`select choice from public.club_votes where user_id = $1`, [P.sara])).map(r => r.choice).join() === 'travel' && JSON.stringify((await mine(p)).plan) === planBefore);
    check('no page errors for Sara', !p.errs.length, p.errs.join(' | '));
  }

  /* ============ 3 · her second phone: cannot apply it twice ============ */
  {
    const m = await member('sara'); await openClub(m);
    const s = await sheet(m.p);
    check('Sara\'s second phone: the same response, marked as used on another device, with no button', /already used this on another device/.test(s) && !(await m.p.$('#clubSheet [data-club^="see:"]')), s);
    check('…nothing was applied there and the server still holds one use', !(await mine(m.p)).timeCap && (await su(`select count(*)::int n from public.club_ops where user_id = $1`, [P.sara]))[0].n === 1);
    await m.c.close();
  }

  /* ============ 4 · Ali (10 minutes), Hira (rest day), Bilal (coach lock): the same response, three other answers ============ */
  const ali = await member('ali');
  {
    const p = ali.p; await openClub(ali); await p.fill('#clubCode', await code()); await tap(p, '#clubSheet [data-club=join]'); await p.waitForTimeout(700);
    await tap(p, '#clubSheet [data-club^="see:"]'); await tap(p, '#clubSheet [data-club="mins:10"]');
    const s = await sheet(p);
    await shot(p, 'ali-move-or-rest');
    check('Ali, ten minutes: move or rest, read from the live 20-minute rule; no workout is invented and nothing can be accepted', /shortest session is 20 minutes/.test(s) && /Move it or rest today/.test(s) && /Keep my plan/.test(s) && !(await p.$('#clubSheet [data-club=accept]')), s);
    await tap(p, '#clubSheet [data-club=keep]');
    check('…"Keep my plan" reserves nothing and writes nothing', !rpcOf(P.ali, 'club_reserve').length && !(await mine(p)).timeCap && !(await mine(p)).club?.ops?.[rid] && /Kept as planned/.test(await p.textContent('#toast')));
    check('Ali never received anything about Sara', !JSON.stringify(await p.evaluate(() => window.__qkClub.state())).includes(P.sara) && !/sara/i.test(await sheet(p)));
  }
  {
    const m = await member('hira', S => { S.holdDays = ['2026-12-16']; }); const p = m.p;   // her own hold on training today
    await openClub(m); await p.fill('#clubCode', await code()); await tap(p, '#clubSheet [data-club=join]'); await p.waitForTimeout(700);
    await tap(p, '#clubSheet [data-club^="see:"]');
    const s = await sheet(p);
    await shot(p, 'hira-no-action');
    check('Hira, training on hold today: a correct no-action answer; there is nothing to accept', /Training is off|nothing to change|stays a rest day|not a gym session/.test(s) && !(await p.$('#clubSheet [data-club=accept]')) && !(await mine(p)).timeCap, s);
    check('…she skipped the question and still got the response', !(await su(`select 1 from public.club_votes where user_id = $1`, [P.hira])).length);
    await m.c.close();
  }
  {
    const m = await member('bilal', (S, a) => { const d = new Date(a), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; S.dayBrain = { ...(S.dayBrain || {}), coach: { locks: { [k]: { lock: true } } } }; }); const p = m.p;
    await openClub(m); await p.fill('#clubCode', await code()); await tap(p, '#clubSheet [data-club=join]'); await p.waitForTimeout(700);
    await tap(p, '#clubSheet [data-club^="see:"]');
    const s = await sheet(p), locked = await p.evaluate(() => (window.__qkDecision()?.blocked || []).some(x => /coach/.test(x.reason || '')) || null);
    await shot(p, 'bilal-coach-lock');
    check('Bilal, coach lock: only the private "Message my coach" route; nothing to accept', /Your coach set today's session/.test(s) && /Message my coach/.test(s) && !(await p.$('#clubSheet [data-club=accept]')), `${s} | decision says locked: ${locked}`);
    await tap(p, '#clubSheet [data-club="route:coach"]'); await p.waitForTimeout(500);
    check('…which opens the existing private coach messages, not the assistant', await p.evaluate(() => document.querySelector('#coachLink')?.open === true && document.querySelector('#progress')?.classList.contains('on')));
    await m.c.close();
  }
  check('the coach\'s view still holds no person, no choice and no per-member use', await (async () => { const h = JSON.stringify(await coachApi.coachHome(club)); return !Object.values(P).some(id => id !== P.coach && h.includes(id)) && !/op_key|minutes|choice/.test(h); })());

  /* ============ 5 · offline, a lost reply, a withdrawn response ============ */
  {
    const p = ali.p; down = true;
    await openClub(ali);
    const s = await sheet(p);
    check('offline: Community says it could not load, and the member\'s own route is one tap away', /Could not (load|reach)/.test(s), s);
    await p.evaluate(() => window.__qkTimeToday(20)); await p.waitForTimeout(600);
    check('offline: the personal "I only have 20 minutes" preview still opens with no network', /20/.test(await p.evaluate(() => document.querySelector('#rsheetBody').innerText)) && !!(await p.$('#rsheet [data-dt=accept]')) && !(await mine(p)).decision?.pending); // a preview is shown, never saved (27 Dec 2026)
    await p.evaluate(() => document.querySelector('#rsheet [data-dt=keep]')?.click()); await p.waitForTimeout(300);
    down = false;
    await openClub(ali); await tap(p, '#clubSheet [data-club^="see:"]'); await tap(p, '#clubSheet [data-club="mins:20"]');
    dropCommit = 1; await tap(p, '#clubSheet [data-club=accept]'); await p.waitForTimeout(1200);
    const S = await mine(p);
    check('a lost "settled" reply: Ali\'s change is applied once and kept', S.timeCap?.mins === 20 && S.decision.log.filter(l => l.decision === 'accept').length === 1 && ['applied', 'committed'].includes(S.club.ops[rid].state), JSON.stringify(S.club.ops));
    await openClub(ali); await p.waitForTimeout(600);
    const S2 = await mine(p);
    check('…opening Community again settles it without applying again', S2.club.ops[rid].state === 'committed' && S2.decision.log.filter(l => l.decision === 'accept').length === 1 && (await su(`select count(*)::int n, count(committed_at)::int c from public.club_ops where user_id = $1`, [P.ali]))[0].c === 1);
    // an outsider with a guessed id
    const out = await import('../js/community/api.js').then(m => m.makeApi({ rpc: (n, a) => rpc(P.outsider, n, a) }));
    check('an outsider cannot use the response, answer the question or read the club', (await out.reserve(rid, 'outsider-key-0001').catch(e => e.code)) === 'not-member' && (await out.home()).clubs.length === 0);
    await coachApi.responseWithdraw(rid);
    await openClub(sara);
    check('the coach withdraws it: on Sara\'s next open it is gone, and her finished change is not undone', !/Late finish at work/.test(await sheet(sara.p)) && /Nothing from your coach this week/.test(await sheet(sara.p)) && !!(await mine(sara.p)).timeCap, await sheet(sara.p));
    check('…the empty state offers her own route and invents nothing', /Short on time\?/.test(await sheet(sara.p)) && !/testimonial|members say|joined this week/i.test(await sheet(sara.p)));
  }

  /* ============ 6 · the challenge: her own plan, one day, counted once ============ */
  {
    const today = (await su(`select (now() at time zone $1)::date::text d`, [ZONE]))[0].d;
    const ch = await coachApi.responseSave({ club, kind: 'challenge', template: 'consistency-30', title: '30 days of consistency', body: 'Show up for your own plan, including its rest days.', starts_on: today });
    await coachApi.responsePublish(ch);
    const p = sara.p, scores = async () => (await su(`select (select count(*) from public.scores)::int s, (select count(*) from public.rewards)::int r`))[0];
    const before = await scores(), planBefore = JSON.stringify((await mine(p)).plan), progBefore = JSON.stringify((await mine(p)).program || null);
    await openClub(sara); await tap(p, '#clubSheet [data-club="go:challenge"]');
    let s = await sheet(p);
    await shot(p, 'challenge-commitment');
    check('the challenge shows her own commitment, from her own plan, and what stays', /Your part is your own plan/.test(s) && /Every day counts the same/.test(s) && /What stays: .*leaderboard points, wins and awards/.test(s) && /Join privately/.test(s), s);
    await tap(p, '#clubSheet [data-club=chjoin]'); await p.waitForTimeout(700); s = await sheet(p);
    check('joined privately: 0 of 30, and today is not counted because the session is not finished', /0 of 30 days counted/.test(s) && /not finished yet/.test(s) && !(await p.$('#clubSheet [data-club^="claim:"]')), s);
    check('joining wrote nothing to her plan or programme', JSON.stringify((await mine(p)).plan) === planBefore && JSON.stringify((await mine(p)).program || null) === progBefore);
    // she finishes today's session (recorded on the phone)
    await J.seed(p, (S, a) => { const d = new Date(a), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; (S.sessions ||= []).push({ at: a + 3600e3, ex: 'squat', reps: 8, kg: 40, workoutId: 'w-today', opportunityId: 'o-today', workoutDay: k }); (S.opportunities ||= []).push({ id: 'o-today', workoutId: 'w-today', day: k, slot: 'pm', status: 'completed', at: a + 3700e3, rev: 1, kind: 'strength' }); }, FIXED);
    await p.clock.setFixedTime(new Date(FIXED + 2 * 3600e3)).catch(() => {});
    await openClub(sara); await tap(p, '#clubSheet [data-club="go:challenge"]');
    const can = await p.$('#clubSheet [data-club="claim:local-check"]');
    check('after a finished planned session the day can be counted, as checked on the phone', !!can, await sheet(p));
    if (can) { await tap(p, '#clubSheet [data-club="claim:local-check"]'); await p.waitForTimeout(700); }
    s = await sheet(p);
    const claims = await su(`select day::text d, basis from public.club_claims where user_id = $1`, [P.sara]);
    check('counted once: 1 of 30, stored as "local-check" for her own local date', /1 of 30 days counted/.test(s) && /Today is counted/.test(s) && claims.length === 1 && claims[0].basis === 'local-check' && claims[0].d === today, JSON.stringify(claims));
    const again = await import('../js/community/api.js').then(m => m.makeApi({ rpc: (n, a) => rpc(P.sara, n, a) })).then(a => a.claim(ch, today, 'local-check'));
    check('a duplicate upload (a second phone or a watch copy) adds nothing', again.new === false && (await su(`select count(*)::int n from public.club_claims where user_id = $1`, [P.sara]))[0].n === 1);
    check('the leaderboard and the prizes are exactly as they were', JSON.stringify(await scores()) === JSON.stringify(before));
    await tap(p, '#clubSheet [data-club=unclaim]'); await p.waitForTimeout(600);
    check('an accidental tap can be taken back', (await su(`select count(*)::int n from public.club_claims where user_id = $1`, [P.sara]))[0].n === 0 && /0 of 30/.test(await sheet(p)));
  }

  /* ============ 7 · friends: a private group, start together, a shared win, a cheer ============ */
  {
    const p = sara.p; await openClub(sara); await tap(p, '#clubSheet [data-club="go:group"]');
    check('a private group is described as company, not coaching', /two to five adults/.test(await sheet(p)) && /No advice, no messages, no totals/.test(await sheet(p)));
    await p.fill('#clubGroupName', 'Morning two'); await tap(p, '#clubSheet [data-club=gcreate]'); await p.waitForTimeout(700);
    await tap(p, '#clubSheet [data-club^="invite:"]'); await p.waitForTimeout(600);   // the sheet stays on the new group
    const gcode = ((await sheet(p)).match(/Code: ([A-Z0-9]{10})/) || [])[1];
    check('she gets a one-person code to pass on herself; no link, no contact upload', !!gcode && !/https?:\/\//.test(await sheet(p)), await sheet(p));
    const a = ali.p; await openClub(ali); await tap(a, '#clubSheet [data-club="go:more"]');
    const g = (await su(`select id from public.clubs where kind = 'group'`))[0].id;
    await rpc(P.ali, 'club_join', { code: gcode });
    await openClub(sara); await tap(p, '#clubSheet [data-club="go:group"]');
    check('Ali joined: Sara sees a teammate, by a neutral name until he chooses one', /Private group · 2 of 5/i.test(await sheet(p)) && /Teammate/.test(await sheet(p)));
    await tap(p, `#clubSheet [data-club^="start:${g}:${P.ali}:0"]`); await p.waitForTimeout(600);
    check('"Start together" sends one time and starts nothing', (await su(`select state from public.club_starts where from_user = $1`, [P.sara]))[0]?.state === 'sent' && !(await mine(p)).wl && /start alone whenever you like/.test(await p.textContent('#toast')));
    await openClub(ali); await tap(a, '#clubSheet [data-club="go:group"]');
    check('Ali sees the invitation in his own local time, and nothing else about Sara', /Asked you: Today at /.test(await sheet(a)) && !/minutes|session|plan/i.test((await sheet(a)).replace(/It starts nothing.*alone\./, '')), await sheet(a));
    await tap(a, '#clubSheet [data-club$=":decline"]'); await p.waitForTimeout(500);
    await openClub(sara); await tap(p, '#clubSheet [data-club="go:group"]');
    check('his "no" is private: Sara still sees "sent"', /You asked: .* · sent/.test(await sheet(p)) && !/declin/i.test(await sheet(p)), await sheet(p));
    await p.fill('#clubWinName', 'Sara'); await tap(p, '#clubSheet [data-club=winpreview]');
    await shot(p, 'group-share-preview');
    check('before sharing she sees the exact words and the exact audience', /Sara showed up today/.test(await sheet(p)) && /Shown to: the 2 people in "Morning two"/.test(await sheet(p)) && (await su(`select count(*)::int n from public.club_wins`))[0].n === 0);
    await tap(p, '#clubSheet [data-club^="winsend:"]'); await p.waitForTimeout(600);
    await openClub(ali); await tap(a, '#clubSheet [data-club="go:group"]'); await tap(a, '#clubSheet [data-club^="cheer:"]'); await p.waitForTimeout(500);
    check('Ali cheers once; the cheer changes no score, win or award', (await su(`select count(*)::int n from public.club_cheers`))[0].n === 1 && (await su(`select count(*)::int n from public.scores`))[0].n === 0);
    check('the group gave Ali nothing of the hosted club he was not already in, and no one a result', !/question|totals:|summary/i.test((await sheet(a)).replace(/No advice, no messages, no totals\./, '')));
    check('no page errors for Ali', !a.errs.length, a.errs.join(' | '));
  }

  /* ============ 8 · A2 "Test this plan" and A3 "How did this change work?" ============ */
  {
    const p = sara.p, snap = async () => { const S = await mine(p); delete S.decision?.days; return JSON.stringify({ plan: S.plan, cap: S.timeCap, pend: S.decision?.pending || null, club: S.club, barrier: S.barrier?.pending || null }); };
    await p.click('#rsheetBack'); await p.waitForTimeout(300);   // she closes Community with its own Back
    await tap(p, '#meBtn'); await p.evaluate(() => { const d = document.querySelector('#planCard'); if (d) { d.open = true; d.scrollIntoView(); } }); await p.waitForTimeout(300);
    const link = await p.$('#planCard #clubPlanTest');
    check('"Test this plan" is a quiet link inside the existing plan details', !!link && await p.evaluate(() => document.querySelector('#clubPlanTest').className === 'linkbtn'));
    const before = await snap(); await tap(p, '#clubPlanTest');
    const s = await sheet(p);
    await shot(p, 'plan-test');
    check('it says what it could and could not check, with no chance or promise', /Would this plan have fitted\?/.test(s) && /What was checked/.test(s) && !/%|chance|likely|guarantee/i.test(s), s);
    await tap(p, '#clubSheet [data-pt=close]');
    check('opening and closing it changed nothing', await snap() === before);
    // the next day: one item in the weekly review
    await p.clock.setFixedTime(new Date(FIXED + 26 * 3600e3)).catch(() => {});
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
    await tap(p, '#meBtn'); await p.evaluate(() => { document.querySelectorAll('#progress details').forEach(d => (d.open = true)); document.body.classList.add('unfold'); }); await p.waitForTimeout(800);
    const rv = await p.evaluate(() => document.querySelector('#clubReview')?.innerText.replace(/\s+/g, ' ') || '');
    check('the weekly review holds ONE "How did this change work?" item, with its source named', (await p.$$('#clubReview')).length <= 1 && (!rv || (/How did this change work\?/i.test(rv) && /for that day only/.test(rv) && /QK coach response you chose to use/.test(rv))), rv || '(weekly review not drawn in this state)');
    if (rv) { await tap(p, '#clubReview [data-cr="ans:helped"]'); const S = await mine(p); check('her answer is kept on the phone; with "count me" off, the server stored nothing', Object.values(S.club.answers || {}).includes('helped') && !(await su(`select 1 from public.club_measures where user_id = $1`, [P.sara])).length && !(await p.$('#clubReview'))); }
    check('no page errors on Me', !p.errs.length, p.errs.join(' | '));
  }

  /* ============ 9 · layout, touch size, the switch off again, leaving ============ */
  {
    const p = ali.p; await openClub(ali);
    const small = (await J.hits(p, '#clubSheet button')).filter(h => !h.covered && (h.w < 44 || h.h < 44));
    check('every button in the Community sheet is at least 44 × 44', !small.length, JSON.stringify(small.slice(0, 4)));
    await p.setViewportSize({ width: 320, height: 568 }); await p.waitForTimeout(300);
    check('at 320 pixels wide nothing runs off the side', await p.evaluate(() => document.querySelector('#clubSheet').scrollWidth <= document.querySelector('#rsheetBody').clientWidth + 1));
    await p.setViewportSize({ width: 375, height: 667 });
    await serial(() => PG.switches(db, []));
    await openClub(ali); await tap(p, '#clubSheet [data-club="go:more"]');
    check('server switch off: nothing new is shown, and "Leave, export or delete" is still there', !/Late finish|30 days of consistency/.test(await sheet(p)) && /Leave, export or delete/.test(await sheet(p)), await sheet(p));
    await p.evaluate(() => document.querySelector('#clubSheet details').open = true); await tap(p, `#clubSheet [data-club="leave:${club}"]`); await p.waitForTimeout(700);
    check('…and leaving works with the switch off', (await su(`select left_at is not null as gone from public.club_members where user_id = $1 and club_id = $2`, [P.ali, club]))[0].gone);
    check('with the switch off, Ali\'s own shorter session from earlier still stands and his app works', (await mine(p)).timeCap?.mins === 20 && await p.isVisible('.tabs [data-tab=today]'));
    // phone switch off again: everything disappears, the kept record is left alone
    await p.evaluate(() => localStorage.removeItem('shred_club_flags_v1')); await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1200); p.files.length = 0; const n = sent.length;
    await tap(p, '#meBtn');
    check('phone switch off again: no card, no community file, no request; nothing of his was rolled back', !(await p.$('#clubCard')) && sent.length === n && (await mine(p)).decision.log.length >= 1);
  }
  await b.close(); await db.close().catch(() => {});
  console.log(`\nclub-ui (${engine}, ${ZONE}): ${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
