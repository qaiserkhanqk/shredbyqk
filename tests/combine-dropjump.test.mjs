// Athlete Combine, optional single-leg landing screen (js/combine/dropjump.js): who is offered it, reading a recording,
// comparing a person only with their own earlier screens and their other leg, matching training, and the wording.
// Run: node tests/combine-dropjump.test.mjs
import { readFileSync } from 'node:fs';
import { DJ_NAME, DJ_SPORTS, DJ_NOISE_DEG, DJ_VIEWS, DJ_FIXES, MEASURES, allStrings, dropJumpGate, gateRefusal, analyseDropJump, analyseSquat, addEntry, summary, viewOfMode } from '../js/combine/dropjump.js';
import { SCREENS, topFixes } from '../js/combine/screens.js';
import { TESTS, SPORT_TESTS, profile, programFocus } from '../js/combine/combine.js';
import { uploadGate, recordParentConsent } from '../js/perflab.js';
import { kbEntry } from '../js/muhammad-knowledge.js';
import { LIB } from '../js/library.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); if (!ok) fails++; };
const P = (x, y) => ({ x, y, v: 1 });
// 22 Dec 2026: 09:00 on the machine's own clock (was 09:00 UTC, which is 23:00 at UTC+14, so "an hour later on the
// same day" was already the next phone day there and the re-film check failed).
const DAY = 864e5, T0 = new Date(2026, 10, 1, 9).getTime(), T1 = T0 + 35 * DAY;

/* ---------- synthetic athletes ---------- */
// One drop: on the box (foot 100 px above the floor), fall, land at `land`, a small rebound jump, then back to the box.
// Returns the landing foot's height above the floor (px, 0 = on it) and the time since this drop's touch-down (s, or -1).
function dropCycle(t, drops = 3, period = 3.2) {
  const k = Math.min(drops - 1, Math.floor(t / period)), u = t - k * period;
  if (t >= drops * period) return { up: 0, since: 9 };
  if (u < 0.6) return { up: 100, since: -1 };
  if (u < 0.8) return { up: 100 * (1 - (u - 0.6) / 0.2), since: -1 };
  if (u < 1.2) return { up: 0, since: u - 0.8 };
  if (u < 1.5) return { up: 40 * Math.sin((u - 1.2) / 0.3 * Math.PI), since: 9 }; // the rebound jump: not a new drop
  if (u < 2.4) return { up: 0, since: 9 };
  return k === drops - 1 ? { up: 0, since: 9 } : { up: Math.min(100, (u - 2.4) / 0.3 * 100), since: -1 }; // steps back onto the box, except after the last one
}
/** Facing the phone. kneeInPx: how far the landing knee drifts to the midline after touch-down; leanPx: shoulders shift. */
function frontDrops({ side = 'L', kneeInPx = 0, leanPx = 0, fps = 120, both = false, drops = 3 } = {}) {
  const frames = [], sx = side === 'L' ? 1 : -1, J = side === 'L' ? [23, 25, 27, 29, 31] : [24, 26, 28, 30, 32], O = side === 'L' ? [24, 26, 28, 30, 32] : [23, 25, 27, 29, 31];
  for (let t = 0; t < drops * 3.2 + 1.5; t += 1 / fps) {
    const { up, since } = dropCycle(t, drops), g = since >= 0 ? Math.min(1, since / 0.15) : since > 1 ? 0 : 0;
    const floor = 600, fy = floor - up, hy = fy - 190, px = Array.from({ length: 33 }, () => P(400, hy - 150));
    px[11] = P(430 + leanPx * g, hy - 110); px[12] = P(370 + leanPx * g, hy - 110);
    px[23] = P(420, hy); px[24] = P(380, hy);
    const hx = 400 + sx * 20;
    px[J[0]] = P(hx, hy); px[J[1]] = P(hx - sx * kneeInPx * g, hy + 95); px[J[2]] = P(hx, fy); px[J[3]] = P(hx, fy + 6); px[J[4]] = P(hx + sx * 8, fy + 6);
    const ox = 400 - sx * 20, lift = both ? 0 : 70;
    px[O[0]] = P(ox, hy); px[O[1]] = P(ox, hy + 80); px[O[2]] = P(ox, fy - lift); px[O[3]] = P(ox, fy - lift + 6); px[O[4]] = P(ox - sx * 8, fy - lift + 6);
    frames.push({ t: t * 1000, px });
  }
  return frames;
}
/** Side-on. kneeIC / kneePeak: knee bend at touch-down and at the deepest point (°); trunk: forward lean at touch-down (°). */
function sideDrops({ side = 'L', kneeIC = 20, kneePeak = 70, trunk = 15, fps = 120 } = {}) {
  const frames = [], J = side === 'L' ? [11, 23, 25, 27, 29, 31] : [12, 24, 26, 28, 30, 32], O = side === 'L' ? [12, 24, 26, 28, 30, 32] : [11, 23, 25, 27, 29, 31];
  const rad = d => d * Math.PI / 180;
  for (let t = 0; t < 3 * 3.2 + 1.5; t += 1 / fps) {
    const { up, since } = dropCycle(t);
    const flex = since < 0 ? kneeIC : since <= 0.4 ? kneeIC + (kneePeak - kneeIC) * Math.sin(Math.min(1, since / 0.25) * Math.PI / 2) : 10;
    const floor = 600, fy = floor - up, ank = [400, fy], L = 95;
    // Shank tilts forward by half the bend, thigh back by half: knee ahead of the ankle, hip above.
    const knee = [ank[0] + L * Math.sin(rad(flex / 2)), ank[1] - L * Math.cos(rad(flex / 2))], hip = [knee[0] - L * Math.sin(rad(flex / 2)), knee[1] - L * Math.cos(rad(flex / 2))];
    const sh = [hip[0] + 110 * Math.sin(rad(trunk)), hip[1] - 110 * Math.cos(rad(trunk))];
    const px = Array.from({ length: 33 }, () => P(sh[0], sh[1] - 30));
    px[J[0]] = P(...sh); px[J[1]] = P(...hip); px[J[2]] = P(...knee); px[J[3]] = P(...ank); px[J[4]] = P(ank[0] - 6, ank[1] + 6); px[J[5]] = P(ank[0] + 14, ank[1] + 6);
    px[O[0]] = P(sh[0] + 1, sh[1]); px[O[1]] = P(hip[0] + 1, hip[1]); px[O[2]] = P(hip[0] + 30, hip[1] + 80); px[O[3]] = P(hip[0] - 20, fy - 80); px[O[4]] = P(hip[0] - 26, fy - 74); px[O[5]] = P(hip[0] - 6, fy - 74);
    frames.push({ t: t * 1000, px });
  }
  return frames;
}
const E = (view, side, m, at = T0) => ({ ok: true, view, side, n: 3, fps: 120, m, _at: at });
const hist = list => list.reduce((acc, r) => addEntry(acc, r, r._at), []);

