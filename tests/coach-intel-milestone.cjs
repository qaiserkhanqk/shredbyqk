// 23 Dec 2026, deliberate change on QK's answer (one assistant name): "Talk to QK" and "Ask QK" now read "Talk to Muhammad"
// and "Ask Muhammad". The expected words in this file changed with them; nothing else was relaxed.
// First milestone demo (QK coaching-intelligence brief, 17 Dec 2026, "First milestone and owner evidence").
// A seeded FICTIONAL user ("Layla Test") in the real app replays: a changed preference (client-visible correction), a
// forgotten memory (gone from the screen and from storage), a declined suggestion ("That's wrong", not suggested again),
// the four Talk to Muhammad modes with safety first, a support promise that stays open, and two membership views (none, and a
// test fixture) with the same support language and separate check-in settings. Screenshots: docs/coach-intel/milestone/.
// Run: NODE_PATH=<playwright> AXE_PATH=… node tests/coach-intel-milestone.cjs
const { launch, finishSignUp } = require('./browser.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'docs/coach-intel/milestone');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const FIXTURE = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/membership/monthly.json'), 'utf8'));
let fails = 0, count = 0;
const check = (name, ok, detail = '') => { count++; if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
fs.mkdirSync(OUT, { recursive: true });

async function client(b, label, membership) {
  const errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
  await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
  const p = await c.newPage(); p.on('pageerror', e => errs.push(`${label}: ${e.message}`)); p.on('dialog', d => d.accept());
  await p.goto('https://shred.local/'); await p.waitForTimeout(500); await finishSignUp(p); await p.waitForTimeout(600);
  // Seed the fictional client: name, an app-noticed hypothesis (to decline) and, for one client only, a membership.
  await p.evaluate(({ membership }) => {
    const S = JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'), now = Date.now();
    S.profile = { ...(S.profile || {}), name: 'Layla Test' };
    S.remember = { v: 1, seq: 1, consent: true, derived: {}, scheduled: [], records: [{ id: 'mh-seed', type: 'hypothesis', key: 'thursday-late', wording: 'Thursday sessions may be harder to fit. Saturday might suit you better.', use: 'To suggest a better day', scope: 'remember', sensitivity: 'everyday', source: 'app', createdAt: now - 864e5, confirmedAt: now - 864e5, expiresAt: null, oneOff: false, provenance: { via: 'seed', how: 'app-noticed, client confirmed', version: 'remember-1' }, account: S.ownerUid || 'local', status: 'active', edits: [], evidence: ['3 of 4 Thursdays moved'], counter: [], confidence: 'tentative' }] };
    if (membership) S.membership = { ...membership, fetchedAt: now };
    localStorage.setItem('shred_qk_v1', JSON.stringify(S));
  }, { membership });
  await p.reload(); await p.waitForTimeout(900); await finishSignUp(p); await p.waitForTimeout(400);
  return { p, c, errs };
}
const text = (p, sel) => p.evaluate(s => document.querySelector(s)?.textContent.replace(/\s+/g, ' ').trim() || '', sel);
const shot = (p, name, sel) => sel ? p.locator(sel).screenshot({ path: path.join(OUT, name) }) : p.screenshot({ path: path.join(OUT, name) });
const store = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));

