// No new race or sprint plan in pregnancy, by any route (QK, 29 Dec 2026; pending clinical review).
// The second half reads the code: a new place that writes a plan fails here until it is on ROUTES and asks the rule.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as G from '../js/race-gate.js';
import { TEMPLATES } from '../js/running.js';
import { RUN_GOALS } from '../js/run-adapter.js';
import { PROGRAMS } from '../js/programs.js';
import { raceConfig } from '../js/signup-flow.js';
import { hybridWeek } from '../js/hybrid.js';
import { fromTemplate, finalize } from '../js/builder.js';
import { setLifeStage, dropLifeStage } from '../js/lifestage.js';
import { applyCard, setRunOk, setReadiness, answerFollowUp } from '../js/lifestage-card.js';
import { tempStrength } from '../js/quickstart.js';

const now = new Date('2026-12-29T10:00:00').getTime(), DAY = 864e5;
const said = (src, stage) => { const S = { profile: {} }; setLifeStage(S.profile, src, stage, now); return S; };
const preg = said('health', { pregnant: true });

/* ---- What counts as a race or sprint plan ---- */
const open = Object.keys(TEMPLATES).filter(k => !G.isRaceRun(k));
assert.deepEqual(open.sort(), ['base', 'first5k', 'general']);
assert.deepEqual(RUN_GOALS.filter(g => !G.isRaceRun(g.id)).map(g => g.id), ['general']);
assert.equal(G.isRaceRun('ultra-of-the-future'), true, 'a running plan nobody has listed is closed, not open');
for (const p of PROGRAMS) assert.equal(G.isRaceProgram(p), p.id === 'raceReady', p.id);
for (const id of ['ath-marathon-first-pre', 'ath-hyrox-open-peak', 'raceReady']) assert.equal(G.isRaceProgram(id), true, id);
assert.equal(G.isRaceProgram('ath-cricket-spin-pre'), false);
const copy = finalize(fromTemplate(PROGRAMS.find(p => p.id === 'raceReady'), now));
assert.notEqual(copy.id, 'raceReady'); assert.equal(G.isRaceProgram(copy), true, 'her own copy of the HYROX programme');

/* ---- Pregnant, said anywhere ---- */
for (const src of ['health', 'cycle', 'card', 'skin']) assert.equal(G.racePaused(said(src, { pregnant: true }), now), true, src);
assert.equal(G.racePaused({ profile: { healthFlags: ['pregnant'] } }, now), true, 'the old single tick');
assert.equal(G.racePaused({ profile: {} }, now), false); assert.equal(G.racePaused({}, now), false);
assert.equal(G.racePaused(said('health', { trying: true }), now), false);
assert.equal(G.racePaused(said('health', { breastfeeding: true }), now), false);
for (const id of ['k5', 'k10', 'half', 'marathon', 'hyrox', 'sprint', 'speed']) assert.equal(G.raceBlocked(preg, 'run', id, { now }), true, id);
for (const id of G.EASY_PLANS) assert.equal(G.raceBlocked(preg, 'run', id, { now }), false, id);
assert.equal(G.raceBlocked(preg, 'program', 'raceReady', { current: 'raceReady', now }), false, 'the plan she already has');
assert.equal(G.raceBlocked(preg, 'program', undefined, { now }), false);
assert.equal(G.racePaused({ get profile() { throw new Error('broken'); } }, now), true, 'cannot be read: closed');

/* ---- After it ends ---- */
{ const S = said('health', { pregnant: true });
  assert.equal(G.noteRacePause(S, now), true); assert.equal(G.noteRacePause(S, now), false, 'written once');
  const end = now + 3600e3; setLifeStage(S.profile, 'health', { pregnant: false }, end); G.noteRacePause(S, end);
  assert.equal(G.racePaused(S, end), true, 'the same day');
  G.noteRacePause(S, now + 400 * DAY); assert.equal(G.racePaused(S, now + 400 * DAY), true, 'time alone never opens them');
  dropLifeStage(S.profile, 'health'); assert.equal(G.racePaused(S, now), true, 'the answer deleted');
  // A birth: the existing approval and readiness check decide.
  S.profile = { stageRace: S.profile.stageRace }; setLifeStage(S.profile, 'health', { postpartum: true }, now);
  assert.equal(G.racePaused(S, now), true, 'no approval yet'); }
{ const S = { profile: { stageRace: { closed: true, at: now - 90 * DAY } } };
  applyCard(S, { picks: ['postpartum'], use: true }, now - 60 * DAY); assert.equal(G.racePaused(S, now), true);
  setRunOk(S, true, now - DAY); assert.equal(G.racePaused(S, now), true, 'approval without the readiness check'); answerFollowUp(S, 'ppSince', 'm3-6', now - DAY); assert.equal(G.racePaused(S, now), true, 'nor with the birth months ago');
  setReadiness(S, [], now); assert.equal(G.racePaused(S, now), false, 'approved and ready');
  assert.equal(G.noteRacePause(S, now), true); assert.equal(S.profile.stageRace.closed, false); }
