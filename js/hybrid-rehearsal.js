// HYROX race rehearsal (27 Dec 2026): one tap per run or station, a time for each, and last time beside it.
// The clock is the saved time of each tap, never a counter, so closing the app or locking the phone loses nothing.
//   full  8 rounds of 1 km and a station, in race order (js/running.js HYROX_STATIONS)
//   half  the first 4 rounds: the same "half simulation" the 12-week plan already sets
// Whether one may start is decided by the checks the app already has (stopFor below); this file adds no medical rule.
// Pure: no DOM, storage or clock. Tested in tests/hyrox-rehearsal.test.mjs.
// Saved in S.hyroxRehearsal (optional): { live: { id, format, weights, note, at, marks: [ms], stopped } | null,
//   list: [{ id, at, format, weights, note, rpe, segs: [{ id, secs }] }] }.
import { HYROX_DIVISIONS, HYROX_STATIONS } from './running.js';
import { runStop, runAdjust } from './run-guard.js';
import { modeOn } from './run-realign.js';

export const FORMATS = Object.freeze({ full: { name: 'Full', rounds: 8, about: '8 runs, 8 stations' }, half: { name: 'Half', rounds: 4, about: 'First 4 runs and stations' } });
export const RUN_M = 1000;       // each run in the race order above
const DOUBLE_TAP_MS = 1000;      // [J] a second tap inside a second is a slip, not a station
const MAX_SECS = 4 * 3600;       // [J] typing check for one part, not a limit on anyone
const KEEP = 60;                 // [J] rehearsals kept
const LOAD = { sledPush: 'sledPush', sledPull: 'sledPull', farmers: 'farmers', lunges: 'lunges', wallBalls: 'wallBall' };

const okFormat = f => (Object.hasOwn(FORMATS, f) ? f : 'full');
export const segments = format => HYROX_STATIONS.slice(0, FORMATS[okFormat(format)].rounds).flatMap((s, i) => [{ id: `run${i + 1}`, kind: 'run', name: `Run ${i + 1}, 1 km` }, { id: s.id, kind: 'station', name: s.name }]);
/** The weight a station is done with, '' when it has none or it is not known. */
export const weightOf = (e, id) => (!LOAD[id] ? '' : e?.weights === 'other' ? (e.note || '') : HYROX_DIVISIONS[e?.weights]?.[LOAD[id]] || '');
export const store = S => { let r = S.hyroxRehearsal; if (!r || typeof r !== 'object' || Array.isArray(r)) r = S.hyroxRehearsal = { live: null, list: [] }; if (!Array.isArray(r.list)) r.list = []; if (r.live && !Array.isArray(r.live.marks)) r.live = null; return r; };
export const peek = S => ({ live: Array.isArray(S?.hyroxRehearsal?.live?.marks) ? S.hyroxRehearsal.live : null, list: Array.isArray(S?.hyroxRehearsal?.list) ? S.hyroxRehearsal.list : [] });

/* ---------- May it start? ---------- */
/** Why no rehearsal may start now, or ''. ctx: js/app.js runGuardCtx(). It is race effort for the whole body, so every
 *  existing hold, a rest or recovery day, any sore area and "no hard running" all stop it. */
export function stopFor(ctx = {}, S = {}, today = '') {
  const stop = runStop(ctx); if (stop) return stop;
  if (ctx.gate?.exercise === false) return ctx.gate.text || 'No rehearsal today.';
  if (ctx.areas?.length) return 'Your plan is working around a sore area. The rehearsal waits until it is clear.';
  if (['pregnancy.safer', 'postpartum.safer', 'bp-heart.no-max'].some(id => ctx.guards?.active?.includes(id))) return 'Hard running is off for now, so there is no race rehearsal.';
  const mode = modeOn(S, today);
  if (mode === 'rest' || mode === 'back') return 'Your runs are resting. The rehearsal waits too.';
  if (mode === 'ease') return 'You are easing back in. The rehearsal waits until your usual runs are back.';
  return '';
}
/** The check-in, heat and Ramadan lines the run screens already use. They inform; they do not stop it. */
export const notesFor = (ctx = {}) => runAdjust(ctx, [{ kind: 'run', band: 'race', type: 'simulation' }]).lines;

