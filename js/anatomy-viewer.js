// One shared anatomy viewer, opened inside the feature that needs it (Connected coaching brief §6, 17 Dec 2026):
// an exercise's targets in Daily Gym, the affected joint in Rehab. No anatomy tab, no dashboard. This file is the pure
// part: what can be shown, how it is found and labelled, and what opens first. The drawing is js/anatomy-viewer-ui.js
// on top of the existing BodyParts3D renderer (js/skeleton3d.js, js/muscles3d.js).
//
// Rules:
//   • Display only. Nothing here reads or writes a measurement, score, rep count, plan or rehab rule
//     (tests/anatomy-isolation.test.mjs; tests/anatomy-viewer.test.mjs checks the same evidence gives the same results
//     with the viewer used or not).
//   • Every view carries its kind: "Reference anatomy" (the model), "Your recording", "Estimated from your recording"
//     or "Clinical report". A model posed like the person is still reference anatomy.
//   • Only structures that exist in the bundled files are selectable. Missing ones are listed as missing, never drawn.
//   • Facts about a muscle are given at the level we can stand behind: what the GROUP does, in plain words. Origins,
//     insertions and nerve supply are not shown until a physiotherapist has reviewed them (status 'pending review').
import { MUSCLE_GROUPS, MUSCLE_PARTS, MUSCLE_REGION, MISSING_BY_REGION, NOT_IN_MODEL, meshName, muscleInventory, ALL_MUSCLE_MESHES } from './muscles3d.js';

export const VIEWER_VERSION = 'anatomy-viewer-1';
export const KINDS = Object.freeze({ reference: 'Reference anatomy', recording: 'Your recording', estimated: 'Estimated from your recording', clinical: 'Clinical report' });
export const REVIEW = Object.freeze({ status: 'pending review', note: 'Plain-language group facts. Origins, insertions and nerve supply are not shown until a physiotherapist reviews them.' });

// Bone segments in models/skeleton (manifest segment names) and their plain names.
export const BONE_NAMES = Object.freeze({
  head: 'Skull', neck: 'Neck (cervical spine)', torso: 'Rib cage, upper spine, collarbones and shoulder blades', lumbar: 'Lower spine (lumbar)', pelvis: 'Pelvis',
  humerusL: 'Left upper arm bone (humerus)', humerusR: 'Right upper arm bone (humerus)', forearmL: 'Left forearm bones', forearmR: 'Right forearm bones',
  handL: 'Left hand bones', handR: 'Right hand bones', femurL: 'Left thigh bone (femur)', femurR: 'Right thigh bone (femur)',
  shankL: 'Left shin bones (tibia and fibula)', shankR: 'Right shin bones (tibia and fibula)', footL: 'Left foot bones', footR: 'Right foot bones',
});

// What each library group does, in plain words (general anatomy, pending physiotherapist review).
export const GROUP_FACTS = Object.freeze({
  Chest: { does: 'Brings the arm across the body and pushes forward, as in a press-up.', exercises: ['Push-up', 'Bench press'] },
  Back: { does: 'Draws the shoulder blades back and down, and keeps the spine upright.', exercises: ['Row', 'Back extension'] },
  Shoulders: { does: 'Lifts the arm forward, out to the side and back, and steadies the shoulder joint.', exercises: ['Overhead press', 'Lateral raise'] },
  Biceps: { does: 'Bends the elbow and turns the palm up.', exercises: ['Biceps curl'] },
  Triceps: { does: 'Straightens the elbow.', exercises: ['Triceps extension', 'Dip'] },
  Forearms: { does: 'Bends and straightens the wrist and fingers; grip.', exercises: ['Farmer carry', 'Wrist curl'] },
  Quads: { does: 'Straightens the knee; the front of the thigh.', exercises: ['Squat', 'Split squat'] },
  Hamstrings: { does: 'Bends the knee and extends the hip; the back of the thigh.', exercises: ['Romanian deadlift', 'Hamstring curl'] },
  Glutes: { does: 'Extends the hip and steadies the pelvis when you stand on one leg.', exercises: ['Hip thrust', 'Squat'] },
  Calves: { does: 'Points the foot and lifts the heel, as in walking and jumping.', exercises: ['Calf raise'] },
  Core: { does: 'Turns and side-bends the trunk and helps hold it steady.', exercises: ['Side plank', 'Pallof press'] },
});
/**
 * What a muscle outside the exercise groups does, in plain words (17 Dec 2026, for the 55 added BodyParts3D muscles).
 * Standard actions from OpenStax Anatomy and Physiology 2e, ch. 11 "The Muscular System" (Betts et al., 2022, CC BY 4.0,
 * https://openstax.org/books/anatomy-and-physiology-2e/pages/11-introduction). Shown as reference, pending review.
 */
