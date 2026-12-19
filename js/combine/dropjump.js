// Athlete Combine: the optional single-leg landing screen ("Landing control · single leg").
// Proposal: docs/acl-screening-kair-2026-12-11.md section 6. QK approved building it on 12 Dec 2026, on these terms:
//   - Each person is compared ONLY with their own earlier screens and with their other leg. No group line, no cut-off.
//   - No score, band, colour or label of any kind comes out of this screen. It says what the camera saw, in degrees.
//   - Optional: offered inside the Combine to athletes in cutting sports, never counted in the Combine's progress.
//   - Under-18s only with a parent's or guardian's agreement: the Performance Lab's own record (js/perflab.js).
// What is filmed: a single-leg drop jump off a low box, 3 each leg, once front-on and once side-on. The gentler option
// is a single-leg squat facing the phone (js/kneetest.js). Cuts and the ankle are left out: one phone can't follow them.
// Pure (no DOM): unit tested in tests/combine-dropjump.test.mjs.
import { angle } from '../angles.js';
import { fppa, analyseSingleLegSquat } from '../kneetest.js';
import { measuredFps } from '../measure.js';
import { SIDE, kneeA, fromVert, landingContacts } from './screens.js';

export const DJ_NAME = 'Landing control · single leg';
/** Cutting field and court sports ([J] in the proposal: football and hockey first, then tennis, padel and squash). */
export const DJ_SPORTS = ['football', 'hockey', 'tennis', 'padel', 'squash'];
export const DJ_MIN_FPS = 60;
/** Differences smaller than this are reported as "about the same": between two sessions, a 2D knee angle from video can't
 *  tell changes under about 8° apart from noise (Munro, Herrington & Carolan 2012, doi 10.1123/jsr.21.1.7). The same line
 *  is used for the side-view angles until QK's own clips say otherwise ([J]). It is a noise floor, not a target. */
export const DJ_NOISE_DEG = 8;
export const DJ_VIEWS = {
  front: { name: 'Front view', mode: 'c_dj_front', sides: true, secs: 20, minFps: DJ_MIN_FPS },
  side: { name: 'Side view', mode: 'c_dj_side', sides: true, secs: 20, minFps: DJ_MIN_FPS },
  sls: { name: 'Single-leg squat (gentler option)', mode: 'c_dj_sls', sides: false, secs: 30, minFps: 25 },
};
export const viewOfMode = mode => Object.keys(DJ_VIEWS).find(v => DJ_VIEWS[v].mode === mode) || null;

const LEG = { L: 'left', R: 'right' }, OTHER = { L: 'R', R: 'L' };
const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const r0 = v => Math.round(v);
const fail = msg => ({ ok: false, issues: [msg] });

/* ------------------------------------------------------------------ words on screen */
export const DJ_TEXT = {
  eyebrow: 'Optional · your choice',
  sub: 'Optional. Compares you with your own earlier screens and with your other leg.',
  intro: 'A single-leg drop jump off a low box, filmed front-on and side-on. The app estimates a few angles at landing and tells you what it saw: left against right, and today against your own earlier screens. There is no score and no pass or fail.',
  skip: 'You can skip this. Nothing else in the Combine depends on it, and it never counts towards your tests.',
  ready: 'Only do this if single-leg hops and landings already feel comfortable. If not, use the single-leg squat below instead. Stop if anything hurts.',
  camera: 'These angles come from one phone and have not been checked against lab equipment on real people. Read them as "about", and film the same way each time: same box, same distance, same shoes.',
  limits: 'One phone can\'t follow cutting movements or the ankle, so they are left out.',
  first: 'This is your first screen, so there is nothing of your own to compare with yet. Film it again in 4–6 weeks, the same way.',
  otherLeg: 'Film your other leg on the same day to compare left with right.',
  none: 'Nothing differed by more than the camera can tell apart.',
  parent: 'Under 18: a parent or guardian must agree before this screen is filmed. The video stays on this phone and is not sent anywhere.',
  parentDone: 'Parent or guardian agreement recorded',
  age: 'Add your age (Edit, at the top of this page) to open this screen.',
  fixes: 'Training that matches what was seen. It is added to your programme only if you say yes.',
};
export const DJ_HOW = {
  front: ['Box 20–30 cm high. Phone upright at hip height, 3 m away, facing you. Back camera at 60 fps, or slow-motion.',
    'Stand on the box on one leg, hands on hips. Drop off, land on the same leg and jump straight up.',
    'Do 3, stepping back onto the box each time. Then record the other leg. Shorts, so your knees are visible.'],
  side: ['Same box. Turn so you are side-on to the phone, with the landing leg nearest it.',
    'Drop off, land on that leg and jump straight up. Do 3, stepping back onto the box each time.',
    'Turn round for the other leg, so it is nearest the phone.'],
  sls: ['Face the phone, 2–3 m away, whole body in view.',
    'Stand on your left leg and do 5 slow squats. Then 5 on your right leg, in the same recording.'],
};
export const DJ_INTRO = {
  c_dj_front: side => `Facing me. Stand on the box on your ${LEG[side] || 'landing'} leg. Drop off, land on that leg and jump straight up. Three times.`,
  c_dj_side: side => `Side-on, your ${LEG[side] || 'landing'} leg nearest me. Drop off, land on that leg and jump straight up. Three times.`,
  c_dj_sls: () => 'Facing me. Five slow squats on your left leg, then five on your right.',
};

