// Browser choice for every browser test (app and research dashboard).
//   E2E_BROWSER=chromium (default) | firefox | webkit
// Firefox and WebKit (Safari's engine) must be installed for the Playwright version in use, e.g.
//   npx playwright install firefox webkit
// If the chosen browser is not installed, the test stops with exit code 1 and says so: it never silently falls back
// to another browser or reports a skipped run as passed.
// Playwright is a pinned devDependency (package.json). A new checkout or worktree needs `npm run test:setup` once.
let pw;
try { pw = require('playwright'); } catch (e) {
  if (e.code !== 'MODULE_NOT_FOUND') throw e;
  console.error('Playwright is not installed in this checkout. Run once:  npm run test:setup');
  process.exit(1);
}

const NAMES = ['chromium', 'firefox', 'webkit'];
function chosen() {
  const name = (process.env.E2E_BROWSER || 'chromium').toLowerCase();
  if (!NAMES.includes(name)) { console.error(`E2E_BROWSER must be one of ${NAMES.join(', ')} (got "${name}")`); process.exit(1); }
  return name;
}
/**
 * 21 Dec 2026 (QK "Turn on everything"): the short sign-up (launch switch shortPlan) now ships ON. Most browser files
 * walk the FULL sign-up to reach the feature they test (body step, food targets, Cycle offer), so this fixture keeps the
 * full sign-up for them: on every new page it sets the per-device owner override { shortPlan: false } ONLY when the page
 * has no saved launch switches yet. A file that sets its own switches (plan-short-path-ui, simplicity-ui, studio-shell-ui) wins, because
 * its page-level init script runs after this one. The short path itself is tested in those files.
 * SHRED_DEFAULT_FLAGS=1 turns this fixture off and runs a file on the shipped defaults.
 */
// 23 Dec 2026: Me → Settings is now six sections that open (js/me-sections.js). Browser files reach settings cards by
// id, so this fixture opens the sections for them (qk_meopen, like qk_unfold for the other folds). tests/me-sections-ui.cjs
// removes the flag and checks the shipped, closed first view.
// 27 Dec 2026 (QK: "way too crowded"): the same for the workout list's closed exercises (qk_wlopen) and the after-workout
// screen's "See everything" (qk_doneall). tests/simplify-ui.cjs removes all three and checks the shipped screens.
const FULL_SIGNUP = () => { try { for (const k of ['qk_meopen', 'qk_wlopen', 'qk_doneall']) if (localStorage.getItem(k) === null) localStorage.setItem(k, '1'); if (localStorage.getItem('shred_launch_flags_v1') === null) localStorage.setItem('shred_launch_flags_v1', JSON.stringify({ shortPlan: false, studioShell: false })); } catch {} };
// 21 Dec 2026 (QK 4.7 brief Batch 2): SHRED_LAUNCH_FLAGS='{"shortPlan":false,"studioShell":true}' pins a mixed
// combination instead, so the journey matrix can report each one it ran. Unset: the full sign-up pin above.
const PIN = process.env.SHRED_LAUNCH_FLAGS ? JSON.parse(process.env.SHRED_LAUNCH_FLAGS) : null;
const PINNED = flags => { try { for (const k of ['qk_meopen', 'qk_wlopen', 'qk_doneall']) if (localStorage.getItem(k) === null) localStorage.setItem(k, '1'); if (localStorage.getItem('shred_launch_flags_v1') === null) localStorage.setItem('shred_launch_flags_v1', JSON.stringify(flags)); } catch {} };
function pinFullSignUp(b) {
  if (process.env.SHRED_DEFAULT_FLAGS === '1') return b;
  if (PIN) {
    const nc = b.newContext.bind(b), np = b.newPage.bind(b);
    b.newContext = async (...a) => { const c = await nc(...a); await c.addInitScript(PINNED, PIN); return c; };
    b.newPage = async (...a) => { const pg = await np(...a); await pg.context().addInitScript(PINNED, PIN); return pg; };
    return b;
  }
  const nc = b.newContext.bind(b), np = b.newPage.bind(b);
  b.newContext = async (...a) => { const c = await nc(...a); await c.addInitScript(FULL_SIGNUP); return c; };
  b.newPage = async (...a) => { const pg = await np(...a); await pg.context().addInitScript(FULL_SIGNUP); return pg; };
  return b;
}
/**
 * 23 Dec 2026 (build 2, backend): index.html now has a Content-Security-Policy that refuses inline script. Playwright's
 * page.addScriptTag({ path | content }) adds an inline script, so the 15 files that load the accessibility checker (axe)
 * that way would be refused. The policy stays ON in every browser test (bypassing it would hide a real refusal in the
 * app). Instead a test's own tool is run through the debugger (page.evaluate), which the policy does not govern. A tag
 * with a url is left to the browser, policy and all. Tests of the policy itself: tests/csp.cjs.
 */