export const MUSCLE_FACTS = Object.freeze({
  'sternocleidomastoid': 'Turns the head to the opposite side and bends the neck forward.',
  'scalenus anterior': 'Bends the neck to the side and lifts the first rib when you breathe hard.',
  'scalenus medius': 'Bends the neck to the side and lifts the first rib when you breathe hard.',
  'scalenus posterior': 'Bends the neck to the side and lifts the second rib when you breathe hard.',
  'splenius capitis': 'Tips the head back and turns it to the same side.',
  'levator scapulae': 'Lifts the shoulder blade, as in a shrug.',
  'serratus anterior': 'Pulls the shoulder blade forward around the rib cage, as in a punch, and holds it against the ribs.',
  'pectoralis minor': 'Draws the shoulder blade forward and down.',
  'coracobrachialis': 'Brings the arm forward and in towards the body.',
  'psoas major': 'Bends the hip, lifting the thigh, as in a knee raise.',
  'iliacus': 'Bends the hip, lifting the thigh, as in a knee raise.',
  'tensor fasciae latae': 'Helps bend the hip and lift the thigh out to the side; tightens the band down the outer thigh.',
  'piriformis': 'Turns the thigh outwards at the hip.',
  'obturator internus': 'Turns the thigh outwards at the hip.',
  'quadratus femoris': 'Turns the thigh outwards at the hip.',
  'pectineus': 'Brings the thigh in towards the other leg and helps bend the hip.',
  'adductor longus': 'Brings the thigh in towards the other leg.',
  'adductor brevis': 'Brings the thigh in towards the other leg.',
  'adductor magnus': 'Brings the thigh in towards the other leg; its back part helps extend the hip.',
  'gracilis': 'Brings the thigh in and helps bend the knee.',
  'sartorius': 'Bends the hip and knee and turns the thigh outwards, as when you sit cross-legged.',
  'pronator quadratus': 'Turns the palm down.',
  'abductor pollicis longus': 'Moves the thumb away from the palm.',
  'extensor pollicis longus': 'Straightens the thumb.',
  'abductor pollicis brevis': 'Moves the thumb away from the palm.',
  'flexor pollicis brevis': 'Bends the thumb.',
  'opponens pollicis': 'Brings the thumb across the palm to meet the fingers.',
  'adductor pollicis': 'Brings the thumb in towards the index finger, as in a key grip.',
  'abductor digiti minimi of hand': 'Moves the little finger away from the others.',
  'dorsal interossei of hand': 'Spread the fingers apart.',
  'palmar interossei of hand': 'Bring the fingers together.',
  'lumbricals of hand': 'Bend the knuckles while keeping the fingers straight.',
  'tibialis anterior': 'Lifts the front of the foot and turns the sole inwards.',
  'tibialis posterior': 'Points the foot, turns the sole inwards and supports the arch.',
  'fibularis longus': 'Turns the sole outwards and helps point the foot.',
  'fibularis brevis': 'Turns the sole outwards and helps point the foot.',
  'extensor digitorum longus': 'Lifts the toes and the front of the foot.',
  'extensor hallucis longus': 'Lifts the big toe and the front of the foot.',
  'flexor digitorum longus': 'Bends the toes and helps point the foot.',
  'flexor hallucis longus': 'Bends the big toe and helps push off when walking.',
  'popliteus': 'Turns the knee slightly so it can start to bend from fully straight.',
  'plantaris': 'Helps the calf point the foot; a small muscle.',
  'abductor hallucis': 'Moves the big toe away from the others and supports the arch.',
  'flexor digitorum brevis': 'Bends the toes.',
  'abductor digiti minimi of foot': 'Moves the little toe away from the others.',
  'extensor hallucis brevis': 'Lifts the big toe.',
});
const groupOf = muscle => Object.entries(MUSCLE_GROUPS).find(([, ms]) => ms.includes(muscle))?.[0] || null;
const SIDE = { L: 'left', R: 'right' };

