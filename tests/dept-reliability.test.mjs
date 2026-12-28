// Department check: reliability and operability (launch department audit, 17 Dec 2026;
// docs/launch/department-checks.md). Low storage: a save the phone refuses (storage full) must be reported to the
// caller, so the screen can say so, instead of being dropped with only a console warning. Also pins the offline
// shell's install rule (all or nothing) and the separate rollback switches that exist today.
// Run: TZ=Asia/Dubai node tests/dept-reliability.test.mjs
import fs from 'node:fs';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${!c && d ? '  — ' + JSON.stringify(d) : ''}`); };
const read = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
const store = await import('../js/store.js');
ok('a normal save reports success', store.save({ sessions: [{ at: 1 }] }) === true);
ok('…and the data reads back', store.load().sessions.length === 1);
globalThis.localStorage.setItem = () => { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e; };
ok('storage full: save reports failure instead of hiding it', store.save({ sessions: [{ at: 1 }, { at: 2 }] }) === false);
ok('…and the last good copy is still there', store.load().sessions.length === 1);
const app = read('js/app.js');
// 17 Dec 2026: persist now keeps the save result (const saved = store.save(S)) so sign-up can return it; same warning.
// 22 Dec 2026: the warning is now a notice that stays until closed (REL.saveNotice, js/reliability.js) instead of a
// 2.6 s toast, with a comment line in between; the check is the same: a failed save is said once a session.
ok('the app tells the person when a save fails (persist)', /const saved = store\.save\(S\);[\s\S]{0,400}if \(!saved && !saveWarned\) \{ saveWarned = true; try \{ REL\.saveNotice\(/.test(app) && /export function saveNotice/.test(read('js/reliability.js')));
// 20 Dec 2026 (store-overwrite.md): a restore now replaces the stored state outright (store.save(data, { replace: true })),
// never merging the backup with what another window saved; the "not Restored" rule is unchanged.
// 23 Dec 2026 (build 2, backend), deliberate: restore moved from js/app.js to js/backup-ui.js. The rule is unchanged and
// is checked where it now lives: a failed save says so, returns, and the "Restored" words come only after it.
{ const ui = read('js/backup-ui.js'), at = ui.indexOf("if (!ctx.store.save(got.data.state, { replace: true })) {"), line = at < 0 ? '' : ui.slice(at, ui.indexOf('\n', at));
  ok('a restore that cannot be saved does not say "Restored"', at > 0 && /Couldn\\'t restore/.test(line) && /return; \}$/.test(line) && !/Restored/.test(line) && ui.indexOf('Restored', at + line.length) > at && !/Restored/.test(ui.slice(ui.lastIndexOf('export async function restore', at), at)), line.slice(0, 200)); }
// Offline shell: install is all or nothing (cache.addAll), so a missing asset keeps the previous version working.
const sw = read('sw.js');
// 22 Dec 2026 (docs/roadmap/reliability.md): install no longer uses cache.addAll (it read through the browser's own
// cache) and no longer takes over a running page by itself. It is still all or nothing: every file is fetched fresh
// and the copy is written only when all arrived; tests/sw-update.test.mjs runs that for real. The keep-list gained
// the worker's own side caches, so the pattern stops after the first name.
ok('the offline shell installs all or nothing (every file fetched, then written)', /self\.addEventListener\('install', e => e\.waitUntil\(fresh\(\)\.then\(store\)/.test(sw) && /await Promise\.all\(Array\.from\(\{ length: 12 \}, one\)\)/.test(sw) && !/addAll\(/.test(sw));
ok('downloaded Quran audio survives an update', /KEEP = \['shred-quran-audio'[,\]]/.test(sw));
// Independent switches that exist today (each off by default). Scoring has its own rules version on every upload.
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"). Was: off by default.
ok('organ views have their own switch, on', /ORGAN_FLAGS = Object\.freeze\(\{ organViews: true \}\)/.test(read('js/organs.js')));
// 18 Dec 2026, deliberate change: QK switched every feature on ("switch on each and every feature of the app"). Was: off by default.
ok('weekly asks have their own switch, on', /ASK_FLAGS = Object\.freeze\(\{ weekly: true \}\)/.test(read('js/askbudget.js')));
ok('every uploaded score row names its rules version', /rules_version: RULES_VERSION/.test(read('js/scoresync.js')));
console.log(fail ? `dept-reliability: ${fail} of ${pass + fail} FAILED` : `dept-reliability: all ${pass} pass`);
process.exit(fail ? 1 : 0);