function toolsUnderPolicy(b) {
  const fs = require('fs');
  const fix = pg => { const add = pg.addScriptTag.bind(pg); pg.addScriptTag = async (o = {}) => { if (o.url || o.type === 'module' || (o.path == null && o.content == null)) return add(o); await pg.evaluate(o.content != null ? String(o.content) : fs.readFileSync(o.path, 'utf8')); return null; }; return pg; };
  const ctx = c => { const np = c.newPage.bind(c); c.newPage = async (...a) => fix(await np(...a)); return c; };
  const nc = b.newContext.bind(b), np = b.newPage.bind(b);
  b.newContext = async (...a) => ctx(await nc(...a));
  b.newPage = async (...a) => fix(await np(...a));
  return b;
}
/**
 * 30 Dec 2026: the page's load waits for Google's font files, so a stalled internet connection failed 9 screen files on
 * page.goto / page.reload with nothing wrong in them. The first test to need a font file fetches it and keeps a copy; every
 * later one gets that copy: the same real fonts, without the network. A file's own font route wins (registered later).
 */
function savedFonts(b) {
  const fs = require('fs'), path = require('path'), dir = path.join(require('os').homedir(), 'Library/Caches/shred-test-fonts');
  const name = u => path.join(dir, require('crypto').createHash('sha1').update(u).digest('hex'));
  const serve = async route => {
    const f = name(route.request().url());
    try {
      if (!fs.existsSync(f + '.json')) {
        const r = await route.fetch({ timeout: 15000 }); if (r.status() !== 200) return await route.fulfill({ response: r });
        fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, await r.body()); fs.writeFileSync(f + '.json', JSON.stringify({ type: r.headers()['content-type'] || '' }));
      }
      await route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': JSON.parse(fs.readFileSync(f + '.json', 'utf8')).type, 'access-control-allow-origin': '*' } });
    } catch { await route.abort().catch(() => {}); } // no connection and no copy yet: the page falls back to its own fonts
  };
  const add = c => c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, serve);
  const nc = b.newContext.bind(b), np = b.newPage.bind(b);
  b.newContext = async (...a) => { const c = await nc(...a); await add(c); return c; };
  b.newPage = async (...a) => { const pg = await np(...a); await add(pg.context()); return pg; };
  return b;
}
/** Launches the chosen browser. Browser-specific options: chromiumArgs (command-line switches), firefoxUserPrefs. */
async function launch({ chromiumArgs, firefoxUserPrefs, ...opts } = {}) {
  const name = chosen();
  if (name === 'chromium' && chromiumArgs) opts.args = [...(opts.args || []), ...chromiumArgs];
  if (name === 'firefox' && firefoxUserPrefs) opts.firefoxUserPrefs = { ...(opts.firefoxUserPrefs || {}), ...firefoxUserPrefs };
  try {
    const b = await pw[name].launch(opts);
    if (process.env.E2E_BROWSER) console.log(`browser: ${name} ${b.version()}`);
    pinFullSignUp(b);
    toolsUnderPolicy(b);
    savedFonts(b);
    return b;
  } catch (e) {
    if (/Executable doesn't exist|browserType\.launch: .*(not found|missing)|Host system is missing dependencies/i.test(e.message)) {
      console.error(`FAIL ${name} is not installed (or lacks system libraries) for this Playwright version. Install it with: npx playwright install --with-deps ${name}`);
      process.exit(1);
    }
    throw e;
  }
}

/** Gets past the sign-up if it is showing and leaves the app on its first screen. Returning users skip it.
 *  complete brief 13 Dec 2026 §2: the sign-up now opens on Welcome ("Make my plan"); the helper walks the nine-stage
 *  flow on the General wellbeing route (the old "calm" focus) with the optional name "Test", skipping every optional
 *  step, then "Use my plan". */