assert.equal(G.noteRacePause({ profile: {} }, now), false); assert.equal(G.noteRacePause({}, now), false);

/* ---- The weeks that come out ---- */
for (const f of [{ main: 'sport', sport: 'hyrox', raceDate: '2027-04-01', raceAsk: true, division: 'open', adds: [] }, { main: 'sport', sport: 'running', runGoal: 'marathon', adds: [] }, { main: 'sport', sport: 'running', runGoal: 'speed', adds: ['gym'] }]) {
  const keep = JSON.stringify(f), e = G.easyFlow(preg, f, now); assert.equal(JSON.stringify(f), keep, 'her answers are not changed');
  assert.equal(e.sport, 'running'); assert.equal(e.runGoal, 'general'); assert.equal('raceDate' in e, false);
  assert.equal(G.easyFlow({ profile: {} }, f, now), f);
  const cfg = raceConfig(e, { total: 4, today: '2026-12-29', now }); assert.equal(cfg.run.goal, 'general'); assert.equal(cfg.race, null);
  assert.equal(hybridWeek({ ...cfg, week: 1, weekStart: '2026-12-28', S: {} }).ok, true);
}
/* ---- Faults the independent check found ---- */
const save = (S, t) => G.noteRacePause(S, t), H = 3600e3;
{ const S = { profile: {} }; applyCard(S, { picks: ['pregnant'], use: true }, now); save(S, now); assert.equal(G.racePaused(S, now), true);
  applyCard(S, { picks: ['none'], use: true }, now + 5e3); save(S, now + 5e3); assert.equal(G.racePaused(S, now + 5e3), false, 'a wrong tap put right at once'); assert.equal('stageRace' in S.profile, false); }
{ const S = { profile: {} }; applyCard(S, { picks: ['pregnant'], use: true }, now - 90 * DAY); save(S, now); // said long before this rule existed
  applyCard(S, { picks: ['none'], use: true }, now + 5e3); save(S, now + 5e3); assert.equal(G.racePaused(S, now + 5e3), true, 'an old answer ending is not a wrong tap'); }
{ const S = { profile: { healthFlags: ['pregnant'] } }; save(S, now); assert.equal(G.racePaused(S, now), true);
  applyCard(S, { picks: ['breastfeeding'], use: true }, now + DAY); save(S, now + DAY); assert.equal(G.racePaused(S, now + DAY), false, 'the old tick meant breastfeeding'); }
{ const S = { profile: { healthFlags: ['pregnant'] } }; save(S, now); applyCard(S, { picks: ['pregnant'], use: true }, now + DAY); save(S, now + DAY);
  applyCard(S, { picks: ['breastfeeding'], use: true }, now + 60 * DAY); save(S, now + 60 * DAY); assert.equal(G.racePaused(S, now + 60 * DAY), true, 'the old tick meant pregnant'); }
{ const S = { profile: {} }; applyCard(S, { picks: ['postpartum'], use: true }, now - DAY); save(S, now); applyCard(S, { picks: ['none'], use: true }, now); save(S, now);
  assert.equal(G.racePaused(S, now), true, 'unticking the recovery is not an approval'); }
{ const S = { profile: {} }; applyCard(S, { picks: ['pregnant'], use: true }, now - 90 * DAY); save(S, now - 90 * DAY);
  applyCard(S, { picks: ['postpartum'], use: true }, now); assert.equal(G.racePaused(S, now), true); save(S, now); setRunOk(S, true, now); setReadiness(S, [], now); save(S, now + H);
  assert.equal(G.racePaused(S, now + H), true, 'approved on the day it ended: not that day'); assert.equal(G.racePaused(S, now + DAY), true, 'birth not known to be 6 weeks ago: still paused (30 Dec 2026)'); answerFollowUp(S, 'ppSince', 'm3-6', now);
  assert.equal(G.racePaused(S, now + H), true, 'and still not that day'); assert.equal(G.racePaused(S, now + DAY), false, 'the existing check decides from the next day');
  save(S, now + DAY); setReadiness(S, ['pain'], now + 2 * DAY); const c = S.profile.lifeCard; if (c.readiness.ok) c.readiness.ok = false; save(S, now + 2 * DAY);
  applyCard(S, { picks: ['none'], use: true }, now + 3 * DAY); save(S, now + 3 * DAY); assert.equal(G.racePaused(S, now + 3 * DAY), true, 'symptoms came back, then unticked'); }