(async () => {
  const b = await launch(), all = [];
  try {
    const A = await client(b, 'no-membership', null); all.push(A); const p = A.p;
    // Talk to Muhammad is on every core screen.
    for (const tab of ['today', 'train', 'food', 'health']) {
      await p.evaluate(t => document.querySelector(`.tabs [data-tab="${t}"]`)?.click(), tab); await p.waitForTimeout(250);
      check(`"Talk to Muhammad" is visible on ${tab}`, await p.isVisible('#talkBtn'));
    }
    await p.click('#talkBtn'); await p.waitForTimeout(400);
    check('Talk to Muhammad opens with the four modes and Help now first', /Just listen.*Help me decide.*Change my plan.*Talk to a person/.test(await text(p, '#talkModes')) && /Help now/.test(await text(p, '#talkSafety')));
    // Just listen.
    // 2 Jan 2027: "I just want to say it" is now heard as possibly heavier (js/muhammad-safety.js) and gets the gentler reply, checked in tests/talk-paired.test.mjs.
    await p.fill('#talkText', 'This week has been a lot.'); await p.click('#talkSend'); await p.waitForTimeout(300);
    const L = await text(p, '#talkReply');
    check('Just listen: acknowledged, labelled automated, no suggestions or questions', /Thank you for telling me/.test(L) && /Written by the app, not by a person/.test(L) && !(await p.$('#talkOffers')) && !(await p.$('#talkQs')), L);
    await shot(p, '01-just-listen.png');
    // Overwhelmed → listening and a person.
    await p.fill('#talkText', "I'm overwhelmed"); await p.click('#talkSend'); await p.waitForTimeout(300);
    const O = await text(p, '#talkReply');
    check('"I\'m overwhelmed": listening and a person, no plan talk or sale', /a lot to carry/.test(O) && /Just listen for now/.test(O) && /Ask a person/.test(O) && !/membership|price|AED|upgrade/i.test(O), O);
    await shot(p, '02-overwhelmed.png');
    // Knee → safety, from "Help me decide".
    await p.click('[data-tmode="decide"]'); await p.waitForTimeout(200);
    await p.fill('#talkText', 'My knee hurts'); await p.click('#talkSend'); await p.waitForTimeout(300);
    const K = await text(p, '#talkReply');
    check('"My knee hurts": the pain route wins over Help me decide', /not train through pain/.test(K) && /Go easy on it today/.test(K) && /Open Rehab/.test(K) && !(await p.$('#talkQs')), K);
    await p.click('[data-toffer="guard"]'); await p.waitForTimeout(300);
    check('"Go easy on it today" marks the knee sore (the existing guard)', ((await store(p)).profile?.pain || []).includes('knee'));
    await shot(p, '03-knee-safety.png');
    // Talk to a person → the existing support request, an open promise with an honest status.
    await p.click('[data-tmode="person"]'); await p.waitForTimeout(200);
    const hours = await text(p, '#talkHours');
    check('no made-up staffing hours', /replies come when the team is available/.test(hours), hours);
    const talkPersonA = await text(p, '#talkModes'); // before asking, to compare with client B
    await p.click('#talkSend'); await p.waitForTimeout(500);
    const P = await text(p, '#talkRoot');
    check('support asked: "not seen by a person yet", shown as a promise that stays open', /You asked for support/.test(P) && /Not seen by a person yet/.test(P) && /What we promised you/.test(P) && !/has seen it/.test(P), P.slice(0, 400));
    await shot(p, '04-talk-to-a-person.png');

    // What QK remembers: add a preference, then change it (client-visible correction).
    await p.click('#meBtn'); await p.waitForTimeout(400);
    await p.evaluate(() => { document.getElementById('rememberCard').open = true; document.getElementById('rememberCard').scrollIntoView(); }); await p.waitForTimeout(200);
    await p.evaluate(() => { document.getElementById('memAdd').open = true; });
    await p.selectOption('#memType', 'preference'); await p.fill('#memText', 'Remind me to train in the mornings'); await p.click('[data-memadd="remember"]'); await p.waitForTimeout(300);
    check('a preference is kept in the client\'s words, "Remember for me"', /Remind me to train in the mornings/.test(await text(p, '#memList')) && (await store(p)).remember.records.some(r => r.wording === 'Remind me to train in the mornings' && r.scope === 'remember'));
    await shot(p, '05-preference-before.png', '#rememberCard');
    const prefId = (await store(p)).remember.records.find(r => r.type === 'preference').id;
    await p.click(`[data-memedit="${prefId}"]`); await p.waitForTimeout(200);
    await p.fill('#memEditText', 'Remind me to train in the evenings'); await p.click(`[data-memsave="${prefId}"]`); await p.waitForTimeout(300);
    const C = await text(p, `[data-rec="${prefId}"]`);
    check('changed preference: the new words, and a visible note of what it used to say', /in the evenings/.test(C) && /You changed this on .* It used to say “Remind me to train in the mornings”/.test(C), C);
    await shot(p, '06-preference-corrected.png', `[data-rec="${prefId}"]`);
    // A memory shared with the coach, then forgotten.
    await p.evaluate(() => { document.getElementById('memAdd').open = true; });
    await p.selectOption('#memType', 'barrier'); await p.fill('#memText', 'Thursdays run late at work'); await p.click('[data-memadd="share"]'); await p.waitForTimeout(300);
    const barId = (await store(p)).remember.records.find(r => r.wording === 'Thursdays run late at work').id;
    check('shared memory shows "Share with my coach"', (await p.getAttribute(`[data-rec="${barId}"]`, 'data-scope')) === 'share');
    await shot(p, '07-memory-before-forget.png', '#rememberCard');
    await p.click(`[data-rec="${barId}"] [data-memforget]`); await p.waitForTimeout(300);
    const after = await store(p);
    check('forgotten: gone from the screen and from the phone, with its derived data', !/Thursdays run late/.test(await text(p, '#memList')) && !JSON.stringify(after).includes('Thursdays run late') && !after.remember.derived.summary);
    await shot(p, '08-memory-forgotten.png', '#rememberCard');
    // A declined suggestion: the app-noticed idea is called wrong and never suggested again.
    check('the seeded app-noticed suggestion is shown as tentative, with "That\'s wrong"', /QK noticed this/.test(await text(p, '[data-rec="mh-seed"]')) && !!(await p.$('[data-memwrong="mh-seed"]')));
    await p.click('[data-memwrong="mh-seed"]'); await p.waitForTimeout(300);
    const d = await store(p);
    check('declined: removed, only its key kept so it is not suggested again', !(await p.$('[data-rec="mh-seed"]')) && d.remember.rejected.includes('thursday-late') && !JSON.stringify(d).includes('Saturday might suit'));
    await shot(p, '09-suggestion-declined.png', '#rememberCard');
    // Membership from anywhere: Me, Settings, Membership.
    await p.evaluate(() => document.querySelector('.tabs [data-tab="food"]').click()); await p.waitForTimeout(250);
    await p.click('#meBtn'); await p.waitForTimeout(350); await p.click('#toSettings'); await p.click('#memberCard > summary'); await p.waitForTimeout(400);
    /* 27 Dec 2026, deliberate (QK: "way too crowded"): the link at the top of Me went; Membership is a row in Settings */ check('Membership is reached from Me → Settings → Membership', await p.evaluate(() => document.getElementById('memberCard').open && !!document.getElementById('memberView')));
    const MA = await text(p, '#memberView');
    check('no billing integration: the honest line', MA === "Membership details aren't available in the app yet. Ask QK.", MA);
    await p.click('[data-checkin="monthly"]'); await p.waitForTimeout(250);
    await shot(p, '10-membership-none.png', '#memberCard');
    const chkA = await text(p, '#memberCheckin'), chgA = await text(p, '#memberChange');
    const sA = await store(p);

    // Client B: identical except a membership (test fixture).
    const B = await client(b, 'fixture-membership', FIXTURE); all.push(B); const q = B.p;
    await q.click('#talkBtn'); await q.waitForTimeout(300); await q.click('[data-tmode="person"]'); await q.waitForTimeout(200);
    const talkPersonB = (await text(q, '#talkModes'));
    await q.click('#meBtn'); await q.waitForTimeout(350); await q.click('#toSettings'); await q.click('#memberCard > summary'); await q.waitForTimeout(400);
    const MB = await text(q, '#memberView');
    check('fixture membership: name, exact price and currency from the entitlement source', /Monthly coaching \(test fixture\)/.test(MB) && /AED 600\.00 a month/.test(MB) && /1 of 4 used/.test(MB), MB);
    await q.click('[data-checkin="weekly"]'); await q.waitForTimeout(250);
    await shot(q, '11-membership-fixture.png', '#memberCard');
    const chkB = await text(q, '#memberCheckin'), chgB = await text(q, '#memberChange'), sB = await store(q);
    check('equal support language: Talk to a person reads the same with or without a membership', talkPersonB === talkPersonA, `\nA: ${talkPersonA}\nB: ${talkPersonB}`);
    check('equal support language: "Change my membership" is the same words for both', chgA === chgB, `${chgA} | ${chgB}`);
    check('check-in settings are separate per client and never touch membership', sA.contactPrefs?.checkIn === 'monthly' && sB.contactPrefs?.checkIn === 'weekly' && !sA.membership && sB.membership.price.amount === FIXTURE.price.amount && chkA.replace(/./g, '') === chkB.replace(/./g, ''));
    check('membership appears nowhere on Home or in Talk', !/AED|test fixture/i.test(await q.evaluate(() => (document.getElementById('today').textContent + document.getElementById('talkRoot').textContent))));
    // Goal reached: membership unchanged.
    await q.evaluate(() => { document.getElementById('rememberCard').open = true; document.getElementById('memAdd').open = true; });
    await q.selectOption('#memType', 'goal'); await q.fill('#memText', 'Hold a 60 second plank'); await q.click('[data-memadd="remember"]'); await q.waitForTimeout(300);
    const gid = (await store(q)).remember.records.find(r => r.type === 'goal').id;
    await q.click(`[data-memgoal="${gid}"]`); await q.waitForTimeout(300);
    check('goal reached: "What would feel useful now?" with the four choices', /You've reached the goal you set\. What would feel useful now\?/.test(await text(q, '#goalReached')) && /Keep my routine.*Try something new.*Check in less often.*Finish with a plan I can keep/.test(await text(q, '#goalReached')));
    await shot(q, '12-goal-reached.png', '#goalReached');
    await q.click('[data-goalnext="keep"]'); await q.waitForTimeout(300);
    check('goal reached → Keep my routine: membership exactly as before', JSON.stringify((await store(q)).membership) === JSON.stringify(sB.membership));
    for (const x of all) check(`${x === A ? 'client A' : 'client B'}: no page errors`, !x.errs.length, x.errs.join(' | '));
    if (process.env.AXE_PATH) {
      await p.addScriptTag({ path: process.env.AXE_PATH });
      await p.click('#talkBtn'); await p.waitForTimeout(300);
      const v = await p.evaluate(async () => (await axe.run(document.querySelector('#talk'), { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map(x => `${x.id}(${x.nodes.length})`));
      check('Talk to Muhammad screen: no WCAG A/AA violations (axe)', !v.length, v.join(' '));
      await p.click('#meBtn'); await p.waitForTimeout(300); await p.evaluate(() => { document.getElementById('memberCard').open = true; document.getElementById('rememberCard').open = true; });
      const w = await p.evaluate(async () => (await axe.run({ include: [['#memberCard'], ['#rememberCard']] }, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map(x => `${x.id}(${x.nodes.length})`));
      check('Membership and What QK remembers: no WCAG A/AA violations (axe)', !w.length, w.join(' '));
    }
  } catch (e) { check('run completed', false, e.stack); }
  await b.close();
  console.log(fails ? `${fails} of ${count} FAILED` : `coach-intel-milestone: all ${count} pass`); if (fails) process.exit(1);
})();