/** What each measure is and how a difference is put into words. watch: the direction that gets matching training.
 *  say(leg, d, dir, than): dir 'more' | 'less' of the measured angle; than: the tail ("than your right", "than last time"). */
const landing = view => (view === 'sls' ? 'in the squat' : 'on landing');
export const MEASURES = {
  kneeIn: { label: 'Knee moving inwards', views: ['front', 'sls'], watch: 'more', fix: 'kneeIn',
    say: (leg, d, dir, than, view) => `Your ${leg} knee moved inwards about ${d}° ${dir} ${landing(view)} ${than}.`, vsLeg: o => `than your ${o}` },
  trunkLean: { label: 'Trunk leaning to the side', views: ['front'], watch: 'more', fix: 'sideways',
    say: (leg, d, dir, than) => `Your trunk leaned to the side about ${d}° ${dir} on your ${leg}-leg landings ${than}.`, vsLeg: o => `than on your ${o}-leg landings` },
  hipDrop: { label: 'Free-side hip dropping', views: ['sls'], watch: 'more', fix: 'sideways',
    say: (leg, d, dir, than) => `Your free-side hip dropped about ${d}° ${dir} when you squatted on your ${leg} leg ${than}.`, vsLeg: o => `than on your ${o} leg` },
  kneeAtContact: { label: 'Knee bend at touch-down', views: ['side'], watch: 'less', fix: 'bend',
    say: (leg, d, dir, than) => `Your ${leg} knee was about ${d}° ${dir === 'less' ? 'straighter' : 'more bent'} at touch-down ${than}.`, vsLeg: o => `than your ${o}` },
  kneePeak: { label: 'Deepest knee bend after touch-down', views: ['side'], watch: 'less', fix: 'bend',
    say: (leg, d, dir, than) => `Your ${leg} knee bent about ${d}° ${dir} after touch-down ${than}.`, vsLeg: o => `than your ${o}` },
  hipAtContact: { label: 'Hip bend at touch-down', views: ['side'], watch: 'less', fix: 'bend',
    say: (leg, d, dir, than) => `Your ${leg} hip was about ${d}° ${dir === 'less' ? 'straighter' : 'more bent'} at touch-down ${than}.`, vsLeg: o => `than your ${o}` },
  trunkAtContact: { label: 'Trunk bend forward at touch-down', views: ['side'], watch: 'less', fix: 'bend',
    say: (leg, d, dir, than) => `Your trunk was about ${d}° ${dir === 'less' ? 'more upright' : 'further forward'} at touch-down on your ${leg}-leg landings ${than}.`, vsLeg: o => `than on your ${o}-leg landings` },
};
const measuresOf = view => Object.keys(MEASURES).filter(k => MEASURES[k].views.includes(view));

