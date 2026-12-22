// Inventory guard for js/owner.js (follow-up brief PHASE 1, 19 Dec 2026): every key the app writes on S, and every
// storage name it uses outside S, must be classified on purpose. At run time anything unclassified already counts as
// personal (so nothing leaks); this test makes a new key fail here until someone decides, so the app does not become
// over-protective by accident either, and so the inventory in the report stays true.
// Run: node tests/owner-inventory.test.mjs
import fs from 'fs';
import path from 'path';
import * as O from '../js/owner.js';
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${String(got).slice(0, 400)}`}`); };
const ROOT = new URL('..', import.meta.url).pathname;
const files = []; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } })(path.join(ROOT, 'js'));
const appFiles = files.filter(f => !/[\\/]coach[^\\/]*\.js$/.test(f)); // coach.html's own state is not the client's S

// 1. Keys of S: anything the app assigns, appends to or deletes (S.x =, S.x ||=, S.x.push(, delete S.x), plus the
//    blank store (js/store.js) and what a real first start writes (tests/fixtures/owner/owner-fresh-boot.json).
const keys = new Map();
const re = /(?<![\w$])(?:[\w$]+\.)?S(?:\(\))?\??\.([A-Za-z_$][\w$]*)\s*(?:\|\|=|\?\?=|=(?![=>])|\.push\(|\.unshift\(|\.splice\()|\bdelete\s+(?:[\w$]+\.)?S\.([A-Za-z_$][\w$]*)/g;
for (const f of appFiles) { const s = fs.readFileSync(f, 'utf8'); let m; while ((m = re.exec(s))) { const k = m[1] || m[2]; if (!keys.has(k)) keys.set(k, new Set()); keys.get(k).add(path.relative(ROOT, f)); } }
const fresh = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/owner/owner-fresh-boot.json'), 'utf8'));
for (const k of [...Object.keys(fresh), 'profile', 'sessions', 'scans', 'checkins', 'coachPhoto', 'plan']) if (!keys.has(k)) keys.set(k, new Set(['store/boot']));
const personal = new Set(Object.values(O.PERSONAL).flat()), harmless = new Set(Object.keys(O.HARMLESS));
const unclassified = [...keys.keys()].filter(k => !personal.has(k) && !harmless.has(k));
ok(`every key of S the app writes (${keys.size}) is classified as personal or harmless`, !unclassified.length, unclassified.map(k => `${k} (${[...keys.get(k)].join(', ')})`).join('; '));
const both = [...personal].filter(k => harmless.has(k));
ok('no key is both personal and harmless', !both.length, both.join(', '));
// Every personal key, holding one record and nothing else, keeps the phone with its owner.
const lone = [...personal].filter(k => O.check({ ownerUid: 'uid-a', [k]: k === 'profile' ? { age: 30 } : [{ at: 1, note: 'x' }] }, 'uid-b') !== 'other');
ok(`every personal key (${personal.size}) alone keeps the phone with its owner`, !lone.length, lone.join(', '));
const loneObj = [...personal].filter(k => k !== 'profile' && O.check({ ownerUid: 'uid-a', [k]: { note: 'x' } }, 'uid-b') !== 'other');
ok('…also when it is an object rather than a list', !loneObj.length, loneObj.join(', '));
ok('an unknown new key counts as personal (fails safe)', O.check({ ownerUid: 'uid-a', someNewDepartment: [{ at: 1, v: 2 }] }, 'uid-b') === 'other');
ok('a harmless key alone does not', [...harmless].every(k => O.check({ ownerUid: 'uid-a', [k]: { note: 'x' } }, 'uid-b') === 'ok'));

// 2. Storage names outside S (localStorage keys, IndexedDB databases and the like).
const names = new Map();
const nre = /['"`](shred[_-][A-Za-z0-9_-]+:?|qk_[A-Za-z0-9_]+:?|pulseLogs?)['"`$]/g;
for (const f of appFiles) { const s = fs.readFileSync(f, 'utf8'); let m; while ((m = nre.exec(s))) { const n = m[1]; if (!names.has(n)) names.set(n, new Set()); names.get(n).add(path.relative(ROOT, f)); } }
const classifiedNames = new Set(Object.values(O.STORES).flat());
const unnamed = [...names.keys()].filter(n => !classifiedNames.has(n));
ok(`every storage name the app uses (${names.size}) is classified in STORES`, !unnamed.length, unnamed.map(n => `${n} (${[...names.get(n)].join(', ')})`).join('; '));
const app = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8'), dbs = JSON.parse((app.match(/const APP_DBS = (\[[^\]]*\])/) || [, '[]'])[1].replace(/'/g, '"'));
ok('every database "Delete all my data" names is classified', dbs.length > 0 && dbs.every(n => classifiedNames.has(n)), dbs.join(', '));
const idbOpen = [...new Set(appFiles.flatMap(f => [...fs.readFileSync(f, 'utf8').matchAll(/indexedDB\.open\(\s*'([^']+)'/g)].map(m => m[1])))];
ok('every database opened by name is classified', idbOpen.every(n => classifiedNames.has(n)), idbOpen.join(', '));

// 22 Dec 2026 (privacy build-out): the other direction. Every database the inventory calls personal (and the Cycle key
// store) is on the list "Delete all my data" deletes by name. The browser's own list (indexedDB.databases) is used as
// well where it exists, but older iPhone and Firefox versions do not have it, and there the named list is all there is.
const mustDelete = [...O.STORES['personal-db'], 'shred_cycle_keys'], missed = mustDelete.filter(n => !dbs.includes(n));
ok('every personal database in the inventory is deleted by name', !missed.length, missed.join(', '));
const opened = idbOpen.filter(n => !dbs.includes(n));
ok('every database the app opens by name is deleted by name', !opened.length, opened.join(', '));

console.log(fail ? `owner-inventory: ${fail} of ${pass + fail} FAILED` : `owner-inventory: all ${pass} pass`); process.exit(fail ? 1 : 0);
