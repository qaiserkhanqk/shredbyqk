// Brain: the speed drill, brain games, Quran memorisation (spaced review), short lessons and the Brain score.
// Pure functions and data only, unit tested (tests/brain.test.mjs). The screen is js/brainui.js.
//
// What the evidence supports (SCIENCE.md §13):
// - Speed-of-processing training is the one drill with long-term evidence (ACTIVE trial, adults 65+, 20-year follow-up,
//   2026): linked to about 25% fewer dementia diagnoses, but only with booster sessions. Memory and reasoning drills
//   showed no effect. Speed Flash is modelled on the trial task; it is not the trial's software.
// - The reaction and attention lab (alertness check, go / no-go, choice reaction, edge lights, timing, n-back) trains or
//   measures the task itself. No claim that it carries over to sport, driving or thinking in general
//   (docs/research/mind-brain-2026-11-29.md §3).
// - General brain games improve the game itself, rarely anything else (Simons et al. 2016). They are here because
//   they are fun and get people to come back; the app never claims they protect the brain.
// - What protects the brain most is the rest of the app: exercise, sleep, calm, health checks and other people.

import * as AL from './alertness.js'; // the two alertness checks, one engine (26 Dec 2026)
import { sleepNeed } from './health.js'; // sleep by age (CDC 2024, sources.csv 14)
import { activityGate } from './activity-gate.js'; // the one activity decision (twin brief 10, 25 Dec 2026)
import { sleepWindow } from './daily-inputs.js'; // one sleep figure per wake day (19 Dec 2026)

const DAY = 864e5;
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const within = (list, now, days = 7) => (list || []).filter(x => x.at > now - days * DAY && x.at <= now);
const distinctDays = list => new Set(list.map(x => dayKey(x.at))).size;

/* ---------- Speed drill (like the "useful field of view" training used in ACTIVE) ----------
   Each trial flashes a target in the centre (which car?) and a star at the edge (where was it?), then a mask.
   Both answers right = correct. The flash gets shorter after 2 correct in a row and longer after a miss
   (a 2-down / 1-up staircase, which settles where you're right about 71% of the time). */
export const SPEED = { startMs: 500, minMs: 17, maxMs: 750, trials: 24, down: 0.8, block: 10, booster: 4, boosterDays: 90, distractorsBelowMs: 120, positions: 8 };

export class Staircase {
  constructor(ms = SPEED.startMs) { this.ms = ms; this.run = 0; this.dir = 0; this.reversals = []; this.n = 0; this.right = 0; }
  answer(ok) {
    this.n++; if (ok) this.right++;
    let dir = 0;
    if (ok) { if (++this.run >= 2) { this.run = 0; dir = -1; } } else { this.run = 0; dir = 1; }
    if (!dir) return this.ms;
    if (this.dir && dir !== this.dir) this.reversals.push(this.ms);
    this.dir = dir;
    this.ms = Math.round(clamp(dir < 0 ? this.ms * SPEED.down : this.ms / SPEED.down, SPEED.minMs, SPEED.maxMs));
    return this.ms;
  }
  /** Threshold: the mean of the last 6 reversals (or the current flash time if there aren't 2 yet). */
  threshold() { const r = this.reversals.slice(-6); return Math.round(r.length >= 2 ? r.reduce((a, b) => a + b, 0) / r.length : this.ms); }
  accuracy() { return this.n ? Math.round(100 * this.right / this.n) : 0; }
}

/** 0–100 speed level from a flash time: 500 ms = 0, 17 ms (one frame) = 100, on a log scale. */
export const speedLevel = ms => Math.round(clamp(100 * (Math.log(SPEED.startMs) - Math.log(ms)) / (Math.log(SPEED.startMs) - Math.log(SPEED.minMs))));

/** Where to start today: a little easier than last time's threshold. */
export function speedStart(drills = []) {
  const last = [...drills].filter(d => d.kind === 'speed').sort((a, b) => b.at - a.at)[0];
  return last ? Math.round(clamp(last.ms * 1.4, SPEED.minMs * 3, SPEED.startMs)) : SPEED.startMs;
}
export const useDistractors = ms => ms < SPEED.distractorsBelowMs;

/** One trial: centre target (0 car, 1 truck), edge position 0–7, and distractor positions when the level is high. */
export function speedTrial(ms, rand = Math.random) {
  const pos = Math.floor(rand() * SPEED.positions);
  return { centre: rand() < 0.5 ? 0 : 1, pos, ms, distractors: useDistractors(ms) ? 6 : 0 };
}

/** Training plan: a first block of 10 sessions (as in ACTIVE), then a 4-session booster every 3 months. */
export function speedProgram(drills = [], now = Date.now()) {
  const s = drills.filter(d => d.kind === 'speed').sort((a, b) => a.at - b.at);
  if (s.length < SPEED.block) return { phase: 'block', done: s.length, of: SPEED.block, due: true };
  // After the block: boosters. Count the sessions since the last block or booster finished.
  let since = s[SPEED.block - 1].at, count = 0;
  for (const d of s.slice(SPEED.block)) {
    if (d.at - since > SPEED.boosterDays * DAY * 0.8 || count) { count++; if (count >= SPEED.booster) { since = d.at; count = 0; } }
  }
  if (count) return { phase: 'booster', done: count, of: SPEED.booster, due: true };
  const next = since + SPEED.boosterDays * DAY;
  return now >= next ? { phase: 'booster', done: 0, of: SPEED.booster, due: true } : { phase: 'maintain', done: 0, of: 0, due: false, nextAt: next };
}

/* ---------- Games ---------- */

/** Memory Grid: remember the order tiles light up in (a spatial memory span). */
export const GRID = { size: 16, startSpan: 3, maxSpan: 12, lives: 2 };
export function gridSequence(span, rand = Math.random) {
  const out = [];
  while (out.length < span) { const t = Math.floor(rand() * GRID.size); if (t !== out[out.length - 1]) out.push(t); }
  return out;
}
/** After each round: right → one longer; wrong → lose a life, same length. Ends with no lives left. */
export function gridNext(st, ok) {
  const s = { ...st };
  if (ok) { s.best = Math.max(s.best || 0, s.span); s.span = Math.min(GRID.maxSpan, s.span + 1); } else s.lives--;
  s.over = s.lives <= 0 || (ok && s.best >= GRID.maxSpan);
  return s;
}