/** Matching training for what was seen: library ids already used by the Combine's fix list (js/combine/screens.js). */
export const DJ_FIXES = {
  kneeIn: { id: 'djKneeIn', title: 'Knee moving inwards on one leg', ex: [['stepDown', '3×8 each, 3 s down, knee over the 2nd toe'], ['sideLyingAbd', '3×15 each'], ['dropStick', '3×4 each, hold the landing 3 s']],
    cue: 'Knee over your second toe as you land.' },
  sideways: { id: 'djSideways', title: 'Trunk or hips tipping sideways on one leg', ex: [['copenhagen', '3×15 s each'], ['sideLyingAbd', '3×15 each'], ['dropStick', '3×4 each, shoulders level']],
    cue: 'Shoulders and hips level as you land.' },
  bend: { id: 'djBend', title: 'Less bend on single-leg landings', ex: [['dropStick', '3×4 each, land quietly'], ['gobletSquat', '3×8, 3 s down'], ['yLateralBound', '3×5 each, stick the landing']],
    cue: 'Land quietly: bend the knee and hip like a spring.' },
};

/** Every string this screen can put on screen or say (for the wording guard in the tests). */
export function allStrings() {
  const ex = { at: 0, n: 3 }, out = [DJ_NAME, ...Object.values(DJ_TEXT), ...Object.values(DJ_HOW).flat(), ...Object.values(DJ_VIEWS).map(v => v.name)];
  for (const f of Object.values(DJ_INTRO)) out.push(f('L'), f('R'), f());
  for (const m of Object.values(MEASURES)) {
    out.push(m.label);
    for (const view of m.views) for (const dir of ['more', 'less']) out.push(m.say('left', 9, dir, m.vsLeg('right'), view), m.say('right', 9, dir, 'than last time (1 Nov)', view));
  }
  for (const f of Object.values(DJ_FIXES)) out.push(f.title, f.cue, ...f.ex.map(x => x[1]));
  for (const v of ['front', 'side']) for (const s of ['L', 'R']) out.push(...(analyseDropJump([], { view: v, side: s }).issues || []));
  out.push(...(analyseSquat([]).issues || []), sameLine(['Knee bend at touch-down']), fewNote({ ...ex, n: 2 }), ...gateNotes());
  return out;
}

/* ------------------------------------------------------------------ who is offered it */
/**
 * @param o { athlete: is this person in the app as an athlete, sport, age, parentConsentAt: from the Performance Lab's
 *   athlete record (js/perflab.js recordParentConsent), null when none }
 * @returns { show, ok, need: null | 'age' | 'parent', minor }
 */
export function dropJumpGate({ athlete = false, sport = null, age = null, parentConsentAt = null } = {}) {
  if (!athlete || !DJ_SPORTS.includes(sport)) return { show: false, ok: false, need: null, minor: null };
  const a = +age;
  if (!(a > 0)) return { show: true, ok: false, need: 'age', minor: null };
  if (a < 18) return parentConsentAt > 0 ? { show: true, ok: true, need: null, minor: true } : { show: true, ok: false, need: 'parent', minor: true };
  return { show: true, ok: true, need: null, minor: false };
}
const gateNotes = () => ['A parent or guardian needs to agree first.', 'This screen is for athletes in football, hockey, tennis, padel and squash.'];
export const gateRefusal = gate => (gate.need === 'parent' ? gateNotes()[0] : gate.need === 'age' ? DJ_TEXT.age : gateNotes()[1]);

/* ------------------------------------------------------------------ reading a recording */
const legFootY = j => px => Math.max(px[j.a].y, px[j.heel].y, px[j.toe].y);
const seen = (px, ids) => ids.every(i => (px[i]?.v ?? 1) >= 0.5);
const midSh = px => ({ x: (px[11].x + px[12].x) / 2, y: (px[11].y + px[12].y) / 2 }), midHip = px => ({ x: (px[23].x + px[24].x) / 2, y: (px[23].y + px[24].y) / 2 });

/**
 * Single-leg drop jumps on one leg, one view. Up to 3 landings in a recording; each number is the median of them.
 * @param frames [{t, px}]  @param o { view: 'front' | 'side', side: 'L' | 'R' (the landing leg) }
 * @returns { ok, view, side, n, fps, m: { measure: degrees }, notes[] } | { ok: false, issues[] }
 */
