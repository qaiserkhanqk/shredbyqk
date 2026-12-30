// May a NEW race or sprint plan be started? One answer for every route (QK, 29 Dec 2026).
//
// QK's decision, pending clinical review. It is NOT an evidence claim and no source is given for it: while she is pregnant
// no new race or sprint plan starts, by any route. Easy running stays unless her answers or her doctor rule it out
// (js/run-guard.js runStop decides that, as before). A plan she already has is not touched: its hard runs are already
// shown easy (js/run-offer.js easyRuns).
//
// When the pregnancy ends:
//   after a birth   the existing rule decides: her care team's approval and a clear readiness check (js/lifestage-card.js impactReady)
//   after a loss, or an ending with no birth said   no rule exists, so race plans STAY closed; nothing here reopens them by
//                   itself. What should reopen them is on the clinician list.
// To hold after the stage is no longer said anywhere, profile.stageRace is kept, like stageCut beside it:
//   { closed, at, preg: she was pregnant at the last save, ended: the day that stopped, unclear, fresh }
// Two answers are not an ending: a tap put right within minutes, and "breastfeeding" said after the old single tick
// ("pregnant or breastfeeding"). Both clear the pause.
// Reads the app's one source for life stages (js/lifestage.js). Pure: no DOM, storage or clock. Tests: tests/race-gate.test.mjs.
import { lifeStage } from './lifestage.js';
import { impactReady } from './lifestage-card.js';
import { localDay } from './local-day.js';

/** Every place that writes a running, hybrid or programme plan, and what it asks here. tests/race-gate.test.mjs reads the
 *  code and fails when a writer is not on this list, so a new route cannot skip the rule. */
export const ROUTES = Object.freeze([
  { id: 'running-page', file: 'js/run-ui.js', at: 'function startPlan(', asks: 'raceBlocked', who: 'Running page: Start this plan, after filming, or skipping it' },
  { id: 'hybrid-setup', file: 'js/hybrid-ui.js', at: 'function trySave(', asks: 'easyIfPaused', who: 'Hybrid set-up, and half marathon first' },
  { id: 'sign-up', file: 'js/app.js', at: 'function applyObPreview(', asks: 'raceBlocked', who: 'Sign-up: Use my plan (race week, sport or programme)' },
  { id: 'change-goal', file: 'js/app.js', at: 'function flowApply(', asks: 'flowPlan(', who: 'Change goal, + Add, Add gym, the HYROX door from any page' },
  { id: 'programme-picker', file: 'js/app.js', at: 'function startProgram(', asks: 'raceAway', who: 'Programme picker, Change programme, a programme she wrote' },
  { id: 'coach', file: 'js/app.js', at: 'function startAssigned(', asks: 'raceAway', who: 'A programme the coach set, from Home' },
  { id: 'sport-sheet', file: 'js/app.js', at: 'const s1 = e.target.closest(\'[data-sport]\')', asks: 'raceAway', who: 'Train for your sport: sport, position, season' },
  { id: 'performance-lab', file: 'js/app.js', at: 'setAthlete: (sport, role) =>', asks: 'raceBlocked', who: 'Performance Lab: sport picked there' },
  { id: 'quick-start', file: 'js/quickstart.js', at: 'export function tempStrength(', asks: 'raceBlocked', who: 'Quick start: today\'s strength session' },
  { id: 'muhammad', file: 'js/app.js', at: 'function paSport(', asks: 'raceBlocked', who: 'Muhammad: "I run marathons"' },
]);

/** Running plans with no race and no sprinting in them. Everything else counts as a race or sprint plan, so a new one is closed until it is listed here. */
export const EASY_PLANS = Object.freeze(['first5k', 'general', 'base']);
const RACE_SPORTS = /^ath-(marathon|hyrox)-/, RACE_PROGRAMS = ['raceReady'];
export const isRaceRun = id => !!id && !EASY_PLANS.includes(id);
/** An id, or the programme itself: a copy she edited has a new id and keeps the goal it was copied from. */
export const isRaceProgram = p => { const id = String(p?.id ?? p ?? ''); return RACE_PROGRAMS.includes(id) || RACE_SPORTS.test(id) || p?.goal === 'HYROX' || isRaceSport(p?.athlete?.sport); };
export const isRaceSport = sport => sport === 'marathon' || sport === 'hyrox';
/** kind: 'run' (js/running.js TEMPLATES, js/run-adapter.js RUN_GOALS) or 'program' (js/programs.js, js/athletes.js ids). */
export const isRace = (kind, id) => (kind === 'program' ? isRaceProgram(id) : isRaceRun(id));

