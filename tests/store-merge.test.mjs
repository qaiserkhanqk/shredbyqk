// Two writers, one phone (pre-launch review, 20 Dec 2026: docs/review/prelaunch-2026-12-20/store-overwrite.md).
// js/store.js save() used to write the whole app state from one tab's copy, so the other tab's last meal, set or reading
// was silently overwritten. Two "tabs" here are two separate copies of js/store.js sharing one fake localStorage.
// Run: node tests/store-merge.test.mjs
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got).slice(0, 300)}`}`); };
const KEY = 'shred_qk_v1';
const mem = new Map();
let full = false;
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { if (full) throw new Error('QuotaExceededError'); mem.set(k, String(v)); }, removeItem: k => mem.delete(k), clear: () => mem.clear() };
let n = 0; const tab = async () => import(`../js/store.js?tab=${++n}`);
const stored = () => JSON.parse(mem.get(KEY));
const meal = (id, at, name) => ({ id, at, meal: 'lunch', name });

// --- The bug, as it was: last writer wins on the whole object.
{
  mem.clear();
  const A = await tab(), B = await tab();
  const a = A.load(), b = B.load(); // both tabs open
  a.food = { log: [meal('m1', 1, 'Dal')] }; A.save(a);
  b.sessions.push({ at: 2, ex: 'squat', reps: 5 }); B.save(b);
  const s = stored();
  ok('two tabs: tab B\'s save keeps the meal tab A just saved', s.food?.log?.length === 1 && s.food.log[0].id === 'm1', s.food);
  ok('…and B\'s own set', s.sessions.length === 1 && s.sessions[0].reps === 5);
  ok('…and tab B\'s copy now shows A\'s meal too (merged in place)', b.food?.log?.[0]?.name === 'Dal');
  const before = b.food.log; A.load(); // a second load() call is a plain read: it does not reset what tab A watches
  a.food.log.push(meal('m2', 3, 'Roti')); A.save(a);
  const s2 = stored();
  ok('tab A saving again keeps B\'s set and both meals', s2.sessions.length === 1 && s2.food.log.length === 2, s2);
  B.save(b); ok('tab B saving again (no new change) keeps A\'s second meal', stored().food.log.length === 2 && b.food.log === before && b.food.log.length === 2);
}

// --- A write during start-up: tab C read the state, then tab A wrote, then C's start-up save lands.
{
  mem.clear();
  const A = await tab(); const a = A.load(); a.profile.name = 'Sara'; A.save(a);
  const C = await tab(); const c = C.load();
  a.checkins = [{ at: 5, sleep: 7 }]; A.save(a); // lands between C's load and C's first save
  c.measure = { visits: 1 }; C.save(c);
  const s = stored();
  ok('start-up: the reading saved by another tab after this tab loaded survives this tab\'s start-up save', s.checkins?.length === 1 && s.checkins[0].sleep === 7, s.checkins);
  ok('start-up: this tab\'s own start-up change is saved too', s.measure?.visits === 1);
}

// --- A new phone: nothing stored when both tabs opened; one tab signs up first.
{
  mem.clear();
  const A = await tab(), B = await tab();
  const a = A.load(), b = B.load();
  b.profile.name = 'Sara'; b.profile.weeklyGoal = 3; B.save(b);
  a.measure = { visits: 1 }; A.save(a); // tab A still holds the blank defaults
  ok('new phone: the blank defaults of the other tab do not wipe the name just signed up', stored().profile.name === 'Sara' && stored().profile.weeklyGoal === 3 && stored().measure?.visits === 1, stored().profile);
}

