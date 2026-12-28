// Transaction contract (js/plan-change.js) and score preview (js/score-preview.js): QK complete brief, 13 Dec 2026,
// sections 9 and 10. Synthetic data only. Run: node tests/plan-change.test.mjs
import assert from 'node:assert/strict';
import * as PC from '../js/plan-change.js';
import * as SP from '../js/score-preview.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const T = 1_800_000_000_000;
const gym = { id: '2026-12-13:gym-a', date: '2026-12-13', kind: 'gym', minutes: 45, items: [
  { id: 'squat', sets: 4, main: true }, { id: 'bench', sets: 4, main: true }, { id: 'row', sets: 3 }, { id: 'curl', sets: 3 }, { id: 'finisher', sets: 2, optional: true }] };

// Ayesha (section 9 example): three Poor nights + a private cycle association + fatigue: ONE response, not three.
const sig = [{ level: 'observation', source: 'sleep' }, { level: 'association', source: 'private' }, { level: 'choice', source: 'fatigue' }];
const p = PC.propose({ session: gym, planRev: 7, signals: sig, freeDates: ['2026-12-14', '2026-12-15'], now: T });
ok(p.options.join() === 'keep,adjust,move,rest' && p.default === 'keep', 'Keep, Adjust, Move, Rest offered; Keep is the default');
ok(p.after.adjust.minutes <= 30 && p.after.adjust.minutes >= 15, `45 → about 25 minutes (${p.after.adjust.minutes})`);
ok(!p.after.adjust.items.some(i => i.id === 'finisher') && ['squat', 'bench'].every(id => p.after.adjust.items.some(i => i.id === id)), 'optional finisher removed, main movements kept');
const twice = PC.propose({ session: gym, planRev: 7, signals: [...sig, ...sig], now: T });
ok(JSON.stringify(twice.after.adjust) === JSON.stringify(p.after.adjust), 'more signals never stack a second reduction');
ok(PC.propose({ session: gym, planRev: 7, signals: [], now: T }) === null, 'no signal: nothing offered');

// Apply once, generically.
let st = {};
const a1 = PC.apply(st, p, 'adjust', { planRev: 7, owner: 'u1', proposalOwner: 'u1', now: T + 60_000 });
ok(a1.ok && a1.change.todayOnly && a1.change.after.minutes === p.after.adjust.minutes, 'Adjust writes one today-only change');
const text = JSON.stringify(a1.change);
for (const w of ['sleep', 'cycle', 'period', 'private', 'fatigue', 'symptom', 'reason', 'observation']) ok(!text.includes(w), `the change carries no "${w}"`);
const a2 = PC.apply(a1.state, p, 'adjust', { planRev: 7, owner: 'u1', proposalOwner: 'u1', now: T + 61_000 });
ok(a2.ok && a2.already && Object.keys(a2.state.changes).length === 1, 'a double tap or replay applies once');
ok(PC.effective(gym, a1.state).minutes === p.after.adjust.minutes && PC.targetFor(gym, a1.state).items.length === 4, 'Home, Training and the logger read the same effective session; the target is the lighter one');
ok(PC.durable() === false, 'a temporary shorter session never becomes permanent volume');

// Refusals keep the prior plan.
ok(PC.apply({}, p, 'adjust', { planRev: 8, owner: 'u1', proposalOwner: 'u1', now: T }).reason === 'stale', 'plan changed since: stale');
ok(PC.apply({}, p, 'adjust', { planRev: 7, owner: 'u2', proposalOwner: 'u1', now: T }).reason === 'account', 'another account: refused');
ok(PC.apply({}, p, 'adjust', { planRev: 7, owner: 'u1', proposalOwner: 'u1', now: T + PC.TTL_MS + 1 }).reason === 'expired', 'expired offer: refused');
ok(PC.apply({}, p, 'adjust', { planRev: 7, owner: 'u1', proposalOwner: 'u1', now: T + 5, lastEvent: { at: T + 2 } }).reason === 'stale', 'a new workout or late import invalidates the proposal');
ok(PC.apply({}, p, 'rest', { planRev: 7, owner: 'u1', proposalOwner: 'u1', now: T, started: true }).reason === 'started', 'a session in progress is never rewritten');

// Move and Rest; Undo.
const mv = PC.apply({}, p, 'move', { planRev: 7, owner: 'u1', proposalOwner: 'u1', now: T });
ok(mv.change.after.date === '2026-12-14', 'Move goes to the next date the plan allows');
const u1 = PC.undo(a1.state, gym.id, { loggedSince: 2 });
ok(!u1.ok && u1.reason === 'reconfirm', 'Undo after logging sets asks to reconfirm; completed work stays');
const u2 = PC.undo(a1.state, gym.id, {});
ok(u2.ok && PC.effective(gym, u2.state).minutes === 45, 'Undo restores the original session');

// Locks and safety.
const locked = PC.propose({ session: gym, planRev: 7, signals: sig, locks: { coach: 'Coach QK' }, now: T });
ok(locked.options.join() === 'keep' && /Coach QK/.test(locked.note), 'under a coach lock: keep, and who can change it');
const urgent = PC.propose({ session: gym, planRev: 7, signals: [{ level: 'urgent' }, ...sig], now: T });
ok(urgent.safetyStop && urgent.options.join() === 'rest', 'urgent safety comes first');
const run = PC.propose({ session: { id: 'r1', date: '2026-12-13', kind: 'run', type: 'interval', hard: true, minutes: 50 }, planRev: 1, signals: sig, now: T });
ok(run.after.adjust.type === 'easy' && run.after.adjust.minutes <= 30, 'intervals become an easy run of comfortable length');

// Score preview (section 10).
ok(SP.preview({ nutrition: 84, training: 80, recovery: 88, activity: 75, brain: 80 }).score === 82, 'fixture 84/80/88/75/80 → 82');
const nb = SP.preview({ nutrition: 84, training: 80, recovery: 88, activity: 75 });
ok(nb.score === 82 && nb.coverage === 0.9, 'Brain absent: 74 ÷ 0.90 → 82, coverage 90 %');
ok(SP.preview({ nutrition: 84, brain: 80 }).score === null, 'too little logged: no preview');
ok(/4 of 5 areas \(Brain Health/.test(SP.coverageText(nb)), 'coverage is explained in plain words');
ok(SP.brainCredit([{ id: 'a', eligible: true, kind: 'practice' }, { id: 'a', eligible: true, kind: 'practice' }, { id: 'b', eligible: true, kind: 'cycle' }, { id: 'c', eligible: true, kind: 'reaction' }, { id: 'd', eligible: false, kind: 'practice' }]) === 20, 'Brain credit: eligible practice once; no cycle, reaction speed or ineligible');
console.log(`plan-change: all ${n} pass`);