/**
 * Every selectable structure: muscles on both sides (from the bundled muscle file) and bone segments.
 * Each: { id (mesh/segment name), name, layer: 'muscle'|'bone', region, group, side, kind }.
 */
export function structures({ boneSegments = Object.keys(BONE_NAMES), muscleMeshes = ALL_MUSCLE_MESHES } = {}) {
  const out = [];
  for (const id of muscleMeshes) {
    const [m, s] = id.split('|'); if (!MUSCLE_PARTS[m]) continue;
    out.push({ id, name: `${SIDE[s][0].toUpperCase() + SIDE[s].slice(1)} ${m}`, muscle: m, layer: 'muscle', region: MUSCLE_REGION[m] || 'other', group: groupOf(m), side: s, kind: 'reference' });
  }
  for (const id of boneSegments) if (BONE_NAMES[id]) out.push({ id, name: BONE_NAMES[id], layer: 'bone', region: boneRegion(id), group: null, side: /L$/.test(id) ? 'L' : /R$/.test(id) ? 'R' : null, kind: 'reference' });
  return out;
}
const boneRegion = id => (/^(head|neck)/.test(id) ? 'head and neck' : /^(torso|lumbar)/.test(id) ? 'trunk' : /pelvis/.test(id) ? 'pelvis and hip' : /humerus/.test(id) ? 'upper arm' : /forearm/.test(id) ? 'forearm' : /hand/.test(id) ? 'hand' : /femur/.test(id) ? 'thigh' : /shank/.test(id) ? 'lower leg' : /foot/.test(id) ? 'foot' : 'other');

// Everyday words people search with → anatomical names.
const SYNONYMS = Object.freeze({ quads: 'Quads', quadriceps: 'Quads', thigh: 'thigh', hamstring: 'Hamstrings', glute: 'Glutes', bum: 'Glutes', butt: 'Glutes', calf: 'Calves', chest: 'Chest', pec: 'pectoralis', lats: 'latissimus', traps: 'trapezius', delts: 'deltoid', shoulder: 'Shoulders', bicep: 'Biceps', tricep: 'Triceps', abs: 'Core', oblique: 'oblique', knee: 'knee', hip: 'hip', spine: 'spine', back: 'Back',
  // 17 Dec 2026, for the added muscles
  'hip flexor': ['psoas', 'iliacus'], groin: ['adductor', 'pectineus', 'gracilis'], shin: 'tibialis anterior', 'rotator cuff': ['supraspinatus', 'infraspinatus', 'subscapularis', 'teres minor'],
  neck: ['sternocleidomastoid', 'scalen', 'splenius'], 'it band': 'tensor fasciae latae', thumb: 'pollicis', 'big toe': 'hallucis', grip: 'flexor digitorum', peroneal: 'fibularis', serratus: 'serratus', forearm: 'Forearms' });
/**
 * Search structures by name, group, region or an everyday word. Missing structures come back separately, so a search
 * for "vastus intermedius" says it is not in the model instead of returning nothing.
 */
export function search(q, list = structures()) {
  const t = String(q || '').trim().toLowerCase(); if (!t) return { found: [], missing: [] };
  const syn = Object.entries(SYNONYMS).filter(([k]) => t.includes(k)).flatMap(([, v]) => [].concat(v).map(x => x.toLowerCase()));
  const terms = [t, ...syn];
  const found = list.filter(s => terms.some(x => s.name.toLowerCase().includes(x) || (s.group || '').toLowerCase() === x || s.region.includes(x) || (x === 'knee' && /femur|shank|vastus|rectus femoris|gastrocnemius|biceps femoris|semi/.test(s.id)) || (x === 'hip' && /pelvis|femur|glute/.test(s.id))));
  const missing = [...Object.values(MISSING_BY_REGION).flat(), ...Object.values(NOT_IN_MODEL).flat()].filter(m => terms.some(x => m.toLowerCase().includes(x)));
  return { found, missing: [...new Set(missing)] };
}

/**
 * What opens first, from the feature that opened the viewer. ctx:
 *   { feature: 'gym', muscles: ['Quads','Glutes'], exercise }   → the main target muscle, left side, muscles layer
 *   { feature: 'rehab', joint: 'knee'|'hip'|'elbow'|'shoulder'|'ankle', side: 'L'|'R' } → that joint's bones, isolated
 * Returns { select (structure id), isolate: [ids], layer, targets, title, label, kind, note, missing }.
 */