/* ---------- who is offered it ---------- */
{
  const adult = { athlete: true, sport: 'football', age: 24 };
  check('offered to an adult athlete in a cutting sport', dropJumpGate(adult).ok && dropJumpGate(adult).show);
  check('offered in football, hockey, tennis, padel and squash only', DJ_SPORTS.join() === 'football,hockey,tennis,padel,squash' && !dropJumpGate({ ...adult, sport: 'cricket' }).show && !dropJumpGate({ ...adult, sport: 'mma' }).show);
  check('never shown to someone who is not in the app as an athlete', !dropJumpGate({ ...adult, athlete: false }).show && !dropJumpGate({ sport: 'football', age: 24 }).show);
  check('unknown age: asks for the age first', dropJumpGate({ ...adult, age: '' }).need === 'age' && !dropJumpGate({ ...adult, age: '' }).ok);
  const minor = { id: 'a', age: 15, ageSetAt: Date.now() };
  check('under 18 without a parent\'s agreement: closed, asks for it', dropJumpGate({ ...adult, age: 15, parentConsentAt: null }).need === 'parent' && !dropJumpGate({ ...adult, age: 15 }).ok);
  check('…the same answer as the Performance Lab\'s own check', uploadGate(minor).need === 'parent' && dropJumpGate({ ...adult, age: 15, parentConsentAt: minor.parentConsentAt }).need === 'parent');
  const agreed = recordParentConsent(minor, 'Parent A');
  check('under 18 with the Performance Lab\'s parent agreement on record: open', uploadGate(agreed).ok && dropJumpGate({ ...adult, age: 15, parentConsentAt: agreed.parentConsentAt }).ok && dropJumpGate({ ...adult, age: 15, parentConsentAt: agreed.parentConsentAt }).minor === true);
  check('an adult needs no parent agreement', dropJumpGate({ ...adult, age: 18 }).ok && dropJumpGate({ ...adult, age: 18 }).minor === false);
  check('a closed gate says why in plain words', /parent or guardian/.test(gateRefusal({ need: 'parent' })) && /age/.test(gateRefusal({ need: 'age' })));
}