/** Colour Clash: tap the colour of the ink, not the word (the Stroop test). */
export const CLASH = { seconds: 45, colours: [
  { id: 'red', word: 'RED', hex: '#D9534F' }, { id: 'green', word: 'GREEN', hex: '#2E8B62' },
  { id: 'blue', word: 'BLUE', hex: '#3B6FD6' }, { id: 'gold', word: 'GOLD', hex: '#C9961A' }] };
export function clashTrial(rand = Math.random) {
  const n = CLASH.colours.length, ink = Math.floor(rand() * n);
  const word = rand() < 0.35 ? ink : (ink + 1 + Math.floor(rand() * (n - 1))) % n;
  return { word, ink, match: word === ink };
}
/** Score: correct answers minus wrong ones, plus how much slower the tricky (mismatched) words were. The two times need
 *  at least MIN_CLASH answers [J]: three slow taps in 45 seconds are not a speed (user test, 30 Dec 2026). */
export const MIN_CLASH = 10;
export function clashScore(trials, { min = MIN_CLASH } = {}) {
  const enough = trials.length >= min;
  const ok = trials.filter(t => t.ok), mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const rtMatch = mean(ok.filter(t => t.match).map(t => t.rt)), rtClash = mean(ok.filter(t => !t.match).map(t => t.rt));
  return { score: Math.max(0, ok.length - (trials.length - ok.length)), right: ok.length, wrong: trials.length - ok.length,
    meanRT: ok.length && enough ? Math.round(mean(ok.map(t => t.rt))) : null, interference: enough && rtMatch != null && rtClash != null ? Math.round(rtClash - rtMatch) : null };
}

export const GAMES = [
  { id: 'speed', name: 'Speed Flash', sub: 'Spot the car, find the star. Trains how fast you take things in.', minutes: 4, trialTask: true }, // modelled on a trial's task; nothing here is "proven" for this app (14 Dec 2026 5/5 work, mind and support)
  { id: 'grid', name: 'Memory Grid', sub: 'Repeat the pattern. It grows each time you get it right.', minutes: 3 },
  { id: 'clash', name: 'Colour Clash', sub: 'Tap the ink, not the word. 45 seconds of focus.', minutes: 1 },
  { id: 'order', name: 'Verse Order', sub: 'Put the words of a verse you\'re learning back in order.', minutes: 2, quran: true },
  // Reflex games: reaction drills of the kind racing drivers and other athletes use.
  { id: 'lights', name: 'Lights Out', sub: 'Five red lights, then go. React to a race start.', minutes: 1, reflex: true },
  { id: 'batak', name: 'Reaction Wall', sub: 'Hit each light as it appears, 30 seconds. Like the Batak board.', minutes: 1, reflex: true },
  { id: 'track', name: 'Tracker', sub: 'Follow 3 balls among 8 as they speed around.', minutes: 2, reflex: true },
];

/* ---------- Reflex games ----------
   Lights Out: a race start. 5 lights come on one a second, then all go out after a random 0.2–3 s hold.
   Racing drivers' start reactions are usually a few tenths of a second (no primary source for an exact figure, so the
   app doesn't give one). A phone adds its own screen and touch delay (often 50–100 ms),
   so compare with yourself, on the same phone. Tapping before lights out is a jump start. */
export const LIGHTS = { starts: 5, gap: 1000, holdMin: 200, holdMax: 3000, minHuman: 100 };
export const lightsHold = (rand = Math.random) => Math.round(LIGHTS.holdMin + rand() * (LIGHTS.holdMax - LIGHTS.holdMin));
/** results: reaction ms per start, or null for a jump start. Under 100 ms counts as a guess (jump start). */
export function lightsScore(results) {
  const ok = results.filter(r => r != null && r >= LIGHTS.minHuman), jumps = results.length - ok.length;
  const best = ok.length ? Math.min(...ok) : null, avg = ok.length ? Math.round(ok.reduce((a, b) => a + b, 0) / ok.length) : null;
  const label = avg == null ? 'No clean start' : avg < 250 ? 'Pole position' : avg < 300 ? 'Front row' : avg < 360 ? 'Points finish' : 'Keep practising';
  return { best, avg, jumps, label, score: avg == null ? 0 : Math.max(0, Math.round(1000 - avg) - jumps * 50) };
}

/** Reaction Wall (like the Batak board): 12 lights round the screen, one lit at a time. Hit as many as you can in 30 s. */
export const BATAK = { seconds: 30, lights: 12 };
export function batakNext(prev, rand = Math.random) {
  let n; do n = Math.floor(rand() * BATAK.lights); while (n === prev);
  return n;
}

/** Tracker (multiple-object tracking, like NeuroTracker): follow 3 of 8 balls. Speed goes up after a perfect round, down after a miss. */
export const TRACK = { balls: 8, targets: 3, seconds: 8, startSpeed: 0.22, min: 0.08, max: 1.2, step: 1.15, rounds: 8, radius: 0.05 };
export const trackNext = (speed, perfect) => Math.max(TRACK.min, Math.min(TRACK.max, perfect ? speed * TRACK.step : speed / TRACK.step));
/** Ball positions in a unit square; speed in widths per second. */
export function trackSetup(rand = Math.random) {
  const balls = [];
  while (balls.length < TRACK.balls) {
    const x = TRACK.radius + rand() * (1 - 2 * TRACK.radius), y = TRACK.radius + rand() * (1 - 2 * TRACK.radius);
    if (balls.some(b => Math.hypot(b.x - x, b.y - y) < TRACK.radius * 3)) continue;
    const a = rand() * 2 * Math.PI; balls.push({ x, y, dx: Math.cos(a), dy: Math.sin(a), target: balls.length < TRACK.targets });
  }
  return balls;
}
/** Move every ball for dt seconds, bouncing off the walls; now and then a ball changes direction a little. */
export function trackStep(balls, dt, speed, rand = Math.random) {
  const r = TRACK.radius;
  for (const b of balls) {
    if (rand() < dt * 0.6) { const a = Math.atan2(b.dy, b.dx) + (rand() - 0.5) * 1.2; b.dx = Math.cos(a); b.dy = Math.sin(a); }
    b.x += b.dx * speed * dt; b.y += b.dy * speed * dt;
    if (b.x < r) { b.x = r; b.dx = Math.abs(b.dx); } if (b.x > 1 - r) { b.x = 1 - r; b.dx = -Math.abs(b.dx); }
    if (b.y < r) { b.y = r; b.dy = Math.abs(b.dy); } if (b.y > 1 - r) { b.y = 1 - r; b.dy = -Math.abs(b.dy); }
  }
  return balls;
}
/** Tracker level 0–100 from the fastest speed with a perfect round. */
export const trackLevel = speed => Math.round(Math.max(0, Math.min(100, 100 * Math.log(speed / TRACK.min) / Math.log(TRACK.max / TRACK.min))));
/** Personal best per game, for the game cards. */
export function bests(games = []) {
  const b = {};
  for (const g of games) if (g.score != null && (b[g.game] == null || g.score > b[g.game])) b[g.game] = g.score;
  return b;
}