export function openFor(ctx = {}) {
  if (ctx.feature === 'rehab') {
    const side = ctx.side === 'R' ? 'R' : 'L', J = JOINT_BONES[ctx.joint] || JOINT_BONES.knee;
    const bones = J.bones(side);
    return { select: bones[0], isolate: bones, layer: 'bones', targets: null, focus: J.focus(side), zoom: J.zoom, title: `${SIDE[side][0].toUpperCase() + SIDE[side].slice(1)} ${J.name}`, label: `${SIDE[side]} ${J.name}`, kind: 'reference',
      note: 'Reference anatomy, not a scan of your joint. Your measured range stays in your rehab history.', missing: [] };
  }
  const groups = (ctx.muscles || []).filter(g => MUSCLE_GROUPS[g]);
  const main = groups[0] || null, first = main ? MUSCLE_GROUPS[main][0] : null;
  const targets = main ? { main: MUSCLE_GROUPS[main].flatMap(m => ['L', 'R'].map(s => meshName(m, s))), also: groups.slice(1).flatMap(g => MUSCLE_GROUPS[g]).flatMap(m => ['L', 'R'].map(s => meshName(m, s))) } : null;
  return { select: first ? meshName(first, 'L') : null, isolate: null, layer: 'combined', targets, focus: null, zoom: 1, title: main ? `${main}${ctx.exercise ? ` · ${ctx.exercise}` : ''}` : 'Body', label: first || 'body', kind: 'reference',
    note: 'The muscles this exercise usually works, from the exercise library. Not measured from your set.', missing: groups.flatMap(g => NOT_IN_MODEL[g] || []) };
}
// focus: the joint centre the camera looks at (skeleton3d solve joints, or a segment pivot W:<name>); zoom [J] framing only.
export const JOINT_BONES = Object.freeze({
  knee: { name: 'knee', bones: s => ['femur' + s, 'shank' + s], focus: s => 'knee' + s, zoom: 2.4 },
  hip: { name: 'hip', bones: s => ['pelvis', 'femur' + s], focus: s => 'hip' + s, zoom: 2.2 },
  ankle: { name: 'ankle', bones: s => ['shank' + s, 'foot' + s], focus: s => 'ankle' + s, zoom: 2.6 },
  elbow: { name: 'elbow', bones: s => ['humerus' + s, 'forearm' + s], focus: s => 'elbow' + s, zoom: 2.6 },
  shoulder: { name: 'shoulder', bones: s => ['humerus' + s, 'torso'], focus: s => 'shoulder' + s, zoom: 2.4 }, // the shoulder blade and collarbone are part of the torso segment
  wrist: { name: 'wrist', bones: s => ['forearm' + s, 'hand' + s], focus: s => 'wrist' + s, zoom: 3 },
  back: { name: 'lower back', bones: () => ['lumbar', 'pelvis'], focus: () => 'W:lumbar', zoom: 2 },
  neck: { name: 'neck', bones: () => ['neck', 'head'], focus: () => 'W:neck', zoom: 2.4 },
  upperBack: { name: 'upper back', bones: () => ['torso', 'neck'], focus: () => 'W:torso', zoom: 1.8 },
});
/** Rehab condition area (js/rehab.js CONDITIONS[].area) → the joint the viewer opens on. null: no joint view for it. */
export const AREA_JOINT = Object.freeze({ Knee: 'knee', Hip: 'hip', Pelvis: 'hip', Thigh: 'hip', 'Ankle & foot': 'ankle', Shin: 'ankle', Shoulder: 'shoulder',
  Elbow: 'elbow', 'Wrist & hand': 'wrist', 'Lower back': 'back', 'Upper back': 'upperBack', Neck: 'neck' });
export const areaJoint = area => AREA_JOINT[area] || null;

/** Average of a flat xyz Float32Array (rest-space mesh centre, for tap picking). */
export function centroid(pos) {
  const n = Math.floor((pos?.length || 0) / 3); if (!n) return null;
  let x = 0, y = 0, z = 0; for (let i = 0; i < n; i++) { x += pos[3 * i]; y += pos[3 * i + 1]; z += pos[3 * i + 2]; }
  return [x / n, y / n, z / n];
}
/**
 * Up to n points spread through a mesh (every k-th vertex), so a tap anywhere along a long bone or muscle finds it, not
 * only near its middle. [J] n = 16 keeps a whole-body tap check under a millisecond.
 */
