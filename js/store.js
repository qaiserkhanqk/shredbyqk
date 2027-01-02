// Local persistence. In production replace with a backend (Supabase/Firebase) so QK can see
// every client's sessions, streaks and scans from a coach dashboard.
import { recordWhy, sessionDays } from './evidence.js';
const KEY = 'shred_qk_v1';
export const blank = () => ({ profile: { name: '', sex: 'male', heightCm: '', weeklyGoal: 4 }, sessions: [], scans: [], checkins: [], coachPhoto: null, plan: { days: [], time: '', place: '' } });

/* ---------- Two writers, one phone (pre-launch review, 20 Dec 2026: docs/review/prelaunch-2026-12-20/store-overwrite.md) ----
 * save() writes the whole app state from this tab's copy. It used to do that blindly, so a second tab of the PWA (or a
 * save that landed after another write during start-up) silently replaced what the other writer had just saved: a meal,
 * a set or a reading was lost. Now:
 *   • every write carries a revision: `_rev` (this write) and `_parent` (the revision it was based on). They sit next to
 *     the state in the same stored object, so they are written atomically with it; older app versions ignore them.
 *     They are stripped on load, so the in-memory state, backups and the owner check (js/owner.js) never see them;
 *   • before writing, save() looks at what is stored. If it is not what this tab last read or wrote, another writer got
 *     there first: the two copies are merged against the version both started from (merge3 below: lists of records
 *     are joined by id, a deletion on either side is kept, otherwise this tab's change wins) and the merged state is
 *     put into this tab's object in place, so every module holding it sees the other tab's records;
 *   • the browser's `storage` event (watch) does the same as soon as another tab writes, so a tab rarely works on a
 *     stale copy at all;
 *   • never across accounts (js/owner.js): when the stored data belongs to another account than this tab's copy, nothing
 *     is merged and nothing is written; this tab takes the stored state instead and save() reports 'owner'. When the
 *     stored data was deleted elsewhere ("Delete all my data" in another tab), this tab drops its copy and reports
 *     'deleted' rather than writing the deleted history back. In both cases the tab writes nothing more until it is
 *     reloaded: its open screens (a workout list, a meal sheet) belong to the old data.
 * Limit: localStorage has no lock across browser processes, so two writes in the same few milliseconds from two tabs
 * can still race; the revision chain lets the losing tab merge its records back when the other tab's write reaches it.
 */
const META = ['_rev', '_parent'];
let live = null;          // the object load() handed out: the one merged into when another tab writes
let baseRaw = null;       // the stored text this tab last read or wrote (null: nothing stored yet)
let lastId = null;        // the revision of baseRaw
let problem = null;       // why the last save() did not write: 'full' | 'owner' | 'deleted' | null
let held = null;          // 'owner' | 'deleted': another window changed whose data this is; no more writes until a reload
                          // 'unreadable': the stored data could not be read or copied (see load): never written over
