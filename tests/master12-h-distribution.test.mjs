/**
 * Master brief 23 Dec 2026, section 12 case H: distribution and privacy. STATIC checks only.
 *
 * Nothing is built, served, installed or deployed here. Each check reads a source file and reports file and line:
 *   tools/build-native-web.mjs   the list of files copied into www/ (the native app's web package)
 *   privacy.html, docs/PRIVACY-POLICY.md   the policy page and its source (placeholders are listed, never filled in)
 *   sw.js                        the offline precache list
 *   index.html, js/app.js        the links that open the policy from sign-up and Settings
 *   .github/workflows/*.yml, package.json, package-lock.json   how CI installs, tests and promotes
 *
 * What this cannot show (needs a person, a device or the real build): opening the policy offline inside the built
 * app, export, erasure, backup, logout and stale caches on a phone, and whether a CI run really passes.
 * A GAP stays failing until the source changes. No legal detail is invented anywhere in this file.
 *
 * Run: TZ=Asia/Dubai node tests/master12-h-distribution.test.mjs   (and again with TZ=Asia/Karachi)
 * Prints PASS|GAP  <id>  <title>; exits 1 when any check is a GAP.
 */
import { readFileSync, existsSync, readdirSync } from 'node:fs';

let gaps = 0, count = 0;
function check(id, title, pass, observed) {
  count++; if (!pass) gaps++;
  console.log((pass ? 'PASS ' : 'GAP  ') + id + '  ' + title);
  if (!pass) console.log('     observed: ' + JSON.stringify(observed)?.slice(0, 1400));
}
const info = (id, text) => console.log('INFO ' + id + '  ' + text);
console.log('master12 H · distribution and privacy (static) · ' + Intl.DateTimeFormat().resolvedOptions().timeZone);

const root = new URL('..', import.meta.url).pathname;
const read = f => readFileSync(root + f, 'utf8');
const lineOf = (text, needle) => { const i = typeof needle === 'string' ? text.indexOf(needle) : text.search(needle); return i < 0 ? null : text.slice(0, i).split('\n').length; };
const linesOf = (text, re) => text.split('\n').map((l, i) => (re.test(l) ? i + 1 : 0)).filter(Boolean);

