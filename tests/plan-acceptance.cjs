// Plan acceptance at the end of sign-up, and quick start (owner's brief §1C and quick_start, 17 Dec 2026), driven with
// real taps and checked against what was saved. Run: node tests/plan-acceptance.cjs
// Reproduced before the fix: "Skip the email" finished sign-up with no plan; a refused commit (another owner, an
// incomplete route) still opened Home; Decide later had no way back from Home; a failed save was reported as done;
// a quick-start "5 minutes" calm ran the saved default; Easy movement only opened Training; a stopped timer counted.
const { launch } = require('./browser.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const NOW = new Date('2026-12-16T14:00:00+04:00'); // a Wednesday afternoon: no morning question on Home
(async () => {
  const b = await launch(), errs = [], sent = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  // seed: localStorage written before the app starts (a returning member, a workout in progress, a waiting draft).
  async function fresh(seed = null) {
    const c = await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    c.on('request', r => sent.push(r.url() + ' ' + (r.postData() || '')));
    if (seed) await c.addInitScript(s => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } }, seed);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.clock.install({ time: NOW });
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); return { c, p };
  }
  const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
  const draft = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_signup_draft') || 'null'));
  const shown = p => p.evaluate(() => [...document.querySelectorAll('#welcome .ob')].filter(x => !x.hidden).map(x => x.id).join());
  const welcome = p => p.isVisible('#welcome');
  const err = p => p.evaluate(() => { const e = document.querySelector('#welcomeErr'); return e.hidden ? '' : e.textContent; });
  const ms = s => s.measure?.milestones || {};
  const openMore = p => p.evaluate(() => { for (const id of ['#obMoreWrap', '#obExtras']) { const d = document.querySelector(id); if (d) d.open = true; } });
  try {
    // 1. Skip the email: clears the email only, keeps the preview, focus on Use my plan. Before: sign-up finished, no plan.
    { const { c, p } = await fresh();
      await signUp(p, { route: 'physical', goal: 'muscle', finish: false });
      const before = await p.textContent('#obPlan');
      await openMore(p); await p.fill('#welcomeEmail', 'sam@example.com'); await p.click('#obSkip'); await p.waitForTimeout(200);
      let s = await S(p);
      check('skip the email: still on the plan review (sign-up not finished)', await welcome(p) && (await shown(p)) === 'ob3' && s.profile?.signedUp !== true, await shown(p));
      check('…the email is cleared and nothing was committed', (await p.inputValue('#welcomeEmail')) === '' && !s.program && !s.profile?.planAcceptedAt);
      check('…the same preview is still shown', (await p.textContent('#obPlan')) === before);
      check('…focus moved to Use my plan', await p.evaluate(() => document.activeElement?.id) === 'obDone');
      await p.click('#obDone'); await p.waitForTimeout(500); s = await S(p);
      check('…then Use my plan accepts it, with no email kept', !!s.program?.id && s.profile.signedUp === true && !s.profile.email && !(await welcome(p)));
      await c.close(); }

    // 2. All five routes: one commit each, the plan and the milestones saved together.
    for (const route of ['physical', 'sport', 'hybrid', 'rehab', 'wellbeing']) {
      const { c, p } = await fresh();
      await signUp(p, { route, finish: false });
      check(`${route}: reaches the review with nothing applied`, (await shown(p)) === 'ob3' && !(await S(p)).program);
      await p.click('#obDone'); await p.waitForTimeout(600);
      const s = await S(p), d = await draft(p), m = ms(s);
      const planOk = { physical: !!s.program?.id, sport: String(s.program?.id || '').startsWith('ath-') && !!s.athlete, hybrid: !!s.hybrid && s.trainPick?.kind === 'hybrid', rehab: !s.program && !!s.profile?.injuryArea, wellbeing: !s.program }[route];
      check(`${route}: accepted and saved (plan, milestones, draft)`, planOk && !!s.profile?.planAcceptedAt && s.profile.signedUp === true && m.signup && m.onboarding_done && m.plan_accepted && d?.accepted?.route === route && !(await welcome(p)), JSON.stringify({ planOk, m, acc: d?.accepted, prog: s.program?.id }));
      await c.close();
    }

    // 3. Malformed email, then a good one: refused before any commit; kept on this phone only, never sent.
    { const { c, p } = await fresh();
      await signUp(p, { route: 'physical', finish: false }); await openMore(p);
      check('email field says it stays on this phone', /Kept on this phone only/.test(await p.textContent('#obExtras')));
      await p.fill('#welcomeEmail', 'lina@'); await p.click('#obDone'); await p.waitForTimeout(300);
      let s = await p.evaluate(() => ({ prog: window.__shred.S.program?.id || null, acc: window.__shred.S.profile.planAcceptedAt || null }));
      check('malformed email: an error, and nothing committed', /doesn't look right/.test(await err(p)) && !s.prog && !s.acc && await welcome(p), JSON.stringify(s));
      await p.fill('#welcomeEmail', 'Lina@Example.com'); await p.click('#obDone'); await p.waitForTimeout(500);
      s = await S(p);
      check('good email: committed once, email kept', !!s.program?.id && s.profile.email === 'lina@example.com');
      check('…the email was not sent anywhere', !sent.some(u => /lina@example\.com|lina%40example/i.test(u)));
      check('…and sign-up says nothing about a paid or confirmed account', !/account (created|confirmed)|subscription|paid/i.test(await p.textContent('body')));
      await c.close(); }

    // 4. Changing route with Back, then accept: the old route's answers do not leak; restart after acceptance.
    { const { c, p } = await fresh();
      await signUp(p, { route: 'physical', goal: 'lose', finish: false });
      for (let i = 0; i < 12 && (await shown(p)) !== 'obRoute'; i++) { await p.click('#obBack'); await p.waitForTimeout(80); }
      check('back: one screen at a time to the route question', (await shown(p)) === 'obRoute', await shown(p));
      await p.click('#obAreas [data-area=mental]'); await p.click('#obLifeSkip'); await p.click('#obWellNext'); await p.click('#obMindSkip'); /* 23 Dec 2026 (female brief, deliberate): the health step now comes before bloods */ await p.click('#obHealth [data-hpc=none]'); await p.click('#obHealth [data-hps=none]'); await p.click('#obBloodsLater'); /* 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan. */
      await p.click('#obDone'); await p.waitForTimeout(500);
      const s = await S(p), d = await draft(p);
      check('route changed to wellbeing: no programme from the old route', !s.program && d.accepted?.route === 'wellbeing' && !d.plan?.goal && s.profile.area === 'mental', JSON.stringify({ p: s.program, r: d.accepted?.route, plan: d.plan }));
      await p.reload(); await p.waitForTimeout(600);
      check('restart after acceptance: Home, no sign-up and no "Continue"', !(await welcome(p)) && !(await p.isVisible('#obResume')) && (await S(p)).profile.planAcceptedAt === s.profile.planAcceptedAt);
      await c.close(); }

    // 5. Stale preview (the draft changed elsewhere after the preview was built), then 6. incomplete route.
    { const { c, p } = await fresh();
      await signUp(p, { route: 'physical', goal: 'muscle', finish: false });
      await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('shred_signup_draft')); d.rev += 1; d.updatedAt += 1000; d.plan.goal = { value: 'strength', source: 'typed', at: d.updatedAt }; localStorage.setItem('shred_signup_draft', JSON.stringify(d)); });
      await p.click('#obDone'); await p.waitForTimeout(400);
      let s = await S(p);
      check('stale preview: not accepted; the plan is rebuilt and says so', !s.program && !s.profile?.signedUp && (await shown(p)) === 'ob3' && /rebuilt/.test(await err(p)), await err(p));
      await p.click('#obDone'); await p.waitForTimeout(500); s = await S(p);
      check('…accepting the rebuilt plan works, built from the newer answers', !!s.program?.id && (await draft(p)).accepted?.rev === (await draft(p)).rev && s.profile.goal === 'strength', JSON.stringify({ g: s.profile.goal, id: s.program?.id }));
      await c.close(); }
    { const { c, p } = await fresh();
      await signUp(p, { route: 'physical', finish: false });
      await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('shred_signup_draft')); d.route = 'sport'; d.plan = {}; d.rev += 1; d.updatedAt += 1000; localStorage.setItem('shred_signup_draft', JSON.stringify(d)); });
      await p.click('#obDone'); await p.waitForTimeout(400);
      const s = await S(p);
      check('incomplete route: back to its first missing answer (the sport), nothing committed', (await shown(p)) === 'obSport' && !s.program && !s.profile?.signedUp, await shown(p));
      await c.close(); }

    // 7. Different owner: the draft belongs to another account on this phone.
    { const { c, p } = await fresh();
      await signUp(p, { route: 'physical', finish: false });
      const owner0 = (await draft(p)).owner;
      await p.evaluate(() => localStorage.setItem('shred_cycle_uid', 'someone-else'));
      await p.click('#obDone'); await p.waitForTimeout(400);
      const s = await S(p);
      check('different owner: not accepted, back to the start, nothing finished', !s.program && !s.profile?.signedUp && await welcome(p) && await p.isVisible('#obMake') && /another account/.test(await p.textContent('#toast')), JSON.stringify({ p: s.program, shown: await shown(p) }));
      check('…the other account\'s draft is left as it was', (await draft(p))?.owner === owner0 && !(await draft(p)).accepted);
      await c.close(); }

    // 8. A workout in progress (quick-start session with a set logged): acceptance waits and the workout is kept.
    { const day = NOW.toDateString(), at = NOW.getTime() - 10 * 60e3;
      const { c, p } = await fresh({ shred_qk_v1: { profile: { name: '', sex: 'male', heightCm: '', weeklyGoal: 4 }, sessions: [{ ex: 'pushup', at, reps: 10 }], scans: [], checkins: [], plan: { days: [], time: '', place: '' }, wl: { day, start: at - 60e3, ids: ['pushup'], extra: {}, edit: {}, next: {} } } });
      await signUp(p, { route: 'physical', finish: false });
      await p.click('#obDone'); await p.waitForTimeout(400);
      let s = await S(p);
      check('live workout: not accepted; says why; answers kept', !s.program && await welcome(p) && /workout is in progress/.test(await err(p)) && !!(await draft(p))?.route, await err(p));
      check('…the workout in progress is untouched', s.wl?.ids?.[0] === 'pushup' && !s.wl.done && s.sessions?.length === 1);
      await p.evaluate(() => { window.__shred.S.wl.done = true; });
      await p.click('#obDone'); await p.waitForTimeout(500); s = await S(p);
      check('…once it is finished, Use my plan works and the logged set stays', !!s.program?.id && s.sessions.length === 1);
      await c.close(); }

    // 9. Double tap and 10. restart before acceptance.
    { const { c, p } = await fresh();
      await signUp(p, { route: 'physical', finish: false });
      await p.reload(); await p.waitForTimeout(600);
      check('restart before acceptance: Continue where you left off', await p.isVisible('#obResume') && !(await S(p)).program);
      await p.click('#obResume'); await p.waitForTimeout(200);
      check('…back on the plan review', (await shown(p)) === 'ob3', await shown(p));
      await p.evaluate(() => { const b = document.querySelector('#obDone'); b.click(); b.click(); });
      await p.waitForTimeout(500);
      const s = await S(p), d = await draft(p);
      check('double tap: one acceptance, one programme', !!s.program?.id && d.accepted?.at > 0 && Object.values(ms(s)).length >= 3 && s.profile.planAcceptedAt <= d.accepted.at + 50, JSON.stringify({ a: d.accepted, p: s.profile.planAcceptedAt }));
      await c.close(); }

    // 11. Decide later: never a plan; Home offers to finish it, after a restart too; then accept from there.
    { const { c, p } = await fresh();
      await signUp(p, { route: 'physical', finish: false });
      await p.click('#obLater'); await p.waitForTimeout(500);
      let s = await S(p), d = await draft(p);
      check('decide later: no programme, no acceptance, no full set-up', !s.program && !s.profile.planAcceptedAt && !s.profile.fullSetup && !!s.profile.planDeferred && !d.accepted && !!d.deferred, JSON.stringify({ p: s.program, acc: s.profile.planAcceptedAt }));
      check('…milestones: signed up, but not onboarded or plan accepted', ms(s).signup && !ms(s).onboarding_done && !ms(s).plan_accepted && !ms(s).quick_start);
      check('…Home shows "Finish setting up your plan"', !(await welcome(p)) && await p.isVisible('#obFinishSetup'));
      await p.reload(); await p.waitForTimeout(600);
      check('…still offered after a restart', await p.isVisible('#obFinishSetup') && !(await S(p)).program);
      await p.click('#obFinishSetup'); await p.waitForTimeout(300);
      check('…which opens the waiting plan', await welcome(p) && (await shown(p)) === 'ob3');
      await p.click('#obDone'); await p.waitForTimeout(500); s = await S(p);
      check('…and Use my plan accepts it; the offer goes', !!s.program?.id && !s.profile.planDeferred && ms(s).plan_accepted && !(await p.isVisible('#obFinishSetup')));
      await c.close(); }

    // 12. Storage fails at acceptance: said truthfully, nothing half-applied, retry works.
    { const { c, p } = await fresh();
      await signUp(p, { route: 'physical', finish: false });
      await p.evaluate(() => { const real = Storage.prototype.setItem; window.__realSet = real; Storage.prototype.setItem = function (k, v) { if (k === 'shred_qk_v1') throw new DOMException('full', 'QuotaExceededError'); return real.call(this, k, v); }; });
      await p.click('#obDone'); await p.waitForTimeout(400);
      const live = await p.evaluate(() => ({ prog: window.__shred.S.program?.id || null, acc: window.__shred.S.profile.planAcceptedAt || null, signed: !!window.__shred.S.profile.signedUp, m: window.__shred.S.measure?.milestones || {} }));
      check('storage full: says the plan could not be saved and stays on the review', /could not be saved/.test(await err(p)) && await welcome(p) && (await shown(p)) === 'ob3', await err(p));
      check('…and nothing was applied in memory either', !live.prog && !live.acc && !live.signed && !live.m.plan_accepted, JSON.stringify(live));
      check('…the draft is not marked accepted', !(await draft(p)).accepted);
      await p.evaluate(() => { Storage.prototype.setItem = window.__realSet; });
      await p.click('#obDone'); await p.waitForTimeout(500);
      const s = await S(p);
      check('…retry after storage is back: accepted and saved', !!s.program?.id && ms(s).plan_accepted && !(await welcome(p)));
      await c.close(); }

    // 13. An existing plan is kept when the waiting set-up is a route with no programme (wellbeing).
    { const uid = 'dev-keep', t0 = NOW.getTime() - 40 * 864e5;
      const d = { v: 1, owner: uid, rev: 1, createdAt: t0, updatedAt: t0, stage: 'welcome', route: 'wellbeing', about: {}, lifestyle: {}, plan: {}, food: { allergies: { state: 'unknown', items: [] } }, health: {}, accepted: null, screen: 'ob3', deferred: t0 };
      const prog = { id: 'anywhereBurn', start: t0, blockStart: t0, block: 2, log: [], mark: 'kept' }; // mark: a field only this programme has
      const { c, p } = await fresh({ shred_cycle_uid: uid, shred_signup_draft: d, shred_qk_v1: { profile: { name: 'Ali', sex: 'male', heightCm: '', weeklyGoal: 3, signedUp: true, startedAt: t0, planDeferred: t0, area: 'mental', focus: 'calm' }, sessions: [], scans: [], checkins: [], plan: { days: [1, 3, 5], time: '', place: '' }, program: prog } });
      check('existing plan: Home offers to finish the waiting set-up', await p.isVisible('#obFinishSetup'));
      await p.click('#obFinishSetup'); await p.waitForTimeout(300); await p.click('#obDone'); await p.waitForTimeout(500);
      const s = await S(p);
      check('…accepting a no-programme route keeps the programme: same start, not reset to block 1', s.program?.id === 'anywhereBurn' && s.program.start === t0 && s.program.block >= 2 && s.program.mark === 'kept' && JSON.stringify(s.plan.days) === '[1,3,5]', JSON.stringify(s.program));
      await c.close(); }

    // 14. Quick start: easy movement carries its minutes and restrictions; a stopped timer counts nothing.
    { const { c, p } = await fresh({ shred_qk_v1: { profile: { name: '', sex: 'male', heightCm: '', weeklyGoal: 4, limitation: { area: 'Knee', at: 1 } }, sessions: [], scans: [], checkins: [], plan: { days: [], time: '', place: '' } } });
      await p.click('#obExplore'); await p.fill('#qkStartText', 'an easy walk, 20 minutes'); await p.click('#qkStartGo'); await p.waitForTimeout(400);
      let s = await S(p);
      check('quick start (move): recorded once as a quick start, not as a session', ms(s).quick_start > 0 && s.measure.quickStart?.move > 0 && !(s.sessions || []).length && !(s.easyMoves || []).length && !ms(s).first_action);
      check('…the Home card offers to start it (not just open Training)', /20-minute walk or stretch/.test(await p.textContent('#qkToday')) && await p.isVisible('#qkToday [data-qk-act=walk]') && /Start easy movement/.test(await p.getAttribute('#qkToday [data-qk-act=walk]', 'aria-label'))); // 19 Dec 2026 (journey brief F1/F4): the button reads "Start"; its accessible name says what starts
      await p.click('#qkToday [data-qk-act=walk]'); await p.waitForTimeout(200);
      const card = await p.textContent('#qkToday');
      check('…the activity has the chosen 20 minutes and the knee restriction', /Easy movement: 20 minutes/.test(card) && /20:00/.test(card) && /Go easy on your knee/.test(card), card.replace(/\s+/g, ' '));
      check('…no step sensor here: the manual timer is the way, and it says so', /timer counts your minutes/.test(card) && !(await p.isVisible('[data-qk-move=steps]')));
      await p.click('[data-qk-move=start]'); await p.clock.fastForward(5 * 60e3); await p.waitForTimeout(300);
      await p.click('[data-qk-move=stop]'); await p.waitForTimeout(200);
      s = await S(p);
      check('stopped after 5 of 20 minutes: nothing counted, and it says so', !(s.easyMoves || []).length && /nothing was counted/.test(await p.textContent('#toast')));
      await p.click('#qkToday [data-qk-act=walk]'); await p.click('[data-qk-move=start]'); await p.clock.fastForward(20 * 60e3 + 1500); await p.waitForTimeout(400);
      s = await S(p);
      check('run to the end: one easy-movement record with its minutes and restriction', s.easyMoves?.length === 1 && s.easyMoves[0].minutes === 20 && s.easyMoves[0].limits?.[0] === 'knee', JSON.stringify(s.easyMoves));
      check('…and the saved quick-start record was not counted again', ms(s).quick_start === (await S(p)).measure.milestones.quick_start);
      await c.close(); }

    // 15. Quick start: a 5-minute quiet break runs five minutes; the saved 10-minute default is not rewritten.
    const calmSeed = { shred_qk_v1: { profile: { name: '', sex: 'male', heightCm: '', weeklyGoal: 4 }, sessions: [], scans: [], checkins: [], plan: { days: [], time: '', place: '' }, calmPrefs: { v: 2, tones: 'off', mode: 'binaural', minutes: 10, quran: false, dua: false, cue: false, breath: 'slow', hr: false } } };
    { const { c, p } = await fresh(calmSeed);
      await p.click('#obExplore'); await p.fill('#qkStartText', 'a quiet break, 5 minutes'); await p.click('#qkStartGo'); await p.waitForTimeout(400);
      check('quick start (quiet): the card says 5 minutes', /5 minutes of calm/.test(await p.textContent('#qkToday'))); // 19 Dec 2026 (journey brief F4): was "A quiet break: 5 minutes of slow breathing."
      await p.click('#qkToday [data-qk-act=calm]'); await p.waitForTimeout(300);
      check('…the session is 5 minutes', /· 5 min/.test(await p.textContent('#calmSheetBody')), await p.textContent('#calmSheetBody'));
      await p.click('#cGo'); await p.waitForTimeout(300);
      check('…the timer starts at 5:00', /^(5:00|4:5\d)$/.test((await p.textContent('#calmClock')).trim()), await p.textContent('#calmClock'));
      await p.clock.fastForward(4 * 60e3); await p.waitForTimeout(300);
      check('…still breathing after 4 minutes', await p.isVisible('#calmPacer') && /^[01]:\d\d$/.test((await p.textContent('#calmClock')).trim()), await p.textContent('#calmClock'));
      await p.clock.fastForward(61e3); await p.waitForTimeout(400);
      check('…and finished after 5 minutes', !(await p.isVisible('#calmPacer')));
      if (await p.isVisible('#cSave')) await p.click('#cSave'); await p.waitForTimeout(300);
      const s = await S(p);
      check('…saved as done, planned 5; the saved default is still 10', s.calm?.length === 1 && s.calm[0].planned === 5 && !s.calm[0].aborted && s.calmPrefs.minutes === 10, JSON.stringify({ calm: s.calm, m: s.calmPrefs?.minutes }));
      // Sukoon's own Start uses the saved default again.
      await p.evaluate(() => { document.querySelector('#calmStart')?.click(); }); await p.waitForTimeout(300);
      check('…Sukoon\'s own Start still uses the saved 10 minutes', /· 10 min/.test(await p.textContent('#calmSheetBody')));
      await c.close(); }
    { const { c, p } = await fresh(calmSeed);
      await p.click('#obExplore'); await p.fill('#qkStartText', 'a quiet break, 5 minutes'); await p.click('#qkStartGo'); await p.waitForTimeout(400);
      await p.click('#qkToday [data-qk-act=calm]'); await p.waitForTimeout(300); await p.click('#cGo'); await p.clock.fastForward(60e3); await p.waitForTimeout(200);
      await p.click('#calmEnd'); await p.waitForTimeout(200); await p.click('#cSave'); await p.waitForTimeout(300);
      const s = await S(p);
      const ev = await p.evaluate(async () => { const E = await import('/js/evidence.js'), U = await import('/js/usage.js'), S = window.__shred.S; return { mind: E.dayEvidence(S, E.keyOf(Date.now())).mind.met, days: U.meaningfulDays(S).length }; });
      check('cancelled calm timer: kept in history but marked aborted', s.calm?.length === 1 && s.calm[0].aborted === true && /not counted/.test(await p.textContent('#toast')), JSON.stringify(s.calm));
      check('…it earns no Mind win and no active day', ev.mind === false && ev.days === 0, JSON.stringify(ev));
      await c.close(); }

    // 16. Quick start for someone who already has a programme: the calm and meal shortcuts count; the strength
    // callback does not add a second record.
    { const t0 = NOW.getTime() - 20 * 864e5;
      const { c, p } = await fresh({ shred_qk_v1: { profile: { name: 'Zara', sex: 'female', heightCm: '', weeklyGoal: 3, signedUp: true, startedAt: t0 }, sessions: [], scans: [], checkins: [], plan: { days: [1, 3, 5], time: '', place: '' }, program: { id: 'anywhereBurn', start: t0, blockStart: t0, block: 1, log: [] } } });
      await p.goto('https://shred.local/?calm=now'); await p.waitForTimeout(500);
      let s = await S(p);
      check('programme holder, calm shortcut: quick_start recorded (quiet)', ms(s).quick_start > 0 && s.measure.quickStart?.quiet > 0 && !(s.calm || []).length && s.program.id === 'anywhereBurn');
      const first = ms(s).quick_start;
      await p.goto('https://shred.local/?food=snap'); await p.waitForTimeout(500); s = await S(p);
      check('…meal shortcut: recorded as its own kind, milestone unchanged', s.measure.quickStart?.meal > 0 && ms(s).quick_start === first && !(s.food?.log || []).length);
      await c.close(); }
    { const { c, p } = await fresh();
      await p.click('#obExplore'); await p.click('[data-qs-intent=strength]'); await p.click('[data-qs-min="20"]'); await p.waitForTimeout(400);
      const s = await S(p);
      check('quick start (strength): one record; today\'s session only, not a plan or a completed session', ms(s).quick_start > 0 && Object.keys(s.measure.quickStart || {}).join() === 'strength' && !!s.program?.temp && !(s.sessions || []).length && !ms(s).plan_accepted && !ms(s).onboarding_done, JSON.stringify(s.measure));
      await c.close(); }
  } catch (e) { check('run', false, e.stack); }
  check('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? `plan-acceptance: ${fails} failed` : 'plan-acceptance: all pass'); process.exit(fails ? 1 : 0);
})();
