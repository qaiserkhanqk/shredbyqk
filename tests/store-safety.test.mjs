// The on-phone store under the five things that go wrong on a real phone (build 2, backend, 23 Dec 2026):
// a crash in the middle of a write, a full disk, one corrupt record, an app update, and a change of account.
// Extends tests/store-recover.test.mjs (unreadable data, refused saves). All data is made up.
// Run: node tests/store-safety.test.mjs
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; if (!c) console.log(`FAIL ${n}${got === undefined ? '' : `  — ${JSON.stringify(got)?.slice(0, 300)}`}`); };
const KEY = 'shred_qk_v1', COPY = 'shred_qk_v1_unreadable';
const mem = new Map();
let quota = Infinity, dieAfter = Infinity, writes = 0;
const used = () => [...mem.values()].reduce((n, v) => n + v.length, 0);
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { v = String(v); writes++; if (writes > dieAfter) throw new Error('process killed'); if (used() - (mem.get(k)?.length || 0) + v.length > quota) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } mem.set(k, v); },
  removeItem: k => mem.delete(k), clear: () => mem.clear(),
};
let n = 0; const tab = async () => import(`../js/store.js?safety=${++n}`);
const reset = () => { mem.clear(); quota = Infinity; dieAfter = Infinity; writes = 0; };
const person = (extra = {}) => ({ profile: { name: 'Hira', sex: 'female', heightCm: 162, weeklyGoal: 3 }, sessions: [{ at: 1, ex: 'squat', reps: 5, kg: 30 }], scans: [], checkins: [], plan: { days: [1, 3], time: '', place: '' }, ...extra });

// ---- 1. A crash in the middle of a write
// localStorage.setItem is all-or-nothing in every browser engine: a killed app leaves the old value or the new one.
// What the store must guarantee is its side: one write per save (no two-step write that can stop half-way), and a
// start that copes with either value. A cut-off value (seen in the wild after storage faults) is case 1c.
{
  reset(); mem.set(KEY, JSON.stringify(person()));
  const A = await tab(), s = A.load(); writes = 0;
  s.sessions.push({ at: 2, ex: 'row', reps: 8, kg: 20 }); A.save(s);
  ok('1a. a save is exactly one write of one storage key', writes === 1, writes);
  const before = mem.get(KEY);
  // the app is killed before the next write lands
  dieAfter = writes; s.sessions.push({ at: 3, ex: 'press', reps: 5 });
  let threw = false; try { A.save(s); } catch { threw = true; }
  ok('1b. a write that never lands leaves the last saved data whole', mem.get(KEY) === before && !threw);
  dieAfter = Infinity;
  const B = await tab(), b = B.load();
  ok('1b. the next start reads the last saved data, with no problem reported', b.sessions.length === 2 && B.loadProblem() === null, b.sessions);
  // 1c. cut at every length: the start never throws, never loses the text, never writes over it without a copy
  const full = mem.get(KEY); let bad = 0;
  for (const cut of [1, 2, 7, 20, 41, Math.floor(full.length / 2), full.length - 2, full.length - 1]) {
    reset(); mem.set(KEY, full.slice(0, cut));
    const C = await tab(); let c; try { c = C.load(); } catch { bad++; continue; }
    if (!Array.isArray(c.sessions) || C.loadProblem()?.kind !== 'unreadable' || mem.get(COPY) !== full.slice(0, cut)) bad++;
    c.sessions.push({ at: 9 }); if (!C.save(c) || mem.get(COPY) !== full.slice(0, cut)) bad++;
  }
  ok('1c. a value cut off at any point: usable blank start, problem reported, the cut text kept as a copy', bad === 0, bad);
}

// ---- 2. A full disk
{
  reset(); mem.set(KEY, JSON.stringify(person()));
  const A = await tab(), s = A.load(); A.save(s);
  const saved = mem.get(KEY); quota = used() + 10; // room for ten more characters only
  for (let i = 0; i < 50; i++) s.sessions.push({ at: 100 + i, ex: 'squat', reps: 5, kg: 40 });
  ok('2a. a save that does not fit is refused, with the reason', A.save(s) === false && A.saveProblem() === 'full');
  ok('2a. what was saved before is byte for byte the same', mem.get(KEY) === saved);
  ok('2a. the 50 new sets are still in memory', s.sessions.length === 51);
  ok('2b. a second refused save changes nothing either', A.save(s) === false && mem.get(KEY) === saved);
  quota = Infinity;
  ok('2c. once there is room, one save writes everything', A.save(s) === true && JSON.parse(mem.get(KEY)).sessions.length === 51);
  // 2d. full disk while unreadable data needs a copy: nothing is written over it (store-recover case 4), and the
  // message offers a reload instead of pretending
  reset(); mem.set(KEY, '{"sessions":[{"at":1'); quota = used() + 3;
  const B = await tab(), b = B.load();
  ok('2d. unreadable data and no room for a copy: saves are held', B.loadProblem().kept === false && B.save(b) === false && B.saveProblem() === 'unreadable' && mem.get(KEY) === '{"sessions":[{"at":1');
  const { loadMessage } = await import('../js/reliability.js');
  ok('2d. the member is told nothing new is saved until space is freed', /Nothing new is saved until you free some space/.test(loadMessage(B.loadProblem())));
}