assert.equal(G.isRaceProgram({ id: 'my-abc', goal: 'Marathon · Pre-season', athlete: { sport: 'marathon' } }), true, 'an old copy of the marathon sport programme');
{ const old = { profile: {} }; assert.equal(G.carryPause({ profile: { stageRace: { closed: true, at: now } } }, old), true); assert.equal(G.racePaused(old, now), true); assert.equal(G.carryPause({ profile: {} }, { profile: {} }), false); }
{ const f = { main: 'muscle' }; assert.equal(G.easyFlow(preg, f, now), f); }
const race = { startedAt: now, race: { date: '2027-04-01' }, run: { v2: true, goal: 'hyrox', days: 3, planWeeks: 12, baseWeeks: 2 }, side: { kind: 'gym', goal: 'general', days: 2 }, priority: 'run' };
const eased = G.easyIfPaused(preg, race, { now });
assert.deepEqual([eased.run.goal, eased.run.days, eased.race, 'planWeeks' in eased.run], ['general', 3, null, false]); assert.equal(race.run.goal, 'hyrox');
assert.equal(G.easyIfPaused(preg, race, { current: 'hyrox', now }), race, 'the week she already has can be edited');
assert.equal(G.easyIfPaused({ profile: {} }, race, { now }), race);
{ const S = { ...structuredClone(preg), hybrid: { run: { goal: 'half', days: 4 }, race: null, side: race.side } }, out = G.easyIfPaused(S, race, { current: 'half', now });
  assert.deepEqual([out.run.goal, out.run.days], ['half', 3], 'an old draft never swaps the race she already has'); }
assert.equal(G.easyIfPaused(preg, { ...race, run: { goal: 'general', days: 3 }, side: { kind: 'sport', sport: 'hyrox', practiceDays: [1] } }, { now }).side.kind, 'gym');
{ const S = structuredClone(preg); assert.equal(tempStrength(S, { id: 'raceReady', today: 'x', days: [1] }), false); assert.equal(S.program, undefined); }

/* ---- The words ---- */
for (const t of [G.RACE_LINE, G.RACE_WAIT]) assert.ok(!/pregnan|baby|birth|week \d|until|risk|danger|doctor/i.test(t) && t.length < 80, t);
assert.equal(G.raceWords({ profile: {} }), ''); assert.ok(!/running/i.test(G.raceWords(preg, false, now)), 'running is off: not offered'); assert.ok(/easy running/i.test(G.raceWords(preg, true, now)));

/* ---- Every route: whoever writes a plan is on the list and asks first ---- */
const root = new URL('../js/', import.meta.url), files = [...readdirSync(root).filter(f => f.endsWith('.js')).map(f => `js/${f}`), ...readdirSync(new URL('cycle/', root)).filter(f => f.endsWith('.js')).map(f => `js/cycle/${f}`)];
const WRITES = /\b(?:S|X\.S|A\.S|ctx\.S|S\(\)|X\.S\(\)|A\.S\(\))\.(?:hybrid|program) = (?!=|null\b)|\bR\.plan = (?!=|null\b)|\brun\.plan = (?!=|null\b)/g;
// Not a new plan: the set-up is drawn over a draft and put back in the same line; a moved run stays in the same plan;
// training level on the programme she is on.
const SAME_PLAN = [/^S\(\)\.hybrid = (draft\(\)|keep|d);/, /^run\.plan = Object\.keys\(moves\)/, /^S\.program = \{ \.\.\.S\.program, blockStart/];
const EXPECT = { 'running-page': 1, 'hybrid-setup': 1, 'sign-up': 2, 'change-goal': 2, 'programme-picker': 1, coach: 1, 'sport-sheet': 2, 'performance-lab': 1, 'quick-start': 1, muhammad: 1 };
const got = {}, stray = [];
for (const file of files) {
  const src = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  for (const m of src.matchAll(WRITES)) {
    if (SAME_PLAN.some(r => r.test(src.slice(m.index, m.index + 60)))) continue;
    const r = G.ROUTES.filter(x => x.file === file).map(x => ({ ...x, i: src.lastIndexOf(x.at, m.index) })).filter(x => x.i >= 0).sort((a, b) => b.i - a.i)[0];
    if (!r || m.index - r.i > 6000 || !src.slice(r.i, m.index).includes(r.asks)) stray.push(`${file}:${src.slice(0, m.index).split('\n').length}`);
    else got[r.id] = (got[r.id] || 0) + 1;
  }
}
assert.deepEqual(stray, [], 'a plan is written here without asking js/race-gate.js; add it to ROUTES and ask first');
assert.deepEqual(got, EXPECT, 'a route writes more or fewer plans than listed: check it asks, then update EXPECT');
assert.deepEqual(G.ROUTES.map(r => r.id).sort(), Object.keys(EXPECT).sort());
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), body = (at, end) => app.slice(app.indexOf(at), app.indexOf(end, app.indexOf(at)));
assert.ok(/easyFlow\(S, f\)/.test(body('function flowPlan(', 'function flowApply(')) && /notRace\(/.test(body('function flowPlan(', 'function flowApply(')), 'Change goal previews what it saves');
assert.ok(body('const obHybCfg', '\n').includes('RG.easyIfPaused(S'), 'sign-up previews what it saves');
assert.ok(/const persist = \(\) => \{[\s\S]{0,900}RG\.noteRacePause\(S\)/.test(app), 'the pause is kept on every save');
assert.equal((app.match(/if \(raceAway\(id\)\) return/g) || []).length, 2, 'sport sheet (position) and the coach');
assert.ok(app.includes('if (!easier && raceAway(id)) return'), 'season phase');
console.log('race-gate: ok');