/* ---------- During ---------- */
export function start(S, { format, weights = '', note = '', now }) {
  const r = store(S); if (r.live) return r.live;
  return (r.live = { id: `hx${now.toString(36)}`, format: okFormat(format), weights: cleanWeights(weights), note: cleanNote(weights, note), at: now, marks: [], stopped: false });
}
const cleanWeights = w => (w === 'other' || Object.hasOwn(HYROX_DIVISIONS, w) ? w : '');
const cleanNote = (w, n) => (w === 'other' ? String(n || '').trim().slice(0, 80) : '');
export const isOver = live => !!live && (live.stopped || live.marks.length >= segments(live.format).length);
/** Where it is now: { seg, i, of, part, total } with times in seconds from the saved taps. */
export function progress(live, now) {
  const segs = segments(live.format), i = live.marks.length, from = i ? live.marks[i - 1] : live.at, end = isOver(live) ? from : Math.max(from, now);
  return { seg: isOver(live) ? null : segs[i], next: segs[i + 1] || null, i, of: segs.length, part: Math.floor((end - from) / 1000), total: Math.floor((end - live.at) / 1000) };
}
/** One tap: this run or station is finished. Returns true when it counted. */
export function mark(S, now) {
  const l = store(S).live; if (!l || isOver(l)) return false;
  const from = l.marks.at(-1) ?? l.at; if (now - from < DOUBLE_TAP_MS) return false; // also a phone clock set back
  l.marks.push(now); return true;
}
export function unmark(S) { const l = store(S).live; if (!l || !l.marks.length) return false; l.marks.pop(); l.stopped = false; return true; }
/** Stop early: finished parts are kept, the part under way is not timed. */
export function stopHere(S, on = true) { const l = store(S).live; if (!l) return false; l.stopped = on; return true; }
export const drop = S => { store(S).live = null; };
/** Save what was done. The app's own training record gets it too, as a recorded run does. Null with nothing timed. */
export function save(S, { rpe } = {}) {
  const r = store(S), l = r.live; if (!l || !isOver(l) || !l.marks.length) return null;
  const segs = segments(l.format).slice(0, l.marks.length).map((s, i) => ({ id: s.id, secs: Math.round((l.marks[i] - (i ? l.marks[i - 1] : l.at)) / 1000) }));
  const e = { id: l.id, at: l.at, format: l.format, weights: l.weights, note: l.note, rpe: cleanRpe(rpe), segs };
  r.list = [...r.list.filter(x => x.id !== e.id), e].slice(-KEEP); r.live = null;
  record(S, e); return e;
}
const cleanRpe = v => { const n = Math.round(+v); return n >= 1 && n <= 10 ? n : 8; }; // [J] race effort when it is not answered
export const totalOf = e => (e?.segs || []).reduce((a, s) => a + (s.secs || 0), 0);
export const isWhole = e => (e?.segs || []).length === segments(e?.format).length;

/** The training record's own entry (load and session), kept in step with an edit or a delete. */
function unrecord(S, id) { if (S.sessions) S.sessions = S.sessions.filter(s => s.workoutId !== id); if (S.loads) S.loads = S.loads.filter(l => l.rehearsalId !== id); }
function record(S, e) {
  unrecord(S, e.id); const secs = totalOf(e), km = e.segs.filter(s => s.id.startsWith('run')).length * RUN_M / 1000;
  (S.loads ||= []).push({ at: e.at, rpe: e.rpe, minutes: Math.round(secs / 60), kind: 'run', rehearsalId: e.id });
  (S.sessions ||= []).push({ at: e.at, ex: 'run', name: 'HYROX rehearsal', reps: 0, secs, good: 0, guided: true, kind: 'run', km, workoutId: e.id, setId: e.id, kmSource: 'prescribed' });
}

