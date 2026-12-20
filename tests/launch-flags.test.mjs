// One build ID and the launch switches (department finding R2, 18 Dec 2026). Run: TZ=Asia/Dubai node tests/launch-flags.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { buildIdFrom, buildId, loadBuildId, BUILD_KEY, UNKNOWN, _reset } from '../js/build.js';
import { LAUNCH_FLAGS, LAUNCH_KEY, LAUNCH_NAMES, launchFlag, setLaunchFlag, launchState } from '../js/launch-flags.js';
import { MOVEMENT_FLAGS, setMoveFlag } from '../js/move-contract.js';
import * as U from '../js/usage.js';
import { framesFromSession } from '../js/diagnostics.js';

let fail = 0, n = 0;
const check = (name, ok, extra = '') => { n++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); if (!ok) fail++; };
const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
const root = new URL('..', import.meta.url);
const sw = readFileSync(new URL('sw.js', root), 'utf8');

/* ---------- One build ID ---------- */
const id = buildIdFrom(sw);
check('the build ID is read from the CACHE line in sw.js', /^shred-qk-v\d+$/.test(id || ''), id);
check('a file without a CACHE line gives no ID (never guessed)', buildIdFrom('const X = 1;') === null && buildIdFrom(null) === null);
// No second hand-kept copy: the only place a build number is written is sw.js.
const copies = readdirSync(new URL('js/', root)).filter(f => f.endsWith('.js') && /shred-qk-v\d+/.test(readFileSync(new URL('js/' + f, root), 'utf8')));
check('no app module holds its own copy of the build number', !copies.length, copies.join(' '));
const resp = (ok, text) => Promise.resolve({ ok, text: () => Promise.resolve(text) });
let st = mem();
_reset();
check('before anything is read, the ID is "unknown"', buildId(st) === UNKNOWN);
let got = await loadBuildId({ fetchFn: url => (url === 'sw.js' ? resp(true, sw) : resp(false, '')), storage: st });
check('website: read from sw.js and remembered', got === id && buildId(st) === id && st.getItem(BUILD_KEY) === id);
_reset(); st = mem();
got = await loadBuildId({ fetchFn: url => (url === 'sw.js' ? resp(false, 'not found') : resp(true, JSON.stringify({ build: id }))), storage: st });
check('native app (no sw.js): read from build.json', got === id);
_reset();
got = await loadBuildId({ fetchFn: () => Promise.reject(new Error('offline')), storage: st });
check('offline start: the last build this phone saw', got === id);
_reset();
got = await loadBuildId({ fetchFn: () => Promise.reject(new Error('offline')), storage: mem() });
check('offline first start: "unknown", not a guess', got === UNKNOWN);
_reset();
const bt = readFileSync(new URL('tools/build-native-web.mjs', root), 'utf8');
check('the native copy step stamps build.json from sw.js (not a second constant)', /buildIdFrom\(readFileSync\(root \+ 'sw\.js'/.test(bt) && /build\.json/.test(bt));
const diag = readFileSync(new URL('js/diagnostics.js', root), 'utf8'), app = readFileSync(new URL('js/app.js', root), 'utf8');
check('recordings and logged errors carry the build ID', (diag.match(/build: buildId\(\)/g) || []).length === 2 && typeof framesFromSession === 'function');
check('the diagnostics table and the error report show the build ID', /data-build>\$\{esc\(buildId\(\)\)\}/.test(app) && /exportErrors[^\n]*build: buildId\(\)/.test(app));
check('the app reads the build ID at start-up', /loadBuildId\(\)\.catch/.test(app));
const run = readFileSync(new URL('tools/study100k/run.mjs', root), 'utf8'), rep = readFileSync(new URL('tools/study100k/report.mjs', root), 'utf8');
check('the 100,000-person study records and reports the build ID', /buildIdFrom\(fs\.readFileSync\(path\.join\(root, 'sw\.js'\)/.test(run) && /build \$\{r\.progress\.build/.test(rep));

/* ---------- Launch switches ---------- */
check('default: every switch is on (the behaviour before the switches existed)', LAUNCH_FLAGS.usageEvents === true && LAUNCH_FLAGS.entryLinks === true && LAUNCH_FLAGS.scoringV2 === true);
// 21 Dec 2026: QK "Turn on everything" (20 Dec): this switch now ships ON; the checks follow the new default.
check('studioShell and shortPlan ship on, and a saved owner switch can still turn each off', LAUNCH_FLAGS.studioShell === true && LAUNCH_FLAGS.shortPlan === true && launchFlag('studioShell', mem()) === true && launchFlag('studioShell', mem({ [LAUNCH_KEY]: '{"studioShell":false}' })) === false && launchFlag('shortPlan', mem({ [LAUNCH_KEY]: '{"shortPlan":false}' })) === false);
check('3D rendering reuses the existing anatomy viewer switch', launchFlag('render3d', mem()) === MOVEMENT_FLAGS.anatomyViewer && LAUNCH_NAMES.includes('render3d') && !('render3d' in LAUNCH_FLAGS));
const s1 = mem(); setLaunchFlag('entryLinks', false, s1);
check('switches are independent: one off leaves the others on', launchFlag('entryLinks', s1) === false && launchFlag('usageEvents', s1) === true && launchFlag('scoringV2', s1) === true && launchFlag('render3d', s1) === MOVEMENT_FLAGS.anatomyViewer);
const s2 = mem(); setMoveFlag('anatomyViewer', false, s2);
check('3D off through its own switch shows in the launch list', launchState(s2).render3d === false && launchState(s2).usageEvents === true);
check('an unknown switch is off and cannot be set', launchFlag('nope', mem()) === false && (() => { try { setLaunchFlag('nope', true, mem()); return false; } catch { return true; } })());
check('a damaged saved value falls back to the shipped default', launchFlag('usageEvents', mem({ [LAUNCH_KEY]: '{bad' })) === true);
const lb = readFileSync(new URL('js/leaderboard.js', root), 'utf8');
check('scoring hook documented for js/leaderboard.js (not edited here)', /scoringV2/.test(readFileSync(new URL('js/launch-flags.js', root), 'utf8')) && typeof lb === 'string');

// usageEvents off: nothing new is counted, so nothing can be uploaded. On (default): unchanged.
const at = k => new Date(`${k}T10:00:00+04:00`).getTime();
let S = { prefs: {} };
check('usage counting on by default', U.track(S, 'home_open', { now: at('2026-12-14') }) === 1 && U.milestone(S, 'signup', at('2026-12-14')) === true);
const prev = globalThis.localStorage;
globalThis.localStorage = mem(); setLaunchFlag('usageEvents', false, globalThis.localStorage);
S = { prefs: {} }; U.setSharing(S, true, at('2026-12-13'), { uid: 'u' });
const r = [U.track(S, 'home_open', { now: at('2026-12-14') }), U.milestone(S, 'signup', at('2026-12-14')), U.homeVisit(S, { now: at('2026-12-14') }), U.quickStart(S, 'quiet', at('2026-12-14'))];
check('usageEvents off: no count, milestone, visit or quick start', r[0] === 0 && r[1] === false && r[2] === 0 && r[3] === false && !Object.keys(S.measure.days || {}).length && !S.measure.milestones);
check('usageEvents off: nothing to upload', U.uploadRows(S, { uid: 'u', now: at('2026-12-20') }).length === 0 && U.milestoneRows(S, { uid: 'u' }).length === 0);
setLaunchFlag('usageEvents', true, globalThis.localStorage);
check('switched back on: counting resumes', U.track(S, 'home_open', { now: at('2026-12-15') }) === 1);
globalThis.localStorage = prev;
const eu = readFileSync(new URL('js/entry-ui.js', root), 'utf8');
// 19 Dec 2026 (follow-up Phase 6): note() now spans several lines (one event per decision); the check still requires
// the links-off return to come before ACQ.begin, with nothing but the try's own setup between them.
// 18 Dec 2026: the v300 audit (Phase 3) records the shared quick start (lifecycle) even with links off;
// acquisition events still stop before ACQ.begin, which is what this checks.
check('entryLinks off: no preview, no invitation, no acquisition events, address bar still cleaned', /if \(linksOn\(\)\) showPreview/.test(eu) && /if \(!ctx \|\| !linksOn\(\)\) return false/.test(eu) && /function scan\(\) \{\n  if \(!linksOn\(\)\) return;/.test(eu) && /const note = r => \{\s*started\(r\); if \(!linksOn\(\)\) \{ ctx\.persist\(\); return; \}\s*try \{[^}]*?ACQ\.begin/.test(eu) && eu.indexOf('history.replaceState') < eu.indexOf('if (linksOn()) showPreview'));
// 18 Dec 2026: scoringV2 is now wired into SCORING.ruleFor (integration merge).
{ const { SCORING } = await import('../js/leaderboard.js'); const p2 = globalThis.localStorage; globalThis.localStorage = mem();
  const S2 = { flags: { scoringV2From: '2026-12-14' } }, ws2 = new Date('2026-12-16T12:00:00+04:00').getTime();
  const on = SCORING.ruleFor(S2, ws2); setLaunchFlag('scoringV2', false, globalThis.localStorage); const off = SCORING.ruleFor(S2, ws2);
  check('scoringV2 off forces v1 even with a v2 start date; on keeps the date in charge', on === 'v2' && off === 'v1'); globalThis.localStorage = p2; }
const doc = readFileSync(new URL('docs/launch/flags.md', root), 'utf8');
check('docs/launch/flags.md covers the build ID and every switch with a rollback', ['usageEvents', 'entryLinks', 'scoringV2', 'render3d', 'anatomyViewer', 'sw.js'].every(w => doc.includes(w)) && (doc.match(/Roll back/g) || []).length >= 4);

if (fail) { console.log(`${fail} FAILED of ${n}`); process.exit(1); }
console.log(`launch-flags: all ${n} pass`);
