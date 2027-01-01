// Skin check: pixel scores on synthetic faces, light/pose checks, trend, skin-type suggestion, recommendations,
// "see a doctor", ingredient checker, the shared beauty modules and cycle labels. Run: node tests/skincheck.test.mjs
import * as K from '../js/skincheck.js';
import * as C from '../js/skincare.js';
import * as BP from '../js/beauty/profile.js';
import * as PT from '../js/beauty/patterns.js';
import * as EV from '../js/beauty/evidence.js';
import { skinCycleTags } from '../js/cycle/skintags.js';
import { faceImage, faceLandmarks, disc } from './fixtures/skinface.mjs';

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? '  — ' + detail : ''}`); };
const lm = faceLandmarks(), run = opts => K.analyseFace(faceImage(opts), lm), sc = (r, z, s) => r.zones[z].scores[s];

/* ---- Pixel scores ---- */
const flat = run({}), noisy = run({ noise: 4 });
check('flat skin: every sign near zero in every zone', Object.values(flat.zones).every(z => z.scores && Object.values(z.scores).every(v => v == null || v <= 5)), JSON.stringify(flat.zones.cheekL.scores));
check('all seven zones found, eyes/brows/lips cut out (enough skin pixels each)', K.ZONES.every(z => flat.zones[z.id]?.pixels >= K.MIN_PIXELS));
// 25 Dec 2026, deliberate change (Digital Twin brief, requirement 16; cases in tests/tw-skin.test.mjs). This check used
// to want camera noise (SD 4) to read as "clearly higher" texture (>= 20). Noise is not skin: a grainy picture's texture
// is now not read at all (null, listed in `unread`). Real fine detail painted on a clean picture must still read higher.
const lined = run({ paint: set => { for (let y = 120; y < 480; y += 8) for (let x = 100; x < 380; x++) set(x, y, [182, 132, 112]); } });
check('flat image → texture near zero; a grainy picture → texture not read; real fine lines → clearly higher', sc(flat, 'cheekL', 'texture') <= 2 && sc(noisy, 'cheekL', 'texture') === null && noisy.zones.cheekL.unread.includes('texture') && sc(lined, 'cheekL', 'texture') >= 20, `${sc(flat, 'cheekL', 'texture')} ${sc(noisy, 'cheekL', 'texture')} ${sc(lined, 'cheekL', 'texture')}`);
const red = run({ paint: set => disc(set, 170, 340, 20, [225, 120, 115]) });
check('a red patch on the left cheek → higher redness there than on the right cheek', sc(red, 'cheekL', 'redness') >= 40 && sc(red, 'cheekR', 'redness') <= 5, `${sc(red, 'cheekL', 'redness')} ${sc(red, 'cheekR', 'redness')}`);
check('the red patch also shows as uneven tone', sc(red, 'cheekL', 'tone') > sc(flat, 'cheekL', 'tone') + 20);
const shine = run({ paint: set => { for (let i = 0; i < 30; i++) disc(set, 225 + (i % 5) * 8, 285 + Math.floor(i / 5) * 9, 2, [252, 245, 240]); } });
check('specular dots on the nose → higher shine on the nose only', sc(shine, 'nose', 'shine') >= 50 && sc(shine, 'forehead', 'shine') <= 5, `${sc(shine, 'nose', 'shine')}`);
const dots = run({ paint: set => { for (let i = 0; i < 12; i++) disc(set, 228 + (i % 4) * 9, 290 + Math.floor(i / 4) * 12, 1, [150, 105, 90]); } });
check('12 tiny dark dots on the nose → about 12 blackheads counted there', Math.abs(dots.zones.nose.counts.pores - 12) <= 2, JSON.stringify(dots.zones.nose.counts));
check('blackheads are only counted on forehead, nose and chin', !('pores' in dots.zones.cheekL.scores) && 'pores' in dots.zones.chin.scores);
const pimples = run({ paint: set => { for (const [x, y] of [[160, 320], [185, 350], [230, 450], [250, 470]]) disc(set, x, y, 3, [215, 115, 110]); } });
check('4 small red spots → 2 counted on the left cheek and 2 on the chin', pimples.zones.cheekL.counts.breakouts === 2 && pimples.zones.chin.counts.breakouts === 2 && pimples.zones.cheekR.counts.breakouts === 0, JSON.stringify([pimples.zones.cheekL.counts, pimples.zones.chin.counts]));
const spot = run({ paint: set => disc(set, 175, 340, 6, [160, 112, 95]) });
check('one darker brown patch → dark spots on that cheek, not a breakout', sc(spot, 'cheekL', 'spots') >= 25 && spot.zones.cheekL.counts.breakouts === 0 && sc(spot, 'cheekR', 'spots') === 0);
const eyes = run({ paint: set => { for (let y = 264; y < 300; y++) for (let x = 148; x < 210; x++) { set(x, y, [165, 120, 110]); set(x + 130, y, [165, 120, 110]); } } }); // the whole under-eye area darker
check('darker under both eyes → under-eye darkness scored', sc(eyes, 'underEyeL', 'underEye') >= 40 && sc(eyes, 'underEyeR', 'underEye') >= 40 && sc(flat, 'underEyeL', 'underEye') === 0);
const dim = run({ skin: [120, 90, 78] }), bright = run({ skin: [235, 190, 170] });
check('white balance by the face: the same flat face in dim or warm light still scores near zero', Object.values(dim.zones).every(z => Object.values(z.scores).every(v => v == null || v <= 5)) && Object.values(bright.zones).every(z => Object.values(z.scores).every(v => v == null || v <= 5)));
const big = K.analyseFace(faceImage({ w: 960, h: 1280, paint: set => disc(set, 340, 680, 40, [225, 120, 115]) }), faceLandmarks(960, 1280));
check('resolution-independent: a 2× photo gives the same redness reading', Math.abs(big.zones.cheekL.scores.redness - sc(red, 'cheekL', 'redness')) <= 10, `${big.zones.cheekL.scores.redness}`);
check('hair over the forehead (dark) is dropped by the skin gate, not read as dark spots', sc(run({ paint: set => { for (let y = 120; y < 175; y++) for (let x = 150; x < 330; x++) set(x, y, [35, 25, 20]); } }), 'forehead', 'spots') <= 5);
check('polygons come back in photo pixels for the overlay', flat.polygons.nose.length === 4 && flat.polygons.nose.every(p => p.x > 200 && p.x < 280));
check('level labels', K.level(10) === 'Barely visible' && K.level(30) === 'Slight' && K.level(60) === 'Noticeable' && K.level(90) === 'Very noticeable' && /Not enough/.test(K.level(null)));

/* ---- Skin-tone fairness (docs/skin-tone-fairness-2026-12-11.md) ---- */
// Monk Skin Tone scale reference colours (Monk 1 … 10), as an sRGB face colour with no camera exposure correction.
const MONK = ['f6ede4', 'f3e7db', 'f7ead0', 'eadaba', 'd7bd96', 'a07e56', '825c43', '604134', '3a312a', '292420'].map(h => [0, 2, 4].map(k => parseInt(h.slice(k, k + 2), 16)));
check('deep skin in good light is not "too dark" (Monk 8 and 9 faces pass the light check)', [7, 8].every(i => K.lightCheck(K.lightStats(faceImage({ skin: MONK[i] }), lm)).ok), JSON.stringify([7, 8].map(i => K.lightStats(faceImage({ skin: MONK[i] }), lm))));
check('very fair skin in good light is not "too bright" (L* 93, nothing clipped)', K.lightCheck({ L: 93, clipped: 0.01, crushed: 0, side: 0 }).ok);
check('a dark face with detail kept passes; lost shadow detail or L* under 20 is still too dark', K.lightCheck({ L: 25, clipped: 0, crushed: 0.02, side: 2 }).ok && K.lightCheck({ L: 25, clipped: 0, crushed: 0.2, side: 0 }).issues.some(i => i.id === 'dark') && K.lightCheck({ L: 15, clipped: 0, side: 0 }).issues.some(i => i.id === 'dark'));
check('uneven light is judged as a light ratio: a smaller L* gap on a darker face is still flagged', K.lightCheck({ L: 30, clipped: 0, crushed: 0, side: 7 }).issues.some(i => i.id === 'uneven') && K.lightCheck({ L: 62, clipped: 0, crushed: 0, side: 9 }).ok);
check('similar light uses light ratios too', K.similarLight({ L: 60, side: 0, warm: 10 }, { L: 66, side: 0, warm: 10 }) && !K.similarLight({ L: 25, side: 0, warm: 10 }, { L: 31, side: 0, warm: 10 }));
const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }, nxOf = rgb => K.noiseExcess(...rgb.map(lin));
const nxs = MONK.map(nxOf);
check('camera-noise correction: none for Monk 1–5, growing from Monk 7 to 10', nxs.slice(0, 5).every(n => n.L2 === 0 && n.a === 0) && nxs[6].L2 > 0 && nxs[6].L2 < nxs[7].L2 && nxs[7].L2 < nxs[8].L2 && nxs[8].L2 < nxs[9].L2, JSON.stringify(nxs.map(n => +n.L2.toFixed(2))));
const texOf = i => K.faceScores(K.analyseFace(faceImage({ skin: MONK[i], noise: 2 }), lm).zones).texture;
check('the same flat, slightly noisy face on Monk 9 skin no longer reads much more "texture" (was 55 vs 8 on Monk 5)', texOf(8) - texOf(4) <= 33 && texOf(4) <= 12, `${texOf(4)} ${texOf(8)}`);
check('a clean photo never gains texture from the correction (flat Monk 9 face, no noise)', K.faceScores(K.analyseFace(faceImage({ skin: MONK[8] }), lm).zones).texture <= 2);

/* ---- Light and pose ---- */
check('good light and a centred, level face pass', K.lightCheck(K.lightStats(faceImage(), lm)).ok && K.poseCheck(lm, 480, 640).ok);
check('too dark is flagged', K.lightCheck(K.lightStats(faceImage({ skin: [45, 32, 28] }), lm)).issues.some(i => i.id === 'dark'));
check('too bright / clipped is flagged', K.lightCheck(K.lightStats(faceImage({ skin: [255, 252, 250] }), lm)).issues.some(i => i.id === 'bright'));
const sideLit = faceImage({ paint: (set, w) => { for (let y = 100; y < 500; y++) for (let x = 240; x < 400; x++) set(x, y, [130, 95, 82]); } });
check('light from one side is flagged as uneven', K.lightCheck(K.lightStats(sideLit, lm)).issues.some(i => i.id === 'uneven'));
const far = faceLandmarks(480, 640).map(p => ({ x: 0.5 + (p.x - 0.5) * 0.5, y: 0.47 + (p.y - 0.47) * 0.5 }));
check('a small face → "come closer"', K.poseCheck(far, 480, 640).issues.some(i => i.id === 'far'));
const turned = lm.map((p, i) => i === 1 ? { ...p, x: p.x + 0.06 } : p);
check('nose off the middle → "look straight at the camera"', K.poseCheck(turned, 480, 640).issues.some(i => i.id === 'turn'));
const tilted = lm.map(p => ({ x: 0.5 + (p.x - 0.5) * Math.cos(0.25) - (p.y - 0.47) * Math.sin(0.25) * 640 / 480, y: 0.47 + (p.x - 0.5) * Math.sin(0.25) * 480 / 640 + (p.y - 0.47) * Math.cos(0.25) }));
check('a tilted head → "keep your head level"', K.poseCheck(tilted, 480, 640).issues.some(i => i.id === 'tilt'));
check('no face → not ok', !K.poseCheck(null, 480, 640).ok && !K.lightCheck(null).ok);

/* ---- Summary and trend ---- */
const z = r => Object.fromEntries(Object.entries(r.zones).map(([k, v]) => [k, { scores: v.scores, counts: v.counts }]));
check('summary names the noticeable signs and only the zones where they show', K.summary(red.zones).some(x => /^Redness: very noticeable .* on the cheek\.$/.test(x.text)), JSON.stringify(K.summary(red.zones)));
check('summary of a flat face: nothing stood out', /No visible sign stood out/.test(K.summary(flat.zones)[0].text));
const L1 = { L: 64, side: 0, warm: 18 };
const t1 = K.trend([{ at: 1, light: L1, zones: z(red) }, { at: 2, light: L1, zones: z(flat) }]);
check('trend: redness went down between two checks in the same light → "less visible"', t1.rows.find(r => r.id === 'redness').word === 'less visible');
const t2 = K.trend([{ at: 1, light: { L: 40, side: 0, warm: 18 }, zones: z(red) }, { at: 2, light: L1, zones: z(flat) }]);
check('trend: checks in different light are not compared', t2.prev === null && /different light/.test(t2.note));
check('trend: a check marked "light not ideal" is skipped', K.trend([{ at: 1, light: L1, zones: z(red) }, { at: 2, light: L1, lightOk: false, zones: z(flat) }]).prev === null);

/* ---- Skin type ---- */
const A = (feel, flaky, shine, pores, react) => ({ feel, flaky, shine, pores, react });
check('dry answers → suggested dry', C.suggestType(A('tight', 'often', 'no', 'barely', 'rarely')).type === 'dry');
check('oily answers → suggested oily', C.suggestType(A('all', 'rarely', 'all', 'cheeks', 'rarely')).type === 'oily');
check('T-zone answers → suggested combination', C.suggestType(A('tzone', 'sometimes', 'tzone', 'nose', 'rarely')).type === 'combination');
check('neutral answers → normal', C.suggestType(A('fine', 'rarely', 'no', 'barely', 'rarely')).type === 'normal');
check('"often stings" → sensitive; reasons listed', C.suggestType(A('fine', 'rarely', 'no', 'barely', 'often')).sensitive === true && C.suggestType(A('fine', 'rarely', 'no', 'barely', 'often')).why.length > 0);
// 19 Dec 2026, deliberate change (QK final brief §5: "questionnaire skin type separate"): the photo no longer tips the
// questionnaire's skin type. Was: camHint.type === 'combination' && camHint.why mentions the skin check.
const camHint = C.suggestType(A('fine', 'rarely', 'tzone', 'barely', 'rarely'), z(shine)), noCam = C.suggestType(A('fine', 'rarely', 'tzone', 'barely', 'rarely'));
check('skin type comes from the answers only: photo shine does not change it or appear in the reasons', camHint.type === noCam.type && !camHint.why.some(w => /skin check|photo|scan/.test(w)));
check('unanswered questions → no suggestion', C.suggestType({ feel: 'fine' }) === null);
const S0 = { profile: {} };
BP.setSkinAnswers(S0, A('tight', 'often', 'no', 'barely', 'rarely'), C.suggestType(A('tight', 'often', 'no', 'barely', 'rarely')));
check('profile: the suggestion is labelled suggested', BP.skinType(S0).source === 'suggested' && BP.skinType(S0).type === 'dry');
BP.chooseSkinType(S0, 'combination', true);
check('profile: the user\'s own choice overrides it', BP.skinType(S0).source === 'chosen' && BP.skinType(S0).type === 'combination' && BP.skinType(S0).sensitive);

/* ---- Recommendations ---- */
const conc = { ...C.concernsFrom(z(pimples)), ...C.concernsFrom(z(dots)), tone: 'your skin check showed uneven tone (60 out of 100)' };
const r1 = C.recommend({ type: 'oily', sensitive: false, typeWhy: ['x'], concerns: conc });
check('routine always has SPF 30+ (strong evidence), a gentle cleanser and a moisturiser for the type', r1.routine[0].id === 'spf' && r1.routine[0].level === 'strong' && r1.routine.some(x => x.id === 'cleanser') && /oil-free/.test(r1.routine.find(x => x.id === 'moisturiser').body));
// 23 Dec 2026: deliberate change. Azelaic acid is a medicine in the UAE, so it is no longer suggested; a pharmacist line replaces it.
check('red spots / dark dots → salicylic acid; tone → niacinamide/vitamin C; never azelaic acid', ['salicylic', 'niacinamide', 'vitaminC'].every(id => r1.ingredients.some(i => i.id === id)) && !r1.ingredients.some(i => i.id === 'azelaic') && r1.notes.some(n => /^A pharmacist or dermatologist can advise on/.test(n)), r1.ingredients.map(i => i.id).join());
check('a camera reading never leads to a medicine (no benzoyl peroxide, adapalene or azelaic acid); spots → "a pharmacist or dermatologist" note', !r1.ingredients.some(i => ['bpo', 'adapalene', 'azelaic'].includes(i.id)) && r1.notes.some(n => /pharmacist or dermatologist/.test(n)));
check('every suggestion shows why and a source', [...r1.routine, ...r1.ingredients].every(x => x.why?.length && x.sources?.length));
check('ranked by evidence: strong before limited', r1.ingredients.findIndex(i => i.level === 'strong') < r1.ingredients.findIndex(i => i.level === 'limited'));
const preg = C.recommend({ type: 'oily', concerns: conc, pregnant: true });
check('pregnant → no retinoids at all, and the app says why', !preg.ingredients.some(i => i.retinoid) && preg.notes.some(n => /pregnant/.test(n)));
check('pregnant → salicylic acid carries "check with your doctor or pharmacist"', preg.ingredients.filter(i => ['salicylic'].includes(i.id)).every(i => i.cautions.some(c => /doctor or pharmacist/.test(c))));
const teen = C.recommend({ type: 'oily', concerns: conc, minor: true });
check('under 18 → "check with a parent or carer" on every ingredient, no retinol', teen.ingredients.every(i => i.cautions.some(c => /parent or carer/.test(c))) && !teen.ingredients.some(i => i.id === 'retinol') && teen.notes.some(n => /parent or carer/.test(n)));
const sens = C.recommend({ type: 'dry', sensitive: true, concerns: {} });
check('dry + sensitive → ceramides, fragrance-free moisturiser, patch-test advice', sens.ingredients.some(i => i.id === 'ceramides') && /fragrance-free/.test(sens.routine.find(x => x.id === 'moisturiser').title) && sens.ingredients[0].cautions.some(c => /patch-test/.test(c)));
check('the closing line', C.ALWAYS === 'If something on your skin worries you, see a dermatologist.');

/* ---- Escalation ---- */
check('no worries ticked → no escalation', C.escalation({}).length === 0);
check('each worry → its own "see a dermatologist or doctor" line', C.WORRIES.every(w => C.escalation({ [w.id]: true }).length === 1 && /dermatologist|doctor/.test(C.escalation({ [w.id]: true })[0])));

/* ---- Ingredient checker ---- */
const inci = 'Ingredients: Aqua, Alcohol Denat., Glycerin, Cetearyl Alcohol, Cocos Nucifera Oil, Isopropyl Myristate, Parfum, Linalool, Lavandula Angustifolia Oil, Retinol, Zinc Oxide';
const ck = C.checkIngredients(inci, { sensitive: true, type: 'oily', pregnant: true });
const g = id => ck.flags.find(f => f.group === id);
check('fragrance, denatured alcohol and essential oil flagged for sensitive skin', g('fragrance')?.relevant && g('alcohol')?.relevant && g('essentialOil')?.relevant && g('fragrance').matched.includes('linalool'));
check('fatty alcohol (cetearyl) is not flagged as drying', !g('alcohol').matched.some(m => /cetearyl/.test(m)));
check('coconut oil and isopropyl myristate flagged as may clog pores for oily skin', g('comedogenic')?.relevant && g('comedogenic').matched.length === 2);
check('retinol flagged when pregnant; zinc oxide noted as a UV filter', g('retinoid')?.relevant && ck.uvFilters.includes('zinc oxide'));
const ck2 = C.checkIngredients(inci, { sensitive: false, type: 'dry' });
const g2 = id => ck2.flags.find(f => f.group === id);
check('same list for dry, non-sensitive skin: drying alcohol and retinol relevant, fragrance shown but not relevant', g2('alcohol')?.relevant && ck2.flags.find(f => f.label === 'Can be drying')?.relevant && !g2('fragrance').relevant);
check('one card per label (no "Drying alcohol" twice)', new Set(ck.flags.map(f => f.label)).size === ck.flags.length);
// Wider checker (10 Dec 2026): halal opt-in, itchy-patch preservatives, dark marks, sunscreen notes.
const pork = 'Aqua, Pork Lard, Glycerin, Gelatin, Parfum, Carmine, Cetearyl Alcohol';
check('pork: no halal flags unless the user turns halal on', !C.checkIngredients(pork, {}).flags.some(f => f.who === 'halal'));
const hal = C.checkIngredients(pork, { halal: true }), hg = id => hal.flags.find(f => f.group === id);
check('halal on: pork lard, gelatin (source not stated) and carmine flagged; cetearyl alcohol not', hg('porcine')?.matched.includes('pork lard') && hg('animalSourceUnknown') && hg('insectColour') && !hal.flags.some(f => f.matched.some(m => /cetearyl/.test(m))));
check('halal wording is neutral (no "haram")', !/haram/i.test(hal.flags.map(f => f.why).join(' ')));
const itch = C.checkIngredients('Aqua, Methylisothiazolinone, DMDM Hydantoin, Lanolin', { itchy: true });
check('itchy patches: isothiazolinone, formaldehyde releaser and lanolin flagged as relevant', ['isothiazolinone', 'formaldehydeReleaser', 'lanolin'].every(id => itch.flags.find(f => f.group === id)?.relevant));
const dm = C.checkIngredients('Aqua, Glycolic Acid, Mercurous Chloride', { darkMarks: true });
check('dark marks: sun sensitivity and medicine/banned lightener flagged', dm.flags.some(f => f.group === 'sunSensitiser' && f.relevant) && dm.flags.some(f => f.group === 'lighteningRisk' && f.relevant));
check('sensitive + chemical-only sunscreen → mineral suggestion and allergy-reported filter named', (n => /zinc oxide or titanium dioxide/.test(n) && /Octocrylene/.test(n))(C.checkIngredients('Aqua, Octocrylene, Avobenzone', { sensitive: true }).sunNotes.join(' ')));
check('dark marks + tinted mineral sunscreen → positive tinted note', /tinted sunscreen/.test(C.checkIngredients('Aqua, Zinc Oxide, CI 77491', { darkMarks: true }).sunNotes.join(' ')));
const allWhy = ['sensitive', 'itchy', 'darkMarks', 'pregnant', 'halal'].map(k => C.checkIngredients('parfum, methylisothiazolinone, glycolic acid, retinol, hydroquinone, pork, gelatin, mercury, lanolin', { [k]: true, type: 'dry' }).flags.map(f => f.why + f.label).join(' ')).join(' ');
check('checker wording: no condition names, no treat/cure/heal, no "harmful"', !/\bacne\b|rosacea|melasma|eczema|psoriasis|dermatitis|\btreat|\bcure|\bheal(s|ing|ed)?\b|harmful/i.test(allWhy));
check('empty paste → a hint, no flags', C.checkIngredients('').count === 0 && C.checkIngredients('').flags.length === 0);

/* ---- Evidence card and sponsored slot ---- */
const card = EV.evidenceCard({ ...r1.routine[0] });
check('evidence card: one short line, why in a "More" fold, no evidence-level label; the source stays on the record, off the card (QK 2026-12-10 and 26 Dec 2026)', !/Strong evidence|Moderate evidence|Limited evidence/.test(card) && /<details[^>]*>\s*<summary[^>]*>More<\/summary>/.test(card) && /Why:/.test(card) && !/Hughes/.test(card) && [...r1.routine, ...r1.ingredients].every(x => x.sources?.length)); // 26 Dec 2026, deliberate (QK: no references on member screens)
const ranked = EV.rank([{ id: 'a', level: 'limited', weight: 9 }, { id: 'b', level: 'strong', weight: 1 }]);
check('rank: evidence first, relevance second', ranked[0].id === 'b');
check('sponsored slot is labelled and says it changes nothing; empty without a product', /Sponsored/.test(EV.sponsoredSlot({ brand: 'B', name: 'N' })) && /does not change the evidence/.test(EV.sponsoredSlot({ brand: 'B', name: 'N' })) && EV.sponsoredSlot(null) === '');
check('product catalogue maps brands to ingredient ids', EV.productsFor('niacinamide', [{ brand: 'B', name: 'N', ingredients: ['niacinamide'], sponsored: true }]).length === 1 && EV.PRODUCTS.length === 0);
check('a sponsored product is never mapped to a medicine ingredient', EV.productsFor('azelaic', [{ brand: 'B', name: 'N', ingredients: ['azelaic'], sponsored: true }]).length === 0);

/* ---- Patterns ---- */
const DAY = 864e5, T0 = new Date(2026, 10, 1, 9).getTime();
const S = { food: { water: {}, log: [] }, sessions: [], readiness: [] }, checks = [];
for (let i = 0; i < 10; i++) {
  const at = T0 + i * 3 * DAY, hi = i % 2 === 0;
  for (let d = 0; d < 3; d++) S.food.water[PT.dayKey(at - d * DAY)] = hi ? 10 : 4;
  if (hi) S.sessions.push({ at });
  S.readiness.push({ at, sleepQ: hi ? 2 : 6 });
  checks.push({ at, values: { breakouts: hi ? 1 : 5, shine: 30 } });
}
const keys = [...new Set(checks.flatMap(c => [0, 1, 2].map(i => PT.dayKey(c.at - i * DAY))))];
const rows = PT.readingRows(checks, PT.lifestyleDays(S, null, keys));
const links = PT.patternLinks(rows, K.SIGNS.filter(s => ['breakouts', 'shine'].includes(s.id)));
const wl = links.find(l => l.factor === 'water' && l.sign === 'breakouts');
check('pattern: fewer spots on checks after more water is shown as a pattern with checks and days', wl?.clear && /Based on 10 checks over 28 days/.test(wl.basis) && /not proof/.test(wl.basis), JSON.stringify(wl));
check('pattern: water keeps level "limited" in the data; training note says it hasn\'t been shown to change skin, rinse off sweat', wl.level === 'limited' && /hasn't been shown to change how skin looks/i.test(PT.FACTORS.training.note) && /Rinse your face/.test(PT.FACTORS.training.note));
check('pattern: diet links are "moderate evidence" (glycaemic load and dairy)', PT.FACTORS.glycaemic.level === 'moderate' && PT.FACTORS.dairy.level === 'moderate');
check('pattern: no difference in shine → said plainly', links.find(l => l.factor === 'water' && l.sign === 'shine')?.clear === false);
check('pattern: under 6 checks → nothing shown', PT.patternLinks(rows.slice(0, 5), K.SIGNS).length === 0);
check('pattern text never says "cause" except to deny it', links.every(l => !/\bcaus/i.test(l.text) && !/\bcaus/i.test(l.basis.replace('not proof that one causes the other', ''))));
const tags = Object.fromEntries(rows.map((r, i) => [r.key, i % 2 ? 'premenstrual' : 'other']));
const cyc = PT.cyclePattern(rows, tags, K.SIGNS.filter(s => s.id === 'breakouts'));
check('cycle: premenstrual vs other weeks, with counts, days and the published note and citation', cyc && /week before a period/.test(cyc.lines[0].text) && /Based on 10 checks/.test(cyc.basis) && /Stoll/.test(cyc.source));
check('cycle: too few premenstrual checks → nothing', PT.cyclePattern(rows, { [rows[0].key]: 'premenstrual' }, K.SIGNS) === null);
const cs = { periods: [{ start: '2026-11-10', end: '2026-11-14' }, { start: '2026-12-08', end: '2026-12-12' }], situation: {} };
const ct = skinCycleTags(cs, ['2026-11-05', '2026-11-12', '2026-11-20', '2026-12-03', '2026-12-20']);
check('cycle labels from logged periods: period, premenstrual (1–7 days before a logged start), other; outside the log left out', ct['2026-11-12'] === 'period' && ct['2026-12-03'] === 'premenstrual' && ct['2026-11-20'] === 'other' && !('2026-11-05' in ct) && !('2026-12-20' in ct), JSON.stringify(ct));
check('cycle labels: none with hormonal contraception / pregnancy etc.', skinCycleTags({ ...cs, situation: { hormonalContraception: true } }, ['2026-12-03']) === null);

/* ---- Storage helpers ---- */
const S2 = { profile: { ageBand: 'under18', healthFlags: ['pregnant'] } };
check('minor and pregnancy flags read from the profile', BP.isMinor(S2) && BP.isPregnant(S2) && !BP.isMinor({ profile: { age: 30 } }));
BP.setSkinAnswers(S2, { feel: 'fine' }, null); BP.wipe(S2, 'skin');
check('wipe skin part of the beauty profile', Object.keys(S2.beauty.skin).length === 0 && 'hair' in S2.beauty);

/* ---- Wording ---- */
const userText = JSON.stringify([K.SIGNS, K.ZONES, K.CAN_SEE, C.QUIZ, C.WORRIES, C.ALWAYS, r1.routine.map(x => [x.title, x.body, x.cautions]), r1.ingredients.map(x => [x.title, x.body, x.cautions, x.why]), preg.notes, teen.notes, PT.FACTORS, PT.CYCLE_NOTE.note, K.summary(red.zones), K.summary(pimples.zones), ck.flags.map(f => f.why), [...r1.routine, ...r1.ingredients].map(x => x.sources)]);
check('no condition names, no treat/cure/heal, no hydration or skin-age number in user text', !/\bacne\b|rosacea|melasma|eczema|psoriasis|dermatitis|\btreat|\bcure|\bheal(s|ing|ed)?\b|hydration (score|level|%)|skin age:|diagnos(e|is)\b(?! or)/i.test(userText.replace(/doesn't check your skin's health/g, '')), (userText.match(/\bacne\b|rosacea|melasma|eczema|\btreat\w*|\bcure|\bheal\w*/gi) || []).join(','));
check('no "accurate" or "validated" claims (only "not validated" / "have not been checked")', !/\baccurate\b|(?<!not been |not )validated/i.test(userText));

// Long-term history (QK, 2026-12-10): the first check is never lost, and the start-to-now comparison and lines.
{
  const L = { L: 60, side: 2, warm: 0 }, z = v => ({ cheekL: { scores: { tone: v, redness: 20, shine: v, texture: 30, spots: v } } });
  const year = Array.from({ length: 13 }, (_, i) => ({ id: i, at: Date.UTC(2026, 0, 1) + i * 30 * 864e5, light: L, lightOk: true, zones: z(70 - i * 3) }));
  const ss = K.sinceStart(year);
  check('since first check: starts at day one and spans the year', ss && ss.base.id === 0 && ss.cur.id === 12 && ss.days === 360 && ss.count === 13);
  // 1 Jan 2027, deliberate change: dark spots and uneven tone are not shown to anyone (js/skinheld.js), so shine is read here instead.
  check('since first check: shine 70 → 34 reads "less visible"', ss.rows.find(r => r.id === 'shine')?.word === 'less visible' && ss.rows.find(r => r.id === 'shine').start === 70);
  check('since first check: a line per sign across every check', ss.series.find(x => x.id === 'shine')?.points.length === 13 && !ss.series.some(x => ['tone', 'spots'].includes(x.id)));
  check('since first check: needs two checks', K.sinceStart(year.slice(0, 1)) === null);
  const odd = [{ ...year[0], light: { L: 20, side: 20, warm: 5 } }, ...year.slice(1)];
  check('since first check: different first light starts at the first fair check, with a note', K.sinceStart(odd).base.id === 1 && K.sinceStart(odd).fairLight);
  const many = Array.from({ length: 30 }, (_, i) => ({ at: i < 20 ? i * 1000 : 1e9 + i * 864e5 })), first = many[0], lastC = many[29];
  const dropped = K.thin(many, 12);
  check('thinning keeps the first and latest checks and stays within the limit', many.length === 12 && many[0] === first && many[11] === lastC && dropped.length === 18);
  check('thinning removes the most crowded checks first', many.filter(c => c.at >= 1e9).length === 10);
}
{
  const hs = C.habitsFor({ spots: 70, tone: 55, redness: 20 }, { breakouts: 6 });
  check('habits: sunscreen first for dark spots and uneven tone', hs[0]?.id === 'sunDaily' && hs.length <= 5);
  check('habits: lower-sugar food swap for small red spots', hs.some(h => h.id === 'lowGL'));
  check('habits: nothing when no sign stands out', C.habitsFor({ spots: 10, tone: 20 }, { breakouts: 1 }).length === 0);
  check('habits: every tip has a source', C.habitsFor({ spots: 90, tone: 90, redness: 90, texture: 90, underEye: 90, shine: 90 }, { breakouts: 9 }).every(h => h.source && h.source.length > 10));
  const txt = C.habitsFor({ spots: 90, tone: 90, redness: 90, texture: 90, underEye: 90, shine: 90 }, { breakouts: 9 }).map(h => h.text).join(' ');
  check('habits: no condition names or treat/cure/heal', !/\bacne\b|rosacea|melasma|eczema|\btreat|\bcure|\bheal(s|ing|ed)?\b/i.test(txt));
}

console.log(fails ? `${fails} FAILED` : 'skincheck: all pass');
process.exit(fails ? 1 : 0);