// ---- 3. One corrupt record
{
  reset();
  const raw = JSON.stringify(person({ sessions: [{ at: 1, ex: 'squat', reps: 5 }, null, 7, 'text', [1], { at: 2, ex: 'row', reps: 8 }], checkins: [null, { at: 3, mood: 4 }], readiness: [{ at: 4, sleep: 3 }, false], scans: [{ at: 5 }] }));
  mem.set(KEY, raw);
  const A = await tab(), s = A.load(), p = A.loadProblem();
  ok('3a. bad records are left out, good ones around them stay in order', s.sessions.length === 2 && s.sessions[0].ex === 'squat' && s.sessions[1].ex === 'row' && s.checkins.length === 1 && s.readiness.length === 1 && s.scans.length === 1, s.sessions);
  ok('3a. the problem is reported with how many records', p?.kind === 'partial' && p.records === 6 && p.kept === true, p);
  ok('3a. the whole original is kept as a copy before anything is written', mem.get(COPY) === raw);
  ok('3a. code that reads every record no longer throws', (() => { try { return s.sessions.some(x => !x.demo) && s.checkins.every(x => x.at) && true; } catch { return false; } })());
  ok('3a. the app can save, and the copy survives the save', A.save(s) === true && mem.get(COPY) === raw && JSON.parse(mem.get(KEY)).sessions.length === 2);
  const { loadMessage } = await import('../js/reliability.js');
  ok('3a. the member is told, in plain words', /could not be read/.test(loadMessage(p)) && /copy of everything as it was is kept/.test(loadMessage(p)));
  // 3b. a record with odd fields is not the store's to judge: it is kept as it is
  reset(); mem.set(KEY, JSON.stringify(person({ sessions: [{ at: 'yesterday', ex: 42, reps: null }] })));
  const B = await tab(), b = B.load();
  ok('3b. a record of the right kind with odd values is kept and no problem is reported', b.sessions.length === 1 && B.loadProblem() === null);
  // 3c. a hostile key cannot reach Object.prototype
  reset(); mem.set(KEY, '{"sessions":[],"__proto__":{"hacked":1},"profile":{"name":"x","__proto__":{"hacked":1}}}');
  const C = await tab(), c = C.load();
  ok('3c. "__proto__" in saved data is dropped at every depth', ({}).hacked === undefined && c.profile.hacked === undefined);
}

// ---- 4. An app update
{
  // 4a. data saved by an OLDER build (no _rev, no later stores) opens in this build
  reset(); mem.set(KEY, JSON.stringify({ profile: { name: 'Old' }, sessions: [{ at: 1, ex: 'squat', reps: 5 }] }));
  const A = await tab(), s = A.load();
  ok('4a. old data opens: missing parts get their defaults, nothing is reported', s.profile.name === 'Old' && Array.isArray(s.scans) && Array.isArray(s.plan.days) && A.loadProblem() === null);
  ok('4a. …and saves in today\'s format', A.save(s) === true && typeof JSON.parse(mem.get(KEY))._rev === 'string');
  // 4b. data saved by a NEWER build (keys this build has never heard of) is carried through a load and a save untouched
  reset(); const future = person({ futureStore: { v: 9, list: [1, 2, { deep: 'kept' }] }, futureList: ['a'], futureFlag: true, profile: { name: 'New', futureField: 'kept' } });
  mem.set(KEY, JSON.stringify({ _rev: 'r1', _parent: null, ...future }));
  const B = await tab(), b = B.load(); b.sessions.push({ at: 5, ex: 'row', reps: 8 }); B.save(b);
  const after = JSON.parse(mem.get(KEY));
  ok('4b. unknown stores, lists, flags and fields survive an older build\'s save', after.futureStore.list[2].deep === 'kept' && after.futureList[0] === 'a' && after.futureFlag === true && after.profile.futureField === 'kept' && after.sessions.length === 2, after);
  ok('4b. no problem is reported for keys this build does not know', B.loadProblem() === null);
  // 4c. old and new builds open at the same time (the update prompt is showing in one window): neither loses the other's work
  reset(); mem.set(KEY, JSON.stringify({ _rev: 'r1', _parent: null, ...person() }));
  const Old = await tab(), New = await tab(), o = Old.load(), w = New.load();
  w.newBuildOnly = { added: true }; w.sessions.push({ at: 7, ex: 'new-build set', reps: 1 }); New.save(w);
  o.sessions.push({ at: 8, ex: 'old-build set', reps: 1 }); Old.save(o);
  const both = JSON.parse(mem.get(KEY));
  ok('4c. two builds saving in turn keep both sets and the new build\'s store', both.sessions.some(x => x.ex === 'new-build set') && both.sessions.some(x => x.ex === 'old-build set') && both.newBuildOnly?.added === true, both);
  // 4d. the storage name and the copy's name are part of the contract with every build ever shipped
  const src = (await import('node:fs')).readFileSync(new URL('../js/store.js', import.meta.url), 'utf8');
  ok('4d. the storage names have not changed', /const KEY = 'shred_qk_v1';/.test(src) && /const COPY = 'shred_qk_v1_unreadable';/.test(src));
}