export function analyseDropJump(frames, { view = 'front', side = 'L' } = {}) {
  const J = SIDE[side], O = SIDE[OTHER[side]], leg = LEG[side];
  if (!J || !['front', 'side'].includes(view)) return fail('Choose which leg you are landing on first.');
  if (frames.length < 30) return fail('Recording is too short. Film all 3 landings.');
  const fps = measuredFps(frames.map(f => f.t));
  if (fps < DJ_MIN_FPS - 5) return fail(`Filmed at ${r0(fps)} frames a second. A landing is over in a blink, so this screen needs ${DJ_MIN_FPS} or more: use the back camera at 60 fps, or slow-motion.`);
  const legLen = median(frames.map(f => Math.hypot(f.px[J.h].x - f.px[J.a].x, f.px[J.h].y - f.px[J.a].y)));
  // The floor is the lowest level the landing foot reaches (the recording may end back on the box), read as a high
  // percentile so one stray frame doesn't set it.
  const ys = frames.map(f => legFootY(J)(f.px)).filter(Number.isFinite).sort((a, b) => a - b), floorY = ys[Math.floor(ys.length * 0.9)];
  const all = landingContacts(frames, legFootY(J), 1200, floorY);
  if (!all.length) return fail(`Couldn't see the landing. Step off the box and land on your ${leg} leg, with your feet in view.`);
  // A single-leg landing: the other foot is clearly off the floor when this one arrives.
  const single = all.filter(i => legFootY(O)(frames[i].px) < legFootY(J)(frames[i].px) - legLen * 0.05);
  if (!single.length) return fail(`Both feet seemed to land together. Land on your ${leg} leg only, with the other foot off the floor.`);
  const clear = single.filter(i => seen(frames[i].px, view === 'side' ? [J.s, J.h, J.k, J.a] : [11, 12, 23, 24, J.k, J.a]));
  if (!clear.length) return fail(`Couldn't see your ${leg} leg clearly at landing. ${view === 'side' ? 'Turn so that leg is nearest the phone.' : 'Face the phone with your whole body in view.'}`);
  const ics = clear.slice(0, 3), per = ics.map(ic => {
    const px = frames[ic].px;
    if (view === 'front') {
      const win = frames.slice(ic, ic + Math.max(4, Math.round(fps * 0.25)));
      return { kneeIn: Math.max(...win.map(f => fppa(f.px, side))), trunkLean: Math.max(...win.map(f => Math.abs(fromVert(midSh(f.px), midHip(f.px))))) };
    }
    const flexIC = 180 - kneeA(px, J), win = frames.slice(ic, ic + Math.max(4, Math.round(fps * 0.35)));
    return { kneeAtContact: flexIC, kneePeak: Math.max(...win.map(f => 180 - kneeA(f.px, J))),
      hipAtContact: 180 - angle(px[J.s], px[J.h], px[J.k]), trunkAtContact: Math.abs(fromVert(px[J.s], px[J.h])) };
  });
  const m = Object.fromEntries(measuresOf(view).map(k => [k, r0(median(per.map(p => p[k])))]));
  if (!Object.values(m).every(Number.isFinite)) return fail(`Couldn't read the angles at landing. Film again with your whole body in view.`);
  const out = { ok: true, view, side, n: ics.length, fps: r0(fps), m, notes: [] };
  if (out.n < 3) out.notes.push(fewNote(out));
  return out;
}
const fewNote = r => `${r.n} landing${r.n === 1 ? '' : 's'} seen. 3 give a steadier reading.`;

/** The gentler option: single-leg squats facing the phone (js/kneetest.js). One entry per leg found. */
export function analyseSquat(frames) {
  const r = analyseSingleLegSquat(frames);
  if (!r.ok) return fail(r.issues?.[0] || 'No single-leg squats found. Face the phone and lift one foot clearly off the floor.');
  const legs = Object.entries(r.legs).map(([side, l]) => ({ ok: true, view: 'sls', side, n: l.reps, fps: r.fps, m: { kneeIn: r0(l.meanFppa), hipDrop: r0(l.pelvicDrop) }, notes: [] }));
  return { ok: true, legs, notes: legs.length < 2 ? ['Only one leg was found. Squat on both legs in the same recording to compare them.'] : [] };
}

