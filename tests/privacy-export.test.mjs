// Safety and privacy build-out (22 Dec 2026): what the backup file ("Save backup file") holds, read against the app's
// own inventory (js/owner.js). Before this, the file held the app state only: records the app keeps in their own
// storage keys (Performance Lab athletes, the last pulse readings, the tracker comparison log) were deleted by
// "Delete all my data" and counted as the owner's, but were missing from the file the person was told to keep.
// The browser side (real buttons, a real download) is tests/privacy-delete-export.cjs.
// Run: node tests/privacy-export.test.mjs
import fs from 'node:fs';
import * as O from '../js/owner.js';

let pass = 0, fail = 0;
const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${String(got).slice(0, 400)}`}`); };
const fakeLs = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), get length() { return m.size; }, key: i => [...m.keys()][i] ?? null, _m: m }; };

const ls = fakeLs({ shred_perflab_v1: JSON.stringify({ athletes: [{ id: 'a1', name: 'Synthetic Athlete' }] }), pulseLogs: '[{"bpm":61}]', shred_flags_v1: '{"x":1}', qk_lock_v1: 'secret-setting', shred_qk_v1: '{"sessions":[]}', shred_qk_v1_real: '{"sessions":[1]}', shred_signup_draft: '' });
const got = O.exportOutside(ls);
ok('the personal records kept outside the app state are collected', got.shred_perflab_v1?.includes('Synthetic Athlete') && got.pulseLogs === '[{"bpm":61}]', JSON.stringify(got));
ok('settings, switches and the lock are not', !('shred_flags_v1' in got) && !('qk_lock_v1' in got) && !('shred_qk_v1' in got));
ok('the second copy of the state kept during an owner preview is not (it is the state again)', !('shred_qk_v1_real' in got));
ok('an empty value is left out', !('shred_signup_draft' in got));
ok('every key collected is a personal key of the inventory', Object.keys(got).every(k => O.STORES.personal.includes(k)));
ok('nothing to collect gives undefined (the backup file keeps its old shape)', O.exportOutside(fakeLs({ shred_flags_v1: '{}' })) === undefined);

// Putting them back on restore: only inventory keys, only text.
const to = fakeLs({ pulseLogs: 'old' });
const n = O.restoreOutside(to, { shred_perflab_v1: '{"athletes":[]}', pulseLogs: '[1]', qk_lock_v1: 'x', shred_flags_v1: '{"all":true}', __proto__: 'x', shred_qk_v1: '{}', qk_trackcompare_log: { not: 'text' } });
ok('restore writes the personal keys back', to.getItem('shred_perflab_v1') === '{"athletes":[]}' && to.getItem('pulseLogs') === '[1]' && n === 2, n);
ok('…and refuses anything else a crafted file names (switches, the lock, the state itself)', to.getItem('qk_lock_v1') === null && to.getItem('shred_flags_v1') === null && to.getItem('shred_qk_v1') === null);
ok('…and anything that is not text', to.getItem('qk_trackcompare_log') === null);
ok('restore with nothing extra is a no-op', O.restoreOutside(fakeLs(), undefined) === 0 && O.restoreOutside(fakeLs(), 'x') === 0 && O.restoreOutside(fakeLs(), []) === 0);

// The app uses them (source check: the two call sites are small and must stay).
const app = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
ok('the backup file includes them', /const backupData = \(\) => \(\{[^\n]*otherRecords: owner\.exportOutside\(localStorage\)/.test(app));
// 23 Dec 2026 (build 2, backend), deliberate: restore moved out of js/app.js into js/backup-file.js (which separates the
// wrapper from the app state, behaviour-tested in tests/backup-file.test.mjs) and js/backup-ui.js (which puts the other
// records back). The same two facts are checked where they now live.
const bkFile = fs.readFileSync(new URL('../js/backup-file.js', import.meta.url), 'utf8'), bkUi = fs.readFileSync(new URL('../js/backup-ui.js', import.meta.url), 'utf8');
ok('restore puts them back and never stores the wrapper inside the app state', /const \{ otherRecords, photos, backupMeta, _rev, _parent, \.\.\.state \} = data;/.test(bkFile) && /owner\.restoreOutside\(localStorage, /.test(bkUi));
{ const { clean } = await import('../js/backup-file.js'); const got = clean({ sessions: [], profile: {}, otherRecords: { shred_x: 'y' }, backupMeta: { v: 2 } });
  ok('…run for real: the wrapper is not in the state, and comes back separately', got.state.otherRecords === undefined && got.state.backupMeta === undefined && got.other?.shred_x === 'y', Object.keys(got.state)); }
ok('the backup leaves the sign-in tokens out', /const backupData = \(\) => \(\{ \.\.\.S, cloud: S\.cloud \? \{ \.\.\.S\.cloud, session: undefined \} : S\.cloud,/.test(app));
ok('the backup still leaves Apple Health readings out', /outside: undefined/.test(app));

console.log(fail ? `privacy-export: ${fail} of ${pass + fail} FAILED` : `privacy-export: all ${pass} pass`); process.exit(fail ? 1 : 0);