// route: which sign-up route to take. Wellbeing (default) has no training plan since the complete brief (13 Dec 2026,
// stage 3); tests of training features pass route: 'physical' so the member has a programme.
async function finishSignUp(p, { tap = 'click', route = 'wellbeing' } = {}) {
  // Right after goto the app may not have shown the sign-up yet; checking too early skipped it and left it covering the page.
  await p.waitForLoadState('load').catch(() => {}); await p.waitForTimeout(400);
  if (!(await p.isVisible('#welcome').catch(() => false))) return;
  if (await p.isVisible('#obMake').catch(() => false)) await require('./lib/signup.cjs').signUp(p, { route, name: 'Test', tap });
  await p.waitForTimeout(200);
}
async function openCycle(p, { tap = 'click' } = {}) {
  await finishSignUp(p, { tap });
  // QK 13 Dec 2026: five tabs for everyone; Cycle opens from its card on the front of Home.
  await p[tap]('.tabs [data-tab=today]'); await p.waitForTimeout(150); await p[tap]('#homeCycle .hc-open');
}
/**
 * A fixed page clock (brief §8, 18 Dec 2026). Several files passed or failed by the real weekday: what Home shows on a
 * gym day differs from a rest day, and the week-in-review card only shows Monday to Thursday. Install this on the
 * context before the first page opens, so every page starts at the same moment and time then runs on normally.
 * SHRED_TEST_DATE=<ISO time> runs the same file on another day, e.g. a Saturday, to show it does not depend on one.
 * The default is a fixed Wednesday afternoon in Dubai (afternoon: before noon the app asks about yesterday first).
 */
const TEST_DATE = process.env.SHRED_TEST_DATE || '2026-12-16T14:00:00+04:00';
// dateOnly: shift only the page's Date (Date.now and new Date()) by a fixed offset, leaving timers, animation frames
// and performance.now real. For long runs with the live camera, where Playwright's fake timers starve the frame loop.
async function fixClock(target, when = TEST_DATE, { dateOnly = false } = {}) {
  const t = new Date(when); if (!Number.isFinite(+t)) throw new Error(`SHRED_TEST_DATE is not a date: ${when}`);
  if (dateOnly) {
    await target.addInitScript(off => {
      const Real = Date, now = () => Real.now() + off;
      function TestDate(...a) { if (!new.target) return new Real(now()).toString(); return a.length ? new Real(...a) : new Real(now()); }
      TestDate.prototype = Real.prototype; TestDate.now = now; TestDate.parse = Real.parse; TestDate.UTC = Real.UTC;
      globalThis.Date = TestDate;
    }, +t - Date.now());
  } else await target.clock.install({ time: t });
  if (process.env.SHRED_TEST_DATE) console.log(`clock: ${t.toISOString()} (${t.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Asia/Dubai' })})`);
  return t;
}
/** Waits until fn() (run in the page) is truthy: a readiness wait instead of a fixed sleep. */
const until = (p, fn, arg, timeout = 10000) => p.waitForFunction(fn, arg, { timeout, polling: 50 });
/** Waits until the element sel has stopped changing for quietMs (no added, removed or re-hidden nodes): for screens
 *  whose cards arrive one by one and are then re-arranged, where no single element says "done". */
const settled = (p, sel, { quietMs = 400, timeout = 10000 } = {}) => p.evaluate(([sel, quietMs, timeout]) => new Promise(res => {
  const el = document.querySelector(sel); if (!el) return res(false);
  let t = setTimeout(done, quietMs); const end = setTimeout(done, timeout);
  const obs = new MutationObserver(() => { clearTimeout(t); t = setTimeout(done, quietMs); });
  obs.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
  function done() { obs.disconnect(); clearTimeout(t); clearTimeout(end); res(true); }
}), [sel, quietMs, timeout]);
/** 30 Dec 2026: Urdu screens ship paused (js/urdu-pause.js). A file that tests them switches them on for its own phone. */
const withUrdu = async c => { await c.addInitScript(() => { try { const k = 'shred_proto_flags_v1', f = JSON.parse(localStorage.getItem(k) || '{}'); if (!('urduScreens' in f)) { f.urduScreens = true; localStorage.setItem(k, JSON.stringify(f)); } } catch {} }); return c; };
module.exports = { savedFonts, withUrdu, pinFullSignUp, launch, chosen, NAMES, finishSignUp, openCycle, fixClock, until, settled, TEST_DATE };
