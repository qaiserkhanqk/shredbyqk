// QK one-phone brief, Edition 2, §6: solo movement testing with one camera, at the rep-counting engine.
// A member sets the phone on a shelf and does the set without touching it. These checks drive the REAL rep engine
// (js/exercises.js RepEngine, js/accuracy.js setupCheck) with a scripted skeleton whose reps are known in advance
// (js/demo.js SquatDemo: the script is the label, written before and apart from the counter).
// SYNTHETIC skeleton frames, not people: this shows the counting and withholding logic, it is NOT a measurement of
// accuracy on real bodies, rooms or phones. Real-clip numbers stay "unverified" until labelled clips exist.
//   node tests/onephone-solo.test.mjs
import { SquatDemo } from '../js/demo.js';
import { RepEngine } from '../js/exercises.js';
import { exFor } from '../js/library.js';
import { OneEuro, viewOf, jointVisibility, VIS_MIN } from '../js/angles.js';
import { setupCheck } from '../js/accuracy.js';
import * as SS from '../js/setsync.js';

let pass = 0, fail = 0; const results = [];
const ok = (n, c, d = '') => { c ? pass++ : fail++; if (!c) console.log(`FAIL ${n}${d !== '' ? '  — ' + JSON.stringify(d).slice(0, 400) : ''}`); };
const DT = 1000 / 30, W = 720, H = 1280;

/** Run a clip. alter(px, t, label) → px | null (null = no person found in that frame); pauseAt/pauseMs: the feed stops
 *  (app hidden, a call) and the person waits; stopAfter: the labelled rep count at which the clip ends. */
function run({ alter = px => px, stopAfter = 5, pauseAt = null, pauseMs = 0 } = {}) {
  const ex = exFor('squat'), demo = new SquatDemo(), sm = new OneEuro(); let eng = null;
  const reps = [], events = [], labels = []; let clock = 0, shifted = 0, lastRep = 0, usable = 0, total = 0, paused = false;
  for (let t = 0; t < 90000; t += DT) {
    if (pauseAt != null && !paused && t >= pauseAt) { paused = true; clock += pauseMs; shifted = pauseMs; } // wall clock moves on; the person and the script wait
    const px0 = demo.frame(t); clock = t + shifted;
    if (demo.rep !== lastRep) { labels.push(clock); lastRep = demo.rep; }
    if (demo.rep >= stopAfter && labels.length >= stopAfter && clock - labels[stopAfter - 1] > 700) break;
    total++;
    const px = alter(px0, clock, demo.rep); if (!px) continue;
    eng ||= new RepEngine(ex, ex.view === 'either' ? viewOf(px) : ex.view);
    const raw = ex.metrics(px, eng.view), m = { ...raw };
    for (const k of ['knee', 'hip', 'elbow', 'torsoLean', 'heelLift', 'shY', 'hipY']) if (raw[k] != null) m[k] = sm.push(k, raw[k], clock);
    m.unsure = jointVisibility(px, ex.primary, eng.view) < VIS_MIN; if (!m.unsure) usable++;
    for (const ev of eng.update(m, clock)) { events.push({ ...ev, t: clock }); if (ev.type === 'rep') reps.push(clock); }
  }
  return { eng, reps, events, labels: labels.slice(0, stopAfter), usable, total };
}
const record = (task, r, label, extra = {}) => results.push({ task, labelled: label, counted: r.eng?.reps ?? 0, error: (r.eng?.reps ?? 0) - label, judged: r.eng?.judgedReps ?? 0, usableFrames: r.usable, frames: r.total, rejectedShare: +(1 - r.usable / r.total).toFixed(2), ...extra });

/* ---- 1. A clean five-rep clip, hands off the phone from start to finish ---- */
const clean = run();
ok('clean five-rep clip: the script (label) has 5 reps', clean.labels.length === 5);
ok('clean five-rep clip: 5 counted, none extra after the last rep', clean.eng.reps === 5, clean.eng.reps);
ok('clean five-rep clip: every rep was judged (none withheld)', clean.eng.judgedReps === 5 && clean.eng.unsureReps === 0, [clean.eng.judgedReps, clean.eng.unsureReps]);
{ const late = clean.reps.map((t, i) => Math.round(t - clean.labels[i])); ok('clean five-rep clip: each count lands within 1.5 s of the labelled rep', late.every(d => Math.abs(d) <= 1500), late); record('squat, clean 5 reps', clean, 5, { timingMs: late }); }
ok('placement check passes for this framing before the set', setupCheck({ px: new SquatDemo().frame(0), w: W, h: H, view: 'side', wantView: 'side', fps: 30, ex: exFor('squat') }).ok === true, setupCheck({ px: new SquatDemo().frame(0), w: W, h: H, view: 'side', wantView: 'side', fps: 30, ex: exFor('squat') }));