/* ---------- optional, never part of the Combine's own tests ---------- */
{
  check('not one of the Combine tests or movement checks', !Object.keys(TESTS).some(k => /dj|dropJump/i.test(k)) && !Object.keys(SCREENS).some(k => /dj|dropJump/i.test(k)) && !Object.values(SPORT_TESTS).some(s => /dj_|dropJump/.test(s)));
  const base = { sport: 'football', role: 'cm', sex: 'm', age: 24, results: {}, history: {}, checks: {} };
  const a = profile(base), b = profile({ ...base, dropJump: { entries: hist([E('front', 'L', { kneeIn: 20, trunkLean: 5 }), E('front', 'R', { kneeIn: 5, trunkLean: 5 })]) } });
  check('filming it changes nothing in the profile: same tests, same total, no limiter from it', a.total === b.total && a.done === b.done && JSON.stringify(a.tests) === JSON.stringify(b.tests) && b.limiter === null);
  check('three recordings: front, side, and the gentler single-leg squat', Object.keys(DJ_VIEWS).join() === 'front,side,sls' && viewOfMode('c_dj_side') === 'side' && viewOfMode('c_cmj') === null);
}

/* ---------- reading a recording ---------- */
{
  const straight = analyseDropJump(frontDrops({ side: 'L' }), { view: 'front', side: 'L' });
  check('front view: 3 single-leg landings found', straight.ok && straight.n === 3, JSON.stringify(straight));
  check('front view: a straight landing reads about 0° knee-in and no side lean', straight.ok && Math.abs(straight.m.kneeIn) <= 2 && straight.m.trunkLean <= 2, JSON.stringify(straight.m));
  const cave = analyseDropJump(frontDrops({ side: 'L', kneeInPx: 20 }), { view: 'front', side: 'L' });
  check('front view: a knee drifting to the midline reads a bigger knee-in angle', cave.ok && cave.m.kneeIn >= 18 && cave.m.kneeIn <= 30, JSON.stringify(cave.m));
  const right = analyseDropJump(frontDrops({ side: 'R', kneeInPx: 20 }), { view: 'front', side: 'R' });
  check('front view: the right leg reads the same as a mirrored left leg', right.ok && right.m.kneeIn === cave.m.kneeIn, JSON.stringify(right.m));
  const lean = analyseDropJump(frontDrops({ side: 'L', leanPx: 25 }), { view: 'front', side: 'L' });
  check('front view: shoulders shifting sideways read as trunk side lean', lean.ok && lean.m.trunkLean >= 10 && lean.m.trunkLean <= 16, JSON.stringify(lean.m));
  const two = analyseDropJump(frontDrops({ side: 'L', drops: 2 }), { view: 'front', side: 'L' });
  check('2 landings are read as 2 (each rebound jump is not counted as another drop), with a note that 3 are steadier', two.ok && two.n === 2 && /3 give a steadier reading/.test(two.notes.join(' ')), JSON.stringify(two));
  const both = analyseDropJump(frontDrops({ side: 'L', both: true }), { view: 'front', side: 'L' });
  check('a two-footed landing is not read as a single-leg one', !both.ok && /left leg only/.test(both.issues[0]), JSON.stringify(both));
  const slow = analyseDropJump(frontDrops({ side: 'L', fps: 30 }), { view: 'front', side: 'L' });
  check('under 60 frames a second: no reading, says what to film with', !slow.ok && /60/.test(slow.issues[0]), JSON.stringify(slow));
  check('too short, or no leg chosen: no reading', !analyseDropJump([], { view: 'front', side: 'L' }).ok && !analyseDropJump(frontDrops(), { view: 'front', side: null }).ok);
  check('single-leg squat option: an empty recording gives a plain message', !analyseSquat([]).ok && analyseSquat([]).issues.length === 1);

  const soft = analyseDropJump(sideDrops({ kneeIC: 25, kneePeak: 80, trunk: 20 }), { view: 'side', side: 'L' });
  check('side view: knee bend at touch-down and the deepest bend after it', soft.ok && Math.abs(soft.m.kneeAtContact - 25) <= 4 && Math.abs(soft.m.kneePeak - 80) <= 4, JSON.stringify(soft));
  check('side view: trunk bend forward and hip bend at touch-down', soft.ok && Math.abs(soft.m.trunkAtContact - 20) <= 3 && Math.abs(soft.m.hipAtContact - (20 + 12.5)) <= 5, JSON.stringify(soft.m));
  const stiff = analyseDropJump(sideDrops({ side: 'R', kneeIC: 8, kneePeak: 40, trunk: 3 }), { view: 'side', side: 'R' });
  check('side view: a stiffer landing reads smaller angles, on the right leg too', stiff.ok && stiff.m.kneePeak < soft.m.kneePeak - 30 && stiff.m.kneeAtContact < soft.m.kneeAtContact - 10, JSON.stringify(stiff.m));
  check('a reading holds angles and counts only: no score, band, grade or colour', [straight, soft].every(r => Object.keys(r).sort().join() === 'fps,m,n,notes,ok,side,view'));
}

