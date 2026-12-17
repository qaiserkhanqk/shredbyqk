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
// lateralis, medialis and intermedius). 17 Dec 2026: the deep members (vastus intermedius, gluteus minimus, the rest of
// the rotator cuff, the deep forearm muscles) are now drawn too; the anatomy viewer's see-through setting shows them.
//
// Not in BodyParts3D 4.0, so not drawn (checked against isa_element_parts.txt, 15 Dec 2026): latissimus dorsi,
// rectus abdominis, internal oblique, transversus abdominis. The viewer says so when the exercise trains Back or Core.

/** Library muscle group → the BodyParts3D muscles drawn for it. ids are the right side; the left is the same id + 'M'. */
export const MUSCLE_GROUPS = Object.freeze({
  Chest: ['sternocostal part of pectoralis major', 'clavicular part of pectoralis major', 'abdominal part of pectoralis major'],
  Back: ['descending part of trapezius', 'transverse part of trapezius', 'ascending part of trapezius', 'rhomboid major', 'rhomboid minor',
    'teres major', 'iliocostalis lumborum', 'iliocostalis thoracis', 'longissimus thoracis'],
  Shoulders: ['clavicular part of deltoid', 'acromial part of deltoid', 'spinal part of deltoid', 'infraspinatus muscle',
    'supraspinatus', 'subscapularis', 'teres minor'],
  Biceps: ['long head of biceps brachii', 'short head of biceps brachii', 'brachialis'],
  Triceps: ['long head of triceps brachii', 'lateral head of triceps brachii', 'medial head of triceps brachii'],
  Forearms: ['brachioradialis', 'flexor carpi radialis', 'palmaris longus', 'humeral head of flexor carpi ulnaris', 'extensor carpi radialis longus',
    'extensor carpi radialis brevis', 'extensor digitorum', 'flexor digitorum superficialis', 'flexor digitorum profundus', 'flexor pollicis longus',
    'extensor carpi ulnaris', 'pronator teres', 'supinator'],
  Quads: ['rectus femoris', 'vastus lateralis', 'vastus medialis', 'vastus intermedius'],
  Hamstrings: ['long head of biceps femoris', 'short head of biceps femoris', 'semitendinosus', 'semimembranosus'],
  Glutes: ['gluteus maximus', 'gluteus medius', 'gluteus minimus'],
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
  // Added 17 Dec 2026 from the same BodyParts3D 4.0 is-a archive (QK: fill head/neck, trunk, hip, hands and feet).
  // capScale [J]: share of the per-muscle triangle cap, so 55 more muscles stay inside the 3.5 MB high budget
  // (docs/anatomy/asset-register.md): 0.5 large surface muscles, 0.35 deep or small ones, 0.25 hand and foot muscles.
  'sternocleidomastoid': { fj: 'FJ1595', fjL: 'FJ1573', segs: ['neck', 'head', 'torso'], capScale: 0.5 },
  'scalenus anterior': { fj: 'FJ1592', fjL: 'FJ1570', segs: ['neck', 'torso'], capScale: 0.35 },
  'scalenus medius': { fj: 'FJ1593', fjL: 'FJ1571', segs: ['neck', 'torso'], capScale: 0.35 },
  'scalenus posterior': { fj: 'FJ1594', fjL: 'FJ1572', segs: ['neck', 'torso'], capScale: 0.35 },
  'splenius capitis': { fj: 'FJ1545', segs: ['neck', 'head', 'torso'], capScale: 0.35 },
  'levator scapulae': { fj: 'FJ1532', segs: ['neck', 'torso'], capScale: 0.35 },
  'serratus anterior': { fj: 'FJ1459', segs: ['torso'], capScale: 0.5 },
  'pectoralis minor': { fj: 'FJ1456', segs: ['torso'], capScale: 0.35 },
  'supraspinatus': { fj: 'FJ1506', segs: ['torso', 'humerus'], capScale: 0.35 },
  'subscapularis': { fj: 'FJ1504', segs: ['torso', 'humerus'], capScale: 0.35 },
  'teres minor': { fj: 'FJ1508', segs: ['torso', 'humerus'], capScale: 0.35 },
  'coracobrachialis': { fj: 'FJ1488', segs: ['torso', 'humerus'], capScale: 0.35 },
  'psoas major': { fj: 'FJ1431', segs: ['lumbar', 'pelvis', 'femur'], capScale: 0.5 },
  'iliacus': { fj: 'FJ1422', segs: ['pelvis', 'femur'], capScale: 0.5 },
  'gluteus minimus': { fj: 'FJ1420', segs: ['pelvis', 'femur'], capScale: 0.5 },
  'tensor fasciae latae': { fj: 'FJ1438', segs: ['pelvis', 'femur'], capScale: 0.5 },
  'piriformis': { fj: 'FJ1428', segs: ['pelvis', 'femur'], capScale: 0.35 },
  'obturator internus': { fj: 'FJ1426', segs: ['pelvis', 'femur'], capScale: 0.35 },
  'quadratus femoris': { fj: 'FJ1432', segs: ['pelvis', 'femur'], capScale: 0.35 },
  'pectineus': { fj: 'FJ1427', segs: ['pelvis', 'femur'], capScale: 0.35 },
  'adductor longus': { fj: 'FJ1402', segs: ['pelvis', 'femur'], capScale: 0.5 },
  'adductor brevis': { fj: 'FJ1401', segs: ['pelvis', 'femur'], capScale: 0.35 },
  'adductor magnus': { fj: 'FJ1403', segs: ['pelvis', 'femur'], capScale: 0.5 },
  'gracilis': { fj: 'FJ1421', segs: ['pelvis', 'femur', 'shank'], capScale: 0.5 },
  'sartorius': { fj: 'FJ1434', segs: ['pelvis', 'femur', 'shank'], capScale: 0.5 },
  'vastus intermedius': { fj: 'FJ1441', segs: ['femur', 'shank'], capScale: 0.5 },
  'pronator teres': { fj: ['FJ1474', 'FJ1516'], segs: ['humerus', 'forearm'], capScale: 0.35 },
  'supinator': { fj: 'FJ1505', segs: ['humerus', 'forearm'], capScale: 0.35 },
  'pronator quadratus': { fj: 'FJ1503', segs: ['forearm'], capScale: 0.35 },
  'flexor digitorum superficialis': { fj: ['FJ1475', 'FJ1499'], segs: ['humerus', 'forearm', 'hand'], capScale: 0.5 },
  'flexor digitorum profundus': { fj: 'FJ1497', segs: ['forearm', 'hand'], capScale: 0.35 },
  'flexor pollicis longus': { fj: 'FJ1498', segs: ['forearm', 'hand'], capScale: 0.35 },
  'extensor carpi ulnaris': { fj: ['FJ1472', 'FJ1517'], segs: ['humerus', 'forearm', 'hand'], capScale: 0.35 },
  'abductor pollicis longus': { fj: 'FJ1484', segs: ['forearm', 'hand'], capScale: 0.35 },
  'extensor pollicis longus': { fj: 'FJ1495', segs: ['forearm', 'hand'], capScale: 0.35 },
  'abductor pollicis brevis': { fj: 'FJ1483', segs: ['hand'], capScale: 0.25 },
  // isa_element_parts.txt labels FJ1469M "right", but its geometry sits on the body's left (+X); placed by geometry
  // (tools side check, 17 Dec 2026), so the usual pairing applies.
  'flexor pollicis brevis': { fj: 'FJ1469', segs: ['hand'], capScale: 0.25 },
  'opponens pollicis': { fj: 'FJ1501', segs: ['hand'], capScale: 0.25 },
  'adductor pollicis': { fj: ['FJ1481', 'FJ1515'], segs: ['hand'], capScale: 0.25 },
  'abductor digiti minimi of hand': { fj: 'FJ1466', segs: ['hand'], capScale: 0.25 },
  'dorsal interossei of hand': { fj: 'FJ1509', segs: ['hand'], capScale: 0.25 },
  'palmar interossei of hand': { fj: 'FJ1511', segs: ['hand'], capScale: 0.25 },
  'lumbricals of hand': { fj: 'FJ1510', segs: ['hand'], capScale: 0.25 },
  'tibialis anterior': { fj: 'FJ1439', segs: ['shank', 'foot'], capScale: 0.5 },
  'tibialis posterior': { fj: 'FJ1440', segs: ['shank', 'foot'], capScale: 0.35 },
  'fibularis longus': { fj: 'FJ1410', segs: ['shank', 'foot'], capScale: 0.35 },
  'fibularis brevis': { fj: 'FJ1409', segs: ['shank', 'foot'], capScale: 0.35 },
  'extensor digitorum longus': { fj: 'FJ1406', segs: ['shank', 'foot'], capScale: 0.35 },
  'extensor hallucis longus': { fj: 'FJ1408', segs: ['shank', 'foot'], capScale: 0.35 },
  'flexor digitorum longus': { fj: 'FJ1414', segs: ['shank', 'foot'], capScale: 0.35 },
  'flexor hallucis longus': { fj: 'FJ1415', segs: ['shank', 'foot'], capScale: 0.35 },
  'popliteus': { fj: 'FJ1430', segs: ['femur', 'shank'], capScale: 0.35 },
  'plantaris': { fj: 'FJ1429', segs: ['femur', 'shank', 'foot'], capScale: 0.35 },
  'abductor hallucis': { fj: 'FJ1400', segs: ['foot'], capScale: 0.25 },
  'flexor digitorum brevis': { fj: 'FJ1413', segs: ['foot'], capScale: 0.25 },
  'abductor digiti minimi of foot': { fj: 'FJ1390', segs: ['foot'], capScale: 0.25 },
  'extensor hallucis brevis': { fj: 'FJ1407', segs: ['foot'], capScale: 0.25 },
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

/* ---------------- Whole-body inventory (QK master brief rev 3, 17 Dec 2026) ---------------- */
// The default view draws every muscle mesh in the file in one neutral colour, independent of the exercise. This is
// the region check the brief asks for: which body regions have muscle meshes on both sides. A region with none stays
// missing and the "full anatomy" gate stays failed until real BodyParts3D meshes fill it. Nothing is invented.
export const REQUIRED_REGIONS = Object.freeze(['head and neck', 'trunk', 'pelvis and hip', 'shoulder girdle', 'upper arm', 'forearm', 'hand', 'thigh', 'lower leg', 'foot']);
export const MUSCLE_REGION = Object.freeze({
  'sternocostal part of pectoralis major': 'trunk', 'clavicular part of pectoralis major': 'trunk', 'abdominal part of pectoralis major': 'trunk',
  'descending part of trapezius': 'shoulder girdle', 'transverse part of trapezius': 'shoulder girdle', 'ascending part of trapezius': 'shoulder girdle',
  'rhomboid major': 'shoulder girdle', 'rhomboid minor': 'shoulder girdle', 'teres major': 'shoulder girdle', 'infraspinatus muscle': 'shoulder girdle',
  'clavicular part of deltoid': 'shoulder girdle', 'acromial part of deltoid': 'shoulder girdle', 'spinal part of deltoid': 'shoulder girdle',
  'iliocostalis lumborum': 'trunk', 'iliocostalis thoracis': 'trunk', 'longissimus thoracis': 'trunk', 'external oblique': 'trunk',
  'long head of biceps brachii': 'upper arm', 'short head of biceps brachii': 'upper arm', 'brachialis': 'upper arm',
  'long head of triceps brachii': 'upper arm', 'lateral head of triceps brachii': 'upper arm', 'medial head of triceps brachii': 'upper arm',
  'brachioradialis': 'forearm', 'flexor carpi radialis': 'forearm', 'palmaris longus': 'forearm', 'humeral head of flexor carpi ulnaris': 'forearm',
  'extensor carpi radialis longus': 'forearm', 'extensor carpi radialis brevis': 'forearm', 'extensor digitorum': 'forearm',
  'rectus femoris': 'thigh', 'vastus lateralis': 'thigh', 'vastus medialis': 'thigh', 'long head of biceps femoris': 'thigh', 'short head of biceps femoris': 'thigh',
  'semitendinosus': 'thigh', 'semimembranosus': 'thigh', 'gluteus maximus': 'pelvis and hip', 'gluteus medius': 'pelvis and hip',
  'lateral head of gastrocnemius': 'lower leg', 'medial head of gastrocnemius': 'lower leg', 'soleus': 'lower leg',
  // 17 Dec 2026 additions
  'sternocleidomastoid': 'head and neck', 'scalenus anterior': 'head and neck', 'scalenus medius': 'head and neck', 'scalenus posterior': 'head and neck',
  'splenius capitis': 'head and neck', 'levator scapulae': 'shoulder girdle', 'serratus anterior': 'trunk', 'pectoralis minor': 'shoulder girdle',
  'supraspinatus': 'shoulder girdle', 'subscapularis': 'shoulder girdle', 'teres minor': 'shoulder girdle', 'coracobrachialis': 'upper arm',
  'psoas major': 'pelvis and hip', 'iliacus': 'pelvis and hip', 'gluteus minimus': 'pelvis and hip', 'tensor fasciae latae': 'pelvis and hip',
  'piriformis': 'pelvis and hip', 'obturator internus': 'pelvis and hip', 'quadratus femoris': 'pelvis and hip',
  'pectineus': 'thigh', 'adductor longus': 'thigh', 'adductor brevis': 'thigh', 'adductor magnus': 'thigh', 'gracilis': 'thigh', 'sartorius': 'thigh', 'vastus intermedius': 'thigh',
  'pronator teres': 'forearm', 'supinator': 'forearm', 'pronator quadratus': 'forearm', 'flexor digitorum superficialis': 'forearm',
  'flexor digitorum profundus': 'forearm', 'flexor pollicis longus': 'forearm', 'extensor carpi ulnaris': 'forearm', 'abductor pollicis longus': 'forearm', 'extensor pollicis longus': 'forearm',
  'abductor pollicis brevis': 'hand', 'flexor pollicis brevis': 'hand', 'opponens pollicis': 'hand', 'adductor pollicis': 'hand', 'abductor digiti minimi of hand': 'hand',
  'dorsal interossei of hand': 'hand', 'palmar interossei of hand': 'hand', 'lumbricals of hand': 'hand',
  'tibialis anterior': 'lower leg', 'tibialis posterior': 'lower leg', 'fibularis longus': 'lower leg', 'fibularis brevis': 'lower leg', 'extensor digitorum longus': 'lower leg',
  'extensor hallucis longus': 'lower leg', 'flexor digitorum longus': 'lower leg', 'flexor hallucis longus': 'lower leg', 'popliteus': 'lower leg', 'plantaris': 'lower leg',
  'abductor hallucis': 'foot', 'flexor digitorum brevis': 'foot', 'abductor digiti minimi of foot': 'foot', 'extensor hallucis brevis': 'foot',
});
/** Notable muscles each region still lacks in the bundled file (checked against BodyParts3D 4.0 names, 17 Dec 2026). */
export const MISSING_BY_REGION = Object.freeze({
  // 17 Dec 2026: rechecked after adding 55 muscles. These have no mesh in BodyParts3D 4.0 (latissimus dorsi, rectus
  // abdominis, internal oblique, transversus abdominis, masseter, temporalis, multifidus, quadratus lumborum) or were not
  // added yet (face; remaining deep hip rotators; small foot muscles: quadratus plantae, lumbricals and interossei of the foot).
  'head and neck': ['muscles of the face and jaw'],
  trunk: ['latissimus dorsi', 'rectus abdominis', 'internal oblique', 'transversus abdominis', 'deep spinal muscles (multifidus, quadratus lumborum)'],
  'pelvis and hip': ['gemelli and obturator externus'],
  'shoulder girdle': [],
  'upper arm': [],
  forearm: [],
  hand: [],
  thigh: [],
  'lower leg': [],
  foot: ['quadratus plantae, lumbricals and interossei of the foot'],
});
/**
 * Inventory of muscle mesh names ('muscle|L'): per region, the muscles on each side; which regions have none; whether
 * every left mesh has its right; and the full-anatomy gate (passes only when every required region is present on both
 * sides and nothing listed as missing remains).
 */
export function muscleInventory(names) {
  const by = Object.fromEntries(REQUIRED_REGIONS.map(r => [r, { L: [], R: [] }])), unknown = [];
  for (const n of names || []) {
    const [m, s] = String(n).split('|'), r = MUSCLE_REGION[m];
    if (!r || !by[r] || !['L', 'R'].includes(s)) { unknown.push(n); continue; }
    by[r][s].push(m);
  }
  const sides = REQUIRED_REGIONS.every(r => [...by[r].L].sort().join() === [...by[r].R].sort().join());
  const empty = REQUIRED_REGIONS.filter(r => !by[r].L.length || !by[r].R.length);
  const partial = REQUIRED_REGIONS.filter(r => !empty.includes(r) && MISSING_BY_REGION[r]?.length);
  return { regions: by, empty, partial, bothSides: sides, unknown, meshes: (names || []).length, fullAnatomy: !empty.length && !partial.length && sides && !unknown.length };
}
/** Every muscle mesh name in the file, for the neutral whole-body layer. */
export const ALL_MUSCLE_MESHES = Object.freeze(Object.keys(MUSCLE_PARTS).flatMap(m => ['L', 'R'].map(s => meshName(m, s))));
