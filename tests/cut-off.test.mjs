// A check or page that iOS ends part-way leaves a trace (QK, 27 Dec 2026: two "crashes" with no report anywhere).
// Time, screen and build only: never a pulse, a reading or anything typed.
let n = 0, bad = 0; const ok = (name, c, info = '') => { n++; if (!c) { bad++; console.log('FAIL', name, info); } };
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
let v = 0; const start = () => import(`../js/cut-off.js?start=${++v}`); // a fresh page each time
const run = async (C, ends = [], fail = false) => { const out = []; await C.reportCutOffs({ ends: async () => { if (fail) throw new Error('not there'); return ends; }, add: e => out.push(e) }); return out; };

let C = await start(); ok('first ever start: nothing to say', !(await run(C)).length);
C.notePlace('today'); C.checkStarted('pulse check', 'b1', 1000); C.checkEnded();
C = await start(); ok('a check that ended normally leaves nothing', !(await run(C)).length);

C.notePlace('recover'); C.checkStarted('pulse check', 'b1', 5000);
C = await start(); C.notePlace('today'); let r = await run(C, [{ at: 9000 }]);
ok('page ended during a check: one entry, its time, screen and build', r.length === 1 && r[0].type === 'page-ended' && r[0].at === new Date(9000).toISOString() && r[0].screen === 'pulse check' && r[0].build === 'b1' && r[0].during === true, JSON.stringify(r));
ok('told once only', !(await run(await start())).length);

C.checkStarted('pulse check', 'b1', 5000); C = await start(); r = await run(C, [], true);
ok('check cut off and the iPhone part has nothing to say (or is older): still recorded', r.length === 1 && r[0].type === 'check-cut-off' && r[0].at === new Date(5000).toISOString() && r[0].during === true, JSON.stringify(r));

C = await start(); C.notePlace('train'); C = await start(); C.notePlace('today'); r = await run(C, [{ at: 7000 }]);
ok('page ended outside a check: the screen it was on, not the one opened since', r.length === 1 && r[0].screen === 'train' && r[0].during === false, JSON.stringify(r));

C.checkStarted('pulse check', 'b2', 50000); C = await start(); r = await run(C, [{ at: 7000 }, { at: 60000 }]);
ok('an older page end is not blamed on this check', r.length === 2 && r[0].during === false && r[0].screen === '' && r[1].during === true, JSON.stringify(r));

C.notePlace('today'); C.checkStarted('pulse check', 'b2', 1); const kept = JSON.parse(mem.shred_cut_off_v1);
ok('exactly the last screen, and the check\'s screen, build and time are kept', Object.keys(mem).join() === 'shred_cut_off_v1' && Object.keys(kept).sort().join() === 'check,place' && Object.keys(kept.check).sort().join() === 'at,build,screen', JSON.stringify(mem));
C.notePlace('cycle'); ok('a private screen is not named', JSON.parse(mem.shred_cut_off_v1).place === 'private', mem.shred_cut_off_v1);
mem.shred_cut_off_v1 = '{broken'; C = await start(); ok('a damaged record never stops the app', Array.isArray(await run(C)));
globalThis.localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('full'); }, removeItem() { throw new Error('blocked'); } };
C = await start(); C.checkStarted('pulse check', 'b'); C.checkEnded(); C.notePlace('x'); ok('blocked or full storage never stops the app', Array.isArray(await run(C)));
console.log(bad ? `${bad} FAILED of ${n}` : `ALL PASS (${n})`); process.exit(bad ? 1 : 0);
