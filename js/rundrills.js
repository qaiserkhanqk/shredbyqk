// Running drills and strength for runners: what each one is for, how to do it in three short steps, the dose, which
// gait or sprint-check finding it is used for, and how good the evidence is. Pure data, unit tested
// (tests/rundrills.test.mjs). Coaching judgement calls are marked [J] in docs/running.md for QK to sign off.
//
// Evidence levels (plain words the app shows):
//   'good'     — trials or meta-analyses in people like our users
//   'some'     — a few studies, or lab studies of load rather than injuries or results
//   'coaching' — widely used by coaches; little direct research
// Nothing here is said to prevent injury. Where there is evidence that something goes with fewer injuries we say it
// "may lower the risk" and give the source.

const D = (id, name, o) => ({ id, name, ...o });

/** Running drills. `addresses` are finding ids from js/gaitplan.js (gait) and js/sprint.js (sprint). */
export const DRILLS = Object.freeze([
  D('aSkip', 'A-skip', { lib: 'aSkip', kind: 'technique', purpose: 'Rehearses landing under the hips with the thigh up in front: the front half of the running stride.',
    how: ['Skip forward, driving one knee up to hip height.', 'Bring the foot down under your hips, landing on the ball of the foot.', 'Stay tall; arms swing opposite to the legs.'],
    dose: '2 × 20 m, walk back', addresses: ['overstride', 'frontSide', 'stiffSwing', 'footAhead'], evidence: 'coaching', why: 'Common sprint and running drill; no trials of it on its own.' }),
  D('bSkip', 'B-skip', { kind: 'technique', purpose: 'Adds a paw-back: the leg reaches out and pulls back under you, practising a landing that does not brake.',
    how: ['Start as an A-skip: knee up to hip height.', 'Let the lower leg swing out, then pull the foot down and back under the hip.', 'Land quietly on the ball of the foot and repeat on the other leg.'],
    dose: '2 × 20 m, walk back', addresses: ['overstride', 'footAhead'], evidence: 'coaching', why: 'Coaching drill. Some coaches leave it out because the fast reach-and-pull loads the hamstring [J]. Only do it once the A-skip feels easy.' }),
  D('highKnees', 'High knees', { kind: 'technique', purpose: 'Quick, light steps with the knees lifting in front: rhythm and front-side position.',
    how: ['Run on the spot or slowly forward.', 'Lift each knee to about hip height, quick and light.', 'Stay tall and keep the feet under you.'],
    dose: '2 × 15 m or 2 × 10 seconds', addresses: ['frontSide', 'lowCadence', 'stiffSwing'], evidence: 'coaching', why: 'Coaching drill; used in most running warm-ups.' }),
  D('buttKicks', 'Butt kicks', { lib: 'ySingleLegButtKick', kind: 'technique', purpose: 'Practises a folded leg in swing: the heel comes up under the hip instead of trailing behind.',
    how: ['Jog slowly forward.', 'Flick each heel up towards your bottom, knee pointing down.', 'Keep it quick and relaxed; no leaning forward.'],
    dose: '2 × 15 m', addresses: ['stiffSwing', 'heelRecovery'], evidence: 'coaching', why: 'Coaching drill.' }),
  D('wallDrill', 'Wall drill (acceleration)', { lib: 'yLinearAccelerationWallDrill', kind: 'sprint', purpose: 'Teaches the straight-line body lean and the knee drive of the first sprint steps.',
    how: ['Hands on a wall, body leaning at about 45° in one straight line from head to heel.', 'Drive one knee up, toes pulled up, then swap legs quickly.', 'Do single switches first, then sets of three.'],
    dose: '3 × 5 switches each leg', addresses: ['accelUpright', 'frontSide'], evidence: 'coaching', why: 'Coaching drill for acceleration posture.' }),
  D('wickets', 'Wickets (mini-hurdles)', { kind: 'sprint', purpose: 'Low sticks or mini-hurdles set at an even spacing make the step length and rhythm the same each stride.',
    how: ['Set 8–12 mini-hurdles or sticks about 1.6–2.0 m apart (closer for shorter runners).', 'Run in from 10–15 m at a fast, relaxed pace.', 'Step over each one with the knee coming up in front, landing under the hips.'],
    dose: '4–6 runs, walk back between', addresses: ['frontSide', 'footAhead', 'overstride'], evidence: 'coaching', why: 'Coaching drill. Spacing is a judgement call [J].' }),
  D('pogos', 'Pogo hops', { lib: 'pogoJumps', kind: 'plyo', purpose: 'Small, quick, springy hops: the ankle and calf work like a stiff spring, which is what running asks of them.',
    how: ['Stand tall, hands relaxed.', 'Hop on the balls of the feet with stiff ankles, heels just off the floor.', 'Bounce quickly, as little time on the ground as you can.'],
    dose: '2–3 × 20 hops', addresses: ['longContact', 'lowCadence'], evidence: 'some', why: 'Strength programmes that include jumps improved running economy in trained runners (PMID 26694507); jumps on their own had small effects (PMID 36370207).' }),
  D('bounding', 'Bounding', { lib: 'yAlternateLegDiagonalBound', kind: 'plyo', purpose: 'Long, springy running strides with a pause in the air: power and hip extension.',
    how: ['From a jog, push hard off one leg and travel forward through the air.', 'Land on the other foot under the hips and push off again.', 'Stop as soon as the strides get shorter.'],
    dose: '3–4 × 20–30 m, full walk-back rest', addresses: ['hipExt', 'shortSteps'], evidence: 'some', why: 'Part of strength-and-jump programmes that improved running economy (PMID 26694507); small effect on its own (PMID 36370207).' }),
  D('straightLegBounds', 'Straight-leg bounds', { kind: 'sprint', purpose: 'Runs with near-straight legs, pulling the ground back under you: the "paw-back" of top speed.',
    how: ['Keep both knees almost straight, ankles stiff.', 'Swing each leg down and back so the foot lands under the hips.', 'Short, quick contacts; stay tall.'],
    dose: '2–3 × 20 m', addresses: ['footAhead', 'longContact'], evidence: 'coaching', why: 'Coaching drill for top-speed mechanics.' }),
  D('strides', 'Strides', { kind: 'speed', purpose: 'Short, fast, relaxed runs at the end of an easy run: speed and good form without fatigue.',
    how: ['After an easy run, build up over 20 m.', 'Hold a fast, relaxed pace for about 15–20 seconds. Not a sprint.', 'Walk or jog back fully before the next one.'],
    dose: '4–6 × 15–20 seconds, full recovery', addresses: ['lowCadence', 'stiffSwing'], evidence: 'coaching', why: 'Coaching convention; fits the "most running easy" pattern from the research (PMID 39888556).' }),
  D('quickStrides', 'Short-step strides', { kind: 'speed', purpose: 'Strides with a deliberately quicker, shorter step, to practise landing closer to the hips.',
    how: ['Build up to a fast, relaxed pace.', 'Take quicker, shorter steps than usual; feet land under you.', 'Keep it quiet: listen for soft landings.'],
    dose: '4–6 × 15–20 seconds, full recovery', addresses: ['overstride', 'lowCadence'], evidence: 'some', why: 'A 5–10% quicker step rate lowers knee and hip loads in lab studies (PMID 20581720).' }),
  D('metronome', 'Metronome runs', { kind: 'cadence', purpose: 'A beat 5–10% above your usual step rate, during easy runs, so the quicker step becomes your normal one.',
    how: ['Set a metronome app to the step rate shown (5–10% above yours).', 'Run 1 minute matching your steps to the beat, then 1 minute without.', 'Repeat 5 times during an easy run; keep the same speed.'],
    dose: '5 × (1 min on, 1 min off), 2–3 easy runs a week', addresses: ['lowCadence', 'overstride'], evidence: 'some', why: 'Step-rate retraining lowered knee and hip loads in lab studies (PMID 20581720). Effects on injuries are not proven.' }),
  D('skipHeight', 'Skipping for height', { kind: 'plyo', purpose: 'Big skips driving up: power from the hips and a strong push from the ground.',
    how: ['Skip forward, driving the knee and opposite arm up hard.', 'Push the ground away to go as high as you can.', 'Land softly and go straight into the next skip.'],
    dose: '2–3 × 20 m', addresses: ['frontSide', 'hipExt'], evidence: 'coaching', why: 'Coaching drill.' }),
  D('skipDistance', 'Skipping for distance', { kind: 'plyo', purpose: 'Long, low skips that travel: horizontal push and hip extension.',
    how: ['Skip forward, pushing back hard against the ground.', 'Travel as far as you can on each skip.', 'Land under your hips, not reaching.'],
    dose: '2–3 × 20 m', addresses: ['hipExt', 'shortSteps'], evidence: 'coaching', why: 'Coaching drill.' }),
  D('ankling', 'Ankling', { kind: 'technique', purpose: 'Tiny quick steps on stiff ankles: the foot lands under the hip and pushes off fast.',
    how: ['Walk-run forward with very small steps, knees almost straight.', 'Land on the ball of the foot under the hip and pull it back quickly.', 'Quick rhythm, quiet feet.'],
    dose: '2 × 15 m', addresses: ['longContact', 'footAhead', 'overstride'], evidence: 'coaching', why: 'Coaching drill.' }),
  D('hillSprints', 'Hill sprints', { kind: 'speed', purpose: 'Short all-out runs up a steep hill: power and speed with less impact than flat sprinting.',
    how: ['Find a steep hill and warm up fully.', 'Sprint up for 8–10 seconds, driving the knees and arms.', 'Walk back down and rest fully (2–3 minutes) before the next one.'],
    dose: '4–8 × 8–10 seconds, full rest', addresses: ['frontSide', 'accelUpright'], evidence: 'coaching', why: 'Common coaching session; hills are part of many distance plans.' }),
  D('lineRun', 'Run along a line', { kind: 'technique', purpose: 'Feet land either side of a painted line instead of on or across it.',
    how: ['Find a line on a track, pavement or treadmill tape.', 'Run easy with one foot either side of it.', 'Keep this width for a minute, then run normally.'],
    dose: '4 × 1 minute during an easy run', addresses: ['crossover'], evidence: 'some', why: 'A wider step width lowered hip and ITB strain in lab studies (PMID 23259236).' }),
]);