/* ---------- Afterwards ---------- */
/** 'm:ss' or 'h:mm:ss' to seconds, or null for a typing slip. */
export function parseTime(v) {
  const m = String(v ?? '').trim().match(/^(?:(\d{1,2}):)?(\d{1,3}):(\d{2})$/); if (!m || +m[3] > 59 || (m[1] != null && +m[2] > 59)) return null;
  const s = (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3]; return s > 0 && s <= MAX_SECS ? s : null;
}
export function fmt(secs) { const s = Math.max(0, Math.round(secs)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; }
/** Change times, weights or effort. times: { segId: 'm:ss' }. Returns { ok } or { ok: false, bad: segId } with nothing changed. */
export function edit(S, id, { times = {}, weights, note, rpe } = {}) {
  const e = store(S).list.find(x => x.id === id); if (!e) return { ok: false };
  const segs = []; for (const s of e.segs) { if (!Object.hasOwn(times, s.id)) { segs.push(s); continue; } const secs = parseTime(times[s.id]); if (secs == null) return { ok: false, bad: s.id }; segs.push({ ...s, secs }); }
  e.segs = segs; if (weights !== undefined) { e.weights = cleanWeights(weights); e.note = cleanNote(weights, note); } if (rpe !== undefined) e.rpe = cleanRpe(rpe);
  record(S, e); return { ok: true };
}
export function remove(S, id) { const r = store(S), n = r.list.length; r.list = r.list.filter(x => x.id !== id); unrecord(S, id); return r.list.length < n; }

/* ---------- Beside last time ---------- */
/** The latest earlier rehearsal of the SAME format, or null. A half is never set beside a full. */
export const lastOf = (list, format, before = Infinity) => (list || []).filter(x => x.format === format && x.at < before && x.segs?.length).sort((a, b) => b.at - a.at)[0] || null;
const norm = t => String(t).toLowerCase().replace(/\s+/g, ' ').trim();
/** 'same' | 'different' | 'unknown' for one station's weight. */
function weightSame(a, b, id) {
  if ((a.weights === 'doubles') !== (b.weights === 'doubles')) return a.weights && b.weights ? 'different' : 'unknown'; // shared work is not the same station
  if (!LOAD[id]) return 'same';
  const x = weightOf(a, id), y = weightOf(b, id); return !x || !y ? 'unknown' : norm(x) === norm(y) ? 'same' : 'different';
}
/**
 * @returns { rows: [{ id, name, kind, secs, prev, diff, weight }], total, prevTotal, totalDiff, weights, prevAt }
 *   diff in seconds (minus = faster), null with nothing to compare. Totals are compared only when both were finished.
 *   weights: 'same' | 'different' | 'unknown' over the stations both did, null with no last time.
 */
export function compare(e, prev) {
  const by = new Map((prev?.format === e.format ? prev.segs : []).map(s => [s.id, s.secs])), names = new Map(segments(e.format).map(s => [s.id, s]));
  const rows = e.segs.map(s => { const p = by.get(s.id) ?? null, x = names.get(s.id) || { name: s.id, kind: 'station' }; return { id: s.id, name: x.name, kind: x.kind, secs: s.secs, prev: p, diff: p == null ? null : s.secs - p, weight: p == null || x.kind === 'run' ? null : weightSame(e, prev, s.id) }; });
  const w = rows.map(r => r.weight).filter(Boolean), whole = by.size > 0 && isWhole(e) && isWhole(prev), total = totalOf(e), prevTotal = whole ? totalOf(prev) : null;
  return { rows, total, prevTotal, totalDiff: whole ? total - prevTotal : null, weights: !by.size ? null : w.includes('different') ? 'different' : w.includes('unknown') ? 'unknown' : 'same', prevAt: by.size ? prev.at : null };
}
export const diffText = d => (d == null ? '' : d === 0 ? 'same' : `${fmt(Math.abs(d))} ${d < 0 ? 'faster' : 'slower'}`);