/* ---------- Reaction and attention lab ----------
   Six short tasks. Each trains or measures that one task; the app makes no claim that it carries over to sport,
   driving, school or thinking in general (docs/research/mind-brain-2026-11-29.md §3.3). All trial generation takes a
   random source (rand), so tests can seed it. Times are in ms. A phone adds its own screen and touch delay, so
   results are for comparing with yourself on the same phone. */
const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
const median = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const between = (lo, hi, rand) => Math.round(lo + rand() * (hi - lo));
const shuffled = (arr, rand) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const HUMAN_MS = 100; // faster than this is a guess, not a reaction

export const LAB = [
  { id: 'pvt', name: 'Alertness check', minutes: 3, measure: true, sub: 'Tap the moment the counter starts. Best in the morning.',
    claim: 'A same-day alertness check against your own usual, like the short test sleep researchers use. Slower days often follow short sleep. It measures; it does not train anything.' },
  { id: 'gonogo', name: 'Go / no-go', minutes: 1, sub: 'Tap on green. Hold back on red.',
    claim: 'Practises holding back as well as going fast. You get better at this game; we don\'t claim it changes driving or sport.' },
  { id: 'choice', name: 'Choice reaction', minutes: 1, sub: 'Four pads. Tap the one that lights up.',
    claim: 'More options slow a decision. This trains and measures this task only.' },
  { id: 'edge', name: 'Edge lights', minutes: 1, sub: 'Hit lights at the edges while you watch the centre.',
    claim: 'Practises spotting things at the edge of vision, like light-board drills. Only small studies exist, and they measured the drill itself.' },
  { id: 'timing', name: 'Time to contact', minutes: 1, sub: 'The ball goes behind a cover. Tap when it would reach the line.',
    claim: 'Practises judging speed and timing, a skill used in batting and braking. It trains this task.' },
  { id: 'nback', name: 'N-back', minutes: 3, sub: 'Does this letter match the one 2 back?',
    claim: 'A working-memory challenge. Studies show people get better at n-back itself, not at thinking in general.' },
];

/** Alertness check (psychomotor vigilance task, PVT). A counter starts after a random 2–10 s wait; tap as fast as you can.
 *  Reported: median reaction time, lapses (slower than 500 ms, or no tap at all) and false starts (tap before the
 *  counter, or under 100 ms). The standard test is 10 minutes; 3-minute versions are used on phones. */
// changeMs: the smallest difference ever called a change [J]. noiseMin / noiseK: once there are 4 earlier days, the
// person's own day-to-day spread is worked out and a difference must be bigger than 1.5 × that spread (and 25 ms) to be
// called faster or slower [J] (14 Dec 2026 5/5 work, mind and support; docs/research/mind-support-evidence-2026-12-14.md).
export const PVT = { seconds: 180, shortSeconds: 120, waitMin: 2000, waitMax: 10000, lapseMs: 500, timeoutMs: 5000, changeMs: 25, noiseMin: 4, noiseK: 1.5, morning: [5, 11] };
export const pvtWait = (rand = Math.random) => between(PVT.waitMin, PVT.waitMax, rand);
/** trials: one per cue (js/alertness.js outcome): a tap's time in ms, null = false start, { type: 'miss' } = no tap. A miss
 *  is a lapse but never a time (26 Dec 2026). With no valid tap there is no median and no score: null, not 0. */
export function pvtScore(trials) {
  const { taps: ok, n, attempted, missed, slow, lapses, falseStarts } = AL.tally(trials, AL.MIND), med = n ? Math.round(median(ok)) : null;
  return { n, attempted, missed, slow, median: med, mean: ok.length ? Math.round(mean(ok)) : null, fastest: ok.length ? Math.min(...ok) : null, lapses, falseStarts,
    score: med == null ? null : Math.max(0, Math.round(1000 - med) - 25 * (lapses + falseStarts)) };
}
/** Earlier testing days needed before "your usual" is shown (each a different local date inside the window). */
export const PVT_BASE_DAYS = 2;
/**
 * Trend over days: the latest check of each local day in the last `days` days (the chart), your usual (median of the
 * latest checks of up to 7 EARLIER distinct days in that same window, needs PVT_BASE_DAYS) and how the latest day compares.
 * 13 Dec 2026 review (mind.md M05): the comparison uses exactly the days the chart shows. Checks older than the window and
 * extra retries on the same day never build the baseline; a retry today replaces today's check instead of becoming
 * "your usual". A measurement only: nothing else reads it (no sleep penalty, no injury forecast, no workout change).
 * Day-to-day noise: `noise` is the person's own spread between earlier days (1.4826 × the median distance from their
 * usual, a standard robust stand-in for the SD), known from 4 earlier days; `band` is how big a difference must be before
 * it is called a change. Under 4 days the spread is unknown (null), never 0, and the fixed 25 ms is used.
 */
export function pvtTrend(games = [], now = Date.now(), days = 14) {
  // 26 Dec 2026: only valid results, and only the same check at the same length and version as the latest one.
  const all = games.filter(g => g.game === 'pvt' && AL.isCheck(g) && g.at <= now && g.at > now - days * DAY).sort((a, b) => a.at - b.at), key = AL.checkKey(all.at(-1));
  const shown = AL.perDay(all.filter(g => AL.checkKey(g) === key)), last = shown[shown.length - 1] || null;
  const before = shown.slice(0, -1).slice(-7).map(g => g.median);
  const usual = before.length >= PVT_BASE_DAYS ? Math.round(median(before)) : null, delta = last && usual != null ? last.median - usual : null;
  const noise = before.length >= PVT.noiseMin ? Math.round(1.4826 * median(before.map(v => Math.abs(v - median(before))))) : null;
  const band = Math.max(PVT.changeMs, noise == null ? 0 : Math.round(PVT.noiseK * noise));
  return { days: shown.map(g => ({ at: g.at, median: g.median, lapses: g.lapses || 0 })), last, usual, delta, baseDays: before.length, noise, band,
    verdict: delta == null ? 'baseline' : delta > band ? 'slower' : delta < -band ? 'faster' : 'usual' };
}
/** Suggest the check in the morning (5–11 am) if it hasn't been done today. */
export function pvtDue(games = [], now = Date.now()) {
  const h = new Date(now).getHours();
  return h >= PVT.morning[0] && h < PVT.morning[1] && !games.some(g => g.game === 'pvt' && AL.isCheck(g) && dayKey(g.at) === dayKey(now));
}