// --- Deletions and edits.
{
  mem.clear();
  const A = await tab(), B = await tab();
  const a = A.load(); a.food = { log: [meal('m1', 1, 'Dal'), meal('m2', 2, 'Roti')] }; a.sessions = [{ at: 1, ex: 'bench', reps: 8 }]; A.save(a);
  const b = B.load();
  a.food.log = a.food.log.filter(x => x.id !== 'm1'); A.save(a); // A deletes a meal
  b.food.log.find(x => x.id === 'm2').name = 'Two roti'; b.sessions.push({ at: 2, ex: 'bench', reps: 6 }); B.save(b); // B edits the other and logs a set
  const s = stored();
  ok('a record deleted in one tab stays deleted when the other tab saves', !s.food.log.some(x => x.id === 'm1'), s.food.log);
  ok('an edit made in the other tab is kept', s.food.log.find(x => x.id === 'm2')?.name === 'Two roti');
  ok('records without an id (sets) merge by content: both sets kept, none doubled', s.sessions.length === 2, s.sessions);
  // A deletes the session B never touched, B changes a setting at the same time.
  const a2 = a; a2.sessions = a2.sessions.filter(x => x.reps !== 8); A.save(a2);
  b.prefs = { units: 'lb' }; B.save(b);
  const s2 = stored();
  ok('a set deleted in one tab is not brought back by the other tab', !s2.sessions.some(x => x.reps === 8) && s2.sessions.length === 1, s2.sessions);
  ok('the setting from the other tab is saved', s2.prefs?.units === 'lb');
}

// --- merge3 rules on their own.
{
  const { merge3 } = await tab();
  ok('merge3: unchanged on my side takes theirs', merge3({ x: 1 }, { x: 1 }, { x: 2 }).x === 2);
  ok('merge3: the same setting changed in both: this tab wins', merge3({ x: 1 }, { x: 3 }, { x: 2 }).x === 3);
  ok('merge3: a key removed on one side and changed on the other stays removed', !('r' in merge3({ r: { a: 1 } }, { r: { a: 2 } }, {})));
  ok('merge3: key order does not count as a change', merge3({ p: { a: 1, b: 2 } }, { p: { b: 2, a: 1 } }, { p: { a: 1, b: 3 } }).p.b === 3);
  const l = merge3([meal('a', 1)], [meal('a', 1), meal('b', 2)], [meal('a', 1), meal('b', 2)]);
  ok('merge3: a record both sides added (same id) is kept once', l.length === 2, l);
  ok('merge3: plan days added in both tabs are not doubled', JSON.stringify(merge3([1], [1, 3], [1, 3, 5])) === '[1,3,5]');
}

// --- Never across accounts (js/owner.js).
{
  mem.clear();
  const A = await tab(); const a = A.load(); a.ownerUid = 'client-a'; a.sessions.push({ at: 1, ex: 'squat', reps: 5 }); A.save(a);
  const B = await tab(); B.load();
  // In tab B: "Delete all my data", then another person signs in and logs a set.
  mem.clear(); const B2 = await tab(); const b = B2.load(); b.ownerUid = 'client-b'; b.sessions.push({ at: 2, ex: 'bench', reps: 9 }); B2.save(b);
  a.sessions.push({ at: 3, ex: 'squat', reps: 6 });
  const r = A.save(a), s = stored();
  ok('another account\'s data is stored: tab A does not write', r === false && A.saveProblem() === 'owner');
  ok('…the other account\'s data is untouched (nothing of A\'s mixed in)', s.ownerUid === 'client-b' && s.sessions.length === 1 && s.sessions[0].reps === 9, s);
  ok('…and tab A now holds the stored state, not its person\'s records', a.ownerUid === 'client-b' && !a.sessions.some(x => x.ex === 'squat'));
  a.sessions.push({ at: 4, ex: 'squat', reps: 8 }); // a set ticked on tab A's still-open workout screen
  ok('…and tab A writes nothing more until it is reloaded (its open screens belong to the old account)', A.save(a) === false && A.saveProblem() === 'owner' && stored().sessions.length === 1);
}
{
  mem.clear();
  const A = await tab(); const a = A.load(); a.ownerUid = 'client-a'; a.sessions.push({ at: 1, ex: 'squat', reps: 5 }); A.save(a);
  mem.clear(); // "Delete all my data" in another tab
  a.sessions.push({ at: 2, ex: 'squat', reps: 6 });
  ok('data deleted in another tab: this tab does not write it back', A.save(a) === false && A.saveProblem() === 'deleted' && mem.get(KEY) === undefined);
  ok('…and drops its copy', a.sessions.length === 0 && !a.ownerUid);
  a.sessions.push({ at: 3, ex: 'squat', reps: 7 });
  ok('…and writes nothing more until it is reloaded', A.save(a) === false && mem.get(KEY) === undefined);
}
{
  mem.clear();
  const A = await tab(), B = await tab();
  const a = A.load(), b = B.load(); a.sessions.push({ at: 1, ex: 'squat', reps: 5 }); A.save(a); // nobody signed in yet
  b.ownerUid = 'client-b'; b.profile.name = 'Omar'; B.save(b); // tab B signs in: the first sign-in claims what is here
  const s = stored();
  ok('first sign-in in one tab: the unclaimed set from the other tab joins that account, as on one tab', s.ownerUid === 'client-b' && s.sessions.length === 1);
  a.sessions.push({ at: 2, ex: 'squat', reps: 7 }); A.save(a);
  ok('…and tab A (no account in its copy) can keep logging into it', stored().sessions.length === 2 && stored().ownerUid === 'client-b' && a.ownerUid === 'client-b');
}