/* ------------------------------------------------------------------ history and what was seen */
const dayOf = ts => { const d = new Date(ts); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
const dateOf = ts => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const sameLine = labels => `About the same (within about ${DJ_NOISE_DEG}°, as fine as one phone can tell): ${labels.join(', ').toLowerCase()}.`;

/** Add a reading to the history. A re-film of the same leg and view on the same day replaces the earlier one. */
export function addEntry(entries = [], r, at = Date.now()) {
  const e = { at, view: r.view, side: r.side, n: r.n, fps: r.fps, m: { ...r.m } };
  return [...entries.filter(x => !(x.view === e.view && x.side === e.side && dayOf(x.at) === dayOf(at))), e].sort((a, b) => a.at - b.at);
}

/**
 * What the screen saw, from the person's own history only.
 * @returns { latest: { view: { L?, R? } }, lines: [{ kind: 'legs' | 'self', view, measure, side, diff, noted, text }],
 *   same: [text], hints: [text], faults: [...] (the Combine fix-list shape), done: views filmed }
 *   noted = the difference is past the noise floor in the direction that gets matching training.
 */
export function summary(entries = []) {
  const latest = {}, lines = [], same = [], hints = [];
  for (const view of Object.keys(DJ_VIEWS)) {
    const of = s => entries.filter(e => e.view === view && e.side === s);
    const L = of('L').at(-1), R = of('R').at(-1);
    if (!L && !R) continue;
    latest[view] = { ...(L && { L }), ...(R && { R }) };
    const quiet = [];
    // Left against right: only when both legs were filmed on the same day.
    if (L && R && dayOf(L.at) === dayOf(R.at)) for (const k of measuresOf(view)) {
      const M = MEASURES[k], d = L.m[k] - R.m[k];
      if (!Number.isFinite(d)) continue;
      if (Math.abs(d) < DJ_NOISE_DEG) { quiet.push(M.label); continue; }
      // Name the leg on the "watch" side of the difference, so the sentence says what that leg did.
      const side = (d > 0) === (M.watch === 'more') ? 'L' : 'R';
      lines.push({ kind: 'legs', view, measure: k, side, diff: r0(Math.abs(d)), noted: true, text: M.say(LEG[side], r0(Math.abs(d)), M.watch, M.vsLeg(LEG[OTHER[side]]), view) });
    } else if (DJ_VIEWS[view].sides || !(L && R)) hints.push(`${DJ_VIEWS[view].name}: ${DJ_TEXT.otherLeg}`);
    if (quiet.length) same.push(`${DJ_VIEWS[view].name}, left against right. ${sameLine(quiet)}`);
    // Today against the person's own last screen of the same leg and view (an earlier day).
    let hadEarlier = false;
    for (const cur of [L, R].filter(Boolean)) {
      const prev = of(cur.side).filter(e => dayOf(e.at) !== dayOf(cur.at) && e.at < cur.at).at(-1);
      if (!prev) continue;
      hadEarlier = true;
      const still = [];
      for (const k of measuresOf(view)) {
        const M = MEASURES[k], d = cur.m[k] - prev.m[k];
        if (!Number.isFinite(d)) continue;
        if (Math.abs(d) < DJ_NOISE_DEG) { still.push(M.label); continue; }
        const dir = d > 0 ? 'more' : 'less';
        lines.push({ kind: 'self', view, measure: k, side: cur.side, diff: r0(Math.abs(d)), noted: dir === M.watch, text: M.say(LEG[cur.side], r0(Math.abs(d)), dir, `than last time (${dateOf(prev.at)})`, view) });
      }
      if (still.length) same.push(`${DJ_VIEWS[view].name}, ${LEG[cur.side]} leg against last time (${dateOf(prev.at)}). ${sameLine(still)}`);
    }
    if (!hadEarlier) hints.push(`${DJ_VIEWS[view].name}: ${DJ_TEXT.first}`);
  }
  const groups = [...new Set(lines.filter(l => l.noted).map(l => MEASURES[l.measure].fix))];
  const faults = groups.map(g => {
    const F = DJ_FIXES[g], mine = lines.filter(l => l.noted && MEASURES[l.measure].fix === g);
    return { id: F.id, title: F.title, basis: 'own', severity: 'watch', why: mine.map(l => l.text).join(' '), muscles: [], ex: F.ex, cue: F.cue,
      value: Math.max(...mine.map(l => l.diff)), unit: '° difference', threshold: `${DJ_NOISE_DEG}°+ against your other leg or your own last screen` };
  });
  return { latest, lines, same, hints: [...new Set(hints)], faults, done: Object.keys(latest) };
}
