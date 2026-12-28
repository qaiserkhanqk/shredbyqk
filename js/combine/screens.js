// Athlete Combine movement checks: screens from one phone, faults, and the fix for each.
//
// Evidence: docs/biomech-research/{cricket,football-hockey,mma-squash}.md. Rules followed here:
//  - Only markers one phone measures well: SAGITTAL angles side-on (knee, hip, trunk flexion, leg
//    angles, stride) and a few FRONTAL ones front-on on landings. Nothing rotational (shoulder
//    counter-rotation, hip–shoulder separation, action type, elbow legality): a phone can't, so the
//    lab says so and sends those to a coach or a 3D lab.
//  - Every threshold says where it comes from: basis 'study' (published cut-off or group values) or
//    'coaching' (a coaching rule of thumb, because no validated cut-off exists).
//  - Faults describe movement, never injury or diagnosis. Fixes are training, never treatment.
import { angle } from '../angles.js';
import { fppa } from '../kneetest.js';
import { measuredFps } from '../measure.js';
import { SPRINT_LEAN_DEG, SPRINT_FOOT_AHEAD } from '../sprint.js';

// Drop-landing lines, signed off by QK on 11 Dec 2026 after the AddBiomechanics check
// (docs/norms-addbiomechanics-2026-12-11.md): knees narrower than 75% of ankle width (front), under 15° of knee bend at
// touch-down (side).
export const LAND_KNEE_ANKLE_RATIO = 0.75, LAND_TOUCHDOWN_KNEE_DEG = 15;