const known = new Map();  // revision → stored text, for the last few revisions this tab read or wrote
const remember = (id, raw) => { if (!id) return; known.delete(id); known.set(id, raw); while (known.size > 4) known.delete(known.keys().next().value); };
let seq = 0;
const newId = () => `${Date.now().toString(36)}-${(++seq).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
// 22 Dec 2026 (privacy and security build-out): JSON.parse keeps a "__proto__" key as an ordinary key. adopt() below
// then read target['__proto__'] (which is Object.prototype) and wrote the file's fields onto it, so a crafted backup
// file changed every object in the app. The key is dropped while reading, at every depth; nothing the app stores is
// ever called that. Used for stored data here and for a restored backup file (js/app.js).
export const safeParse = text => JSON.parse(text, (k, v) => (k === '__proto__' ? undefined : v));
const parse = raw => { try { const o = safeParse(raw); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch { return null; } };
const strip = o => { const out = { ...o }; for (const k of META) delete out[k]; return out; };

/* ---------- Saved data that cannot be read (reliability, 22 Dec 2026: docs/roadmap/reliability.md) ----------
 * load() used to treat unreadable saved data (cut-off text, a list where the state should be) as "nothing saved": the
 * app started blank and its first save wrote over the old data for good. A part with the wrong type (sessions not a
 * list) was worse: it was handed to the app as it was and the first screen crashed on it. Now:
 *   • before anything is written, the stored text is copied to COPY as it is (never parsed, never changed). When a
 *     copy is already there, the longer of the two is kept;
 *   • a part of the wrong type is replaced by its default so the app can start; the readable parts are kept;
 *   • loadProblem() tells the app, which says so once (js/app.js) and offers the copy as a file (unreadableCopy());
 *   • when the phone has no room for the copy, nothing is saved from this session (saveProblem() 'unreadable'): the
 *     unreadable text is the only copy of that history, so it is never written over.
 * COPY counts as personal data in js/owner.js and goes with "Delete all my data".
 */
const COPY = 'shred_qk_v1_unreadable';
let loadIssue = null;     // { kind: 'unreadable' | 'partial', kept: boolean, parts?: string[] } | null
const keepCopy = raw => {
  try {
    const had = localStorage.getItem(COPY);
    if (had == null || had.length < raw.length) localStorage.setItem(COPY, raw);
    return true;
  } catch (e) { console.warn('could not keep a copy of unreadable saved data', e); return false; }
};
// Stores the app creates on first use, as in `S.food ||= {}` or `S.readiness ||= []` (derived from the source; tests/store-recover
// keeps this list in step). A saved value of the wrong kind there would stop the app at start ("cannot create
// property … on number"), so it is treated as damaged: dropped from the working copy, kept in the unreadable copy.
const LAZY_OBJECTS = 'twin acq acts beauty bioScan board bowls brain brainCheck calmPrefs care cloud club commit dayBrain decision exNotes faith feedback food goals gut gutGuide health hearing help jointKeep khatam lg life longevity measure memory mindAdapt mindTools modelCoverage opps prefs prog ramadanPins reader rehab rehabReports remember remindShown reported reports romTyp run runOffer runPrivacy runSocial senses skin skinCheck skinHair sleepLog suppCheck ticks totals trainLearn trainAsk trainRx validation weekTargets mindLib wear'.split(' ');
const LAZY_LISTS = 'askLog burns calm classes customPrograms easyMoves feels firstChoices fitage gaits goalRecords healthSaved jumps knees lab labels loads maxLog mind mindLog mine oppLog opportunities readiness vbt vitals walkSeen workoutNotes workouts'.split(' ');
export const _lazyShapes = () => ({ objects: [...LAZY_OBJECTS], lists: [...LAZY_LISTS] });
const RECORD_LISTS = ['sessions', 'scans', 'checkins', 'readiness', 'classes']; // lists the app reads record by record at start
const kindOf = v => (Array.isArray(v) ? 'list' : v === null ? 'null' : typeof v);
// Parts of the blank state whose type the app relies on at start (S.sessions.filter, S.profile.name, S.plan.days).
const damaged = o => { const b = blank(), out = []; for (const k of Object.keys(b)) if (k in o && b[k] !== null && kindOf(o[k]) !== kindOf(b[k])) out.push(k); if (isObj(o.plan) && 'days' in o.plan && !Array.isArray(o.plan.days)) out.push('plan');
  for (const k of LAZY_OBJECTS) if (o[k] && typeof o[k] !== 'object') out.push(k); // a number or text where a store belongs
  for (const k of LAZY_LISTS) if (o[k] && !Array.isArray(o[k])) out.push(k);
  return [...new Set(out)]; };

export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch {}
  const o = raw ? parse(raw) : {};
  let s = o ? { ...blank(), ...strip(o) } : blank(), issue = null;
  if (raw && !o) issue = { kind: 'unreadable' };
  else if (o) { const parts = damaged(o); if (parts.length) { issue = { kind: 'partial', parts }; const b = blank(); for (const k of parts) { if (k in b) s[k] = b[k]; else delete s[k]; } } }
  // 23 Dec 2026 (build 2, backend): one bad record inside a list (null, a number, text where a set or a check-in
  // belongs) used to stop the app at start ("Cannot read properties of null"). Such records are left out of the working
  // copy; the copy of everything as it was is kept, as for a damaged part. The good records around them stay.
  if (o) { let dropped = 0; for (const k of RECORD_LISTS) if (Array.isArray(s[k])) { const good = s[k].filter(isObj); dropped += s[k].length - good.length; if (good.length !== s[k].length) s[k] = good; }
    if (dropped) { issue ||= { kind: 'partial', parts: [] }; issue.records = dropped; } }
  if (!live) {
    if (issue) { issue.kept = keepCopy(raw); loadIssue = issue; if (!issue.kept) held = 'unreadable'; }
    live = s; baseRaw = raw; lastId = o?._rev ?? null; remember(lastId, raw);
  }
  return s;
}
/** What load() found wrong with the saved data, or null: { kind: 'unreadable' | 'partial', kept, parts }. */
export const loadProblem = () => loadIssue;
/** The copy of unreadable saved data kept on this phone (text), or null. */
export const unreadableCopy = () => { try { return localStorage.getItem(COPY); } catch { return null; } };

/** Why the last save() returned false: 'full' (the phone refused), 'owner' (another account's data is stored now),
 *  'deleted' (the data was deleted in another window), 'unreadable' (the stored data could not be read and there was
 *  no room to keep a copy of it, so it is not written over) or null. */
export const saveProblem = () => problem;

/** Returns true when saved, false when it was not (see saveProblem), so the screen can say so
 *  (department audit, 17 Dec 2026: a failed save used to be dropped with only a console warning).
 *  `replace: true` (restoring a backup file): write this state as it is, without merging with what is stored. */
export function save(s, { replace = false } = {}) {
  problem = null;
  // The screens of this window were built for the previous data: a set ticked now would land in another account's
  // records (or bring deleted ones back). Nothing more is written from this window until it is reloaded.
  if (held && !replace) { problem = held; return false; }
  if (!live) live = s;
  // Restoring a file onto a phone whose profile says under 18: the phone keeps its own age. An adult's backup must not
  // turn a 16-year-old into an adult and open the adult-only functions (23 Dec 2026, acceptance journey 17). A phone
  // with no age yet takes the file's age, so an adult's own backup still restores on a new phone.
  if (replace) try {
    const cur = JSON.parse(localStorage.getItem(KEY) || 'null')?.profile;
    if (cur && (cur.ageBand === 'under18' || (+cur.age > 0 && +cur.age < 18)) && s && typeof s === 'object') {
      s.profile = { ...(s.profile || {}) };
      for (const k of ['age', 'ageSetAt', 'ageBand']) { if (k in cur) s.profile[k] = cur[k]; else delete s.profile[k]; }
    }
  } catch { /* unreadable stored state: nothing to keep */ }
  for (const k of META) if (k in s) delete s[k];
  let parent = lastId;
  if (!replace) {
    let raw;
    try { raw = localStorage.getItem(KEY); } catch (e) { console.warn('save failed', e); problem = 'full'; return false; }
    if (raw !== baseRaw) {
      const r = reconcile(s, raw);
      if (r !== 'merged' && r !== 'fresh') { problem = held = r; return false; }
      parent = lastId;
    }
  }
  const id = newId(), body = JSON.stringify(s);
  const raw = `{"_rev":${JSON.stringify(id)},"_parent":${JSON.stringify(parent)}${body.length > 2 ? ',' + body.slice(1) : '}'}`;
  try { localStorage.setItem(KEY, raw); } catch (e) { console.warn('save failed', e); problem = 'full'; return false; }
  baseRaw = raw; lastId = id; remember(id, raw);
  if (replace) live = s;
  return true;
}

/**
 * Brings `s` (this tab's copy) up to date with `raw` (what is stored now) and returns:
 *   'fresh'   nothing was stored before this tab and nothing is now: nothing to do;
 *   'merged'  the stored copy and this tab's changes are now both in `s`;
 *   'owner'   the stored data belongs to another account: `s` now holds the stored state, this tab's changes are dropped;
 *   'deleted' the stored data was deleted elsewhere: `s` is now blank.
 */
function reconcile(s, raw) {
  if (raw == null) {
    if (baseRaw == null) return 'fresh';
    adopt(s, blank()); baseRaw = null; lastId = null; return 'deleted';
  }
  const theirsFull = parse(raw);
  if (!theirsFull) { baseRaw = raw; lastId = null; return 'merged'; } // unreadable: this tab's copy is the only good one
  const theirs = { ...blank(), ...strip(theirsFull) }, tid = theirsFull._rev ?? null;
  const baseText = (tid && known.has(tid) && known.get(tid) !== raw ? known.get(tid) : null) ?? (theirsFull._parent && known.get(theirsFull._parent)) ?? baseRaw;
  // What this tab started from, as load() saw it (nothing stored = the blank state, so its defaults are not "changes").
  const base = { ...blank(), ...(baseText ? strip(parse(baseText) || {}) : {}) };
  const own = x => x?.ownerUid || null;
  // Never merge across accounts: the two copies are merged only when they belong to the same account, or when the data
  // belonged to nobody and one side has just signed in (as on one tab, where the first sign-in claims what is on the
  // phone). Anything else (another account, or the stored owner gone because the data was deleted) is not merged.
  if (own(theirs) !== own(s) && !(own(base) == null && (own(s) == null || own(theirs) == null))) {
    adopt(s, theirs); baseRaw = raw; lastId = tid; remember(tid, raw); return 'owner';
  }
  const merged = merge3(base, JSON.parse(JSON.stringify(s)), theirs);
  adopt(s, merged); baseRaw = raw; lastId = tid; remember(tid, raw);
  return 'merged';
}

/**
 * Listens for writes from other tabs (the `storage` event) and merges them into the object load() returned.
 * onChange({ kind }) runs after the merge: kind 'merged' | 'owner' | 'deleted'. Returns a function that stops listening.
 */
export function watch(onChange = () => {}, w = globalThis.window) {
  if (!w?.addEventListener) return () => {};
  const h = e => {
    try { if (e.storageArea && e.storageArea !== w.localStorage) return; } catch { return; }
    if (e.key !== null && e.key !== KEY) return;
    if (!live) return;
    let raw; try { raw = w.localStorage.getItem(KEY); } catch { return; }
    if (raw === baseRaw) return;
    if (held === 'unreadable') return; // this window keeps the unreadable data as it is (see load)
    // Already held (another account's data, or deleted): this window writes nothing, it only shows what is stored.
    if (held) { adopt(live, raw == null ? blank() : { ...blank(), ...strip(parse(raw) || {}) }); baseRaw = raw; return; }
    const kind = reconcile(live, raw);
    if (kind === 'fresh') return;
    if (kind === 'owner' || kind === 'deleted') held = kind;
    // This tab had records the other write did not include (it was written without seeing ours): store the merge.
    if (kind === 'merged' && raw != null && canon(live) !== canon({ ...blank(), ...strip(parse(raw) || {}) })) save(live);
    try { onChange({ kind }); } catch (err) { console.warn('store watch', err); }
  };
  w.addEventListener('storage', h);
  return () => w.removeEventListener('storage', h);
}

/* ---------- Merge ---------- */
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
// Content comparison that ignores the order of keys (a merged object keeps this tab's key order; storage may not).
const canon = v => JSON.stringify(v, (_, x) => (isObj(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x));
const same = (a, b) => a === b || canon(a) === canon(b);
// 26 Dec 2026 (audit T09): a blood result's `id` is its TEST, so two draws of one test were merged as if they were one
// record. Its own resultId tells them apart.
const keyOf = x => (isObj(x) && typeof x.resultId === 'string' && x.resultId ? 'result:' + x.resultId : isObj(x) && (typeof x.id === 'string' || typeof x.id === 'number') ? 'id:' + x.id : 'v:' + canon(x));

/**
 * Three-way merge of plain JSON data. `base`: the version both sides started from; `mine`: this tab; `theirs`: storage.
 * A side that did not change a value takes the other side's; objects merge key by key; lists merge record by record
 * (records with an `id` by id, others by their whole content): a record added on either side is kept once, a record or
 * key removed on either side stays removed, and a record both sides changed takes this tab's version. Any other clash
 * (the same setting changed in both tabs): this tab wins. Exported for tests/store-merge.test.mjs.
 */
export function merge3(base, mine, theirs) {
  if (same(mine, base)) return theirs;
  if (same(theirs, base) || same(mine, theirs)) return mine;
  if (theirs === undefined || mine === undefined) return undefined; // removed on one side, changed on the other
  if (isObj(mine) && isObj(theirs)) {
    const b = isObj(base) ? base : {}, out = {};
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      const v = merge3(b[k], mine[k], theirs[k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  if (Array.isArray(mine) && Array.isArray(theirs)) return mergeList(Array.isArray(base) ? base : [], mine, theirs);
  return mine;
}
function mergeList(base, mine, theirs) {
  const group = list => { const m = new Map(); for (const x of list) { const k = keyOf(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };
  const B = group(base), M = group(mine), T = group(theirs), at = new Map(), out = [];
  // How many copies of a record stay: removals on either side count, an addition made on both sides counts once.
  const keep = k => { const b = B.get(k)?.length || 0, m = M.get(k)?.length || 0, t = T.get(k)?.length || 0; return Math.max(0, b - Math.max(0, b - m, b - t) + Math.max(0, m - b, t - b)); };
  // Their order first, then what only this tab added, in this tab's order.
  for (const list of [theirs, mine]) for (const x of list) {
    const k = keyOf(x), i = at.get(k) || 0;
    if (i >= keep(k)) continue;
    at.set(k, i + 1);
    const m = M.get(k)?.[i], t = T.get(k)?.[i];
    out.push(m !== undefined && t !== undefined ? merge3(B.get(k)?.[i], m, t) : (m !== undefined ? m : t));
  }
  return out;
}

/** Puts `src` into `target` in place, keeping the objects and lists other modules hold (a list keeps the same record
 *  objects where the record is still there, so a reference such as "the set just logged" stays live). */
function adopt(target, src) {
  for (const k of Object.keys(target)) if (!(k in src)) delete target[k];
  for (const [k, v] of Object.entries(src)) {
    if (k === '__proto__') continue; // never write through to Object.prototype (see safeParse)
    const t = Object.prototype.hasOwnProperty.call(target, k) ? target[k] : undefined; // own values only: 'constructor' on a plain object is not data
    if (isObj(t) && isObj(v)) adopt(t, v);
    else if (Array.isArray(t) && Array.isArray(v)) adoptList(t, v);
    else target[k] = v;
  }
}
function adoptList(t, v) {
  const pool = new Map();
  for (const x of t) { const k = keyOf(x); if (!pool.has(k)) pool.set(k, []); pool.get(k).push(x); }
  const next = v.map(x => { const old = pool.get(keyOf(x))?.shift(); if (old && isObj(old) && isObj(x)) { adopt(old, x); return old; } return old !== undefined && !isObj(x) ? old : x; });
  t.splice(0, t.length, ...next);
}

/** Tests only: forget what this module read or wrote. */
export function _resetForTests() { live = null; baseRaw = null; lastId = null; problem = null; held = null; loadIssue = null; known.clear(); }

const day = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

// 19 Dec 2026 (journey brief check 23): only work that may count makes an active day, by the shared rule in
// js/evidence.js recordWhy. Demo, preview, deleted, draft, unconfirmed, warm-up and future entries used to fill Home's
// weekly total and streak. Days here are ACTIVE DAYS, not sessions: two workouts on one day are one active day.
export function activeDays(s, now = Date.now()) {
  const ok = kind => x => recordWhy(kind, x, now) === null;
  // 27 Dec 2026 (safety brief, phase 4): workouts by the day each was planned for, deleted ones out, as everywhere else.
  return new Set([...sessionDays(s, { now }), ...(s.checkins || []).filter(ok('record')).map(x => day(x.at)), ...(s.classes || []).filter(ok('record')).map(x => day(x.at))]);
}

// [J] The rule below is the app's own definition, not a finding (audit 2026-12-22). Since 23 Dec 2026 the coach line on
// Home no longer quotes it (js/return-rule.js); the number is still kept and shown on the reward screen and the ring.
// Streak = consecutive days kept "on plan". Unplanned rest days don't break it (rest is part of
// training); missing a PLANNED day does. With no plan set, one rest day in a row is allowed.
export function streak(s) {
  const days = activeDays(s), planned = new Set(s.plan?.days || []);
  let n = 0, restRun = 0; const d = new Date();
  if (!days.has(day(d))) d.setDate(d.getDate() - 1); // today isn't over yet
  for (let i = 0; i < 400; i++) {
    if (days.has(day(d))) { n++; restRun = 0; }
    else if (planned.size ? planned.has(d.getDay()) : ++restRun > 1) break;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function thisWeek(s) {
  const now = new Date(); const start = new Date(now); start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // Monday
  const from = day(start);
  return [...activeDays(s)].filter(d => d >= from).length;
}

export function daysSinceLast(s) {
  const all = [...(s.sessions || []).filter(x => recordWhy('set', x) === null), ...(s.checkins || []).filter(x => recordWhy('record', x) === null)].map(x => x.at);
  if (!all.length) return null;
  return Math.floor((Date.now() - Math.max(...all)) / 86400000);
}
