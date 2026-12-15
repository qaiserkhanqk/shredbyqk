// Muscle overlay for the 3D replay (anatomy brief, 15 Dec 2026). Display only: it shows which muscles the exercise
// trains, taken from the exercise library's own muscle list (js/library.js, "first entry is the main target"). It is
// not measured from the set: no EMG, no activation, no load. Behind the anatomyViewer switch, like the skeleton.
//
// Meshes: BodyParts3D 4.0 "is-a" set (isa_BP3D_4.0_obj_99.zip), the same body and the same licence as the bones
// (CC BY 4.0, Database Center for Life Science), so the muscles sit on the bones without refitting. Built by
// tools/build-muscles.mjs into models/skeleton/muscles-<lod>.glb; the modification record is MODIFICATIONS.md item 9.
//
// Which muscles make up each library group is anatomy, not a threshold: the group definitions below follow the
// Foundational Model of Anatomy (FMA) names BodyParts3D carries (e.g. quadriceps femoris = rectus femoris + vastus
// lateralis, medialis and intermedius). Deep muscles fully hidden under others (vastus intermedius, gluteus minimus,
// pectoralis minor, the deep rotator cuff) are left out of the drawing only, because they can't be seen.
//
// Not in BodyParts3D 4.0, so not drawn (checked against isa_element_parts.txt, 15 Dec 2026): latissimus dorsi,
// rectus abdominis, internal oblique, transversus abdominis. The viewer says so when the exercise trains Back or Core.

/** Library muscle group → the BodyParts3D muscles drawn for it. ids are the right side; the left is the same id + 'M'. */
export const MUSCLE_GROUPS = Object.freeze({
  Chest: ['sternocostal part of pectoralis major', 'clavicular part of pectoralis major', 'abdominal part of pectoralis major'],
  Back: ['descending part of trapezius', 'transverse part of trapezius', 'ascending part of trapezius', 'rhomboid major', 'rhomboid minor',
    'teres major', 'iliocostalis lumborum', 'iliocostalis thoracis', 'longissimus thoracis'],
  Shoulders: ['clavicular part of deltoid', 'acromial part of deltoid', 'spinal part of deltoid', 'infraspinatus muscle'],
  Biceps: ['long head of biceps brachii', 'short head of biceps brachii', 'brachialis'],
  Triceps: ['long head of triceps brachii', 'lateral head of triceps brachii', 'medial head of triceps brachii'],
  Forearms: ['brachioradialis', 'flexor carpi radialis', 'palmaris longus', 'humeral head of flexor carpi ulnaris', 'extensor carpi radialis longus',
    'extensor carpi radialis brevis', 'extensor digitorum'],
  Quads: ['rectus femoris', 'vastus lateralis', 'vastus medialis'],
  Hamstrings: ['long head of biceps femoris', 'short head of biceps femoris', 'semitendinosus', 'semimembranosus'],
  Glutes: ['gluteus maximus', 'gluteus medius'],
  Calves: ['lateral head of gastrocnemius', 'medial head of gastrocnemius', 'soleus'],
  Core: ['external oblique'],
});

/** Muscles the library names but BodyParts3D 4.0 has no mesh for. */
export const NOT_IN_MODEL = Object.freeze({ Back: ['latissimus dorsi'], Core: ['rectus abdominis', 'internal oblique', 'transversus abdominis'] });

/**
 * Each muscle: BodyParts3D element file (right side) and the rig segments it may follow. A vertex follows the nearest of
 * those segments, blended with the second nearest near a joint (tools/build-muscles.mjs weights), so a muscle that
 * crosses a joint bends with it instead of tearing. Side-specific segments are written without L/R.
 */
