// Reaction and attention lab: alertness check (PVT), go / no-go, choice reaction, edge lights, time to contact, n-back.
// Run: node tests/brain-lab.test.mjs
import { readFileSync } from 'node:fs';
import * as B from '../js/brain.js';
let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const DAY = 864e5, NOW = new Date(2026, 10, 29, 8).getTime();
const seeded = (seed = 1) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// The list and its claims
{
  check('six lab tasks, each with a name, a how-to line and an honest claim', B.LAB.length === 6 && B.LAB.every(g => g.name && g.sub && g.claim && g.minutes > 0), B.LAB.map(g => g.id).join());
  check('lab ids: pvt, gonogo, choice, edge, timing, nback', B.LAB.map(g => g.id).join() === 'pvt,gonogo,choice,edge,timing,nback');
  check('the existing seven games are untouched (Tracker and Speed Flash kept)', B.GAMES.length === 7 && B.GAMES.some(g => g.id === 'track') && B.GAMES.some(g => g.id === 'speed'));
  const copy = JSON.stringify([B.LAB, B.GAMES, B.LESSONS.map(l => [l.title, l.body, l.action, l.quiz.q])]) + readFileSync(new URL('../js/brainui.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/mind.js', import.meta.url), 'utf8');
  const banned = [/\bsmarter (?!overall)/i, /rewire/i, /\bcures?\b/i, /\bheals?\b/i, /boosts? (your )?(iq|brain)/i, /clinically proven/i, /F1 drivers react/i, /calms the body fastest/i, /clears waste/i];
  const hit = banned.filter(r => r.test(copy));
  check('copy: no "rewire", "smarter", cure/heal, "F1 drivers react in 0.2 s", "fastest calming" or "clears waste"', !hit.length, hit.join(' '));
  check('copy: n-back claim says it does not improve thinking in general', /not at thinking in general/.test(B.LAB.find(g => g.id === 'nback').claim));
  check('copy: alertness check is called a measurement, not training', /measures; it does not train/.test(B.LAB.find(g => g.id === 'pvt').claim));
  const speed = B.LESSONS.find(l => l.id === 'speed').body.join(' ');
  check('copy: ACTIVE lesson says 65 and over, "linked to", and modelled on the trial task', /65 and over/.test(speed) && /linked to/.test(speed) && /modelled on/.test(speed));
  check('copy: no evidence or source lines on the game cards (QK, 2026-12-04)', B.GAMES.every(g => !/evidence|trial|stud(y|ies)|65\+/i.test(g.sub)));
  check('copy: sleep lesson no longer claims waste clearance', !/waste/.test(B.LESSONS.find(l => l.id === 'sleep').body.join(' ')) && /attention drops first/.test(B.LESSONS.find(l => l.id === 'sleep').body[0]));
  check('copy: stress quiz asks about calmer heart rhythms, not "fastest"', /linked to calmer heart rhythms/.test(B.LESSONS.find(l => l.id === 'stress').quiz.q));
}