// --- The storage event (another tab wrote): merged in place, and written back when this tab had something extra.
{
  mem.clear();
  const listeners = []; const win = { localStorage: globalThis.localStorage, addEventListener: (t, f) => listeners.push(f), removeEventListener() {} };
  const fire = () => listeners.forEach(f => f({ key: KEY, storageArea: win.localStorage }));
  const A = await tab(), B = await tab();
  const a = A.load(); A.save(a); const b = B.load();
  let told = null; const stop = B.watch(e => { told = e.kind; }, win);
  const log = b.sessions; // a module holding the list keeps working on the same list
  a.sessions.push({ at: 1, ex: 'squat', reps: 5 }); A.save(a); fire();
  ok('storage event: tab B sees tab A\'s set without reloading, in the same list object', told === 'merged' && b.sessions === log && log.length === 1);
  // Sibling write: B saved a set it never sent, then A writes without having seen it (a race across processes).
  b.sessions.push({ at: 2, ex: 'bench', reps: 8 }); B.save(b);
  const raceParent = JSON.parse(mem.get(KEY))._parent; // A's last write
  const sib = JSON.parse(mem.get(KEY)); sib.sessions = sib.sessions.filter(x => x.ex !== 'bench'); sib.food = { log: [meal('m9', 9, 'Chai')] }; sib._rev = 'other-tab-1'; sib._parent = raceParent;
  mem.set(KEY, JSON.stringify(sib)); fire();
  const s = stored();
  ok('a write that raced past this tab\'s set: the set is merged back and stored again', s.sessions.some(x => x.ex === 'bench') && s.food?.log?.[0]?.id === 'm9', s);
  stop();
}