/** Strength and mobility for runners, mapped to the app's exercise library where an entry exists. */
export const STRENGTH = Object.freeze([
  D('calfStraight', 'Single-leg calf raise (straight knee)', { lib: 'singleCalf', area: 'calf', dose: '3 × 12–15 each leg, 3 seconds down', purpose: 'Calf strength; the calf takes several times body weight with every running step.', addresses: ['longContact'], evidence: 'some', why: 'In a running model, the calf muscles gave most of the support force up to about 7 m/s (a fast stride, not yet a flat-out sprint), and they push you forward late in each contact (PMID 22573774, 20691972). Strong calves matter most for accelerating and everyday running speeds.' }),
  D('calfBent', 'Bent-knee calf raise (soleus)', { lib: 'seatedCalf', area: 'calf', dose: '3 × 12–15 each leg, knee bent, 3 seconds down', purpose: 'Works the soleus, the deep calf muscle that does much of the work in running.', addresses: ['longContact'], evidence: 'some', why: 'The soleus gives much of the support force in running at everyday speeds (PMID 22573774), and with the other calf muscle it drives you forward in the second half of each contact (PMID 20691972).' }),
  D('shortFoot', 'Short-foot', { lib: 'shortFoot', area: 'foot', dose: '3 × 10 holds of 5 seconds', purpose: 'Strength in the small muscles of the arch.', addresses: [], evidence: 'some', why: 'In one trial, runners doing foot-strength work had fewer running injuries over a year (PMID 33156692). This may lower the risk.' }),
  D('slBridge', 'Single-leg glute bridge', { lib: 'singleLegBridge', area: 'hip', dose: '3 × 10–15 each leg', purpose: 'Glute strength for pushing the leg behind the body.', addresses: ['hipExt', 'trunkLean'], evidence: 'coaching', why: 'Common runner strength exercise.' }),
  D('hipThrust', 'Hip thrust', { lib: 'hipThrust', area: 'hip', dose: '3 × 8–10', purpose: 'Heavier glute work once bridges are easy.', addresses: ['hipExt'], evidence: 'coaching', why: 'Common strength exercise.' }),
  D('sideAbd', 'Side-lying hip abduction', { lib: 'sideLyingAbd', area: 'hip', dose: '3 × 15 each side', purpose: 'Strength in the side hip muscles that keep the pelvis level on one leg.', addresses: ['hipDrop', 'valgus', 'crossover'], evidence: 'good', why: 'Hip-strengthening is part of the guideline care for runner\'s knee (patellofemoral pain) (PMID 31475628).' }),
  D('bandWalk', 'Banded lateral walk', { lib: 'bandedWalk', area: 'hip', dose: '3 × 10 steps each way', purpose: 'Side-hip strength in a standing position.', addresses: ['hipDrop', 'valgus', 'crossover'], evidence: 'some', why: 'Part of hip programmes for runners (PMID 31475628).' }),
  D('clamshell', 'Clamshell', { lib: 'clamshell', area: 'hip', dose: '3 × 15 each side', purpose: 'Hip rotator strength; a gentle start before standing work.', addresses: ['valgus'], evidence: 'some', why: 'Part of hip programmes for runner\'s knee (PMID 31475628).' }),
  D('stepDown', 'Step-down', { lib: 'stepDown', area: 'single-leg', dose: '3 × 8 each leg, slow, knee over toes', purpose: 'Single-leg control: knee in line with the foot, hips level.', addresses: ['hipDrop', 'valgus', 'asym'], evidence: 'some', why: 'Single-leg control work is used in runner\'s knee care (PMID 31475628).' }),
  D('splitSquat', 'Split squat', { lib: 'ySplitSquats', area: 'single-leg', dose: '3 × 8 each leg', purpose: 'Single-leg strength, and a stretch for the front of the back hip.', addresses: ['hipExt', 'asym'], evidence: 'coaching', why: 'Common runner strength exercise.' }),
  D('slBalance', 'Single-leg balance', { lib: 'singleLegBalance', area: 'single-leg', dose: '3 × 30 seconds each leg', purpose: 'Balance and control on one leg, weaker side first.', addresses: ['asym', 'hipDrop'], evidence: 'coaching', why: 'Common rehab and runner exercise.' }),
  D('hipFlexorStretch', 'Half-kneeling hip-flexor stretch', { lib: 'yKneelingHipFlexor', area: 'mobility', dose: '2 × 45 seconds each side', purpose: 'Length at the front of the hip so the thigh can travel behind the body.', addresses: ['hipExt', 'trunkLean'], evidence: 'coaching', why: 'Stretching changes range in the short term; effects on running form are not proven.' }),
  // Hip-flexor strength for top speed (11 Dec 2026): above about 7 m/s the hip muscles, mainly iliopsoas, swing the legs faster
  // (Dorn, Schache & Pandy 2012, PMID 22573774); a 2026 simulation ranked hip-flexor strength first for top speed (Yang, Lin
  // & Pandy, doi 10.1007/s10439-026-04184-9). A simulation, not a training trial: evidence 'some', and the why says so [J].
  D('hipFlexBand', 'Banded standing hip flexion', { lib: 'bandHipFlexion', area: 'hip', dose: '3 × 8 each leg, knee up fast, 2 seconds down', purpose: 'Strength in the hip flexors, the muscles that swing the leg forward when you sprint.', addresses: ['frontSide'], evidence: 'some', why: 'At top speed the hip flexors swing the legs through faster, which is how sprinters take quicker steps (PMID 22573774). A 2026 computer simulation ranked hip-flexor strength first for top speed; that is a model, not yet a training study (doi 10.1007/s10439-026-04184-9).' }),
  D('psoasMarch', 'Banded psoas march', { lib: 'psoasMarch', area: 'hip', dose: '3 × 8 each leg, slow', purpose: 'Hip-flexor strength lying down, with the lower back kept still: a gentle start before standing hip flexion.', addresses: ['frontSide'], evidence: 'coaching', why: 'Common sprint-coaching exercise for the hip flexors; it has not been tested on its own.' }),
  D('quadStretch', 'Standing quad stretch', { area: 'mobility', dose: '2 × 30 seconds each side', purpose: 'Length in the front of the thigh, so the knee can fold in swing.', addresses: ['stiffSwing'], evidence: 'coaching', why: 'Common coaching stretch.' }),
  D('nordic', 'Nordic curl', { lib: 'nordic', area: 'hamstring', dose: 'Start 1–2 × 3; build to 2–3 × 3–6, lower as slowly as you can', purpose: 'Strength in the hamstrings when they are long, which is where sprinting loads them.', addresses: ['heelRecovery', 'footAhead'], evidence: 'good', why: 'Programmes with Nordic curls went with about half the rate of hamstring injuries in team sports (PMID 30808663). This may lower the risk; it does not remove it.' }),
  D('slRdl', 'Single-leg RDL', { lib: 'singleLegRdl', area: 'hamstring', dose: '3 × 8 each leg', purpose: 'Hamstring and glute strength with balance.', addresses: ['asym', 'hipExt'], evidence: 'coaching', why: 'Common runner strength exercise.' }),
  D('squat', 'Back squat (heavy)', { lib: 'squat', area: 'heavy', dose: '3 × 3–5, about 80–85% of your best single (start lighter, 3 × 6–8, if new to lifting) [J]', purpose: 'Heavy leg strength; heavy lifting is linked to better running economy.', addresses: [], evidence: 'good', why: 'Heavy strength training improved running economy in meta-analyses (PMID 26694507, 36370207).' }),
  D('rdl', 'Romanian deadlift', { lib: 'rdl', area: 'heavy', dose: '3 × 5–6', purpose: 'Hamstring and glute strength through the hinge.', addresses: ['hipExt'], evidence: 'some', why: 'Part of the heavy-strength programmes linked to better running economy (PMID 26694507).' }),
  D('copenhagen', 'Copenhagen side plank (short lever)', { lib: 'copenhagenShort', area: 'hip', dose: '2–3 × 15–20 seconds each side', purpose: 'Inner-thigh strength for change of direction.', addresses: [], evidence: 'good', why: 'A Copenhagen programme went with fewer groin problems in footballers (PMID 29891614). This may lower the risk. In a 2026 computer simulation, stronger inner-thigh (adductor) muscles raised top speed more than any group except the hip flexors; that is a model, not yet a training study (doi 10.1007/s10439-026-04184-9).' }),
]);