/* ---------- own history and other leg only ---------- */
{
  const first = summary(hist([E('front', 'L', { kneeIn: 12, trunkLean: 6 })]));
  check('first screen, one leg: nothing is compared, and it says so', first.lines.length === 0 && first.faults.length === 0 && first.hints.some(h => /first screen/.test(h)) && first.hints.some(h => /other leg on the same day/.test(h)), JSON.stringify(first));
  check('a big angle on its own is never noted: there is no fixed line', summary(hist([E('front', 'L', { kneeIn: 40, trunkLean: 30 })])).lines.length === 0);

  const legs = summary(hist([E('front', 'L', { kneeIn: 21, trunkLean: 6 }), E('front', 'R', { kneeIn: 12, trunkLean: 7 })]));
  const l0 = legs.lines[0];
  check('left against right, same day: says what was seen, in degrees', legs.lines.length === 1 && l0.text === 'Your left knee moved inwards about 9° more on landing than your right.' && l0.kind === 'legs' && l0.noted, JSON.stringify(legs.lines));
  check('…and what was about the same is said too', legs.same.length === 1 && /About the same/.test(legs.same[0]) && /trunk leaning to the side/.test(legs.same[0]), JSON.stringify(legs.same));
  const rightWorse = summary(hist([E('front', 'L', { kneeIn: 5, trunkLean: 4 }), E('front', 'R', { kneeIn: 16, trunkLean: 15 })]));
  check('the sentence names the leg that moved more', rightWorse.lines.map(l => l.text).join(' ') === 'Your right knee moved inwards about 11° more on landing than your left. Your trunk leaned to the side about 11° more on your right-leg landings than on your left-leg landings.', rightWorse.lines.map(l => l.text).join(' '));
  const close = summary(hist([E('front', 'L', { kneeIn: 12, trunkLean: 6 }), E('front', 'R', { kneeIn: 12 + DJ_NOISE_DEG - 1, trunkLean: 6 })]));
  check(`a gap under ${DJ_NOISE_DEG}° is "about the same", not a finding`, close.lines.length === 0 && close.faults.length === 0 && close.same.length === 1);
  const days = summary(hist([E('front', 'L', { kneeIn: 25, trunkLean: 6 }, T0), E('front', 'R', { kneeIn: 5, trunkLean: 6 }, T0 + 3 * DAY)]));
  check('legs filmed on different days are not compared', !days.lines.some(l => l.kind === 'legs') && days.hints.some(h => /same day/.test(h)), JSON.stringify(days.lines));

  const later = summary(hist([E('front', 'L', { kneeIn: 10, trunkLean: 6 }, T0), E('front', 'L', { kneeIn: 19, trunkLean: 6 }, T1)]));
  check('against the person\'s own last screen: "more … than last time", with the date', later.lines.length === 1 && later.lines[0].kind === 'self' && later.lines[0].noted && later.lines[0].text === 'Your left knee moved inwards about 9° more on landing than last time (1 Nov).', JSON.stringify(later.lines));
  const less = summary(hist([E('front', 'L', { kneeIn: 22, trunkLean: 6 }, T0), E('front', 'L', { kneeIn: 10, trunkLean: 6 }, T1)]));
  check('a change the other way is said plainly and gets no training attached', less.lines.length === 1 && /about 12° less on landing than last time/.test(less.lines[0].text) && !less.lines[0].noted && less.faults.length === 0, JSON.stringify(less.lines));
  const side = summary(hist([E('side', 'R', { kneeAtContact: 25, kneePeak: 80, hipAtContact: 35, trunkAtContact: 20 }, T0), E('side', 'R', { kneeAtContact: 12, kneePeak: 55, hipAtContact: 22, trunkAtContact: 6 }, T1)]));
  check('side view: straighter knee and hip, less bend, more upright trunk, in plain words', side.lines.length === 4 && /right knee was about 13° straighter at touch-down than last time/.test(side.lines[0].text) && /bent about 25° less after touch-down/.test(side.lines[1].text) && /hip was about 13° straighter/.test(side.lines[2].text) && /trunk was about 14° more upright/.test(side.lines[3].text), side.lines.map(l => l.text).join(' | '));
  const sls = summary(hist([E('sls', 'L', { kneeIn: 14, hipDrop: 9 }), E('sls', 'R', { kneeIn: 4, hipDrop: 0 })]));
  check('single-leg squat option: the same left-against-right wording, "in the squat"', sls.lines.length === 2 && sls.lines[0].text === 'Your left knee moved inwards about 10° more in the squat than your right.' && /free-side hip dropped about 9° more when you squatted on your left leg than on your right leg/.test(sls.lines[1].text), sls.lines.map(l => l.text).join(' | '));
  const re = hist([E('front', 'L', { kneeIn: 30, trunkLean: 6 }, T0), E('front', 'L', { kneeIn: 12, trunkLean: 6 }, T0 + 3600e3)]);
  check('a re-film on the same day replaces that day\'s reading', re.length === 1 && re[0].m.kneeIn === 12);
  const everything = [first, legs, rightWorse, close, days, later, less, side, sls];
  check('nothing that comes out carries a score, band, grade, percentile or colour', everything.every(s => !/"(score|band|grade|rating|percentile|level|colou?r|risk)"/i.test(JSON.stringify(s))));
  check('…and no number except degrees and counts: every line reads "about N°"', everything.flatMap(s => s.lines).every(l => /about \d+°/.test(l.text) && !/%|\/\s?\d|out of/.test(l.text)));
}