export function samples(pos, n = 16) {
  const v = Math.floor((pos?.length || 0) / 3); if (!v) return [];
  const step = Math.max(1, Math.floor(v / n)), out = [];
  for (let i = 0; i < v && out.length < n; i += step) out.push([pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]]);
  return out;
}
/** Apply a column-major 4×4 (skeleton3d finishPose mats) to a point. */
export const applyMat = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];

/** The three progressive panels for a structure: "What it does", "My progress", "What can I do?". */
export function infoFor(id, { S = {}, lib = {} } = {}) {
  const st = structures().find(s => s.id === id); if (!st) return null;
  const facts = st.group ? GROUP_FACTS[st.group] : null;
  const progress = st.group ? groupProgress(S, lib, st.group) : null;
  return {
    id, name: st.name, kind: KINDS.reference, layer: st.layer, region: st.region,
    does: st.layer === 'bone' ? 'Part of the skeleton your muscles pull on.' : facts?.does || MUSCLE_FACTS[st.muscle] || null,
    review: REVIEW.status,
    progress: progress ? (progress.sets ? `${progress.sets} logged set${progress.sets === 1 ? '' : 's'} for ${st.group} in the last 28 days (the whole group, not this one muscle).` : `No sets logged for ${st.group} in the last 28 days.`) : null,
    todo: facts ? facts.exercises : [],
  };
}
/** Sets logged in the last 28 days for exercises whose library MAIN muscle is this group (training-group total). */
export function groupProgress(S, lib, group, now = Date.now()) {
  let sets = 0;
  for (const s of S.sessions || []) if (s && !s.demo && now - s.at < 28 * 864e5 && (lib[s.ex]?.muscles || [])[0] === group) sets++;
  return { group, sets };
}

/** Pick the structure nearest a tap from projected centres: [{ id, x, y, depth }]. Within maxPx (44 pt targets). */
export function pick(centres, x, y, { maxPx = 44 } = {}) {
  let best = null;
  for (const c of centres || []) { const d = Math.hypot(c.x - x, c.y - y); if (d <= maxPx && (!best || d < best.d - 4 || (Math.abs(d - best.d) <= 4 && c.depth < best.depth))) best = { ...c, d }; }
  return best?.id || null;
}

/**
 * Coverage table for the report (§6): every muscle named in the brief's list, with its status in the bundled files.
 * named: we have a name; selectable: a mesh exists in the file; rigged: it follows the skeleton; educational: shown as
 * reference only; missing: not in BodyParts3D 4.0 as bundled; unlicensed: none (BodyParts3D is CC BY 4.0).
 */
export function coverage(meshNames = ALL_MUSCLE_MESHES) {
  const inv = muscleInventory(meshNames), have = new Set(meshNames.map(n => n.split('|')[0]));
  const rows = [];
  for (const m of Object.keys(MUSCLE_PARTS)) rows.push({ muscle: m, region: MUSCLE_REGION[m], named: true, selectable: have.has(m), bothSides: meshNames.includes(meshName(m, 'L')) && meshNames.includes(meshName(m, 'R')), rigged: have.has(m), educationalOnly: true, missing: false, licence: 'CC BY 4.0' });
  for (const [region, ms] of Object.entries(MISSING_BY_REGION)) for (const m of ms) rows.push({ muscle: m, region, named: true, selectable: false, bothSides: false, rigged: false, educationalOnly: false, missing: true, licence: null });
  for (const m of Object.values(NOT_IN_MODEL).flat()) if (!rows.some(r => r.muscle === m)) rows.push({ muscle: m, region: 'trunk', named: true, selectable: false, bothSides: false, rigged: false, educationalOnly: false, missing: true, licence: null });
  return { rows, inventory: inv, complete: inv.fullAnatomy };
}
// Deep muscles the brief names, so the coverage table answers them directly.
export const BRIEF_DEEP = Object.freeze(['vastus intermedius', 'gluteus minimus', 'pectoralis minor', 'supraspinatus', 'subscapularis', 'teres minor']);
