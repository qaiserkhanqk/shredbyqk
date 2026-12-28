// First open (25 Dec 2026): the standing rules of the small start file, checked without a browser.
// Run: node tests/first-open.test.mjs      The browser side is tests/first-open-ui.cjs.
//
// js/first-open.js is only worth having while it stays small and harmless: it runs before the app, for a new person,
// on a phone that has downloaded nothing yet. These checks fail if someone makes it import something large, lets it
// save or send anything, moves it below the app in index.html, or stops asking for its files ahead of the app.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
let fails = 0, n = 0; const check = (name, ok, got) => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `  — ${String(got ?? '').slice(0, 400)}`}`); if (!ok) fails++; };

// Every file the start file needs before it can run: itself and all it imports, however deep.
const closure = new Map();
(function walk(rel) {
  if (closure.has(rel)) return; const src = read(rel); closure.set(rel, src);
  for (const m of src.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]/gm)) walk(path.posix.join(path.posix.dirname(rel), m[1] || m[2]));
})('js/first-open.js');
const files = [...closure.keys()].sort();
const gz = files.reduce((t, f) => t + zlib.gzipSync(closure.get(f)).length, 0);
const html = read('index.html'), app = read('js/app.js'), fo = closure.get('js/first-open.js'), sw = read('sw.js');

// Size. 25 Dec 2026: eight files, 27 KB compressed as committed (less once the published copy drops the comments).
// The limits leave room for comments, not for a new import.
check('the start file needs at most 8 files', files.length <= 8, files.join(' '));
check('…and at most 32 KB as committed (compressed)', gz <= 32 * 1024, `${gz} bytes: ${files.map(f => `${f} ${zlib.gzipSync(closure.get(f)).length}`).join(', ')}`);
for (const big of ['js/app.js', 'js/store.js', 'js/usage.js', 'js/nutrition.js', 'js/food.js', 'js/rehab.js', 'js/programs.js', 'js/entry-ui.js'])
  check(`it does not import ${big}`, !files.includes(big));
check('no import() inside it either (nothing fetched behind the first tap)', !/\bimport\s*\(/.test(fo.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')));

// Harmless: it reads two keys to see whether the person is new, and never writes, sends or decides.
const code = fo.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
check('it never writes to the phone\'s storage', !/\.setItem\s*\(|\.removeItem\s*\(|indexedDB|\.clear\s*\(/.test(code));
check('it never sends anything', !/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|navigator\.serviceWorker/.test(code));
check('it reads only "is anything saved": the app record and the sign-up draft', JSON.stringify([...new Set([...code.matchAll(/getItem\('([^']+)'\)/g)].map(m => m[1]))].sort()) === JSON.stringify(['shred_qk_v1', 'shred_signup_draft']), [...code.matchAll(/getItem\('([^']+)'\)/g)].map(m => m[1]).join());
check('those two keys are the ones the app uses', /const KEY = 'shred_qk_v1'/.test(read('js/store.js')) && /const OB_DRAFT_KEY = 'shred_signup_draft'/.test(app));
check('a link to a particular place is left to the app (only the look may be in the address)', /q\.delete\('qkTheme'\)/.test(code) && /!\[\.\.\.q\.keys\(\)\]\.length && !location\.hash/.test(code));
check('it holds taps only inside the Welcome screen, and lets go when the app takes over', /\$\('#welcome'\)\.addEventListener\('click', hold, true\)/.test(code) && /\$\('#welcome'\)\.removeEventListener\('click', hold, true\)/.test(code));
const wait = /export const WAIT_TEXT = '([^']+)'/.exec(fo)?.[1] || '';
check('the waiting line is plain words', wait.length > 10 && !/accurate|validated|diagnos|treat|cure|unlock|elevate|revolutionis|game-changer/i.test(wait) && !/[—–]/.test(wait), wait);

// A returning person: Welcome comes off early by the same test the app uses, and the app can put it back.
// 27 Dec 2026 (safety brief, phase 6): both now read ONE rule, hasJoined in js/signup-about.js. A name typed on the first
// question is saved at once, so "a name is enough" let someone who closed half-way into an empty Home with no plan.
{ const J = (await import('../js/signup-about.js')).hasJoined, p = (profile, o = {}) => J({ profile, ...o });
  check('"has joined" is one rule, read by the app and by the start file', /const joined = \(\) => hasJoined\(S\);/.test(app) && /return joinedRule\(JSON\.parse\(localStorage\.getItem\('shred_qk_v1'\)/.test(code));
  check('joined: the short sign-up\'s mark, or an older member\'s name', p({ signedUp: true }) && p({ name: 'Sana' }) && p({ name: 'Sana', aboutDone: true, startedAt: 1 }) && p({ name: 'Sana', aboutDone: true }, { sessions: [{ at: 1 }] }));
  check('not joined: nobody, or only the first question answered', !J(null) && !p({}) && !p({ name: 'Sana', aboutDone: true }) && !p({ aboutDone: true })); }
check('the app puts Welcome back where it decides the person has not joined', /\} else \{ try \{ globalThis\.__firstOpen\?\.notJoined\(\); \} catch \{\} \}/.test(app) && app.indexOf('globalThis.__firstOpen?.notJoined()') > app.indexOf('const joined = () =>') && app.indexOf('globalThis.__firstOpen?.notJoined()') < app.indexOf("location.hash === '#calm'"));
check('an unreadable record leaves the page as written', /catch \{ return false; \} \/\/ unreadable or blocked/.test(fo));

// One copy of the About step: the app imports it and no longer has its own.
check('js/app.js uses the shared About step', /import \{ about, ageBandOf, renderAbout, bindAbout, aboutReady, drawRoutes \} from '\.\/signup-about\.js'/.test(app) && /bindAbout\(\{ onCycleSetup:/.test(app));
check('…and has no second copy of it', !/^const about = \{\};/m.test(app) && !/^function renderAbout\(/m.test(app) && !/\$\('#aboutYou'\)\.onclick\s*=/.test(app));
const sa = closure.get('js/signup-about.js') || '';
check('the shared step keeps the under-13 rule and wording from js/person.js', /PERSON\.readAge\(/.test(sa) && /PERSON\.UNDER13_TEXT/.test(sa) && !/under 13|Under 13/.test(sa.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')));
check('"Next" is checked by one copy of the rule, from js/person.js, in the app and before it', /export function aboutReady\(/.test(sa) && /PERSON\.aboutMissing\(/.test(sa) && /PERSON\.ABOUT_NEED\[miss\]/.test(sa) && !/PERSON\.aboutMissing\(/.test(app) && /if \(!aboutReady\(S\.profile\.aboutDone \? S\.profile\.gender : null\)\) return;/.test(app) && /if \(!aboutReady\(\)\) return;/.test(code));
check('the "main focus" choices are drawn by one copy, from js/signup-draft.js', /export function drawRoutes\(/.test(sa) && /ROUTES\.map\(/.test(sa) && /^function drawObAreas\(\) \{ drawRoutes\(\); \}/m.test(app) && !/OB_ROUTE_AREA/.test(app));
check('before the app, "Next" goes on only on the short sign-up (the app\'s own switch)', /launchFlag\('shortPlan'\) === true/.test(code) && /const shortPlan = \(\) => \{ try \{ return launchFlag\('shortPlan'\); \}/.test(app) && /if \(!shortPath\(\)\) return holdButton\(\$\('#aboutNext'\)\);/.test(code));
check('…and what is asked still comes from js/onboarding.js', /personalise\(\{ gender: about\.gender, age: about\.age/.test(sa) && /chips\('gender', GENDERS\)/.test(sa));

// Order and hand-over.
const iFo = html.indexOf('<script type="module" src="js/first-open.js"></script>'), iApp = html.indexOf('<script type="module" src="js/app.js"></script>');
check('index.html runs the start file before the app', iFo > 0 && iApp > iFo, `${iFo} ${iApp}`);
const pre = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(m => m[1]).sort();
check('index.html asks for exactly the start file\'s files ahead of the app', JSON.stringify(pre) === JSON.stringify(files), `asked: ${pre.join(' ')} · needed: ${files.join(' ')}`);
const iTake = app.indexOf('globalThis.__firstOpen?.takeOver()'), iBoot = app.indexOf('globalThis.__shredGuard?.booted();');
check('the app takes over as its last step before it reports "started"', iTake > 0 && iBoot > iTake && app.slice(iTake, iBoot).split('\n').length <= 3, `${iTake} ${iBoot}`);
check('a failed hand-over cannot stop the app from starting', /try \{ globalThis\.__firstOpen\?\.takeOver\(\); \} catch/.test(app));
check('the app\'s own buttons replace the early ones (plain assignments, so there is one handler)', /\$\('#obMake'\)\.onclick = beginSignUp;/.test(app) && /\$\('#obExplore'\)\.onclick = \(\) =>/.test(app) && /\$\('#obMake'\)\.onclick = \(\) =>/.test(code) && /\$\('#obExplore'\)\.onclick = \(\) =>/.test(code));
check('the offline build lists the two new files', /'js\/first-open\.js'/.test(sw) && /'js\/signup-about\.js'/.test(sw));

// The look: one copy of "which stylesheets", used early and by the app.
const shell = closure.get('js/studio-shell.js') || '';
check('the early look and the app\'s look are the same code', /export function studioLook\(/.test(shell) && /\n  studioLook\(doc\);/.test(shell) && (shell.match(/l\.href = 'css\/studio\.css'/g) || []).length === 1);

console.log(fails ? `first-open: ${fails} FAILED of ${n}` : `first-open: all ${n} pass`);
process.exit(fails ? 1 : 0);