/** Go / no-go: after a random wait the light turns green (tap) or red (don't). A quarter of the lights are red. */
export const GNG = { trials: 20, noGo: 5, waitMin: 1000, waitMax: 3000, windowMs: 1000 };
export function gngTrials(rand = Math.random, n = GNG.trials, noGo = Math.max(1, Math.round(n * GNG.noGo / GNG.trials))) {
  const kinds = shuffled(Array.from({ length: n }, (_, i) => i >= Math.min(noGo, n - 1)), rand);
  if (!kinds[0]) { const j = kinds.indexOf(true); kinds[0] = true; kinds[j] = false; } // the first light is always green
  return kinds.map(go => ({ go, wait: between(GNG.waitMin, GNG.waitMax, rand) }));
}
/** results: { go, rt (ms after the light, null = no tap), early (tapped before the light) }.
 *  Commission error = tapped on red. Omission = missed a green. */
export function gngScore(results) {
  const lit = results.filter(r => !r.early), go = lit.filter(r => r.go), nogo = lit.filter(r => !r.go);
  const hits = go.filter(r => r.rt != null && r.rt >= HUMAN_MS).map(r => r.rt);
  const commissions = nogo.filter(r => r.rt != null).length, omissions = go.length - hits.length, early = results.length - lit.length;
  const meanRT = hits.length ? Math.round(mean(hits)) : null;
  return { meanRT, median: hits.length ? Math.round(median(hits)) : null, hits: hits.length, go: go.length, noGo: nogo.length, held: nogo.length - commissions, commissions, omissions, early,
    score: meanRT == null ? 0 : Math.max(0, Math.round(1000 - meanRT) - 100 * commissions - 50 * (omissions + early)) };
}

/** Choice reaction: 4 pads, one lights up after a random wait; tap it. */
export const CHOICE = { targets: 4, trials: 20, waitMin: 700, waitMax: 1800 };
export function choiceTrials(rand = Math.random, n = CHOICE.trials) {
  return Array.from({ length: n }, () => ({ target: Math.floor(rand() * CHOICE.targets), wait: between(CHOICE.waitMin, CHOICE.waitMax, rand) }));
}
/** results: { ok (tapped the lit pad), rt }. Reaction time is taken from right answers only. */
export function choiceScore(results) {
  const right = results.filter(r => r.ok && r.rt >= HUMAN_MS).map(r => r.rt), accuracy = results.length ? Math.round(100 * right.length / results.length) : 0;
  const meanRT = right.length ? Math.round(mean(right)) : null;
  return { meanRT, median: right.length ? Math.round(median(right)) : null, accuracy, right: right.length, errors: results.length - right.length,
    score: meanRT == null ? 0 : Math.max(0, Math.round((1000 - meanRT) * accuracy / 100)) };
}

/** Edge lights (the Reaction Wall with a centre task): 8 lights at the edges, one lit at a time, while a star shows
 *  in the centre now and then for 1.2 s and must be tapped. The centre task is what keeps the eyes in the middle. */
export const EDGE = { seconds: 40, spots: 8, gapMin: 2500, gapMax: 5000, windowMs: 1200 };
export function edgeNext(prev, rand = Math.random) { let n; do n = Math.floor(rand() * EDGE.spots); while (n === prev); return n; }
export const edgeGap = (rand = Math.random) => between(EDGE.gapMin, EDGE.gapMax, rand);
/** Score = edge hits × share of centre stars caught, so looking away from the centre costs points. */
export function edgeScore({ rts = [], wrong = 0, centreShown = 0, centreHit = 0 } = {}) {
  const centrePct = centreShown ? Math.round(100 * centreHit / centreShown) : null;
  return { hits: rts.length, meanRT: rts.length ? Math.round(mean(rts)) : null, wrong, centreShown, centreHit, centrePct,
    score: Math.round(rts.length * (centrePct == null ? 1 : centrePct / 100)) };
}

/** Time to contact: a ball moves at a steady speed from the left (x = 0) to a line (x = TTC.line). From x = coverAt on
 *  it is hidden behind a cover. Tap when it would reach the line. Error = tap time − true arrival time. */
export const TTC = { trials: 10, minMs: 1400, maxMs: 3200, coverMin: 0.35, coverMax: 0.55, line: 0.9, lateMs: 1500 };
export function ttcTrial(rand = Math.random) {
  const travelMs = between(TTC.minMs, TTC.maxMs, rand), coverAt = Math.round(100 * (TTC.coverMin + rand() * (TTC.coverMax - TTC.coverMin))) / 100;
  return { travelMs, coverAt, hiddenMs: Math.round(travelMs * (1 - coverAt / TTC.line)) };
}
/** Where the ball is (0–1 across the track) t ms after it set off. */
export const ttcX = (trial, t) => Math.max(0, Math.min(1, TTC.line * t / trial.travelMs));
/** errors: signed ms per trial (minus = early, plus = late), null = no tap (counted as TTC.lateMs late). */
export function ttcScore(errors) {
  const e = errors.map(x => x == null ? TTC.lateMs : x), missed = errors.filter(x => x == null).length;
  const meanAbs = e.length ? Math.round(mean(e.map(Math.abs))) : null, bias = e.length ? Math.round(mean(e)) : null;
  return { n: e.length, meanAbs, bias, missed, best: e.length ? Math.round(Math.min(...e.map(Math.abs))) : null, score: meanAbs == null ? 0 : Math.max(0, 500 - meanAbs) };
}

/** N-back: letters one at a time; press Match when the letter is the same as the one n back. Starts at 2-back and
 *  moves up after a strong block, down after a weak one. */