/* ---------- matching training, through the Combine's existing fix list ---------- */
{
  const s = summary(hist([E('front', 'L', { kneeIn: 21, trunkLean: 18 }), E('front', 'R', { kneeIn: 10, trunkLean: 5 }), E('side', 'L', { kneeAtContact: 8, kneePeak: 40, hipAtContact: 20, trunkAtContact: 5 }), E('side', 'R', { kneeAtContact: 20, kneePeak: 70, hipAtContact: 32, trunkAtContact: 15 })]));
  check('each kind of difference maps to one block of training', s.faults.map(f => f.id).sort().join() === 'djBend,djKneeIn,djSideways', s.faults.map(f => f.id).join());
  check('every exercise is in the library', Object.values(DJ_FIXES).every(f => f.ex.every(([id]) => LIB[id])), Object.values(DJ_FIXES).flatMap(f => f.ex.map(x => x[0])).filter(id => !LIB[id]).join());
  check('the "why" of a block is only what was seen', s.faults.every(f => f.why && s.lines.some(l => f.why.includes(l.text)) && f.basis === 'own'));
  const top = topFixes({ dropJump: { faults: s.faults } });
  const focus = programFocus({ sport: 'football', role: 'cm', sex: 'm', age: 24, results: {} }, top);
  check('they reach the programme through the Combine\'s own fix list (top 2, the athlete still has to say yes)', top.length === 2 && focus?.fixes.length === 2 && focus.fixes.every(f => f.ex.every(id => LIB[id])), JSON.stringify(focus));
  check('every measure has a label, a direction and a training block', Object.values(MEASURES).every(m => m.label && ['more', 'less'].includes(m.watch) && DJ_FIXES[m.fix]));
}