/* ---------- 1. The native web package ---------- */
const build = read('tools/build-native-web.mjs');
const itemsSrc = build.match(/const items = (\[[^\]]+\])/)?.[1] || '[]', items = JSON.parse(itemsSrc.replace(/'/g, '"')), itemsLine = lineOf(build, 'const items = ');
check('H01', 'tools/build-native-web.mjs copies privacy.html into www/', items.includes('privacy.html'), { file: 'tools/build-native-web.mjs', line: itemsLine, items });
{
  // Every local page the app links to (href="x.html") must be in the package, or the link opens a blank page in the app.
  const index = read('index.html'), pages = [...new Set([...index.matchAll(/href="([a-z0-9_-]+\.html)(?:#[^"]*)?"/g)].map(m => m[1]))];
  const frames = [...new Set([...read('js/app.js').matchAll(/\.src = '([a-z0-9_-]+\.html)(?:#[^']*)?'/g)].map(m => m[1]))];
  const wanted = [...new Set([...pages, ...frames])], missing = wanted.filter(p => !items.includes(p));
  check('H01b', 'every page index.html or js/app.js opens is in the package list', missing.length === 0, { linked: wanted, missing, whereLinked: Object.fromEntries(missing.map(p => [p, linesOf(index, new RegExp(`href="${p.replace('.', '\\.')}`)).map(n => 'index.html:' + n)])) });
  check('H01c', 'control: the app shell itself is in the package list (index.html, coach.html, js, css)', ['index.html', 'coach.html', 'js', 'css'].every(x => items.includes(x)), { items });
}

/* ---------- 2. The policy opens from sign-up and from Settings ---------- */
{
  const index = read('index.html'), app = read('js/app.js');
  const signup = lineOf(index, 'id="obPrivacyLink"'), settings = lineOf(index, 'id="privacyLink"'), frame = lineOf(index, 'id="privacyFrame"'), handler = lineOf(app, "f.src = 'privacy.html#in-app'");
  check('H02', 'sign-up and Settings both link to the policy, opened in an in-app sheet (so typed sign-up answers are kept)', !!signup && !!settings && !!frame && !!handler && /id="obPrivacyLink" data-privacy|data-privacy[^>]*id="obPrivacyLink"/.test(index) && /id="privacyLink" data-privacy|data-privacy[^>]*id="privacyLink"/.test(index),
    { signup: 'index.html:' + signup, settings: 'index.html:' + settings, frame: 'index.html:' + frame, handler: 'js/app.js:' + handler });
}

/* ---------- 3. Offline: the service worker keeps the policy ---------- */
{
  const sw = read('sw.js'), at = lineOf(sw, /^\s*'privacy\.html',?\s*$/m);
  check('H03', 'sw.js precaches privacy.html (the website copy opens offline)', !!at, { file: 'sw.js', line: at });
  info('H03b', 'the native app ships no service worker (tools/build-native-web.mjs leaves sw.js out), so offline there depends on H01 alone.');
}

/* ---------- 4. Placeholders in the policy ---------- */
const PLACEHOLDER = /\[[A-Z][A-Z0-9 /'’,:-]{2,}[^\]]*\]/g;
const placeholders = file => {
  const text = read(file), out = new Map();
  text.split('\n').forEach((l, i) => { for (const m of l.matchAll(PLACEHOLDER)) { const k = m[0].length > 70 ? m[0].slice(0, 67) + '…]' : m[0]; if (!out.has(k)) out.set(k, []); out.get(k).push(i + 1); } });
  return [...out].map(([text, lines]) => ({ text, lines }));
};
{
  const page = placeholders('privacy.html');
  check('H04', 'privacy.html has no unfilled placeholders', page.length === 0, { file: 'privacy.html', distinct: page.length, total: page.reduce((n, p) => n + p.lines.length, 0), placeholders: page.map(p => `${p.text} (line ${p.lines.join(', ')})`) });
  if (page.length) for (const p of page) console.log(`     privacy.html:${p.lines.join(',')}  ${p.text}`);
  const srcFile = 'docs/PRIVACY-POLICY.md';
  if (existsSync(root + srcFile)) {
    const doc = placeholders(srcFile).filter(p => p.text !== '[BRACKETS]'); // "[BRACKETS]" is the draft's own note about its placeholders
    check('H04b', 'the policy source (docs/PRIVACY-POLICY.md) has no unfilled placeholders', doc.length === 0, { file: srcFile, distinct: doc.length, placeholders: doc.map(p => `${p.text} (line ${p.lines.join(', ')})`) });
  } else info('H04b', 'docs/PRIVACY-POLICY.md not found');
  // Negative control for the pattern: ordinary bracketed words in the page are not counted.
  check('H04c', 'control: the placeholder pattern ignores ordinary text', !'see the list [below] and [J] and [1]'.match(PLACEHOLDER) && !!'[CONTACT EMAIL]'.match(PLACEHOLDER), {});
  const draft = lineOf(read('privacy.html'), /draft|for compliance review/i);
  info('H04d', draft ? `privacy.html line ${draft} still carries draft wording.` : 'privacy.html carries no "draft" banner: with the placeholders above, a reader is not told it is unfinished.');
}

/* ---------- 5. CI: locked install, compatible browser, promotion blocked on failure, named source ---------- */
{
  const dir = '.github/workflows/', files = existsSync(root + dir) ? readdirSync(root + dir).filter(f => /\.ya?ml$/.test(f)) : [];
  const deployFile = files.find(f => /deploy-pages@/.test(read(dir + f))) || null, yml = deployFile ? read(dir + deployFile) : '', at = s => lineOf(yml, s);
  check('H05', 'a deploy workflow exists', !!deployFile, { files });
  const pkg = JSON.parse(read('package.json')), lockHas = existsSync(root + 'package-lock.json');
  const ci = linesOf(yml, /\bnpm ci\b/), install = linesOf(yml, /\bnpm install\b/);
  check('H06', 'CI installs from the lockfile (npm ci) before it tests', lockHas && ci.length > 0 && install.length === 0,
    { file: dir + deployFile, lockfilePresent: lockHas, npmCiLines: ci, npmInstallLines: install, npmTestLine: at('run: npm test'), note: 'the deploy job runs "npm test" with no install step; the browser job uses "npm install --no-save playwright@…", which ignores package-lock.json' });
  const pinned = yml.match(/playwright@([\d.]+)/)?.[1] || null, locked = lockHas ? JSON.parse(read('package-lock.json')).packages?.['node_modules/playwright']?.version || null : null;
  check('H07', 'the browser driver CI installs is the version in package.json and the lockfile', !!locked && (pinned === null ? ci.length > 0 : pinned === locked) && pkg.devDependencies?.playwright === locked,
    { ciInstalls: pinned, ciLine: at('playwright@'), lockfile: locked, packageJson: pkg.devDependencies?.playwright });
  // Promotion blocked on test failure: in the deploy job, the test step comes before the upload and deploy steps.
  const tTest = at('run: npm test'), tUpload = at('upload-pages-artifact'), tDeploy = at('deploy-pages@');
  check('H08', 'the deploy job runs the tests before it uploads or deploys (a failing test stops the release)', !!tTest && !!tUpload && !!tDeploy && tTest < tUpload && tUpload < tDeploy && !/continue-on-error:\s*true/.test(yml), { file: dir + deployFile, test: tTest, upload: tUpload, deploy: tDeploy });
  // Required browser tests: a separate job the deploy does not wait for.
  const e2eJob = at(/^ {2}e2e:/m), needs = linesOf(yml, /^\s+needs:/);
  check('H09', 'the browser test job must pass before deploy (deploy "needs" it)', needs.length > 0, { file: dir + deployFile, e2eJobLine: e2eJob, needsLines: needs, comment: yml.split('\n')[e2eJob] ?.trim() });
  // Does the test step the deploy relies on run at all without an install? tools/run-tests.mjs exits 1 when the
  // browser is missing, and package.json "test" runs unit then browser suites.
  const runner = read('tools/run-tests.mjs'), exits1 = /process\.exit\(results\.some\(r => r\.code !== 0\) \? 1 : 0\)/.test(runner) && /code: null/.test(runner);
  const testScript = pkg.scripts?.test || '', deployInstalls = (() => { const job = yml.slice(yml.indexOf('  deploy:'), e2eJob ? yml.split('\n').slice(0, e2eJob - 1).join('\n').length : undefined); return /npm (ci|install)|playwright install/.test(job); })();
  check('H10', 'the deploy job\'s "npm test" can pass as written (it installs what the tests need)', !(exits1 && /test:e2e/.test(testScript)) || deployInstalls,
    { file: dir + deployFile, line: tTest, packageJsonTest: testScript, deployJobInstalls: deployInstalls, note: 'tools/run-tests.mjs lists the browser suites as NOT RUN and exits 1 when Playwright or Chromium is missing; the deploy job installs neither. Read from source only: confirm against a real run.' });
  // The intended source branch is named.
  const branch = yml.match(/push:\s*\n\s*branches:\s*\[([^\]]+)\]/)?.[1]?.trim() || null;
  check('H11', 'the deploy workflow names its source branch', !!branch, { file: dir + deployFile, line: at('branches:'), branch });
  info('H11b', `source branch named: ${branch} (${dir + deployFile}:${at('branches:')}). "workflow_dispatch" at line ${at('workflow_dispatch')} also lets a person start it by hand from a branch they choose. Whether "${branch}" is the intended release source is a decision for a person; the brief's candidate branches are claude/five-star and claude/integrate.`);
  const node = yml.match(/node-version:\s*(\S+)/)?.[1] || null;
  info('H11c', `CI Node version: ${node} (${dir + deployFile}:${at('node-version')}); package.json engines: ${JSON.stringify(pkg.engines || null)}. This run: ${process.version}.`);
  // Negative control: the checks read the real file (a workflow with npm ci and needs would pass H06 and H09).
  const good = 'jobs:\n  deploy:\n    needs: e2e\n    steps:\n      - run: npm ci\n      - run: npm test\n';
  check('H12', 'control: the same patterns accept a workflow that uses npm ci and needs', linesOf(good, /\bnpm ci\b/).length === 1 && linesOf(good, /^\s+needs:/).length === 1, {});
}

console.log(`\nmaster12 H: ${count - gaps} PASS, ${gaps} GAP of ${count}`);
process.exit(gaps ? 1 : 0);