export const NBACK = { start: 2, min: 1, max: 4, scored: 20, targets: 6, blocks: 3, showMs: 600, gapMs: 1900, upAt: 80, downAt: 50, letters: 'BCDFGHJKLMNPQRSTVWXZ' };
/** One block: n lead-in letters, then NBACK.scored letters of which NBACK.targets match the letter n back. */
export function nbackSeq(n, rand = Math.random, scored = NBACK.scored, targets = NBACK.targets) {
  const L = NBACK.letters, pick = () => L[Math.floor(rand() * L.length)];
  const isT = shuffled(Array.from({ length: scored }, (_, i) => i < Math.min(targets, scored)), rand);
  const items = [], target = [];
  for (let i = 0; i < n + scored; i++) {
    if (i < n) { items.push(pick()); target.push(false); continue; }
    const t = isT[i - n]; let c = items[i - n];
    if (!t) do c = pick(); while (c === items[i - n]);
    items.push(c); target.push(t);
  }
  return { n, items, target };
}
// Inverse of the normal curve (Acklam's approximation), for d-prime.
function zOf(p) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const tail = q => (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  if (p < 0.02425) return tail(Math.sqrt(-2 * Math.log(p)));
  if (p > 1 - 0.02425) return -tail(Math.sqrt(-2 * Math.log(1 - p)));
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
/** target[i]: was item i a match; pressed[i]: did they press Match. Lead-in letters (which can't match) are skipped by
 *  passing only the scored part, or the whole block with `skip` = n.
 *  net = hit rate − false-alarm rate, in points (100 = perfect, 0 = guessing). dprime uses the log-linear correction. */
export function nbackScore(target, pressed, skip = 0) {
  let hits = 0, misses = 0, fa = 0, cr = 0;
  for (let i = skip; i < target.length; i++) { if (target[i]) pressed[i] ? hits++ : misses++; else pressed[i] ? fa++ : cr++; }
  const nT = hits + misses, nN = fa + cr, hitRate = nT ? hits / nT : 0, faRate = nN ? fa / nN : 0;
  const dprime = Math.round(100 * (zOf((hits + 0.5) / (nT + 1)) - zOf((fa + 0.5) / (nN + 1)))) / 100;
  return { hits, misses, falseAlarms: fa, correctRejections: cr, accuracy: nT + nN ? Math.round(100 * (hits + cr) / (nT + nN)) : 0, net: Math.round(100 * (hitRate - faRate)), dprime };
}
/** Next block's n: up after a strong block (net 80+), down after a weak one (under 50). */
export const nbackNext = (n, net) => Math.max(NBACK.min, Math.min(NBACK.max, net >= NBACK.upAt ? n + 1 : net < NBACK.downAt ? n - 1 : n));
/** Where to start today: the level the last session ended on. */
export function nbackStart(games = []) {
  const last = [...games].filter(g => g.game === 'nback').sort((a, b) => b.at - a.at)[0];
  return last?.next ? Math.max(NBACK.min, Math.min(NBACK.max, last.next)) : NBACK.start;
}

/* ---------- Quran memorisation: spaced review ----------
   The way huffaz have always worked: learn a little, then keep reviewing it (muraja'ah) on a schedule.
   Each verse moves up a box when you recite it well, so its next review is further away. */
export const BOX_DAYS = [0, 1, 3, 7, 14, 30, 60, 120];
export const MEMORISED_BOX = 4; // reviewed well 4 times, at least 2 weeks apart by the end

export const cardId = (setId, a) => `${setId}:${a}`;
/** grade: 'again' (couldn't recite it) | 'hard' (with mistakes) | 'good' (from memory). */
export function review(card, grade, now = Date.now()) {
  const c = { box: 0, seen: 0, ...card };
  c.box = grade === 'again' ? 1 : grade === 'hard' ? Math.max(1, c.box) : Math.min(BOX_DAYS.length - 1, c.box + 1);
  c.seen++; c.last = now;
  const start = new Date(now); start.setHours(4, 0, 0, 0); // a review is due from 4 am on its day
  c.due = start.getTime() + BOX_DAYS[c.box] * DAY;
  return c;
}
export const isDue = (c, now = Date.now()) => c && c.due <= now;
export function dueCards(cards = {}, now = Date.now()) {
  return Object.entries(cards).filter(([, c]) => isDue(c, now)).sort((a, b) => a[1].due - b[1].due).map(([id]) => id);
}
/** Per set: how many verses started and memorised. */
export function setProgress(set, cards = {}) {
  let started = 0, memorised = 0;
  for (const a of set.ayahs) { const c = cards[cardId(set.id, a.a)]; if (c) { started++; if (c.box >= MEMORISED_BOX) memorised++; } }
  return { started, memorised, total: set.ayahs.length, pct: Math.round(100 * memorised / set.ayahs.length) };
}

// Arabic diacritics and Quranic annotation marks (harakat, superscript alef, small high signs, waqf marks).
const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭ࣓-ࣿ]/g;
/** Words of a verse, without stand-alone pause marks. */
export const words = ar => ar.split(/\s+/).filter(w => w.replace(MARKS, '').length);
/** First-letter cue for the fading exercise: the first letter with its vowel, then a line. */
export function cue(word) {
  const m = word.match(/^.[ؐ-ًؚ-ٰٟ]*/u);
  return (m ? m[0] : word[0]) + 'ـ';
}
/** Fading: at level 0 all words show; each level hides more of them (from the end of the verse first). */
export function fade(ws, level) {
  const hide = Math.min(ws.length, Math.ceil(ws.length * level / 3));
  return ws.map((w, i) => ({ w, hidden: i >= ws.length - hide }));
}
/** Verse Order: shuffled words with their correct positions. Never returns the verse already in order. */
export function shuffleWords(ws, rand = Math.random) {
  const idx = ws.map((_, i) => i);
  for (let tries = 0; tries < 10; tries++) {
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    if (idx.length < 2 || idx.some((v, i) => v !== i)) break;
  }
  return idx.map(i => ({ i, w: ws[i] }));
}
/** Long verses are split into chunks of about 8 words for the order game. */
export function chunks(ws, size = 8) {
  const n = Math.ceil(ws.length / size), per = Math.ceil(ws.length / n), out = [];
  for (let i = 0; i < ws.length; i += per) out.push(ws.slice(i, i + per));
  return out;
}

