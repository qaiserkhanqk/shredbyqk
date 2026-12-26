// One small engine for the two alertness checks (Mind and Twin brief, item 2, 26 Dec 2026). Pure: no DOM, no storage.
//
// Before this date a cue nobody answered was stored as a number (5000 ms in Mind, 30000 ms in Body check), so every
// reader took it for a very slow tap: twelve missed cues gave "12 taps, median 5000 ms". Now each cue has a type:
//   tap          a response, with its time. A slow tap is still a tap.
//   early        a tap before the cue, or under 100 ms (a guess, not a reaction).
//   miss         no tap before the cue timed out. Counted as a lapse, never as a time.
//   interrupted  the app was left. The whole run is dropped; nothing is saved.
//
// Two checks, kept apart on purpose. They wait and count lapses differently, so their numbers are never pooled:
//   MIND    waits 2 to 10 s, a lapse is slower than 500 ms, a cue times out at 5 s (js/brain.js PVT).
//   VITALS  waits 2 to 5 s, a lapse is 355 ms or slower, a cue times out at 30 s (js/hr.js PVT, PVT-B, Basner 2011,
//           PMID 22025811: that study waited 1 to 4 s, so this is not the same test and we do not say it is).
// The key names the check and its version. Change a wait, a limit or how a cue is scored, and the version goes up:
// readings from another version, another length, or from before versions were stored are kept but never compared.
import { localDay } from './local-day.js';

export const FALSE_MS = 100; // under this a tap is a guess (Basner 2011, PMID 22025811)
export const MIN_TAPS = 1;   // [J] fewest valid taps for a result to exist at all. [Q] whether a baseline should need more.
export const MIND = Object.freeze({ key: 'mind-alertness.2', timeoutMs: 5000, slow: ms => ms > 500 });
export const VITALS = Object.freeze({ key: 'vitals-alertness.2', timeoutMs: 30000, slow: ms => ms >= 355 });

/** One cue as { type, rt }. Takes the typed form, and the older ones: a number, null (early), { rt }, { falseStart }. */
export function outcome(x, check) {
  const o = x == null ? { type: 'early' } : typeof x === 'number' ? { rt: x } : x;
  if (o.type && o.type !== 'tap') return { type: o.type, rt: null };
  if (o.falseStart || !Number.isFinite(o.rt) || o.rt < FALSE_MS) return { type: 'early', rt: null };
  return o.rt >= check.timeoutMs ? { type: 'miss', rt: null } : { type: 'tap', rt: o.rt };
}
/** Counts for a run. lapses = slow taps plus misses; the two parts are given separately as well. */
export function tally(trials, check) {
  const all = (trials || []).map(x => outcome(x, check)), count = k => all.filter(o => o.type === k).length;
  const taps = all.filter(o => o.type === 'tap').map(o => o.rt), slow = taps.filter(check.slow).length, missed = count('miss');
  return { taps, n: taps.length, attempted: taps.length + missed, missed, slow, lapses: slow + missed, falseStarts: count('early'), interrupted: count('interrupted') > 0, ok: taps.length >= MIN_TAPS && !count('interrupted') };
}
/** What is stored beside a result. timing: nobody has measured the screen's own delay on this phone, and it says so. */
export const stamp = (check, { secs, at }) => ({ protocol: check.key, secs, day: localDay(at), tzMin: -new Date(at).getTimezoneOffset(), interrupted: false, timing: 'not checked' });

/** Is this saved entry (Mind's or Body check's) a real result? Old all-missed ones are left in the record but are not. */
export function isCheck(e) {
  if (!e || e.interrupted) return false;
  if (e.n != null && !(e.n >= MIN_TAPS)) return false;
  if (e.kind === 'pvt') return e.speed > 0 && !((e.medianRT ?? 0) >= VITALS.timeoutMs);
  return e.median > 0 && e.median < MIND.timeoutMs;
}
/** Only entries with the same key may be compared. */
export const checkKey = e => `${e?.protocol || 'older'}|${e?.secs ?? '?'}`;
/** The latest valid result of each local day, oldest first. A retry the same day replaces, it never adds a day. */
export function perDay(list) {
  const by = new Map(); for (const e of [...list].filter(isCheck).sort((a, b) => a.at - b.at)) by.set(e.day || localDay(e.at), e);
  return [...by.values()];
}
/** Did the person actually play this saved game? A session where nothing was tapped is not one. */
export function realGame(g) {
  if (!g) return false;
  if (g.game === 'pvt') return isCheck(g) || (g.median === undefined && g.n === undefined && !g.interrupted); // no result fields at all: nothing says it was empty
  if (g.game === 'gonogo') return g.meanRT !== null || g.commissions > 0;
  if (g.game === 'edge') return !(g.hits === 0 && !(g.wrong > 0) && !(g.centrePct > 0));
  if (g.game === 'timing') return !(g.missed > 0 && g.meanAbs === 1500); // every ball missed: js/brain.js TTC.lateMs each time
  if (g.game === 'nback') return !(g.hits === 0 && g.falseAlarms === 0);
  return true;
}
export const realGames = (list = []) => (list || []).filter(realGame);
