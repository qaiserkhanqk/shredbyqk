// The nine-stage sign-up (QK complete brief, 13 Dec 2026, section 2), driven with real taps and checked against
// saved data. Run: node tests/signup-nine.cjs
const { launch } = require('./browser.cjs');
const { passLife } = require('./lib/signup.cjs');
const { signUp } = require('./lib/signup.cjs');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
(async () => {
  const b = await launch(), errs = [];
  const serve = r => { let p = new URL(r.request().url()).pathname; if (p === '/') p = '/index.html'; const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
  async function fresh(ctx) {
    const c = ctx || await b.newContext({ serviceWorkers: 'block', viewport: { width: 390, height: 844 } }); await c.route('https://shred.local/**', serve);
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r => r.fulfill({ status: 200, body: '', headers: { 'content-type': 'text/css' } }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.goto('https://shred.local/'); await p.waitForTimeout(500); return { c, p };
  }
  const S = p => p.evaluate(() => JSON.parse(localStorage.getItem('shred_qk_v1') || '{}'));
  const shown = p => p.evaluate(() => [...document.querySelectorAll('#welcome .ob')].filter(x => !x.hidden).map(x => x.id).join());
  try {
    // Stage 1: Welcome offers Make my plan, Sign in and Explore first.
    { const { c, p } = await fresh();
      check('Welcome: Make my plan, Sign in, Explore first', await p.isVisible('#obMake') && await p.isVisible('#obSignIn') && await p.isVisible('#obExplore'));
      check('…the quick start waits behind Explore first', !(await p.isVisible('#qkStart')));
      await p.click('#obExplore'); check('Explore first opens the one-tap quick start', await p.isVisible('#qkStart'));
      await c.close(); }

    // Beginner, desk job, physical health (recomposition), home, three days; no weight given.
    { const { c, p } = await fresh();
      await p.click('#obMake'); check('Make my plan opens "A little about you"', (await shown(p)) === 'obAbout' && /A little about you/.test(await p.textContent('#obAbout')));
      check('About you asks no period, pregnancy or contraception question', !/period|pregnan|contracep/i.test(await p.textContent('#obAbout')));
      await p.fill('#aboutName', 'Sana'); await p.click('#aboutYou [data-about=gender][data-val=woman]'); await p.fill('#aboutYears', '29'); await p.click('#aboutNext');
      await p.fill('#obHeightCm', '165'); await p.click('#obBodyNext'); // no weight
      check('stage 3 asks "What are you training for?" with five routes', (await shown(p)) === 'obRoute' && (await p.$$('#obAreas [data-area]')).length === 5);
      check('…General wellbeing says it is for mind, sleep or everyday wellbeing', /Mind, sleep or everyday wellbeing/.test(await p.textContent('#obAreas')));
      await p.click('#obAreas [data-area=physical]');
      check('stage 4 is the usual week', (await shown(p)) === 'obLife');
      await p.click('#obWork [data-work=seated]'); await p.click('#obExp [data-exp=starting]'); await p.click('#obLimit [data-limit=none]'); await p.click('#obLifeNext');
      await p.click('#obGoals [data-goal=recomp]'); await p.click('#obWhere [data-where=home]').catch(() => {}); await p.click('#obEquip [data-where=dumbbells]').catch(() => {}); await p.click('#obDaysN [data-daysn="3"]'); await p.click('#obTrainNext');
      check('stage 6 is food, with allergies kept separate', (await shown(p)) === 'obFood' && await p.isVisible('#obAllergy'));
      await p.click('#obAllergy [data-allergy=known]'); await p.click('#obAllergyItems [data-allergen=nuts]'); await p.click('#obFoodNext');
      check('stage 7 is optional health; Cycle offered privately to an adult woman', (await shown(p)) === 'obMind' && await p.isVisible('#obCycleOffer'));
      await p.click('#obMindSkip'); /* 23 Dec 2026 (female brief, deliberate): health before bloods; an adult woman's optional Cycle & life stage card is skipped here (tested in tests/female-signup-ui.cjs) */ await passLife(p); await p.click('#obHealth [data-hpc=none]'); await p.click('#obHealth [data-hps=none]'); await p.click('#obBloodsLater');
      check('stage 8 asks "Does this fit your week?"', (await shown(p)) === 'ob3' && /Does this fit your week/.test(await p.textContent('#ob3')));
      let s = await S(p);
      check('nothing is activated before Use my plan', !s.program, JSON.stringify(s.program));
      check('…the week shows seven actual dates', (await p.$$('#obWeek .ob-week-row')).length === 7);
      check('no weight: no calorie number is made up', !/kcal/.test(await p.textContent('#obPlan')), await p.textContent('#obPlan'));
      const best = await p.textContent('#obPlan');
      check('one recommended plan with why it fits (folded, 15 Dec 2026)', /Why it fits/i.test(await p.textContent('#ob3')) && /Next/.test(best), best);
      check('home dumbbells: the dumbbell plan is recommended', /Home Progression/i.test(best), best);
      check('Compare plans says why only one fits (equipment), never padded', (await p.$$('#obCompare [data-cmp]')).length === 0 && /equipment/i.test(await p.textContent('#obCompare')));
      await p.click('#obDone'); await p.click('#obDone').catch(() => {}); await p.waitForTimeout(400);
      s = await S(p);
      check('Use my plan saves one programme', !!s.program?.id && s.plan?.days?.length >= 2, JSON.stringify({ id: s.program?.id, days: s.plan?.days }));
      check('…the nut allergy is a meal restriction', (s.food?.restrict?.avoid || []).includes('nuts') && s.food.allergyState === 'known');
      check('…work answered once: Home will not ask activity again', !!s.profile?.asked?.activity && s.profile.stepsBand === 'sitting');
      check('…weight stays unknown, never zero', !s.profile?.weightKg);
      check('…cycle tracking was not switched on', !JSON.parse(await p.evaluate(() => localStorage.getItem('shred_flags') || '{}')).cycleTracking);
      await c.close(); }

    // Gym member, regular: real alternatives; the compared plan is the one that opens.
    { const { c, p } = await fresh();
      await signUp(p, { route: 'physical', goal: 'muscle', finish: false });
      const nOpt = (await p.$$('#obCompare [data-cmp]')).length;
      check('Compare plans lists real alternatives (up to four)', nOpt >= 1 && nOpt <= 4, String(nOpt));
      const alt = await p.getAttribute('#obCompare [data-cmp]', 'data-cmp');
      await p.evaluate(() => { const d = document.querySelector('#obMoreWrap'); if (d) d.open = true; }); /* 15 Dec 2026: days and week fold behind "Your week" */ await p.click('#obCompareWrap summary'); await p.click('#obCompare [data-cmp="' + alt + '"]'); await p.waitForTimeout(200);
      await p.click('#obDone'); await p.waitForTimeout(400);
      check('...the compared plan is the one that opens after confirming', (await S(p)).program?.id === alt, alt);
      await c.close(); }

    // Sport: padel, level and season asked once after sport and position; S.athlete only after Use my plan.
    { const { c, p } = await fresh();
      await signUp(p, { route: 'sport', sport: 'padel', level: 'pro', season: 'pre', days: 5, finish: false }).catch(e => check('sport sign-up walk', false, e.message));
      let s = await S(p);
      check('sport: nothing saved as the athlete before Use my plan', !s.athlete, JSON.stringify(s.athlete));
      await p.click('#obDone'); await p.waitForTimeout(400); s = await S(p);
      check('sport: the padel athlete is saved with the chosen level and season', s.athlete?.sport === 'padel' && s.athlete?.level === 'pro' && s.athlete?.phase === 'pre', JSON.stringify(s.athlete));
      await c.close(); }

    // Hybrid: five dates, three lifts, Tuesday and Saturday runs, no double.
    { const { c, p } = await fresh();
      await p.click('#obMake'); await p.click('#aboutYou [data-about=gender][data-val=man]'); await p.fill('#aboutYears', '30'); await p.click('#aboutNext'); /* 23 Dec 2026 (audit fixes): About you needs a gender and an age, and one health step (conditions, then a safety check) comes before the plan. */ await p.click('#obBodySkip'); await p.click('#obAreas [data-area=hybrid]'); await p.click('#obLifeSkip');
      check('hybrid: its own week questions', (await shown(p)) === 'obHybridQ');
      await p.click('#obHybridNext'); await p.click('#obFoodSkip'); await p.click('#obMindSkip'); /* 23 Dec 2026 (female brief, deliberate): health before bloods; an adult woman's optional Cycle & life stage card is skipped here (tested in tests/female-signup-ui.cjs) */ await passLife(p); await p.click('#obHealth [data-hpc=none]'); await p.click('#obHealth [data-hps=none]'); await p.click('#obBloodsLater');
      const rows = await p.$$eval('#obWeek .ob-week-row b', xs => xs.map(x => x.textContent));
      check('hybrid preview (the Training solver): five active dates, two runs, no double', rows.filter(x => x !== 'Rest').length === 5 && rows.filter(x => /run/i.test(x)).length === 2 && !rows.some(x => /\+/.test(x)), rows.join(','));
      const dows = await p.$$eval('#obWeek .ob-week-row', xs => xs.map(x => x.textContent));
      check('…runs on Tuesday and Saturday', dows.filter(x => /run/i.test(x)).every(x => /^(Tue|Sat)/.test(x)), dows.join(' | '));
      const todayRow = rows[0];
      await p.click('#obDone'); await p.waitForTimeout(600); const s = await S(p);
      const tc = await p.textContent('#todayCard');
      check('Home agrees with the review for today (a rest day stays a rest day)', todayRow === 'Rest' ? /Rest/.test(tc) && !/Start today/.test(tc) : /run|session|workout/i.test(tc), todayRow + ' | ' + tc.replace(/\s+/g, ' '));
      check('hybrid: the week is saved with Tuesday and Saturday runs locked (Monday-zero 1 and 5)', JSON.stringify(s.hybrid?.prefs?.runDays?.must) === '[1,5]' && s.hybrid?.side?.days === 3 && s.hybrid?.prefs?.activeDays === 5, JSON.stringify(s.hybrid));
      check('…and the hybrid week is the Training programme', s.trainPick?.kind === 'hybrid');
      await c.close(); }

    // General wellbeing: no gym, calories or days.
    { const { c, p } = await fresh();
      await signUp(p, { route: 'wellbeing', well: 'sleep', finish: false });
      check('wellbeing: no food stage and no programme', !(await S(p)).program);
      await p.click('#obDone'); await p.waitForTimeout(300); const s = await S(p);
      check('wellbeing: the priority is kept; no workout plan is invented', s.profile?.wellbeing?.priority === 'sleep' && !s.program, JSON.stringify(s.program));
      await c.close(); }

    // Restart mid-way: the same account resumes; Decide later leaves no plan.
    { const { c, p } = await fresh();
      await p.click('#obMake'); await p.click('#aboutYou [data-about=gender][data-val=man]'); await p.fill('#aboutYears', '30'); await p.click('#aboutNext'); await p.click('#obBodySkip'); await p.click('#obAreas [data-area=physical]'); await p.click('#obLifeSkip');
      await p.reload(); await p.waitForTimeout(500);
      check('after a restart: Continue where you left off', await p.isVisible('#obResume'));
      await p.click('#obResume'); check('…back on the goal question', (await shown(p)) === 'obGoal', await shown(p));
      await p.click('#obGoals [data-goal=lose]'); await p.click('#obTrainNext'); await p.click('#obFoodSkip'); await p.click('#obMindSkip'); /* 23 Dec 2026 (female brief, deliberate): health before bloods; an adult woman's optional Cycle & life stage card is skipped here (tested in tests/female-signup-ui.cjs) */ await passLife(p); await p.click('#obHealth [data-hpc=none]'); await p.click('#obHealth [data-hps=none]'); await p.click('#obBloodsLater');
      await p.click('#obLater'); await p.waitForTimeout(300); const s = await S(p);
      check('Decide later: Home opens with no plan made up', !s.program && !!s.profile?.planDeferred && s.profile?.signedUp === true);
      await c.close(); }
  } catch (e) { check('run', false, e.stack); }
  check('no page errors', !errs.length, errs.slice(0, 3).join(' | '));
  await b.close(); console.log(fails ? `signup-nine: ${fails} failed` : 'signup-nine: all pass'); process.exit(fails ? 1 : 0);
})();