/* ---------- Lessons: one idea, one action, one recall question ---------- */
export const LESSONS = [
  // 18 Dec 2026 (finding B1): lessons describe research, never a change in the reader's own brain (tests/brain-claims).
  { id: 'plastic', title: 'How learning works in the brain', mins: 2, go: 'speed',
    body: ['Research shows brains keep adapting at every age: connections that get used tend to strengthen, and ones that don\'t tend to fade. Scientists call this neuroplasticity.',
      'It needs three things: a challenge just beyond what\'s easy, repetition, and sleep to lock it in.'],
    action: 'Do one Speed Flash session today.',
    quiz: { q: 'What locks in what your brain learned today?', options: ['Coffee', 'Sleep', 'Scrolling'], answer: 1 } },
  // Erickson KI et al., "Exercise training increases size of hippocampus and improves memory", PNAS 2011;108(7):3017-3022
  // (120 adults aged 55-80, one year of brisk walking 3x/week vs stretching; MRI). Reported as the trial's group average.
  { id: 'exercise', title: 'Exercise and memory: what one trial found', mins: 2, go: 'train',
    body: ['In a year-long trial (Erickson and colleagues, PNAS 2011), 120 older adults either walked briskly 3 times a week or only stretched. On research scans, the hippocampus (an area important for memory) was on average about 2% larger in the walking group after the year, and about 1.4% smaller in the stretching group. That is a group average from one study; this app does not measure your brain, and nothing you do here shows a change in it.',
      'In studies, exercise raises BDNF, a protein involved in how brain cells connect. Regular cardio and strength training are both linked with better long-term brain health.'],
    action: 'Get your heart rate up for 20–30 minutes, three times this week.',
    quiz: { q: 'In that trial, what did the scans show on average for the walking group?', options: ['A slightly larger memory area than at the start', 'A smaller memory area', 'No difference from stretching'], answer: 0 } },
  { id: 'sleep', title: 'Sleep saves what you learned', mins: 2, go: null,
    body: ['Sleep helps lock in what you learned: during deep sleep your brain replays the day and moves memories into long-term storage. After a short night, attention drops first.',
      'Adults need 7–9 hours. A fixed wake-up time helps most, even at weekends.'],
    action: 'Tonight: phone away 30 minutes before bed, same wake-up time tomorrow.',
    quiz: { q: 'How much sleep do most adults need?', options: ['5–6 hours', '7–9 hours', '10+ hours'], answer: 1 } },
  { id: 'stress', title: 'Stress steals your focus', mins: 2, go: 'calm',
    body: ['Under stress the brain shifts from careful thinking to quick reactions. Short bursts are normal; constant stress makes focus and memory worse.',
      'In studies, slow breathing, about 6 breaths a minute, is linked to calmer heart rhythms and lower stress ratings. "Verily, in the remembrance of Allah do hearts find rest." (13:28)'],
    action: 'Do a 5-minute Sukoon session when you feel tense.',
    quiz: { q: 'Which breathing pace is linked to calmer heart rhythms?', options: ['Fast and shallow', 'About 6 breaths a minute', 'Holding your breath'], answer: 1 } },
  { id: 'speed', title: 'The one drill with a long-term trial', mins: 2, go: 'speed',
    body: ['In the ACTIVE trial, 2,800 adults aged 65 and over did about 10 hours of speed training. Twenty years later, speed training with booster sessions was linked to about 25% fewer dementia diagnoses. The trial did not test younger adults, and another researcher has argued the result is not secure once you allow for how many comparisons were made.',
      'Memory and reasoning drills in the same trial showed no such link, and speed training without boosters didn\'t either. Speed Flash is modelled on the trial\'s task; it is our own version, not the trial\'s software. That\'s why it has a first block and then boosters.'],
    action: 'Finish your first block: 10 Speed Flash sessions.',
    quiz: { q: 'In ACTIVE, which speed-training group had fewer dementia diagnoses?', options: ['The one with booster sessions', 'The one that played at night', 'Anyone who played brain games'], answer: 0 } },
  { id: 'games', title: 'The truth about brain games', mins: 2, go: 'games',
    body: ['Most brain games make you better at that game, and not much else. A review of over 130 studies found little evidence that they improve everyday thinking. One big brain-games company was fined for claiming otherwise.',
      'Play them because they\'re fun and get your brain working. Exercise and sleep have the strongest evidence for long-term brain health.'],
    action: 'Play one game for fun, then do something from your plan.',
    quiz: { q: 'What do most brain games mainly improve?', options: ['Everything', 'The game itself', 'Your IQ'], answer: 1 } },
  { id: 'spacing', title: 'Memory loves spacing', mins: 2, go: 'quran',
    body: ['Reviewing something just as you\'re about to forget it is the most reliable way to remember it for life. Each review can be further apart.',
      'Huffaz have always worked like this: new lessons plus regular review (muraja\'ah). The Prophet ﷺ said to keep reciting the Quran, because it slips away faster than a camel from its rope (Bukhari 5033, Muslim 791). "And We have certainly made the Qur\'an easy for remembrance, so is there any who will remember?" (54:17)'],
    action: 'Learn one verse today and review what\'s due.',
    quiz: { q: 'When is the best time to review something?', options: ['Straight after learning it', 'Just before you forget it', 'Never'], answer: 1 } },
  { id: 'food', title: 'Food for your brain', mins: 2, go: 'food',
    body: ['The MIND diet links green leafy vegetables, berries, nuts, beans, olive oil and fish with slower brain ageing. It limits fried and fast food, sweets and butter.',
      'Dates, olive oil and figs, foods mentioned in the Quran, fit right in.'],
    action: 'Add one portion of leafy greens and a handful of nuts today.',
    quiz: { q: 'Which is part of the MIND diet?', options: ['Leafy greens', 'Fried food', 'Sweets'], answer: 0 } },
  { id: 'risks', title: 'Ears, eyes and heart', mins: 2, go: 'vitals',
    body: ['The Lancet Commission (2024) lists 14 things that together are linked to about 45% of dementia cases. Many are easy to check: hearing loss, untreated vision loss, high blood pressure, high LDL cholesterol, diabetes and smoking.',
      'Hearing aids and glasses, when you need them, keep you hearing, seeing and taking part, and staying involved with people is one of the things on that list.'],
    action: 'If you haven\'t this year: get your eyes, hearing, blood pressure and cholesterol checked.',
    quiz: { q: 'Which of these can you do something about?', options: ['Untreated hearing loss', 'Your age', 'Your genes'], answer: 0 } },
  { id: 'people', title: 'People and brain health', mins: 2, go: null,
    body: ['Loneliness is one of the 14 risk factors. Conversation, shared meals and helping others give the brain some of its richest workouts.',
      'Praying in congregation, visiting family and training with a friend all count. A structured, coached programme also beat going it alone in the US POINTER trial (2025).'],
    action: 'This week: train with a friend, or call someone you haven\'t spoken to in a while.',
    quiz: { q: 'Which is one of the 14 dementia risk factors?', options: ['Loneliness', 'Reading', 'Walking'], answer: 0 } },
];
/** The next lesson to read, and lessons ready for a recall question (read 2+ days ago, not yet recalled). */
export function lessonQueue(lessons = {}, now = Date.now()) {
  const next = LESSONS.find(l => !lessons[l.id]);
  const recall = LESSONS.filter(l => lessons[l.id]?.read && !lessons[l.id].recalled && now - lessons[l.id].read >= 2 * DAY);
  return { next, recall, read: LESSONS.filter(l => lessons[l.id]).length };
}