// --- Storage full, replace, and the stored shape.
{
  mem.clear();
  const A = await tab(); const a = A.load(); a.profile.name = 'Sara'; A.save(a);
  full = true; ok('storage full: save says no and why', A.save(a) === false && A.saveProblem() === 'full'); full = false;
  const raw = mem.get(KEY), o = JSON.parse(raw);
  ok('stored shape: the state is unchanged, with a revision next to it (older versions ignore extra keys)', o.profile.name === 'Sara' && typeof o._rev === 'string' && Array.isArray(o.sessions));
  ok('the revision is not put into the in-memory state (backups and the owner check never see it)', !('_rev' in a) && !('_rev' in (await tab()).load()));
  const backup = { profile: { name: 'Restored' }, sessions: [{ at: 1, ex: 'squat', reps: 3 }] };
  ok('restoring a backup file replaces the stored state (no merge)', A.save(backup, { replace: true }) && stored().profile.name === 'Restored' && stored().sessions.length === 1 && !stored().food);
  // Older app versions keep _rev/_parent in their copy and write them back: still treated as another writer.
  const B = await tab(); const b = B.load(); const old = JSON.parse(mem.get(KEY)); old.sessions.push({ at: 5, ex: 'row', reps: 10 }); mem.set(KEY, JSON.stringify(old));
  b.prefs = { units: 'kg' }; B.save(b);
  ok('a write by an older app version (stale revision kept) is still merged, not overwritten', stored().sessions.length === 2 && stored().prefs?.units === 'kg', stored().sessions);
}

// --- Cost: a save with nothing to merge stays cheap.
{
  mem.clear();
  const A = await tab(); const a = A.load();
  for (let i = 0; i < 4000; i++) a.sessions.push({ at: i, ex: 'squat', reps: 5, kg: 60, roms: [90, 91, 92] });
  A.save(a);
  const t0 = performance.now(); for (let i = 0; i < 50; i++) { a.sessions[0].reps = i; A.save(a); } const each = (performance.now() - t0) / 50;
  console.log(`     (save with ${mem.get(KEY).length} bytes stored: ${each.toFixed(2)} ms each)`);
  ok('a save with no other writer costs about one serialisation (< 40 ms for 4000 sets)', each < 40, each);
}

// --- 22 Dec 2026 (privacy and security build-out): a crafted backup or stored copy with a "__proto__" key. JSON.parse
// keeps it as an ordinary key; the in-place merge then reached Object.prototype through target['__proto__'] and wrote
// to it, so EVERY object in the app gained the attacker's fields ("prototype pollution").
{
  mem.clear();
  const A = await tab(); const a = A.load(); a.sessions.push({ at: 1, ex: 'squat', reps: 5 }); A.save(a);
  const evil = '{"_rev":"evil-1","_parent":null,"sessions":[{"at":1,"ex":"squat","reps":5}],"__proto__":{"pollutedTop":"yes"},"profile":{"name":"S","__proto__":{"pollutedDeep":"yes"}},"prefs":{"constructor":{"prototype":{"pollutedCtor":"yes"}}}}';
  mem.set(KEY, evil);
  a.sessions.push({ at: 2, ex: 'squat', reps: 5 }); A.save(a); // the save merges the stored copy first
  ok('a stored "__proto__" key never reaches Object.prototype', ({}).pollutedTop === undefined && ({}).pollutedDeep === undefined && ({}).pollutedCtor === undefined, [({}).pollutedTop, ({}).pollutedDeep, ({}).pollutedCtor]);
  ok('…and the rest of the stored copy is still merged', a.profile?.name === 'S' && a.sessions.length === 2, a.profile);
  const B = await tab(); const b = B.load();
  ok('…a fresh load of that copy is clean too', ({}).pollutedTop === undefined && !Object.prototype.hasOwnProperty.call(b, '__proto__') && b.pollutedTop === undefined);
  ok('safeParse drops "__proto__" at every depth and keeps everything else', (() => { const o = A.safeParse('{"a":1,"__proto__":{"x":1},"b":{"__proto__":{"y":2},"c":[{"__proto__":{"z":3},"d":4}]}}'); return o.a === 1 && o.b.c[0].d === 4 && o.x === undefined && o.b.y === undefined && o.b.c[0].z === undefined && !Object.keys(o).includes('__proto__'); })());
  delete Object.prototype.pollutedTop; delete Object.prototype.pollutedDeep; delete Object.prototype.pollutedCtor;
}

console.log(fail ? `store-merge: ${fail} of ${pass + fail} FAILED` : `store-merge: all ${pass} pass`); process.exit(fail ? 1 : 0);
