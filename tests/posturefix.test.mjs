// Daily posture fix from the sign-up posture check (QK, 2026-12-03). Run: node tests/posturefix.test.mjs
import { postureRoutine, needsPhysio, streak } from '../js/posturefix.js';
import { analyse, backOutline, backCurves, backFindings, pelvicTilt, BACK_LIMITS, stanceProblem } from '../js/bodyscan.js';
import { toPx } from '../js/angles.js';
import { kindOfFault, RULE } from '../js/correctives-rules.js';
import { LIB } from '../js/library.js';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${!ok && d ? '  — ' + d : ''}`); };

const rounded = { title: 'Rounded shoulders / upper-back lean', ids: [['bandPullApart', '2×15'], ['proneThoracicExt', '2×10'], ['facePull', '2×12']] };
const head = { title: 'Forward head posture', ids: [['chinTuck', '2×10'], ['thoracicExt', '1×10']] };
const curve = { title: 'Shoulders and hips both look uneven', physio: true, why: 'A camera can\'t tell why. A physio can check it.', ids: [] };
const tilt = { title: 'Hip tilt (left hip lower)', ids: [['sideLyingAbd', '2×12 each side'], ['clamshell', '2×12 each side']] };

const r1 = postureRoutine([rounded]);
check('rounded shoulders: upper-back work, 1–2 sets', r1.length === 3 && r1[0][0] === 'bandPullApart' && r1.every(([, d]) => /^[12]×/.test(d)), JSON.stringify(r1));
const r2 = postureRoutine([tilt, rounded, head, curve]);
check('several findings: each one with exercises gets one, forward head first, max 4', r2.length === 4 && r2[0][0] === 'chinTuck' && ['bandPullApart', 'sideLyingAbd'].every(id => r2.some(x => x[0] === id)), JSON.stringify(r2));
check('uneven shoulders and hips: no exercises at all, only a physio referral', !r2.some(([id]) => ['birdDog', 'deadBug'].includes(id)) && postureRoutine([curve]).length === 0);
check('no repeats', new Set(r2.map(x => x[0])).size === r2.length);
check('balanced posture: no daily routine', postureRoutine([{ title: 'Nothing stood out in these photos', good: true, fix: [] }]).length === 0);
check('uneven shoulders and hips together: suggests a physio check, never a diagnosis', needsPhysio([curve]) && !needsPhysio([rounded]) && !/scoliosis/i.test(JSON.stringify(curve)));
check('every exercise is in the library', r2.every(([id]) => LIB[id]));

// The analyser: a side-view stance with hips ahead of the ankles and shoulders back reads as sway-back.
const P = (x, y, v = 1) => ({ x, y, v }), px = Array.from({ length: 33 }, () => P(200, 300));
Object.assign(px, { 7: P(212, 100), 8: P(212, 100), 11: P(205, 160), 12: P(205, 160), 23: P(240, 330), 24: P(240, 330), 25: P(225, 450), 26: P(225, 450), 27: P(210, 570), 28: P(210, 570), 31: P(240, 580), 32: P(240, 580), 29: P(200, 575), 30: P(200, 575) });
const sway = analyse(px, 'side');
check('side view: hips pushed forward reads as sway-back, with glute and core work', sway.findings.some(f => /sway-back/.test(f.title) && f.ids.some(([id]) => id === 'gluteBridge')), sway.findings.map(f => f.title).join(' | '));

// Back outline (QK, 2026-12-11). A fake side photo facing image-right (back on the left), shoulder y 160, hip y 330.
const W = 400, H = 700, torsoLen = Math.hypot(205 - 240, 160 - 330);
const maskFrom = backX => { const data = new Float32Array(W * H); for (let y = 0; y < H; y++) { const bx = Math.round(backX(y)); for (let x = bx; x < bx + 70 && x < W; x++) data[y * W + x] = 1; } return { data, w: W, h: H }; };
const t = y => Math.min(1, Math.max(0, (y - 160) / 170));
const sideJ = { sh: { x: 205, y: 160 }, hip: { x: 240, y: 330 } };
const curvesOf = backX => backCurves(backOutline(maskFrom(backX), sideJ, 1, W, H), torsoLen, 1);
const straight = y => 190 + 20 * t(y);
const kyph = y => straight(y) - (t(y) < 0.6 ? 18 * Math.sin(Math.PI * t(y) / 0.6) : 0);
const lord = y => straight(y) + (t(y) > 0.45 ? 26 * Math.sin(Math.PI * (t(y) - 0.45) / 0.55) : 0);
const cS = curvesOf(straight), cK = curvesOf(kyph), cL = curvesOf(lord);
check('outline: a straight back reads near zero both ways', cS && cS.upper < 1 && cS.lower < 1, JSON.stringify(cS));
check('outline: a bulge behind the upper back reads as an upper-back curve, not a lower one', cK.upper > BACK_LIMITS.upperPct && cK.lower < 1, JSON.stringify(cK));
check('outline: a hollow in the lower back reads as a lower-back curve, not an upper one', cL.lower > BACK_LIMITS.lowerPct && cL.upper < 1, JSON.stringify(cL));
check('outline: facing the other way gives the same reading (mirrored photo)', (() => { const m = maskFrom(kyph), f = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) f[y * W + x] = m.data[y * W + (W - 1 - x)]; const j = { sh: { x: W - 1 - 205, y: 160 }, hip: { x: W - 1 - 240, y: 330 } }; const c = backCurves(backOutline({ data: f, w: W, h: H }, j, -1, W, H), torsoLen, -1); return Math.abs(c.upper - cK.upper) < 0.5; })());
const titles = c => backFindings(c, false).map(f => f.title).join(' | ');
check('findings: upper-back curve names the kyphosis pattern with upper-back exercises', /kyphosis pattern/.test(titles(cK)) && backFindings(cK, false)[0].ids.some(([id]) => id === 'thoracicExt'));
check('findings: lower-back curve names the lordosis pattern with core and glute work', /lordosis pattern/.test(titles(cL)) && backFindings(cL, false)[0].ids.some(([id]) => id === 'deadBug'));
check('findings: a straight back reads as a flat-back pattern', /flat-back pattern/.test(titles(cS)));
check('findings: with a sway-back, the lower-back and flat-back cards stay quiet (sway-back has its own card)', backFindings(cL, true).length === 0 && backFindings(cS, true).length === 0);
const strong = backFindings({ upper: BACK_LIMITS.referPct + 3, lower: 2 }, false);
check('findings: a strongly curved back gets a physio referral and no exercises', strong.length === 1 && strong[0].physio && strong[0].ids.length === 0 && needsPhysio(strong));
check('findings: never a diagnosis (no "you have", every card says it is read from the outline)', [cK, cL, cS].flatMap(c => backFindings(c, false)).every(f => !/you have/i.test(f.why) && /outline/.test(f.why)));
check('findings: every exercise is in the library', [cK, cL, cS].flatMap(c => backFindings(c, false)).flatMap(f => f.ids).every(([id]) => LIB[id]));
check('no mask: no outline, nothing invented', backOutline(null, sideJ, 1, W, H) === null && backCurves(null, torsoLen, 1) === null && backFindings(null).length === 0);
const sideWithMask = analyse(px, 'side', maskFrom(kyph), W, H);
check('analyser: the side view adds the outline readings and the kyphosis card when a mask is given', sideWithMask.metrics.some(([k]) => /Upper-back curve/.test(k)) && sideWithMask.findings.some(f => /kyphosis/.test(f.title)), sideWithMask.findings.map(f => f.title).join(' | '));
check('analyser: without a mask, the side view is unchanged', !analyse(px, 'side').metrics.some(([k]) => /curve/.test(k)));

// Pelvic tilt from tapped hip points: + = front lower.
const fwd = pelvicTilt({ x: 300, y: 410 }, { x: 200, y: 400 }), back = pelvicTilt({ x: 300, y: 395 }, { x: 200, y: 405 }), lvl = pelvicTilt({ x: 300, y: 400 }, { x: 200, y: 400 });
check('pelvic tilt: front point lower reads as a forward tilt of about 5.7°', fwd.dir === 'forward' && Math.abs(fwd.deg - 5.7) < 0.1, JSON.stringify(fwd));
check('pelvic tilt: works whichever way the person faces', pelvicTilt({ x: 100, y: 410 }, { x: 200, y: 400 }).deg === fwd.deg);
check('pelvic tilt: front point higher reads as backward; equal height as level', back.dir === 'backward' && lvl.dir === 'level');
check('pelvic tilt: a forward tilt is described as common, never as a fault', /Most pain-free adults/.test(fwd.note) && !/problem|fault|bad/i.test(fwd.note));
check('pelvic tilt: two points straight above each other gives no reading', pelvicTilt({ x: 200, y: 300 }, { x: 200, y: 400 }) === null);

// Butt wink: the 3D camera's lower-back rounding cues belong to the backRound weak link.
check('butt wink: squat and hinge rounding cues add the backRound correctives', kindOfFault('sq_round') === 'backRound' && kindOfFault('rdl_round') === 'backRound' && RULE.backRound.add.every(a => LIB[a.id]));

const day = d => new Date(Date.UTC(2026, 11, d, 12)).toISOString().slice(0, 10);
check('streak counts days in a row up to today', streak([day(1), day(2), day(3)], new Date(Date.UTC(2026, 11, 3, 12))) === 3);
check('streak still counts if today is not done yet', streak([day(1), day(2)], new Date(Date.UTC(2026, 11, 3, 12))) === 2);
check('streak breaks after a missed day', streak([day(1)], new Date(Date.UTC(2026, 11, 3, 12))) === 0);
// 30 Dec 2026 (app walk, F2): a person turned by `deg` from facing the camera, shoulders 0.7 of the trunk wide.
{
  const turned = deg => { const W = 1000, H = 1000, c = Math.cos(deg * Math.PI / 180), sn = Math.sin(deg * Math.PI / 180), l = Array.from({ length: 33 }, () => ({ x: .5, y: .2, z: 0, visibility: .95 }));
    for (const [i, half, y] of [[11, .07, .3], [13, .08, .42], [15, .08, .54], [23, .05, .5], [25, .05, .7], [27, .05, .9]]) { l[i] = { x: .5 + half * c, y, z: half * sn, visibility: .95 }; l[i + 1] = { x: .5 - half * c, y, z: -half * sn, visibility: .95 }; }
    return toPx(l, W, H); };
  const asks = d => ['front', 'side'].map(v => /at an angle/.test(stanceProblem(turned(d), v) || ''));
  check('facing the camera, or up to 20 degrees off: never refused', [0, 10, 20].every(d => !asks(d).includes(true)));
  check('fully side-on, or nearly: never refused', [80, 90].every(d => !asks(d).includes(true)));
  check('three-quarter on: asked to turn, whichever photo it was meant to be', [35, 45, 55].every(d => !asks(d).includes(false)));
  const flat = turned(45).map(p => ({ ...p, zp: undefined })); check('no depth in the picture: not refused on a guess', !/angle/.test(stanceProblem(flat, 'front') || ''));
}
console.log(fails ? `${fails} FAILED` : 'posturefix: all pass'); process.exit(fails ? 1 : 0);