export const MUSCLE_PARTS = Object.freeze({
  'sternocostal part of pectoralis major': { fj: 'FJ1464', segs: ['torso', 'humerus'] },
  'clavicular part of pectoralis major': { fj: 'FJ1447', segs: ['torso', 'humerus'] },
  'abdominal part of pectoralis major': { fj: 'FJ1446', segs: ['torso', 'humerus'] },
  'descending part of trapezius': { fj: 'FJ1521', segs: ['torso', 'neck'] },
  'transverse part of trapezius': { fj: 'FJ1554', segs: ['torso'] },
  'ascending part of trapezius': { fj: 'FJ1520', segs: ['torso'] },
  'rhomboid major': { fj: 'FJ1536', segs: ['torso'] },
  'rhomboid minor': { fj: 'FJ1537', segs: ['torso'] },
  'teres major': { fj: 'FJ1507', segs: ['torso', 'humerus'] },
  'iliocostalis lumborum': { fj: 'FJ1527', segs: ['torso', 'lumbar', 'pelvis'] },
  'iliocostalis thoracis': { fj: 'FJ1528', segs: ['torso', 'lumbar'] },
  'longissimus thoracis': { fj: 'FJ1535', segs: ['torso', 'lumbar', 'pelvis'] },
  'clavicular part of deltoid': { fj: 'FJ1468', segs: ['torso', 'humerus'] },
  'acromial part of deltoid': { fj: 'FJ1467', segs: ['torso', 'humerus'] },
  'spinal part of deltoid': { fj: 'FJ1513', segs: ['torso', 'humerus'] },
  'infraspinatus muscle': { fj: 'FJ1500', segs: ['torso', 'humerus'] },
  'long head of biceps brachii': { fj: 'FJ1478', segs: ['torso', 'humerus', 'forearm'] },
  'short head of biceps brachii': { fj: 'FJ1512', segs: ['torso', 'humerus', 'forearm'] },
  'brachialis': { fj: 'FJ1486', segs: ['humerus', 'forearm'] },
  'long head of triceps brachii': { fj: 'FJ1479', segs: ['torso', 'humerus', 'forearm'] },
  'lateral head of triceps brachii': { fj: 'FJ1477', segs: ['humerus', 'forearm'] },
  'medial head of triceps brachii': { fj: 'FJ1480', segs: ['humerus', 'forearm'] },
  'brachioradialis': { fj: 'FJ1487', segs: ['humerus', 'forearm'] },
  'flexor carpi radialis': { fj: 'FJ1496', segs: ['humerus', 'forearm', 'hand'] },
  'palmaris longus': { fj: 'FJ1502', segs: ['humerus', 'forearm', 'hand'] },
  'humeral head of flexor carpi ulnaris': { fj: 'FJ1473', segs: ['humerus', 'forearm', 'hand'] },
  'extensor carpi radialis longus': { fj: 'FJ1490', segs: ['humerus', 'forearm', 'hand'] },
  'extensor carpi radialis brevis': { fj: 'FJ1489', segs: ['humerus', 'forearm', 'hand'] },
  'extensor digitorum': { fj: 'FJ1492', segs: ['humerus', 'forearm', 'hand'] },
  'rectus femoris': { fj: 'FJ1433', segs: ['pelvis', 'femur', 'shank'] },
  'vastus lateralis': { fj: 'FJ1442', segs: ['femur', 'shank'] },
  'vastus medialis': { fj: 'FJ1443', segs: ['femur', 'shank'] },
  'long head of biceps femoris': { fj: 'FJ1395', segs: ['pelvis', 'femur', 'shank'] },
  'short head of biceps femoris': { fj: 'FJ1444', segs: ['femur', 'shank'] },
  'semitendinosus': { fj: 'FJ1436', segs: ['pelvis', 'femur', 'shank'] },
  'semimembranosus': { fj: 'FJ1435', segs: ['pelvis', 'femur', 'shank'] },
  'gluteus maximus': { fj: 'FJ1418', segs: ['pelvis', 'femur'] },
  'gluteus medius': { fj: 'FJ1419', segs: ['pelvis', 'femur'] },
  'lateral head of gastrocnemius': { fj: 'FJ1394', segs: ['femur', 'shank'] },
  'medial head of gastrocnemius': { fj: 'FJ1397', segs: ['femur', 'shank'] },
  'soleus': { fj: 'FJ1437', segs: ['shank', 'foot'] },
  'external oblique': { fj: 'FJ1452', segs: ['torso', 'lumbar', 'pelvis'] },
});

const MIDLINE = new Set(['torso', 'lumbar', 'pelvis', 'neck', 'head']);
/** Rig segment names for one side of a muscle: 'femur' → 'femurL'; midline segments stay as they are. */
export const sideSegs = (segs, side) => segs.map(s => (MIDLINE.has(s) ? s : s + side));
/** GLB mesh name of one muscle on one side, e.g. 'rectus femoris|L'. */
export const meshName = (muscle, side) => `${muscle}|${side}`;

/**
 * Which muscles to draw for an exercise. muscles: the library's list, main target first (e.g. ['Quads', 'Glutes']).
 * Returns { main: [mesh names], also: [mesh names], groups: {main, also}, missing: [muscle names not in the model] }.
 * 'Full body' draws every group as main. Unknown groups are ignored.
 */
export function musclesFor(muscles = []) {
  const list = (Array.isArray(muscles) ? muscles : [muscles]).filter(Boolean);
  const groups = list.includes('Full body') ? Object.keys(MUSCLE_GROUPS) : list.filter(g => MUSCLE_GROUPS[g]);
  const main = groups.slice(0, list.includes('Full body') ? groups.length : 1), also = groups.filter(g => !main.includes(g));
  const meshes = gs => gs.flatMap(g => MUSCLE_GROUPS[g]).flatMap(m => ['L', 'R'].map(s => meshName(m, s)));
  return { main: meshes(main), also: meshes(also), groups: { main, also }, missing: groups.flatMap(g => NOT_IN_MODEL[g] || []) };
}

/** Line for under the viewer. Plain words; says where the list comes from and what isn't drawn. */
export function muscleNote(pick) {
  if (!pick || !pick.groups.main.length) return '';
  const g = pick.groups;
  let s = `Main: ${g.main.join(', ')}${g.also.length ? `. Also: ${g.also.join(', ')}` : ''}. These are the muscles this exercise usually works, from the exercise library. Not measured from your set.`;
  if (pick.missing.length) s += ` Not drawn (not in the 3D model): ${pick.missing.join(', ')}.`;
  return s;
}

export const MUSCLES_URL = lod => `models/skeleton/muscles-${lod || 'high'}.glb`;

/** Load the muscle meshes for a detail level. Only fetched when someone turns the overlay on. */
export async function loadMuscles({ fetchFn = globalThis.fetch, base = '', lod = 'high', parse }) {
  const r = await fetchFn(base + MUSCLES_URL(lod));
  if (!r.ok) throw new Error(`Muscles not available (${r.status}).`);
  return parse(await r.arrayBuffer());
}
