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
/** Launches the chosen browser. Browser-specific options: chromiumArgs (command-line switches), firefoxUserPrefs. */
async function launch({ chromiumArgs, firefoxUserPrefs, ...opts } = {}) {
  const name = chosen();
  if (name === 'chromium' && chromiumArgs) opts.args = [...(opts.args || []), ...chromiumArgs];
  if (name === 'firefox' && firefoxUserPrefs) opts.firefoxUserPrefs = { ...(opts.firefoxUserPrefs || {}), ...firefoxUserPrefs };
  try {
    const b = await pw[name].launch(opts);
    if (process.env.E2E_BROWSER) console.log(`browser: ${name} ${b.version()}`);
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
 *  Short sign-up (QK, 2026-12-12): the focus question is the first screen; "calm" (mind) goes focus → about you →
 *  body (skipped) → plan, where the optional name is filled ("Test") before Start. No food, mind, posture, activity
 *  or bloods step any more: those are asked later by the Home card #laterQ. */
async function finishSignUp(p, { tap = 'click' } = {}) {
  // Right after goto the app may not have shown the sign-up yet; checking too early skipped it and left it covering the page.
  await p.waitForLoadState('load').catch(() => {}); await p.waitForTimeout(400);
  if (!(await p.isVisible('#welcome').catch(() => false))) return;
  for (const sel of ['#ob2 [data-focus=calm]', '#aboutNext', '#obBodySkip', '#obTrainNext']) {
    if (await p.isVisible(sel).catch(() => false)) { await p[tap](sel); await p.waitForTimeout(120); }
  }
  if (await p.isVisible('#welcomeName').catch(() => false)) await p.fill('#welcomeName', 'Test');
  if (await p.isVisible('#obDone').catch(() => false)) await p[tap]('#obDone');
  await p.waitForTimeout(200);
}
async function openCycle(p, { tap = 'click' } = {}) {
  await finishSignUp(p, { tap });
  await p[tap]('.tabs [data-tab=cycle]'); // its own tab for women who track periods (QK, 2026-12-06)
}
module.exports = { launch, chosen, NAMES, finishSignUp, openCycle };