/* ---------- wording guards ---------- */
{
  const BANNED = /risk score|predict|prevent|diagnos|accurate|validated/i, ALSO = /\brisk|injur|\bACL\b|resilien|\bkAIR\b|treat|cure|caus|weak|should be|normal range/i;
  const sample = hist([E('front', 'L', { kneeIn: 21, trunkLean: 18 }), E('front', 'R', { kneeIn: 10, trunkLean: 5 }), E('side', 'L', { kneeAtContact: 8, kneePeak: 40, hipAtContact: 20, trunkAtContact: 5 }), E('side', 'R', { kneeAtContact: 20, kneePeak: 70, hipAtContact: 32, trunkAtContact: 15 }), E('sls', 'L', { kneeIn: 14, hipDrop: 9 }), E('sls', 'R', { kneeIn: 4, hipDrop: 0 }),
    E('front', 'L', { kneeIn: 2, trunkLean: 1 }, T1), E('side', 'L', { kneeAtContact: 30, kneePeak: 80, hipAtContact: 40, trunkAtContact: 25 }, T1)]);
  const sm = summary(sample), kb = kbEntry('pl.landing');
  const strings = [...allStrings(), ...sm.lines.map(l => l.text), ...sm.same, ...sm.hints, ...sm.faults.flatMap(f => [f.title, f.why, f.cue, f.threshold, f.unit])];
  check('the screen has words to check', strings.length > 60 && strings.every(s => typeof s === 'string' && s.length > 2));
  const bad = strings.filter(s => BANNED.test(s));
  check('no "risk score", "predict", "prevent", "diagnos", "accurate" or "validated" in any string of the screen', !bad.length, bad.join(' | '));
  const bad2 = strings.filter(s => ALSO.test(s));
  check('…and no talk of what it means for the body, causes, or a verdict', !bad2.length, bad2.join(' | '));
  check('Muhammad knows the screen, in English and Roman Urdu', !!kb && /optional/i.test(kb.en) && /no score/i.test(kb.en) && /parent or guardian/.test(kb.en) && /optional/i.test(kb.roman) && /Koi score nahi/.test(kb.roman));
  check('Muhammad\'s words pass the same guards', !!kb && ![kb.en, kb.roman, ...kb.keys].some(s => BANNED.test(s) || ALSO.test(s)), kb && [kb.en, kb.roman].filter(s => BANNED.test(s) || ALSO.test(s)).join(' | '));
  const src = readFileSync(new URL('../js/combine/dropjump.js', import.meta.url), 'utf8');
  check('the module itself, comments included, passes the sign-off words', !BANNED.test(src) && !/\brisk|injur/i.test(src), (src.match(new RegExp(BANNED.source + '|\\brisk|injur', 'gi')) || []).join(' | '));
  const self = readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => /^\s*check\('/.test(l)).map(l => l.match(/check\((['`])((?:\\.|(?!\1).)*)\1/)?.[2] || '');
  const names = self.filter(n => !/no "risk score"/.test(n));
  check('the check names in this file pass them too', names.length > 40 && !names.some(n => BANNED.test(n) || /\brisk|injur/i.test(n)), names.filter(n => BANNED.test(n) || /\brisk|injur/i.test(n)).join(' | '));
  const ui = readFileSync(new URL('../js/combine/ui.js', import.meta.url), 'utf8'), from = ui.indexOf('/* ---------- optional: single-leg landing screen'), to = ui.indexOf('/* ---------- events ---------- */');
  check('the screen\'s part of the Combine page passes them', from > 0 && to > from && !BANNED.test(ui.slice(from, to)) && !/\brisk|injur/i.test(ui.slice(from, to)));
  const doc = readFileSync(new URL('../docs/acl-screening-kair-2026-12-11.md', import.meta.url), 'utf8'), built = doc.slice(doc.indexOf('## 8.'));
  check('the "what was built" section of the proposal passes them', doc.includes('## 8.') && built.length > 400 && !BANNED.test(built.replace(/## Sources[\s\S]*/, '')), (built.match(BANNED) || []).join());
  check('the name on screen says what it is, nothing more', DJ_NAME === 'Landing control · single leg');
}

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