/* ---------- Brain score: how well this week looked after your brain ----------
   It rewards the habits with evidence (exercise, sleep, calm, speed training, learning), not game scores.
   Weights: Move 30%, Sleep 20%, Calm 15%, Speed & games 20%, Learn 15% (a pillar with no data is left out).
   "Speed & games" = (Speed Flash sessions + 0.5 × every other game or check this week) / 3, capped at 100.
   The lab games (alertness check, go / no-go, choice reaction, edge lights, timing, n-back) are saved to the same
   brain.games history and each counts as half a session, exactly like Memory Grid or Colour Clash: turning up counts,
   the result does not. A fast or slow alertness check never moves the score, because it is a measurement, and a
   slow morning after a short night should not be punished twice (the Sleep pillar already covers it). */
const PILLARS = {
  move: { name: 'Move', w: 0.3, fix: 'Train or do cardio three times this week. Exercise does the most for your brain.' },
  sleep: { name: 'Sleep', w: 0.2, fix: 'Aim for 7–9 hours with a fixed wake-up time.' },
  calm: { name: 'Calm', w: 0.15, fix: 'Three 5-minute Sukoon sessions this week.' },
  drill: { name: 'Speed & games', w: 0.2, fix: 'Three Speed Flash sessions this week.' },
  learn: { name: 'Learn & remember', w: 0.15, fix: 'Review your Quran verses or read a lesson on 3 days this week.', fixSecular: 'Read a lesson or play a memory game on 3 days this week.' },
};
export const PILLAR_NAMES = Object.fromEntries(Object.entries(PILLARS).map(([k, v]) => [k, v.name]));

/**
 * Sleep pillar points for an average night of h hours. 25 Dec 2026 (twin brief 10): the full-credit band follows age
 * (js/health.js sleepNeed; CDC 2024, sources.csv 14). Before, 7 hours earned 100 at every age, so a 16-year-old was
 * told a short night was a full one. Adults are unchanged (7 to 9.5 hours). Under 18 the band is the CDC one (8 to 10
 * at 13 to 17, 9 to 12 under 13) with the same half hour above it [J]; the 40 points an hour slope is unchanged [J].
 * `need`: a sleepNeed() result; left out = the adult band.
 */
export function sleepPoints(h, need = null) {
  if (h == null) return null;
  const lo = need?.minH ?? 7, hi = (need?.maxH ?? 9) + 0.5;
  return h >= lo && h <= hi ? 100 : h > hi ? 80 : clamp(100 - (lo - h) * 40);
}

export function brainScore(S, now = Date.now()) {
  const B = { ...(S.brain || {}), games: AL.realGames(S.brain?.games) }; // a session with nothing tapped is not a game played
  const ever = (B.drills || []).length + (B.games || []).length + Object.keys(B.lessons || {}).length + Object.keys(B.quran || {}).length;
  const moveDays = distinctDays([...within(S.sessions, now).filter(s => !s.demo), ...within(S.classes, now)]);
  // Sleep hours by wake day from js/daily-inputs.js sleepWindow (journey brief check 18, 19 Dec 2026): recorded nights
  // count, typed hours win on their own day, the two are never added. Before this only typed hours counted, so a
  // watch wearer saw "–" on Home. Two days in the last seven are still needed.
  const sleep = sleepWindow(S, { now }), sleepH = sleep.h;
  const need = sleepNeed(+S.profile?.age || null, { minor: S.profile?.ageBand === 'under18' });
  // Twin brief 10: while the one activity gate says no exercise today, the "what to do" line never says train. The
  // pillar figures (what was done) are unchanged, as in js/scores.js allScores. A gate that cannot be read is treated
  // as closed: unknown is not permission.
  const gate = (() => { try { return activityGate(S, { now }); } catch { return { exercise: false, text: '' }; } })();
  const fixOf = k => k === 'move' && gate.exercise === false ? gate.text || 'No training is suggested today.'
    : k === 'sleep' && need.teen ? `Aim for ${need.text} with a fixed wake-up time.` : (S.prefs?.secularCalm && PILLARS[k].fixSecular) || PILLARS[k].fix;
  const calm = within(S.calm, now).length;
  const speed = within(B.drills, now).filter(d => d.kind === 'speed').length, games = within(B.games, now).filter(g => g.game !== 'speed').length;
  const learnDays = distinctDays([...within(B.reviews, now), ...Object.values(B.lessons || {}).filter(l => l.read).map(l => ({ at: l.read })).filter(x => x.at > now - 7 * DAY)]);
  const p = {
    move: clamp(100 * moveDays / 3),
    sleep: sleepPoints(sleepH, need),
    calm: clamp(100 * calm / 3),
    drill: clamp(100 * (speed + 0.5 * games) / 3),
    learn: clamp(100 * learnDays / 3),
  };
  const keys = Object.keys(p).filter(k => p[k] != null), w = keys.reduce((a, k) => a + PILLARS[k].w, 0);
  const score = ever ? Math.round(keys.reduce((a, k) => a + p[k] * PILLARS[k].w, 0) / w) : null;
  const low = keys.slice().sort((a, b) => (p[a] - p[b]) || (PILLARS[b].w - PILLARS[a].w))[0];
  return {
    score, pillars: Object.fromEntries(Object.keys(p).map(k => [k, p[k] == null ? null : Math.round(p[k])])),
    fix: score == null ? 'Do one Speed Flash session to get your Brain score.' : p[low] >= 100 ? 'Everything is on track this week. Keep it going.' : fixOf(low),
    sleepNeed: need.text, activityHeld: gate.exercise === false,
    detail: { moveDays, sleepH: sleepH == null ? null : Math.round(sleepH * 10) / 10, sleep, calm, speed, games, learnDays },
  };
}