/* ---- 2. An interrupted clip: the feed stops mid-rep for 6 s (a call, the app hidden), then carries on ---- */
{ const midRep3 = clean.labels[1] + 900; // on the way down in rep 3
  const cut = run({ pauseAt: midRep3, pauseMs: 6000 });
  ok('interrupted clip: still 5 reps, the rep in progress is not counted twice', cut.eng.reps === 5, cut.eng.reps);
  record('squat, feed stopped 6 s mid-rep', cut, 5);
  // The other kind of interruption: the camera loses the person for 2 s while she keeps moving (one rep goes unseen).
  const blind = run({ alter: (px, t) => (t > clean.labels[1] + 300 && t < clean.labels[2] + 300 ? null : px) });
  ok('person lost for one whole rep: that rep is not invented (count is 4, never 5 or 6)', blind.eng.reps === 4, blind.eng.reps);
  record('squat, person not found for one rep', blind, 5, { note: 'the unseen rep is not counted; she adds it by hand (+1) and the set is then left out of the form score' });
}

/* ---- 3. A framing failure: the legs are out of the picture ---- */
{ const cutOff = px => px.map((p, i) => ([25, 26, 27, 28, 29, 30, 31, 32].includes(i) ? { ...p, y: H * 1.06, v: 0.15 } : p));
  const before = setupCheck({ px: cutOff(new SquatDemo().frame(0)), w: W, h: H, view: 'side', wantView: 'side', fps: 30, ex: exFor('squat') });
  ok('framing failure: the placement check refuses before the set starts', before.ok === false && before.issues.length >= 1, before);
  ok('framing failure: the reason comes with one corrective cue', /Move the phone back so your head and feet are both in view/.test(before.issues[0].say), before.issues[0]);
  const bad = run({ alter: px => cutOff(px) });
  ok('framing failure: if she starts anyway, no rep is judged as clean (judgement withheld)', bad.eng.goodReps === 0 && bad.eng.judgedReps === 0, [bad.eng.reps, bad.eng.goodReps, bad.eng.judgedReps, bad.eng.unsureReps]);
  record('squat, legs out of frame', bad, 5, { withheld: 'no rep judged: knees and ankles not visible', cue: before.issues[0].say });
  const dark = setupCheck({ px: new SquatDemo().frame(0), w: W, h: H, view: 'side', wantView: 'side', fps: 30, ex: exFor('squat'), light: { issue: 'dark' } });
  ok('low light: refused first, with one cue', dark.ok === false && dark.issues[0].id === 'dark' && /too dark/.test(dark.issues[0].say), dark.issues);
  const front = setupCheck({ px: new SquatDemo().frame(0), w: W, h: H, view: 'front', wantView: 'side', fps: 30, ex: exFor('squat') });
  ok('unsupported angle: refused with one cue', front.ok === false && /Turn side-on/.test(front.issues[0].say), front.issues);
}

/* ---- 4. A bystander walks in close to the camera during reps 3 and 4: the tracker jumps to them ---- */
{ const from = clean.labels[1] + 400, to = clean.labels[3] - 200;
  // The other person: half as big again, a body-width to the side, standing and walking (no squat).
  const walker = t => { const base = new SquatDemo().frame(0), cx = base[23].x, cy = base[23].y, s = 1.5, dx = 260 + 40 * Math.sin(t / 300); return base.map(p => ({ ...p, x: cx + (p.x - cx) * s + dx, y: cy + (p.y - cy) * s })); };
  const by = run({ alter: (px, t) => (t > from && t < to ? walker(t) : px) });
  const away = by.events.filter(e => e.type === 'away'), back = by.events.filter(e => e.type === 'back');
  ok('bystander: counting pauses while the tracked body is someone else', away.length >= 1 && away[0].t > from && away[0].t < to, by.events.map(e => [e.type, Math.round(e.t)]).slice(0, 12));
  ok('bystander: no rep is counted from the bystander', !by.reps.some(t => t > away[0]?.t && t < to), by.reps.map(Math.round));
  ok('bystander: counting starts again when she is back in place, and the total never exceeds what she did', back.length >= 1 && by.eng.reps <= 5 && by.eng.reps >= 3, [by.eng.reps, back.length]);
  record('squat, bystander for 2 reps', by, 5, { paused: away.length, note: 'reps hidden by the bystander are not counted' });
}

/* ---- 5. A retry cannot count a set twice ---- */
{ const at = Date.parse('2026-12-22T10:00:00+05:00'), set = { at, ex: 'squat', reps: 5, good: 5 };
  ok('a set is one record by exercise and start time: saving it again is the same record', SS.setKey(set) === SS.setKey({ ...set, reps: 6 }) && SS.setKey(set) !== SS.setKey({ ...set, at: at + 60000 }));
  const S = { sessions: [set] }; const a = SS.localSets(S).size; S.sessions.push({ ...set }); const b = SS.localSets(S).size;
  ok('the same set arriving twice is still one set in the ledger', a === 1 && b === 1, [a, b]);
}

console.log('solo results (synthetic skeleton, not people): ' + JSON.stringify(results));
console.log(`onephone-solo: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