// Alertness check (PVT)
{
  const rand = seeded(3), waits = Array.from({ length: 500 }, () => B.pvtWait(rand));
  check('pvt: waits are 2–10 s and vary', waits.every(w => w >= 2000 && w <= 10000) && Math.max(...waits) - Math.min(...waits) > 6000);
  check('pvt: same seed → same waits', JSON.stringify(Array.from({ length: 5 }, (r => () => B.pvtWait(r))(seeded(8)))) === JSON.stringify(Array.from({ length: 5 }, (r => () => B.pvtWait(r))(seeded(8)))));
  const s = B.pvtScore([250, 300, 280, 620, null, 60, 5000, 310]);
  // 26 Dec 2026 (Mind and Twin brief, item 2), changed on purpose: this used to expect n = 6 and median 305, because the
  // 5000 (nobody tapped) was scored as a 5-second tap. A missed cue is now a miss: five valid taps, median 300, and it
  // still counts as a lapse, so the two lapses stand. Slow taps and misses are also checked one by one.
  check('pvt: median of valid taps', s.median === 300, `${s.median}`);
  check('pvt: lapses = slower than 500 ms, including no tap', s.lapses === 2);
  check('pvt: one genuinely slow tap and one missed cue', s.slow === 1 && s.missed === 1);
  check('pvt: false starts = early taps and sub-100 ms guesses', s.falseStarts === 2 && s.n === 5);
  check('pvt: exactly 500 ms is not a lapse', B.pvtScore([500]).lapses === 0 && B.pvtScore([501]).lapses === 1);
  // 26 Dec 2026, changed on purpose: the score was 0 here, which other screens read as a real (worst) score. No valid tap
  // now means no score at all.
  check('pvt: only false starts → no median and no score', B.pvtScore([null, null]).median == null && B.pvtScore([null]).score === null);
  check('pvt: lapses and false starts lower the score', B.pvtScore([300, 300, 300]).score > B.pvtScore([300, 300, 300, 700]).score && B.pvtScore([300, 300]).score > B.pvtScore([300, 300, null]).score);
  const g = (d, median, lapses = 0) => ({ game: 'pvt', at: NOW - d * DAY, median, lapses });
  check('pvt trend: first check is a baseline', B.pvtTrend([g(0, 300)], NOW).verdict === 'baseline' && B.pvtTrend([], NOW).last == null);
  const slow = B.pvtTrend([g(4, 300), g(3, 310), g(2, 290), g(0, 360)], NOW);
  check('pvt trend: usual = median of earlier checks; today slower', slow.usual === 300 && slow.delta === 60 && slow.verdict === 'slower');
  check('pvt trend: within 25 ms is "usual", well under is "faster"', B.pvtTrend([g(3, 300), g(2, 300), g(0, 310)], NOW).verdict === 'usual' && B.pvtTrend([g(3, 300), g(2, 300), g(0, 260)], NOW).verdict === 'faster');
  const t = B.pvtTrend([g(20, 400), g(2, 300), { ...g(2, 320), at: NOW - 2 * DAY + 3600e3 }, g(0, 310), { game: 'choice', at: NOW, meanRT: 1 }], NOW);
  check('pvt trend: one entry per day (the latest), last 14 days, other games ignored', t.days.length === 2 && t.days[0].median === 320 && t.days[1].median === 310);
  check('pvt: suggested in the morning if not done today', B.pvtDue([], NOW) && !B.pvtDue([g(0, 300)], NOW) && B.pvtDue([g(1, 300)], NOW));
  check('pvt: not suggested in the afternoon or at night', !B.pvtDue([], new Date(2026, 10, 29, 15).getTime()) && !B.pvtDue([], new Date(2026, 10, 29, 2).getTime()));
}

// Go / no-go
{
  const tr = B.gngTrials(seeded(5));
  check('go/no-go: 20 lights, 5 red, first is green', tr.length === 20 && tr.filter(t => !t.go).length === 5 && tr[0].go);
  check('go/no-go: waits 1–3 s', tr.every(t => t.wait >= 1000 && t.wait <= 3000));
  check('go/no-go: seeded → repeatable; different seed → different order', JSON.stringify(B.gngTrials(seeded(5))) === JSON.stringify(tr) && JSON.stringify(B.gngTrials(seeded(6))) !== JSON.stringify(tr));
  const short = B.gngTrials(seeded(2), 3);
  check('go/no-go: a short run still has a red light', short.length === 3 && short.filter(t => !t.go).length === 1);
  let every = true; for (let s = 1; s < 60; s++) { const x = B.gngTrials(seeded(s)); if (!x[0].go || x.filter(t => !t.go).length !== 5) every = false; }
  check('go/no-go: always 5 reds and a green first, for any seed', every);
  const s = B.gngScore([{ go: true, rt: 300 }, { go: true, rt: 400 }, { go: true, rt: null }, { go: false, rt: null }, { go: false, rt: 350 }, { go: true, rt: null, early: true }, { go: true, rt: 50 }]);
  check('go/no-go: mean reaction from clean greens only', s.meanRT === 350 && s.hits === 2);
  check('go/no-go: commission errors = taps on red', s.commissions === 1 && s.held === 1 && s.noGo === 2);
  check('go/no-go: omissions = missed greens (and sub-100 ms guesses); early taps counted apart', s.omissions === 2 && s.early === 1);
  const clean = B.gngScore([{ go: true, rt: 350 }, { go: false, rt: null }]), dirty = B.gngScore([{ go: true, rt: 350 }, { go: false, rt: 300 }]);
  check('go/no-go: a red tap costs more than it could gain', clean.score - dirty.score === 100);
  check('go/no-go: nothing hit → score 0', B.gngScore([{ go: false, rt: null }]).score === 0);
}