// ---- 5. A change of account
{
  // 5a. window A belongs to account a; account b signs in in window B (a full replace). A's next save must not put
  // a's sets into b's records.
  reset(); mem.set(KEY, JSON.stringify({ _rev: 'r1', _parent: null, ...person({ ownerUid: 'client-a' }) }));
  const A = await tab(), a = A.load();
  const B = await tab(); B.load();
  B.save({ ...person({ ownerUid: 'client-b', profile: { name: 'Other', sex: 'male', heightCm: 180, weeklyGoal: 4 }, sessions: [{ at: 50, ex: 'deadlift', reps: 3, note: 'B-ONLY' }] }) }, { replace: true });
  const stored = mem.get(KEY);
  a.sessions.push({ at: 60, ex: 'squat', reps: 5, note: 'A-LATE' });
  ok('5a. a save from the old account\'s window is refused, with the reason', A.save(a) === false && A.saveProblem() === 'owner');
  ok('5a. the new account\'s data is byte for byte untouched', mem.get(KEY) === stored && !/A-LATE/.test(mem.get(KEY)));
  ok('5a. the old window now holds the new account\'s state, not a mix', a.ownerUid === 'client-b' && a.sessions.every(x => x.note !== 'A-LATE'), a.sessions);
  ok('5a. the old window stays held: later saves are refused too', A.save(a) === false && mem.get(KEY) === stored);
  // 5b. everything deleted in another window: this window must not bring it back
  reset(); mem.set(KEY, JSON.stringify({ _rev: 'r1', _parent: null, ...person() }));
  const C = await tab(), c = C.load(); mem.delete(KEY);
  c.sessions.push({ at: 70, ex: 'ghost', reps: 1 });
  ok('5b. after "Delete all data" elsewhere, a save here is refused and nothing comes back', C.save(c) === false && C.saveProblem() === 'deleted' && !mem.has(KEY));
  // 5c. the same account on two windows still merges (the hold must not catch the ordinary case)
  reset(); mem.set(KEY, JSON.stringify({ _rev: 'r1', _parent: null, ...person({ ownerUid: 'client-a' }) }));
  const D = await tab(), E = await tab(), d = D.load(), e = E.load();
  d.sessions.push({ at: 80, ex: 'one', reps: 1 }); D.save(d); e.sessions.push({ at: 81, ex: 'two', reps: 1 });
  ok('5c. same account, two windows: both sets are kept', E.save(e) === true && JSON.parse(mem.get(KEY)).sessions.length === 3);
  // 5d. a backup restore is the one deliberate replace: it works even from a held window, and lands whole
  reset(); mem.set(KEY, JSON.stringify({ _rev: 'r1', _parent: null, ...person() }));
  const F = await tab(), f = F.load(); mem.delete(KEY); F.save(f); // held: 'deleted'
  ok('5d. a restore (replace) is allowed from a held window and writes exactly the backup', F.save(person({ sessions: [{ at: 90, ex: 'restored', reps: 2 }] }), { replace: true }) === true && JSON.parse(mem.get(KEY)).sessions[0].ex === 'restored');
}

console.log(fail ? `store-safety: ${fail} FAILED, ${pass} passed` : `store-safety: all ${pass} pass`);
process.exit(fail ? 1 : 0);
