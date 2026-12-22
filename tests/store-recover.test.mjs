// Saved state that cannot be read on start, and a phone that refuses to save (reliability, 22 Dec 2026:
// docs/roadmap/reliability.md). Before this, js/store.js load() treated unreadable saved data as "nothing saved": the
// app started blank and the first save wrote over the old data for good. Now a copy is kept under another storage
// name before anything is written, load problems are reported so the screen can say so, and a failed save changes
// nothing that was already stored.
// Run: node tests/store-recover.test.mjs
let pass = 0, fail = 0; const ok = (n, c, got) => { c ? pass++ : fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${n}${c || got === undefined ? '' : `  — ${JSON.stringify(got)?.slice(0, 300)}`}`); };
const KEY = 'shred_qk_v1', COPY = 'shred_qk_v1_unreadable';
const mem = new Map();
let full = false, writes = 0;
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { writes++; if (full) throw new Error('QuotaExceededError'); mem.set(k, String(v)); }, removeItem: k => mem.delete(k), clear: () => mem.clear() };
let n = 0; const tab = async () => import(`../js/store.js?recover=${++n}`);
const good = JSON.stringify({ profile: { name: 'Amna', sex: 'female', heightCm: 160, weeklyGoal: 3 }, sessions: [{ at: 1, ex: 'squat', reps: 5 }], scans: [], checkins: [], plan: { days: [1, 3], time: '', place: '' } });

// --- 1. Half-written text (cut off mid-way).
{
  mem.clear(); full = false; const cut = good.slice(0, 80); mem.set(KEY, cut);
  const A = await tab(), s = A.load();
  ok('half-written saved data: the app still gets a usable blank state', Array.isArray(s.sessions) && s.sessions.length === 0 && s.profile?.weeklyGoal === 4, s);
  ok('…and load reports the problem', A.loadProblem?.()?.kind === 'unreadable' && A.loadProblem().kept === true, A.loadProblem?.());
  ok('…a copy of the unreadable text is kept before anything is written', mem.get(COPY) === cut, mem.get(COPY));
  s.sessions.push({ at: 2, ex: 'row', reps: 8 }); const saved = A.save(s);
  ok('…the app can save again afterwards', saved === true && JSON.parse(mem.get(KEY)).sessions.length === 1);
  ok('…and the copy is still there after that save', mem.get(COPY) === cut);
  ok('…the copy can be read back for export', A.unreadableCopy?.() === cut);
}
// --- 2. Valid JSON of the wrong shape (a list, a number, null).
for (const bad of ['[1,2,3]', '42', 'null', '"text"']) {
  mem.clear(); mem.set(KEY, bad);
  const A = await tab(), s = A.load();
  ok(`saved data that is ${bad}: blank state, problem reported, copy kept`, Array.isArray(s.sessions) && A.loadProblem?.()?.kind === 'unreadable' && mem.get(COPY) === bad, [A.loadProblem?.(), mem.get(COPY)]);
}
// --- 3. Readable, but a part has the wrong type (sessions is not a list): the app would crash on S.sessions.filter.
{
  mem.clear(); const o = JSON.parse(good); o.sessions = { broken: true }; o.plan = 'x'; o.food = { log: [{ id: 'm1', at: 1 }] }; const raw = JSON.stringify(o); mem.set(KEY, raw);
  const A = await tab(), s = A.load();
  ok('a damaged part is replaced by its default so the app can start', Array.isArray(s.sessions) && s.plan && Array.isArray(s.plan.days), s);
  ok('…the readable parts are kept', s.profile.name === 'Amna' && s.food?.log?.length === 1, s);
  ok('…load reports which parts', A.loadProblem?.()?.kind === 'partial' && A.loadProblem().parts.includes('sessions') && A.loadProblem().parts.includes('plan'), A.loadProblem?.());
  ok('…and the whole original is kept as a copy', mem.get(COPY) === raw);
}
// --- 4. No room for the copy: nothing is written over the unreadable data.
{
  mem.clear(); const cut = good.slice(0, 120); mem.set(KEY, cut); full = true;
  const A = await tab(), s = A.load();
  ok('no room for a copy: load says the copy was not kept', A.loadProblem?.()?.kind === 'unreadable' && A.loadProblem().kept === false, A.loadProblem?.());
  full = false; s.sessions.push({ at: 5 });
  const saved = A.save(s);
  ok('…and save refuses to write over the only copy of the old data', saved === false && A.saveProblem() === 'unreadable' && mem.get(KEY) === cut, [saved, A.saveProblem(), mem.get(KEY)]);
}
// --- 5. A good state: no problem, no copy, nothing written by load.
{
  mem.clear(); full = false; mem.set(KEY, good); writes = 0;
  const A = await tab(), s = A.load();
  ok('readable saved data: no problem reported, no copy made, load writes nothing', A.loadProblem?.() === null && !mem.has(COPY) && writes === 0 && s.sessions.length === 1, [A.loadProblem?.(), writes]);
}
// --- 6. An earlier copy is not replaced by a shorter one (the longer copy holds more of the history).
{
  mem.clear(); mem.set(COPY, good); mem.set(KEY, '{"oops');
  const A = await tab(); A.load();
  ok('an existing longer copy is kept', mem.get(COPY) === good && A.loadProblem?.()?.kept === true, mem.get(COPY));
}
// --- 7. The phone refuses a save (storage full, private mode): what was saved before stays exactly as it was.
{
  mem.clear(); mem.set(KEY, good);
  const A = await tab(), s = A.load();
  s.sessions.push({ at: 9, ex: 'press', reps: 3 }); ok('a normal save works', A.save(s) === true);
  const before = mem.get(KEY); full = true;
  s.sessions.push({ at: 10, ex: 'press', reps: 2 });
  ok('a refused save returns false with the reason "full"', A.save(s) === false && A.saveProblem() === 'full');
  ok('…what was already saved is untouched and still readable', mem.get(KEY) === before && JSON.parse(mem.get(KEY)).sessions.length === 2);
  ok('…the change stays in memory for this session', s.sessions.length === 3);
  full = false;
  ok('…and is saved once the phone accepts writes again', A.save(s) === true && JSON.parse(mem.get(KEY)).sessions.length === 3);
}
// 8. Stores created on first use (S.food ||= {}, S.readiness ||= []): a saved value of the wrong kind there used to stop
// the app at start (found by tests/reliability-data.cjs: food saved as a number → "Cannot create property 'water' on
// number '5'"). The damaged part is dropped from the working copy; the copy of everything as it was is kept.
{
  mem.clear(); const bad = JSON.stringify({ profile: { name: 'Sana' }, sessions: [{ at: 1, ex: 'squat', reps: 5 }], food: 5, prefs: 'dark', readiness: { a: 1 }, workoutNotes: 'text', timeCap: 45, cycleFlag: true });
  mem.set(KEY, bad);
  const A = await tab(), s = A.load(), p = A.loadProblem();
  ok('wrong-kind stores are reported as a part that could not be read', p?.kind === 'partial' && ['food', 'prefs', 'readiness', 'workoutNotes'].every(k => p.parts.includes(k)), p);
  ok('…and are absent from the working copy, so the app makes them afresh', !('food' in s) && !('prefs' in s) && !('readiness' in s) && !('workoutNotes' in s));
  ok('…the good parts are kept', s.profile.name === 'Sana' && s.sessions.length === 1);
  ok('…plain values that are meant to be plain are left alone', s.timeCap === 45 && s.cycleFlag === true);
  ok('…and the copy holds everything as it was', A.unreadableCopy() === bad);
  // The list in js/store.js is derived from the source: every `S.x ||= {}` / `S.x ||= []` must be in it.
  const { readdirSync, readFileSync } = await import('node:fs');
  const dir = new URL('../js/', import.meta.url), files = readdirSync(dir, { recursive: true }).filter(f => String(f).endsWith('.js'));
  const obj = new Set(), lst = new Set();
  for (const f of files) for (const m of readFileSync(new URL(String(f), dir), 'utf8').matchAll(/(?<![\w.])(?:S|X\.S|ctx\.S)\.([A-Za-z_]\w*)\s*\|\|=\s*(\{|\[)/g)) (m[2] === '{' ? obj : lst).add(m[1]);
  const shapes = A._lazyShapes(), inBlank = new Set(Object.keys((await tab()).blank?.() || { profile: 1, sessions: 1, scans: 1, checkins: 1, coachPhoto: 1, plan: 1 }));
  const both = [...obj].filter(k => lst.has(k));
  const missO = [...obj].filter(k => !lst.has(k) && !inBlank.has(k) && !shapes.objects.includes(k)), missL = [...lst].filter(k => !obj.has(k) && !inBlank.has(k) && !shapes.lists.includes(k));
  ok('every store the app creates on first use is in the list (add new ones to LAZY_OBJECTS / LAZY_LISTS in js/store.js)', missO.length === 0 && missL.length === 0, { objects: missO, lists: missL });
  ok('a name used both as a list and as an object is in neither list', both.every(k => !shapes.objects.includes(k) && !shapes.lists.includes(k)), both);
}
console.log(`\nstore-recover: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