// Choice reaction
{
  const tr = B.choiceTrials(seeded(4));
  check('choice: 20 trials, targets 0–3, all four used', tr.length === 20 && tr.every(t => t.target >= 0 && t.target < 4) && new Set(B.choiceTrials(seeded(4), 200).map(t => t.target)).size === 4);
  check('choice: waits 0.7–1.8 s', tr.every(t => t.wait >= 700 && t.wait <= 1800));
  const s = B.choiceScore([{ ok: true, rt: 400 }, { ok: true, rt: 500 }, { ok: false, rt: 200 }, { ok: true, rt: 600 }]);
  check('choice: reaction time from right answers only; accuracy in %', s.meanRT === 500 && s.median === 500 && s.accuracy === 75 && s.errors === 1);
  check('choice: errors lower the score at the same speed', B.choiceScore([{ ok: true, rt: 400 }, { ok: true, rt: 400 }]).score > B.choiceScore([{ ok: true, rt: 400 }, { ok: false, rt: 400 }]).score);
  check('choice: all wrong → no time, score 0', B.choiceScore([{ ok: false, rt: 300 }]).meanRT == null && B.choiceScore([{ ok: false, rt: 300 }]).score === 0 && B.choiceScore([]).score === 0);
}

// Edge lights
{
  const rand = seeded(6); let prev = -1; const seq = Array.from({ length: 300 }, () => (prev = B.edgeNext(prev, rand)));
  check('edge: never the same light twice in a row, all 8 used', seq.every((n, i) => i === 0 || n !== seq[i - 1]) && new Set(seq).size === 8);
  check('edge: centre star every 2.5–5 s, shown for 1.2 s', Array.from({ length: 200 }, () => B.edgeGap(rand)).every(g => g >= 2500 && g <= 5000) && B.EDGE.windowMs === 1200);
  const s = B.edgeScore({ rts: [500, 700, 600, 600], wrong: 1, centreShown: 4, centreHit: 3 });
  check('edge: hits, mean time, centre % and score = hits × stars caught', s.hits === 4 && s.meanRT === 600 && s.centrePct === 75 && s.score === 3);
  check('edge: missing every star scores 0 however many edge hits', B.edgeScore({ rts: [400, 400, 400], centreShown: 3, centreHit: 0 }).score === 0);
  check('edge: no star shown → hits count in full', B.edgeScore({ rts: [400, 400] }).score === 2 && B.edgeScore().score === 0);
}

// Time to contact
{
  const rand = seeded(7), ts = Array.from({ length: 300 }, () => B.ttcTrial(rand));
  check('timing: travel 1.4–3.2 s, cover starts 35–55% across, before the line', ts.every(t => t.travelMs >= 1400 && t.travelMs <= 3200 && t.coverAt >= 0.35 && t.coverAt <= 0.55 && t.coverAt < B.TTC.line));
  check('timing: the ball is hidden for a real stretch (0.5 s or more)', ts.every(t => t.hiddenMs >= 500 && t.hiddenMs < t.travelMs));
  const t = { travelMs: 2000, coverAt: 0.45 };
  check('timing: ball starts at 0, reaches the line exactly at the travel time', B.ttcX(t, 0) === 0 && Math.abs(B.ttcX(t, 2000) - 0.9) < 1e-9 && Math.abs(B.ttcX(t, 1000) - 0.45) < 1e-9);
  check('timing: ball never leaves the track', B.ttcX(t, 99999) === 1 && B.ttcX(t, -50) === 0);
  const s = B.ttcScore([-100, 200, 0, null]);
  check('timing: mean absolute error in ms; no tap counts as 1.5 s late', s.meanAbs === 450 && s.missed === 1 && s.n === 4, `${s.meanAbs}`);
  check('timing: bias shows early (minus) or late (plus)', B.ttcScore([-100, -200]).bias === -150 && B.ttcScore([100, 300]).bias === 200 && B.ttcScore([-100, 100]).bias === 0);
  check('timing: closer taps score higher', B.ttcScore([50, -50]).score > B.ttcScore([300, -300]).score && B.ttcScore([]).score === 0);
}