/* ---------- Three short games from one Start (27 Dec 2026) ----------
   The first is the game whose turn it is (turnGame, the rule the main button already used). The other two rotate by
   the day, games not played today first. Each game keeps its own scoring and saving. All of this is [J]:
     minutes 4   the length the three should come to, by each game's own `minutes`; Memory Grid days come to 5
     readMs      a game the person has played before starts by itself after this long; a new one waits for their tap
     pauseMs     a short gap between games, so a late tap from one game never presses a button in the next
   Not in it: Speed Flash (its own programme), Verse Order (Quran), N-back (long) and the alertness check (a
   measurement, best in the morning). They open by themselves as before. */
export const RUN = Object.freeze({ count: 3, minutes: 4, readMs: 6000, pauseMs: 1300, rest: Object.freeze(['track', 'batak', 'gonogo', 'lights', 'choice', 'edge', 'timing']) });
/** Memory Grid and Colour Clash take turns: the one not played last. */
export const turnGame = (games = []) => ((games || []).filter(g => g.game === 'clash' || g.game === 'grid').slice(-1)[0]?.game === 'clash' ? 'grid' : 'clash');
const gameOf = id => GAMES.find(g => g.id === id) || LAB.find(g => g.id === id);
/** The three games for now: [{ id, name, minutes }]. */
export function runPicks(S, now = Date.now()) {
  const games = AL.realGames(S?.brain?.games), today = dayKey(now), d = new Date(now);
  const playedToday = id => games.some(g => g.game === id && dayKey(g.at) === today);
  const turn = Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY), n = RUN.rest.length;
  const order = RUN.rest.map((_, i) => RUN.rest[(turn + i) % n]).sort((a, b) => playedToday(a) - playedToday(b)); // stable: the day's order otherwise
  const out = [gameOf(turnGame(games))], total = () => out.reduce((a, g) => a + g.minutes, 0);
  while (out.length < RUN.count) {
    const left = order.map(gameOf).filter(g => !out.includes(g)), room = RUN.minutes - total() - (RUN.count - out.length - 1); // leave a minute for each game still to come
    // The longest game that fits (so a Colour Clash day comes to four minutes too), else a one-minute game.
    out.push(left.filter(g => g.minutes <= room).sort((a, b) => b.minutes - a.minutes)[0] || left.sort((a, b) => a.minutes - b.minutes)[0]);
  }
  return out.map(({ id, name, minutes }) => ({ id, name, minutes }));
}
export const runMinutes = picks => picks.reduce((a, g) => a + g.minutes, 0);
/** Has the person finished this game before? Then its rules are known and it can start by itself. */
export const playedBefore = (games, id) => AL.realGames(games).some(g => g.game === id);
/** One finished game as a line for the finish screen, from the record the game itself saved: { name, value, best }. */
export function runLine(rec, before = []) {
  const ms = v => (Number.isFinite(v) ? `${v} ms` : null), n = (v, w) => `${v} ${w}${v === 1 ? '' : 's'}`;
  const played = AL.realGame(rec), value = !played ? 'No taps' : ({ grid: r => `${r.score} in a row`, clash: r => `Score ${r.score}`, lights: r => ms(r.avg) || n(r.jumps, 'jump start'), batak: r => n(r.score, 'hit'), track: r => `Level ${r.score}`,
    gonogo: r => n(r.commissions, 'red tap'), choice: r => ms(r.meanRT) || 'No right answers', edge: r => n(r.hits, 'hit'), timing: r => `Off by ${r.meanAbs} ms` }[rec.game] || (r => String(r.score ?? '–')))(rec);
  const prev = bests(before)[rec.game];
  return { id: rec.game, name: gameOf(rec.game)?.name || rec.game, value, best: played && prev != null && rec.score > prev };
}

/** The one brain thing to do now, for the Brain screen and Today. */
export function brainNext(S, quranSets = [], now = Date.now()) {
  const B = { ...(S.brain || {}), games: AL.realGames(S.brain?.games) }, today = dayKey(now);
  const doneToday = list => (list || []).some(x => dayKey(x.at) === today);
  const prog = speedProgram(B.drills, now), due = dueCards(B.quran, now).length;
  // A brand-new user's first go is the shortest game (QK, 2026-12-12; ux-benchmark brain 2.4 #2): a first result in
  // under a minute. Speed Flash and its 10-session plan follow straight after, unchanged.
  if (!(B.drills || []).length && !(B.games || []).length)
    return { kind: 'game', game: 'clash', first: true, title: 'Colour Clash · 45 seconds', sub: 'Tap the colour of the ink, not the word. A quick first go.', dur: '45 seconds', cta: 'Start Colour Clash' };
  if (prog.due && !(B.drills || []).some(d => d.kind === 'speed' && dayKey(d.at) === today))
    return { kind: 'speed', title: prog.phase === 'block' ? `Speed Flash · session ${prog.done + 1} of ${prog.of}` : `Booster · session ${prog.done + 1} of ${prog.of}`, sub: 'About 4 minutes. Trains how fast you take things in.', dur: 'About 4 min', resume: prog.done > 0, cta: prog.done > 0 ? 'Continue Speed Flash' : 'Start Speed Flash' };
  if (due) return { kind: 'quran', title: `Review ${due} verse${due === 1 ? '' : 's'}`, sub: 'Due today. Recite from memory, then check.', dur: `${due} verse${due === 1 ? '' : 's'}`, cta: 'Review now' };
  const { next } = lessonQueue(B.lessons, now);
  if (next && !Object.values(B.lessons || {}).some(l => l.read && dayKey(l.read) === today)) return { kind: 'lesson', id: next.id, title: next.title, sub: `A ${next.mins}-minute lesson.`, dur: `${next.mins} min`, cta: 'Read' };
  // The main button always starts something (brain 2.4 #1): the game not played last, so the two take turns.
  if (!doneToday(B.games)) { const id = turnGame(B.games), g = GAMES.find(x => x.id === id);
    return { kind: 'game', game: id, title: g.name, sub: g.sub, dur: `${g.minutes} min`, cta: `Start ${g.name}` }; }
  if (S.prefs?.secularCalm) return { kind: 'done', title: 'Brain work done for today', sub: 'Read a lesson, or rest. Sleep is when it all sticks.', cta: 'See the games' };
  return { kind: 'done', title: 'Brain work done for today', sub: 'Learn a new verse, or rest. Sleep is when it all sticks.', cta: 'Learn a verse' };
}