export const BY_ID = Object.freeze(Object.fromEntries([...DRILLS, ...STRENGTH].map(x => [x.id, x])));
export const EVIDENCE = Object.freeze({ good: 'Good evidence', some: 'Some evidence', coaching: 'Coaching practice' });

/** Drills and strength that address a finding id, drills first. */
const RANK = { good: 0, some: 1, coaching: 2 };
/** Drills and strength for a finding: best evidence first, then the ones aimed mainly at it. */
const order = id => (x, y) => RANK[x.evidence] - RANK[y.evidence] || (y.addresses[0] === id) - (x.addresses[0] === id); // then the drill aimed mainly at this finding
export const forFinding = id => ({ drills: DRILLS.filter(d => d.addresses.includes(id)).sort(order(id)), strength: STRENGTH.filter(s => s.addresses.includes(id)).sort(order(id)) });

/**
 * A warm-up for a session kind ('easy' | 'quality' | 'speed' | 'hyrox' | 'long'): jog, mobility, drills, strides.
 * extra = drill ids added by a gait or sprint check; they replace the default drills of the same kind, never pile up.
 */
export function warmup(kind = 'easy', extra = []) {
  const base = { easy: ['ankling', 'aSkip'], long: ['ankling'], quality: ['aSkip', 'highKnees', 'buttKicks'], hyrox: ['aSkip', 'highKnees'], speed: ['aSkip', 'wallDrill', 'pogos'] }[kind] ?? [];
  const ids = [...new Set([...extra.filter(id => BY_ID[id] && DRILLS.includes(BY_ID[id])), ...base])].slice(0, kind === 'speed' ? 5 : 4);
  const steps = [kind === 'easy' || kind === 'long' ? 'Walk briskly 3 minutes, then start easy.' : 'Jog easy 8–10 minutes.', 'Leg swings: 10 forward and back, 10 side to side, each leg.'];
  for (const id of ids) steps.push(`${BY_ID[id].name}: ${BY_ID[id].dose}.`);
  if (kind === 'quality' || kind === 'speed') steps.push(kind === 'speed' ? '3 build-up runs of 30 m to about 90% effort.' : '3 strides of 15 seconds, building to the session pace.');
  return { mins: kind === 'speed' ? 20 : kind === 'quality' || kind === 'hyrox' ? 15 : 7, drills: ids, steps };
}

/** Library entries (js/library.js format) for drills not already in the exercise library. */
export const LIB_ENTRIES = Object.freeze(DRILLS.filter(d => !d.lib).map(d => ({
  id: 'run_' + d.id, name: d.name + (/drill|runs?$|strides$/i.test(d.name) ? '' : ' (running drill)'),
  muscles: d.kind === 'plyo' || d.kind === 'sprint' ? ['Calves', 'Quads', 'Glutes'] : ['Full body', 'Calves'], equipment: d.id === 'wickets' ? 'Mini-hurdles' : 'No equipment', pattern: null,
  kind: 'run', coach: 'timer', mins: 3, guide: `${d.purpose} ${d.how.join(' ')} Dose: ${d.dose}.`,
})));