const median = a => { const s = a.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const r0 = v => Math.round(v);
const hipX = px => (px[23].x + px[24].x) / 2, hipY = px => (px[23].y + px[24].y) / 2;
export const SIDE = { L: { s: 11, h: 23, k: 25, a: 27, heel: 29, toe: 31 }, R: { s: 12, h: 24, k: 26, a: 28, heel: 30, toe: 32 } };
export const kneeA = (px, j) => angle(px[j.h], px[j.k], px[j.a]); // 180 = straight
export const fromVert = (top, bot) => Math.atan2(top.x - bot.x, bot.y - top.y) * 180 / Math.PI; // signed, + = top ahead in +x
const legLenPx = (px, j) => Math.hypot(px[j.h].x - px[j.a].x, px[j.h].y - px[j.a].y);

/* ------------------------------------------------------------------ faults → fixes */
// muscles: what to strengthen; ex: [libraryId, dose]; cue: one thing to think about.
export const FAULTS = {
  // Fast bowling (side-on)
  frontKneeCollapse: { capacity: 'legBrake', title: 'Front knee collapses after landing', basis: 'study', severity: 'watch',
    why: 'Your front knee bends a lot between front-foot landing and release (a "flexor" pattern). Bowlers whose front knee stays firm or straightens bowl faster in studies (Portus 2004; Worthington 2013). Some knee bend is fine: a fully locked knee has its own trade-offs (Crewe 2013), so this is about not collapsing, not locking.',
    muscles: ['Quads (eccentric, braking)', 'Glutes', 'Calves'], ex: [['stepDown', '3×8 front leg, 3 s down'], ['bulgarian', '3×6 heavy, front leg'], ['dropStick', '5 bowling-stride stops']],
    cue: 'Land on a firm front leg and "post" over it.' },
  shortPlant: { capacity: 'legBrake', title: 'Front foot lands close under your body', basis: 'coaching', severity: 'watch',
    why: 'Your front leg is fairly upright when it lands. A bigger plant angle (front foot further ahead) went with more braking, and more braking went with faster balls (Worthington 2013). A small plant with a flat-foot landing went with higher, faster-rising landing forces.',
    muscles: ['Quads and glutes (braking)', 'Hip flexors (reach)'], ex: [['lunge', '3×8 long stride'], ['dropStick', '4 stride-and-stick'], ['bulgarian', '3×8']],
    cue: 'Reach the front foot out and land heel-first on a long, firm leg.' },
  longStride: { capacity: 'trunkLateral', title: 'Delivery stride is very long', basis: 'study', severity: 'watch',
    why: 'Your stride is over about 85% of your height. Above that, one study found no extra pace and less control of line and length (Spratford 2016). Target 75–85%.',
    muscles: ['Hip and trunk control'], ex: [['lunge', '3×8 controlled'], ['sidePlank', '3×30 s each']], cue: 'A slightly shorter, more balanced last stride.' },
  shortStride: { capacity: 'legPower', title: 'Delivery stride is short', basis: 'coaching', severity: 'watch',
    why: 'Your stride is under about 70% of your height, below the 75–85% range coaches aim for (Spratford 2016). A short stride often comes from a slow approach or a weak bound.',
    muscles: ['Hip flexors and glutes (power)'], ex: [['skaterBounds', '3×4'], ['yLateralBound', '3×5 each'], ['yFastSkipping', '3×20 m']], cue: 'Drive the bound forward, not up.' },
  rearLegCollapse: { capacity: 'singleLeg', title: 'Back leg buckles at back-foot landing', basis: 'coaching', severity: 'watch',
    why: 'Your back knee bends a lot as the back foot lands. In one study of fast bowlers, a higher, harder bound went with a more bent back leg at back-foot landing (Bull et al. 2026). Not a pass/fail line: a pattern to clean up.',
    muscles: ['Quads and glutes (single-leg landing)'], ex: [['yLateralBound', '3×5 stick each'], ['stepDown', '3×8 each'], ['yFrontBoxJump', '3×3 soft landing']], cue: 'A low, quick bound; land the back foot under your hips.' },
  sideBend: { capacity: 'trunkLateral', title: 'Big trunk side-bend at release', basis: 'coaching', severity: 'watch',
    why: 'Your trunk bends sideways a lot at release (filmed from behind). Side-bend at release helps pace. Large amounts are something bowling coaches watch closely in young fast bowlers (Bayne et al. 2016). The aim is control, not removing it.',
    muscles: ['Obliques and trunk (both sides)', 'Hips'], ex: [['sidePlank', '3×40 s each'], ['pallof', '3×10 each'], ['mbShotPut', '3×5 each, controlled']], cue: 'Stay taller through release; let the hips turn rather than the spine bend.' },
  // Sprint, max velocity (side-on). S-MAS-style items, scored automatically: a screen, not the validated eye score.
  overstride: { capacity: 'hamstringHip', title: 'Foot lands well ahead of your hips', basis: 'coaching', severity: 'fix',
    why: 'At touch-down your foot is far in front of your body. In acceleration studies, a foot landing closer under the body went with a more horizontal push (King 2023). "Foot ahead of the body at touch-down" is also an item in the Sprint Mechanics Assessment Score (S-MAS), a coach-scored sprint checklist (Bramah 2026).',
    muscles: ['Hamstrings and glutes (hip extension)', 'Hip flexors'], ex: [['yFastSkipping', '3×20 m'], ['nordic', '3×5'], ['runSprints', '4×20 m, "step down under you"']], cue: 'Step down under your hips, pull the ground back.' },
  poorFrontSide: { capacity: 'hipFlexSpeed', title: 'Swing knee is low at touch-down', basis: 'coaching', severity: 'fix',
    why: 'When your foot lands, the other thigh hasn\'t come through in front. Thigh separation at touch-down is one item in the Sprint Mechanics Assessment Score (S-MAS), a coach-scored sprint checklist (Bramah 2026).',
    muscles: ['Hip flexors', 'Hamstrings (fast switching)'], ex: [['yFastSkipping', '3×20 m'], ['pogoJumps', '3×15'], ['runSprints', '3×20 m, "knees up"']], cue: 'Knees up and switch fast: the free knee should be in front when the foot lands.' },
  sprintCollapse: { capacity: 'legSpring', title: 'Hips drop at mid-stance', basis: 'coaching', severity: 'watch',
    why: 'Your hips sink a lot while the foot is on the ground. "Vertical collapse at mid-stance" is an S-MAS item (Bramah 2026). Coaches often read this as legs that aren\'t stiff enough to bounce.',
    muscles: ['Calves and Achilles (stiffness)', 'Glutes'], ex: [['pogoJumps', '4×15'], ['singleCalf', '3×12 each'], ['yFrontBoxJump', '3×4']], cue: 'Run tall, "hot ground", bounce off it.' },
  sprintLean: { capacity: 'trunkLateral', title: 'Trunk leans forward at top speed', basis: 'coaching', severity: 'watch',
    why: 'At top speed your trunk leans forward a lot. Forward lean belongs to the first steps of acceleration; at top speed coaches aim for tall posture so the legs can cycle in front.',
    muscles: ['Trunk', 'Hip flexors'], ex: [['deadBug', '3×8 each'], ['yFastSkipping', '3×20 m tall']], cue: 'Tall and proud at top speed.' },
  // Landing (drop jump)
  kneeValgus: { capacity: 'hipLateral', title: 'Knees cave inward on landing', basis: 'coaching', severity: 'fix',
    why: 'Your knees move inward when you land (front view). In lab studies, more knee-inward angle went with higher knee load (Sigward 2015). These angles are not yet checked against lab equipment, so compare with your own earlier videos filmed the same way.',
    muscles: ['Glute med and hip external rotators', 'Quads'], ex: [['bandedWalk', '3×12 each way'], ['yLateralBound', '3×5 stick'], ['stepDown', '3×8 knee over 2nd toe']], cue: 'Land with knees over your toes, "push the floor apart".' },
  landTrunkLean: { capacity: 'trunkLateral', title: 'Trunk tips sideways on landing', basis: 'coaching', severity: 'watch',
    why: 'Your trunk leans to one side as you land. That is one of the Landing Error Scoring System items (Padua 2009).',
    muscles: ['Trunk', 'Hip abductors'], ex: [['sidePlank', '3×30 s each'], ['singleLegBalance', '3×30 s each']], cue: 'Chest over the knees, shoulders level.' },
  stiffLanding: { capacity: 'legBrake', title: 'Stiff landing', basis: 'coaching', severity: 'fix',
    why: 'Your knees are fairly straight at touch-down (under 30° bend) or bend less than 45° after it. Both are Landing Error Scoring System errors (Padua 2009). Stiff landings go with higher landing forces.',
    muscles: ['Quads (eccentric)', 'Glutes'], ex: [['yFrontBoxJump', '3×4, step down'], ['jumpSquat', '3×5 soft landing'], ['gobletSquat', '3×8, 3 s down']], cue: 'Land quietly, bend knees and hips like a spring.' },
  // Squash / lunge
  shallowLunge: { capacity: 'legBrake', title: 'Lunge is shallow', basis: 'coaching', severity: 'watch',
    why: 'Your front knee bends less than about 90° at the bottom of the lunge. A deeper, controlled lunge reaches further. Squash data are thin; badminton studies show skilled players land heel-first with lower peak forces (Lam 2018).',
    muscles: ['Quads and glutes', 'Hip mobility'], ex: [['lunge', '3×8 deep'], ['bulgarian', '3×8'], ['lateralLunge', '3×8 each']], cue: 'Sit into the lunge, heel first.' },
  lungeFatigue: { capacity: 'legEndurance', title: 'Lunges get shallower as you tire', basis: 'coaching', severity: 'fix',
    why: 'Your last lunges bend about 10° or more less than your first. Under fatigue, studies found less knee bend and stiffer legs, with higher modelled knee load (Xie 2025; Chen 2026, badminton and recreational athletes).',
    muscles: ['Quad and glute endurance', 'Hip abductors'], ex: [['ghosting', '6 × 40 s'], ['bulgarian', '3×12'], ['wallSit', '3×45 s']], cue: 'Keep the same depth on the last lunge as the first.' },
  lungeTrunk: { capacity: 'hamstringHip', title: 'Trunk folds forward in the lunge', basis: 'coaching', severity: 'watch',
    why: 'Your trunk leans far forward (over about 45°) at the bottom of the lunge. Coaches aim for a more upright trunk so you can push back to the T.',
    muscles: ['Glutes and hamstrings', 'Trunk'], ex: [['rdl', '3×8'], ['gobletSquat', '3×8 upright'], ['pallof', '3×10 each']], cue: 'Chest up, push back to the T with the front heel.' },
  // Striking
  leadLegLeak: { capacity: 'legBrake', title: 'Lead knee gives way in the punch', basis: 'coaching', severity: 'watch',
    why: 'Your lead knee bends further as the punch lands, so force leaks away. In one lab study of the jab, elite boxers produced about 50% more lead-leg force than juniors (Liu 2022). Coaches see a firm lead leg as the sign that force is reaching the punch.',
    muscles: ['Quads and glutes (lead leg)', 'Calves'], ex: [['pogoJumps', '3×20'], ['yLateralBound', '3×5 stick'], ['mbShotPut', '4×5 each']], cue: 'Plant and brace the lead leg as the punch lands.' },
  // Fast bowling: forward weight transfer (side-on). Added 15 Dec 2026.
  weightBack: { capacity: 'accelPower', title: 'Weight stays back at release', basis: 'coaching', severity: 'watch',
    why: 'At release your hips are still well behind your front foot, so less of your run-up momentum carries on into the ball. Faster bowlers had a faster run-up and faster forward pelvis movement from back-foot landing to release (Kiely et al. 2021), and the front leg mostly brakes and controls rather than pushes (Ferdinands et al. 2026). The line used here is our judgement: no published value exists.',
    muscles: ['Glutes and quads (braking over the front leg)', 'Sprint speed and leg drive'], ex: [['runSprints', '4×20 m acceleration'], ['trapBarJump', '3×5'], ['dropStick', '5 bowling-stride stops, hips over the front foot']],
    cue: 'Run through the crease: let your hips travel over the front foot.' },
  // Football kick (front-on): the standing leg and trunk. Added 15 Dec 2026.
  kickSupportKneeIn: { capacity: 'hipLateral', title: 'Standing knee caves in as you strike', basis: 'coaching', severity: 'watch',
    why: 'As your kicking foot meets the ball, your standing knee moves inward. The standing leg holds the whole body still while the other leg swings. In one study, ball speed from an angled approach went with the standing leg\'s hip extension and hip abduction strength (Masuda et al. 2005). The 10° line is a coaching guide.',
    muscles: ['Glute med and hip abductors (standing leg)', 'Adductors'], ex: [['bandedWalk', '3×12 each way'], ['copenhagen', '3×20 s each'], ['singleLegRdl', '3×8 each']],
    cue: 'Plant the standing foot and keep that knee over your toes.' },
  kickTrunkLean: { capacity: 'trunkLateral', title: 'Trunk falls a long way sideways as you strike', basis: 'coaching', severity: 'watch',
    why: 'Your trunk tips far to one side at ball contact. Some lean away from the ball is normal, so only a large lean is flagged (over 30°, a coaching guide). If your trunk tests strong, this is technique for your coach; if not, it is a strength job.',
    muscles: ['Obliques and trunk (both sides)', 'Hip abductors (standing leg)'], ex: [['sidePlank', '3×40 s each'], ['pallof', '3×10 each'], ['singleLegBalance', '3×30 s each']],
    cue: 'Stay tall over the standing leg.' },
  // MMA kick (front-on): control on one leg and getting back to stance. Added 15 Dec 2026.
  kickSway: { capacity: 'singleLeg', title: 'Hips wobble while you stand on one leg', basis: 'coaching', severity: 'watch',
    why: 'While your kick is out, your hips move a lot from side to side over the standing foot. Balance in the kicking position is trainable: a week of one-leg kick-stance practice reduced sway in young karate athletes (Vando et al. 2021). The line used here is our judgement.',
    muscles: ['Standing-leg glutes and foot', 'Trunk'], ex: [['singleLegBalance', '3×30 s in kick stance'], ['singleLegRdl', '3×8 each'], ['bandedWalk', '3×12 each way']],
    cue: 'Root the standing foot; the kick moves, the hips don\'t.' },
  kickRecovery: { capacity: 'singleLeg', title: 'Slow to get back to stance after the kick', basis: 'coaching', severity: 'watch',
    why: 'After the kick it takes you a long time to land and settle back in stance. Being off balance after a kick leaves you open. The 1-second line is a coaching guide.',
    muscles: ['Standing-leg control', 'Hip flexors and trunk (bringing the leg back)'], ex: [['singleLegBalance', '3×30 s each'], ['deadBug', '3×8 each'], ['yLateralBound', '3×5 stick each']],
    cue: 'Kick and snap the leg back to stance in one move.' },
  // Padel, squash, tennis (front-on): split-step and sideways push. Added 15 Dec 2026.
  slowPushOff: { capacity: 'legSpring', title: 'Slow first push after the split-step', basis: 'coaching', severity: 'watch',
    why: 'From landing your split-step to your first sideways push takes longer than about 0.4 s. In world-class badminton the gap from split-step to first step was about 0.25 s (Shishido & Nishijima 2025), though that included reacting to a real shot. If your hop test is strong, this is footwork for your coach.',
    muscles: ['Calves and Achilles (spring)', 'Glutes (sideways drive)'], ex: [['pogoJumps', '3×15'], ['skaterBounds', '3×4 each'], ['yLateralBound', '3×5 each']],
    cue: 'Land the split-step on the balls of your feet and push straight away.' },
  pushKneeIn: { capacity: 'hipLateral', title: 'Pushing knee caves in on the side step', basis: 'coaching', severity: 'watch',
    why: 'As you push sideways, the knee of your pushing leg moves inward. The hip muscles that hold the knee in line also drive you sideways. The 10° line is a coaching guide.',
    muscles: ['Glute med and hip abductors', 'Adductors'], ex: [['bandedWalk', '3×12 each way'], ['lateralLunge', '3×8 each'], ['copenhagen', '3×20 s each']],
    cue: 'Push through the whole foot, knee over the toes.' },
  narrowSplit: { capacity: 'hipMobility', title: 'Narrow split-step stance', basis: 'coaching', severity: 'watch',
    why: 'Your feet land closer than about a third of your height apart. World-class badminton players landed about half their height apart (Shishido & Nishijima 2025). A narrow base can be habit or stiff hips; your coach can tell which.',
    muscles: ['Hip mobility (adductors)', 'Glutes'], ex: [['lateralLunge', '3×8 each'], ['gobletSquat', '3×8 wide stance']],
    cue: 'Land wide and low, ready to go either way.' },
  recoveryLean: { capacity: 'trunkLateral', title: 'Trunk tips sideways on the side step', basis: 'coaching', severity: 'watch',
    why: 'Your trunk leans far to one side as you push off or come back (over 20°, a coaching guide). A trunk that stays over your feet lets you change direction sooner.',
    muscles: ['Obliques and trunk', 'Hip abductors'], ex: [['sidePlank', '3×40 s each'], ['pallof', '3×10 each']],
    cue: 'Keep your chest over your feet as you move.' },
};

/* ------------------------------------------------------------------ screens */
const FAST = ['fastSide', 'fastFront', 'fastMixed', 'allrounder'];
// Front-on landing and bowling side-bend from behind are main's own tests (sportsbio.js, "Test how you move").
export const SCREENS = {
  bowlSide: { name: 'Fast bowling stride · side-on', sports: { cricket: FAST }, view: 'side', minFps: 100,
    how: ['Tripod side-on to the popping crease, 8–10 m away, slow-motion (120–240 fps).', 'Film from your front-leg side (the left side for a right-arm bowler), so your front leg is nearest the camera.', 'Film the last 3 strides to the end of the follow-through, at full pace.', 'Wear fitted clothes so knees and hips are visible.'] },
  sprint: { name: 'Top-speed sprint', sports: { football: '*', hockey: '*', cricket: ['batPower', 'batClassic', ...FAST] }, view: 'side', minFps: 120,
    how: ['Tripod side-on at hip height, about 7 m from the lane, 240 fps slow-motion (this is how S-MAS is filmed).', 'Build up over 30 m and sprint flat out through the frame.', 'Shorts, so the knees are visible.'] },
  landSide: { name: 'Drop-jump landing · side', sports: { football: '*', hockey: '*', squash: '*', padel: '*', tennis: '*', mma: '*', boxing: '*', wrestling: '*', bjj: '*', taekwondo: '*', muayThai: '*', cricket: [...FAST, 'keeper'] }, view: 'side', minFps: 60,
    how: ['Box about 30 cm high. Phone side-on at hip height, 3 m away.', 'Step off, land on both feet and jump straight up as high as you can.', 'Do 3. Shorts, so the knees are visible.'] },
  lunge: { name: 'Court lunge', sports: { squash: '*', padel: '*', tennis: '*' }, view: 'side', minFps: 60,
    how: ['Phone side-on, 3–4 m away, at hip height.', 'Lunge to a front corner and push back, 10 times, at match pace.', 'The lunge leg nearest the camera.'] },
  punch: { name: 'Straight punch · lead leg', sports: { mma: ['striker', 'allround'], boxing: '*', muayThai: '*' }, view: 'side', minFps: 120,
    how: ['Phone side-on at hip height, 3 m away, slow-motion.', 'Throw 5 full-power crosses at a bag or pads.', 'Whole body in view, lead leg nearest the camera.'] },
  // Added 15 Dec 2026: windows into the body, not technique coaching. Each reads the standing leg and the trunk.
  kick: { name: 'Kick · standing leg', sports: { football: '*' }, view: 'front', minFps: 120,
    how: ['Phone upright at hip height, 4–5 m in front of you, facing you, behind the ball\'s line so the ball comes towards it.', 'Strike 5 firm passes or shots with your usual foot.', 'Whole body in view. The app films in slow-motion by itself in the iPhone app.'] },
  mmaKick: { name: 'Round kick · balance', sports: { mma: ['striker', 'allround'] }, view: 'front', minFps: 60,
    how: ['Phone upright at hip height, 3–4 m away, facing you (where your opponent would be).', 'Throw 5 full round kicks to body height, at a bag, pads or the air, and return to stance each time.', 'Whole body in view.'] },
  splitStep: { name: 'Split-step and side push', sports: { padel: '*', squash: '*', tennis: '*' }, view: 'front', minFps: 60,
    how: ['Phone upright at hip height, 4 m in front of you, facing you. A cone 2 m to each side.', 'Split-step, push to touch one cone, come back. Then the other side. 6 in all, at match pace.', 'Whole body in view.'] },
};
export const screensFor = (sport, role) => Object.entries(SCREENS).filter(([, s]) => { const r = s.sports[sport]; return r === '*' || (Array.isArray(r) && r.includes(role)); }).map(([id]) => id);

const finding = (id, value, unit, extra = {}) => ({ id, ...FAULTS[id], value, unit, ...extra });
const metric = (label, value, unit, target, basis) => ({ label, value, unit, target, basis });

/* ---- fast bowling, side-on */
const FEMALE_BOWL = 'These bowling ranges come from studies of male bowlers. Female bowlers move differently (more front-on, more pelvis and trunk rotation), so treat any flag as a question for your coach, not a verdict.';
export function bowlSide(frames, { heightCm, sex, arm = null } = {}) {
  if (frames.length < 20) return fail('Recording is too short. Film the last 3 strides to the follow-through.');
  const fps = measuredFps(frames.map(f => f.t));
  const dir = Math.sign(hipX(frames[frames.length - 1].px) - hipX(frames[0].px)) || 1;
  // Release = the bowling wrist at its highest. If the bowling arm is known, only that wrist counts: the other
  // arm can swing up too.
  const wrists = arm === 'R' ? [16] : arm === 'L' ? [15] : [15, 16];
  let rel = -1, best = Infinity;
  frames.forEach((f, i) => { for (const w of wrists) if (f.px[w].y < best && f.px[w].y < f.px[0].y) { best = f.px[w].y; rel = i; } });
  if (rel < 0) return fail('Couldn\'t see the bowling arm above the head. Keep the whole body in view.');
  const F = dir * (frames[rel].px[27].x - frames[rel].px[28].x) > 0 ? SIDE.L : SIDE.R, B = F === SIDE.L ? SIDE.R : SIDE.L;
  const landIdx = (j, before) => { // a foot lands: horizontal speed drops near zero after moving
    const sp = frames.map((f, i) => i ? Math.abs(f.px[j.a].x - frames[i - 1].px[j.a].x) / Math.max(1, f.t - frames[i - 1].t) : 0);
    const top = Math.max(...sp.slice(0, before + 1)) || 1;
    for (let i = before; i > 1; i--) if (sp[i] < top * 0.15 && sp[i - 1] >= top * 0.15) return i;
    return -1;
  };
  const ffc = landIdx(F, rel);
  if (ffc < 0 || rel - ffc > fps * 0.4) return fail('Couldn\'t find front-foot contact. Film side-on in slow-motion with the front foot in view.');
  // The front-leg angles need that leg clearly seen at landing and at release (it should be the near leg).
  const seen = i => [F.h, F.k, F.a].every(j => (frames[i].px[j].v ?? 1) >= 0.6);
  if (!seen(ffc) || !seen(rel)) return fail('Couldn\'t see your front leg clearly at landing and release. Film from your front-leg side, so that leg is nearest the camera.');
  const bfc = landIdx(B, ffc - 1);
  const knee = frames.slice(ffc, rel + 1).map(f => kneeA(f.px, F));
  const kFfc = knee[0], kRel = knee[knee.length - 1], kMin = Math.min(...knee);
  const flex = kFfc - kMin, ext = kRel - kMin;
  // Portus et al. 2004 categories, 10° cut-offs, using the minimum between FFC and release.
  const pattern = flex >= 10 && ext >= 10 ? 'flexor-extender' : flex >= 10 ? 'flexor' : ext >= 10 ? 'extender' : 'brace';
  const plant = Math.abs(fromVert(frames[ffc].px[F.h], frames[ffc].px[F.a]));
  const metrics = [
    metric('Front knee at landing', r0(kFfc), '°', '180° = straight', 'study'),
    metric('Front knee at release', r0(kRel), '°', 'firm or straightening goes with pace', 'study'),
    metric('Front-knee pattern', pattern, '', 'Portus 2004 categories', 'study'),
    metric('Front-leg plant angle', r0(plant), '°', 'bigger went with more braking and pace', 'study'),
  ];
  // Forward weight transfer (QK, 15 Dec 2026: "is the weight transferred to the front?"). Side-on, the hips' forward
  // travel and where they are against the planted front foot at release are ratios of leg length, so no calibration is
  // needed. Front-leg angle at release: hip behind the front ankle, degrees from vertical (0 = hips right over the foot).
  const legPx = median(frames.slice(ffc, rel + 1).map(f => legLenPx(f.px, F))), ankF = frames[ffc].px[F.a], hipR = frames[rel].px;
  const legAtRel = Math.atan2(dir * (ankF.x - hipX(hipR)), ankF.y - hipY(hipR)) * 180 / Math.PI;
  const travelFfc = dir * (hipX(hipR) - hipX(frames[ffc].px)) / legPx;
  metrics.push(metric('Front leg at release (hips behind the front foot)', r0(legAtRel), '°', '0° = hips over the front foot; no published target', 'coaching'));
  metrics.push(metric('Hip travel, front-foot landing → release', r0(travelFfc * 100), '% of leg length', 'more forward travel = more weight carried over the front foot', 'coaching'));
  if (bfc > 0) metrics.push(metric('Hip travel, back-foot landing → release', r0(dir * (hipX(hipR) - hipX(frames[bfc].px)) / legPx * 100), '% of leg length', 'faster forward pelvis movement went with faster balls (Kiely 2021)', 'study'));
  const faults = [];
  let farLegNote = false;
  if (Number.isFinite(legAtRel) && legAtRel > 25) faults.push(finding('weightBack', r0(legAtRel), '° behind the front foot', { threshold: 'hips more than 25° behind the front foot at release (our judgement; no published value)' }));
  if (pattern === 'flexor') faults.push(finding('frontKneeCollapse', r0(flex), '° bend after landing'));
  if (plant < 20) faults.push(finding('shortPlant', r0(plant), '° plant angle', { threshold: 'under 20° (coaching guide; no published target)' }));
  if (bfc > 0) {
    const kB = Math.min(...frames.slice(bfc, Math.min(ffc, bfc + Math.round(fps * 0.15)) + 1).map(f => kneeA(f.px, B)));
    metrics.push(metric('Back knee after back-foot landing', r0(kB), '°', 'no published target', 'coaching'));
    farLegNote = true;
    if (kB < 130) faults.push(finding('rearLegCollapse', r0(kB), '° back knee', { threshold: 'under 130° (coaching guide)' }));
    // Stride: heel to heel, as % of height. Height in px from leg length (hip→ankle ≈ 0.49 × stature,
    // Drillis & Contini), so no calibration is needed. Estimate: ±5–10%.
    const strideX = Math.abs(frames[ffc].px[F.heel].x - frames[bfc].px[B.heel].x);
    const statPx = median(frames.slice(bfc, ffc + 1).map(f => legLenPx(f.px, B))) / 0.491;
    const pct = r0(strideX / statPx * 100);
    if (Number.isFinite(pct)) {
      metrics.push(metric('Delivery stride', pct, '% of height', '75–85% (Spratford 2016)', 'study'));
      if (pct > 85) faults.push(finding('longStride', pct, '% of height'));
      else if (pct < 70) faults.push(finding('shortStride', pct, '% of height'));
    }
  }
  const notes = ['A straighter front knee goes with pace, but also with more lower-back load (Crewe 2013), and uninjured bowlers kept a little more bend. The lab flags a collapse, not a bend.',
    'Not measurable with one phone: shoulder counter-rotation, hip–shoulder separation, action type (side-on, front-on, mixed) and elbow legality. Have a bowling coach review your action. Elbow legality can only be tested at an ICC-accredited lab.',
    'Weight transfer is read from the hips against the planted front foot, filmed side-on. Falling away to the side at release needs the phone behind the bowler; hip–shoulder separation and rotation need two phones (3D). None of these angles is yet checked against lab equipment.'];
  if (farLegNote) notes.push('The back knee and the stride use your back leg, which is furthest from the camera and partly hidden, so treat those two as rough.');
  if (fps < 100) notes.unshift(`Filmed at ${Math.round(fps)} fps. Fast bowling needs 120 fps or more to catch front-foot contact.`);
  if (sex === 'f') notes.unshift(FEMALE_BOWL);
  return { ok: true, fps: Math.round(fps), metrics, faults, notes };
}

/* ---- fast bowling, from behind: trunk side-bend at release */
export function bowlBehind(frames, { sex } = {}) {
  if (frames.length < 15) return fail('Recording is too short.');
  const fps = measuredFps(frames.map(f => f.t));
  let rel = -1, best = Infinity;
  frames.forEach((f, i) => { for (const w of [15, 16]) if (f.px[w].y < best) { best = f.px[w].y; rel = i; } });
  // Trunk line (mid-hip → mid-shoulder) from vertical, median of ±2 frames around release.
  const tl = frames.slice(Math.max(0, rel - 2), rel + 3).map(f => Math.abs(fromVert({ x: (f.px[11].x + f.px[12].x) / 2, y: (f.px[11].y + f.px[12].y) / 2 }, { x: hipX(f.px), y: hipY(f.px) })));
  const bend = r0(median(tl));
  const faults = bend >= 50 ? [finding('sideBend', bend, '° side-bend', { threshold: '50°+ (coaching guide from one study; camera error on this angle is large)' })] : [];
  return { ok: true, fps: Math.round(fps), metrics: [metric('Trunk side-bend at release', bend, '°', 'uninjured young bowlers ≈ 40° ± 8°', 'study')], faults,
    notes: [...(sex === 'f' ? [FEMALE_BOWL] : []), 'A camera angle on side-bend has wide error (even wearable sensors are ±22° in bowling). Treat a flag as a reason to have a bowling coach review your action, and compare against your own earlier videos filmed the same way.'] };
}

/* ---- top-speed sprint, side-on */
export function sprint(frames) {
  if (frames.length < 30) return fail('Recording is too short. Run all the way through the frame.');
  const fps = measuredFps(frames.map(f => f.t));
  const dir = Math.sign(hipX(frames[frames.length - 1].px) - hipX(frames[0].px)) || 1;
  const ground = j => median(frames.map(f => f.px[j.a].y).sort((a, b) => b - a).slice(0, Math.max(3, frames.length / 6)));
  const tds = [];
  for (const [k, j] of Object.entries(SIDE)) {
    const g = ground(j), o = SIDE[k === 'L' ? 'R' : 'L'];
    const leg = median(frames.map(f => legLenPx(f.px, j)));
    const near = g - leg * 0.04;
    for (let i = 1; i < frames.length; i++) if (frames[i - 1].px[j.a].y < near && frames[i].px[j.a].y >= near) {
      const px = frames[i].px;
      // Touch-down distance: ankle ahead of the hips, in leg lengths.
      const td = dir * (px[j.a].x - hipX(px)) / leg;
      // Thigh separation: free thigh vs stance thigh, angle from vertical (+ = forward).
      const thigh = jj => Math.atan2(dir * (px[jj.k].x - px[jj.h].x), px[jj.k].y - px[jj.h].y) * 180 / Math.PI; // + = knee in front of hip
      const free = thigh(o), stance = thigh(j);
      // Collapse: hip drop from touch-down to its lowest in the next ~120 ms, in leg lengths.
      const win = frames.slice(i, i + Math.max(3, Math.round(fps * 0.12)));
      const drop = (Math.max(...win.map(f => hipY(f.px))) - hipY(px)) / leg;
      const lean = Math.abs(fromVert({ x: (px[11].x + px[12].x) / 2, y: (px[11].y + px[12].y) / 2 }, { x: hipX(px), y: hipY(px) }));
      tds.push({ td, sep: free - stance, drop, lean });
    }
  }
  if (tds.length < 2) return fail('Fewer than 2 foot landings seen. Film side-on with the whole body crossing the frame.');
  const m = k => median(tds.map(x => x[k]));
  const td = m('td'), sep = m('sep'), drop = m('drop'), lean = m('lean');
  const metrics = [
    metric('Foot ahead of hips at touch-down', +(td * 100).toFixed(0), '% of leg length', 'closer to under the body is better', 'study'),
    metric('Free thigh vs stance thigh', r0(sep), '°', 'free knee level with or in front of the stance knee', 'study'),
    metric('Hip drop in stance', +(drop * 100).toFixed(1), '% of leg length', 'small', 'study'),
    metric('Trunk lean', r0(lean), '°', 'tall at top speed', 'coaching'),
  ];
  const faults = [];
  // Foot-ahead 0.35 and trunk lean 20°: the same lines as js/sprint.js (AddBiomechanics lab running already passes 0.30
  // at 5 m/s and 15° lean flagged half the runners). Signed off by QK, 11 Dec 2026; docs/norms-addbiomechanics-2026-12-11.md.
  if (td > SPRINT_FOOT_AHEAD) faults.push(finding('overstride', r0(td * 100), '% of leg length', { threshold: `over ${SPRINT_FOOT_AHEAD * 100}% (coaching guide; no agreed cut-off)` }));
  if (sep < -20) faults.push(finding('poorFrontSide', r0(sep), '° (free thigh behind)', { threshold: 'free thigh more than 20° behind the stance thigh (coaching guide)' }));
  if (drop > 0.08) faults.push(finding('sprintCollapse', +(drop * 100).toFixed(1), '% of leg length', { threshold: 'over 8% (coaching guide)' }));
  if (lean > SPRINT_LEAN_DEG) faults.push(finding('sprintLean', r0(lean), '°', { threshold: `over ${SPRINT_LEAN_DEG}° at top speed (coaching guide)` }));
  const notes = ['These items are taken from the Sprint Mechanics Assessment Score (S-MAS), which coaches score by eye from 240 fps video. Automatic scoring of S-MAS is new and not yet checked against expert scoring, so use it as a screen and have QK review the video.'];
  if (fps < 120) notes.unshift(`Filmed at ${Math.round(fps)} fps. Sprint touch-downs need 240 fps slow-motion.`);
  return { ok: true, fps: Math.round(fps), steps: tds.length, metrics, faults, notes };
}

/* ---- drop landing: initial contact = feet arrive at the floor after the drop */
const bothFeetY = px => Math.max(px[27].y, px[28].y, px[29].y, px[30].y, px[31].y, px[32].y);
/** Every frame where the feet (footY: lowest foot point, px) arrive at the floor after being well above it (on the box or
 *  in the air). minGapMs: a later arrival sooner than this after the last one (the rebound jump) is not counted.
 *  floorY: the floor's height in the picture, when the caller knows it (default: where the feet are at the end). */
export function landingContacts(frames, footY = bothFeetY, minGapMs = 0, floorY = null) {
  const n = frames.length, end = frames.slice(Math.round(n * 0.8));
  const floor = floorY ?? median(end.map(f => footY(f.px)));
  const leg = median(frames.map(f => legLenPx(f.px, SIDE.L)));
  const out = [];
  let up = false;
  for (let i = 0; i < n; i++) {
    const y = footY(frames[i].px);
    if (y < floor - leg * 0.15) up = true;
    else if (up && y >= floor - leg * 0.03) { up = false; if (!out.length || frames[i].t - frames[out[out.length - 1]].t >= minGapMs) out.push(i); }
  }
  return out;
}
// First frame the feet are on the floor, after having been well above it (on the box / in the air).
const landingContact = frames => landingContacts(frames)[0] ?? -1;
export function landFront(frames) {
  const fps = measuredFps(frames.map(f => f.t)), ic = landingContact(frames);
  if (ic < 0) return fail('Couldn\'t see the landing. Step off the box with your feet in view.');
  const win = frames.slice(ic, ic + Math.max(4, Math.round(fps * 0.25)));
  const fp = Math.max(...win.map(f => Math.max(fppa(f.px, 'L'), fppa(f.px, 'R'))));
  // Knee-to-ankle separation ratio (Mizner 2012): tracks 3D knee load better than FPPA.
  const ratio = Math.min(...win.map(f => Math.abs(f.px[25].x - f.px[26].x) / Math.max(1, Math.abs(f.px[27].x - f.px[28].x))));
  const lat = Math.max(...win.map(f => Math.abs(fromVert({ x: (f.px[11].x + f.px[12].x) / 2, y: (f.px[11].y + f.px[12].y) / 2 }, { x: hipX(f.px), y: hipY(f.px) }))));
  const metrics = [metric('Knee inward angle (worse knee)', r0(fp), '°', 'smaller is better', 'study'), metric('Knee-to-ankle width ratio', +ratio.toFixed(2), '', '1.0 = knees as wide as ankles', 'study'), metric('Trunk side lean', r0(lat), '°', 'minimal', 'study')];
  const faults = [];
  // Width ratio 0.75 (was 0.8, which flagged 3 of 10 healthy lab landings). Signed off by QK, 11 Dec 2026.
  if (fp > 10 || ratio < LAND_KNEE_ANKLE_RATIO) faults.push(finding('kneeValgus', r0(fp), '° inward', { threshold: `over 10° or knees narrower than ${LAND_KNEE_ANKLE_RATIO * 100}% of ankle width (coaching guide; no agreed cut-off)` }));
  if (lat > 10) faults.push(finding('landTrunkLean', r0(lat), '°', { threshold: 'over 10° (coaching guide; trunk lean is a LESS item)' }));
  return { ok: true, fps: Math.round(fps), metrics, faults, notes: ['Front-view angles are rough. In 2D video studies, changes under about 8° between tests were within measurement noise (Munro 2012).'] };
}
export function landSide(frames) {
  const fps = measuredFps(frames.map(f => f.t)), ic = landingContact(frames);
  if (ic < 0) return fail('Couldn\'t see the landing. Step off the box with your feet in view.');
  const vis = k => median(frames.map(f => (f.px[SIDE[k].k].v ?? 1) + (f.px[SIDE[k].a].v ?? 1)));
  const S = vis('L') >= vis('R') ? SIDE.L : SIDE.R;
  const flexIC = 180 - kneeA(frames[ic].px, S);
  const peak = Math.max(...frames.slice(ic, ic + Math.max(4, Math.round(fps * 0.35))).map(f => 180 - kneeA(f.px, S)));
  const disp = peak - flexIC;
  // Touch-down 15° (was 30°, the LESS scoring item, which flagged all 10 healthy lab drop landings: median about 18°).
  // Signed off by QK, 11 Dec 2026; docs/norms-addbiomechanics-2026-12-11.md.
  const metrics = [metric('Knee bend at touch-down', r0(flexIC), '°', `over ${LAND_TOUCHDOWN_KNEE_DEG}° (coaching guide)`, 'coaching'), metric('Extra knee bend after touch-down', r0(disp), '°', 'over 45° (based on LESS)', 'coaching')];
  const faults = flexIC < LAND_TOUCHDOWN_KNEE_DEG || disp < 45 ? [finding('stiffLanding', `${r0(flexIC)}° / ${r0(disp)}°`, '', { threshold: `under ${LAND_TOUCHDOWN_KNEE_DEG}° at touch-down or under 45° after it (coaching guide; the after-touch-down item is from LESS, Padua 2009)` })] : [];
  return { ok: true, fps: Math.round(fps), metrics, faults, notes: [] };
}

/* ---- squash lunge, side-on: every lunge's deepest point */
export function lunge(frames) {
  if (frames.length < 30) return fail('Recording is too short. Do 10 lunges.');
  const fps = measuredFps(frames.map(f => f.t));
  // Front leg = the one nearer the camera (better visibility).
  const vis = k => median(frames.map(f => (f.px[SIDE[k].k].v ?? 1)));
  const S = vis('L') >= vis('R') ? SIDE.L : SIDE.R;
  const kneeFlex = frames.map(f => 180 - kneeA(f.px, S));
  const reps = [];
  const gap = Math.round(fps * 0.6);
  for (let i = 1; i < kneeFlex.length - 1; i++) {
    const v = kneeFlex[i];
    if (v < 45) continue;
    const lo = Math.max(0, i - gap), hi = Math.min(kneeFlex.length, i + gap);
    if (kneeFlex.slice(lo, hi).every(x => x <= v) && (!reps.length || i - reps[reps.length - 1].i > gap)) {
      const px = frames[i].px, trunk = Math.abs(fromVert({ x: px[S.s].x, y: px[S.s].y }, px[S.h]));
      reps.push({ i, flex: v, trunk });
    }
  }
  if (reps.length < 3) return fail('Fewer than 3 lunges found. Lunge with the front leg nearest the camera.');
  const flex = median(reps.map(r => r.flex)), trunk = median(reps.map(r => r.trunk));
  const n = Math.max(1, Math.floor(reps.length / 3));
  const early = median(reps.slice(0, n).map(r => r.flex)), late = median(reps.slice(-n).map(r => r.flex));
  const metrics = [metric('Front knee bend at the bottom', r0(flex), '°', 'about 90° or more', 'coaching'), metric('Trunk lean', r0(trunk), '°', 'under about 45°', 'coaching'), metric('Depth lost, first → last lunges', r0(early - late), '°', 'under 10°', 'coaching')];
  const faults = [];
  if (flex < 90) faults.push(finding('shallowLunge', r0(flex), '°', { threshold: 'under 90° (coaching guide)' }));
  if (early - late >= 10) faults.push(finding('lungeFatigue', r0(early - late), '° lost'));
  if (trunk > 45) faults.push(finding('lungeTrunk', r0(trunk), '°', { threshold: 'over 45° (coaching guide)' }));
  return { ok: true, fps: Math.round(fps), reps: reps.length, metrics, faults, notes: ['Squash lunge research is thin; most numbers come from badminton.'] };
}

/* ---- straight punch, side-on: lead knee from the start of the punch to impact (fist furthest out) */
export function punch(frames) {
  if (frames.length < 20) return fail('Recording is too short.');
  const fps = measuredFps(frames.map(f => f.t));
  const dir = Math.sign(median(frames.map(f => ((f.px[15].x + f.px[16].x) / 2) - hipX(f.px)))) || 1;
  const reach = frames.map(f => Math.max(dir * (f.px[15].x - hipX(f.px)), dir * (f.px[16].x - hipX(f.px))));
  const lead = median(frames.map(f => dir * (f.px[27].x - f.px[28].x))) > 0 ? SIDE.L : SIDE.R;
  const gap = Math.round(fps * 0.3), hits = [];
  for (let i = 1; i < reach.length - 1; i++) {
    const lo = Math.max(0, i - gap), hi = Math.min(reach.length, i + gap);
    if (reach.slice(lo, hi).every(x => x <= reach[i]) && reach[i] > median(reach) * 1.2 && (!hits.length || i - hits[hits.length - 1] > gap)) hits.push(i);
  }
  if (!hits.length) return fail('No full punches found. Throw full crosses, side-on to the camera.');
  const giveWay = median(hits.map(i => kneeA(frames[Math.max(0, i - gap)].px, lead) - kneeA(frames[i].px, lead)));
  const faults = giveWay >= 10 ? [finding('leadLegLeak', r0(giveWay), '° more bend at impact', { threshold: '10°+ (coaching guide)' })] : [];
  return { ok: true, fps: Math.round(fps), reps: hits.length, metrics: [metric('Lead-knee give at impact', r0(giveWay), '°', 'firm (under 10°)', 'coaching')], faults,
    notes: ['A phone can\'t measure fist speed or the hip-to-shoulder rotation sequence reliably. This screen checks the lead-leg brace only.'] };
}

/* ---- front-on helpers (kick, round kick, split-step) */
const shoulderMid = px => ({ x: (px[11].x + px[12].x) / 2, y: (px[11].y + px[12].y) / 2 });
const trunkSide = px => Math.abs(fromVert(shoulderMid(px), { x: hipX(px), y: hipY(px) })); // trunk lean from vertical
const legOf = frames => median(frames.map(f => (legLenPx(f.px, SIDE.L) + legLenPx(f.px, SIDE.R)) / 2));
/** Speed of one ankle in leg lengths per second, per frame. */
const ankleSpeed = (frames, k, leg) => frames.map((f, i) => i ? Math.hypot(f.px[SIDE[k].a].x - frames[i - 1].px[SIDE[k].a].x, f.px[SIDE[k].a].y - frames[i - 1].px[SIDE[k].a].y) / Math.max(1e-3, (f.t - frames[i - 1].t) / 1000) / leg : 0);
/** Local peaks of a series above `min`, at least `gap` frames apart. */
function peaks(v, min, gap) {
  const out = [];
  for (let i = 1; i < v.length - 1; i++) {
    if (!(v[i] >= min)) continue;
    const lo = Math.max(0, i - gap), hi = Math.min(v.length, i + gap + 1);
    if (v.slice(lo, hi).every(x => x <= v[i]) && (!out.length || i - out[out.length - 1] > gap)) out.push(i);
  }
  return out;
}
const around = (frames, i, n = 2) => frames.slice(Math.max(0, i - n), i + n + 1);

/* ---- football kick, front-on: the standing leg and trunk at ball contact (kicking ankle at its fastest) */
export function kick(frames) {
  if (frames.length < 20) return fail('Recording is too short. Film 5 kicks.');
  const fps = measuredFps(frames.map(f => f.t)), leg = legOf(frames);
  const sL = ankleSpeed(frames, 'L', leg), sR = ankleSpeed(frames, 'R', leg);
  const kickSide = Math.max(...sL) >= Math.max(...sR) ? 'L' : 'R', stand = kickSide === 'L' ? 'R' : 'L', s = kickSide === 'L' ? sL : sR;
  const hits = peaks(s, Math.max(4, Math.max(...s) * 0.6), Math.round(fps * 0.6));
  if (!hits.length) return fail('No kicks found. Face the phone and kick with your whole body in view.');
  const knee = median(hits.map(i => Math.max(...around(frames, i).map(f => fppa(f.px, stand)))));
  const lean = median(hits.map(i => median(around(frames, i).map(f => trunkSide(f.px)))));
  const metrics = [metric('Standing knee inward at contact', r0(knee), '°', 'under 10° (coaching guide)', 'coaching'), metric('Trunk side lean at contact', r0(lean), '°', 'under 30° (coaching guide; some lean is normal)', 'coaching')];
  const faults = [];
  if (knee > 10) faults.push(finding('kickSupportKneeIn', r0(knee), '° inward', { threshold: 'over 10° (coaching guide)', side: stand }));
  if (lean > 30) faults.push(finding('kickTrunkLean', r0(lean), '°', { threshold: 'over 30° (coaching guide)' }));
  const notes = ['This checks what your body does on the standing leg, not your kicking technique. Ball speed, foot speed and where you plant beside the ball are for your coach.', 'Front-view angles are rough: changes under about 8° between tests can be measurement noise (Munro 2012).'];
  if (fps < 100) notes.unshift(`Filmed at ${Math.round(fps)} fps. Ball contact is over in a few thousandths of a second; slow-motion (120 fps or more) catches it.`);
  return { ok: true, fps: Math.round(fps), reps: hits.length, side: stand, metrics, faults, notes };
}

/* ---- MMA round kick, front-on: sway over the standing foot while the kick is out, and time back to stance */
export function mmaKick(frames) {
  if (frames.length < 20) return fail('Recording is too short. Throw 5 kicks.');
  const fps = measuredFps(frames.map(f => f.t)), leg = legOf(frames);
  const floor = k => median(frames.map(f => f.px[SIDE[k].a].y).sort((a, b) => b - a).slice(0, Math.max(3, Math.round(frames.length / 4))));
  const fl = { L: floor('L'), R: floor('R') }, ht = (f, k) => (fl[k] - f.px[SIDE[k].a].y) / leg;
  const reps = [];
  let i = 0;
  while (i < frames.length) {
    if (Math.max(ht(frames[i], 'L'), ht(frames[i], 'R')) < 0.5) { i++; continue; }
    let j = i; while (j < frames.length && Math.max(ht(frames[j], 'L'), ht(frames[j], 'R')) >= 0.5) j++;
    const ep = frames.slice(i, j), kk = median(ep.map(f => ht(f, 'L'))) > median(ep.map(f => ht(f, 'R'))) ? 'L' : 'R', st = kk === 'L' ? 'R' : 'L';
    const rel = ep.map(f => (hipX(f.px) - f.px[SIDE[st].a].x) / leg);
    const sway = Math.max(...rel) - Math.min(...rel);
    const knee = Math.max(...ep.map(f => fppa(f.px, st)));
    // Back in stance: both feet down and the hips nearly still for 3 frames running.
    const peakI = i + ep.reduce((b, f, n) => (ht(f, kk) > ht(ep[b], kk) ? n : b), 0);
    let back = -1;
    for (let k = j; k < frames.length - 3; k++) {
      const down = n => ht(frames[n], 'L') < 0.08 && ht(frames[n], 'R') < 0.08;
      const still = n => Math.abs(hipX(frames[n + 1].px) - hipX(frames[n].px)) / leg / Math.max(1e-3, (frames[n + 1].t - frames[n].t) / 1000) < 0.4;
      if ([k, k + 1, k + 2].every(n => down(n) && still(n))) { back = k; break; }
    }
    reps.push({ sway, knee, st, rec: back > 0 ? (frames[back].t - frames[peakI].t) / 1000 : null });
    i = j + 1;
  }
  if (!reps.length) return fail('No kicks found. Face the phone and kick to body height with your whole body in view.');
  const sway = median(reps.map(r => r.sway)), knee = median(reps.map(r => r.knee)), recs = reps.map(r => r.rec).filter(Number.isFinite), rec = recs.length ? median(recs) : null;
  const metrics = [metric('Hip sway over the standing foot', r0(sway * 100), '% of leg length', 'small (our judgement: under 25%)', 'coaching'), metric('Standing knee inward', r0(knee), '°', 'under 10° (coaching guide)', 'coaching')];
  if (rec != null) metrics.push(metric('Back to stance after the kick', +rec.toFixed(2), 's', 'under 1 s (coaching guide)', 'coaching'));
  const faults = [];
  if (sway > 0.25) faults.push(finding('kickSway', r0(sway * 100), '% of leg length', { threshold: 'over 25% of leg length (our judgement)' }));
  if (knee > 10) faults.push(finding('kickSupportKneeIn', r0(knee), '° inward', { threshold: 'over 10° (coaching guide)', side: reps[0].st }));
  if (rec != null && rec > 1) faults.push(finding('kickRecovery', +rec.toFixed(2), 's', { threshold: 'over 1 s (coaching guide)' }));
  return { ok: true, fps: Math.round(fps), reps: reps.length, metrics, faults, notes: ['This checks balance and control on the standing leg, not kicking technique. Kick speed and hip turn need slow-motion and 3D, so they are for your coach.'] };
}

/* ---- padel / squash / tennis, front-on: split-step landing, then the first sideways push */
export function splitStep(frames) {
  if (frames.length < 30) return fail('Recording is too short. Do 6 split-steps and side pushes.');
  const fps = measuredFps(frames.map(f => f.t)), leg = legOf(frames), stature = leg / 0.491;
  const floor = median(frames.map(f => Math.max(f.px[27].y, f.px[28].y)).sort((a, b) => b - a).slice(0, Math.max(3, Math.round(frames.length / 4))));
  const up = f => floor - Math.max(f.px[27].y, f.px[28].y) > leg * 0.03; // both feet off the floor
  const reps = [], minGap = 0.8 * 1000;
  for (let i = 1; i < frames.length; i++) {
    if (!(up(frames[i - 1]) && !up(frames[i]))) continue;
    if (reps.length && frames[i].t - frames[reps[reps.length - 1].i].t < minGap) continue;
    const x0 = hipX(frames[i].px);
    let j = i; while (j < frames.length && Math.abs(hipX(frames[j].px) - x0) < leg * 0.1 && frames[j].t - frames[i].t < 1500) j++;
    if (j >= frames.length || frames[j].t - frames[i].t >= 1500) continue;
    const d = Math.sign(hipX(frames[j].px) - x0);
    // The pushing leg is the one away from the direction of travel.
    const push = d * (frames[i].px[27].x - frames[i].px[28].x) < 0 ? 'L' : 'R';
    const win = frames.slice(i, Math.min(frames.length, j + Math.round(fps * 0.3)));
    reps.push({ i, width: Math.abs(frames[i].px[27].x - frames[i].px[28].x) / stature, push: (frames[j].t - frames[i].t) / 1000,
      knee: Math.max(...win.map(f => fppa(f.px, push))), lean: Math.max(...frames.slice(i, Math.min(frames.length, j + Math.round(fps * 0.5))).map(f => trunkSide(f.px))) });
  }
  if (reps.length < 2) return fail('Fewer than 2 split-steps found. Face the phone, hop lightly, then push sideways to a cone.');
  const m = k => median(reps.map(r => r[k]));
  const width = m('width'), push = m('push'), knee = m('knee'), lean = m('lean');
  const metrics = [metric('Split-step stance width', r0(width * 100), '% of height', 'top badminton players ≈ 50% (Shishido 2025)', 'study'),
    metric('Split-step landing → first push', +push.toFixed(2), 's', 'under about 0.4 s (coaching guide)', 'coaching'),
    metric('Pushing knee inward', r0(knee), '°', 'under 10° (coaching guide)', 'coaching'), metric('Trunk side lean on the step', r0(lean), '°', 'under 20° (coaching guide)', 'coaching')];
  const faults = [];
  if (push > 0.4) faults.push(finding('slowPushOff', +push.toFixed(2), 's', { threshold: 'over 0.4 s (coaching guide)' }));
  if (knee > 10) faults.push(finding('pushKneeIn', r0(knee), '° inward', { threshold: 'over 10° (coaching guide)' }));
  if (width < 0.33) faults.push(finding('narrowSplit', r0(width * 100), '% of height', { threshold: 'under a third of height (coaching guide)' }));
  if (lean > 20) faults.push(finding('recoveryLean', r0(lean), '°', { threshold: 'over 20° (coaching guide)' }));
  return { ok: true, fps: Math.round(fps), reps: reps.length, metrics, faults,
    notes: ['This is a self-started drill: no ball to react to, so the times are a little quicker than in a match and read your legs, not your reading of the game.', 'Squash and padel research on the split-step is thin; the reference numbers come from badminton.'] };
}

function fail(msg) { return { ok: false, issues: [msg], metrics: [], faults: [], notes: [] }; }
export const ANALYSE = { bowlSide, bowlBehind, sprint, landFront, landSide, lunge, punch, kick, mmaKick, splitStep }; // bowlBehind and landFront stay for tests and reuse

/** Fixes for the plan: the two most important faults across all screens ('fix' before 'watch'). */
export function topFixes(lab = {}) {
  const all = Object.values(lab).flatMap(r => r?.faults || []);
  const seen = new Set();
  return all.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'fix' ? -1 : 1)).filter(f => !seen.has(f.id) && seen.add(f.id)).slice(0, 2);
}