// N-back
{
  for (const n of [1, 2, 3, 4]) {
    const q = B.nbackSeq(n, seeded(10 + n));
    const really = q.items.map((c, i) => i >= n && c === q.items[i - n]);
    check(`n-back ${n}: ${n} lead-in + 20 letters, exactly 6 matches, and "target" is the truth`, q.items.length === n + 20 && q.target.filter(Boolean).length === 6 && really.every((v, i) => v === q.target[i]));
  }
  check('n-back: default is 2-back, levels 1–4', B.NBACK.start === 2 && B.NBACK.min === 1 && B.NBACK.max === 4);
  check('n-back: seeded → repeatable', B.nbackSeq(2, seeded(3)).items.join('') === B.nbackSeq(2, seeded(3)).items.join('') && B.nbackSeq(2, seeded(3)).items.join('') !== B.nbackSeq(2, seeded(4)).items.join(''));
  const q = B.nbackSeq(2, seeded(9));
  const perfect = B.nbackScore(q.target, q.target, 2);
  check('n-back: perfect block → 6 hits, 0 false alarms, net 100, high d′', perfect.hits === 6 && perfect.falseAlarms === 0 && perfect.net === 100 && perfect.dprime > 3, `${perfect.dprime}`);
  const none = B.nbackScore(q.target, q.target.map(() => false), 2);
  check('n-back: never pressing → net 0, low d′', none.hits === 0 && none.misses === 6 && none.net === 0 && none.dprime < 0.5, `${none.dprime}`);
  const all = B.nbackScore(q.target, q.target.map(() => true), 2);
  check('n-back: pressing every time → net 0 (hits cancelled by false alarms)', all.hits === 6 && all.falseAlarms === 14 && all.net === 0 && Math.abs(all.dprime) < 0.5);
  check('n-back: lead-in letters are not scored', perfect.hits + perfect.misses + perfect.falseAlarms + perfect.correctRejections === 20);
  const half = B.nbackScore([true, true, true, true, false, false, false, false, false, false], [true, true, false, false, true, false, false, false, false, false]);
  check('n-back: hits minus false alarms as rates (2/4 − 1/6 → 33)', half.net === 33 && half.hits === 2 && half.falseAlarms === 1 && half.accuracy === 70);
  check('n-back: d′ = z(hit rate) − z(false-alarm rate), log-linear corrected', Math.abs(half.dprime - 0.79) < 0.02, `${half.dprime}`);
  check('n-back adapts: strong block → up, weak → down, middling → same', B.nbackNext(2, 85) === 3 && B.nbackNext(2, 40) === 1 && B.nbackNext(2, 65) === 2);
  check('n-back adapts: stays within 1–4', B.nbackNext(4, 100) === 4 && B.nbackNext(1, 0) === 1);
  check('n-back: first time starts at 2-back, later where the last session ended', B.nbackStart([]) === 2 && B.nbackStart([{ game: 'nback', at: 1, next: 3 }, { game: 'nback', at: 2, next: 1 }, { game: 'pvt', at: 3 }]) === 1);
}

// Saved to the same history, and counted in the Brain score
{
  const games = ['pvt', 'gonogo', 'choice', 'edge', 'timing', 'nback'].map((game, i) => ({ game, at: NOW - i * 3600e3, score: 10 + i }));
  const sc = B.brainScore({ brain: { games, drills: [], lessons: {}, quran: {} } }, NOW);
  check('brain score: six lab results this week fill the "Speed & games" pillar (0.5 each, 3 needed)', sc.pillars.drill === 100 && sc.detail.games === 6, JSON.stringify(sc.pillars));
  const one = B.brainScore({ brain: { games: games.slice(0, 1), drills: [], lessons: {}, quran: {} } }, NOW);
  check('brain score: one lab check counts as half a session', one.pillars.drill === 17 && one.score != null, `${one.pillars.drill}`);
  const fast = B.brainScore({ brain: { games: [{ game: 'pvt', at: NOW, median: 220, score: 780 }], drills: [], lessons: {}, quran: {} } }, NOW);
  const slowp = B.brainScore({ brain: { games: [{ game: 'pvt', at: NOW, median: 520, score: 300 }], drills: [], lessons: {}, quran: {} } }, NOW);
  check('brain score: a slow alertness check scores the same as a fast one (doing it counts, the result doesn\'t)', fast.score === slowp.score);
  check('brain score: old lab results (over 7 days) don\'t count', B.brainScore({ brain: { games: [{ game: 'nback', at: NOW - 8 * DAY, score: 1 }], drills: [], lessons: {}, quran: {} } }, NOW).pillars.drill === 0);
  check('personal bests cover the lab games', B.bests(games).nback === 15 && B.bests(games).pvt === 10);
  check('next brain step after a first game is unchanged: Speed Flash session 1 of 10', /session 1 of 10/.test(B.brainNext({ brain: { games: [{ game: 'clash', at: NOW - 60e3, score: 10 }] } }, [], NOW).title));
}

if (fails) { console.log(`\n${fails} failed`); process.exit(1); }
console.log('\nbrain-lab: all passed');