/** Are new race and sprint plans closed for her now? A stage that cannot be read counts as closed. */
export function racePaused(S, now = Date.now()) {
  try {
    const l = lifeStage(S || {}), was = S?.profile?.stageRace; if (l.pregnant) return true;
    if (l.postpartum) return was?.preg === true || was?.ended === localDay(now) || !impactReady(S, now).ok; // never on the day it ended, even with an approval
    return was?.closed === true;
  } catch (e) { console.warn('race gate', e); return true; }
}
/** Is starting this one blocked? The plan she is already on never is. */
export const raceBlocked = (S, kind, id, { current = null, now = Date.now() } = {}) => isRace(kind, id) && (id?.id ?? id) !== current && racePaused(S, now);
const PUT_RIGHT_MS = 10 * 60e3; // [J] a wrong tap is put right within minutes
/** Every "yes" has a date and none is older than a few minutes: it may still be a wrong tap. */
function justSaid(p, l, now) {
  const from = p.lifeStageFrom || {}, dates = l.from.map(k => from[k]?.at);
  return dates.length > 0 && dates.every(t => Number.isFinite(t) && now - t <= PUT_RIGHT_MS);
}
/** Keep the answer for after the pregnancy. Called on every save and at start-up. True when something was written. */
export function noteRacePause(S, now = Date.now()) {
  const p = S?.profile; if (!p) return false;
  let l; try { l = lifeStage(S); } catch { return false; }
  const was = p.stageRace, put = v => { if (v) p.stageRace = v; else delete p.stageRace; return true; };
  const fresh = !was && justSaid(p, l, now) ? { fresh: true } : {};
  if (l.pregnant) {
    if (!was?.closed || !was.preg) return put({ closed: true, at: now, preg: true, ...(l.unclear && !was?.closed ? { unclear: true } : {}), ...fresh });
    if (was.unclear && !l.unclear) { const { unclear, ...rest } = was; return put(rest); }
    return false;
  }
  if (was?.closed && !l.postpartum && ((was.fresh && now - was.at <= PUT_RIGHT_MS) || (was.unclear && l.breastfeeding))) return put(null);
  if (was?.preg) return put({ closed: true, at: was.at, ended: localDay(now) });
  if (l.postpartum) {
    const open = !racePaused(S, now);
    if (open && was?.closed) return put({ closed: false, at: now });
    if (!open && !was?.closed) return put({ closed: true, at: now, ...fresh });
  }
  return false;
}
/** A restored backup made before the pause keeps the pause. @returns true when it was carried over. */
export function carryPause(from, to) {
  const r = from?.profile?.stageRace; if (!r?.closed || !to?.profile || to.profile.stageRace?.closed) return false;
  to.profile.stageRace = { closed: true, at: r.at, ...(r.preg ? { preg: true } : {}), ...(r.ended ? { ended: r.ended } : {}) }; return true;
}

/** Said on the page. It names no reason: other people may see the screen, and the old single tick does not say which stage it is. */
export const RACE_WAIT = 'Race plans can wait for now.', RACE_LINE = `${RACE_WAIT} Easy running is here for you.`;
/** The words for a screen, or '' when nothing is paused. canRun false: running itself is off for her (runStop), so it is not offered. */
export const raceWords = (S, canRun = true, now = Date.now()) => (racePaused(S, now) ? (canRun ? RACE_LINE : RACE_WAIT) : '');
/** The set-up answers of js/flow-ui.js with easy running in place of the race, on a copy. */
export function easyFlow(S, f, now = Date.now()) {
  if (f?.main !== 'sport' || !(f.sport === 'hyrox' || (f.sport === 'running' && isRaceRun(f.runGoal))) || !racePaused(S, now)) return f;
  const { raceDate, raceAsk, division, ...rest } = f; return { ...rest, sport: 'running', runGoal: 'general' };
}
/** The same hybrid week with easy running in place of the new race; a race week she already has (current) keeps its own race. Untouched when nothing is paused, or it has no race. */
export function easyIfPaused(S, cfg, { current = null, now = Date.now() } = {}) {
  if (!cfg?.run) return cfg;
  let out = cfg;
  if (raceBlocked(S, 'run', cfg.run.goal, { current, now })) { const { v2, days, level } = cfg.run, own = current && isRaceRun(current) && S.hybrid?.run?.goal === current ? S.hybrid : null;
    out = own ? { ...out, race: own.race ?? null, run: { ...own.run, days } } : { ...out, race: null, run: { ...(v2 ? { v2 } : {}), goal: 'general', days, ...(level ? { level } : {}) } }; }
  // Marathon or HYROX as the sport beside the running is a race plan too; the gym takes its place.
  if (out.side?.kind === 'sport' && isRaceSport(out.side.sport) && S?.hybrid?.side?.sport !== out.side.sport && racePaused(S, now)) out = { ...out, side: { kind: 'gym', goal: 'general', days: 2 } };
  return out;
}
